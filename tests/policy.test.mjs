import test from "node:test"
import assert from "node:assert/strict"
import { project, roomRules, score } from "../game.mjs"
import { botAdvice } from "../src/ai/policy.mjs"

const levels = ["easy", "normal", "hard"]

// Let game.mjs create the legal actions. Exercise the same JSON boundary
// as the clients, including omitted fields on hidden kongs and missing suits.
function position(hand, {
  phase = "play", meld = [], last, rob = false, left = 34, river = [],
  rules = {}, afterPung = false, turn = phase === "ask" ? 1 : 0,
} = {}) {
  const players = Array.from({length:4}, (_, i) => ({
    i, name:"玩家"+i, points:0, hand:i ? [] : hand,
    river:i === 2 ? river : [], meld:i ? [] : meld, missing:i ? 0 : 2,
  }))
  if (rob) players[turn].meld.push({kind:"碰", t:last})
  else if (last != null) players[turn].river.push(last)
  if (phase === "choose" || phase === "swap") for (const p of players) delete p.missing
  const g = {phase, turn, players, wall:Array(left), rules:roomRules(rules),
    last:last == null ? undefined : {i:turn,t:last}, log:[], rob, afterPung}
  return JSON.parse(JSON.stringify(project(g, players[0], 0)))
}

function check(view, expected, modes = levels) {
  const initial = structuredClone(view)
  for (const p of view.players) assert.equal("hand" in p, view.phase === "end")
  if (view.actions.length) assert.ok(!("watchHands" in view))
  for (const level of modes) {
    const choice = botAdvice(view, level)
    assert.deepEqual(view, initial)
    assert.deepEqual(choice, botAdvice(structuredClone(view), level))
    assert.equal(choice?.action ?? null, expected, level + " " + choice?.reason)
    if (expected === null) assert.equal(choice, null)
    else {
      assert.ok(view.actions.includes(choice.action))
      assert.match(choice.reason, /[一-龥]/)
    }
  }
}

test("等待他人或结算时不行动，换牌按未排序原手下标，定缺优先空门", () => {
  check(position([], {phase:"wait"}), "准备")
  check(position([], {phase:"end"}), null)
  check(position([2, 5, 6, 9], {turn:1}), null)
  const h = [18,0,1,2,3,21,4,5,6,7,8,9,10,26]
  check(position(h, {phase:"swap"}), "换0,5,13")
  check(position([0,1,2,3,4,5,6,7,8,9,10,11,13], {phase:"choose"}), "缺2")
})

test("四家确认后只有庄家摇骰子，陪练不会再次选牌", () => {
  const players = Array.from({length:4}, (_, i) => ({
    name:"玩家"+i, i, points:0, hand:[0,1,2], river:[], meld:[], offer:[0,1,2],
  }))
  const g = {phase:"swap", dealer:2, turn:2, players, wall:[], rules:roomRules(), log:[]}
  for (const p of players) check(project(g, p, 0), p.i === 2 ? "摇骰子" : null)
})

test("自摸、点炮、抢杠优先，缺门不能接炮", () => {
  const h = [0,1,2,3,4,5,6,7,8,10,11,13,13]
  check(position([...h,12]), "自摸")
  check(position(h, {phase:"ask", last:12, left:0}), "胡")
  const rob = position(h, {phase:"ask", last:12, rob:true})
  check(rob, "胡")
  assert.match(botAdvice(rob, "hard").reason, /抢杠/)
  check(position([...h.slice(0,11),18,18], {phase:"ask", last:18}), null)
})

test("直杠、暗杠、补杠和碰后限打遵循当前可用动作", () => {
  const h = [2,3,4,9,10,11,13,13,14,15]
  check(position([0,0,0,...h], {phase:"ask", last:0}), "杠")
  check(position([0,0,0,0,...h]), "暗杠0")
  const meld = [{kind:"碰", t:0}]
  check(position([0,...h], {meld}), "补杠0")
  check(position([0,0,...h,18], {phase:"ask", last:0}), "碰")
  check(position([...h,18], {meld, afterPung:true}), "打18")
})

test("七对保留对子，清一色龙七对不为暗杠拆听", () => {
  const pairs = [0,0,3,3,6,6,9,9,11,11,14,14,17]
  const ask = position(pairs, {phase:"ask", last:3})
  check(ask, "碰", ["easy"])
  check(ask, "过", ["normal","hard"])
  assert.match(botAdvice(ask, "hard").reason, /七对/)
  const h = [0,0,0,0,2,2,5,5,6,6,7,7,8]
  const v = position([...h,9], {rules:{cap:5}})
  check(v, "打9", ["normal","hard"])
  assert.match(score({...v.players[0], hand:h}, 8, v.rules).name, /清一色·龙七对/)
  assert.match(botAdvice(v, "hard").reason, /清一色/)
})

test("海底清缺，自己占满四张时不能提示第五张听口", () => {
  const v = position([0,0,0,0,2,3,4,9,10,11,13,14,15,18], {left:0})
  check(v, "打18")
  assert.doesNotMatch(botAdvice(v, "hard").reason, /听牌|听口/)
})

test("高级按可见张数改听，提示张数与规则逐张验胡一致", () => {
  const h = [0,1,2,3,4,5,9,10,11,13,13,14,15,17]
  for (const [river,expected] of [[[], "打17"], [[16,16,16,16], "打13"]]) {
    const v = position(h, {river})
    check(v, expected, ["hard"])
    const hand = h.slice()
    hand.splice(hand.indexOf(+expected.slice(1)), 1)
    let live = 0
    for (let t = 0; t < 27; t++) {
      if (score({...v.players[0], hand}, t, v.rules))
        live += 4 - [...h,...river].filter(x => x === t).length
    }
    assert.ok(botAdvice(v, "hard").reason.includes(live+"张未见"))
  }
})

test("自摸亮牌计入未见张数，点炮多响只计牌河中的一张", () => {
  const v = position([0,1,2,3,4,5,9,10,11,13,13,14,15,17], {river:[16,16,16]})
  Object.assign(v.players[1], {won:"自摸", winTile:16})
  v.ledger = [{kind:"胡牌", winner:1, self:true}]
  check(v, "打13", ["hard"])
  assert.doesNotMatch(botAdvice(v, "hard").reason, /8筒/)
  for (const i of [1,3]) Object.assign(v.players[i], {won:"玩家2点炮", winTile:16})
  v.ledger = [1,3].map(winner => ({kind:"胡牌", winner, self:false, payers:[2]}))
  check(v, "打17", ["hard"])
  assert.match(botAdvice(v, "hard").reason, /8筒×1/)
})

test("等宽听口下，高级先出对手定缺的安全牌，已胡座位不参与防守", () => {
  const h = [0,1,2,3,4,5,9,10,11,12,13,14,8,17]
  for (const missing of [0,1]) {
    const v = position(h, {left:10})
    const [,opponent,...won] = v.players
    opponent.missing = missing
    opponent.meld.push({kind:"暗杠"})
    for (const p of won) {
      p.missing = 1-missing
      p.won = "自摸 · 平胡"
    }
    check(v, missing ? "打17" : "打8", ["hard"])
  }
})

test("单独的七对听口和七对、平胡混合听口分开讲解，不把平胡算成七对", () => {
  const h = [0,0,1,1,2,2,9,9,10,10,11,11,12,18]
  for (const [river,remaining] of [[[],5], [[12,12,12],2]]) {
    const v = position(h, {river})
    const tip = botAdvice(v, "hard")
    assert.equal(tip.action, "打18")
    assert.ok(tip.reason.includes(remaining+"张未见"))
    assert.doesNotMatch(tip.reason, /七对/)
    assert.ok(tip.reason.includes(river.length ? "（1筒×2）" : "（1筒×2、4筒×3）"))
    assert.match(score({...v.players[0], hand:h.slice(0,-1)}, 9, v.rules).name, /平胡/)
    assert.match(score({...v.players[0], hand:h.slice(0,-1)}, 12, v.rules).name, /七对/)
  }
  const only = position(h, {river:[9,9]})
  assert.match(botAdvice(only, "hard").reason, /七对听牌，还有3张未见/)
})

test("墙空只考虑当前听口和放炮风险，安全弃牌中优先取得查大叫的高分", () => {
  const h = [0,0,1,1,2]
  const meld = [9,10,11].map(t => ({kind:"碰", t}))
  const v = position(h, {meld, left:0})
  v.players[2].won = v.players[3].won = "自摸 · 平胡"
  const tip = botAdvice(v, "hard")
  assert.equal(tip.action, "打2")
  assert.match(tip.reason, /牌墙已空.*查大叫按2分/)
  assert.doesNotMatch(tip.reason, /未见|再摸/)
  const after = {...v.players[0],hand:h.slice(0,-1)}
  assert.equal(score(after, 0, v.rules).points, 2)
  assert.equal(score(after, 1, v.rules).points, 2)
  const plain = position([0,1,4,5,6,7,8,10,11,11,12,15,16,17], {left:0})
  assert.doesNotMatch(botAdvice(plain, "hard").reason, /未见|再摸/)
})

test("只有允许抢杠时才提示补杠可能被抢，不承诺一定能补摸", () => {
  for (const rob of [true,false]) {
    const v = position([0,2,3,4,9,10,11,13,13,14,15], {meld:[{kind:"碰",t:0}], rules:{rob}})
    for (const level of levels) {
      const tip = botAdvice(v, level)
      assert.equal(tip.action, "补杠0")
      assert.equal(tip.reason.includes("被抢"), rob)
    }
  }
})
