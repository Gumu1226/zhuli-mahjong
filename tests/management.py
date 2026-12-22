"""Four independent touch clients on the disposable local fixture, after building."""
import subprocess

from playwright.sync_api import expect, sync_playwright

from replay import play
from webgl_rooms import state


def ui(page, name):
    return page.locator(f'[data-ui="{name}"]')


def lobby(page, code):
    expect(page.locator('#create')).to_be_visible(timeout=10000)
    expect(page.locator('#resume button')).to_have_count(0)
    assert page.evaluate("""code => !location.hash && !localStorage.getItem('bamboo-' + code)""", code)


def waiting(seats, host):
    for seat, page in enumerate(seats):
        expect(page.locator('.guest:not(.empty)')).to_have_count(len(seats))
        expect(page.locator('.guest').nth(seat)).to_contain_text('（我）')
        expect(page.locator('.guest[data-host=true]')).to_have_count(1)
        expect(page.locator('.guest').nth(host)).to_have_attribute('data-host', 'true')
        if seat == host:
            expect(ui(page, 'manageRoom')).to_be_visible()
        else:
            expect(ui(page, 'manageRoom')).to_be_hidden()


def manage(page, operation):
    ui(page, 'manageRoom').tap()
    box = page.locator('.managerBox')
    expect(box).to_be_visible()
    expect(ui(box, 'remove-3')).to_be_disabled()
    before = state(page)
    ui(box, operation).tap()
    expect(ui(page, 'confirmManage')).to_be_visible()
    assert state(page)['version'] == before['version']
    ui(page, 'confirmManage').tap()
    expect(ui(page, 'confirmManage')).to_be_hidden()


def host_controls(pages, origin):
    a, b, c, d = pages
    for seat, page in enumerate(pages):
        page.goto(a.url if seat else origin)
        if seat:
            page.locator('#join').tap()
        else:
            page.locator('#create').tap()
            ui(page, 'confirmRoom').tap()
        expect(page.locator('.guest').nth(seat)).to_contain_text('（我）')
    code = a.url.split('#')[1]
    d.get_by_role('button', name='准备', exact=True).tap()
    for page in pages:
        expect(page.locator('.guest').nth(3)).to_contain_text('已准备')
    waiting(pages, 0)
    a.set_viewport_size(dict(width=568, height=320))
    c.set_viewport_size(dict(width=844, height=283))
    manage(a, 'transfer-2')
    waiting(pages, 2)

    # Removing a seat before the host must move both the badge and the controls.
    manage(c, 'remove-1')
    lobby(b, code)
    waiting([a, c, d], 1)
    b.goto(a.url)
    b.locator('#join').tap()
    waiting([a, c, d, b], 1)
    ui(c, 'leaveConfirm').tap()
    ui(c, 'leave').tap()
    lobby(c, code)
    waiting([a, d, b], 0)
    c.goto(a.url)
    c.locator('#join').tap()
    seats = [a, d, b, c]
    waiting(seats, 0)
    expect(d.get_by_role('button', name='取消准备', exact=True)).to_be_visible()
    for page in (a, b, c):
        page.get_by_role('button', name='准备', exact=True).tap()
    for seat, page in enumerate(seats):
        expect(page.locator('.handKey')).to_have_count(13 if seat else 14)
        expect(ui(page, 'manageRoom')).to_be_hidden()
    return seats


def retry(page, origin, playback=False):
    before = state(page)
    # Drop one poll without changing navigator.onLine. A browser 'online' event
    # would otherwise race the manual retry and make a broken button look healthy.
    page.route(origin + '/api', lambda route: route.abort('connectionfailed'), times=1)
    banner = page.locator('.net')
    expect(banner).to_contain_text('正在重连', timeout=10000)
    if not playback:
        expect(page.locator('.signalBadge')).to_have_attribute('data-link', 'lost')
    # The first automatic retry is scheduled after 1300 ms.
    with page.expect_request(lambda req: req.url == origin + '/api' and
                             req.post_data_json['op'] == 'state', timeout=1000):
        ui(banner, 'retry').tap()
    expect(banner).to_have_text('')
    if playback:
        expect(page.locator('.reelBar')).to_be_visible()
    else:
        expect(page.locator('.signalBadge')).to_contain_text('ms')
    after = state(page)
    for key in ('code', 'me', 'hand', 'phase', 'version', 'offer'):
        assert after.get(key) == before.get(key), key


def propose(seats, caller, kind):
    page = seats[caller]
    if kind == 'dissolve':
        ui(page, 'menu').tap()
        ui(page.locator('.menuBox'), kind).tap()
    else:
        ui(page, kind).tap()
    expect(ui(page, 'confirmProposal')).to_be_visible()
    assert not state(page).get('ballot')
    ui(page, 'confirmProposal').tap()
    for other in seats:
        expect(other.locator('.ballotBox')).to_be_visible()
    ballot = state(page)['ballot']
    assert ballot['kind'] == kind and ballot['caller'] == caller
    assert ballot['votes'] == [i == caller for i in range(4)]


def vote(page, yes):
    box = page.locator('.ballotBox')
    with page.expect_response(lambda res: res.url.endswith('/api') and
                              res.request.post_data_json['op'] == 'decision') as reply:
        ui(box, 'approveBallot' if yes else 'rejectBallot').tap()
    assert reply.value.ok


def unanimous(seats, caller, kind):
    propose(seats, caller, kind)
    voters = [i for i in range(4) if i != caller]
    for seat in voters[:-1]:
        vote(seats[seat], True)
    expect(seats[voters[-1]].locator('.ballotSummary')).to_contain_text('3/4')
    pending = state(seats[caller])
    assert pending['ballot']['votes'] == [i != voters[-1] for i in range(4)]
    assert pending['phase'] == ('end' if kind == 'restart' else 'swap')
    vote(seats[voters[-1]], True)


def dissolve(seats, origin):
    dealer = seats[0]
    for index in range(3):
        dealer.locator(f'[data-pick="{index}"]').tap()
    dealer.get_by_role('button', name='确认换牌').tap()
    expect(dealer.locator('.handKey:disabled')).to_have_count(14)
    retry(dealer, origin)
    before = state(dealer)
    assert before['offer'] == [0, 1, 2]
    propose(seats, 0, 'dissolve')
    vote(seats[1], True)
    vote(seats[3], False)
    for page in seats:
        expect(page.locator('.ballotBox')).to_be_hidden()
    after = state(dealer)
    assert not after.get('ballot')
    for key in ('code', 'me', 'phase', 'round', 'dealer', 'hand', 'offer', 'ledger', 'actions'):
        assert before[key] == after[key], key
    expect(dealer.locator('.handKey:disabled')).to_have_count(14)
    # A different player can propose while the first caller is cooling down.
    unanimous(seats, 1, 'dissolve')
    for page in seats:
        lobby(page, before['code'])


def restart(pages, origin):
    for page in pages:
        page.set_viewport_size(dict(width=844, height=390))
    play(pages, origin)
    for page in pages:
        expect(ui(page, 'restart')).to_be_visible()
    end = state(pages[0])
    assert end['final'] and end['rules']['rounds'] == 1
    assert [p['points'] for p in end['players']] == [-11, 1, 10, 0]
    ui(pages[0], 'currentReplay').tap()
    expect(pages[0].locator('.reelBar')).to_be_visible()
    retry(pages[0], origin, playback=True)
    # Another seat's proposal interrupts the viewer, even at a final result.
    propose(pages, 2, 'dissolve')
    expect(pages[0].locator('.reelBar')).to_be_hidden()
    vote(pages[0], False)
    for page in pages:
        expect(page.locator('.ballotBox')).to_be_hidden()
    pages[1].set_viewport_size(dict(width=568, height=320))
    unanimous(pages, 1, 'restart')
    for seat, page in enumerate(pages):
        expect(page.locator('.ballotBox')).to_be_hidden()
        expect(page.locator('.handKey:enabled')).to_have_count(13 if seat else 14)
        fresh = state(page)
        assert fresh['code'] == end['code'] and fresh['rules'] == end['rules']
        assert fresh['me'] == seat and fresh['phase'] == 'swap' and fresh['round'] == 1
        assert fresh['dealer'] == fresh['turn'] == 0
        expect(page.locator(f'.boardFaces .portrait.banker.at{(-seat)%4}')).to_be_visible()
        assert not fresh.get('ballot') and not fresh.get('replay') and not fresh['ledger']
        for old, player in zip(end['players'], fresh['players'], strict=True):
            assert (old['name'], old['avatar']) == (player['name'], player['avatar'])
            assert player['points'] == player.get('total', 0) == 0
            assert not player.get('won') and not player['river'] and not player['meld']
    for page in pages:
        for index in range(3):
            page.locator(f'[data-pick="{index}"]').tap()
        page.get_by_role('button', name='确认换牌').tap()
    pages[0].locator('[data-a="摇骰子"]').tap()
    for page in pages:
        expect(page.locator('.suitChoice').first).to_be_visible()
        assert state(page)['dice'] == [2, 4]


def exercise(browser, origin):
    errors = []
    pages = [browser.new_page(viewport=dict(width=844, height=390), is_mobile=True,
                              has_touch=True, reduced_motion='reduce') for _ in range(4)]
    for page in pages:
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.set_default_timeout(10000)
    seats = host_controls(pages, origin)
    dissolve(seats, origin)
    restart(pages, origin)
    assert not errors, errors
    print('PASS', browser.browser_type.name, '房主交接、移除与补位、手动重连、否决与解散、全票重开', flush=True)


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
