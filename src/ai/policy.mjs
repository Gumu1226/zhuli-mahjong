// Pure decisions on a single project() snapshot. The cache contains only
// decompositions of nine ranks, never players, past decisions or live counts.
const powers = Array.from({length:9}, (_, i) => 5 ** i)
const shapes = new Map([[0, new Uint8Array(10)]])
const family = t => Math.floor(t / 9)
const face = t => (t % 9 + 1) + "万筒条"[family(t)]

// For each budget of 0..4 groups, with/without an eye slot, maximize
// 2 * complete groups + partial groups + eye. A pair may fill either slot.
// Branch on the lowest rank so that overlapping runs get considered too.
function profile(key) {
  const found = shapes.get(key)
  if (found) return found
  let i = 0
  while (key % (5 * powers[i]) === 0) i++
  const unit = powers[i], n = Math.floor(key / unit) % 5
  const next = i < 8 && Math.floor(key / (5 * unit)) % 5
  const gap = i < 7 && Math.floor(key / (25 * unit)) % 5
  const out = profile(key - unit).slice()
  function use(cost, points, pair = false) {
    const rest = profile(key - cost * unit)
    for (let k = 2; k < 10; k++) out[k] = Math.max(out[k], rest[k-2] + points)
    if (pair)
      for (let k = 1; k < 10; k += 2) out[k] = Math.max(out[k], rest[k-1] + 1)
  }
  if (n >= 2) use(2, 1, true)
  if (n >= 3) use(3, 2)
  if (next) use(6, 1)
  if (gap) use(26, 1)
  if (next && gap) use(31, 2)
  if (shapes.size >= 24000) {
    shapes.clear()
    shapes.set(0, new Uint8Array(10))
  }
  shapes.set(key, out)
  return out
}

function distance(a, b, open, pairs) {
  const x = profile(a), y = profile(b), budget = 8 - 2 * open
  let best = open ? budget : Math.min(budget, 6 - pairs)
  for (let k = 0; k <= budget; k += 2)
    best = Math.min(best, budget - x[k] - y[budget-k+1], budget - x[k+1] - y[budget-k])
  return best
}

// A local tie-breaker for loose tiles, also used alone at beginner level.
function support(c, t) {
  const r = t % 9
  const close = (r > 0 && c[t-1]) + (r < 8 && c[t+1])
  const gap = (r > 1 && c[t-2]) + (r < 7 && c[t+2])
  return 7 * (c[t] - 1) + 3 * close + gap + Math.min(r, 8-r) * .4
}

function opening(view, level, c) {
  const sizes = [0, 0, 0], strength = [0, 0, 0]
  for (const t of view.hand) {
    sizes[family(t)]++
    strength[family(t)] += support(c, t)
  }
  let best = Infinity, action
  if (view.phase === "choose") {
    for (const a of view.actions) {
      const s = +a[1]
      const cost = sizes[s] + (level === "easy" ? 0 : strength[s] / 42)
      if (cost < best) { best = cost; action = a }
    }
    const s = +action[1], suit = "万筒条"[s]
    const why = !sizes[s] ? "已经没有这门牌" :
      sizes[s] === Math.min(...sizes) ? "这门张数少，容易清完" : "保留另外两门的好搭子"
    return {action, reason:"缺" + suit + "，" + why + "。"}
  }
  for (const a of view.actions) {
    const tiles = a.slice(1).split(",").map(i => view.hand[i])
    const size = sizes[family(tiles[0])]
    let cost = size
    if (level !== "easy") {
      // Favour emptying one suit, but avoid gifting a ready-made group.
      cost = 4 * Math.min(size - 3, 4)
      for (const t of tiles) cost += support(c, t)
      if (level === "hard") {
        const [x,y,z] = tiles.sort((a,b) => a-b)
        if (x === y || y === z) cost += 5
        if (x + 1 === y && y + 1 === z) cost += 6
      }
    }
    if (cost < best) { best = cost; action = a }
  }
  return {action, reason:level === "easy" ? "从张数较少的一门换出三张。" : "集中换出一门，尽量保留对子和连张。"}
}

// Missing suits are certain exclusions. A previous discard is only a weak
// signal here: the table allows winning on a tile one has already passed.
function publicTable(view, c, claimed = -1) {
  const seen = c.slice(), risk = new Float32Array(27)
  // A self-draw exposes one tile still in the winner's hand. Shared wins
  // and robbed upgrades already appear once in the discarder’s river.
  for (const row of view.ledger || []) {
    if (row.kind !== "胡牌" || !row.self || row.winner === view.me) continue
    const t = view.players[row.winner].winTile
    if (t != null) seen[t]++
  }
  for (const [i, p] of view.players.entries()) {
    for (const t of p.river) seen[t]++
    for (const m of p.meld) if (m.t != null) seen[m.t] += m.kind === "碰" ? 3 : 4
    if (i === view.me || p.won) continue
    const threat = Math.min(1, (55 - view.left + 7 * p.meld.length) / 42)
    const exposed = p.meld.filter(m => m.t != null)
    // Taking a discard for a pung moves it from the river into our meld.
    // The public count stays unchanged but that seat's recent four change.
    const latest = i === claimed ? p.river.slice(-5, -1) : p.river.slice(-4)
    for (let t = 0; t < 27; t++) {
      if (family(t) === p.missing) continue
      const flush = exposed.length >= 2 && exposed.every(m => family(m.t) === family(t))
      const recent = latest.includes(t)
      risk[t] += threat * (flush ? 2 : 1) * (recent ? .55 : 1)
    }
  }
  for (let t = 0; t < 27; t++) {
    const r = t % 9
    const run = (a,b) => (4-seen[a]) * (4-seen[b]) / 16
    const runs = (r > 1 && run(t-2,t-1)) + (r > 0 && r < 8 && run(t-1,t+1)) + (r < 7 && run(t+1,t+2))
    risk[t] *= (4-seen[t]) * .2 + runs * .35
  }
  return {seen, risk}
}

// Evaluate one 13-tile position (melds count as three). Fixed tiles matter
// for roots and for excluding a theoretical fifth copy at draw settlement.
function evaluate(ctx, open) {
  const {c, fixed, suits, rules, seen, hard, left} = ctx
  const [a,b] = suits
  let x = 0, y = 0, pairs = 0, triples = 0, doubles = 0, roots = 0, off = 0, main = 0
  for (let i = 0; i < 9; i++) {
    x += powers[i] * c[a+i]
    y += powers[i] * c[b+i]
    main += c[a+i] + fixed[a+i]
    off += c[b+i] + fixed[b+i]
    for (const t of [a+i,b+i]) {
      pairs += c[t] >> 1
      if (c[t] === 3) triples++
      if (c[t] === 2) doubles++
      if (c[t] + fixed[t] === 4) roots++
    }
  }
  const d = distance(x, y, open, pairs)
  const seven = !open && 6 - pairs === d
  const pure = Math.min(main, off) === 0
  let outs = 0, sevenOuts = 0, waitMask = 0, callable = 0, value = 0, max = 0
  if (hard || d === 0) {
    for (const base of suits) for (let i = 0; i < 9; i++) {
      const t = base+i, held = c[t]+fixed[t], live = 4-seen[t]
      if (held === 4 || (d && !live)) continue
      const after = distance(x + (base === a ? powers[i] : 0),
        y + (base === b ? powers[i] : 0), open, pairs + (c[t] & 1))
      if (after >= d) continue
      outs += live
      if (c[t] >= 2) callable += live
      if (d) continue
      if (live) waitMask |= 1 << t
      const sevenWin = seven && (c[t] & 1)
      if (sevenWin) sevenOuts += live
      const pung = (c[t] === 1 && triples + open === 4) ||
        (c[t] === 2 && doubles === 2 && triples + open === 3)
      const flush = base === a ? !off : !main
      const fan = (sevenWin ? 2 : Number(pung)) + 2 * flush +
        (rules.roots ? roots + Number(held === 3) : 0) + Number(rules.hook && open === 4)
      const paid = 2 ** Math.min(fan, rules.cap)
      max = Math.max(max, paid)
      value += live * paid
    }
  }
  // A wait exhausted in public can still count for 查大叫. A fifth-copy
  // pseudo-wait can never count, even if the hand splits into legal groups.
  const ready = !d && !!max
  let score = -100 * d
  if (!d && !ready) score = -130
  if (ready && !outs) score -= left < 10 && rules.ready ? 15 : 95
  if (hard) {
    // Pairs have another route to a group via 碰. Keep the hint count raw.
    score += d ? Math.min(72, (outs + .6 * callable) * (d === 1 ? 2.5 : 1.6)) :
      Math.min(105, 5 * outs + 2.2 * value) + (rules.ready && left < 8 ? max * 3 : 0)
    if (ready && pure) score += 4
    if (d) {
      if (seven) score += 32
      if (pure) score += 24
      else if (Math.min(main, off) <= 2) score += 7
      score += (triples + open) * 2
    }
  }
  // No further draws or calls are possible on the last discard. Even a
  // wait with zero unseen copies counts for settlement, at its best value.
  if (hard && left === 0)
    score = ready ? (rules.ready ? 120 + 14 * max : rules.refund ? 120 : 0) : 0
  return {score, d, outs, ready, seven, sevenOuts, pure, max, waitMask}
}

function discard(ctx, open, tiles) {
  const {c, risk, hard, left, missing} = ctx
  let best
  for (const t of tiles) {
    const bad = family(t) === missing
    const keep = bad ? 0 : support(c,t)
    c[t]--
    const pos = evaluate(ctx, open)
    c[t]++
    const defense = hard ? risk[t] * (left === 0 ? 18 : pos.ready ? 3 : left <= 12 ? 18 : 7) : 0
    const score = pos.score - (hard ? keep * .35 : keep) - defense
    if (!best || score > best.score) best = {...pos, t, score, bad}
  }
  return best
}

function call(ctx, action, open, t) {
  const {c, fixed, missing} = ctx
  const pung = action === "碰", upgrade = action.startsWith("补杠")
  const used = pung ? 2 : upgrade ? 1 : action === "杠" ? 3 : 4
  const added = pung || action === "杠" ? used+1 : used
  c[t] -= used
  fixed[t] += added
  let pos
  if (pung) {
    // Match game.take and actions(): remove the first two copies, then
    // keep the original hand order when breaking ties between discards.
    const hand = ctx.hand.slice()
    for (let i = 0; i < 2; i++) hand.splice(hand.indexOf(t), 1)
    const all = [...new Set(hand)], bad = all.filter(k => family(k) === missing)
    pos = discard(ctx, open+1, bad.length ? bad : all)
  } else {
    pos = evaluate(ctx, open + Number(!upgrade))
  }
  fixed[t] -= added
  c[t] += used
  return pos
}

function kongReason(action, rules, ready) {
  if (rules.rob && action.startsWith("补杠")) return "补杠可能被抢，没人抢胡才能补摸一张。"
  return ready ? "杠后仍能听牌，还能补摸一张。" : "开杠后补摸一张，继续凑牌。"
}

function beginner(view, c, tiles, kongs) {
  if (kongs.length) return {action:kongs[0], reason:kongReason(kongs[0], view.rules, false)}
  if (view.phase === "ask") return {action:"碰", reason:"用手里的对子碰成一组。"}
  const t = tiles.reduce((x,y) => support(c,x) <= support(c,y) ? x : y)
  if (!view.left) return {action:"打"+t, reason:"牌墙已空，打出后只需等其他人回应。"}
  const bad = family(t) === view.players[view.me].missing
  return {action:"打"+t, reason:bad ? "先打缺门，避免留下花猪。" : "先打"+face(t)+"，尽量保留对子和连张。"}
}

export function botAdvice(view, level) {
  const {actions, phase, left, rules} = view
  if (!actions.length) return null
  if (phase === "wait") return actions.includes("准备") ? {action:"准备", reason:"准备好后等待同桌开局。"} : null
  if (actions.includes("摇骰子")) return {action:"摇骰子", reason:"四家已确认，由庄家摇骰子决定换牌方向。"}
  if (actions.includes("自摸")) return {action:"自摸", reason:"已经自摸，其余未胡的玩家都要付分。"}
  if (actions.includes("胡")) return {action:"胡", reason:view.rob ? "抢杠胡加一番，最多计"+rules.cap+"番。" : "这张正好能胡，先收下这手。"}
  const c = new Uint8Array(27)
  for (const t of view.hand) c[t]++
  if (phase === "choose" || phase === "swap") return opening(view, level, c)
  const tiles = actions.filter(a => a.startsWith("打")).map(a => +a.slice(1))
  const kongs = actions.filter(a => a.includes("杠"))
  if (level === "easy") return beginner(view, c, tiles, kongs)

  const {meld, missing} = view.players[view.me]
  const open = meld.length, hard = level === "hard"
  const fixed = new Uint8Array(27)
  for (const m of meld) fixed[m.t] = m.kind === "碰" ? 3 : 4
  const suits = [0,9,18].filter(t => family(t) !== missing)
  const ctx = {c, fixed, missing, suits, rules, hard, left, hand:view.hand, ...publicTable(view,c)}
  const ask = phase === "ask"
  const base = ask ? evaluate(ctx, open) : discard(ctx, open, tiles)
  let best = base.score, advice
  for (const action of kongs) {
    const t = ask ? view.last.t : +action.slice(2)
    const pos = call(ctx, action, open, t)
    const paid = rules.kong && !(rules.refund && left < 6 && !pos.ready)
    const rob = hard && rules.rob && action.startsWith("补杠") ? ctx.risk[t] * 11 : 0
    // A direct kong has just one payer. An upgrade or concealed kong
    // collects from every live opponent, subject to the refund rule.
    const bonus = hard ? (ask ? 80 : 112) : 40
    const score = pos.score + (paid ? bonus : rules.roots ? 14 : 3) - rob
    if (score > best && (!base.ready || pos.ready)) {
      best = score
      advice = {action, reason:kongReason(action, rules, pos.ready)}
    }
  }
  if (ask && actions.includes("碰")) {
    const next = hard ? {...ctx, ...publicTable(view, c, view.turn)} : ctx
    const pos = call(next, "碰", open, view.last.t)
    const margin = hard ? (pos.bad ? -10 : 3) : 8
    if (pos.score > best + margin && (!base.ready || pos.ready)) {
      advice = {action:"碰", reason:pos.ready ? "碰后打掉"+face(pos.t)+"就能听牌。" :
        pos.bad ? "碰成一组，还能顺手打掉缺门。" : "碰成一组后打掉"+face(pos.t)+"，保留其余搭子。"}
    }
  }
  if (advice) return advice
  if (ask) return {action:"过", reason:base.seven && (!base.ready || base.sevenOuts) ? "保留对子，继续做七对。" :
    base.ready ? "已经听牌，保留现在的听口。" : "先保留手里的搭子，等下一次摸牌。"}
  const {t, ready, outs, seven, sevenOuts, pure, bad} = base
  if (left === 0) {
    const last = ready ? (rules.ready ? "保听，若查大叫按"+base.max+"分计算" : "保留听口") :
      bad ? "仍须优先打缺门" : "这手未听，注意点炮风险"
    return {action:"打"+t, reason:"打"+face(t)+"。牌墙已空，"+last+"。"}
  }
  const shape = pure ? "清一色听牌" : sevenOuts && sevenOuts === outs ? "七对听牌" : "听牌"
  const why = ready ? (outs ? shape+"，还有"+outs+"张未见" : "保留理论听口") :
    bad ? "优先清掉缺门" : seven ? "保留对子做七对" : pure ? "保留清一色机会" :
      hard && outs ? "有"+outs+"张未见牌能让牌形更近一步" : "尽量保留对子和搭子"
  // The player can verify the count directly, even in a saved lesson.
  // Only list visible, non-exhausted waits, never speculate on the wall.
  const waits = []
  if (ready && outs) for (let i = 0; i < 27; i++)
    if (base.waitMask & (1 << i)) waits.push(face(i)+"×"+(4-ctx.seen[i]))
  return {action:"打"+t, reason:why+(waits.length ? "（"+waits.join("、")+"）" : "")+"。"}
}
