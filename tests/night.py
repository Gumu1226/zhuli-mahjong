"""Loopback night scenery checks. Run python -B tests/night.py [--browser chromium]."""
import argparse

from playwright.sync_api import expect, sync_playwright
from layout_checks import choose_theme

from quality import CANVAS, PROBE, board, check_static, choose
from scenery import check_steam, check_tea
from studio_views import SIZES, controls, local_server, loopback, settle

TABLE = '#desk ' + CANVAS
LIGHT = '#desk .nightLight'


def check_clear(page):
    expect(page.locator('.nightLight')).to_have_count(0)
    expect(page.locator(f'{TABLE}[data-ornament],{TABLE}[data-footprint]')).to_have_count(0)


def check_night(page, kind):
    canvas = page.locator(TABLE + '[data-footprint]')
    expect(canvas).to_have_attribute('data-ornament', kind)
    expect(page.locator(TABLE + '[data-tea]')).to_have_count(0)
    check_steam(page, False)
    # The footprint radius is in width units. Only the centre must avoid
    # the UI, as the surrounding pool and light can extend below its edges.
    issues = canvas.evaluate("""c => {
        const b = c.getBoundingClientRect()
        const targets = '.portraitLayer .boardFaces i,.riverCard,[data-hand],button'
        return c.dataset.footprint.split('|').flatMap(group => {
            const parts = group.split(',')
            const [u,v,r] = parts.map(Number)
            if (parts.length !== 3 || ![u,v,r].every(n => n > 0 && n < 1))
                return [['invalid footprint',group]]
            const x = b.left+u*b.width, y = b.top+v*b.height
            if (x<0 || y<0 || x>=innerWidth || y>=innerHeight) return [['offscreen',x,y]]
            return [...document.querySelectorAll(targets)].flatMap(el => {
                const box = el.getBoundingClientRect()
                if (!box.width || !box.height || getComputedStyle(el).visibility === 'hidden') return []
                return x>=box.left && x<=box.right && y>=box.top && y<=box.bottom ?
                    [[el.dataset.ui || el.className,box.toJSON(),{x,y}]] : []
            })
        })
    }""")
    assert not issues, (kind, issues)
    hits = controls(page, 'play')
    assert not hits, hits
    layer = page.locator(LIGHT)
    expect(layer).to_be_visible()
    expect(layer).to_have_css('pointer-events', 'none')
    spots = layer.locator('.pond' if kind == 'koi' else '.lamplight')
    expect(spots).to_have_count(len(canvas.get_attribute('data-footprint').split('|')))
    for spot in spots.all():
        expect(spot).to_be_visible()
        expect(spot.locator('i').first).to_be_visible()
        assert spot.evaluate("""el => el.getAnimations({subtree:true})
            .some(a => a.playState === 'running')"""), kind


def theme(page, name):
    page.locator('[data-ui=menu]').tap()
    choose_theme(page, name)
    page.locator('.menuBox [data-ui=close]').tap()
    board(page, 'high')


def exercise(page, origin, size):
    w, h = SIZES[size]
    page.set_viewport_size({'width': w, 'height': h})
    page.goto(origin + '/practice?view=3d&table=moon&scene=play&quality=high')
    board(page, 'high')
    expect(page.locator('.handKey')).to_have_count(14)
    tile = page.locator('.handKey').nth(4)
    for kind in ('koi', 'lantern'):
        if kind == 'lantern':
            theme(page, 'silk')
        check_night(page, kind)
        check_static(page)
        if kind == 'koi':
            tile.tap()
        expect(tile).to_have_attribute('aria-pressed', 'true')
        choose(page, 'low')
        expect(page.locator(TABLE)).to_have_attribute('data-ornament', kind)
        expect(page.locator(LIGHT)).to_have_js_property('hidden', True)
        expect(page.locator(LIGHT)).to_be_hidden()
        choose(page, 'high')
        page.emulate_media(reduced_motion='reduce')
        settle(page)
        expect(page.locator(LIGHT)).to_have_css('display', 'none')
        page.emulate_media(reduced_motion='no-preference')
        settle(page)
        check_night(page, kind)
        if size == 'phone':
            # Low landscape height leaves no gap for the side rails.
            page.set_viewport_size({'width': 960, 'height': 320})
            settle(page)
            board(page, 'high')
            check_clear(page)
            page.set_viewport_size({'width': w, 'height': h})
            settle(page)
            board(page, 'high')
            check_night(page, kind)
        expect(tile).to_have_attribute('aria-pressed', 'true')

    toggle = page.get_by_role('button', name='3D 牌桌', exact=True)
    for enabled in (False, True):
        page.locator('[data-ui=menu]').tap()
        toggle.tap()
        expect(toggle).to_have_attribute('aria-pressed', str(enabled).lower())
        page.locator('.menuBox [data-ui=close]').tap()
        expect(tile).to_have_attribute('aria-pressed', 'true')
        if enabled:
            board(page, 'high')
            check_night(page, 'lantern')
        else:
            expect(page.locator(CANVAS)).to_have_count(0)
            check_clear(page)
            expect(page.locator('.handLayer')).to_have_css('opacity', '1')
            hits = controls(page, 'play')
            assert not hits, hits
    theme(page, 'jade')
    check_clear(page)
    check_tea(page)
    check_steam(page, True)
    theme(page, 'moon')
    check_night(page, 'koi')
    expect(tile).to_have_attribute('aria-pressed', 'true')
    tile.tap()
    expect(page.locator('.handKey')).to_have_count(13)
    # The demo schedules the next turn after the discard settles. That turn
    # legitimately changes the scene. Measure idle draws after its prompt.
    expect(page.locator('[data-ui=step], [data-a="胡"]').first).to_be_visible()
    board(page, 'high')
    check_static(page)
    print('PASS', size, '锦鲤、宫灯、光影、静帧、切桌、回退与出牌', flush=True)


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
        for size in SIZES:
            exercise(page, origin, size)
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
