"""Exercise two WebGL seats alongside two ordinary seats on both engines."""
import argparse
from contextlib import contextmanager
import subprocess

from playwright.sync_api import expect, sync_playwright


@contextmanager
def loopback():
    with subprocess.Popen(['node', 'tests/loopback.mjs'], stdout=subprocess.PIPE) as proc:
        try:
            yield 'http://127.0.0.1:' + str(int(proc.stdout.readline()))
        finally:
            proc.terminate()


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


def check_exchange(page, seat, dice, packets, animated):
    expect(page.locator('.suitChoice').first).to_be_visible(timeout=10000)
    expect(page.locator('.diceRoll')).to_have_count(0)
    assert page.evaluate('window.sawRoll') == animated, f'座位 {seat} 掷骰动画异常'
    current = state(page)
    total = sum(dice)
    direction = 2 if total % 2 else 3 if total % 4 == 0 else 1
    assert current['phase'] == 'choose' and current['me'] == seat
    assert current['dice'] == dice and current['direction'] == direction
    assert current['hand'][-3:] == packets[(seat - direction) % 4]
    expect(page.locator('.swapTray .diceResult')).to_have_attribute('data-dice', ','.join(map(str, dice)))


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
        # Record even short animations, resetting the observation on reload.
        page.add_init_script("""
            window.sawRoll = false
            new MutationObserver(() => {
                if (document.querySelector('.diceRoll')) window.sawRoll = true
            }).observe(document, {childList:true, subtree:true})
        """)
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

    packets = []
    for seat, page in enumerate(pages):
        expect(page.locator('.handKey')).to_have_count(14 if seat == 0 else 13)
        if seat < 2:
            check_gl(page)
        # Let the server pick a legal triple for this randomly dealt hand.
        initial = state(page)
        assert 'dice' not in initial and 'direction' not in initial
        triple = initial['actions'][0]
        assert triple.startswith('换')
        indices = triple[1:].split(',')
        packets.append([initial['hand'][int(index)] for index in indices])
        for index in indices:
            page.locator(f'.handKey[data-pick="{index}"]').click()
        page.get_by_role('button', name='确认换牌').click()

    roll = 'button[data-a="摇骰子"]'
    for seat, page in enumerate(pages):
        expect(page.locator('.boardFaces .confirmed')).to_have_count(4, timeout=10000)
        locked = state(page)
        assert locked['phase'] == 'swap' and 'dice' not in locked and 'direction' not in locked
        assert locked['actions'] == (['摇骰子'] if seat == 0 else [])
        assert not page.evaluate('window.sawRoll')
        if seat == 0:
            expect(page.locator(roll)).to_be_enabled()
            dealer_offer = locked['offer']
        else:
            expect(page.locator(roll)).to_have_count(0)
    dealer.reload()
    expect(dealer.locator(roll)).to_be_visible(timeout=10000)
    restored = state(dealer)
    assert restored['me'] == 0 and restored['phase'] == 'swap'
    assert restored['offer'] == dealer_offer and restored['actions'] == ['摇骰子']
    assert 'dice' not in restored and 'direction' not in restored and not dealer.evaluate('window.sawRoll')
    dealer.locator(roll).click()
    print('PASS 四家确认后仅庄家可摇骰，刷新保留已选牌和摇骰权限')

    expect(dealer.locator('.suitChoice').first).to_be_visible(timeout=10000)
    dice = state(dealer)['dice']
    assert len(dice) == 2 and all(value in range(1, 7) for value in dice)
    for seat, page in enumerate(pages):
        check_exchange(page, seat, dice, packets, animated=seat < 2)
    dealer.reload()
    check_exchange(dealer, 0, dice, packets, animated=False)
    print('PASS 四席骰点、方向及换入牌一致，减弱动画和定缺刷新均不播骰子')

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
    # No one made a move while the dealer was backgrounded. The first
    # real cast after a silent sync must still depart from the selected tile.
    dealer.evaluate("""() => {
        Object.defineProperty(document, 'hidden', {value:true, configurable:true})
        document.dispatchEvent(new Event('visibilitychange'))
    }""")
    with dealer.expect_response(lambda res: res.url == origin + '/api' and
                                res.request.post_data_json.get('op') == 'state' and
                                'waitFor' not in res.request.post_data_json) as foreground:
        dealer.evaluate("""() => {
            delete document.hidden
            document.dispatchEvent(new Event('visibilitychange'))
        }""")
    assert foreground.value.ok
    foreground.value.finished()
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
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser', choices=['chromium', 'webkit', 'both'], default='both')
    args = parser.parse_args()
    with loopback() as origin, sync_playwright() as pw:
        for name in (('chromium', 'webkit') if args.browser == 'both' else (args.browser,)):
            print('START', name, flush=True)
            options = {'channel': 'chromium'} if name == 'chromium' else {}
            browser = getattr(pw, name).launch(**options)
            try:
                play(browser, origin)
            finally:
                browser.close()


if __name__ == '__main__':
    main()
