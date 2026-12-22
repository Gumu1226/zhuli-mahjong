"""Live lobby smoke test. Set BROWSER to webkit (default), chromium or both."""
import os
from pathlib import Path
import re
import subprocess

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
SIZES = ((568, 320, 0, 0), (844, 283, 59, 19), (1180, 820, 0, 20))


def frame(page, size):
    width, height, side, bottom = size
    page.set_viewport_size(dict(width=width, height=height))
    page.locator('#jade').evaluate("""(root, [side, bottom]) => {
        root.style.setProperty('--safe-l', side+'px')
        root.style.setProperty('--safe-r', side+'px')
        root.style.setProperty('--safe-b', bottom+'px')
    }""", [side, bottom])
    page.wait_for_function("""() =>
        Math.abs(document.querySelector('#desk').getBoundingClientRect().width-innerWidth)<1 &&
        Math.abs(document.querySelector('.floor').clientHeight-innerHeight)<1""")


def check_targets(page, modal=False):
    # Test actual hit targets before Playwright gets a chance to scroll them into view.
    problems = page.evaluate("""async modal => {
        await document.fonts.ready
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
        const root = document.querySelector(modal ? '#overlay [role=dialog]' : '.salon')
        const issues = []
        const controls = node => [...node.querySelectorAll('button,input,a[href]')]
            .filter(el => !el.disabled && el.getClientRects().length &&
                    getComputedStyle(el).visibility === 'visible')
        function hit(el) {
            const r = el.getBoundingClientRect()
            return document.elementFromPoint(r.x+r.width/2, r.y+r.height/2)
        }
        for (const el of controls(root)) {
            const r = el.getBoundingClientRect()
            if (r.left < -1 || r.top < -1 || r.right > innerWidth+1 ||
                r.bottom > innerHeight+1 || !el.contains(hit(el)))
                issues.push([el.id || el.dataset.ui || el.innerText, r.toJSON()])
        }
        if (modal) {
            const overlay = document.querySelector('#overlay')
            for (const el of controls(document.querySelector('.salon')))
                if (!overlay.contains(hit(el))) issues.push(['unshielded', el.id || el.dataset.ui])
        }
        return issues
    }""", modal)
    assert not problems, (page.viewport_size, problems)


def dialog(page, kind):
    box = page.locator('#overlay .' + kind + 'Box')
    expect(box).to_be_visible()
    check_targets(page, modal=True)
    return box


def close(box):
    box.locator('[data-ui=close]').tap()
    expect(box).to_be_hidden()


def create_room(page):
    for size in SIZES:
        frame(page, size)
        check_targets(page)
        page.locator('.salon [data-ui=rules]').tap()
        close(dialog(page, 'rules'))
        page.locator('#create').tap()
        box = dialog(page, 'setup')
        box.locator('[data-ui=cfg-rounds-0]').tap()
        expect(box.locator('[data-ui=cfg-cumulative-0]')).to_be_disabled()
        box.locator('[data-ui=cfg-rounds-2]').tap()
        for tab in (1, 2, 0):
            choice = box.locator(f'[data-ui=cfg-page-{tab}]')
            choice.tap()
            expect(choice).to_have_attribute('aria-pressed', 'true')
            check_targets(page, modal=True)
        expect(box.locator('[data-ui=cfg-rounds-2]')).to_have_attribute('aria-pressed', 'true')
        if size != SIZES[-1]:
            close(box)

    box.locator('[data-ui=confirmRoom]').tap()
    expect(page).to_have_url(re.compile(r'#[1-9][0-9]{7}$'))
    code = page.url.split('#')[1]
    expect(page.locator('.roomNumber strong')).to_have_text(code)
    expect(page.locator('.guest.empty')).to_have_count(3)
    page.locator('.rosterActions [data-ui=rules]').tap()
    rules = dialog(page, 'rules')
    expect(rules.locator('.roomCard')).to_contain_text('8 局')
    close(rules)
    return code


def readiness(host, player, index):
    # Return to zero after each seat so four ready players never trigger a deal.
    status = host.locator(f'.guest[data-seat-index="{index}"] > small')
    expect(status).to_have_text('未准备')
    for action, label, count in [('准备', '已准备', 1), ('取消准备', '未准备', 0)]:
        player.get_by_role('button', name=action, exact=True).tap()
        expect(status).to_have_text(label)
        expect(host.locator('.gathering .cap small')).to_contain_text(f'{count}/4')


def run(browser, origin):
    errors = []

    def new_page():
        page = browser.new_page(viewport=dict(width=568, height=320), is_mobile=True,
                                has_touch=True, reduced_motion='reduce', service_workers='block')
        page.set_default_timeout(6800)
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.route('**/*', lambda route: route.continue_()
                   if route.request.url.startswith(origin + '/') else route.abort())
        page.add_init_script("""Object.defineProperty(navigator, 'clipboard', {
            value: {writeText: async text => { window.copied = text }}
        })""")
        page.goto(origin)
        expect(page.locator('#create')).to_be_visible()
        return page

    host = new_page()
    code = create_room(host)
    for index, size in enumerate(SIZES):
        frame(host, size)
        check_targets(host)
        host.evaluate('window.copied = null')
        host.locator('.roomNumber [data-ui=roomCopy]').tap()
        host.wait_for_function('code => window.copied === code', arg=code)
        host.locator('.openSeat').nth(index).tap()
        invite = dialog(host, 'invite')
        expect(invite.locator('.codeCopy')).to_contain_text(code)
        close(invite)
        host.locator('.rosterActions [data-ui=invite]').tap()
        invite = dialog(host, 'invite')
        invite.locator('[data-ui=copy]').tap()
        host.wait_for_function('url => window.copied === url', arg=origin + '/#' + code)
        close(invite)
        readiness(host, host, 0)

    for index, size in enumerate(SIZES, 1):
        guest = new_page()
        frame(guest, size)
        guest.locator('#code').fill(code)
        guest.locator('#join').tap()
        expect(guest.locator('.guest').nth(index)).to_contain_text('（我）')
        check_targets(guest)
        readiness(host, guest, index)
    assert not errors, errors


def main():
    engine = os.getenv('BROWSER', 'webkit')
    if engine not in ('webkit', 'chromium', 'both'):
        raise ValueError('BROWSER must be webkit, chromium or both')
    with subprocess.Popen(['node', 'tests/loopback.mjs'], cwd=ROOT, stdout=subprocess.PIPE) as server:
        try:
            origin = 'http://127.0.0.1:' + str(int(server.stdout.readline()))
            with sync_playwright() as pw:
                for name in (('webkit', 'chromium') if engine == 'both' else (engine,)):
                    browser = getattr(pw, name).launch()
                    try:
                        run(browser, origin)
                        print('PASS salon', name, flush=True)
                    finally:
                        browser.close()
        finally:
            if server.poll() is None:
                server.terminate()


if __name__ == '__main__':
    main()
