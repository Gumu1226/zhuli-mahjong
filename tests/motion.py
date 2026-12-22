"""Inspect the real tile instance stream in local practice games.

Run from the repository root with python tests/motion.py [--browser chromium|webkit].
Playwright's virtual clock samples actual WebGL uploads at reproducible points.
This checks motion and visibility, not browser performance.
"""
import argparse
from collections import Counter
from itertools import groupby
import json
from math import dist, pi
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from studio_views import local_server
from webgl_rooms import check_gl

OUTPUT = Path('.mahjong-local/studio/motion-test')
CANVAS = 'canvas.table3d'
OPENING = ('shuffle', 'build', 'deal')
OFFER = [18, 19, 21]
INCOMING = [5, 6, 7]
PROBE = """
window.samples = []
const gl2 = WebGL2RenderingContext.prototype, upload = gl2.bufferData
gl2.bufferData = function(target, data, usage, ...rest) {
    if (this.canvas.matches('canvas.table3d') && usage === this.DYNAMIC_DRAW &&
        data.length && data[8] === 0) {
        // Copy before the next frame can reuse the typed array. The renderer
        // labels a frame after uploading all its batches in the same task.
        const tiles = []
        for (let i=0; i<data.length; i+=12) tiles.push(Array.from(data.subarray(i,i+8)))
        queueMicrotask(() => {
            const phase = this.canvas.dataset.motion
            samples.push({phase,tiles})
            if (window.interrupt && window.interrupt === phase) {
                window.interrupt = null
                fixture.change('ask')
            }
        })
    }
    return upload.call(this,target,data,usage,...rest)
}
"""

# Only the browser's copy of the practice module gains this test fixture.
# Opponents have public seat records and counts, never invented private hands.
FIXTURE = """
window.fixture = {
    get game(){return state}, change,
    winners(seats) {
        for(const i of seats) grant(i,1,false,{name:'平胡',points:1})
        nextDemo(state,1)
        render()
    },
    selfDraw() {
        const g=state
        g.hand.push(g.players[1].river.pop())
        g.players[0].n=g.hand.length
        g.phase='play';g.turn=0;g.last=null
        demoActions()
        render()
    }
}
"""


def poses(page, phase=None, end=False):
    # Advance the browser's own pending callbacks, never call paint directly.
    # Keep wall-clock shader compilation or a busy GPU from skipping a stage.
    # The bound catches a stalled animation without requiring any real FPS.
    for _ in range(100):
        page.clock.fast_forward(40)
        if page.evaluate("""end => end ? !!document.querySelector('.scoreList') :
                samples.at(-1)?.phase === 'idle'""", end):
            break
    if end:
        expect(page.locator('.scoreList .guest')).to_have_count(4, timeout=15000)
    else:
        expect(page.locator(CANVAS)).to_have_attribute('data-motion', 'idle', timeout=15000)
    frames = json.loads(page.evaluate('JSON.stringify(samples)'))
    sequence = [key for key, _ in groupby(f['phase'] for f in frames)]
    assert sequence, '没有牌块实例'
    if phase:
        assert phase in sequence, (phase, sequence)
    if not end:
        assert sequence[-1] == 'idle', sequence
    return frames


def during(frames, phase):
    return [f['tiles'] for f in frames if f['phase'] == phase]


def faces(tiles):
    return Counter(p[7] for p in tiles if p[7] != -1)


def known(page):
    return Counter(page.evaluate("""() => {
        const g = fixture.game
        return g.hand.concat(...g.players.map(p => p.river))
    }"""))


def opening(page, frames):
    sequence = [k for k, _ in groupby(f['phase'] for f in frames)]
    assert sequence == [*OPENING, 'idle'], sequence
    hand = known(page)
    for phase in OPENING:
        group = during(frames, phase)
        assert any(a[:7] != b[:7] for a, b in zip(group[0], group[-1])), phase
        for tiles in group:
            assert len(tiles) == 108, (phase, len(tiles))
            assert faces(tiles) <= (hand if phase == 'deal' else Counter()), phase
    assert all(p[2] < .6*p[3] for p in frames[0]['tiles']), '洗牌未从单层散牌开始'
    assert any(sum(p[2] > .8*p[3] for p in t) >= 50 for t in during(frames, 'build')), '未见上层牌墙'
    assert any(0 < faces(t).total() < 14 for t in during(frames, 'deal')), '没有分批发牌'
    final = frames[-1]['tiles']
    assert len(final) == 108 and faces(final) == hand and hand.total() == 14
    assert sum(abs(p[4]-pi/2) < .01 for p in final if p[7] == -1) == 39
    expect(page.locator('.handKey')).to_have_count(14)


def exchange(page, direction, reduced=False):
    for index in (11, 12, 13):
        page.locator(f'.handKey[data-pick="{index}"]').tap()
    page.get_by_role('button', name='确认换牌').tap()
    # Drive both practice dice, leaving later samples random.
    dice = {1: [2, 4], 2: [3, 4], 3: [2, 6]}[direction]
    page.evaluate("""pair => {
        window.originalRandom=Math.random
        Math.random=()=>pair.length?(pair.shift()-.5)/6:originalRandom()
    }""", dice)
    expect(page.locator('.handKey:enabled')).to_have_count(0)
    page.evaluate('samples.length=0')
    page.locator('[data-a="摇骰子"]').tap()
    if not reduced:
        expect(page.locator('.diceRoll')).to_have_attribute('data-dice', ','.join(map(str, dice)))
        page.clock.fast_forward(800)
        expect(page.locator('.diceRoll[data-landed]')).to_be_visible()
        page.evaluate('samples.length=0')
        page.clock.fast_forward(500)
    expect(page.locator('.diceRoll')).to_have_count(0)
    expect(page.locator('.diceResult')).to_have_attribute('data-dice', ','.join(map(str, dice)))
    expect(page.locator('[data-a="缺2"]')).to_be_visible()
    page.evaluate('Math.random=originalRandom')
    assert page.evaluate('fixture.game.direction') == direction
    frames = poses(page, None if reduced else 'exchange')
    hand = known(page)
    assert faces(frames[-1]['tiles']) == hand and hand.total() == 14
    assert not (hand & Counter(OFFER)) and hand >= Counter(INCOMING)
    if reduced:
        assert all(f['phase'] == 'idle' for f in frames)
        return
    # Four travelling triples are appended in source-seat order. Only the
    # triple headed for this player can acquire face IDs on the way in.
    moving = during(frames, 'exchange')
    assert not faces(moving[0][-12:])
    for tiles in moving:
        assert len(tiles) == 108
        assert faces(tiles[:-12]) == hand - Counter(INCOMING)
        for src in range(4):
            group = tiles[-12:][3*src:3*src+3]
            dest = (src+direction) % 4
            assert faces(group) <= (Counter(INCOMING) if dest == 0 else Counter())
    assert faces(moving[-1][-12:]) == Counter(INCOMING)
    # Seat 0 is nearest the camera, then right, far and left respectively.
    for src in range(4):
        dest = (src+direction) % 4
        x, y = moving[-1][-12+3*src+1][:2]
        assert (y, x, -y, -x)[dest] > 150, (src, dest, x, y)


def meld(page, kind):
    count = 3 if kind == '碰' else 4
    page.evaluate('samples.length=0')
    page.locator(f'[data-a="{kind}"]').tap()
    expect(page.locator('.handKey')).to_have_count(11)
    frames = poses(page, 'meld')
    expected = known(page) + Counter({13: count})
    for f in frames:
        assert faces(f['tiles']) <= expected
    final = frames[-1]['tiles']
    assert faces(final) == expected
    group = [p for p in final if p[7] == 13]
    assert len(group) == count and all(abs(p[4]) < .01 for p in group)
    if count == 4:
        assert max(p[2] for p in group) - min(p[2] for p in group) > 10
    assert any(min(dist(p[:3], q[:3]) for q in group) > 50
               for tiles in during(frames, 'meld') for p in tiles if p[7] == 13)


def win(page, seats, action=None, reduced=False):
    before = poses(page)[-1]['tiles']
    original = known(page)
    page.evaluate('samples.length=0')
    if action:
        page.locator(f'[data-a="{action}"]').tap()
    else:
        page.evaluate('seats => fixture.winners(seats)', seats)
    end = len(seats) == 3
    if reduced and end:
        assert page.locator('.scoreList .guest').count() == 4
        assert not page.evaluate("samples.some(f => f.phase === 'win')")
        return
    frames = poses(page, None if reduced else 'win', end)
    public = known(page)
    for f in frames:
        # A double win by seats 2 and 3 can immediately give us a new draw.
        assert original <= faces(f['tiles']) <= public, '胡牌期间出现未公开牌面或丢失已知牌'
    assert faces(frames[-1]['tiles']) == public
    if reduced:
        assert all(f['phase'] == 'idle' for f in frames)
    final = frames[-1]['tiles']
    # Winning rows are batched separately while moving. Follow each rack
    # by its size, side and orientation, independent of instance order.
    def own(tiles):
        return [p for p in tiles if p[1] > 400 and p[7] != -1]

    def backs(tiles, seat):
        return [p for p in tiles if p[7] == -1 and
                (p[0] > 580, p[1] < -400, p[0] < -580)[seat-1] and
                abs(p[6] - (0, pi/2, 0, -pi/2)[seat]) < .01]

    assert len(own(before)) == (14 if action == '自摸' else 13)
    if 0 in seats:
        assert len(own(before)) == len(own(final))
        assert all(abs(p[4]) < .01 and p[1] < q[1]-5 for p, q in zip(own(final), own(before)))
        if not reduced:
            assert any(-.18 < p[4] < -.03 for t in during(frames, 'win') for p in own(t))
    for seat in (1, 2, 3):
        assert len(backs(before, seat)) == 13, seat
        if seat in seats:
            assert len(backs(final, seat)) == 13, seat
            assert all(abs(p[4]-pi) < .03 for p in backs(final, seat))
            assert any(pi/2+.05 < p[4] < pi-.05
                       for t in during(frames, 'win') for p in backs(t, seat))
        else:
            assert all(abs(p[4]-pi/2) < .01 for p in backs(final, seat))


def run(browser, origin):
    errors = []
    context = browser.new_context(viewport={'width': 852, 'height': 393},
                                  has_touch=True, service_workers='block')

    def guard(route):
        if not route.request.url.startswith(origin+'/') or route.request.method != 'GET':
            errors.append(route.request.url)
            return route.abort()
        response = route.fetch(max_redirects=0)
        if not response.ok:
            errors.append((response.status, route.request.url))
            return route.abort()
        if route.request.url == origin+'/practice.js':
            return route.fulfill(content_type='text/javascript', body=response.text()+FIXTURE)
        route.fulfill(response=response)

    context.route('**/*', guard)
    context.route_web_socket('**/*', lambda ws: ws.close())
    page = context.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.clock.install(time=1000)
    page.clock.pause_at(2000)
    page.add_init_script(PROBE)

    def scene(name):
        page.goto(origin+'/practice?view=3d&quality=low&scene='+name)
        samples = poses(page)
        check_gl(page)
        return samples

    try:
        for direction in (1, 2, 3):
            opening(page, scene('swap'))
            exchange(page, direction)
        print('PASS 洗牌、砌墙、分批发牌、三个方向换牌与暗牌', flush=True)
        page.set_viewport_size({'width': 1180, 'height': 820})
        for name, kind in [('ask', '碰'), ('kong', '杠')]:
            scene(name)
            meld(page, kind)
        scene('ask')
        win(page, [0], '胡')
        scene('ask')
        page.evaluate('fixture.selfDraw()')
        win(page, [0], '自摸')
        for seats in ([2, 3], [0, 2, 3]):
            scene('ask')
            win(page, seats)
        print('PASS 碰、杠、点炮胡、自摸、双响、三响与末手结算', flush=True)
        scene('ask')
        page.evaluate("""() => {samples.length=0; window.interrupt='win'}""")
        page.locator('[data-a="胡"]').tap()
        frames = poses(page, 'win')
        assert page.evaluate("!window.interrupt && fixture.game.phase === 'ask'")
        assert faces(frames[-1]['tiles']) == known(page)
        expect(page.locator('[data-a="碰"]')).to_be_enabled()
        meld(page, '碰')
        page.emulate_media(reduced_motion='reduce')
        assert all(f['phase'] == 'idle' for f in scene('swap'))
        exchange(page, 1, reduced=True)
        scene('kong')
        page.evaluate('samples.length=0')
        page.locator('[data-a="杠"]').tap()
        expect(page.locator('.handKey')).to_have_count(11)
        assert all(f['phase'] == 'idle' for f in poses(page))
        scene('ask')
        win(page, [0], '胡', reduced=True)
        scene('ask')
        win(page, [0, 2, 3], reduced=True)
        assert not errors, errors
        print('PASS 胡牌中断后可继续操作、减弱动态与立即结算', flush=True)
    except Exception:
        OUTPUT.mkdir(parents=True, exist_ok=True)
        path = OUTPUT / (browser.browser_type.name + '.json')
        path.write_text(page.evaluate('JSON.stringify({url:location.href,samples:window.samples})'),
                        encoding='utf8')
        print('FAIL', page.url, errors, path)
        raise
    finally:
        context.unroute_all(behavior='wait')
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser', choices=['chromium', 'webkit', 'both'], default='both')
    args = parser.parse_args()
    with local_server(None) as origin, sync_playwright() as pw:
        for engine in (('chromium', 'webkit') if args.browser == 'both' else (args.browser,)):
            print(engine, flush=True)
            options = {'channel': 'chromium'} if engine == 'chromium' else {}
            browser = getattr(pw, engine).launch(**options)
            try:
                run(browser, origin)
            finally:
                browser.close()


if __name__ == '__main__':
    main()
