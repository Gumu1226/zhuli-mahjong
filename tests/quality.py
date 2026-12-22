"""Check WebGL quality settings and automatic adaptation on loopback.

Run python tests/quality.py [--browser chromium|webkit] [--origin http://127.0.0.1:8787].
The synthetic low frame rate tests policy, not actual phone performance.
"""
import argparse

from playwright.sync_api import expect, sync_playwright

from studio_views import controls, local_server, loopback, settle
from webgl_rooms import check_gl

LEVELS = ('low', 'balanced', 'high', 'ultra')
CANVAS = 'canvas.table3d'
PROBE = """
(() => {
    const qa = window.qualityProbe = {draws:0, delay:0, depth:0};
    const gl = WebGL2RenderingContext.prototype;
    const draw = gl.drawElementsInstanced, upload = gl.texImage2D;
    gl.drawElementsInstanced = function (...args) {
        if (this.canvas.classList.contains('table3d')) qa.draws++;
        return draw.apply(this,args);
    };
    gl.texImage2D = function (...args) {
        if (args[6]===this.DEPTH_COMPONENT && this.canvas.classList.contains('table3d'))
            qa.depth = args[3];
        return upload.apply(this,args);
    };
    // Deliberately delay only the slow-frame scenario. Keep native timestamps.
    const request = requestAnimationFrame.bind(window);
    window.requestAnimationFrame = fn => qa.delay ?
        setTimeout(() => request(fn),qa.delay) : request(fn);
})();
"""


def board(page, mode):
    check_gl(page)
    canvas = page.locator(CANVAS)
    expect(canvas).to_have_attribute('data-quality-mode', mode)
    expect(canvas).to_have_attribute('data-motion', 'idle', timeout=15000)
    settle(page)
    level, shadow, depth, pixels = canvas.evaluate("""el => {
        const gl=el.getContext('webgl2');
        return [el.dataset.quality, Number(el.dataset.shadowSize), qualityProbe.depth,
                gl.drawingBufferWidth * gl.drawingBufferHeight];
    }""")
    assert level in LEVELS and (mode == 'auto' or level == mode), (mode, level)
    assert shadow == depth and depth > 0 and pixels > 0, (level, shadow, depth, pixels)
    return level, shadow, pixels


def check_static(page):
    # Allow a late cloth texture to settle before observing the idle period.
    page.wait_for_timeout(350)
    count = page.evaluate('qualityProbe.draws')
    page.wait_for_timeout(500)
    assert count > 0 and count == page.evaluate('qualityProbe.draws'), '静置时仍在重复绘制牌桌'


def check_presets(page, url):
    page.emulate_media(reduced_motion='reduce')
    budgets = []
    for mode in ('auto', *LEVELS):
        page.goto(url + '&quality=' + mode)
        result = board(page, mode)
        expect(page.locator('[data-ui=replayDraw]')).to_be_hidden()
        assert not controls(page, 'play')
        if mode != 'auto':
            budgets.append(result)
    for i in (1, 2):
        sizes = [row[i] for row in budgets]
        assert sizes == sorted(sizes) and sizes[0] < sizes[-1], budgets
    check_static(page)
    print('PASS 五档直达、减弱动画、阴影与像素预算、静帧', budgets)


def choose(page, mode):
    page.locator('[data-ui=menu]').tap()
    page.locator('[data-ui=quality]').tap()
    pick = page.locator(f'[data-ui=quality-{mode}]')
    pick.tap()
    expect(pick).to_have_attribute('aria-pressed', 'true')
    expect(page.locator('[data-ui^=quality-][aria-pressed=true]')).to_have_count(1)
    page.locator('.qualityBox [data-ui=close]').tap()
    page.locator('.menuBox [data-ui=close]').tap()
    return board(page, mode)


def check_switch(page, url):
    # Explicit links must not overwrite the last manual choice.
    page.goto(url)
    board(page, 'auto')
    tile = page.locator('.handKey').nth(4)
    tile.tap()
    hand = page.locator('.handKey').evaluate_all("keys=>keys.map(k=>k.getAttribute('aria-label'))")
    for mode in ('low', 'ultra', 'auto', 'balanced'):
        choose(page, mode)
        expect(tile).to_have_attribute('aria-pressed', 'true')
        assert page.locator('.handKey').evaluate_all("keys=>keys.map(k=>k.getAttribute('aria-label'))") == hand
        assert not controls(page, 'play')
    tile.tap()
    expect(page.locator('.handKey')).to_have_count(13)
    page.goto(url + '&quality=high')
    board(page, 'high')
    page.goto(url)
    board(page, 'balanced')
    page.goto(url + '&quality=unknown')
    board(page, 'balanced')
    page.goto(url + '&quality=low')
    board(page, 'low')
    choose(page, 'high')
    page.reload()
    board(page, 'high')
    page.set_viewport_size({'width':1180, 'height':820})
    settle(page)
    # The tablet at DPR 3 would otherwise allocate an 8.7 MP backing store.
    _, _, high = board(page, 'high')
    _, _, ultra = choose(page, 'ultra')
    assert 0 < high < ultra <= 4_203_000, (high, ultra)
    assert not controls(page, 'play')
    page.set_viewport_size({'width':852, 'height':393})
    page.goto(url.replace('view=3d', 'view=2d') + '&quality=ultra')
    expect(page.locator('.handKey')).to_have_count(14)
    expect(page.locator(CANVAS)).to_have_count(0)
    expect(page.locator('.handLayer')).to_have_css('opacity', '1')
    assert not controls(page, 'play')
    print('PASS 局中切档保留选牌、可操作、存储、链接覆盖、刷新、普通桌和平板预算', high, ultra)


def check_slow(page, url):
    # Make automatic startup deterministic enough to leave room for a
    # downgrade, even on low-core CI machines. Avoid penalising startup frames.
    page.add_init_script("""for (const key of ['hardwareConcurrency','deviceMemory'])
        Object.defineProperty(navigator,key,{configurable:true,get:()=>8})""")
    page.emulate_media(reduced_motion='reduce')
    page.goto(url + '&quality=auto')
    start = board(page, 'auto')
    assert start[0] != 'low', ('没有更低档位可验证', start)
    page.emulate_media(reduced_motion='no-preference')
    page.evaluate('qualityProbe.delay=50')
    for _ in range(4):
        page.locator('[data-ui=replayDraw]').tap()
        expect(page.locator(CANVAS)).to_have_attribute('data-motion', 'draw')
        end = board(page, 'auto')
        if LEVELS.index(end[0]) < LEVELS.index(start[0]):
            break
    assert LEVELS.index(end[0]) < LEVELS.index(start[0]), (start,end)
    assert end[1] <= start[1] and end[2] < start[2], (start,end)
    assert not controls(page, 'play')
    check_static(page)
    print('PASS 持续慢帧自动降档、静帧与命中', start, '→', end)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser', choices=['chromium', 'webkit', 'both'], default='both')
    parser.add_argument('--origin')
    args = parser.parse_args()
    if args.origin:
        try:
            loopback(args.origin)
        except argparse.ArgumentTypeError as exc:
            parser.error(str(exc))
    with local_server(args.origin) as origin, sync_playwright() as pw:
        url = origin + '/practice?view=3d&table=jade&scene=play'
        for engine in (('chromium','webkit') if args.browser == 'both' else (args.browser,)):
            print(engine)
            options = {'channel': 'chromium'} if engine == 'chromium' else {}
            browser = getattr(pw, engine).launch(**options)
            try:
                page = browser.new_page(viewport={'width':852,'height':393},
                                        has_touch=True, device_scale_factor=3)
                errors = []
                page.on('pageerror', lambda e: errors.append(str(e)))
                page.add_init_script(PROBE)
                check_presets(page, url)
                check_switch(page, url)
                check_slow(page, url)
                assert not errors,errors
            finally:
                browser.close()


if __name__ == '__main__':
    main()
