"""Loopback tea, steam and touch checks. Run python -B tests/scenery.py [--browser chromium]."""
import argparse

from playwright.sync_api import expect, sync_playwright
from layout_checks import choose_theme

from quality import CANVAS, PROBE, board, check_static, choose
from studio_views import SIZES, controls, local_server, loopback, settle


def check_tea(page):
    # data-tea is expressed in canvas fractions. Use the rendered CSS bounds
    # even when the quality controller chooses a smaller backing store.
    canvas = page.locator(CANVAS + '[data-tea]')
    expect(canvas).to_have_count(1)
    expect(page.locator('.portraitLayer .boardFaces i')).to_have_count(4)
    expect(page.locator('.riverCard').first).to_be_visible()
    expect(page.locator('[data-hand]')).to_have_count(14)
    issues = canvas.evaluate("""c => {
        const b = c.getBoundingClientRect()
        const values = c.dataset.tea.split(',').map(Number)
        const x = b.left + values[0]*b.width, y = b.top + values[1]*b.height
        const r = values[2]*b.width
        if (values.length !== 3 || !values.every(Number.isFinite) || r <= 0 ||
            x-r < Math.max(0,b.left) || x+r > Math.min(innerWidth,b.right) ||
            y-r < Math.max(0,b.top) || y+r > Math.min(innerHeight,b.bottom))
            return ['托盘越界或参数异常', values, b.toJSON()]
        const targets = '.portraitLayer .boardFaces i,.riverCard,[data-hand],button'
        return [...document.querySelectorAll(targets)].flatMap(el => {
            const box = el.getBoundingClientRect()
            if (!box.width || !box.height || getComputedStyle(el).visibility === 'hidden') return []
            const dx = Math.max(0, box.left-x, x-box.right)
            const dy = Math.max(0, box.top-y, y-box.bottom)
            return Math.hypot(dx,dy) < r ?
                [[el.dataset.ui || el.getAttribute('class'),box.toJSON(),{x,y,r}]] : []
        })
    }""")
    assert not issues, issues
    hits = controls(page, 'play')
    assert not hits, hits


def check_steam(page, active):
    steam = page.locator('#desk .gardenBreath')
    if active:
        expect(steam).to_be_visible()
        expect(steam).to_have_css('pointer-events', 'none')
    # Include pseudo-elements and child wisps. A paused but visible layer
    # should also fail in reduced-motion mode.
    result = steam.evaluate_all("""layers => layers.map(el => {
        const style = getComputedStyle(el)
        const visible = !!el.getClientRects().length && style.visibility === 'visible'
            && Number(style.opacity) > 0
        const moving = el.getAnimations({subtree:true}).some(a => a.playState === 'running')
        return [visible, moving]
    })""")
    if active:
        assert result == [[True, True]], result
    else:
        assert not any(v or m for v, m in result), result


def exercise(page, url, size):
    page.goto(url)
    board(page, 'high')
    check_tea(page)
    check_steam(page, True)
    check_static(page)
    tile = page.locator('.handKey').nth(4)
    tile.tap()
    expect(tile).to_have_attribute('aria-pressed', 'true')
    board(page, 'high')
    check_tea(page)
    for mode in ('low', 'high'):
        choose(page, mode)
        expect(tile).to_have_attribute('aria-pressed', 'true')
        check_steam(page, mode == 'high')
    check_tea(page)
    page.emulate_media(reduced_motion='reduce')
    settle(page)
    check_steam(page, False)
    check_static(page)
    page.emulate_media(reduced_motion='no-preference')
    settle(page)
    check_steam(page, True)
    for theme in ('moon', 'jade'):
        page.locator('[data-ui=menu]').tap()
        choose_theme(page, theme)
        page.locator('.menuBox [data-ui=close]').tap()
        board(page, 'high')
        expect(tile).to_have_attribute('aria-pressed', 'true')
        if theme == 'moon':
            expect(page.locator(CANVAS + '[data-tea]')).to_have_count(0)
        else:
            check_tea(page)
        check_steam(page, theme == 'jade')
    toggle = page.get_by_role('button', name='3D 牌桌', exact=True)
    for enabled in (False, True):
        page.locator('[data-ui=menu]').tap()
        toggle.tap()
        expect(toggle).to_have_attribute('aria-pressed', str(enabled).lower())
        page.locator('.menuBox [data-ui=close]').tap()
        expect(tile).to_have_attribute('aria-pressed', 'true')
        if enabled:
            board(page, 'high')
            check_tea(page)
            check_steam(page, True)
        else:
            expect(page.locator(CANVAS)).to_have_count(0)
            check_steam(page, False)
    tile.tap()
    expect(page.locator('.handKey')).to_have_count(13)
    # The demo schedules the next turn after the discard settles. That turn
    # legitimately changes the scene. Measure idle draws after its prompt.
    expect(page.locator('[data-ui=step], [data-a="胡"]').first).to_be_visible()
    board(page, 'high')
    check_static(page)
    print('PASS', size, '茶盏避让、茶汽、静帧、画质、减弱动态、切桌与出牌', flush=True)


def check_rest(page, origin):
    # Accelerate only the inactivity timer. The ordinary scene checks above
    # and the performance probe use the native browser clock.
    page.clock.install()
    page.goto(origin + '/practice?view=3d&table=jade&scene=play&quality=high')
    board(page, 'high')
    check_steam(page, True)
    page.clock.fast_forward(31000)
    expect(page.locator('#jade')).to_have_attribute('data-resting', '')
    expect(page.locator('.gardenBreath g').first).to_have_css('animation-play-state', 'paused')
    check_static(page)
    tile = page.locator('.handKey').nth(3)
    tile.tap()
    expect(tile).to_have_attribute('aria-pressed', 'true')
    board(page, 'high')
    check_steam(page, True)
    print('PASS 牌桌长时间闲置暂停环境动画，轻触后原位继续', flush=True)


def run(browser, origin):
    context = browser.new_context(has_touch=True, service_workers='block', reduced_motion='no-preference')
    errors = []

    def guard(route):
        req = route.request
        if req.method == 'GET' and req.url.startswith(origin + '/'):
            response = route.fetch(max_redirects=0)
            if response.ok:
                route.fulfill(response=response)
                return
        errors.append((req.method, req.url))
        route.abort()

    context.route('**/*', guard)
    context.route_web_socket('**/*', lambda socket: socket.close())
    context.add_init_script(PROBE)
    try:
        page = context.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        for size, (width, height) in SIZES.items():
            page.set_viewport_size({'width': width, 'height': height})
            exercise(page, origin + '/practice?view=3d&table=jade&scene=play&quality=high', size)
            assert not errors, errors
        check_rest(page, origin)
        assert not errors, errors
    finally:
        context.close()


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
        for engine in (('chromium', 'webkit') if args.browser == 'both' else (args.browser,)):
            print(engine, flush=True)
            options = {'channel': 'chromium'} if engine == 'chromium' else {}
            browser = getattr(pw, engine).launch(**options)
            try:
                run(browser, origin)
            finally:
                browser.close()


if __name__ == '__main__':
    main()
