import assert from "node:assert/strict";
import { listenLoopback } from "./loopback.mjs";
import test from "node:test";
import { expireConsents, project } from "../game.mjs";
import { server } from "../server.mjs";
import { fixture } from "./fixture.mjs";

for (const [phase, field] of [["wait", "ready"], ["end", "again"]]) {
  test(phase + " 长轮询跨过 10 秒时，视图撤回确认且不改动原桌", () => {
    const players = [0, 1, undefined, 0].map((seen, i) => ({
      i, seen, hand: [], meld: [], [field]: i !== 3,
    }));
    const g = { phase, players, wall: [], log: [] };
    const copy = structuredClone(g);
    assert.equal(expireConsents(g, 9999), false);
    assert.equal(project(g, players[0], 9999).players[0][field], true);
    const view = project(g, players[0], 10000);
    assert.equal(view.players[0].online, false);
    assert.equal(view.players[1].online, true);
    assert.deepEqual(view.players.map(q => q[field]), [false, true, true, false]);
    if (phase === "wait") assert.deepEqual(view.actions, ["准备"]);
    assert.deepEqual(g, copy);
    assert.equal(expireConsents(g, 10000), true);
    assert.equal(expireConsents(g, 10000), false);
    assert.deepEqual(project(g, players[0], 10000), view);
  });
}

test("对局中和末局结算不撤回确认", () => {
  const p = { seen: 0, ready: true, again: true };
  for (const phase of ["swap", "choose", "play", "ask", "end"]) {
    assert.equal(expireConsents({ phase, round: 4, players: [p] }, 10000), false);
  }
  assert.deepEqual(p, { seen: 0, ready: true, again: true });
});

test("HTTP 首席离线后，第四人无法单凭旧确认开局或续局，原座回桌可重新确认", async t => {
  let now = 0;
  const app = await listenLoopback(() => server(fixture, () => 1, () => now));
  t.after(() => { app.closeAllConnections(); app.close(); });
  const seats = [];
  let version;
  async function call(i, op, data = {}) {
    const res = await fetch(`http://127.0.0.1:${app.address().port}/api`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...seats[i], op, version, ...data }),
    });
    const view = await res.json();
    assert.equal(res.status, 200, view.error);
    assert.equal(view.me, i);
    version = view.version;
    return view;
  }
  for (let i = 0; i < 4; i++) {
    const { code, token } = await call(i, i ? "join" : "create", {
      name: "竹" + i, code: seats[0]?.code,
    });
    seats.push({ code, token });
  }
  const act = (i, action) => call(i, "act", { action });
  async function check(phase, field, confirm) {
    await confirm(0);
    now += 9999;
    await confirm(1);
    assert.equal((await confirm(2)).players[0][field], true);
    now++;
    const held = await confirm(3);
    assert.equal(held.phase, phase);
    assert.equal(held.players[0].online, false);
    assert.deepEqual(held.players.map(q => q[field]), [false, true, true, true]);
    const back = await call(0, "state");
    assert.equal(back.players[0].online, true);
    assert.equal(back.players[0][field], false);
    assert.equal(back.players[0].name, "竹0");
    if (phase === "wait") assert.deepEqual(back.actions, ["准备"]);
    const started = await confirm(0);
    assert.equal(started.phase, "swap");
    assert.equal(started.round, phase === "wait" ? 1 : 2);
  }
  await act(0, "准备");
  now += 10000;
  // The returning seat itself may make the first request after the timeout.
  assert.deepEqual((await call(0, "state")).actions, ["准备"]);
  await check("wait", "ready", i => act(i, "准备"));
  for (let i = 0; i < 4; i++) await act(i, "换0,1,2");
  await act(0, "摇骰子");
  for (let i = 0; i < 4; i++) await act(i, i ? "缺2" : "缺1");
  await act(0, "打0");
  await act(1, "胡");
  await act(2, "自摸");
  await act(3, "自摸");
  await check("end", "again", i => call(i, "vote", { yes: true }));
});
