"""Four independent mobile clients compare delegated and unattended seats."""
from collections import Counter
from pathlib import Path
import subprocess
from time import monotonic

from playwright.sync_api import expect, sync_playwright

from webgl_rooms import state


def until(page, condition, timeout=8):
    deadline = monotonic() + timeout
    while True:
        view = state(page)
        if condition(view):
            return view
        if monotonic() >= deadline:
            raise AssertionError((view['phase'], view['players']))
        page.wait_for_timeout(250)


def swap(page):
    for k in range(3):
        page.locator(f'[data-pick="{k}"]').tap()
    page.get_by_role('button', name='确认换牌').tap()


def play(browser, origin, output):
    contexts, pages, errors = [], [], []

    def open_seat(seat):
        page = contexts[seat].new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.set_default_timeout(12000)
        page.goto(origin + ('/?view=3d' if seat == 0 else '/') + room)
        return page

    room = ''
    for seat, (width, height) in enumerate(((667, 320), (852, 393), (932, 430), (852, 393))):
        contexts.append(browser.new_context(viewport=dict(width=width, height=height),
                                            is_mobile=True, has_touch=True, reduced_motion='reduce'))
        page = open_seat(seat)
        pages.append(page)
        if seat:
            page.locator('#join').tap()
        else:
            page.locator('#create').tap()
            page.locator('[data-ui=confirmRoom]').tap()
        expect(page.locator('.guest').nth(seat)).to_contain_text('（我）')
        if not seat:
            room = '#' + page.url.split('#')[1]
        page.locator('[data-a="准备"]').tap()

    dealer, second, observer, last = pages
    expect(dealer.locator('.handKey')).to_have_count(14)
    initial = state(dealer)
    assert all(not p.get('trust') for p in initial['players'])
    incoming = state(last)['hand'][:3]
    last.close()
    dealer.locator('[data-ui=menu]').tap()
    dealer.locator('[data-ui=trust]').tap()
    confirm = dealer.locator('[data-ui=trustRound]')
    expect(confirm).to_be_in_viewport()
    assert not state(dealer)['players'][0].get('trust')
    dealer.screenshot(path=output / 'confirm.png')
    confirm.tap()
    expect(dealer.locator('[data-ui=takeBack]')).to_be_visible()
    delegated = state(dealer)
    assert delegated['actions'] == [] and delegated['players'][0]['trust'] == 'round'
    dealer.close()

    swap(second)
    swap(observer)
    # Wait past the server's presence window with neither closed seat polling.
    waiting = until(observer, lambda v: all(not v['players'][i]['online'] for i in (0, 3)), 18)
    assert waiting['phase'] == 'swap'
    assert [p['locked'] for p in waiting['players']] == [True, True, True, False]
    assert waiting['players'][0]['trust'] == 'round' and not waiting['players'][3].get('trust')
    badge = observer.locator('[data-seat="2"]')
    expect(badge).to_contain_text('托管')
    observer.screenshot(path=output / 'offline.png')

    last = open_seat(3)
    expect(last.locator('.handKey:enabled').first).to_be_visible()
    assert state(last)['me'] == 3
    swap(last)
    chosen = until(second, lambda v: v['phase'] == 'choose' and v['players'][0]['chosen'])
    assert chosen['dice'] == [2, 4] and chosen['direction'] == 1
    # Read the actual packet sent by the dealer from the receiving seat.
    outgoing = chosen['hand'][-3:]
    assert len({t // 9 for t in outgoing}) == 1
    hand = initial['hand'].copy()
    for tile in outgoing:
        hand.remove(tile)
    hand.extend(incoming)
    for page in (second, observer, last):
        page.locator('[data-a="缺2"]').tap()
    played = until(observer, lambda v: len(v['players'][0]['river']) == 1)
    seat = played['players'][0]
    assert not seat['online'] and seat['trust'] == 'round' and seat['n'] == 13
    assert seat['missing'] in (0, 1, 2)
    required = [t for t in hand if t // 9 == seat['missing']]
    discard = seat['river'][0]
    assert discard in (required or hand)
    hand.remove(discard)
    marker = observer.locator('.boardFaces .at2 .careMark')
    expect(marker).to_be_visible()
    expect(marker).to_have_text('托管')
    missing = '缺' + '万筒条'[seat['missing']]
    expect(badge).to_contain_text(missing)
    observer.screenshot(path=output / 'discard.png')

    dealer = open_seat(0)
    take_back = dealer.locator('[data-ui=takeBack]')
    expect(take_back).to_be_in_viewport()
    resumed = state(dealer)
    assert resumed['me'] == 0 and resumed['players'][0]['trust'] == 'round'
    assert resumed['actions'] == [] and Counter(resumed['hand']) == Counter(hand)
    dealer.screenshot(path=output / 'resume.png')
    take_back.tap()
    expect(take_back).to_have_count(0)
    expect(marker).to_have_count(0)
    expect(badge).to_contain_text(missing)
    expect(badge).not_to_contain_text('托管')
    assert all(not p.get('trust') for p in state(observer)['players'])
    assert not errors, errors
    print('PASS', output.name, '托管关页后换牌、摇骰、定缺、合法出牌，普通离线等待，原座接管', flush=True)


if __name__ == '__main__':
    with subprocess.Popen(['node', 'tests/fixture.mjs'], stdout=subprocess.PIPE) as proc:
        try:
            origin = 'http://127.0.0.1:' + str(int(proc.stdout.readline()))
            with sync_playwright() as pw:
                for name in ('chromium', 'webkit'):
                    dest = Path('screens/studio/trust') / name
                    dest.mkdir(exist_ok=True, parents=True)
                    browser = getattr(pw, name).launch(**({'channel': name} if name == 'chromium' else {}))
                    try:
                        play(browser, origin, dest)
                    finally:
                        browser.close()
        finally:
            proc.terminate()
