"""Four real clients play two local hands with a 10-point base and live totals."""
from pathlib import Path
import subprocess

from playwright.sync_api import expect, sync_playwright

from webgl_rooms import state
from layout_checks import choose_theme


def signed(points):
    return f'{points:+}' if points else '0'


def check_totals(pages, bank, wins):
    reference = state(pages[0])
    changes = [0] * 4
    assert reference['rules']['basePoints'] == 10
    assert len(reference['ledger']) == wins
    for item in reference['ledger']:
        assert item['base'] == 10 * 2 ** item['paidFan']
        assert item['add'] == (10 if item['self'] else 0)
        amount = item['base'] + item['add']
        assert amount == item['amount']
        for payer in item['payers']:
            changes[payer] -= amount
            changes[item['winner']] += amount
    assert sum(changes) == 0
    for me, page in enumerate(pages):
        for index, person in enumerate(reference['players']):
            assert changes[index] == person['points']
            assert bank[index] + changes[index] == person['total']
            if reference['phase'] == 'end':
                continue
            seat = page.locator(f'[data-seat="{(index-me)%4}"]')
            expect(seat.locator('[data-score="round"]')).to_have_text(signed(person['points']))
            expect(seat.locator('[data-score="total"]')).to_have_text(signed(person['total']))
            if person.get('won'):
                expect(seat.locator('.winTile')).to_have_attribute('data-kind', str(person['winTile']))
                expect(seat.locator('.winTile')).to_be_visible()
            else:
                assert 'winTile' not in person
                expect(seat.locator('.winTile')).to_have_count(0)
    return [x+y for x, y in zip(bank, changes)]


def play(browser, origin, output):
    pages, errors = [], []
    for i, (width, height) in enumerate(((852, 393), (667, 320), (1180, 820), (932, 430))):
        page = browser.new_page(viewport=dict(width=width, height=height), is_mobile=True,
                                has_touch=True, reduced_motion='no-preference' if not i else 'reduce')
        pages.append(page)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.set_default_timeout(12000)
        page.goto(origin + ('/?view=3d' if i % 2 == 0 else '/') +
                  ('#' + pages[0].url.split('#')[1] if i else ''))
        theme = ['pals', 'coast', 'coast', 'pals'][i]
        choose_theme(page, theme, '.foyer button')
        if i:
            page.locator('#join').tap()
        else:
            page.locator('#create').tap()
            page.locator('[data-ui=cfg-basePoints-2]').tap()
            page.screenshot(path=output/'rules.png')
            page.locator('[data-ui=confirmRoom]').tap()
        expect(page.locator('.guest').nth(i)).to_contain_text('（我）')
        expect(page.locator('#jade')).to_have_attribute('data-skin', theme)
        page.locator('[data-a="准备"]').tap()

    bank = [0] * 4
    for dealer in (0, 1):
        first, second, third, last = pages[dealer:] + pages[:dealer]
        expect(first.locator('.handKey')).to_have_count(14)
        expect(first.locator('.portrait.banker.at0')).to_be_visible()
        check_totals(pages, bank, 0)
        for page in pages:
            for k in range(3):
                page.locator(f'[data-pick="{k}"]').tap()
            page.get_by_role('button', name='确认换牌').tap()
        expect(first.locator('[data-a="摇骰子"]')).to_be_visible()
        if dealer == 0:
            first.wait_for_timeout(270)
            first.screenshot(path=output/'dealer.png')
            first.clock.install(time=1000)
            first.clock.pause_at(2000)
        first.locator('[data-a="摇骰子"]').tap()
        if dealer == 0:
            expect(first.locator('.diceRoll')).to_have_count(1)
            first.clock.run_for(940)
            expect(first.locator('.diceRoll[data-landed] b')).to_have_text('6 点 · 换给下家')
            first.wait_for_timeout(220)
            first.screenshot(path=output/'dice.png')
            first.clock.resume()
        for page in pages:
            expect(page.locator('.diceResult')).to_have_attribute('data-dice', '2,4')
            expect(page.locator('.diceResult')).to_contain_text('6 点 · 换给下家')
        if dealer == 0:
            first.wait_for_selector('canvas.table3d:not([data-motion=exchange])')
            first.wait_for_timeout(200)
            assert first.locator('.diceResult').evaluate("""el => {
                const [a,b,t] = [...el.children].map(node => node.getBoundingClientRect())
                return b.right + 2 < t.left && a.right < b.left
            }""")
            first.screenshot(path=output/'choose.png')
        for page in pages:
            page.locator('[data-a="缺1"]' if page == first else '[data-a="缺2"]').tap()
        first.locator('.handKey:enabled[aria-label="1万"]').tap()
        first.locator('[data-a="打0"]').tap()
        second.locator('[data-a="胡"]').tap()
        expect(third.locator('[data-a="自摸"]')).to_be_visible()
        check_totals(pages, bank, 1)
        assert state(second)['players'][(dealer+1) % 4]['winTile'] == 0
        tile = state(third)['hand'][-1]
        third.locator('[data-a="自摸"]').tap()
        expect(last.locator('[data-a="自摸"]')).to_be_visible()
        if dealer == 1:
            pages[2].reload()
            expect(pages[2].locator('.winTile')).to_have_count(2)
        check_totals(pages, bank, 2)
        assert state(third)['players'][(dealer+2) % 4]['winTile'] == tile
        for i, page in enumerate(pages):
            page.screenshot(path=output/f'round{dealer+1}-seat{i}.png')
        last.locator('[data-a="自摸"]').tap()
        for page in pages:
            expect(page.locator('.scoreList .huFace')).to_have_count(3)
            expect(page.locator(f'.guest[data-seat-index="{dealer+1}"] .nextDealer')).to_be_visible()
        bank = check_totals(pages, bank, 3)
        first.wait_for_timeout(380)
        first.screenshot(path=output/f'result{dealer+1}.png')
        for index, person in enumerate(state(first)['players']):
            row = first.locator(f'.scoreList [data-seat-index="{index}"]')
            expect(row.locator('.openCards')).to_be_visible()
            listed = row.locator('[data-tile]').evaluate_all('els=>els.map(el=>+el.dataset.tile)')
            expected = person['hand'].copy()
            if person.get('won') and '点炮' in person['won']:
                expected.append(person['winTile'])
                expect(row.locator('.winExplain')).to_contain_text('点炮')
            if person.get('won'):
                assert listed[-1] == person['winTile']
            assert sorted(listed) == sorted(expected)
        first.locator(f'[data-ui="showSeat{dealer+1}"]').tap()
        expect(first.locator('.inspectCards')).to_contain_text('点炮')
        expect(first.locator('.inspectCards .huFace')).to_have_attribute('data-tile','0')
        first.screenshot(path=output/'inspect.png')
        first.locator('[data-ui=close]').tap()
        first.locator('[data-ui=ledger]').tap()
        expect(first.locator('.bill').nth(1)).to_contain_text('自摸 10 分')
        first.locator('[data-ui=close]').tap()
        print('PASS', dealer+1, '庄家', dealer, '累计', bank, flush=True)
        if dealer == 0:
            for page in pages[:3]:
                page.locator('[data-ui=vote]').tap()
            # A confirmed next dealer has both labels in a single score row.
            expect(second.locator('[data-ui=noVote]')).to_be_visible()
            expect(second.locator('.openName em')).to_have_count(2)
            original = second.viewport_size
            for w, h, side, bottom in ((568, 235, 0, 0), (568, 320, 0, 0),
                                       (844, 283, 59, 19), (1180, 820, 0, 20)):
                second.set_viewport_size(dict(width=w, height=h))
                second.locator('#jade').evaluate("""(el,[side,bottom])=>{
                    for(const k of ['l','r','b'])el.style.setProperty('--safe-'+k,(k==='b'?bottom:side)+'px')
                }""", [side, bottom])
                second.wait_for_function("""([side,bottom])=>{
                    const rect=e=>e.getBoundingClientRect()
                    return [...document.querySelectorAll('.openName,.winExplain')].every(e=>{
                        const row=rect(e.closest('.guest')), r=rect(e), tag=e.children[1]
                        return r.top>=row.top-1 && r.bottom<=row.bottom+1 &&
                          (!tag || !e.matches('.openName') || tag.scrollWidth<=tag.clientWidth+1)
                    }) && [...document.querySelectorAll('.showdown button')].every(e=>{
                        const r=rect(e)
                        return r.left>=side-1 && r.right<=innerWidth-side+1 && r.bottom<=innerHeight-bottom+1 &&
                          e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
                    })
                }""", arg=[side, bottom])
            second.locator('[data-ui=noVote]').tap()
            second.locator('#jade').evaluate("""el=>{
                for(const k of ['l','r','b'])el.style.removeProperty('--safe-'+k)
            }""")
            second.set_viewport_size(original)
            second.locator('[data-ui=vote]').tap()
            last.locator('[data-ui=vote]').tap()
    assert not errors, errors


if __name__ == '__main__':
    with subprocess.Popen(['node', 'tests/fixture.mjs'], stdout=subprocess.PIPE) as proc:
        try:
            origin = 'http://127.0.0.1:' + str(int(proc.stdout.readline()))
            with sync_playwright() as pw:
                for name in ('chromium', 'webkit'):
                    dest = Path('screens/studio/table-rules') / name
                    dest.mkdir(exist_ok=True, parents=True)
                    b = getattr(pw, name).launch(**({'channel': name} if name == 'chromium' else {}))
                    try:
                        play(b, origin, dest)
                    finally:
                        b.close()
        finally:
            proc.terminate()
