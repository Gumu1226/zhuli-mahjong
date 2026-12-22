"""Run after building with python -B tests/ai_entry.py. Only loopback and file URLs."""
import argparse
from contextlib import contextmanager
import subprocess
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

from ai_play import hand, ui
from replay import check_record, play, snapshot
from studio_views import ROOT


@contextmanager
def no_api(page):
    # Observe only this seat. The three friends keep polling the live room.
    traffic = []

    def sent(request):
        if urlsplit(request.url).path == '/api':
            traffic.append(('request', request.method))

    def received(response):
        if urlsplit(response.url).path == '/api':
            traffic.append(('response', response.status))

    page.on('request', sent)
    page.on('response', received)
    try:
        yield
        assert not traffic, f'陪练期间访问了好友房接口 {traffic}'
    finally:
        page.remove_listener('request', sent)
        page.remove_listener('response', received)


def opening(page):
    expect(page.locator('#jade[data-solo]')).to_be_visible()
    expect(ui(page, 'resetSwap')).to_be_visible()
    expect(page.locator('.handKey')).to_have_count(14)
    return hand(page)


def start(page):
    ui(page, 'ai').tap()
    ui(page, 'startAI').tap()
    return opening(page)


def quit_game(page, cancel=False):
    ui(page, 'menu').tap()
    ui(page, 'quitAI').tap()
    if cancel:
        before = hand(page)
        ui(page.locator('.quitAIBox'), 'close').tap()
        ui(page.locator('.menuBox'), 'close').tap()
        assert opening(page) == before, '取消退出后手牌变化'
        ui(page, 'menu').tap()
        ui(page, 'quitAI').tap()
    ui(page, 'confirmQuitAI').tap()
    expect(ui(page, 'ai')).to_be_visible()
    expect(page.locator('#jade[data-solo]')).to_have_count(0)


def reload_entry(page, url, invited=False):
    with no_api(page):
        page.goto(url)
        if invited:
            expect(page.locator('#code')).to_have_value('12345678')
        else:
            ui(page, 'toggleScenes').tap()
            ui(page.locator('.scenes'), 'home').tap()
        before = start(page)
        if invited:
            edit_profile(page, 11)
        save = "JSON.parse(sessionStorage.getItem('zhuli-solo-v1'))"
        checkpoint = page.evaluate(save)
        assert checkpoint['format'] == 2
        page.reload()
        assert opening(page) == before, f'刷新未恢复原手牌 {url}'
        restored = page.evaluate(save)
        assert restored['id'] != checkpoint['id']
        for key in ('format', 'seed', 'level', 'steps', 'moves', 'name', 'avatar', 'rivals'):
            assert restored[key] == checkpoint[key]
        if invited:
            expect(page.locator('.boardFaces .at0.portrait.p11')).to_be_visible()
            expect(page.locator('.boardInfo .seat').first).to_contain_text('竹林练手')
        quit_game(page, cancel=invited)
        if invited:
            expect(page).to_have_url(url)
            expect(page.locator('#code')).to_have_value('12345678')
            expect(page.locator('#join')).to_be_enabled()
            page.reload()
            expect(page.locator('#code')).to_have_value('12345678')
            expect(page.locator('#jade[data-solo], .aiSetup')).to_have_count(0)
    print('PASS', url, '陪练刷新、退出', flush=True)


def practice_turn(page):
    ui(page, 'advice').tap()
    ui(page, 'selectAI').tap()
    page.get_by_role('button', name='确认换牌').tap()
    page.locator('[data-a="摇骰子"]').tap()
    page.locator('.suitChoice').first.tap()
    expect(page.locator('.turnIndicator')).to_be_visible()
    expect(page.locator('.handKey:enabled').first).to_be_visible()


def edit_profile(page, avatar):
    before = hand(page)
    ui(page, 'menu').tap()
    ui(page.locator('.menuBox'), 'profile').tap()
    page.locator('#profileName').fill('竹林练手')
    ui(page, f'avatar{avatar}').tap()
    ui(page, 'saveProfile').tap()
    expect(page.locator('.boardInfo .seat').first).to_contain_text('竹林练手')
    expect(page.locator(f'.boardFaces .at0.p{avatar}')).to_be_visible()
    assert hand(page) == before, '修改陪练资料后手牌变化'


def friends(pages, origin):
    play(pages, origin)
    page = pages[3]
    room = page.url
    before = snapshot(page)
    assert before['me'] == 3 and before['phase'] == 'end' and before['final']
    me = before['players'][3]
    check_record(page, before)
    resume = page.locator('#resume button')
    for offline in (False, True):
        ui(page, 'home').tap()
        expect(resume).to_be_visible()
        if offline:
            page.context.set_offline(True)
            resume.tap()
            expect(page.locator('.net')).to_contain_text('正在重连')
        with no_api(page):
            start(page)
            if offline:
                expect(page.locator('.net')).to_have_text('')
                page.context.set_offline(False)
            practice_turn(page)
            if not offline:
                edit_profile(page, (me['avatar'] + 1) % 4)
            quit_game(page)
            expect(resume).to_be_enabled()
        resume.tap()
        expect(page.locator('.awards [data-seat-index="3"]')).to_contain_text('我 · ' + me['name'])
        expect(page).to_have_url(room)
        assert snapshot(page) == before, '回桌后原座位、好友资料或结算变化'
        check_record(page, before)
        print('PASS', '离线回桌失败后转陪练' if offline else '好友局后陪练并修改资料', '退出后回原桌', flush=True)


# Two copies of the same tab can make different choices on the final turn.
# This checkpoint has no wall left. Both discards are legal and settle differently.
LAST_TURN = {
    'format': 1, 'id': '5'*24, 'level': 'normal', 'name': '竹影', 'avatar': 3,
    'seed': [7, 12345678, 87654321, 31415926], 'rivals': ['青禾', '阿满', '子墨'],
    'steps': 77, 'moves': ('换4,12,13 缺0 打4 过 打6 打18 打18 打18 打2 过 打13 打14 过 过 打19 '
                          '打18 打7 过 打0 打25 打8 过 打24 打21 过 打7 打24 打19 打1').split()
}


def narrow_review(page):
    # Landscape Safari with both bars, the home indicator and a notch.
    page.set_viewport_size({'width': 932, 'height': 269})
    page.evaluate("""() => {
        const style = document.getElementById('jade').style
        style.setProperty('--safe-l', '59px')
        style.setProperty('--safe-r', '59px')
        style.setProperty('--safe-b', '21px')
        window.dispatchEvent(new Event('resize'))
    }""")
    ui(page, 'coach').tap()
    choices = page.locator('.coachBox [data-ui^="jumpDecision-"]')
    jump = choices.nth(2)
    step = jump.get_attribute('data-ui').split('-')[1]
    jump.tap()
    expect(page.locator('.reelBar input')).to_have_value(step)
    page.wait_for_function("""() => {
        const bounds = selector => document.querySelector(selector)?.getBoundingClientRect()
        const desk = bounds('#desk'), bar = bounds('.reelBar')
        const label = bounds('.fieldLayer > g:last-child')
        const seat = bounds('[data-seat="3"]')
        return desk && label && seat && bar && label.bottom < seat.top &&
            desk.width < 3.7*desk.height && desk.bottom <= bar.top+1 && bar.width >= 931
    }""")
    ui(page, 'runFilm').tap()
    expect(ui(page, 'runFilm')).to_have_text('暂停')
    page.set_viewport_size({'width': 269, 'height': 932})
    expect(page.locator('#desk')).to_be_hidden()
    page.set_viewport_size({'width': 932, 'height': 269})
    expect(ui(page, 'runFilm')).to_have_text('播放')
    expect(page.locator('.reelBar input')).to_have_value(step)
    ui(page, 'endPlayback').tap()
    expect(page.locator('.coachBox')).to_be_visible()
    ui(page, 'close').tap()


def divergent_tabs(page, origin):
    page.goto(origin)
    # Like a duplicate tab, the two clients share local storage and start
    # with distinct session storage areas containing the same exact deal.
    sibling = page.context.new_page()
    sibling.goto(origin)
    for current in (page, sibling):
        current.evaluate("s => sessionStorage.setItem('zhuli-solo-v1', JSON.stringify(s))", LAST_TURN)
        current.goto(origin + '/?mode=ai')
        expect(current.locator('.turnIndicator')).to_contain_text('余 0 张')
    assert hand(page) == hand(sibling)
    for current, face, points in [(page, '4条', -4), (sibling, '3筒', -5)]:
        tile = current.locator(f'.handKey[aria-label="{face}"]').first
        tile.tap()
        tile.tap()
        expect(current.locator('.showdown .myAward')).to_contain_text(str(points))
        if current == page:
            narrow_review(current)
        ui(current, 'currentReplay').tap()
        ui(current, 'advance').tap()
        expect(current.locator('.reelBar input')).to_have_value('1')
        expect(current.locator('.swapTray .diceResult')).to_have_count(0)
        current.locator('.reelBar input').evaluate("""el => {
            el.value = el.max
            el.dispatchEvent(new Event('input', {bubbles:true}))
        }""")
        expect(current.locator('.moveLayer .stat')).to_contain_text(f'我 {points} 分')
        ui(current, 'endPlayback').tap()
    assert page.evaluate("""Object.keys(localStorage).filter(k=>k.startsWith('zhuli-reel-v1-')).length""") == 2
    page.context.close()
    print('PASS 复制陪练标签后选择不同，分别保留各自的实得分和复盘', flush=True)


def full_storage(page, origin):
    # The browser can read previously saved data and remove it, but it cannot
    # allocate any space for the next checkpoint or the completed replay.
    with no_api(page):
        page.goto(origin)
        page.evaluate("s => sessionStorage.setItem('zhuli-solo-v1', JSON.stringify(s))", LAST_TURN)
        page.add_init_script("""Storage.prototype.setItem = () => {
            throw new DOMException('Full', 'QuotaExceededError')
        }""")
        page.goto(origin + '/?mode=ai')
        expect(page.locator('.turnIndicator')).to_contain_text('余 0 张')
        tile = page.locator('.handKey[aria-label="4条"]').first
        tile.tap()
        tile.tap()
        expect(page.locator('.showdown .myAward')).to_contain_text('-4')
        ui(page, 'coach').tap()
        expect(page.locator('.coachBox .lessonRow').first).to_be_visible()
        ui(page, 'close').tap()
        ui(page, 'home').tap()
        ui(page, 'archive').tap()
        expect(page.locator('.recordNote')).to_contain_text('仅本页有效')
        expect(page.locator('.matchRow')).to_have_count(1)
        ui(page, 'reviewRecord').tap()
        expect(page.locator('.reelBar')).to_be_visible()
        ui(page, 'endPlayback').tap()
        page.reload()
        ui(page, 'archive').tap()
        expect(page.locator('.matchRow')).to_have_count(0)
    page.close()
    print('PASS 存储已满仍可打完、看建议和临时复盘，刷新后不留记录', flush=True)


def exercise(browser, origin):
    errors = []

    def client(offline=False):
        page = browser.new_page(viewport=dict(width=844, height=390), has_touch=True,
                                reduced_motion='reduce', service_workers='block', offline=offline)
        page.set_default_timeout(10000)
        page.on('pageerror', lambda error: errors.append(str(error)))
        return page

    for url in (origin + '/?view=3d#12345678', origin + '/practice?view=3d&scene=play',
                (ROOT / 'preview.html').as_uri() + '?scene=play'):
        page = client(offline=url.startswith('file:'))
        try:
            reload_entry(page, url, invited='#' in url)
        finally:
            page.close()
    context = browser.new_context(viewport=dict(width=844, height=390), has_touch=True,
                                  reduced_motion='reduce', service_workers='block')
    context.set_default_timeout(10000)
    context.on('weberror', lambda error: errors.append(str(error.error)))
    divergent_tabs(context.new_page(), origin)
    full_storage(client(), origin)
    friends([client() for _ in range(4)], origin)
    assert not errors, errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser', choices=['webkit', 'chromium', 'both'], default='both')
    args = parser.parse_args()
    with subprocess.Popen(['node', 'tests/fixture.mjs'], cwd=ROOT, stdout=subprocess.PIPE) as proc:
        try:
            origin = 'http://127.0.0.1:' + str(int(proc.stdout.readline()))
            with sync_playwright() as pw:
                for name in (['webkit', 'chromium'] if args.browser == 'both' else [args.browser]):
                    print('START', name, flush=True)
                    browser = getattr(pw, name).launch(**({'channel': name} if name == 'chromium' else {}))
                    try:
                        exercise(browser, origin)
                    finally:
                        browser.close()
        finally:
            proc.terminate()


if __name__ == '__main__':
    main()
