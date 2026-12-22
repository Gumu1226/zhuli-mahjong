import assert from 'node:assert/strict'
import test from 'node:test'
import { server } from '../server.mjs'
import { listenLoopback } from './loopback.mjs'

const seats = [0, 1, 2, 3]
// After the exchange, offsets 2 and 3 both wait for 1 or 4. Offset 1 can
// claim a pung on 4 and draw its fourth copy after the dealer's two kongs.
const hands = [
  [18,18,18,18,19,19,19,4,20,21,22,23,24,25],
  [4,4,19,20,21,22,23,24,25,26,26,26,26],
  [2,3,0,0,9,10,11,12,13,14,15,16,17],
  [5,9,10,11,12,13,14,15,16,17,2,3,5],
]
const slots = [[0,1,3], [1,2,3], [2,3,4], [3,4,5]]

function wall(direction) {
  const dealt = hands.flatMap((hand, i) => {
    const initial = hand.slice(0, -3)
    const packet = hands[(i + direction) % 4].slice(-3)
    slots[i].forEach((index, j) => initial.splice(index, 0, packet[j]))
    return initial
  })
  const front = [...dealt, 4, 15, 20], back = [1, 21, 20]
  const rest = Array.from({length: 108}, (_, i) => i % 27)
  for (const tile of [...front, ...back]) {
    const index = rest.indexOf(tile)
    assert.notEqual(index, -1, 'fixture uses a fifth copy')
    rest.splice(index, 1)
  }
  return [...front, ...rest, ...back]
}

const encode = tiles => tiles.map(t => String.fromCharCode(65 + t)).join('')

// Use the four actual live views as the oracle. Match the complete wire
// tuple so extra private fields, including those nested in melds, fail.
function expectedFrame(s, event, swapSlots) {
  const publicSeats = s.players.map((p, i) => {
    const melds = p.meld.map(m => {
      if (m.kind !== '暗杠') return [m.kind, m.t]
      if (s.phase === 'end') assert.ok(Number.isInteger(m.t))
      else if (i !== s.me) assert.deepEqual(m, {kind: '暗杠'})
      // End-of-round reveals never enter the shared replay.
      return [m.kind, null]
    })
    if (!p.won) assert.ok(!('winTile' in p))
    return [p.n, encode(p.river), melds, p.missing ?? -1, p.points, Number(!!p.won),
      ...(p.won ? [p.winTile] : [])]
  })
  const concealed = s.players[s.me].meld.filter(m => m.kind === '暗杠').map(m => m.t)
  return [
    s.phase, s.turn, s.left, s.last ? 27 * s.last.i + s.last.t : -1,
    (s.rob ? 1 : 0) + (s.afterPung ? 2 : 0), s.direction ?? 0,
    event, publicSeats, s.ledger.length, encode(s.hand), encode(concealed),
    s.phase === 'swap' ? swapSlots : [], ...(s.dice ? [s.dice] : []),
  ]
}

test('四座重连只补全本人本局复盘，逐帧核对换牌、定缺、碰杠、抢杠和一炮双响', async t => {
  let round = 0
  const rolls = [[2,4], [4,3]]
  const app = await listenLoopback(() => server(() => wall(++round), () => rolls[round-1], () => 1000))
  t.after(() => new Promise(resolve => app.close(resolve)))
  const url = 'http://127.0.0.1:' + app.address().port + '/api'
  const credentials = [], requests = seats.map(i => String(i + 1).repeat(64))
  let code, version, previousId
  async function post(body) {
    const res = await fetch(url, {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body),
    })
    const s = await res.json()
    assert.equal(res.status, 200, [body.op, body.action, s.error].join(' '))
    return s
  }
  for (const i of seats) {
    const s = await post({op: i ? 'join' : 'create', code, name: '玩家' + i, requestId: requests[i]})
    code = s.code
    version = s.version
    credentials.push({code, token: s.token})
    assert.equal(s.me, i)
    assert.ok(!('replay' in s))
  }
  const state = (i, seenReplay) => post({op: 'state', ...credentials[i], seenReplay})
  for (const n of [1, 2]) {
    // Seat 1 paid both first winners on the robbed kong, before seat 0's self-draw.
    const dealer = n === 1 ? 0 : 1
    const seat = offset => (dealer + offset) % 4
    const offsetOf = i => (i + 4 - dealer) % 4
    const nameAt = offset => '玩家' + seat(offset)
    const expected = seats.map(() => [])
    let views, logLength = 0
    async function move(offset, action) {
      const i = seat(offset)
      const before = views?.[i].phase
      const cmd = action === '续局' ? {op: 'vote', yes: true} : {op: 'act', action}
      // A client cannot opt a network room into the legacy solo draw order.
      if (action === '胡') cmd.legacyDiscardOrder = true
      const s = await post({...credentials[i], ...cmd, version, seenReplay: previousId})
      assert.ok(!('legacyDiscardOrder' in s))
      version = s.version
      const phase = s.phase
      if (phase !== 'end' || s.round !== n) assert.ok(!('replay' in s))
      if (phase === 'wait' || s.round !== n) return
      if (before === phase && phase !== 'play') {
        // A peer can see that a player has locked in their choice,
        // but must not learn their swap positions, suit or pending response.
        const observer = await state((i + 1) % 4)
        assert.ok(!('replay' in observer))
        const other = observer.players[i]
        for (const key of ['offer', 'hand', 'reply', 'token', 'entryKey'])
          assert.ok(!(key in other))
        if (phase === 'choose') assert.ok(!('missing' in other))
        if (phase === 'ask') {
          assert.deepEqual(observer.players, views[observer.me].players)
          assert.deepEqual(observer.log, views[observer.me].log)
        }
        views[i] = s
        return
      }
      views = await Promise.all(seats.map(j => j === i ? s : state(j, previousId)))
      const event = phase === 'swap' ? '开局发牌'
        : phase === 'choose' ? (n === 1 ? '换给下家' : '换给对家')
        : before === 'choose' ? '四家定缺'
        : s.rob ? nameAt(1) + ' 尝试补杠'
        : s.log.slice(logLength).join('　') || (phase === 'end' ? '牌局结束' : '无人接牌')
      logLength = s.log.length
      for (const j of seats) {
        assert.equal(views[j].me, j)
        assert.equal(views[j].dealer, dealer)
        if (phase === 'choose') assert.deepEqual(views[j].dice, rolls[n-1])
        else assert.ok(!('dice' in views[j]))
        if (phase !== 'end') assert.ok(!('replay' in views[j]))
        expected[j].push(expectedFrame(views[j], event, slots[offsetOf(j)]))
      }
    }

    for (const i of seats) await move(i, n === 1 ? '准备' : '续局')
    for (const i of seats) await move(i, '换' + slots[i].join(','))
    views = await Promise.all(seats.map(i => state(i, previousId)))
    for (const s of views) {
      assert.equal(s.phase, 'swap')
      assert.ok(s.players.every(p => p.locked))
      assert.ok(!('dice' in s))
      assert.deepEqual(s.actions, s.me === dealer ? ['摇骰子'] : [])
    }
    await move(0, '摇骰子')
    assert.equal(views[dealer].phase, 'choose')
    assert.deepEqual(seats.map(offset => views[seat(offset)].hand), hands)
    for (const i of seats) await move(i, i < 2 ? '缺1' : '缺2')
    await move(0, '暗杠18')
    assert.equal(views[seat(1)].log.at(-1), nameAt(0) + ' 暗杠')
    await move(0, '打4')
    await move(1, '碰')
    await move(3, '过')
    await move(2, '过')
    await move(1, '打19')
    await move(0, '杠')
    await move(0, '打21')
    await move(1, '补杠4')
    assert.equal(views[0].rob, true)
    if (n === 2) {
      await move(3, '过')
      await move(2, '过')
      await move(1, '打1')
    }
    await move(3, '胡')
    assert.ok(views[seat(3)].players.every(p => !('winTile' in p)))
    await move(2, '胡')
    for (const s of views) for (const offset of [2, 3])
      assert.equal(s.players[seat(offset)].winTile, n === 1 ? 4 : 1)
    assert.deepEqual(seats.map(offset => !!views[0].players[seat(offset)].won), [false, false, true, true])
    assert.equal(views[0].players[seat(1)].meld[0].kind, n === 1 ? '碰' : '补杠')
    assert.equal(views[0].turn, seat(1))
    assert.equal(views[seat(1)].hand.at(-1), 15)
    const wins = views[0].ledger.filter(row => row.kind === '胡牌')
    assert.deepEqual(wins.map(row => row.rob), n === 1 ? [true, true] : [undefined, undefined])
    if (n === 1) {
      await move(1, '打15')
      await move(0, '自摸')
      assert.equal(views[0].phase, 'end')
    }
    if (n === 2) {
      // Both the player who upgraded and the payer in two win captions
      // switch names. A different seat then acquires the vacated name.
      for (const [i, name] of [[seat(1),'阿明'], [seat(2),nameAt(1)]]) {
        const s = await post({...credentials[i], op:'profile', profileVersion:0, name, avatar:i})
        version = s.version
        assert.equal(s.players[i].name, name)
      }
      for (const list of expected) for (const frame of list)
        frame[6] = frame[6].replaceAll(nameAt(1),'阿明').replaceAll(nameAt(2),nameAt(1))
      views = await Promise.all(seats.map(j => state(j)))
      const captions = expected[0].map(row => row[6])
      assert.ok(captions.includes('阿明 尝试补杠'))
      assert.ok(captions.some(line => line.includes(nameAt(1) + ' 胡了 · 阿明点炮')))
    }
    // Play out the second wall to include the final draw settlement.
    while (views[0].phase !== 'end') {
      assert.ok(expected[0].length < 160)
      const s = views.find(v => v.actions.length)
      await move(offsetOf(s.me), s.phase === 'ask' ? '过' : s.actions.find(a => a.startsWith('打')))
    }
    assert.equal(views[0].left === 0, n === 2)
    const id = views[0].replay.id
    assert.match(id, /^[a-f0-9]{24}$/)
    assert.notEqual(id, previousId)
    for (const i of seats) {
      const replay = views[i].replay
      assert.deepEqual(Object.keys(replay).sort(), ['frames', 'id'])
      assert.equal(replay.id, id)
      assert.deepEqual(replay.frames[0].slice(0, 2), ['swap', dealer])
      assert.equal(replay.frames.length, expected[i].length)
      replay.frames.forEach((row, k) => {
        assert.deepEqual(row, expected[i][k], '第' + n + '局 座' + i + ' 帧' + k)
      })
      const data = JSON.stringify(replay.frames)
      for (const secret of [code, ...requests, ...credentials.map(c => c.token)])
        assert.ok(!data.includes(secret))
      assert.deepEqual((await state(i)).replay, replay)
      assert.ok(!('replay' in await state(i, id)))
    }
    previousId = id
  }
})
