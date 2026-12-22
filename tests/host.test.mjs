import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { server } from "../server.mjs";
import { fixture } from "./fixture.mjs";
import { listenLoopback } from "./loopback.mjs";

const names = ["东", "南", "西", "北"];
const order = (kind, target) => ({kind, target, name:names[target]});
const requestId = () => randomBytes(32).toString("hex");

async function table(t) {
  let now = 0;
  const app = await listenLoopback(() => server(fixture, () => 1, () => now));
  t.after(() => { app.closeAllConnections(); app.close(); });
  async function post(body) {
    const res = await fetch(`http://127.0.0.1:${app.address().port}/api`, {
      method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body),
    });
    const view = await res.json();
    assert.equal(res.status, view.error ? 400 : 200);
    if (view.error) {
      assert.deepEqual(Object.keys(view), ["error"]);
      return {...view, exit:res.headers.get("X-Table-Exit")};
    }
    return {...view, seq:res.headers.get("X-Table-Seq")};
  }
  const entries = [], seats = [];
  for (const name of names) {
    const body = {op:seats.length ? "join" : "create", name, requestId:requestId(), code:seats[0]?.code};
    const view = await post(body);
    assert.equal(view.me, seats.length, view.error);
    assert.equal(view.host, 0);
    entries.push(body);
    seats.push({code:view.code, token:view.token});
  }
  // i 标识原来的浏览器，离桌重排后仍使用各自最初的凭据。
  const as = (i, op, data) => post({...seats[i], op, ...data});
  const state = i => as(i, "state");
  const manage = (i, version, order) => as(i, "manage", {version, order});
  return {as, state, manage, post, entries, seats, advance:ms => now += ms};
}

test("只有当前房主能管理，拒绝错误目标、畸形指令、过期版本和改名前的确认", async t => {
  const {as, state, manage} = await table(t);
  const before = await state(0);
  const {version} = before;
  for (const kind of ["transfer", "remove"]) {
    const valid = order(kind, 1);
    assert.ok((await manage(2, version, valid)).error);
    assert.ok((await manage(0, version, order(kind, 0))).error);
    for (const bad of [undefined, null, String(version), version - 1])
      assert.ok((await manage(0, bad, valid)).error);
    for (const target of [undefined, null, true, -1, 4, 1.5, "1", [1], {}])
      assert.ok((await manage(0, version, {...valid, target})).error);
    for (const name of [undefined, null, ["南"], "西"])
      assert.ok((await manage(0, version, {...valid, name})).error);
  }
  for (const invalid of [undefined, null, [], "remove", {}, order("kick", 1)])
    assert.ok((await manage(0, version, invalid)).error);
  assert.deepEqual(await state(0), before);
  const renamed = await as(1, "profile", {name:"南风", avatar:2, profileVersion:0});
  assert.equal(renamed.version, version);
  for (const kind of ["transfer", "remove"])
    assert.ok((await manage(0, version, order(kind, 1))).error);
  const next = await manage(0, version, {...order("transfer", 1), name:"南风"});
  assert.equal(next.host, 1, next.error);
  assert.ok(next.version > version);
  assert.ok((await manage(0, next.version, order("remove", 2))).error);
  assert.ok((await manage(1, version, order("remove", 2))).error);
  assert.equal((await state(3)).host, 1);
});

test("移除前席会重排房主和其余玩家，撤销原凭据、入座请求及所有长轮询", async t => {
  const {as, state, manage, post, entries, seats} = await table(t);
  const host = await manage(0, (await state(0)).version, order("transfer", 2));
  assert.equal(host.host, 2, host.error);
  // 第四条请求退避，证明前三条已经挂起，无需用固定延时猜测请求顺序。
  const polls = Array.from({length:4}, () => as(1, "state", {waitFor:Number(host.seq)}));
  const extra = await Promise.race(polls);
  assert.equal(extra.seq, null);
  assert.equal(extra.me, 1);
  const removed = await manage(2, host.version, order("remove", 1));
  const replies = await Promise.all(polls);
  assert.equal(removed.host, 1, removed.error);
  assert.equal(removed.me, 1);
  assert.ok(removed.version > host.version);
  assert.deepEqual(removed.players.map(p => p.name), ["东", "西", "北"]);
  assert.equal((await state(3)).me, 2);
  for (const reply of replies.filter(r => r !== extra)) assert.match(reply.error, /凭据/);
  assert.match((await state(1)).error, /凭据/);
  assert.match((await post(entries[1])).error, /过期/);
  const moved = await post(entries[2]);
  assert.equal(moved.me, moved.host);
  assert.equal(moved.token, seats[2].token);
  const replacement = await post({...entries[1], requestId:requestId()});
  assert.equal(replacement.me, 3);
  assert.notEqual(replacement.token, seats[1].token);
  assert.match((await state(1)).error, /凭据/);
});

test("同名新人补回同席后，旧版移除和转交均不可生效", async t => {
  const {as, state, manage, post, entries} = await table(t);
  const {version} = await state(0);
  assert.ok((await as(3, "leave", {version})).leftRoom);
  const back = await post({...entries[3], requestId:requestId()});
  assert.equal(back.me, 3);
  assert.equal(back.players[3].name, "北");
  for (const kind of ["transfer", "remove"])
    assert.ok((await manage(0, version, order(kind, 3))).error);
  assert.equal((await state(0)).host, 0);
  assert.equal((await state(0)).players.length, 4);
});

test("在线已准备者受保护，离线后不可接任但可以移除", async t => {
  const {as, state, manage, advance} = await table(t);
  const ready = await as(1, "act", {version:(await state(1)).version, action:"准备"});
  assert.equal(ready.players[1].ready, true);
  advance(9999);
  assert.ok((await manage(0, ready.version, order("remove", 1))).error);
  advance(1);
  const offline = await state(0);
  assert.equal(offline.players[1].online, false);
  assert.ok((await manage(0, offline.version, order("transfer", 1))).error);
  const removed = await manage(0, offline.version, order("remove", 1));
  assert.deepEqual(removed.players.map(p => p.name), ["东", "西", "北"]);
});

test("房主离桌优先交给在线者，前席再离桌时房主随座位移动", async t => {
  const {as, state, advance} = await table(t);
  advance(10000);
  const online = await state(2);
  assert.ok((await as(0, "leave", {version:online.version})).leftRoom);
  const moved = await state(2);
  assert.equal(moved.host, 1);
  assert.equal(moved.me, 1);
  assert.ok((await as(1, "leave", {version:moved.version})).leftRoom);
  const first = await state(2);
  assert.equal(first.host, 0);
  assert.equal(first.me, 0);
  assert.deepEqual(first.players.map(p => p.name), ["西", "北"]);
});

test("等待房主 60 秒未联络才交给最先入座的在线者，回桌不夺回房主", async t => {
  const {state, manage, advance} = await table(t);
  advance(59999);
  await state(3);
  const before = await state(2);
  assert.equal(before.host, 0);
  advance(1);
  const after = await state(3);
  assert.equal(after.host, 2);
  assert.ok(after.version > before.version);
  assert.equal((await state(0)).host, 2);
  assert.ok((await manage(0, after.version, order("remove", 1))).error);
  assert.equal((await manage(2, after.version, order("transfer", 3))).host, 3);
});

test("开局后不能转交或移除，即使目标离线", async t => {
  const {as, state, manage, advance} = await table(t);
  let view = await state(0);
  for (let i = 0; i < 4; i++)
    view = await as(i, "act", {version:view.version, action:"准备"});
  assert.equal(view.phase, "swap");
  advance(10000);
  await state(2);
  const before = await state(0);
  assert.equal(before.players[1].online, false);
  assert.equal(before.players[2].online, true);
  assert.ok((await manage(0, before.version, order("remove", 1))).error);
  assert.ok((await manage(0, before.version, order("transfer", 2))).error);
  assert.deepEqual(await state(0), before);
});

test("所有人离线满 60 秒，首位非房主回桌时立即接管", async t => {
  const {state, advance} = await table(t);
  advance(60000);
  const first = await state(3);
  assert.equal(first.host, 3);
  assert.equal(first.players[0].online, false);
  assert.equal((await state(0)).host, 3);
});

test("轮询间隙被移除，短期离桌原因只交付给原席", async t => {
  const {state, as, manage, advance} = await table(t);
  await manage(0, (await state(0)).version, order("remove", 1));
  assert.equal((await state(1)).exit, "removed");
  assert.equal((await as(1, "state", {token:"0".repeat(64)})).exit, null);
  assert.equal((await state(2)).exit, undefined);
  advance(90000);
  assert.equal((await state(1)).exit, null);
});
