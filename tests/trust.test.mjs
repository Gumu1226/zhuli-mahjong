import test, {after, before, describe, mock} from 'node:test'
import assert from 'node:assert/strict'
import { server } from '../server.mjs'
import { fixture } from './fixture.mjs'
import { listenLoopback } from './loopback.mjs'

const seats = [0, 1, 2, 3]
const command = (view, mode) => ({
  op: 'trust', version: view.version,
  order: {mode, round: view.round, revision: view.trustRevision ?? 0},
})

async function table(t, {realTime = false, rounds = 4} = {}) {
  // Keep HTTP and seat authentication real. Advance time without any polls
  // between ticks so a client-driven implementation cannot pass these tests.
  let now = 0
  function advance(seconds) {
    for (let i = 0; i < seconds; i++) {
      now += 1000
      mock.timers.tick(1000)
    }
  }
  const app = await listenLoopback(() =>
    server(fixture, () => [2, 4], realTime ? Date.now : () => now, false, undefined, 3000, realTime ? 200 : 1000))
  t.after(() => { app.closeAllConnections(); app.close() })
  const url = 'http://127.0.0.1:' + app.address().port + '/api'
  const credentials = []
  let version
  async function call(i, body = {op: 'state'}, status = 200) {
    const res = await fetch(url, {
      method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({...credentials[i], version, ...body}),
    })
    const view = await res.json()
    assert.equal(res.status, status, body.op + ' ' + (view.error ?? ''))
    if (status === 400) {
      assert.deepEqual(Object.keys(view), ['error'])
      return
    }
    assert.equal(view.me, i)
    version = view.version
    return {...view, seq: Number(res.headers.get('X-Table-Seq')), held: Number(res.headers.get('X-Table-Held'))}
  }
  for (const i of seats) {
    const {code, token} = await call(i, {op: i ? 'join' : 'create', code: credentials[0]?.code, name: '竹' + i, rules: i ? undefined : {rounds}})
    credentials.push({code, token})
  }
  const act = (i, action) => call(i, {op: 'act', action})
  const trust = async (i, mode) => call(i, command(await call(i), mode))
  async function start() {
    for (const i of seats) await act(i, '准备')
  }
  async function play() {
    await start()
    for (const i of seats) await act(i, '换0,1,2')
    await act(0, '摇骰子')
    for (const i of seats) await act(i, i ? '缺2' : '缺1')
  }
  return {call, act, trust, start, play, advance}
}

test('托管响应胡牌唤醒其他座位的长轮询，返回该座位视角', async t => {
  const {call, play, act, trust} = await table(t, {realTime: true})
  await play()
  await trust(1, 'round')
  const waiting = await act(0, '打0')
  assert.equal(waiting.phase, 'ask')
  const wake = await call(0, {op: 'state', waitFor: waiting.seq})
  assert.ok(wake.seq > waiting.seq)
  assert.ok(wake.held > 0 && wake.held < 3000)
  assert.ok(wake.players[1].won)
  assert.deepEqual(wake.hand, waiting.hand)
  assert.ok(!wake.watchHands && !wake.players[1].hand)
})

describe('无浏览器轮询时的服务端托管', () => {
  // Use a single clock to avoid reusing timer IDs across HTTP connections.
  before(() => mock.timers.enable({apis: ['setTimeout']}))
  after(() => mock.timers.reset())

  test('一人接管不阻止别人的并发换牌和托管', async t => {
    const {call, trust, start, advance} = await table(t)
    await start()
    const before = await call(1)
    const swap = {op:'act', version:before.version, action:'换0,1,2'}
    const first = await trust(0, 'round')
    await trust(1, 'round')
    const back = await trust(1, 'off')
    await call(1, swap, 400)
    assert.ok((await call(2, swap)).players[2].locked)
    assert.equal((await call(2)).inputVersion, before.version)
    assert.ok(back.version > first.version)
    advance(1)
    assert.ok((await call(0)).players[0].locked)
  })

  test('接管后旧标签页的出牌失效，本人仍可正常打牌', async t => {
    const {call, trust, play} = await table(t)
    await play()
    const old = {op:'act', action:'打0', version:(await call(0)).version}
    // A non-acting seat taking back control must not cancel a drag in progress.
    await trust(1, 'round')
    await trust(1, 'off')
    assert.equal((await call(0)).version, old.version)
    await trust(0, 'round')
    const manual = await trust(0, 'off')
    await call(0, old, 400)
    assert.deepEqual((await call(0)).players[0].river, [])
    assert.ok((await call(0, {...old, version:manual.version})).players[0].river.length)
  })

  for (const timeout of [false, true]) test('续局' + (timeout?'离线过期':'本人撤销') +
    '后拒绝旧确认，其他三人同版本确认仍有效', async t => {
    const {call, play, act, advance} = await table(t)
    await play()
    await act(0, '打0')
    await act(1, '胡')
    await act(2, '自摸')
    const end = await act(3, '自摸')
    const yes = {op:'vote', yes:true, version:end.version}
    await call(0, yes)
    if (timeout) advance(10)
    else await call(0, {...yes, yes:false})
    for (const i of [1,2,3]) await call(i, yes)
    await call(0, yes, 400)
    const held = await call(0)
    assert.equal(held.phase, 'end')
    assert.deepEqual(held.players.map(q=>q.again), [false,true,true,true])
    assert.equal((await call(0, {...yes, version:held.version})).round, 2)
  })

  test('投票者离线 10 秒后即使无人轮询也恢复托管，在线续期不误判', async t => {
    const {call, start, trust, advance} = await table(t)
    await start()
    await trust(0, 'round')
    const {ballot} = await call(2, {op:'proposal', order:{kind:'dissolve'}})
    advance(8)
    await call(2)
    advance(5)
    assert.deepEqual((await call(3)).ballot, ballot)
    advance(6)
    const resumed = await call(3)
    assert.ok(!resumed.ballot)
    assert.ok(resumed.players[0].locked)
    assert.equal(resumed.players[0].online, false)
  })

  test('托管只认本人和当前授权，接管后旧定时器与迟到的开启请求都不能出牌', async t => {
    const {call, play, act, advance} = await table(t)
    await call(0, command(await call(0), 'round'), 400)
    await play()
    advance(15)
    const other = await call(1)
    assert.equal(other.players[0].online, false)
    assert.deepEqual(other.players[0].river, [])
    const before = await call(0)
    assert.ok(before.actions.includes('打0'))
    const on = command(before, 'round')
    await call(0, {...on, token: '0'.repeat(64)}, 400)
    await call(1, {...on, seat: 0}, 400)
    await call(1, {...on, order: {...on.order, target: 0}}, 400)
    for (const patch of [{mode: 'match'}, {mode: 'auto'}, {round: 2}, {revision: -1}, {revision: '0'}])
      await call(0, {...on, order: {...on.order, ...patch}}, 400)
    const active = await call(0, on)
    assert.deepEqual(active.actions, [])
    assert.ok(active.trustRevision > on.order.revision)
    await call(0, {op: 'act', action: '打0'}, 400)
    const guest = await call(1)
    assert.deepEqual(guest.players.map(p => p.trust), ['round', undefined, undefined, undefined])
    assert.ok(guest.players.every(p => !('hand' in p || 'token' in p)))
    const forged = command(guest, 'off')
    await call(1, {...forged, me: 0, order: {...forged.order, target: 0}}, 400)
    const back = await call(0)
    assert.equal(back.players[0].trust, 'round')
    const manual = await call(0, command(back, 'off'))
    assert.ok(manual.trustRevision > back.trustRevision)
    assert.deepEqual(manual.actions, before.actions)
    await call(0, {...on, version: manual.version}, 400)
    advance(5)
    const still = await call(0)
    assert.deepEqual(still.hand, before.hand)
    assert.deepEqual(still.players[0].river, [])
    assert.equal((await act(0, '打0')).phase, 'ask')
  })

  test('别人先出牌时仍可接管，旧接管请求不能撤销后一次授权', async t => {
    const {call, play, act, trust, advance} = await table(t)
    await play()
    const off = command(await trust(1, 'round'), 'off')
    const asked = await act(0, '打0')
    assert.ok(asked.version > off.version)
    const back = await call(1, off)
    assert.ok(back.actions.includes('胡'))
    advance(3)
    assert.equal((await call(1)).phase, 'ask')
    await trust(1, 'round')
    await call(1, off, 400)
    advance(3)
    assert.equal((await call(0)).players[1].winTile, 0)
  })

  test('解散表决暂停托管，托管者不代投，否决后离线继续，回座仍需主动接管', async t => {
    const {call, start, trust, advance} = await table(t)
    await start()
    await trust(0, 'round')
    const {ballot} = await call(2, {op: 'proposal', order: {kind: 'dissolve'}})
    advance(5)
    const paused = await call(3)
    assert.deepEqual(paused.ballot, ballot)
    assert.equal(paused.players[0].locked, false)
    await call(3, {op: 'decision', order: {id: ballot.id, yes: false}})
    advance(15)
    const other = await call(3)
    assert.equal(other.players[0].locked, true)
    assert.equal(other.players[0].online, false)
    assert.ok(other.players.slice(1).every(p => !p.locked))
    const back = await call(0)
    assert.equal(back.players[0].trust, 'round')
    assert.equal(back.offer.length, 3)
    const manual = await trust(0, 'off')
    assert.deepEqual(manual.offer, back.offer)
    assert.ok(!('trust' in manual.players[0]))
  })

  test('四人托管后无人轮询也能从换牌打到结算，续局必须本人确认', async t => {
    const {call, start, trust, advance} = await table(t)
    await start()
    const old = command(await call(0), 'round')
    for (const i of seats) await trust(i, 'round')
    advance(300)
    const end = await call(1)
    assert.equal(end.phase, 'end')
    assert.equal(end.round, 1)
    assert.ok(end.players.every(p => !('trust' in p) && !p.again))
    assert.ok(end.players.every((p, i) => p.online === (i === 1)))
    assert.equal(end.players.reduce((n, p) => n + p.total, 0), 0)
    assert.deepEqual(end.replay.frames.slice(0, 3).map(row => row[0]), ['swap', 'choose', 'play'])
    assert.equal(end.replay.frames[0][11].length, 3)
    assert.equal(end.replay.frames.at(-1)[0], 'end')
    await call(1, command(end, 'round'), 400)
    const again = {op: 'vote', yes: true}
    for (const i of [1, 2, 3]) await call(i, again)
    advance(6)
    const held = await call(1)
    assert.equal(held.phase, 'end')
    assert.deepEqual(held.players.map(p => p.again), [false, true, true, true])
    assert.equal(held.players[0].online, false)
    const next = await call(0, again)
    assert.equal(next.round, 2)
    assert.equal(next.phase, 'swap')
    assert.ok(next.players.every(p => !('trust' in p)))
    await call(0, old, 400)
    advance(15)
    const manual = await call(0)
    assert.ok(manual.players.every(p => !p.locked))
    assert.ok(manual.actions.length)
  })

  test('末局结束清退托管，不能替离线玩家同意整场重开', async t => {
    const {call, play, act, trust, advance} = await table(t, {rounds: 1})
    await play()
    const old = command(await call(1), 'round')
    for (const i of [1, 2, 3]) await trust(i, 'round')
    await act(0, '打0')
    advance(15)
    const end = await call(0)
    assert.equal(end.final, true)
    assert.deepEqual(end.players.map(p => p.winTile), [undefined, 0, 14, 15])
    assert.ok(end.players.every(p => !('trust' in p)))
    const {ballot} = await call(0, {op: 'proposal', order: {kind: 'restart'}})
    advance(5)
    assert.deepEqual((await call(0)).ballot, ballot)
    for (const i of [1, 2, 3])
      await call(i, {op: 'decision', order: {id: ballot.id, yes: true}})
    const fresh = await call(1)
    assert.equal(fresh.phase, 'swap')
    assert.equal(fresh.round, old.order.round)
    await call(1, old, 400)
    advance(3)
    assert.ok((await call(1)).players.every(p => !p.trust && !p.locked))
  })
})
