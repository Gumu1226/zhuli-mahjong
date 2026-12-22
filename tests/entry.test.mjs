import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { request } from "node:http";
import test from "node:test";
import { server } from "../server.mjs";
import { fixture } from "./fixture.mjs";

const id = () => randomBytes(32).toString("hex");
const auth = ({code,token}) => ({code,token});

async function table(t) {
  let now = 0, paused = false;
  const app = server(fixture, () => 1, () => now, true, {paused: () => paused});
  app.listen(0, "127.0.0.1");
  await once(app, "listening");
  t.after(() => { app.closeAllConnections(); app.close(); });
  const headers = {
    host:"mahjong.acgncards.com", origin:"https://mahjong.acgncards.com",
    "x-real-ip":"192.0.2.3", "content-type":"application/json",
  };
  const post = body => new Promise((resolve,reject) => {
    const req = request({host:"127.0.0.1",port:app.address().port,path:"/api",method:"POST",headers}, res => {
      let data = "";
      res.setEncoding("utf8");
      res.on("data", chunk => data += chunk);
      res.on("end", () => resolve({status:res.statusCode,seq:res.headers["x-table-seq"],data}));
    });
    req.on("error", reject);
    req.end(JSON.stringify(body));
  });
  async function call(body) {
    const {status,seq,data} = await post(body);
    const view = JSON.parse(data);
    assert.equal(status, view.error ? 400 : 200);
    assert.doesNotMatch(data, /"requestId"|"entryKey"|"entrySpec"/);
    if (typeof body.requestId === "string" && body.requestId.length === 64)
      assert.ok(!data.includes(body.requestId));
    if (view.error) assert.deepEqual(Object.keys(view), ["error"]);
    return {...view, seq};
  }
  return {call, advance: ms => now += ms, pause: value => paused = value};
}

test("并发建房只算一次，暂停建房和达到建房限额后仍可重试原请求", async t => {
  const {call,pause} = await table(t);
  const create = {op:"create", requestId:id(), name:"竹友01", autoNick:true, avatar:1, rules:{cap:4, rounds:8}};
  const results = await Promise.all(Array.from({length:12}, () => call(create)));
  const [host] = results;
  assert.equal(host.me, 0);
  assert.equal(host.players.length, 1);
  assert.match(host.token, /^[a-f0-9]{64}$/);
  for (const reply of results) assert.deepEqual(reply, host);
  for (const change of [{name:"竹友02"}, {autoNick:undefined}, {avatar:2}, {rules:{cap:3,rounds:8}}])
    assert.match((await call({...create,...change})).error, /不匹配/);
  assert.deepEqual(await call({...create,rules:{rounds:8,cap:4}}), host);
  for (let i=0; i<7; i++) assert.ok((await call({...create,requestId:id()})).token);
  assert.match((await call({...create,requestId:id()})).error, /建房频繁/);
  pause(true);
  assert.deepEqual(await call(create), host);
});

test("重名自动改名只入一席，改资料、满桌和开局后按原请求返回本人的当前视图", async t => {
  const {call} = await table(t);
  const create = {op:"create", requestId:id(), name:"竹友99"};
  const host = await call(create);
  const {code} = host;
  const join = {op:"join", code, requestId:id(), name:create.name, autoNick:true};
  const responses = await Promise.all(Array.from({length:6}, () => call(join)));
  const [guest] = responses;
  for (const reply of responses) assert.deepEqual(reply, guest);
  assert.equal(guest.me, 1);
  assert.equal(guest.players[1].name, "竹友00");
  assert.ok(!JSON.stringify(guest).includes(create.requestId));
  assert.ok(!JSON.stringify(guest).includes(host.token));
  const other = await call({op:"create",name:"另一桌"});
  for (const body of [{...join,code:other.code}, {...join,op:"create"}, {...create,op:"join",code}, {...join,name:"竹友00"}])
    assert.match((await call(body)).error, /不匹配/);
  await call({op:"profile",...auth(guest),name:"南风",avatar:3,profileVersion:0});
  const seats = [host, guest, await call({op:"join",code,name:"西风"}), await call({op:"join",code,name:"北风"})];
  const full = await call(join);
  assert.equal(full.players.length, 4);
  assert.equal(full.players[1].name, "南风");
  assert.equal(full.players[1].avatar, 3);
  assert.equal(full.autoNick, undefined);
  for (const seat of seats)
    assert.ok(!(await call({op:"act",...auth(seat),action:"准备",version:seat.version})).error);
  for (const [seat,body] of [[host,create],[guest,join]]) {
    const view = await call({op:"state",...auth(seat)});
    assert.equal(view.phase, "swap");
    assert.ok(!view.token && view.players.every(p => !p.token && !p.hand));
    assert.deepEqual(await call(body), {...view,token:seat.token});
  }
});

test("离席标识不可补位，余下的座位随顺序移动，过期请求不重建房间", async t => {
  const {call,advance} = await table(t);
  const create = {op:"create",requestId:id(),name:"东"};
  const host = await call(create);
  const join = {op:"join",code:host.code,requestId:id(),name:"南"};
  const guest = await call(join);
  const leave = seat => call({op:"leave",...auth(seat),version:seat.version});
  assert.ok((await leave(host)).leftRoom);
  assert.match((await call(create)).error, /过期/);
  const moved = await call(join);
  assert.equal(moved.me, 0);
  assert.equal(moved.token, guest.token);
  await call({...join,name:"西",requestId:id()});
  assert.ok((await leave(moved)).leftRoom);
  assert.match((await call(join)).error, /过期/);
  const replacement = await call({...join,requestId:id()});
  assert.ok(replacement.token && replacement.token !== guest.token);
  assert.match((await call(join)).error, /过期/);
  const next = {...create,requestId:id()};
  assert.ok((await call(next)).token);
  advance(3600000);
  assert.match((await call(next)).error, /过期/);
  assert.match((await call(next)).error, /过期/);
});

test("请求标识只限建房与加入，旧客户端可省略，失败的请求不占用标识", async t => {
  const {call} = await table(t);
  const create = {op:"create",name:"东"};
  for (const requestId of [null,0,true,{},[id()],"","f".repeat(63),"f".repeat(65),"A".repeat(64),"g".repeat(64)])
    assert.match((await call({...create,requestId})).error, /凭据/);
  const host = await call(create);
  const join = {op:"join",code:host.code,name:"东",requestId:id()};
  assert.match((await call(join)).error, /昵称已占用/);
  assert.equal((await call({...join,name:"南"})).me, 1);
  assert.match((await call({op:"state",...auth(host),requestId:id()})).error, /凭据/);
});

test("同席第四条等待立即退避，前三条仍能收到桌面变化", async t => {
  const {call} = await table(t);
  const host = await call({op:"create",name:"东"});
  const state = {op:"state",...auth(host)};
  const polls = Array.from({length:4}, () => call({...state,waitFor:Number(host.seq)}));
  const extra = await Promise.race(polls);
  assert.equal(extra.seq, undefined);
  assert.equal(extra.me, host.me);
  assert.equal((await call(state)).seq, undefined);
  const guest = await call({op:"join",code:host.code,name:"南"});
  const replies = await Promise.all(polls);
  assert.equal(replies.filter(r => r.seq === guest.seq && r.players.length === 2).length, 3);
  assert.equal((await call(state)).seq, guest.seq);
});
