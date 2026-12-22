// node tests/bot_league.mjs [组数] [种子]，每组四副牌各轮转四次。
// 组数取 9 的倍数，可同时均衡各档出场次数和三个换牌方向。
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { act, actions, project, roomRules, vote } from "../game.mjs";
import { botAdvice } from "../src/ai/policy.mjs";

const levels = ["easy", "normal", "hard"];
const seats = [0, 1, 2, 3];
const now = 1_000_000;

function deals(seed) {
  // Generate every wall before play so decisions cannot affect the next deal.
  const start = Math.floor(seed / 3) % 3;
  const pick = n => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed * n / 2 ** 32);
  };
  return seats.map(i => {
    const tiles = Array.from({length: 108}, (_, j) => j % 27);
    for (let j = 107; j; j--) {
      const k = pick(j + 1);
      [tiles[j], tiles[k]] = [tiles[k], tiles[j]];
    }
    return {deal: () => tiles.slice(), direction: () => 1 + (start + i) % 3};
  });
}

function checkTable(g) {
  const counts = Array(27).fill(0);
  for (const t of g.wall) counts[t]++;
  let total = 0;
  for (const p of g.players) {
    total += p.points;
    for (const t of p.hand) counts[t]++;
    for (const t of p.river) counts[t]++;
    for (const m of p.meld) counts[m.t] += m.kind === "碰" ? 3 : 4;
  }
  assert.equal(total, 0);
  assert.deepEqual(counts, Array(27).fill(4));
}

function snapshot(g, p) {
  const view = JSON.parse(JSON.stringify(project(g, p, now)));
  assert.deepEqual(view.actions, actions(g, p));
  assert.deepEqual(view.hand, p.hand);
  assert.ok(!("wall" in view));
  for (const [i, q] of view.players.entries()) {
    for (const k of ["token", "offer", "reply"]) assert.ok(!(k in q));
    if (g.phase === "end") {
      assert.deepEqual(q.hand, g.players[i].hand);
      assert.deepEqual(q.meld, g.players[i].meld);
      continue;
    }
    assert.ok(!("hand" in q));
    if (i === p.i) continue;
    if (g.phase === "choose") assert.ok(!("missing" in q));
    for (const m of q.meld) if (m.kind === "暗杠") assert.deepEqual(m, {kind: "暗杠"});
  }
  return view;
}

function checkStart(g, round, bank, dealer) {
  assert.equal(g.phase, "swap");
  assert.equal(g.round, round);
  assert.equal(g.dealer, dealer);
  assert.equal(g.turn, g.dealer);
  assert.equal(g.wall.length, 55);
  assert.equal(g.history?.length ?? 0, round - 1);
  assert.deepEqual(g.log, []);
  assert.deepEqual(g.ledger ?? [], []);
  assert.ok(!g.last && !g.rob && !g.direction && !g.chain && !g.afterPung);
  for (const p of g.players) {
    assert.equal(p.points, 0);
    assert.equal(p.bank ?? 0, bank[p.i]);
    assert.equal(p.hand.length, p.i === g.dealer ? 14 : 13);
    assert.ok(!p.meld.length && !p.river.length && p.missing == null);
    assert.ok(!p.again && !p.won && !p.finish && !p.reply && !p.offer && !("winTile" in p));
  }
  checkTable(g);
}

function play(schedule, lineup, stats, events, repeat) {
  const g = {
    code: "12345678", version: 1, phase: "wait", wall: [], log: [], rules: roomRules({rounds: 4}),
    players: seats.map(i => ({
      i, name: String(i), token: "secret" + i, seen: now, ready: false,
      hand: [], river: [], meld: [], points: 0,
    })),
  };
  const record = name => events[name] = (events[name] ?? 0) + 1;
  const bank = [0, 0, 0, 0];
  for (const p of g.players) {
    const choice = botAdvice(snapshot(g, p), lineup[p.i]);
    assert.equal(choice?.action, "准备");
    act(g, p, choice.action, schedule[0].deal);
    if (g.phase === "wait") assert.equal(botAdvice(snapshot(g, p), lineup[p.i]), null);
  }
  let dealer = 0;
  for (const [r, {deal, direction}] of schedule.entries()) {
    if (r) for (const p of g.players) vote(g, p, true, deal);
    checkStart(g, r + 1, bank, dealer);
    let steps = 0;
    while (g.phase !== "end") {
      assert.ok(++steps < 500, "单局动作超限");
      const p = g.players.find(q => actions(g, q).length);
      assert.ok(p, "局中没有可操作的玩家");
      const view = snapshot(g, p), level = lineup[p.i];
      const start = performance.now();
      const choice = botAdvice(view, level);
      stats[level].times.push(performance.now() - start);
      assert.ok(view.actions.includes(choice?.action), level + " 非法动作 " + choice?.action);
      assert.ok(typeof choice.reason === "string" && choice.reason.trim());
      if (repeat) {
        const original = snapshot(g, p);
        assert.deepEqual(view, original);
        assert.deepEqual(choice, botAdvice(original, level));
      }
      record(choice.action.replace(/[\d,]+$/, ""));
      act(g, p, choice.action, deal, direction);
      g.version++;
      checkTable(g);
      if (g.phase === "swap") {
        const canRoll = p.i === dealer && g.players.every(q => q.offer);
        assert.equal(botAdvice(snapshot(g, p), level)?.action, canRoll ? "摇骰子" : undefined);
      }
      if (choice.action === "摇骰子") {
        assert.equal(p.i, dealer);
        assert.equal(g.phase, "choose");
        assert.equal(g.direction, direction());
        record("换给" + ["", "下家", "对家", "上家"][g.direction]);
      }
    }
    const winners = g.players.filter(q => q.won).length;
    assert.ok(winners === 3 || (winners < 3 && g.wall.length === 0));
    dealer = project(g, g.players[0], now).nextDealer;
    if (r + 1 < g.rules.rounds && winners < 3) assert.equal(dealer, g.dealer);
    record(winners === 3 ? "三家胡" : "流局");
    for (const row of g.ledger ?? []) {
      if (row.kind !== "胡牌") record("结算·" + row.kind);
      else for (const part of row.name.split("·")) record("牌型·" + part);
    }
    for (const p of g.players) {
      const level = lineup[p.i], s = stats[level];
      const end = snapshot(g, p);
      assert.equal(end.final, r + 1 === g.rules.rounds);
      assert.equal(botAdvice(end, level), null);
      bank[p.i] += p.points;
      assert.equal(end.players[p.i].total, bank[p.i]);
      s.seats[p.i]++;
      s.points += p.points;
      s.wins += Number(!!p.won);
    }
  }
  assert.throws(() => vote(g, g.players[0], true), /本场已结束/);
}

export function runLeague({blocks = 1, seed = 20261222, repeat = false} = {}) {
  assert.ok(Number.isSafeInteger(blocks) && blocks > 0, "组数应为正整数");
  assert.ok(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, "种子应为 32 位无符号整数");
  const events = {};
  const stats = Object.fromEntries(levels.map(level => [level, {
    seats: [0, 0, 0, 0], wins: 0, points: 0, times: [],
  }]));
  for (let b = 0; b < blocks; b++) {
    const schedule = deals((seed + b) >>> 0);
    // Duplicate a different level each block. Opposite seats share that level.
    const base = [0, 1, 2, 1].map(i => levels[(i + b) % levels.length]);
    for (const offset of seats) {
      const lineup = seats.map(i => base[(i + offset) % 4]);
      try {
        play(schedule, lineup, stats, events, repeat);
      } catch (error) {
        throw new Error(`seed=${seed} block=${b + 1} seats=${lineup}`, {cause: error});
      }
    }
  }
  return {seed, blocks, rounds: 16 * blocks, stats, events};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [blocks = 3, seed = 20261222] = process.argv.slice(2).map(Number);
  const result = runLeague({blocks, seed});
  console.log(`种子 ${seed}，${blocks} 组，共 ${result.rounds} 局。耗时仅统计 botAdvice。`);
  console.table(levels.map(level => {
    const {seats, wins, points, times} = result.stats[level];
    const n = seats.reduce((a, b) => a + b);
    times.sort((a, b) => a - b);
    return {
      难度: level, 人局: n, 总分: points, 场均分: (points / n).toFixed(3),
      胡率: (100 * wins / n).toFixed(1) + "%", 决策数: times.length,
      p95毫秒: times[Math.ceil(0.95 * times.length) - 1].toFixed(3),
      最大毫秒: times.at(-1).toFixed(3),
    };
  }));
  console.log("动作、结局与结算覆盖", result.events);
}
