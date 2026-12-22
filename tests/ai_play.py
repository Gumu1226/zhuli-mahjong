"""Touch through six real AI games after building. Run python -B tests/ai_play.py.

Use --browser webkit --level hard to repeat just the WebKit 3D case.
No game hooks, online seats or external shares are used.
"""
import argparse
from contextlib import suppress
import re
from time import monotonic

from playwright.sync_api import Error, expect, sync_playwright

from studio_views import ROOT, local_server
from webgl_rooms import check_gl


CASES = {
    'easy': (568, 320, 'preview.html?scene=home'),
    'normal': (852, 393, '/?mode=ai'),
    'hard': (1180, 820, '/?view=3d&quality=low'),
}
AVATARS = {'easy': 9, 'normal': 0, 'hard': 11}

# Seed a synthetic saved seat once. Re-seeding on reload could hide data loss.
# The real share button still has to supply an image to the in-memory receiver.
INIT = """
if (!sessionStorage.aiFixture) {
    localStorage.setItem('recent', '24681357')
    localStorage.setItem('bamboo-24681357', 'a'.repeat(64))
    sessionStorage.aiFixture = 'seeded'
}
window.shares = []
Object.defineProperties(navigator, {
    canShare: {value: () => true},
    share: {value: async data => window.shares.push(data)}
})
"""


def check_seat(page):
    assert page.evaluate(r"""() => {
        const keys = Object.keys(localStorage).filter(k => /^bamboo-\d{8}$/.test(k))
        return keys.length === 1 && keys[0] === 'bamboo-24681357' &&
            localStorage.getItem(keys[0]) === 'a'.repeat(64) &&
            localStorage.getItem('recent') === '24681357' && !location.hash
    }"""), '好友房凭据、最近房间或链接发生变化'


def ui(scope, key):
    return scope.locator(f'button[data-ui="{key}"]')


def hand(page):
    # data-pick is the original slot. DOM order follows the player's sort setting.
    return page.locator('.handKey').evaluate_all("""keys => {
        const tiles = []
        for (const key of keys) tiles[+key.dataset.pick] = key.getAttribute('aria-label')
        return tiles
    }""")


def opening(page, level):
    expect(page.locator('#jade')).to_have_attribute('data-solo', level)
    expect(ui(page, 'resetSwap')).to_be_visible()
    expect(page.locator('.boardFaces .portrait')).to_have_count(4)
    expect(page.locator(f'.boardFaces .at0.p{AVATARS[level]}')).to_be_visible()
    if level == 'hard':
        check_gl(page)
    check_seat(page)


def prepare(page, level):
    if level != 'normal':
        page.locator('.profileTag').tap()
        ui(page, 'avatar' + str(AVATARS[level])).tap()
        ui(page, 'saveProfile').tap()
        ui(page, 'ai').tap()
    setup = page.locator('.aiSetup')
    expect(setup).to_be_visible()
    ui(setup, 'level-' + level).tap()
    ui(setup, 'startAI').tap()
    opening(page, level)

    original = hand(page)
    assert len(original) in (13, 14)
    groups = [[i for i, face in enumerate(original) if face.endswith(s)] for s in '万筒条']
    slots = min((g for g in groups if len(g) >= 3), key=len)[:3]
    for i in reversed(slots):
        tile = page.locator(f'.handKey[data-pick="{i}"]')
        tile.tap()
        expect(tile).to_have_attribute('aria-pressed', 'true')
    action = '换' + ','.join(map(str, slots))
    page.locator(f'button[data-a="{action}"]').tap()
    roll = page.locator('button[data-a="摇骰子"]')
    expect(roll).to_be_visible()
    expect(ui(page, 'advice')).to_be_disabled()
    expect(page.locator('.suitChoice')).to_have_count(0)
    assert hand(page) == original
    if level == 'normal':
        page.reload()
        expect(roll).to_be_visible()
        assert hand(page) == original
    roll.tap()
    expect(page.locator('.suitChoice')).to_have_count(3, timeout=15000)
    exchanged = hand(page)
    assert exchanged[:-3] == [f for i, f in enumerate(original) if i not in slots]
    missing = min(range(3), key=lambda s: sum(f.endswith('万筒条'[s]) for f in exchanged))
    page.locator(f'button[data-a="缺{missing}"]').tap()
    return original, slots, exchanged


# Poll the rendered controls only. After a win there may be many AI turns
# before the results appear. No "next" or synthetic move is sent while waiting.
DECISION = """
previous => {
    const one = s => document.querySelector(s)
    const all = s => [...document.querySelectorAll(s)]
    if (one('.awards')) return {end: true}
    if (!one('.turnIndicator') || one('#jade[data-finishing]')) return false
    const moves = all('.move [data-a]:enabled').map(b => b.dataset.a)
    const legal = all('.handKey:enabled').map(b => b.dataset.pick)
    if ((!moves.length && !legal.length) || moves.some(m => m.startsWith('打'))) return false
    const view = {
        moves, legal, chooseKong: !!one('.move [data-ui=chooseKong]'),
        hand: all('.handKey').map(b => [b.dataset.pick, b.getAttribute('aria-label')]),
        rivers: all('.riverCard').map(r => [r.dataset.side, r.querySelector('.discardTile').dataset.kind]),
        turn: one('.turnIndicator').textContent,
        seats: all('.boardInfo .seat').map(p => p.textContent)
    }
    return JSON.stringify(view) !== JSON.stringify(previous) && view
}
"""


def take_turn(page, view):
    moves = view['moves']
    win = next((m for m in moves if m in ('自摸', '胡')), None)
    kong = next((m for m in moves if '杠' in m), None)
    if win or kong:
        action = win or kong
    elif view['chooseKong']:
        ui(page, 'chooseKong').tap()
        action = page.locator('#overlay .waitTile[data-a]').first.get_attribute('data-a')
    elif '碰' in moves:
        action = '碰'
    elif view['legal']:
        slot = view['legal'][0]
        tile = page.locator(f'.handKey[data-pick="{slot}"]')
        face = tile.get_attribute('aria-label')
        tile.tap()
        expect(tile).to_have_attribute('aria-pressed', 'true')
        action = '打' + str('万筒条'.index(face[-1]) * 9 + int(face[0]) - 1)
    else:
        assert '过' in moves, moves
        action = '过'
    page.locator(f'button[data-a="{action}"]').tap()
    return action


def play(page, level, deadline):
    def decision(previous=None):
        remaining = deadline - monotonic()
        assert remaining > 0, '牌局超时'
        result = page.wait_for_function(DECISION, arg=previous, polling=100,
                                        timeout=max(1, int(remaining * 1000)))
        try:
            return result.json_value()
        finally:
            result.dispose()

    first = decision()
    assert first.get('legal'), first
    ui(page, 'advice').tap()
    box = page.locator('.adviceBox')
    expect(box).to_be_visible()
    expect(box).to_contain_text(re.compile(r'[1-9][万筒条]|杠|自摸|胡'))
    ui(box, 'close').tap()
    expect(box).to_be_hidden()
    assert decision() == first, '查看建议改变了牌局'
    # Reload after exchange and declarations, while the human controls play.
    # A triple win on the first discard could otherwise end the game first.
    check_seat(page)
    page.reload()
    expect(page.locator('#jade')).to_have_attribute('data-solo', level)
    assert decision() == first, '刷新未恢复原手牌、牌河或行动'
    check_seat(page)
    if level == 'hard':
        check_gl(page)
    pace = ui(page, 'pace')
    cycle = ('1×', '2×', '4×')
    start = next(i for i, speed in enumerate(cycle) if speed in pace.inner_text())
    for speed in (cycle * 2)[start + 1:]:
        pace.tap()
        expect(pace).to_contain_text(speed)
    previous = None
    for step in range(1, 151):
        view = decision(previous)
        if view.get('end'):
            return step - 1
        action = take_turn(page, view)
        if step == 1 or step % 5 == 0 or action in ('自摸', '胡'):
            print(' ', level, step, view['turn'], action, flush=True)
        previous = view
    raise AssertionError('超过 150 次人工操作仍未结算')


def playback(page, steps):
    bar = page.locator('#jade[data-review] .reelBar')
    slider = bar.locator('input[type=range]')
    expect(slider).to_have_attribute('max', str(steps - 1))
    expect(slider).to_have_value('0')
    expect(page.locator('#desk[inert]')).to_have_count(1)
    expect(page.locator('#desk .handKey:enabled, #desk [data-a]:enabled')).to_have_count(0)
    ui(bar, 'advance').tap()
    expect(slider).to_have_value('1')
    expect(bar.locator('.scrub span')).to_contain_text('换给')
    ui(bar, 'endPlayback').tap()
    expect(bar).to_be_hidden()


def finish(page, level, original, slots, exchanged):
    expect(page.locator('.awards .scoreList .guest')).to_have_count(4)
    expect(page.locator(f'.scoreList [data-seat-index="0"] .p{AVATARS[level]}')).to_be_visible()
    expect(page.locator('.myAward')).to_contain_text('陪练')
    check_seat(page)
    # Read only the completed seat replay. Confirm it spans the reload.
    record, = page.evaluate("""() => Object.keys(localStorage)
        .filter(k => k.startsWith('zhuli-reel-v1-')).map(k => JSON.parse(localStorage[k]))""")
    assert record['solo'] and record['final'] and record['rules']['rounds'] == 1
    assert record['players'][0]['avatar'] == AVATARS[level]
    assert record['level'] == level and record['notes']
    assert 'watchHands' not in record
    assert all(not {'hand', 'meld', 'concealed'} & seat.keys() for seat in record['players'])
    frames = record['frames']
    assert [f[0] for f in frames[:3]] == ['swap', 'choose', 'play'] and frames[-1][0] == 'end'
    assert frames[0][11] == slots
    assert len(frames[1][12]) == 2
    for seat in frames[-1][7]:
        assert len(seat) == (7 if seat[5] else 6)
        assert all(t is None for kind, t in seat[2] if kind == '暗杠')
    assert all('摇骰子' not in row[1:3] for row in record['notes'])
    for frame, expected in zip(frames, (original, exchanged)):
        tiles = [ord(c) - 65 for c in frame[9]]
        assert [str(t % 9 + 1) + '万筒条'[t // 9] for t in tiles] == expected
    points = [p['points'] for p in record['players']]
    assert len(points) == 4 and sum(points) == 0, points
    for i, value in enumerate(points):
        score = page.locator(f'.scoreList [data-seat-index="{i}"] strong').first
        assert int(score.text_content().removeprefix('本局')) == value

    ui(page, 'postcard').tap()
    card = page.locator('.postcardBox')
    expect(card.locator('.reportPrint')).to_be_visible()
    ui(card, 'sharePrint').tap()
    assert page.evaluate("""() => shares.length === 1 && !shares[0].url &&
        shares[0].files.length === 1 && shares[0].files[0].type === 'image/png' &&
        shares[0].files[0].size > 0""")
    ui(card, 'close').tap()
    ui(page, 'currentReplay').tap()
    playback(page, len(frames))
    ui(page, 'coach').tap()
    coach = page.locator('.coachBox')
    expect(coach).to_be_visible()
    if any(row[1] != row[2] for row in record['notes']):
        ui(coach, 'filterLessons').tap()
    expect(coach.locator('.lessonRow')).to_have_count(len(record['notes']))
    index, chosen, recommendation, why = record['notes'][1]
    expect(coach.locator('.lessonRow').nth(1)).to_contain_text(why)
    ui(coach, f'jumpDecision-{index}').tap()
    expect(page.locator('.reelBar input')).to_have_value(str(index))
    expect(page.locator('#desk .handKey:enabled, #desk [data-a]')).to_have_count(0)
    ui(page, 'endPlayback').tap()
    expect(coach).to_be_visible()
    ui(coach, 'changeAI').tap()
    ui(page.locator('.aiSetup'), 'level-' + ('easy' if level == 'hard' else 'hard')).tap()
    ui(page.locator('.aiSetup'), 'close').tap()
    ui(coach, 'close').tap()
    ui(page, 'againAI').tap()
    opening(page, level)
    ui(page, 'menu').tap()
    ui(page, 'quitAI').tap()
    ui(page, 'confirmQuitAI').tap()
    expect(ui(page, 'ai')).to_be_visible()
    ui(page, 'archive').tap()
    archive = page.locator('.archiveBox')
    row = archive.locator('.matchRow')
    expect(row).to_have_count(1)
    ui(archive, 'archive-room').tap()
    expect(row).to_have_count(0)
    ui(archive, 'archive-solo').tap()
    expect(row).to_have_attribute('data-record', record['key'])
    expect(row).to_contain_text(f'{len(frames)} 步')
    row.locator('summary').tap()
    ui(row, 'pastCoach').tap()
    expect(coach).to_be_visible()
    expect(ui(coach, 'changeAI')).to_have_count(0)
    ui(coach, 'close').tap()
    expect(archive).to_be_visible()
    ui(row, 'reviewRecord').tap()
    expect(page.locator(f'.boardFaces .at0.p{AVATARS[level]}')).to_be_visible()
    playback(page, len(frames))
    ui(archive, 'close').tap()
    check_seat(page)
    return len(frames), points


def exercise(browser, origin, level, timeout):
    w, h, path = CASES[level]
    offline = path.startswith('preview')
    base = (ROOT / 'preview.html').as_uri()
    url = base + '?scene=home' if offline else origin + path
    label = f'{browser.browser_type.name} {level} {w}×{h} {path}'
    print('START', label, flush=True)
    start = monotonic()
    errors = []
    context = browser.new_context(viewport=dict(width=w, height=h), has_touch=True,
                                  reduced_motion='reduce', service_workers='block', offline=offline)
    page = None

    def guard(route):
        req = route.request
        if req.method == 'GET':
            if offline and req.url.split('?')[0] == base:
                return route.continue_()
            if not offline and req.url.startswith(origin + '/'):
                response = route.fetch(max_redirects=0)
                if response.ok:
                    return route.fulfill(response=response)
        errors.append((req.method, req.url[:160]))
        route.abort()

    try:
        context.route('**/*', guard)
        context.route_web_socket('**/*', lambda ws: (errors.append(ws.url), ws.close()))
        context.add_init_script(INIT)
        page = context.new_page()
        page.set_default_timeout(15000)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
        page.goto(url)
        deal = prepare(page, level)
        moves = play(page, level, start + timeout)
        frames, points = finish(page, level, *deal)
        assert not errors, errors
        print('PASS', label, f'{moves} 次操作，{frames} 帧，{points}，{monotonic()-start:.1f}s', flush=True)
    except Exception:
        print('FAIL', label, errors, flush=True)
        if page:
            with suppress(Error):
                print(page.locator('.boardInfo, .move, .toast, #overlay').all_text_contents(), flush=True)
        raise
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser', choices=['chromium', 'webkit', 'both'], default='both')
    parser.add_argument('--level', choices=CASES)
    parser.add_argument('--timeout', type=int, default=180, help='每局等待结算的上限（秒）')
    args = parser.parse_args()
    with local_server(None) as origin, sync_playwright() as pw:
        for name in (['chromium', 'webkit'] if args.browser == 'both' else [args.browser]):
            browser = getattr(pw, name).launch(**({'channel': name} if name == 'chromium' else {}))
            try:
                for level in ([args.level] if args.level else CASES):
                    exercise(browser, origin, level, args.timeout)
            finally:
                browser.close()


if __name__ == '__main__':
    main()
