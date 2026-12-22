import test from "node:test";
import assert from "node:assert/strict";
import { runLeague } from "./bot_league.mjs";

test("三档 AI 同牌轮座，逐步验牌、核分、复查决策，四局续桌到终场", () => {
  const {rounds, stats, events} = runLeague({repeat: true});
  assert.equal(rounds, 16);
  assert.equal(events.换, 4 * rounds);
  assert.equal(events.缺, 4 * rounds);
  for (const target of ["下家", "对家", "上家"]) assert.ok(events["换给" + target] > 0);
  assert.equal((events.三家胡 ?? 0) + (events.流局 ?? 0), rounds);
  assert.deepEqual(stats.easy.seats, [4, 4, 4, 4]);
  assert.deepEqual(stats.normal.seats, [8, 8, 8, 8]);
  assert.deepEqual(stats.hard.seats, [4, 4, 4, 4]);
  assert.equal(stats.easy.points + stats.normal.points + stats.hard.points, 0);
});
