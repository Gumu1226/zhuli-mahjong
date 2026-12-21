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
export function score(p, extra) {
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
  const pure = [...types, ...p.meld.map((m) => m.t)].every(
    (t) => suit(t) === suit(h[0]),
  );
  return {
    name: (pure ? "清一色·" : "") + (seven ? "七对" : pung ? "碰碰胡" : "平胡"),
    points: 2 ** Math.min(3, (pure ? 2 : 0) + (seven ? 2 : pung ? 1 : 0)),
  };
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
function exchange(g, p, a, direction) {
  const ids = a.slice(1).split(",").map(Number);
  if (g.players.some(q=>q!==p && !q.offer)) {
    p.offer=ids;
    return;
  }
  const step=direction();
  if (![1,2,3].includes(step)) throw Error("换牌方向错误");
  const slots=g.players.map(q=>q===p?ids:q.offer);
  const packets=g.players.map((q,i)=>slots[i].map(k=>q.hand[k]));
  // All hands are read before mutating any hand.
  const hands=g.players.map((q,i)=>q.hand.filter((_,k)=>!slots[i].includes(k))
    .concat(packets[(i+4-step)%4]));
  g.players.forEach((q,i)=>{q.hand=hands[i];delete q.offer});
  g.direction=step;
  g.log.push("换三张 · 换给"+["","下家","对家","上家"][step]);
  g.phase="choose";
}
export function actions(g, p) {
  if (p.won) return [];
  if (g.phase === "wait") return p.ready ? ["取消准备"] : ["准备"];
  if (g.phase === "swap") return p.offer ? [] : triples(p.hand);
  if (g.phase === "choose")
    return p.missing == null ? ["缺0", "缺1", "缺2"] : [];
  const h = p.hand,
    live = g.wall.length > 0;
  if (g.phase === "ask") {
    const t = g.last.t;
    if (p.i === g.turn || p.reply || suit(t) === p.missing) return [];
    const a = [];
    if (score(p, t)) a.push("胡");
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
function advance(g) {
  if (g.players.filter((p) => p.won).length >= 3 || !g.wall.length) {
    g.phase = "end";
    return;
  }
  do {
    g.turn = (g.turn + 1) % 4;
  } while (g.players[g.turn].won);
  draw(g, g.players[g.turn]);
}
function win(g, p, self) {
  const s = score(p, self ? undefined : g.last.t);
  const cost = s.points + Number(self);
  const payers = self
    ? g.players.filter((q) => q !== p && !q.won)
    : [g.players[g.turn]];
  for (const q of payers) {
    q.points -= cost;
    p.points += cost;
  }
  (g.ledger ??= []).push({ winner:p.i, payers:payers.map(q=>q.i), self, name:s.name, base:s.points, amount:cost });
  p.won =
    (self ? "自摸" : g.players[g.turn].name + "点炮") +
    " · " +
    s.name +
    " +" +
    cost * payers.length;
  g.log.push(p.name + " 胡了 · " + p.won);
}
function resolve(g) {
  if (g.players.some((p) => actions(g, p).length)) return;
  const winners = g.players.filter((p) => p.reply === "胡");
  const caller = g.players.find((p) => ["碰", "杠"].includes(p.reply));
  if (winners.length) {
    for (const p of winners) win(g, p, false);
  } else if (caller) {
    const t = g.last.t,
      kind = caller.reply;
    g.players[g.turn].river.pop();
    take(caller.hand, t, kind === "碰" ? 2 : 3);
    caller.meld.push({ kind, t });
    g.log.push(caller.name + " " + kind + label(t));
    g.phase = "play";
    g.turn = caller.i;
    g.afterPung = true;
    if (kind === "杠") draw(g, caller, true);
    return;
  }
  advance(g);
}
function label(t) {
  return (t % 9) + 1 + "万筒条"[suit(t)];
}
export function act(g, p, a, deal = deck, direction = () => randomInt(1,4)) {
  if (!actions(g, p).includes(a)) throw Error("不能这样操作，请刷新牌局");
  if (g.phase === "wait") {
    p.ready = a === "准备";
    if (g.players.length === 4 && g.players.every((q) => q.ready)) {
      g.round = g.round || 1;
      g.wall = deal();
      for (const q of g.players) q.hand = g.wall.splice(0, q.i === 0 ? 14 : 13);
      g.phase = "swap";
      g.turn = 0;
    }
  } else if (g.phase === "swap") {
    exchange(g,p,a,direction);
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
      take(p.hand, t);
      p.meld.find((m) => m.t === t).kind = kind;
    } else {
      take(p.hand, t, 4);
      p.meld.push({ kind, t });
    }
    g.log.push(p.name + " " + (kind === "暗杠" ? kind : kind + label(t)));
    draw(g, p, true);
  }
}
export function project(g, p, now=Date.now()) {
  return {
    code: g.code,
    phase: g.phase,
    version: g.version,
    profileVersion: p.profileVersion ?? 0,
    turn: g.turn,
    left: g.wall.length,
    round: g.round || 1,
    ledger: g.ledger || [],
    log: g.log.slice(-160),
    ...(g.phase==="ask" && p.reply ? {responded:true} : {}),
    ...(g.afterPung && g.phase==="play" ? {afterPung:true} : {}),
    last: g.last,
    me: p.i,
    hand: p.hand,
    actions: actions(g, p),
    ...(g.phase==="swap" ? {offer:p.offer||[]} : {}),
    ...(g.phase==="choose" ? {direction:g.direction} : {}),
    players: g.players.map((q) => ({
      name: q.name,
      avatar: q.avatar ?? q.i,
      ready: q.ready,
      online: now - q.seen < 10000,
      points: q.points,
      ...(g.phase==="end" ? {again:!!q.again} : {}),
      won: q.won,
      river: q.river,
      n: q.hand.length,
      ...(g.phase==="swap" ? {locked:!!q.offer} : {}),
      chosen: q.missing != null,
      missing: g.phase === "choose" && p !== q ? undefined : q.missing,
      meld: q.meld.map((m) =>
        m.kind === "暗杠" && q !== p ? { kind: m.kind } : m,
      ),
    })),
  };
}

export function vote(g,p,yes,deal=deck) {
  if(g.phase !== 'end' || typeof yes !== 'boolean') throw Error('还没到结算，无法续局');
  if(!!p.again === yes) return;
  p.again=yes;
  if(!g.players.every(q=>q.again))return;
  // Keep seat identities. All private and public tiles belong to one round only.
  const wall=deal();
  g.round=(g.round||1)+1;
  g.log=[];g.ledger=[];g.turn=0;g.afterPung=false;
  delete g.direction;delete g.last;
  g.players.forEach(q=>{
    delete q.missing;delete q.reply;delete q.again;delete q.won;delete q.offer;
    q.ready=true;q.river=[];q.meld=[];q.points=0;q.hand=wall.splice(0,q.i===0?14:13);
  });
  g.wall=wall;g.phase='swap';
}
