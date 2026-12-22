import test from "node:test"
import assert from "node:assert/strict"
import { newSession, openSession } from "../src/ai/match.mjs"
import { score } from "../game.mjs"

const json = value => JSON.parse(JSON.stringify(value))
const tiles = hand => String.fromCharCode(...hand.map(t => 65 + t))
const isTile = t => Number.isInteger(t) && t >= 0 && t < 27

function opening(level) {
  const progress = newSession(level, "竹影", 3)
  assert.deepEqual(progress, json(progress))
  assert.match(progress.id, /^[a-f0-9]{24}$/)
  assert.deepEqual(Object.keys(progress).sort(),
    ["avatar", "format", "id", "level", "moves", "name", "rivals", "seed", "steps"])
  assert.equal(progress.format, 3)
  assert.equal(progress.level, level)
  assert.equal(progress.name, "竹影")
  assert.equal(progress.avatar, 3)
  assert.equal(progress.steps, 0)
  assert.deepEqual(progress.moves, [])
  // Fix the deal, including the claims at which we interrupt the session.
  return {...progress, seed: [20261222, 12345678, 87654321, 31415926]}
}

function checkSeat(s, initial) {
  assert.deepEqual(s, json(s))
  assert.equal(s.solo, true)
  assert.equal(s.level, initial.level)
  assert.equal(s.me, 0)
  assert.equal(s.rules.rounds, 1)
  assert.equal(s.hand.length, s.players[0].n)
  assert.equal(s.players[0].avatar, initial.avatar)
  assert.deepEqual(s.players.map(p => p.name), [initial.name, ...initial.rivals])
  assert.equal(s.players.reduce((sum, p) => sum + p.points, 0), 0)
  for (const key of ["wall", "seed", "moves", "token", "entryKey", "requestId", "legacyDiscardOrder"]) assert.ok(!(key in s))
  if (s.phase !== "end") assert.ok(!("replay" in s))
  const watching = !!s.players[s.me].won && ["play","ask"].includes(s.phase)
  assert.equal("watchHands" in s, watching)
  if (watching) {
    assert.deepEqual(s.actions, [])
    assert.equal(s.watchHands.length, 4)
    assert.deepEqual(s.watchHands[s.me].hand, s.hand)
    for (const [i, seat] of s.watchHands.entries()) {
      assert.deepEqual(Object.keys(seat).sort(), ["concealed", "hand"])
      assert.equal(seat.hand.length, s.players[i].n)
      assert.equal(seat.concealed.length, s.players[i].meld.filter(m => m.kind === "暗杠").length)
      assert.ok([...seat.hand, ...seat.concealed].every(isTile))
    }
  }
  for (const [i, p] of s.players.entries()) {
    for (const key of ["offer", "reply", "token", "entryKey", "requestId"]) assert.ok(!(key in p))
    assert.equal("hand" in p, s.phase === "end")
    if (s.phase === "end") {
      assert.equal(p.hand.length, p.n)
      assert.ok(p.hand.every(isTile))
      assert.ok(p.meld.every(m => isTile(m.t)))
      if (i === s.me) assert.deepEqual(p.hand, s.hand)
      const win = s.ledger.find(row => row.kind === "胡牌" && row.winner === i)
      assert.equal(!!p.won, !!win)
      if (win) {
        assert.ok(isTile(p.winTile))
        assert.ok(p.won.includes(win.name))
        assert.ok(p.won.startsWith(win.self ? "自摸" : s.players[win.payers[0]].name + "点炮"))
        // A discard remains in the payer's river. Never count it again in the winner's hand.
        assert.equal(p.n + 3 * p.meld.length, win.self ? 14 : 13)
        if (win.self) assert.equal(p.hand.at(-1), p.winTile)
      } else assert.ok(!("winTile" in p))
      continue
    }
    if (!i) continue
    if (s.phase === "choose") assert.ok(!("missing" in p))
    for (const m of p.meld) if (m.kind === "暗杠") assert.deepEqual(m, {kind: "暗杠"})
  }
}

// Derive the replay from live seat 0 views. Partial responses and other
// players' private choices must never create extra frames.
function frame(s, previous, slots) {
  const messages = s.log.slice(previous?.log.length ?? 0)
  const event = s.phase === "swap" ? "开局发牌"
    : s.phase === "choose" ? "换给" + ["", "下家", "对家", "上家"][s.direction]
    : previous.phase === "choose" ? "四家定缺"
    : s.rob ? s.players[s.turn].name + " 尝试补杠"
    : messages.join("　") || (s.phase === "end" ? "牌局结束" : "无人接牌")
  const seats = s.players.map(p => [
    p.n, tiles(p.river), p.meld.map(m => [m.kind, m.kind === "暗杠" ? null : m.t]),
    p.missing ?? -1, p.points, +!!p.won, ...(p.won && p.winTile != null ? [p.winTile] : []),
  ])
  const hidden = s.players[0].meld.filter(m => m.kind === "暗杠").map(m => m.t)
  return [
    s.phase, s.turn, s.left, s.last ? 27 * s.last.i + s.last.t : -1,
    +!!s.rob + 2 * !!s.afterPung, s.direction ?? 0, event, seats, s.ledger.length,
    tiles(s.hand), tiles(hidden), slots, ...(s.dice ? [s.dice] : []),
  ]
}

for (const level of ["easy", "normal", "hard"]) {
  test(level + " 单人局逐步恢复换牌、定缺、应答和出牌，核对结算与本人复盘", () => {
    const initial = opening(level)
    let session = openSession(json(initial))
    const first = session.view()
    assert.equal(first.phase, "swap")
    assert.equal(first.turn, 0)
    assert.equal(first.left, 55)
    assert.deepEqual(first.players.map(p => p.n), [14, 13, 13, 13])

    const moves = [], views = [], decisions = [], resumed = new Set()
    for (let steps = 0; ; steps++) {
      assert.ok(steps < 500, "单局未能结束")
      const s = session.view(), saved = session.save()
      checkSeat(s, initial)
      if (s.phase === "choose") assert.deepEqual(s.dice, [4, 3])
      else assert.ok(!("dice" in s))
      assert.deepEqual(saved, {...initial, steps, moves})
      const human = !!s.actions.length
      const advice = session.advice()
      if (human) {
        assert.ok(s.actions.includes(advice.action))
        assert.match(advice.reason, /[一-龥]/)
      } else assert.equal(advice, null)
      assert.deepEqual(session.view(), s)
      assert.deepEqual(session.save(), saved)

      const checkpoint = s.phase + (human ? "-我" : "-等待")
      if (!resumed.has(checkpoint)) {
        resumed.add(checkpoint)
        session = openSession(json(saved))
        assert.deepEqual(session.view(), s)
        assert.deepEqual(session.save(), saved)
        assert.deepEqual(session.advice(), advice)
      }
      if (s.phase === "play" || s.phase !== views.at(-1)?.phase) views.push(s)
      if (s.phase === "end") {
        assert.equal(s.final, true)
        assert.ok(s.left === 0 || s.players.filter(p => p.won).length === 3)
        assert.throws(() => session.step())
        assert.throws(() => session.step("过"))
        assert.deepEqual(session.view(), s)
        assert.deepEqual(session.save(), saved)
        assert.throws(() => openSession({...saved, steps: steps + 1}))
        const slots = moves[0].slice(1).split(",").map(Number)
        const frames = views.map((v, i) => frame(v, views[i - 1], i === 0 ? slots : []))
        assert.deepEqual(s.replay, {id: initial.id, frames})
        assert.deepEqual(s.notes.map(row => [row[0],row[3]]), decisions)
        assert.ok(s.notes.every(row => row[1] === row[2]))
        const copy = session.view()
        copy.notes.pop()
        copy.replay.frames[0][7][1][0] = 99
        copy.replay.frames[0][11].pop()
        copy.replay.frames[1][12].pop()
        copy.ledger.push({})
        assert.deepEqual(session.view(), s)
        break
      }
      if (human) {
        if (s.actions.length > 1) decisions.push([views.length-1, advice.reason])
        session.step(advice.action)
        moves.push(advice.action)
      } else session.step()
    }
    for (const point of ["swap-我", "swap-等待", "choose-我", "choose-等待", "play-我", "play-等待", "ask-我", "end-等待"])
      assert.ok(resumed.has(point), "缺少恢复场景 " + point)
  })
}

test("本人胡后可看三家手牌和暗杠，修改观战视图不影响陪练、恢复或战绩", () => {
  const input = {...opening("normal"), seed: [29, 12345678, 87654321, 31415926]}
  const game = openSession(input), watched = new Set()
  let restored
  for (let i = 0; i < 384; i++) {
    const s = game.view()
    checkSeat(s, input)
    if (s.phase === "end") break
    if (s.watchHands) {
      assert.equal(game.advice(), null)
      assert.ok(!("watchHands" in game.save()))
      const kong = s.watchHands.find((q, j) => j !== s.me && q.concealed.length)
      if (kong) {
        watched.add(s.phase)
        restored ??= openSession(json(game.save()))
        kong.hand.length = 0
        kong.concealed[0] = -1
        assert.deepEqual(game.view(), restored.view())
      }
    }
    game.step(game.advice()?.action)
    restored?.step()
  }
  assert.deepEqual(watched, new Set(["play", "ask"]))
  const end = game.view()
  assert.equal(end.phase, "end")
  assert.deepEqual(end, restored.view())
  assert.deepEqual(end.players.map(p => p.points), [-1, 5, -3, -1])
  assert.doesNotMatch(JSON.stringify(end), /watchHands|concealed/)
})

test("牌墙摸完才公开其他三家的手牌和暗杠，个人复盘仍保留本人的视角", () => {
  const input = {...opening("normal"), seed: [39, 12345678, 87654321, 31415926]}
  const game = openSession(input)
  let previous
  for (let i = 0; i < 384; i++) {
    const s = game.view()
    checkSeat(s, input)
    if (s.phase === "end") break
    previous = s
    game.step(game.advice()?.action)
  }
  const end = game.view()
  assert.equal(end.phase, "end")
  assert.equal(end.left, 0)
  assert.ok(!end.players[0].won && end.players.filter(p => p.won).length < 3)
  const seat = end.players.findIndex((p,i) => i && p.meld.some(m => m.kind === "暗杠"))
  assert.ok(seat > 0)
  const row = end.replay.frames.at(-1)
  assert.deepEqual(row, frame(end, previous, []))
  assert.ok(row[7][seat][2].some(([kind, t]) => kind === "暗杠" && t === null))
  end.players[seat].hand.pop()
  assert.deepEqual(game.view(), openSession(game.save()).view())
})

test("旧进度沿用原换牌方向和手牌，新进度分叉保留两骰和局面", () => {
  const input = {...opening("normal"), steps: 4, moves: ["换4,5,12"]}
  const old = openSession({...input, format: 1})
  assert.equal(old.view().direction, 1)
  assert.ok(!("dice" in old.view()))
  assert.deepEqual(old.view().hand, [1,23,25,11,8,26,18,20,11,22,23,26,19,22])
  const snapshot = {...old.save(), steps: 13, moves: [...input.moves, "缺0", "打1", "碰", "打8"]}
  const restored = openSession(snapshot)
  assert.equal(restored.save().format, 1)
  assert.deepEqual(restored.view().hand, [23,25,11,26,18,20,11,23,26,19])
  while (restored.view().phase !== "end") restored.step(restored.advice()?.action)
  const legacyFrame = restored.view().replay.frames[1]
  assert.equal(legacyFrame[6], "换给下家")
  assert.equal(legacyFrame.length, 12)

  const current = openSession(input)
  assert.equal(current.view().phase, "swap")
  assert.ok(current.view().players.every(p => p.locked))
  assert.ok(!("dice" in current.view()))
  assert.deepEqual(current.view().actions, ["摇骰子"])
  assert.equal(current.advice().action, "摇骰子")
  assert.throws(() => current.step())
  assert.throws(() => current.step("缺0"))
  assert.deepEqual(current.save(), input)
  current.step("摇骰子")
  assert.throws(() => current.step("摇骰子"))
  assert.deepEqual(current.save(), {...input, steps: 5, moves: [...input.moves, "摇骰子"]})
  assert.deepEqual(current.view().dice, [4, 3])
  assert.equal(current.view().direction, 2)
  const fork = openSession({...current.save(), id: newSession("normal", "竹影", 3).id})
  assert.notEqual(fork.save().id, current.save().id)
  assert.deepEqual(fork.view(), current.view())
})

test("单胡从胡家下家摸牌，多响由点炮者本人摸牌，旧存档保留原顺序", () => {
  // Each fixture has the same deal and exchange direction in both formats.
  // Seat 2 discarded. V1 moves clockwise past any winners from that seat.
  for (const [seed, steps, moves, winners, legacyTurn] of [
    [17, 41, "换2,3,13 缺0 打5 碰 打5 打14 打0 打11 打26 打6 胡", [0], 3],
    [154, 72, "换3,4,5 缺0 打5 打8 打7 打5 打7 打6 打17 打0 打26 打6 打16 打3 打23 胡", [0, 3], 1],
  ]) {
    const input = {...opening("normal"), seed: [seed,12345678,87654321,31415926],
      steps, moves: moves.split(" "), format: 1}
    const old = openSession(input)
    assert.deepEqual(old.save(), input)
    assert.equal(old.view().turn, legacyTurn)
    const [swap, ...rest] = input.moves
    const current = openSession({...input, format: 2, legacyDiscardOrder: true,
      steps: steps + 1, moves: [swap, "摇骰子", ...rest]})
    const s = current.view()
    assert.deepEqual(s.ledger, old.view().ledger)
    const wins = s.ledger.filter(row => row.kind === "胡牌")
    assert.deepEqual(wins.map(row => row.winner), winners)
    assert.ok(wins.every(row => !row.self && row.payers[0] === 2))
    assert.equal(s.turn, winners.length === 1 ? 1 : 2)
    assert.equal(s.players[s.turn].n + s.players[s.turn].meld.length * 3, 14)
    assert.ok(!("legacyDiscardOrder" in current.save()))
    assert.deepEqual(openSession(current.save()).view(), s)
  }
})

test("旧陪练恢复原出牌，新局从未见张数中扣除他家自摸亮出的三条", () => {
  const input = {...opening("hard"), seed:[3,12345678,87654321,31415926], steps:45,
    moves:"换7,9,10 摇骰子 缺2 打19 过 打20 碰 打0 打24 打18 打3 打26 碰 打6 打6".split(" ")}
  for (const [format, discard] of [[2,25], [3,20]]) {
    const session = openSession({...input, format})
    const view = session.view()
    assert.equal(view.turn, 3)
    assert.equal(view.players[2].winTile, 20)
    assert.ok(view.ledger.some(row => row.kind === "胡牌" && row.winner === 2 && row.self))
    session.step()
    assert.equal(session.view().players[3].river.at(-1), discard)
    assert.equal(session.save().format, format)
    assert.deepEqual(openSession(session.save()).view(), session.view())
  }
})

test("进度、视图与内部牌局相互隔离，错误操作不能跳过本人或替陪练作答", () => {
  const input = opening("normal"), original = json(input)
  const session = openSession(input)
  const first = session.view(), action = first.actions[0]
  input.moves.push(action)
  input.seed.fill(0)
  input.rivals[0] = "外部修改"
  const copy = session.view()
  copy.hand.pop()
  copy.players[1].river.push(7)
  copy.actions.length = 0
  assert.throws(() => session.step())
  for (const bad of ["换0,0,0", "缺1", "打0", [action], null]) assert.throws(() => session.step(bad))
  assert.deepEqual(session.view(), first)
  assert.deepEqual(session.save(), original)
  session.step(action)
  const pending = session.view(), snapshot = session.save()
  assert.deepEqual(pending.actions, [])
  snapshot.moves.length = 0
  snapshot.seed.fill(0)
  snapshot.rivals.pop()
  assert.throws(() => session.step(action))
  assert.deepEqual(session.view(), pending)
  assert.deepEqual(session.save(), {...original, steps: 1, moves: [action]})
  session.step()
  assert.equal(session.view().players.filter(p => p.locked).length, 2)
})

test("自选动作可恢复，改名更新日志和复盘，重名与非法资料不改变局面", () => {
  const session = openSession(opening("hard"))
  const suggestion = session.advice().action
  const alternative = session.view().actions.find(a => a !== suggestion)
  session.step(alternative)
  for (let i = 0; i < 3; i++) session.step()
  session.step("摇骰子")
  session.step(session.advice().action)
  for (let i = 0; i < 3; i++) session.step()
  session.step(session.view().actions.find(a => a.startsWith("打")))
  const before = session.save()
  assert.equal(before.moves[0], alternative)
  assert.ok(session.view().log.some(line => line.startsWith("竹影 打出")))
  session.rename("晚风", 11)
  const changed = session.view()
  assert.equal(changed.players[0].name, "晚风")
  assert.equal(changed.players[0].avatar, 11)
  assert.ok(changed.log.some(line => line.startsWith("晚风 打出")))
  assert.ok(!changed.log.some(line => line.includes("竹影")))
  for (const [name, avatar] of [[before.rivals[0], 1], ["", 1], ["<牌>", 1], ["新名", 12], ["新名", -1]])
    assert.throws(() => session.rename(name, avatar))
  assert.deepEqual(session.view(), changed)
  assert.deepEqual(session.save(), {...before, name: "晚风", avatar: 11})
  const restored = openSession(json(session.save()))
  assert.deepEqual(restored.view(), changed)
  while (restored.view().phase !== "end") {
    assert.ok(restored.save().steps < 500)
    restored.step(restored.advice()?.action)
  }
  const {id, frames} = restored.view().replay
  assert.equal(id, before.id)
  assert.deepEqual(frames[0][11], alternative.slice(1).split(",").map(Number))
  assert.ok(frames.some(row => row[6].startsWith("晚风 打出")))
  assert.ok(frames.every(row => !row[6].includes("竹影")))
})

test("新开局可用陪练同名昵称，四席名字唯一，拒绝非法资料和难度", () => {
  const first = newSession("normal", "竹影", 4)
  assert.equal(first.avatar, 4)
  const next = newSession("normal", first.rivals[0], 1)
  assert.notEqual(first.id, next.id)
  const names = openSession(next).view().players.map(p => p.name)
  assert.equal(names[0], first.rivals[0])
  assert.equal(new Set(names).size, 4)
  assert.throws(() => newSession("other", "竹影", 0))
  assert.throws(() => newSession("normal", "<竹影>", 0))
  assert.throws(() => newSession("normal", "竹影", 12))
})

test("拒绝非法进度、伪造指令、漏记和多记的真人操作", () => {
  const p = opening("easy")
  const action = openSession(p).view().actions[0]
  for (const bad of [null, [], {}, ""]) assert.throws(() => openSession(bad))
  for (const patch of [
    {format: 4}, {format: "2"}, {level: "other"}, {id: "z".repeat(24)}, {id: "0".repeat(23)},
    {name: p.rivals[1]}, {name: "过长的昵称超过十个汉字"}, {avatar: "0"}, {avatar: 12}, {avatar: -1},
    {rivals: [p.rivals[0], ...p.rivals.slice(0, 2)]}, {rivals: []},
    {seed: [0, 0, 0, 0]}, {seed: [1, 2, 3]}, {seed: [1, 2, 3, 2 ** 32]},
    {seed: [-1, 2, 3, 4]}, {seed: [1.5, 2, 3, 4]},
    {steps: -1}, {steps: 1.5}, {steps: Number.MAX_SAFE_INTEGER}, {moves: "过"},
    {moves: [action]}, {steps: 1}, {steps: 1, moves: ["换0,0,0"]},
    {steps: 2, moves: [action, action]}, {steps: 5, moves: [action, "胡"]},
  ]) assert.throws(() => openSession({...p, ...patch}), JSON.stringify(patch))
})

test("自己和三位陪练有各自的头像，换头像后仍容易分辨", () => {
  const game = openSession(opening("normal"))
  for (let avatar = 0; avatar < 12; avatar++) {
    game.rename("竹影", avatar)
    const seats = game.view().players
    assert.equal(seats[0].avatar, avatar)
    assert.ok(seats.every(p => Number.isInteger(p.avatar) && p.avatar >= 0 && p.avatar < 12))
    assert.equal(new Set(seats.map(p=>p.avatar)).size, 4)
  }
})

test("碰前预告的下一张弃牌与碰成后给出的提示一致", () => {
  let checked = 0
  for (const seed of [31, 2, 13, 34, 42, 45, 56, 72]) {
    const game = openSession({...opening("normal"), seed:[seed,12345678,87654321,31415926]})
    let planned
    for (let i=0; i<384; i++) {
      const s = game.view()
      if (s.phase === "end") break
      const tip = s.actions.length ? game.advice() : null
      if (s.phase === "play" && planned) {
        if (s.afterPung && s.turn === 0) {
          assert.equal(tip.action, planned, "碰后出牌与预告不同，种子"+seed)
          checked++
        }
        planned = null
      }
      if (tip?.action === "碰") {
        const face = tip.reason.match(/打掉([1-9])([万筒条])/)
        if (face) planned = "打"+("万筒条".indexOf(face[2])*9+Number(face[1])-1)
      }
      game.step(tip?.action)
    }
  }
  assert.ok(checked > 0)
})

test("在真实陪练中逐张验胡，建议所列牌面和未见张数与本人视角一致", () => {
  let checked = 0, distinct = 0
  for (const [level, seed] of [["normal",31], ["hard",173], ["easy",174], ["normal",57], ["hard",14], ["easy",41]]) {
    const game = openSession({...opening(level), seed:[seed,12345678,87654321,31415926]})
    for (let i=0; i<384; i++) {
      const s = game.view()
      if (s.phase === "end") break
      const tip = s.actions.length ? game.advice() : null
      if (s.left && tip?.action.startsWith("打")) {
        const hand = s.hand.slice(), seen = s.hand.slice()
        hand.splice(hand.indexOf(+tip.action.slice(1)), 1)
        for (const p of s.players) {
          seen.push(...p.river)
          for (const m of p.meld) if (m.t != null) seen.push(...Array(m.kind==="碰" ? 3 : 4).fill(m.t))
        }
        const labels = []
        let total = 0
        for (let t=0; t<27; t++) {
          const count = 4 - seen.filter(x=>x===t).length
          if (!count || !score({...s.players[s.me], hand}, t, s.rules)) continue
          total += count
          labels.push(t%9+1+"万筒条"[Math.floor(t/9)]+"×"+count)
        }
        if (total) {
          assert.ok(tip.reason.includes(total+"张未见（"+labels.join("、")+"）"), tip.reason)
          checked++
          if (labels.length > 1) distinct++
        } else assert.doesNotMatch(tip.reason, /[万筒条]×/)
      }
      game.step(tip?.action)
    }
  }
  assert.ok(checked > 0 && distinct > 0)
})
