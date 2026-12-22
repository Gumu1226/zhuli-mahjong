import { randomInt } from "node:crypto";
export const suit = (t) => Math.floor(t / 9);
const count = (h, t) => h.filter((v) => v === t).length;
function take(h, t, n = 1) {
  while (n--) h.splice(h.indexOf(t), 1);
}
export function deck() {
  const d = Array.from({ length: 108 }, (_, i) => i % 27);
  for (let i = 107; i; i--) {
    const j = randomInt(i + 1);
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}
function groups(h) {
  if (!h.length) return true;
  const t = h[0],
    rest = h.slice();
  if (count(h, t) >= 3) {
    take(rest, t, 3);
    if (groups(rest)) return true;
  }
  if (t % 9 > 6 || !h.includes(t + 1) || !h.includes(t + 2)) return false;
  const seq = h.slice(1);
  take(seq, t + 1);
  take(seq, t + 2);
  return groups(seq);
}
const defaultRoom = Object.freeze({
  rounds: 4, cumulative: true, basePoints: 1, cap: 3, self: "base",
  kong: true, transfer: true, refund: true, rob: true,
  pig: true, ready: true, roots: true, hook: true,
  bloom: true, cannon: true, sea: true
});
export function roomRules(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw Error("房规格式错误");
  const rules = { ...defaultRoom };
  for (const [key, value] of Object.entries(input)) {
    const allowed = { rounds:[1,4,8,16], basePoints:[1,5,10], cap:[3,4,5], self:["base","fan"] };
    if (!Object.hasOwn(defaultRoom, key) ||
        !(Object.hasOwn(allowed,key) ? allowed[key].includes(value) : typeof value === "boolean"))
      throw Error("房规选项无效");
    rules[key] = value;
  }
  if (!rules.kong) rules.transfer = rules.refund = false;
  if (rules.rounds === 1) rules.cumulative = false;
  return Object.freeze(rules);
}
export function score(p, extra, rules = defaultRoom, event = {}) {
  const h = [...p.hand, ...(extra === undefined ? [] : [extra])].sort(
    (a, b) => a - b,
  );
  if (
    h.length + 3 * p.meld.length !== 14 ||
    h.some((t) => suit(t) === p.missing)
  )
    return;
  const types = [...new Set(h)];
  const seven = h.length === 14 && types.every((t) => count(h, t) % 2 === 0);
  const pung =
    types.every((t) => [2, 3].includes(count(h, t))) &&
    types.filter((t) => count(h, t) === 2).length === 1;
  if (
    !seven &&
    !pung &&
    !types.some((t) => {
      if (count(h, t) < 2) return false;
      const r = h.slice();
      take(r, t, 2);
      return groups(r);
    })
  )
    return;
  const all = h.concat(p.meld.flatMap(m => Array(m.kind === "碰" ? 3 : 4).fill(m.t)));
  if (all.some(t => suit(t) === p.missing)) return;
  const pure = all.every(t => suit(t) === suit(h[0]));
  const roots = rules.roots ? [...new Set(all)].filter(t => count(all,t) === 4).length : 0;
  const name = seven ? (roots ? "龙七对" : "七对") : pung ? "碰碰胡" : "平胡";
  const parts = [name];
  let fan = seven ? 2 : pung ? 1 : 0;
  const plus = (s,n=1) => { parts.push(s); fan += n; };
  if (pure) { parts.unshift("清一色"); fan += 2; }
  if (roots) plus(roots+"根", roots);
  if (rules.hook && p.meld.length === 4) plus("金钩钓");
  if (event.rob) plus("抢杠胡");
  if (event.kong && !event.rob) {
    if (event.self && rules.bloom) plus("杠上花");
    if (!event.self && rules.cannon) plus("杠上炮");
  }
  if (event.last && rules.sea) plus(event.self ? "海底捞月" : "海底炮");
  if (event.self && rules.self === "fan") plus("自摸加番");
  const paidFan = Math.min(rules.cap, fan);
  return {name: parts.join("·"), fan, paidFan, points: 2 ** paidFan};
}
// Each action in the exchange is locked before the shared roll.
export function diceDirection(dice) {
  const valid = n => Number.isInteger(n) && n >= 1 && n <= 6;
  if (!Array.isArray(dice) || dice.length !== 2 || !valid(dice[0]) || !valid(dice[1]))
    throw Error("换牌骰子点数错误");
  const sum = dice[0] + dice[1];
  if (sum % 2) return 2; // 单数换对家
  return sum % 4 === 0 ? 3 : 1; // 4 的倍数换上家，其余偶数换下家
}
// Each action names three distinct positions in the player's unsorted hand.
// Validation uses only the server hand. Equal faces still have distinct slots.
function triples(hand) {
  const choices = [];
  for (let a=0; a<hand.length; a++) {
    for (let b=a+1; b<hand.length; b++) {
      if (suit(hand[a])!==suit(hand[b])) continue;
      for (let c=b+1; c<hand.length; c++)
        if (suit(hand[a])===suit(hand[c])) choices.push("换"+[a,b,c].join(","));
    }
  }
  return choices;
}
function exchange(g, roll) {
  // Older saved games supply just the direction. Never invent dice for them.
  const result=roll();
  const step=[1,2,3].includes(result) ? result : diceDirection(result);
  const slots=g.players.map(q=>q.offer);
  const packets=g.players.map((q,i)=>slots[i].map(k=>q.hand[k]));
  // All hands are read before mutating any hand.
  const hands=g.players.map((q,i)=>q.hand.filter((_,k)=>!slots[i].includes(k))
    .concat(packets[(i+4-step)%4]));
  g.players.forEach((q,i)=>{q.hand=hands[i];delete q.offer});
  g.direction=step;
  if (Array.isArray(result)) g.dice=result.slice();
  else delete g.dice;
  const detail=g.dice ? ` · 骰子 ${g.dice[0]} + ${g.dice[1]} = ${g.dice[0]+g.dice[1]}` : "";
  g.log.push("换三张 · 换给"+["","下家","对家","上家"][step]+detail);
  g.phase="choose";
}
export function actions(g, p) {
  if (p.won) return [];
  if (g.phase === "wait") return p.ready ? ["取消准备"] : ["准备"];
  if (g.phase === "swap") {
    if (!p.offer) return triples(p.hand);
    return p.i === (g.dealer ?? 0) && g.players.every(q=>q.offer) ? ["摇骰子"] : [];
  }
  if (g.phase === "choose")
    return p.missing == null ? ["缺0", "缺1", "缺2"] : [];
  const h = p.hand,
    live = g.wall.length > 0;
  if (g.phase === "ask") {
    const t = g.last.t;
    if (p.i === g.turn || p.reply || suit(t) === p.missing) return [];
    const a = [];
    if (score(p, t)) a.push("胡");
    if (g.rob) return a.length ? ["胡","过"] : [];
    if (live && count(h, t) >= 2) a.push("碰");
    if (live && count(h, t) === 3) a.push("杠");
    return a.length ? [...a, "过"] : [];
  }
  if (g.phase !== "play" || p.i !== g.turn) return [];
  const all = [...new Set(h)],
    bad = all.filter((t) => suit(t) === p.missing);
  const a = (bad.length ? bad : all).map((t) => "打" + t);
  if (!g.afterPung) {
    if (score(p)) a.push("自摸");
    if (live)
      for (const t of all)
        if (suit(t) !== p.missing) {
          if (count(h, t) === 4) a.push("暗杠" + t);
          if (p.meld.some((m) => m.t === t && m.kind === "碰"))
            a.push("补杠" + t);
        }
  }
  return a;
}
function draw(g, p, kong = false) {
  p.hand.push(kong ? g.wall.pop() : g.wall.shift());
  g.turn = p.i;
  g.phase = "play";
  g.afterPung = false;
}
// A ledger row always means each payer paid exactly amount to winner.
// No tile values or private hands are kept in this public accounting data.
const settings = g => g.rules || defaultRoom;
// Only new charges convert units to points. Transfers and refunds reuse
// actual ledger amounts, including in older games with a one-point base.
const stake = g => settings(g).basePoints ?? defaultRoom.basePoints;
const activeOthers = (g,p) => g.players.filter(q => q !== p && !q.won);
function post(g, kind, winner, payers, amount, detail = {}) {
  if (!amount || !payers.length) return;
  for (const q of payers) {
    q.points -= amount;
    winner.points += amount;
  }
  const row = {kind, winner:winner.i, payers:payers.map(q=>q.i), amount, ...detail};
  (g.ledger ??= []).push(row);
  return row;
}

function awardKong(g,p,kind,source) {
  const payers = source ? [source] : activeOthers(g,p);
  const amount = (kind === "补杠" ? 1 : 2) * stake(g);
  const row = settings(g).kong && post(g,kind,p,payers,amount);
  // Preserve the chain even at a table without kong payments: bloom and
  // cannon are independent scoring options.
  (g.chain ??= []).push(row);
  if (row) (g.kongRows ??= []).push(row);
  draw(g,p,true);
}

function transfer(g,winners) {
  if (!settings(g).transfer || g.rob || !g.chain?.length) return;
  let total = 0;
  for (const row of g.chain) {
    if (!row) continue;
    total += row.amount * row.payers.length;
    row.transferred = true;
  }
  // Split this uninterrupted chain once. Remainders go in seat order
  // following the discarder, independent of network arrival order.
  const distance = q => (q.i + 4 - g.turn) % 4;
  const ordered = winners.slice().sort((a,b)=>distance(a)-distance(b));
  ordered.forEach((q,j) => post(g,"呼叫转移",q,[g.players[g.turn]],
    Math.floor(total/ordered.length) + Number(j < total%ordered.length)));
}

function bestWait(p,rules) {
  const held = p.hand.concat(p.meld.flatMap(m=>Array(m.kind==="碰"?3:4).fill(m.t)));
  let best = 0;
  for (let t=0; t<27; t++) {
    if (count(held,t) >= 4) continue;
    const result = score(p,t,rules);
    if (result) best = Math.max(best,result.points);
  }
  return best;
}
function settleDraw(g) {
  const rules = settings(g), live = g.players.filter(q=>!q.won);
  const pigs = new Set(live.filter(q=>q.hand.some(t=>suit(t)===q.missing)));
  const waits = new Map(live.map(q=>[q,bestWait(q,rules)]));
  for (const q of live) q.finish = pigs.has(q) ? "花猪" : waits.get(q) ? "听牌" : "未听";
  if (rules.refund) {
    for (const row of g.kongRows || []) {
      const owner = g.players[row.winner];
      if (row.transferred || owner.won || waits.get(owner)) continue;
      for (const i of row.payers) {
        const original = g.players[i];
        if (!original.won) post(g,"退税",original,[owner],row.amount,{source:row.kind});
      }
    }
  }
  if (rules.pig) {
    for (const q of live) if (!pigs.has(q)) post(g,"查花猪",q,[...pigs],2**rules.cap * stake(g));
  }
  if (rules.ready) {
    // A flower pig already penalized does not also pay for not listening.
    const owing = live.filter(q=>!waits.get(q) && !(rules.pig && pigs.has(q)));
    for (const q of live) if (waits.get(q)) post(g,"查大叫",q,owing,waits.get(q) * stake(g));
  }
}

function advance(g, next = (g.turn + 1) % 4) {
  delete g.chain;
  const three = g.players.filter(p=>p.won).length >= 3;
  if (three || !g.wall.length) {
    if (!three) settleDraw(g);
    g.phase = "end";
    return;
  }
  while (g.players[next].won) next = (next + 1) % 4;
  draw(g, g.players[next]);
}
function win(g, p, self, candidate = p.i) {
  // Record the first resolved win, independent of the order of replies.
  g.firstDealer ??= candidate;
  p.winTile = self ? p.hand.at(-1) : g.last.t;
  const rules = settings(g);
  const s = score(p, self ? undefined : g.last.t, rules, {
    self, last: !g.wall.length, kong: !!g.chain?.length, rob: !!g.rob,
  });
  const base = s.points * stake(g);
  const add = self && rules.self === "base" ? stake(g) : 0;
  const cost = base + add;
  const payers = self ? activeOthers(g,p) : [g.players[g.turn]];
  post(g,"胡牌",p,payers,cost,{self, ...(g.rob ? {rob:true} : {}), name:s.name, base, fan:s.fan, paidFan:s.paidFan, add});
  p.won = (self ? "自摸" : g.players[g.turn].name + "点炮") +
    " · " + s.name + " +" + cost * payers.length;
  g.log.push(p.name + " 胡了 · " + p.won);
}

function completeUpgrade(g,p,t) {
  take(p.hand,t);
  p.meld.find(m=>m.t===t && m.kind==="碰").kind = "补杠";
  g.log.push(p.name+" 补杠 "+label(t));
  awardKong(g,p,"补杠");
}

function resolve(g) {
  if (g.players.some(p=>actions(g,p).length)) return;
  const winners = g.players.filter(p=>p.reply==="胡");
  const caller = g.players.find(p=>["碰","杠"].includes(p.reply));
  const owner = g.players[g.turn], t = g.last.t;
  if (g.rob) {
    if (!winners.length) {
      delete g.rob;
      return completeUpgrade(g,owner,t);
    }
    // One tile leaves the hand, no matter how many players win on it.
    // The original pung survives and no kong has been charged.
    take(owner.hand,t);
    owner.river.push(t);
    g.log.push(owner.name+" 补杠被抢 "+label(t));
  }
  if (winners.length) {
    for (const p of winners) win(g,p,false,winners.length > 1 ? owner.i : p.i);
    transfer(g,winners);
    delete g.rob;
    // A single win passes play to the winner's next seat. On multiple wins
    // the discarder (also for a robbed kong) draws from the front again.
    if (g.legacyDiscardOrder !== true)
      return advance(g, winners.length === 1 ? (winners[0].i + 1) % 4 : owner.i);
  } else if (caller) {
    delete g.chain;
    const kind = caller.reply;
    owner.river.pop();
    take(caller.hand,t,kind === "碰" ? 2 : 3);
    caller.meld.push({kind,t});
    g.log.push(caller.name + " " + kind + label(t));
    g.phase = "play";
    g.turn = caller.i;
    g.afterPung = true;
    if (kind === "杠") awardKong(g,caller,"直杠",owner);
    return;
  }
  advance(g);
}
function label(t) {
  return (t % 9) + 1 + "万筒条"[suit(t)];
}
function nextDealer(g) {
  // A draw overrides even one or two earlier wins. Older games used seat 0.
  const current = g.dealer ?? 0;
  return g.players.filter(p=>p.won).length >= 3 ? g.firstDealer ?? current : current;
}
function startRound(g, wall, dealer) {
  // Deal from the dealer in seat order. The seats and their scores stay put.
  delete g.firstDealer;
  g.dealer = dealer;
  g.turn = dealer;
  for (let offset = 0; offset < 4; offset++) {
    const q = g.players[(dealer + offset) % 4];
    q.hand = wall.splice(0, offset === 0 ? 14 : 13);
  }
  g.wall = wall;
  g.phase = "swap";
}
export function act(g, p, a, deal = deck, roll = () => [randomInt(1,7),randomInt(1,7)]) {
  if (!actions(g, p).includes(a)) throw Error("不能这样操作，请刷新牌局");
  if (g.phase === "wait") {
    p.ready = a === "准备";
    if (g.players.length === 4 && g.players.every((q) => q.ready)) {
      g.round = g.round || 1;
      startRound(g, deal(), g.dealer ?? 0);
    }
  } else if (g.phase === "swap") {
    if (a === "摇骰子") exchange(g,roll);
    else p.offer = a.slice(1).split(",").map(Number);
  } else if (g.phase === "choose") {
    p.missing = Number(a[1]);
    if (g.players.every((q) => q.missing != null)) g.phase = "play";
  } else if (g.phase === "ask") {
    p.reply = a;
    resolve(g);
  } else if (a === "自摸") {
    win(g, p, true);
    advance(g);
  } else if (a.startsWith("打")) {
    const t = Number(a.slice(1));
    take(p.hand, t);
    p.river.push(t);
    g.last = { i: p.i, t };
    g.log.push(p.name + " 打出 " + label(t));
    g.phase = "ask";
    for (const q of g.players) q.reply = null;
    resolve(g);
  } else {
    const kind = a.slice(0, 2),
      t = Number(a.slice(2));
    if (kind === "补杠") {
      if (!settings(g).rob) return completeUpgrade(g,p,t);
      g.rob = true;
      g.last = {i:p.i,t};
      g.phase = "ask";
      for (const q of g.players) q.reply = null;
      resolve(g);
    } else {
      take(p.hand, t, 4);
      p.meld.push({ kind, t });
      g.log.push(p.name + " 暗杠");
      awardKong(g,p,kind);
    }
  }
}

const presenceMs = 10000;

function pendingConsent(g) {
  if (g.phase === "wait") return "ready";
  if (g.phase === "end" && (g.round || 1) < settings(g).rounds) return "again";
}

function expiredConsent(q, field, now) {
  return field && q[field] && Number.isFinite(q.seen) && now - q.seen >= presenceMs;
}

export function expireConsents(g, now) {
  const field = pendingConsent(g);
  if (!field) return false;
  let changed = false;
  for (const q of g.players) {
    if (expiredConsent(q, field, now)) {
      q[field] = false;
      changed = true;
    }
  }
  return changed;
}

export function project(g, p, now=Date.now()) {
  // A long poll can cross the deadline after the last request was processed.
  const field = pendingConsent(g);
  const visible = q => expiredConsent(q, field, now) ? { ...q, [field]: false } : q;
  const canWatch = p.won && g.players[p.i] === p && (g.phase === "play" || g.phase === "ask");
  return {
    code: g.code,
    phase: g.phase,
    version: g.version,
    profileVersion: p.profileVersion ?? 0,
    dealer: g.dealer ?? 0,
    turn: g.turn,
    left: g.wall.length,
    round: g.round || 1,
    rules: settings(g),
    ...(g.rob ? {rob:true} : {}),
    ...(g.phase==="end" ? {
      final: (g.round || 1) >= settings(g).rounds,
      ...(field === "again" ? {nextDealer:nextDealer(g)} : {}),
      history: g.history || [],
    } : {}),
    ledger: g.ledger || [],
    log: g.log.slice(-160),
    ...(g.phase==="ask" && p.reply ? {responded:true} : {}),
    ...(g.afterPung && g.phase==="play" ? {afterPung:true} : {}),
    last: g.last,
    me: p.i,
    hand: p.hand,
    actions: actions(g, visible(p)),
    ...(canWatch ? {
      watchHands: g.players.map(q => ({
        hand: [...q.hand],
        concealed: q.meld.filter(m => m.kind === "暗杠").map(m => m.t),
      })),
    } : {}),
    ...(g.phase==="swap" ? {offer:p.offer||[]} : {}),
    ...(g.phase==="choose" ? {direction:g.direction} : {}),
    ...(g.phase==="choose" && g.dice ? {dice:g.dice.slice()} : {}),
    players: g.players.map((q) => ({
      name: q.name,
      avatar: q.avatar ?? q.i,
      ready: visible(q).ready,
      online: now - q.seen < presenceMs,
      points: q.points,
      ...(settings(g).cumulative ? {total:(q.bank || 0)+q.points} : {}),
      ...(q.finish ? {finish:q.finish} : {}),
      ...(g.phase==="end" ? {again:!!visible(q).again, hand:[...q.hand]} : {}),
      won: q.won,
      ...(q.won && q.winTile != null ? {winTile:q.winTile} : {}),
      river: q.river,
      n: q.hand.length,
      ...(g.phase==="swap" ? {locked:!!q.offer} : {}),
      chosen: q.missing != null,
      missing: g.phase === "choose" && p !== q ? undefined : q.missing,
      meld: q.meld.map((m) =>
        m.kind === "暗杠" && q !== p && g.phase !== "end" ? { kind: m.kind } : m,
      ),
    })),
  };
}

export function vote(g,p,yes,deal=deck) {
  if(g.phase !== 'end' || typeof yes !== 'boolean') throw Error('还没到结算，无法续局');
  if ((g.round || 1) >= settings(g).rounds) throw Error("本场已结束，请回大厅新建房间");
  if(!!p.again === yes) return;
  p.again=yes;
  if(!g.players.every(q=>q.again))return;
  // Keep seat identities. All private and public tiles belong to one round only.
  const dealer=nextDealer(g);
  const wall=deal();
  (g.history ??= []).push({round:g.round||1, scores:g.players.map(q=>q.points), ledger:g.ledger||[]});
  g.round=(g.round||1)+1;
  delete g.chain;delete g.kongRows;delete g.rob;
  g.log=[];g.ledger=[];g.afterPung=false;
  delete g.direction;delete g.dice;delete g.last;
  g.players.forEach(q=>{
    if (settings(g).cumulative) q.bank=(q.bank||0)+q.points;
    delete q.finish;
    delete q.missing;delete q.reply;delete q.again;delete q.won;delete q.winTile;delete q.offer;
    q.ready=true;q.river=[];q.meld=[];q.points=0;
  });
  startRound(g, wall, dealer);
}
