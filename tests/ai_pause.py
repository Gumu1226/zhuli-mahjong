"""Run python -B tests/ai_pause.py after building. Loopback only."""
import argparse

from playwright.sync_api import expect, sync_playwright

from ai_play import hand, ui
from studio_views import local_server
from webgl_rooms import check_gl


PHONE = dict(width=568, height=320)
# Reuse the reproducible opening from solo.test.mjs in a fresh browser context.
DEAL = """
sessionStorage.setItem('zhuli-solo-v1', JSON.stringify({
    format: 2, level: 'normal', name: '竹影', avatar: 3, id: 'a'.repeat(24),
    rivals: ['青禾', '阿满', '子墨'], seed: [20261222, 12345678, 87654321, 31415926],
    steps: 0, moves: []
}))
"""


def steps(page):
    return page.evaluate("JSON.parse(sessionStorage.getItem('zhuli-solo-v1')).steps")


def paused(page, position):
    assert steps(page) == position
    page.clock.run_for(2000)
    assert steps(page) == position, '暂停期间陪练仍在行动'


def rotate(page, viewport):
    page.set_viewport_size(viewport)
    # Let native layout observers run before advancing the mocked bot timers.
    page.evaluate("""() => new Promise(done => new ResizeObserver((_, observer) => {
        observer.disconnect()
        done()
    }).observe(document.documentElement))""")


def exercise(page, origin):
    errors = []

    def guard(route):
        req = route.request
        if req.method == 'GET' and req.url.startswith(origin + '/'):
            response = route.fetch(max_redirects=0)
            if response.ok:
                return route.fulfill(response=response)
        errors.append(req.url)
        route.abort()

    page.route('**/*', guard)
    page.route_web_socket('**/*', lambda ws: (errors.append(ws.url), ws.close()))
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.clock.install(time=1000)
    page.add_init_script(DEAL)
    page.goto(origin + '/?mode=ai&view=3d&quality=low')
    check_gl(page)
    page.clock.pause_at(2000)
    selected = page.locator('.handKey[aria-pressed=true]')
    ui(page, 'advice').tap()
    ui(page, 'selectAI').tap()
    expect(selected).to_have_count(3)
    assert steps(page) == 0
    page.get_by_role('button', name='确认换牌').tap()
    rotate(page, dict(width=PHONE['height'], height=PHONE['width']))
    expect(page.locator('.rotate')).to_be_visible()
    expect(page.locator('#desk')).to_be_hidden()
    paused(page, 1)

    rotate(page, PHONE)
    expect(page.locator('#desk')).to_be_visible()
    page.clock.run_for(1200)
    check_gl(page)
    roll = page.locator('[data-a="摇骰子"]')
    expect(roll).to_be_visible()
    expect(ui(page, 'advice')).to_be_disabled()
    paused(page, 4)
    roll.tap()
    page.clock.run_for(2000)
    expect(page.locator('.suitChoice')).to_have_count(3)
    assert steps(page) == 5
    pace = ui(page, 'pace')
    expect(pace).to_have_text('1×')
    pace.tap()
    expect(pace).to_have_text('2×')
    cards = hand(page)
    missing = max(cards, key=cards.count)[-1]
    page.get_by_role('button', name='缺' + missing, exact=True).tap()
    ui(page, 'menu').tap()
    menu = page.locator('.menuBox')
    expect(menu).to_be_visible()
    paused(page, 6)
    ui(menu, 'close').tap()
    page.clock.run_for(1000)
    assert steps(page) == 9

    ui(page, 'advice').tap()
    suggestion = page.locator('.suggestion b').inner_text()
    ui(page, 'selectAI').tap()
    page.clock.run_for(1000)
    expect(selected).to_have_count(1)
    assert suggestion == '打出 ' + selected.get_attribute('aria-label')
    assert steps(page) == 9 and hand(page) == cards, '选中建议后自动出牌'
    kind = page.locator('.move [data-a^="打"]').get_attribute('data-a')[1:]
    rect = selected.bounding_box()
    x, y = rect['x'] + rect['width']/2, rect['y'] + rect['height']/2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x, y - 80, steps=5)
    expect(page.locator('.dragHint')).to_contain_text('松手打出')
    page.mouse.up()
    expect(page.locator('.handKey')).to_have_count(13)
    expect(page.locator('.riverCard[data-side="0"] .discardTile')).to_have_attribute('data-kind', kind)
    assert steps(page) == 10
    assert not errors, errors


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser', choices=['chromium', 'webkit', 'both'], default='both')
    engine = parser.parse_args().browser
    with local_server(None) as origin, sync_playwright() as pw:
        for name in (['chromium', 'webkit'] if engine == 'both' else [engine]):
            options = {'channel': name} if name == 'chromium' else {}
            with getattr(pw, name).launch(**options) as browser:
                page = browser.new_page(viewport=PHONE, has_touch=True, reduced_motion='reduce',
                                        service_workers='block')
                exercise(page, origin)
                print('PASS', name, '窄屏 3D 陪练、旋转与设置暂停、倍速、提示选牌、上滑出牌', flush=True)
