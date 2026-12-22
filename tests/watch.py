"""Four real clients switch seats after winning, through settlement and a new deal."""
from pathlib import Path
import subprocess

from playwright.sync_api import expect, sync_playwright

from webgl_rooms import check_gl, state


WATCH = '[data-ui="watch"]'


def check_access(pages, winners=()):
    views = [state(page) for page in pages]
    for seat, (page, view) in enumerate(zip(pages, views)):
        assert view['me'] == seat
        if seat not in winners:
            assert 'watchHands' not in view
            expect(page.locator(WATCH)).to_have_count(0)
            expect(page.locator('#jade[data-watching]')).to_have_count(0)
            continue
        expect(page.locator(WATCH)).to_be_visible()
        assert view['actions'] == []
        # This deal has no concealed kongs. Compare against each player's own API view.
        assert view['watchHands'] == [dict(hand=v['hand'], concealed=[]) for v in views]
    return views


def check_hand(page, hand, target=None):
    if target is None:
        expect(page.locator('#jade[data-watching]')).to_have_count(0)
    else:
        expect(page.locator('#jade')).to_have_attribute('data-watching', str(target))
        expect(page.locator(WATCH)).to_be_visible()
        expect(page.locator('[data-a]:enabled')).to_have_count(0)
    expect(page.locator('.handKey:disabled')).to_have_count(len(hand))
    # On-screen sorting preserves each tile's original index.
    labels = page.locator('.handKey').evaluate_all("""keys => keys
        .sort((a,b) => a.dataset.pick - b.dataset.pick)
        .map(k => k.getAttribute('aria-label'))""")
    assert labels == [str(t % 9 + 1) + '万筒条'[t // 9] for t in hand]


def switch(page, seat, menu_shot=None):
    page.locator(WATCH).tap()
    choice = page.locator(f'[data-ui="watchSeat{seat}"]')
    expect(choice).to_be_visible()
    if menu_shot:
        page.screenshot(path=menu_shot)
    choice.tap()


def play(browser, origin, output):
    pages, errors = [], []
    for seat, size in enumerate(((852, 393), (932, 430), (667, 320), (852, 393))):
        page = browser.new_page(viewport=dict(width=size[0], height=size[1]), is_mobile=True,
                                has_touch=True, reduced_motion='reduce')
        pages.append(page)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.set_default_timeout(12000)
        page.goto(origin + ('/?view=3d' if seat == 1 else '/') +
                  ('#' + pages[0].url.split('#')[1] if seat else ''))
        if seat:
            page.locator('#join').tap()
        else:
            page.locator('#create').tap()
            page.locator('[data-ui=confirmRoom]').tap()
        expect(page.locator('.guest').nth(seat)).to_contain_text('（我）')
        page.locator('[data-a="准备"]').tap()

    dealer, winner, third, last = pages
    for page in pages:
        for k in range(3):
            page.locator(f'[data-pick="{k}"]').tap()
        page.get_by_role('button', name='确认换牌').tap()
    dealer.locator('[data-a="摇骰子"]').tap()
    for page in pages:
        page.locator('[data-a="缺1"]' if page == dealer else '[data-a="缺2"]').tap()
    dealer.locator('.handKey:enabled[aria-label="1万"]').tap()
    dealer.locator('[data-a="打0"]').tap()
    expect(winner.locator('[data-a="胡"]')).to_be_visible()
    check_access(pages)
    winner.locator('[data-a="胡"]').tap()
    expect(third.locator('[data-a="自摸"]')).to_be_visible()
    views = check_access(pages, (1,))
    switch(winner, 2, output / 'menu.png')
    check_hand(winner, views[2]['hand'], 2)
    check_gl(winner)
    winner.screenshot(path=output / 'watch-2.png')
    switch(winner, 1)
    check_hand(winner, views[1]['hand'])
    switch(winner, 3)
    check_hand(winner, views[3]['hand'], 3)

    # Seat 3 draws while being watched. The projection must update without reselecting.
    third.locator('[data-a="自摸"]').tap()
    expect(last.locator('[data-a="自摸"]')).to_be_visible()
    updated = check_access(pages, (1, 2))
    assert len(views[3]['hand']) == 13 and len(updated[3]['hand']) == 14
    check_hand(winner, updated[3]['hand'], 3)
    switch(third, 0)
    check_hand(third, updated[0]['hand'], 0)
    third.screenshot(path=output / 'compact.png')
    winner.screenshot(path=output / 'draw.png')
    winner.reload()
    expect(winner.locator(WATCH)).to_be_visible()
    check_hand(winner, updated[1]['hand'])
    switch(winner, 3)
    check_hand(winner, updated[3]['hand'], 3)
    check_gl(winner)
    print('PASS 胡家切换视角、只读手牌、摸牌同步、两家独立观战、刷新回本人', flush=True)

    last.locator('[data-a="自摸"]').tap()
    for page in pages:
        expect(page.locator('.scoreList .huFace')).to_have_count(3)
    assert all(v['phase'] == 'end' for v in check_access(pages))
    winner.screenshot(path=output / 'result.png')
    for page in pages:
        page.locator('[data-ui=vote]').tap()
    for seat, page in enumerate(pages):
        expect(page.locator('.handKey:enabled')).to_have_count(14 if seat == 1 else 13)
    assert all(v['phase'] == 'swap' and v['round'] == 2 for v in check_access(pages))
    expect(winner.locator('.portrait.banker.at0')).to_be_visible()
    assert not errors, errors
    print('PASS 结算及续局清除观战权限和视角，原胡家本人坐庄', flush=True)


if __name__ == '__main__':
    with subprocess.Popen(['node', 'tests/fixture.mjs'], stdout=subprocess.PIPE) as proc:
        try:
            origin = 'http://127.0.0.1:' + str(int(proc.stdout.readline()))
            with sync_playwright() as pw:
                for name in ('chromium', 'webkit'):
                    dest = Path('screens/studio/watch') / name
                    dest.mkdir(exist_ok=True, parents=True)
                    browser = getattr(pw, name).launch(**({'channel': name} if name == 'chromium' else {}))
                    try:
                        play(browser, origin, dest)
                    finally:
                        browser.close()
        finally:
            proc.terminate()
