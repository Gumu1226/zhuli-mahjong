"""Run from the project root with Node and Playwright's full Chromium."""
import subprocess

from playwright.sync_api import expect, sync_playwright


def check_gl(page):
    canvas = page.locator('#desk canvas.table3d[data-ready="true"]')
    expect(canvas).to_be_visible(timeout=15000)
    assert canvas.evaluate("""el => {
        const gl = el.getContext('webgl2')
        return gl && !gl.isContextLost() && gl.drawingBufferWidth > 0 && gl.drawingBufferHeight > 0
    }"""), "牌桌没有可用的 WebGL2 上下文"


def state(page):
    return page.evaluate("""async () => {
        const code = location.hash.slice(1)
        const token = localStorage.getItem('bamboo-' + code)
        const response = await fetch('/api', {method:'POST', headers:{'Content-Type':'application/json'},
            body:JSON.stringify({op:'state', code, token})})
        return response.json()
    }""")


def check_river(page, seat, face):
    page.locator('.readRiver').click()
    row = page.locator('.publicRow').nth((-seat) % 4)
    expect(row.locator('.publicTiles svg')).to_have_attribute('aria-label', face + ' 最近打出')
    expect(page.locator('.publicTiles svg')).to_have_count(1)
    page.locator('.riverBox [data-ui=close]').click()


def play(browser, origin):
    errors = []
    pages = [browser.new_page(viewport={'width': 1024, 'height': 512},
                              reduced_motion='no-preference' if i < 2 else 'reduce')
             for i in range(4)]
    dealer = pages[0]
    for seat, page in enumerate(pages):
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.set_default_timeout(10000)
        if seat == 0:
            page.goto(origin + '/')
            page.locator('[data-ui=view3d]').click()
            page.locator('#create').click()
            page.locator('[data-ui=confirmRoom]').click()
            expect(page.locator('[data-ui=invite]')).to_be_visible()
            code = page.url.split('#')[1]
        else:
            page.goto(origin + ('/?view=3d#' if seat == 1 else '/#') + code)
            page.locator('#join').click()
        expect(page.locator('.guest').nth(seat)).to_contain_text('（我）')
    for page in pages:
        expect(page.locator('.guest:not(.empty)')).to_have_count(4)
        page.get_by_role('button', name='准备', exact=True).click()

    for seat, page in enumerate(pages):
        expect(page.locator('.handKey')).to_have_count(14 if seat == 0 else 13)
        if seat < 2:
            check_gl(page)
        # Let the server pick a legal triple for this randomly dealt hand.
        triple = state(page)['actions'][0]
        assert triple.startswith('换')
        for index in triple[1:].split(','):
            page.locator(f'.handKey[data-pick="{index}"]').click()
        page.get_by_role('button', name='确认换牌').click()
    # All seats lack the same suit so no one can claim the first discard.
    expect(dealer.locator('.seat').first).to_contain_text('定缺中')
    suit = dealer.locator('.handKey').first.get_attribute('aria-label')[-1]
    for page in pages:
        page.get_by_role('button', name='缺' + suit, exact=True).click()
    expect(dealer.locator('.readRiver')).to_be_visible()
    check_gl(dealer)
    for page in pages[:2]:
        expect(page.locator('.readRiver')).to_be_visible()
        page.evaluate("""()=>{
            window.seen = new Set()
            const canvas=document.querySelector('.table3d')
            new MutationObserver(()=>seen.add(canvas.dataset.motion)).observe(canvas,{attributes:true})
        }""")
    tile = dealer.locator('.handKey:enabled').first
    face = tile.get_attribute('aria-label')
    assert face.endswith(suit)
    tile.click()
    expect(tile).to_have_attribute('aria-pressed', 'true')
    tile.click()
    expect(dealer.locator('.handKey')).to_have_count(13)
    check_gl(dealer)
    for seat, page in enumerate(pages):
        check_river(page, seat, face)
    expect(pages[1].locator('.handKey')).to_have_count(14)
    for page in pages[:2]:
        expect(page.locator('.table3d')).to_have_attribute('data-motion','idle')
    assert dealer.evaluate("seen.has('cast')"), '庄家没有播放出牌动画'
    assert pages[1].evaluate("seen.has('draw')"), '下家没有播放摸牌动画'
    before = state(dealer)
    assert before['code'] == code and before['me'] == 0
    assert before['phase'] == 'play' and before['turn'] == 1
    print('PASS 四人开局、换三张、定缺、庄家点牌打出，四家牌河一致')

    for enabled in (False,True):
        dealer.locator('[data-ui=menu]').click()
        dealer.locator('[data-ui=view3d]').click()
        dealer.locator('[data-ui=close]').click()
        assert dealer.url.endswith('#'+code) and state(dealer) == before
        if enabled:
            check_gl(dealer)
        else:
            expect(dealer.locator('.table3d')).to_have_count(0)
            expect(dealer.locator('.handLayer')).to_have_css('opacity','1')
        check_river(dealer,0,face)
    print('PASS 联机中切换普通和 3D 牌桌，房号、座位、牌河和手牌不变')

    dealer.context.set_offline(True)
    expect(dealer.locator('.net')).to_contain_text('正在重连', timeout=15000)
    expect(pages[1].locator('.seat').first).to_contain_text('离线', timeout=16000)
    dealer.context.set_offline(False)
    expect(dealer.locator('.net')).to_have_text('', timeout=10000)
    expect(pages[1].locator('.seat').first).not_to_contain_text('离线')
    check_gl(dealer)
    assert state(dealer) == before
    dealer.reload()
    expect(dealer.locator('.handKey')).to_have_count(13)
    check_gl(dealer)
    check_river(dealer, 0, face)
    assert state(dealer) == before
    assert not errors, errors
    print('PASS 断网自动重连、刷新恢复原座位，手牌及牌局不变')


def main():
    # Ask the OS for a free loopback port on the real HTTP server.
    launch = """import {server} from './server.mjs'
        const app = server()
        app.listen(0, '127.0.0.1', () => console.log(app.address().port))"""
    with subprocess.Popen(['node', '--input-type=module', '-e', launch], stdout=subprocess.PIPE) as proc:
        try:
            origin = 'http://127.0.0.1:' + str(int(proc.stdout.readline()))
            with sync_playwright() as pw:
                browser = pw.chromium.launch(channel='chromium')
                try:
                    play(browser, origin)
                finally:
                    browser.close()
        finally:
            proc.terminate()


if __name__ == '__main__':
    main()
