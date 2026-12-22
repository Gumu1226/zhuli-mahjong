"""Desktop Playwright WebGL submission cadence, not physical phone/GPU presentation.

Run from the repo root: python tests/webgl_perf.py [--base-url http://127.0.0.1:8791]
    [--tablet] [--rounds 4] [--output .mahjong-local/gl/perf-after.json]
"""
import argparse
from contextlib import contextmanager
import json
import math
from pathlib import Path
from statistics import median
import subprocess

from playwright.sync_api import expect, sync_playwright

from webgl_rooms import check_gl


# One synchronous paint submits several instanced batches (including shadows).
# Timestamp the first submission. The renderer sets data-motion *after* drawing,
# so read it in a microtask, before the next paint. No extra RAF loop or gl.finish.
PROBE = """
window.tableFrames = []
const proto = WebGL2RenderingContext.prototype
const submit = proto.drawElementsInstanced
let pending = false
proto.drawElementsInstanced = function(...args) {
    if (!pending && this.canvas.classList.contains('table3d')) {
        const time = performance.now()
        pending = true
        queueMicrotask(() => {
            pending = false
            tableFrames.push({time, motion:this.canvas.dataset.motion,
                buffer:[this.drawingBufferWidth, this.drawingBufferHeight]})
        })
    }
    return submit.apply(this, args)
}
"""


@contextmanager
def server(base_url):
    if base_url:
        yield base_url.rstrip('/')
        return
    launch = """import {server} from './server.mjs'
        const app = server()
        app.listen(0, '127.0.0.1', () => console.log(app.address().port))"""
    with subprocess.Popen(['node', '--input-type=module', '-e', launch],
                          stdout=subprocess.PIPE) as proc:
        try:
            yield 'http://127.0.0.1:' + str(int(proc.stdout.readline()))
        finally:
            proc.terminate()


def summarize(samples):
    gaps = sorted(ms for s in samples for ms in s['intervals_ms'])
    return {
        'frames_per_animation': [len(s['intervals_ms']) + 1 for s in samples],
        'intervals': len(gaps),
        'median_ms': round(median(gaps), 2),
        'p95_ms': gaps[math.ceil(.95 * len(gaps)) - 1],
        'over_50ms': sum(ms > 50 for ms in gaps),
    }


def animate(page, button, motion):
    page.evaluate('tableFrames.length = 0')
    button.tap()
    # A tap may itself cause a redraw, so wait for the expected motion first.
    page.wait_for_function("""kind => tableFrames.some(f => f.motion === kind)
        && tableFrames.at(-1).motion === 'idle'""", arg=motion, polling=50)
    frames = page.evaluate('tableFrames')
    start = next(i for i, f in enumerate(frames) if f['motion'] == motion)
    end = next(i for i in range(start + 1, len(frames)) if frames[i]['motion'] == 'idle')
    frames = frames[start:end + 1]
    changes = [{'frame': i, 'size': f['buffer']} for i, f in enumerate(frames)
               if not i or f['buffer'] != frames[i-1]['buffer']]
    return {
        'buffers': changes,
        'intervals_ms': [round(b['time'] - a['time'], 3) for a, b in zip(frames, frames[1:])],
    }


def cycle(page, tile_index):
    draw = animate(page, page.locator('[data-ui=replayDraw]'), 'draw')
    tile = page.locator(f'.handKey[data-pick="{tile_index}"]')
    animate(page, tile, 'lift')
    expect(tile).to_have_attribute('aria-pressed', 'true')
    cast = animate(page, tile, 'cast')
    expect(page.locator('.handKey')).to_have_count(13)
    expect(page.locator('.riverCard[data-side="0"]')).to_have_count(8)
    animate(page, page.locator('.replayDraw[data-ui=play]'), 'draw')
    expect(page.locator('.handKey')).to_have_count(14)
    return {'draw': draw, 'cast': cast}


def measure(browser, url, width, height, dpr, rounds, tile_index=13):
    page = browser.new_page(viewport={'width': width, 'height': height},
                            device_scale_factor=dpr, is_mobile=True, has_touch=True,
                            reduced_motion='no-preference')
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.add_init_script(PROBE)
    page.goto(url)
    check_gl(page)
    canvas = page.locator('canvas.table3d')
    expect(canvas).to_have_attribute('data-motion', 'idle', timeout=15000)
    info = canvas.evaluate("""canvas => {
        const gl = canvas.getContext('webgl2')
        const ext = gl.getExtension('WEBGL_debug_renderer_info')
        return {viewport:[innerWidth, innerHeight], dpr:devicePixelRatio,
                initial_buffer:[gl.drawingBufferWidth, gl.drawingBufferHeight],
                renderer:gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)}
    }""")
    assert info['viewport'] == [width, height] and info['dpr'] == dpr, info
    warmup = cycle(page, tile_index)
    samples = [cycle(page, tile_index) for _ in range(rounds)]
    page.wait_for_timeout(350)
    page.evaluate('tableFrames.length = 0')
    page.wait_for_timeout(500)
    idle = page.evaluate('tableFrames')
    check_gl(page)
    page.close()
    assert not errors, errors
    assert not idle, f'空闲时仍在绘制 {idle}'
    return {**info, 'idle_draws_500ms': len(idle), 'warmup': warmup, 'samples': samples,
            'summary': {key: summarize([s[key] for s in samples]) for key in ('draw', 'cast')}}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base-url', help='Existing origin, otherwise start a local server')
    parser.add_argument('--rounds', type=int, default=4)
    parser.add_argument('--tile', type=int, default=13, choices=range(14),
                        help='Hand index. 13 discards the draw, 4 closes a gap in the row.')
    parser.add_argument('--tablet', action='store_true', help='Also measure 1180x820 DPR 2')
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    if args.rounds < 1:
        parser.error('--rounds must be positive')
    devices = {'phone': (852, 393, 3)}
    if args.tablet:
        devices['tablet'] = (1180, 820, 2)
    with server(args.base_url) as origin, sync_playwright() as pw:
        url = origin + '/practice?view=3d&table=jade&scene=play'
        report = {'url': url, 'rounds': args.rounds, 'tile': args.tile,
                  'method': 'Desktop touch emulation, first WebGL submission per paint, '
                            'first active through first idle frame inclusive. '
                            'Nearest-rank p95. Warmup, selection and reset excluded.',
                  'results': []}
        for engine in ('chromium', 'webkit'):
            options = {'channel': 'chromium'} if engine == 'chromium' else {}
            browser = getattr(pw, engine).launch(**options)
            try:
                for device, size in devices.items():
                    print(engine, browser.version, device, size, flush=True)
                    result = measure(browser, url, *size, args.rounds, args.tile)
                    report['results'].append({'engine': engine, 'version': browser.version,
                                              'device': device, **result})
                    print(result['initial_buffer'], result['summary'], 'idle draws 0', flush=True)
            finally:
                browser.close()
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
