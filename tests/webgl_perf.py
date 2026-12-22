"""Desktop Playwright WebGL submission cadence, not physical phone/GPU presentation.

Run from the repo root: python tests/webgl_perf.py [--base-url http://127.0.0.1:8791]
    [--tablet] [--rounds 4] [--quality auto --quality low] [--table jade]
    [--output .mahjong-local/gl/perf-after.json]

Omit --quality for comparison with the original release. Explicit presets
require the renderer to confirm the mode and report its effective quality.
An output of perf.json retains perf.partial.json until every check passes.
"""
import argparse
from contextlib import nullcontext
import json
import math
from pathlib import Path
from statistics import median

QUALITIES = ('auto', 'low', 'balanced', 'high', 'ultra')

# One synchronous paint submits several instanced batches (including shadows).
# Timestamp the first submission. The renderer sets data-motion *after* drawing,
# so read it in a microtask, before the next paint. No extra RAF loop or gl.finish.
PROBE = """
window.tableFrames = []
// The game handles these taps on click. Record dispatch inside the page
// to exclude Playwright's actionability checks and transport latency.
window.addEventListener('click', () => window.tableClick = performance.now(), true)
const proto = WebGL2RenderingContext.prototype
const submit = proto.drawElementsInstanced
let pending = false
proto.drawElementsInstanced = function(...args) {
    if (!pending && this.canvas.classList.contains('table3d')) {
        const time = performance.now()
        pending = true
        queueMicrotask(() => {
            pending = false
            const {motion, quality} = this.canvas.dataset
            tableFrames.push({time, motion, quality,
                partial:this.canvas.classList.contains('partial'),
                buffer:[this.drawingBufferWidth, this.drawingBufferHeight]})
            // Only the separate interruption check arms this one-shot callback.
            // Run after the real draw RAF submitted, before another RAF can run.
            if (motion === 'draw' && window.interruptOnDraw) {
                const interrupt = window.interruptOnDraw
                window.interruptOnDraw = null
                interrupt()
            }
        })
    }
    return submit.apply(this, args)
}
"""


def server(base_url):
    if base_url:
        return nullcontext(base_url.rstrip('/'))
    from webgl_rooms import loopback
    return loopback()


def save_report(output, report, current=None, *, complete=False):
    """An interrupted matrix must not replace a previous successful report."""
    if output is None:
        return
    partial = output.with_name(output.stem + '.partial' + output.suffix)
    temporary = partial.with_name(partial.name + '.tmp')
    payload = report if complete else {**report, 'status': 'partial', 'in_progress': current}
    output.parent.mkdir(parents=True, exist_ok=True)
    temporary.write_text(json.dumps(payload, indent=2) + '\n', encoding='utf-8')
    temporary.replace(partial)
    if complete:
        partial.replace(output)


def distribution(values):
    values = sorted(values)
    return {'median_ms': round(median(values), 2),
            'p95_ms': values[math.ceil(.95 * len(values)) - 1], 'max_ms': values[-1]}


def summarize(samples):
    gaps = [ms for s in samples for ms in s['intervals_ms']]
    return {
        'frames_per_animation': [len(s['intervals_ms']) + 1 for s in samples],
        'intervals': len(gaps),
        **distribution(gaps),
        'first_interval': distribution(s['intervals_ms'][0] for s in samples),
        'click_to_first': distribution(s['click_to_first_ms'] for s in samples),
        'click_to_idle': distribution(s['click_to_idle_ms'] for s in samples),
        'over_50ms': sum(ms > 50 for ms in gaps),
    }


def segment(frames, click, motion):
    """Keep the first complete animation. A cast can finish with a slide."""
    if click is None:
        raise AssertionError(f'No click before {motion}')
    frames = [f for f in frames if f['time'] >= click]
    start = next((i for i, f in enumerate(frames) if f['motion'] == motion), None)
    if start is None:
        raise AssertionError(f'Missing {motion} after click')
    end = next((i for i in range(start + 1, len(frames)) if frames[i]['motion'] == 'idle'), None)
    if end is None:
        raise AssertionError(f'{motion} never settled')
    frames = frames[start:end + 1]
    states = [f['motion'] for i, f in enumerate(frames)
              if not i or f['motion'] != frames[i-1]['motion']]
    if any(m in ('draw', 'cast') and m != motion for m in states):
        raise AssertionError(f'Unexpected interruption during {motion}: {states}')
    changes = [{'frame': i, 'size': f['buffer']} for i, f in enumerate(frames)
               if not i or f['buffer'] != frames[i-1]['buffer']]
    return {
        'buffers': changes,
        'motion': states,
        'render_modes': [{'frame': i, 'quality': f.get('quality'), 'partial': f['partial']}
                         for i, f in enumerate(frames)
                         if not i or (f.get('quality'), f['partial']) !=
                         (frames[i-1].get('quality'), frames[i-1]['partial'])],
        'click_to_first_ms': round(frames[0]['time'] - click, 3),
        'click_to_idle_ms': round(frames[-1]['time'] - click, 3),
        'intervals_ms': [round(b['time'] - a['time'], 3) for a, b in zip(frames, frames[1:])],
    }


def animate(page, button, motion):
    page.evaluate('window.tableClick = null; tableFrames.length = 0')
    button.tap()
    # A tap may itself cause a redraw, so wait for the expected motion first.
    page.wait_for_function("""kind => tableFrames.some(f => f.motion === kind)
        && tableFrames.at(-1).motion === 'idle'""", arg=motion, polling=50)
    return segment(*page.evaluate('[tableFrames, tableClick]'), motion)


def cycle(page, tile_index):
    from playwright.sync_api import expect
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


def interruption_states(frames):
    states = [f['motion'] for i, f in enumerate(frames)
              if not i or f['motion'] != frames[i-1]['motion']]
    assert states and states[0] == 'draw' and states[-1] == 'idle', states
    assert 'idle' not in states[:-1], states
    assert states.count('cast') == states.count('draw') == 1, states
    return states


def interrupt_draw(page):
    """Separate correctness probe, with synthetic clicks, after all timing runs."""
    from playwright.sync_api import expect

    # Interrupt before the draw finishes. A reset must not produce a second
    # discard or replay the interrupted flight after the new hand is mounted.
    page.evaluate("""() => {
        tableFrames.length = 0
        window.interruptOnDraw = () => {
            const tile = document.querySelector('.handKey[data-pick="13"]')
            tile.click()
            tile.click()
        }
        document.querySelector('[data-ui=replayDraw]').click()
    }""")
    page.wait_for_function("""() => tableFrames.some(f => f.motion === 'cast')
        && tableFrames.at(-1).motion === 'idle'""", polling=50)
    states = interruption_states(page.evaluate('tableFrames'))
    expect(page.locator('.handKey')).to_have_count(13)
    expect(page.locator('.riverCard[data-side="0"]')).to_have_count(8)
    animate(page, page.locator('.replayDraw[data-ui=play]'), 'draw')
    expect(page.locator('.handKey')).to_have_count(14)
    expect(page.locator('.riverCard[data-side="0"]')).to_have_count(7)
    return states


def measure(browser, url, width, height, dpr, rounds, tile_index=13, quality=None, checkpoint=None):
    from playwright.sync_api import expect
    from webgl_rooms import check_gl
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
                quality_mode:canvas.dataset.qualityMode || null,
                initial_quality:canvas.dataset.quality || null,
                initial_buffer:[gl.drawingBufferWidth, gl.drawingBufferHeight],
                renderer:gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)}
    }""")
    assert info['viewport'] == [width, height] and info['dpr'] == dpr, info
    if quality:
        assert info['quality_mode'] == quality, (quality, info)
        assert info['initial_quality'] in QUALITIES[1:], info
    warmup = cycle(page, tile_index)
    samples = []
    for _ in range(rounds):
        samples.append(cycle(page, tile_index))
        # Only write once the hand has settled, never during the measured draws.
        if checkpoint:
            checkpoint({**info, 'warmup': warmup, 'samples': samples})
    final_quality = canvas.get_attribute('data-quality')
    page.wait_for_timeout(350)
    page.evaluate('tableFrames.length = 0')
    page.wait_for_timeout(500)
    idle = page.evaluate('tableFrames')
    interruption = interrupt_draw(page)
    check_gl(page)
    page.close()
    assert not errors, errors
    assert not idle, f'空闲时仍在绘制 {idle}'
    return {**info, 'idle_draws_500ms': len(idle), 'interruption': interruption,
            'final_quality': final_quality, 'warmup': warmup, 'samples': samples,
            'summary': {key: summarize([s[key] for s in samples]) for key in ('draw', 'cast')}}


def main():
    from playwright.sync_api import sync_playwright
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base-url', help='Existing origin, otherwise start a local server')
    parser.add_argument('--rounds', type=int, default=4)
    parser.add_argument('--tile', type=int, default=13, choices=range(14),
                        help='Hand index. 13 discards the draw, 4 closes a gap in the row.')
    parser.add_argument('--tablet', action='store_true', help='Also measure 1180x820 DPR 2')
    parser.add_argument('--quality', choices=QUALITIES, action='append',
                        help='Repeat for a matrix; omit for the unmodified default')
    parser.add_argument('--table', choices=('jade','moon','silk'), default='jade')
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    if args.rounds < 1:
        parser.error('--rounds must be positive')
    devices = {'phone': (852, 393, 3)}
    if args.tablet:
        devices['tablet'] = (1180, 820, 2)
    with server(args.base_url) as origin, sync_playwright() as pw:
        url = origin + f'/practice?view=3d&table={args.table}&scene=play'
        report = {'url': url, 'rounds': args.rounds, 'tile': args.tile,
                  'method': 'Desktop touch emulation, first WebGL submission per paint, '
                            'first active through first idle frame inclusive. '
                            'Click dispatch to first active paint and first-to-second paint '
                            'are separate. Nearest-rank p95. Warmup, selection, reset and '
                            'deliberate interruption excluded.',
                  'results': []}
        for engine in ('chromium', 'webkit'):
            options = {'channel': 'chromium'} if engine == 'chromium' else {}
            browser = getattr(pw, engine).launch(**options)
            try:
                for device, size in devices.items():
                    for quality in args.quality or [None]:
                        target = url + ('&quality=' + quality if quality else '')
                        print(engine, browser.version, device, size, quality or 'default', flush=True)
                        case = {'engine': engine, 'version': browser.version,
                                'device': device, 'url': target}
                        def checkpoint(current):
                            save_report(args.output, report, {**case, **current})
                        result = measure(browser, target, *size, args.rounds, args.tile, quality,
                                         checkpoint=checkpoint)
                        report['results'].append({**case, **result})
                        save_report(args.output, report)
                        print(result['initial_buffer'], result['summary'], 'idle draws 0', flush=True)
            finally:
                browser.close()
    save_report(args.output, report, complete=True)


if __name__ == '__main__':
    main()
