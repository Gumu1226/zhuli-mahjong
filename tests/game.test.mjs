import test from "node:test";
import assert from "node:assert/strict";
import { score, act, actions, project, vote, deck, roomRules } from "../game.mjs";
function table() {
  return {
    phase: "wait",
    wall: [],
    log: [],
    players: [0, 1, 2, 3].map((i) => ({
      i,
      name: String(i),
      hand: [],
      points: 0,
      river: [],
      meld: [],
    })),
  };
}
test("番型、缺门与封顶", () => {
  const p = {
    missing: 2,
    meld: [],
    hand: [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4],
  };
  assert.equal(score(p).points, 8);
  p.hand = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6];
  assert.equal(score(p).points, 8);
  p.missing = 0;
  assert.equal(score(p), undefined);
});
test("一炮双响优先于碰，跳过两位赢家", () => {
  const g = table(),
    [a, b, c, d] = g.players;
  Object.assign(g, { phase: "play", turn: 0, wall: [26] });
  for (const p of g.players) p.missing = 2;
  a.hand = [0];
  b.hand = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12];
  c.hand = b.hand.slice();
  d.hand = [0, 0];
  act(g, a, "打0");
  act(g, d, "碰");
  act(g, c, "胡");
  assert.equal(g.phase, "ask");
  act(g, b, "胡");
  assert.deepEqual(
    g.players.map((q) => q.points),
    [-2, 1, 1, 0],
  );
  assert.equal(g.turn, 3);
  assert.deepEqual(d.hand, [0, 0, 26]);
});
test("缺门强制、暗杠投影、补摸、补杠", () => {
  const g = table(),
    [a, b] = g.players;
  Object.assign(g, { phase: "play", turn: 0, wall: [22, 23] });
  a.hand = [0, 0, 0, 0, 19, 1];
  a.missing = 2;
  assert.throws(() => act(g, a, "打1"));
  act(g, a, "暗杠0");
  assert.deepEqual(project(g, b).players[0].meld, [{ kind: "暗杠" }]);
  assert.equal(a.hand.at(-1), 23);
  a.meld.push({ kind: "碰", t: 1 });
  act(g, a, "补杠1");
  assert.equal(a.hand.at(-1), 22);
  assert.equal(a.meld[1].kind, "补杠");
});
test("100 个随机整局 · 多种房规、逐笔核账、胡后锁分、终止、零和、牌张不重不漏", () => {
  for (let n = 0; n < 100; n++) {
    const g = table();
    g.rules = roomRules({
      cap:3+n%3, self:n%2 ? "fan" : "base", roots:n%5!==2, hook:n%7!==3,
      kong:n%6!==1, rob:n%4!==2, transfer:n%3!==1, refund:n%5!==3,
      ready:n%4!==1, pig:n%5!==4, sea:n%7!==2, bloom:n%6!==3, cannon:n%7!==1
    });
    const locked = new Map();
    for (const p of g.players) act(g, p, "准备");
    for (const p of g.players) {
      const opts=actions(g,p)
      act(g,p,opts[Math.floor(Math.random()*opts.length)])
    }
    for (const p of g.players) act(g, p, "缺" + (p.i % 3));
    let steps = 0;
    while (g.phase !== "end") {
      assert.ok(++steps < 500);
      const p = g.players.find((q) => actions(g, q).length);
      const moves = actions(g, p);
      act(
        g,
        p,
        moves.find(a=>a==="胡"||a==="自摸"||a.includes("杠")) ||
          moves.find((a) => !a.startsWith("打")) ||
          moves[Math.floor(Math.random() * moves.length)],
      );
      assert.equal(
        g.players.reduce((s, q) => s + q.points, 0),
        0,
      );
      const balance = [0,0,0,0];
      for (const row of g.ledger || []) {
        for (const i of row.payers) {
          balance[i] -= row.amount;
          balance[row.winner] += row.amount;
        }
      }
      for (const q of g.players) {
        assert.equal(q.points, balance[q.i]);
        if (locked.has(q)) assert.equal(q.points, locked.get(q));
        if (q.won) locked.set(q, q.points);
      }
      const tiles = g.wall.concat(
        g.players.flatMap((q) => [
          ...q.hand,
          ...q.river,
          ...q.meld.flatMap((m) => Array(m.kind === "碰" ? 3 : 4).fill(m.t)),
        ]),
      );
      assert.equal(tiles.length, 108);
      const counts = Array(27).fill(0);
      for (const t of tiles) counts[t]++;
      assert.ok(counts.every((v) => v === 4));
    }
  }
});


test("先换后三定缺 · 三方向、同牌不同张、恢复和隐藏",()=>{
 for(const step of [1,2,3]){
  const g=table()
  const d=Array.from({length:108},(_,i)=>Math.floor(i/4))
  for(const p of g.players)act(g,p,"准备",()=>d.slice())
  assert.equal(g.phase,"swap")
  const before=g.players.map(p=>p.hand.slice()),wall=g.wall.slice()
  const [a,b,c,d4]=g.players
  for(const invalid of ["缺0","打0","换0,0,1","换0,1","换0,1,2,3","换-1,0,1","换0,1,14","换1,0,2","换0,1,x","换0,1,2 ",null,{},[]])
    assert.throws(()=>act(g,a,invalid))
  // C holds suit 0 and suit 1.
  assert.throws(()=>act(g,c,'换0,1,12'))
  const offers=g.players.map(p=>actions(g,p)[0])
  let draws=0
  for(const i of [2,0,3,1]){
   const p=g.players[i]
   act(g,p,offers[i],undefined,()=>{draws++;return step})
   assert.throws(()=>act(g,p,offers[i]))
   if(i!==1){
    assert.equal(draws,0)
    assert.deepEqual(g.players.map(q=>q.hand),before)
    assert.deepEqual(project(g,p).offer,[0,1,2])
    assert.deepEqual(project(g,p).actions,[])
    const other=project(g,b)
    assert.deepEqual(other.offer,[])
    assert(!('direction' in other))
    assert(other.players.every(q=>!('offer' in q)&&!('hand' in q)))
    assert.equal(other.players[i].locked,true)
   }
  }
  assert.equal(draws,1);assert.equal(g.phase,'choose')
  assert.deepEqual(g.wall,wall)
  for(const [i,p] of g.players.entries()){
   assert.deepEqual(p.hand,before[i].slice(3).concat(before[(i+4-step)%4].slice(0,3)))
   assert.equal(p.hand.length,i===0?14:13)
   const v=project(g,p)
   assert.equal(v.direction,step)
   assert(!('offer'in v))
   act(g,p,'缺2')
  }
  assert.equal(g.phase,'play')
 }
})

test("准备可撤销，开局后不允许替换手牌或离席动作",()=>{
 const g=table(),[a,b,c,d]=g.players
 act(g,a,'准备');act(g,a,'取消准备');assert(!a.ready)
 for(const p of [b,c,d])act(g,p,'准备')
 assert.equal(g.phase,'wait');act(g,a,'准备');assert.equal(g.phase,'swap')
 assert.throws(()=>act(g,a,'准备'));assert.throws(()=>vote(g,a,true))
 assert.equal(g.round,1)
})
test("胡后仅能观战，分数台账逐笔可还原。同桌续局要四票",()=>{
 const g=table(),[a,b,c,d]=g.players
 Object.assign(g,{phase:'play',turn:0,wall:[22],round:3})
 for(const p of g.players){p.missing=2;p.token=String(p.i)}
 a.hand=[0];b.hand=[1,2,3,4,5,6,7,8,9,10,11,12,12];c.hand=b.hand.slice();d.hand=[]
 act(g,a,'打0');act(g,b,'胡');act(g,c,'胡')
 assert.deepEqual(actions(g,b),[]);assert.throws(()=>act(g,c,'打1'))
 assert.equal(g.ledger.length,2);assert.equal(g.turn,3)
 act(g,d,'打22');assert.equal(g.phase,'end')
 const check=[0,0,0,0]
 for(const e of g.ledger)for(const l of e.payers){check[l]-=e.amount;check[e.winner]+=e.amount}
 assert.deepEqual(check,g.players.map(q=>q.points))
 vote(g,b,true);vote(g,b,true);vote(g,c,true);vote(g,d,true);vote(g,d,false);vote(g,a,true)
 assert.equal(g.phase,'end')
 vote(g,d,true)
 assert.equal(g.phase,'swap');assert.equal(g.round,4)
 assert.equal(g.wall.length,55);assert.deepEqual(g.ledger,[])
 for(const p of g.players){
  assert(!p.won&&!p.points&&!p.offer&&p.missing==null&&!p.again)
  assert.equal(p.token,String(p.i))
  assert.equal(p.hand.length,p.i===0?14:13)
 }
})
test("齐选前不泄漏其他人的缺门、暗杠、席位密钥或私牌",()=>{
 const g=table()
 for(const p of g.players){p.token='private'+p.i;act(g,p,'准备')}
 for(const p of g.players)act(g,p,actions(g,p)[0])
 const [a,b]=g.players
 act(g,a,'缺2')
 const s=JSON.parse(JSON.stringify(project(g,b)))
 assert.equal(s.players[0].chosen,true);assert(!('missing' in s.players[0]))
 for(const q of s.players)for(const k of ['hand','seen','token','offer','reply'])assert(!(k in q))
 assert(!('wall'in s))
 assert.throws(()=>act(g,a,'缺1'))
})
test("牌墙耗尽时最后一张能胡，不能碰杠",()=>{
 const g=table(),[a,b,c]=g.players
 Object.assign(g,{turn:0,phase:'play',wall:[]})
 for(const p of g.players)p.missing=2
 a.hand=[0];b.hand=[1,2,3,4,5,6,7,8,9,10,11,12,12];c.hand=[0,0,0]
 act(g,a,'打0')
 assert.deepEqual(actions(g,c),[])
 assert.deepEqual(actions(g,b),['胡','过'])
 act(g,b,'胡');assert.equal(g.phase,'end')
 assert.equal(b.points,2);assert.equal(a.points,-2);assert.match(b.won,/海底炮/)
})
