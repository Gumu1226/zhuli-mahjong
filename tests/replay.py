"""Run after building, from the project root. Only synthetic loopback seats are used."""
import subprocess

from playwright.sync_api import expect, sync_playwright

from webgl_rooms import state


def play(pages, origin):
    dealer, second, third, viewer = pages
    for seat, page in enumerate(pages):
        page.goto(dealer.url if seat else origin)
        if seat:
            page.locator('#join').tap()
        else:
            page.locator('#create').tap()
            page.locator('[data-ui=cfg-rounds-0]').tap()
            page.locator('[data-ui=confirmRoom]').tap()
        expect(page.locator('.guest').nth(seat)).to_contain_text('（我）')
        page.get_by_role('button', name='准备', exact=True).tap()

    expect(viewer.locator('.handKey')).to_have_count(13)
    original = state(viewer)['hand']
    for page in pages:
        for i in range(3):
            page.locator(f'[data-pick="{i}"]').tap()
        page.get_by_role('button', name='确认换牌').tap()
    roll = dealer.locator('[data-a="摇骰子"]')
    expect(roll).to_be_enabled()
    for page in pages[1:]:
        expect(page.locator('[data-a="摇骰子"]:enabled')).to_have_count(0)
    roll.tap()
    for page in pages:
        page.get_by_role('button', name='缺筒' if page == dealer else '缺条').tap()
    expect(viewer.locator('.turnIndicator')).to_be_visible()
    exchanged = state(viewer)['hand']
    assert original != exchanged

    # The fourth seat misses the discard and two wins, then takes its own turn.
    viewer.context.set_offline(True)
    expect(viewer.locator('.net')).to_contain_text('正在重连')
    dealer.locator('.handKey:enabled[aria-label="1万"]').tap()
    dealer.locator('[data-a="打0"]').tap()
    second.locator('[data-a="胡"]').tap()
    third.locator('[data-a="自摸"]').tap()
    expect(dealer.locator('.seat').nth(2)).to_contain_text('自摸')
    expect(viewer.locator('.discardTile')).to_have_count(0)
    viewer.context.set_offline(False)
    expect(viewer.locator('.net')).to_have_text('', timeout=10000)
    viewer.locator('[data-a="自摸"]').tap()
    expect(viewer.locator('[data-ui=currentReplay]')).to_be_visible()
    return original, exchanged


def snapshot(page):
    result = state(page)
    result.pop('code')
    for seat in result['players']:
        seat.pop('online')  # Presence can change without a move.
    return result


def check_record(page, before):
    # Keep the seat credential inside the page. The replay must survive without
    # a saved room link, and must match the full server sequence for this seat.
    assert page.evaluate("""replay => {
        const code = location.hash.slice(1), token = localStorage.getItem('bamboo-' + code)
        const keys = Object.keys(localStorage).filter(k => k.startsWith('zhuli-reel-v1-'))
        if (!token || !code || keys.length !== 1) return false
        const raw = localStorage.getItem(keys[0])
        if (raw.includes(token) || raw.includes(code) || /"(code|token|requestId)":/.test(raw)) return false
        const row = JSON.parse(raw)
        return row.me === 3 && row.round === 1 && row.final && !row.solo &&
            row.key === replay.id + '-3' && keys[0] === 'zhuli-reel-v1-' + row.key &&
            JSON.stringify(row.frames) === JSON.stringify(replay.frames)
    }""", before['replay'])


def check_controls(page):
    issues = page.locator('.reelBar').evaluate("""async bar => {
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
        return [...bar.querySelectorAll('button,input')].flatMap(el => {
            const r = el.getBoundingClientRect()
            const hit = document.elementFromPoint(r.x + r.width/2, r.y + r.height/2)
            if (r.width > 0 && r.height > 0 && r.left >= -1 && r.top >= -1 &&
                r.right <= innerWidth+1 && r.bottom <= innerHeight+1 &&
                (el.disabled || el.contains(hit))) return []
            return [el.dataset.ui || el.type]
        })
    }""")
    assert not issues, issues


def drag(page, slider, forward):
    rect = slider.bounding_box()
    assert rect
    start, end = rect['x'] + 8, rect['x'] + rect['width'] - 8
    y = rect['y'] + rect['height'] / 2
    if not forward:
        start, end = end, start
    page.mouse.move(start, y)
    page.mouse.down()
    page.mouse.move(end, y, steps=10)
    page.mouse.up()
    expect(slider).to_have_value('6' if forward else '0')


def playback(page, original, exchanged, before):
    page.locator('[data-ui=currentReplay]').tap()
    bar = page.locator('#jade[data-review] .reelBar')
    expect(bar).to_be_visible()
    slider = bar.locator('input[type=range]')
    expect(slider).to_have_attribute('max', '6')
    previous = bar.locator('[data-ui=rewind]')
    advance = bar.locator('[data-ui=advance]')
    run = bar.locator('[data-ui=runFilm]')
    expect(previous).to_be_disabled()
    check_controls(page)

    for i, event in enumerate(('开局发牌', '换给下家', '四家定缺', '打出 1万', '点炮', '自摸', '自摸')):
        if i:
            advance.tap()
        expect(slider).to_have_value(str(i))
        expect(bar.locator('.scrub span')).to_contain_text(event)
        if i == 1:
            assert before['replay']['frames'][i][12] == [2, 4]
            expect(page.locator('.swapTray .diceResult[data-dice="2,4"]')).to_be_visible()
        else:
            expect(page.locator('.swapTray .diceResult')).to_have_count(0)
        expect(page.locator('#desk[inert]')).to_have_count(1)
        expect(page.locator('#desk .handKey:enabled, #desk [data-a]:enabled')).to_have_count(0)
        expect(page.locator('.discardTile')).to_have_count(int(i >= 3))
        if i >= 3:
            expect(page.locator('.riverCard[data-side="1"] .discardTile')).to_have_attribute('data-kind', '0')
        expect(page.locator('.boardFaces .settled')).to_have_count(max(0, i - 3))
        tiles = page.locator('.handLayer [data-hand]').evaluate_all("""nodes => {
            const hand = []
            for (const tile of nodes)
                hand[+tile.dataset.hand] = Number(tile.querySelector('use').getAttribute('href').slice(2))
            return hand
        }""")
        assert tiles == (original if i == 0 else exchanged if i < 5 else before['hand'])
    expect(advance).to_be_disabled()
    expect(run).to_have_text('重播')
    previous.tap()
    expect(slider).to_have_value('5')
    # Tap the drawn hand where a live self-draw or discard would be possible.
    tile = page.locator('.handLayer [data-hand="13"]').bounding_box()
    assert tile
    page.touchscreen.tap(tile['x'] + tile['width']/2, tile['y'] + tile['height']/2)
    expect(slider).to_have_value('5')
    advance.tap()
    drag(page, slider, False)
    expect(page.locator('.discardTile')).to_have_count(0)
    advance.tap()
    advance.tap()
    bar.locator('[data-ui=keyStep]').tap()
    expect(slider).to_have_value('4')
    expect(bar.locator('.scrub span')).to_contain_text('点炮')

    page.set_viewport_size(dict(width=568, height=320))
    check_controls(page)
    expect(slider).to_have_value('4')
    drag(page, slider, False)
    drag(page, slider, True)
    speed = bar.locator('[data-ui=filmSpeed]')
    speed.tap()
    expect(speed).to_have_text('2×')
    run.tap()
    expect(run).to_have_text('暂停')
    expect(slider).to_have_value('1')
    run.tap()
    expect(run).to_have_text('播放')
    paused = slider.input_value()
    page.set_viewport_size(dict(width=844, height=283))
    check_controls(page)
    # Wait longer than one 2x key frame to catch an uncancelled play timer.
    page.wait_for_timeout(1100)
    expect(slider).to_have_value(paused)
    assert snapshot(page) == before
    bar.locator('[data-ui=endPlayback]').tap()
    expect(page.locator('#jade[data-review], .reelBar, #desk[inert]')).to_have_count(0)
    expect(page.locator('[data-ui=currentReplay]')).to_be_visible()
    assert snapshot(page) == before


def archive(page, before):
    page.locator('[data-ui=home]').tap()
    opener = page.locator('[data-ui=archive]')
    opener.tap()
    box = page.locator('.archiveBox')
    expect(box).to_be_visible()
    row = box.locator('.matchRow')
    expect(row).to_have_count(1)
    box.locator('[data-ui=archive-solo]').tap()
    expect(row).to_have_count(0)
    box.locator('[data-ui=archive-room]').tap()
    expect(row).to_contain_text('7 步')
    row.locator('summary').tap()
    expect(row.locator('details[open] .bill')).to_have_count(3)
    expect(row.locator('.stampSeats')).to_contain_text('-11')
    row.locator('summary').tap()
    row.locator('[data-ui=reviewRecord]').tap()
    bar = page.locator('#jade[data-review] .reelBar')
    expect(bar).to_be_visible()
    expect(bar.locator('input[type=range]')).to_have_value('0')
    bar.locator('[data-ui=endPlayback]').tap()
    expect(box).to_be_visible()
    row.locator('[data-ui=deleteRecord]').tap()
    page.locator('.eraseBox [data-ui=close]').tap()
    expect(row).to_have_count(1)
    row.locator('[data-ui=deleteRecord]').tap()
    page.locator('[data-ui=confirmDelete]').tap()
    expect(box).to_be_visible()
    expect(row).to_have_count(0)

    def deleted():
        assert page.evaluate("""id => {
            const keys = Object.keys(localStorage).filter(k => k.startsWith('zhuli-reel-v1-'))
            return keys.length === 1 && keys[0] === 'zhuli-reel-v1-' + id + '-3' &&
                localStorage.getItem(keys[0]).startsWith('-')
        }""", before['replay']['id'])

    deleted()
    box.locator('[data-ui=close]').tap()
    page.locator('#resume button').tap()
    expect(page.locator('.awards')).to_be_visible()
    page.reload()
    expect(page.locator('.awards')).to_be_visible()
    assert snapshot(page) == before
    expect(page.locator('[data-ui=currentReplay]')).to_have_count(0)
    deleted()
    page.locator('[data-ui=home]').tap()
    opener.tap()
    expect(box).to_be_visible()
    expect(row).to_have_count(0)


def exercise(browser, origin):
    errors, writes = [], []
    pages = [browser.new_page(viewport=dict(width=844, height=390), has_touch=True,
                              is_mobile=True, reduced_motion='reduce') for _ in range(4)]
    for page in pages:
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.set_default_timeout(10000)
    original, exchanged = play(pages, origin)
    viewer = pages[3]

    def observe(request):
        if request.method == 'POST' and request.url == origin + '/api':
            op = request.post_data_json['op']
            if op != 'state':
                writes.append(op)

    viewer.on('request', observe)
    before = snapshot(viewer)
    assert before['me'] == 3 and before['phase'] == 'end'
    assert [p['points'] for p in before['players']] == [-11, 1, 10, 0]
    check_record(viewer, before)
    playback(viewer, original, exchanged, before)
    archive(viewer, before)
    assert not writes, writes
    assert not errors, errors
    print('PASS', browser.browser_type.name, '断网补齐、逐帧复盘、播放与拖动、只读牌桌、战绩删除及刷新', flush=True)


if __name__ == '__main__':
    with subprocess.Popen(['node', 'tests/fixture.mjs'], stdout=subprocess.PIPE) as proc:
        try:
            origin = 'http://127.0.0.1:' + str(int(proc.stdout.readline()))
            with sync_playwright() as pw:
                for engine in (pw.webkit, pw.chromium):
                    browser = engine.launch()
                    try:
                        exercise(browser, origin)
                    finally:
                        browser.close()
        finally:
            proc.terminate()
