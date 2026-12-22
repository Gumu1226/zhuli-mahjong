import assert from 'node:assert/strict'
import test from 'node:test'
import { server } from '../server.mjs'
import { fixture } from './fixture.mjs'
import { listenLoopback } from './loopback.mjs'

const seats = [0, 1, 2, 3]
const proposal = (kind = 'dissolve') => ({op: 'proposal', order: {kind}})
const decision = (id, yes = true) => ({op: 'decision', order: {id, yes}})
const act = action => ({op: 'act', action})
const again = {op: 'vote', yes: true}

async function table(t, rounds = 4) {
  let now = 0, version
  const app = await listenLoopback(() => server(fixture, () => 1, () => now))
  t.after(() => { app.closeAllConnections(); app.close() })
  const url = 'http://127.0.0.1:' + app.address().port + '/api'
  const credentials = [], entries = []
  async function post(i, cmd) {
    const res = await fetch(url, {
      method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(cmd.requestId ? cmd : {...credentials[i], version, ...cmd}),
    })
    const view = await res.json()
    assert.equal(res.status, view.error ? 400 : 200)
    if (view.error) {
      assert.deepEqual(Object.keys(view), ['error'])
      view.exit = res.headers.get('X-Table-Exit')
    }
    return view
  }
  async function call(i, cmd = {op: 'state'}) {
    const view = await post(i, cmd)
    assert.equal(view.error, undefined, cmd.op + ' ' + (view.error ?? ''))
    if (!view.leftRoom) {
      assert.equal(view.me, i)
      version = view.version
    }
    return view
  }
  async function reject(i, cmd) {
    const result = await post(i, cmd)
    assert.ok(result.error, '应拒绝 ' + cmd.op)
    return result
  }
  for (const i of seats) {
    const entry = {
      op: i ? 'join' : 'create', name: '竹' + i, avatar: 3 - i,
      requestId: String(i + 1).repeat(64),
      ...(i ? {code: credentials[0].code} : {rules: {rounds, cap: 5, kong: false}}),
    }
    const {code, token} = await call(i, entry)
    credentials.push({code, token})
    entries.push(entry)
  }
  async function all(cmd) {
    for (const i of seats) await call(i, cmd)
  }
  async function play(dealer = 0) {
    await all(act('换0,1,2'))
    await call(dealer, act('摇骰子'))
    for (const i of seats) await call(i, act(i === dealer ? '缺1' : '缺2'))
  }
  async function finish(dealer = 0) {
    await play(dealer)
    await call(dealer, act('打0'))
    await call((dealer + 1) % 4, act('胡'))
    await call((dealer + 2) % 4, act('自摸'))
    return call((dealer + 3) % 4, act('自摸'))
  }
  return {call, reject, all, entries, play, finish, advance: ms => now += ms}
}

test('等待中不能提案，开局后只认本人凭据、有效提案和当前版本，重复同意不多计票', async t => {
  const {call, reject, all, entries} = await table(t)
  await reject(1, proposal())
  await all(act('准备'))
  const before = await call(0)
  await reject(2, proposal('restart'))
  await reject(2, proposal('unknown'))
  await reject(2, {...proposal(), version: before.version - 1})
  await reject(2, {...proposal(), token: '0'.repeat(64)})
  const {ballot} = await call(2, proposal())
  const {id} = ballot
  assert.ok(id)
  assert.deepEqual(ballot, {id, kind: 'dissolve', caller: 2, votes: [false, false, true, false], expiresAt: 60000})
  await reject(3, proposal())
  await reject(0, act('换0,1,2'))
  await reject(0, {...decision(id), token: '0'.repeat(64)})
  await reject(0, {...decision(id), version: before.version})
  await reject(0, decision('fake'))
  for (const yes of [null, 1, 'true', undefined])
    await reject(0, {op: 'decision', order: {id, yes}})
  assert.deepEqual((await call(3)).ballot, ballot)
  await call(0, decision(id))
  const third = await call(3, decision(id))
  assert.deepEqual((await call(0, decision(id))).ballot, third.ballot)
  assert.deepEqual((await call(1)).ballot.votes, [true, false, true, true])
  assert.deepEqual(await call(1, decision(id)), {leftRoom: true, dissolved: true})
  for (const i of seats) {
    assert.equal((await reject(i, {op: 'state'})).exit, 'dissolved')
    assert.equal((await reject(i, {op: 'state', token:'0'.repeat(64)})).exit, null)
    await reject(i, entries[i])
  }
})

test('待胡时可暂停，已同意者可反悔，旧提案的票不能带入下一次表决', async t => {
  const {call, reject, all, play, advance} = await table(t)
  await all(act('准备'))
  await play()
  await call(0, act('打0'))
  const before = await call(1)
  assert.equal(before.phase, 'ask')
  const first = (await call(3, proposal())).ballot
  await reject(1, act('胡'))
  await call(2, decision(first.id))
  assert.ok(!(await call(2, decision(first.id, false))).ballot)
  await reject(3, proposal())
  const next = (await call(0, proposal())).ballot
  assert.notEqual(next.id, first.id)
  await reject(1, decision(first.id))
  assert.deepEqual((await call(1)).ballot.votes, [true, false, false, false])
  const resumed = await call(1, decision(next.id, false))
  assert.ok(!resumed.ballot)
  for (const key of ['phase', 'hand', 'last', 'actions', 'players', 'left', 'ledger'])
    assert.deepEqual(resumed[key], before[key], key)
  assert.ok((await call(1, act('胡'))).players[1].won)
  advance(59999)
  for (const i of seats) await call(i)
  await reject(3, proposal())
  advance(1)
  const retry = (await call(3, proposal())).ballot
  assert.equal(retry.expiresAt, 120000)
  assert.ok(!(await call(3, decision(retry.id, false))).ballot)
})

for (const firstBack of [false, true]) test('同意者离线满 10 秒，' +
  (firstBack ? '本人先回座也不能恢复旧票' : '第四人不能凭旧票解散'), async t => {
  const {call, reject, all, advance} = await table(t)
  await all(act('准备'))
  await call(0, act('换0,1,2'))
  const {id} = (await call(0, proposal())).ballot
  await call(1, decision(id))
  advance(9999)
  await call(0)
  await call(3)
  assert.deepEqual((await call(2, decision(id))).ballot.votes, [true, true, true, false])
  advance(1)
  if (firstBack) assert.ok(!(await call(1)).ballot)
  await reject(3, decision(id))
  const resumed = await call(0)
  assert.ok(!resumed.ballot)
  assert.deepEqual(resumed.offer, [0, 1, 2])
  assert.equal(resumed.players[1].online, firstBack)
  await call(1, act('换0,1,2'))
})

test('换牌锁定后庄家掉线，其他座位不能代摇，庄家回桌仍需自己摇一次', async t => {
  const {call, reject, all, advance} = await table(t)
  await all(act('准备'))
  await all(act('换0,1,2'))
  const before = await call(0)
  advance(60000)
  for (const i of [1, 2, 3]) {
    const view = await call(i)
    assert.equal(view.players[0].online, false)
    assert.equal(view.dealer, 0)
    assert.deepEqual(view.actions, [])
    await reject(i, act('摇骰子'))
  }
  const back = await call(0)
  assert.equal(back.phase, 'swap')
  assert.deepEqual(back.actions, ['摇骰子'])
  assert.deepEqual(back.offer, before.offer)
  assert.deepEqual(back.hand, before.hand)
  assert.equal((await call(0, act('摇骰子'))).phase, 'choose')
  await reject(0, act('摇骰子'))
})

test('四人持续在线，满 60 秒的最后一票无效，续局恢复', async t => {
  const {call, reject, all, finish, advance} = await table(t)
  await all(act('准备'))
  const before = await finish()
  assert.equal(before.final, false)
  await reject(0, proposal('restart'))
  const {id} = (await call(0, proposal())).ballot
  await reject(1, again)
  await call(1, decision(id))
  await call(2, decision(id))
  for (const ms of [9000, 9000, 9000, 9000, 9000, 9000, 5999]) {
    advance(ms)
    for (const i of seats) assert.equal((await call(i)).ballot.id, id)
  }
  advance(1)
  await reject(3, decision(id))
  const resumed = await call(3)
  assert.ok(!resumed.ballot)
  assert.deepEqual(resumed.players, before.players)
  assert.deepEqual(resumed.replay, before.replay)
  await all(again)
  assert.equal((await call(3)).round, 2)
})

for (const rounds of [1, 4]) test(rounds + ' 局结束，全票重开保留原桌，分数、历史与复盘独立', async t => {
  const {call, reject, all, finish} = await table(t, rounds)
  await all(act('准备'))
  const ids = new Set()
  let end, first
  for (let n = 1; n <= rounds; n++) {
    if (n > 1) await all(again)
    end = await finish(n - 1)
    assert.equal(end.dealer, n - 1)
    first ??= end
    ids.add(end.replay.id)
  }
  assert.equal(end.final, true)
  assert.equal(end.history.length, rounds - 1)
  assert.ok(end.players.some(p => p.points !== 0))
  if (rounds > 1) assert.ok(end.players.some(p => p.total !== p.points))
  const {id} = (await call(1, proposal('restart'))).ballot
  await call(0, decision(id))
  const pending = await call(3, decision(id))
  assert.equal(pending.ballot.kind, 'restart')
  assert.deepEqual(pending.history, end.history)
  assert.deepEqual(pending.players, end.players)
  const fresh = await call(2, decision(id))
  assert.equal(fresh.phase, 'swap')
  await reject(2, decision(id))
  for (const i of seats) {
    const s = await call(i)
    assert.equal(s.code, end.code)
    assert.deepEqual(s.rules, end.rules)
    assert.equal(s.round, 1)
    assert.equal(s.dealer, 0)
    assert.equal(s.turn, 0)
    assert.equal(s.phase, 'swap')
    assert.ok(!s.ballot && !s.replay)
    assert.deepEqual(s.ledger, [])
    assert.equal(s.hand.length, i ? 13 : 14)
    assert.deepEqual(s.players.map(p => [p.name, p.avatar]), end.players.map(p => [p.name, p.avatar]))
    assert.ok(s.players.every(p => p.points === 0 && !p.won && !('winTile' in p) && !p.river.length && !p.meld.length))
    if (rounds > 1) assert.ok(s.players.every(p => p.total === 0))
  }
  // 历史与复盘只在结算时可见。单局房两次局号相同，也必须换新复盘。
  const result = await finish()
  assert.deepEqual(result.history, [])
  assert.equal(result.final, rounds === 1)
  assert.ok(!ids.has(result.replay.id))
  assert.deepEqual(result.replay.frames, first.replay.frames)
})
