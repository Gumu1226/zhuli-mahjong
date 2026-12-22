import test from "node:test";
import assert from "node:assert/strict";
import { score, act, actions, project, vote, deck, roomRules, diceDirection } from "../game.mjs";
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
test("一炮双响优先于碰，由点炮者本人从墙头摸牌再打", () => {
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
  assert.ok(!("watchHands" in project(g,c)));
  act(g, b, "胡");
  assert.deepEqual(
    g.players.map((q) => q.points),
    [-2, 1, 1, 0],
  );
  assert.equal(g.turn, 0);
  assert.deepEqual(d.hand, [0, 0]);
  assert.deepEqual(a.hand, [26]);
  for(const p of g.players){
    const view=project(g,p)
    assert.deepEqual(view.players.map(q=>q.winTile),[undefined,0,0,undefined])
    if (p===b || p===c) {
      assert.deepEqual(view.watchHands,g.players.map(q=>({hand:q.hand,concealed:[]})))
      assert.deepEqual(view.actions,[])
    } else assert.ok(!("watchHands" in view))
    assert(!("nextDealer" in view || "winTile" in view.players[0] || "winTile" in view.players[3]))
  }
});
test("对家单胡从胡家下家开始，跳过已胡者；多响含抢杠由点炮者摸打，旧陪练仍按原序",()=>{
  const waiting=[1,2,3,4,5,6,7,8,9,10,11,12,12]
  for(const rob of [false,true])for(const legacy of [false,true]){
    for(const mode of ["单胡","下家已胡","双响"]){
      const g=table(),[a,b,c,d]=g.players
      Object.assign(g,{phase:"play",turn:0,wall:[25,24,23]})
      if(legacy)g.legacyDiscardOrder=true
      for(const p of g.players)p.missing=2
      a.hand=[0]
      if(rob)a.meld=[{kind:"碰",t:0}]
      if(mode==="下家已胡")d.won="自摸"
      if(mode==="双响")b.hand=waiting.slice()
      c.hand=waiting.slice()
      act(g,a,rob?"补杠0":"打0")
      act(g,c,"胡")
      if(mode==="双响")act(g,b,"胡")
      const next=legacy?(mode==="双响"?3:1):(mode==="单胡"?3:0)
      assert.equal(g.turn,next)
      assert.deepEqual(g.players[next].hand,[25])
      assert.deepEqual(g.wall,[24,23])
      assert.deepEqual(a.river,[0])
      if(rob)assert.deepEqual(a.meld,[{kind:"碰",t:0}])
      for(const p of g.players){
        const s=project(g,p)
        assert(!("legacyDiscardOrder" in s))
        assert.deepEqual(s.actions,p.i===next?["打25"]:[])
      }
    }
  }
})
test("胡后观战只读手牌与暗杠，待响应期间不传其他人的选择", () => {
  const g = table(), [a,b,c,d] = g.players;
  Object.assign(g, {phase:"play", turn:0, wall:[2,23,24]});
  for (const p of g.players) Object.assign(p, {missing:2, token:"seat-"+p.i});
  a.missing=1;
  a.hand=[18,18,19,19,20,20,21,21,22,22,23,23,24,24];
  b.hand=[4,5,8,8];
  b.meld=[{kind:"暗杠",t:0},{kind:"碰",t:6},{kind:"暗杠",t:13}];
  c.hand=[2,2,9,9,10,10,11,11,12,12,14,14,16];
  d.hand=[1,3,3,4,5,9,10,11,14,15,16,17,17];
  assert.ok(!("watchHands" in project(g,{...a,won:"自摸"})));
  act(g,a,"自摸");
  const live=project(g,a);
  assert.deepEqual(live.watchHands[1],{hand:[4,5,8,8,2],concealed:[0,13]});
  live.watchHands[1].hand.pop();
  live.watchHands[1].concealed[0]=25;
  assert.deepEqual(b.hand,[4,5,8,8,2]);
  assert.equal(b.meld[0].t,0);
  act(g,b,"打2");
  const before=structuredClone(project(g,a));
  assert.equal(before.phase,"ask");
  assert.ok(!("wall" in before));
  assert.deepEqual(before.actions,[]);
  assert.deepEqual(before.watchHands,g.players.map(q=>({hand:q.hand,concealed:q===b?[0,13]:[]})));
  act(g,c,"碰");
  assert.deepEqual(project(g,a),before);
  for(const p of [b,c,d]) assert.ok(!("watchHands" in project(g,p)));
  assert.throws(()=>act(g,a,"过"));
  act(g,d,"胡");
  assert.deepEqual(project(g,a).watchHands,project(g,d).watchHands);
  for(const phase of ["wait","swap","choose","end"]) {
    assert.ok(!("watchHands" in project({...g,phase},a)));
  }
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
test("摸完最后一张仍不摊牌，流局结算才向四席亮出手牌和暗杠", () => {
  const g=table(), [a,b]=g.players;
  Object.assign(g,{phase:"play", turn:0, wall:[26]});
  for (const p of g.players) p.missing=2;
  a.hand=[0,0,0,0,1,3,5,7,8,10,11,12,15,17];
  act(g,a,"暗杠0");
  const live=project(g,b);
  assert.equal(live.left,0);
  assert.equal(live.phase,"play");
  assert(live.players.every(q=>!("hand" in q)));
  assert.deepEqual(live.players[0].meld,[{kind:"暗杠"}]);
  act(g,a,"打26");
  assert.equal(g.phase,"end");
  for(const p of g.players){
    const end=project(g,p);
    assert.deepEqual(end.players.map(q=>q.hand),g.players.map(q=>q.hand));
    assert.deepEqual(end.players[0].meld,[{kind:"暗杠",t:0}]);
    end.players[0].hand.pop();
    assert.equal(a.hand.length,10);
    assert(!("wall" in end || "watchHands" in end));
  }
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
    act(g,g.players[g.dealer],"摇骰子")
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


test("双骰的 36 种组合，单数换对家、4 的倍数换上家、其余偶数换下家",()=>{
 const counts=[0,0,0]
 for(let a=1;a<=6;a++)for(let b=1;b<=6;b++){
  const step=diceDirection([a,b])
  assert.equal(step,[3,5,7,9,11].includes(a+b)?2:[4,8,12].includes(a+b)?3:1)
  counts[step-1]++
 }
 assert.deepEqual(counts,[9,18,9])
})
test("非法骰子不会动牌或解锁，旧存档保留方向且不补造骰子",()=>{
 const g=table(),dealer=g.players[0]
 for(const p of g.players)act(g,p,"准备")
 for(const p of g.players)act(g,p,actions(g,p)[0])
 const before=structuredClone(g)
 for(const bad of [null,undefined,false,0,4,"12",{},[],[4],[1,2,3],[0,1],[6,7],[1.5,2],[3,"1"],[1,NaN],[,1],[1,,]]){
  assert.throws(()=>diceDirection(bad),/骰子/)
  assert.throws(()=>act(g,dealer,"摇骰子",undefined,()=>bad),/骰子/)
  assert.deepEqual(g,before)
 }
 for(const step of [1,2,3]){
  assert.throws(()=>diceDirection(step),/骰子/)
  const old=structuredClone(g)
  act(old,old.players[0],"摇骰子",undefined,()=>step)
  const view=project(old,old.players[3])
  assert.equal(view.direction,step)
  assert(!("dice" in view || "dice" in old))
  assert.deepEqual(view.log,["换三张 · 换给"+["","下家","对家","上家"][step]])
 }
})

test("先换后三定缺 · 三方向、同牌不同张、恢复和隐藏",()=>{
 for(const [step,dice] of [[1,[2,4]],[2,[3,4]],[3,[6,6]]]){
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
  const roll=()=>{draws++;return dice}
  for(const i of [2,0,3,1]){
   const p=g.players[i]
   assert.throws(()=>act(g,a,'摇骰子',undefined,roll))
   act(g,p,offers[i],undefined,roll)
   assert.throws(()=>act(g,p,offers[i]))
   if(i!==1){
    assert.equal(draws,0)
    assert.deepEqual(g.players.map(q=>q.hand),before)
    assert.deepEqual(project(g,p).offer,[0,1,2])
    assert.deepEqual(project(g,p).actions,[])
    const other=project(g,b)
    assert.deepEqual(other.offer,[])
    assert(!('direction' in other || 'dice' in other || 'dice' in g))
    assert.deepEqual(other.log,[])
    assert(other.players.every(q=>!('offer' in q)&&!('hand' in q)))
    assert.equal(other.players[i].locked,true)
   }
  }
  assert.equal(draws,0);assert.equal(g.phase,'swap')
  assert.deepEqual(g.players.map(p=>p.hand),before)
  for(const p of g.players){
   const v=project(g,p)
   assert.deepEqual(v.offer,[0,1,2])
   assert(v.players.every(q=>q.locked))
   assert.deepEqual(v.actions,p===a?["摇骰子"]:[])
   if(p!==a)assert.throws(()=>act(g,p,'摇骰子',undefined,roll))
  }
  act(g,a,'摇骰子',undefined,roll)
  assert.throws(()=>act(g,a,'摇骰子',undefined,roll))
  assert.equal(draws,1);assert.equal(g.phase,'choose')
  assert.deepEqual(g.dice,dice)
  assert.deepEqual(g.log,[`换三张 · 换给${["","下家","对家","上家"][step]} · 骰子 ${dice[0]} + ${dice[1]} = ${dice[0]+dice[1]}`])
  assert.deepEqual(g.wall,wall)
  for(const [i,p] of g.players.entries()){
   assert.deepEqual(p.hand,before[i].slice(3).concat(before[(i+4-step)%4].slice(0,3)))
   assert.equal(p.hand.length,i===0?14:13)
   const v=project(g,p)
   assert.equal(v.direction,step)
   assert.deepEqual(v.dice,dice)
   v.dice[0]=0
   assert.deepEqual(project(g,p).dice,dice)
   assert(!('offer'in v))
   act(g,p,'缺2')
  }
  assert.equal(g.phase,'play')
  assert(!('dice' in project(g,a)))
  assert.equal(draws,1)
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
test("下家连续首胡 · 换牌、定缺、首出跟庄，房主和座位不变",()=>{
 const g=table(),seats=g.players.slice()
 g.host=2
 g.rules=roomRules({rounds:8})
 for(const p of seats)act(g,p,"准备")
 for(const dealer of [0,1,2,3,0]){
  if(g.phase==="end")for(const p of seats)vote(g,p,true)
  assert.equal(g.phase,"swap")
  assert.equal(g.dealer,dealer)
  assert.equal(g.host,2)
  assert.equal(g.wall.length,55)
  for(const [i,p] of seats.entries()){
   assert(!("winTile" in p))
   assert.equal(g.players[i],p)
   assert.equal(p.i,i)
   assert.equal(p.hand.length,i===dealer?14:13)
   assert.equal(project(g,p).dealer,dealer)
   act(g,p,actions(g,p)[0])
  }
  act(g,seats[dealer],"摇骰子",undefined,()=>[1,3])
  assert.equal(g.phase,"choose")
  for(const p of seats)act(g,p,"缺2")
  assert.equal(g.phase,"play")
  assert.equal(g.turn,dealer)
  for(const p of seats){
   assert.equal(p.hand.length,p.i===dealer?14:13)
   assert.equal(actions(g,p).length>0,p.i===dealer)
  }
  const first=seats[dealer]
  act(g,first,actions(g,first)[0])
  assert.equal(g.last.i,dealer)
  while(g.phase==="ask")act(g,seats.find(p=>actions(g,p).includes("过")),"过")
  assert.equal(g.turn,(dealer+1)%4)
  assert.equal(project(g,first).dealer,dealer)
  // The next three players win by self-draw. The third gets the last tile.
  g.wall=[0,0]
  for(let i=1;i<4;i++){
   const winner=seats[(dealer+i)%4]
   winner.hand=[1,2,3,4,5,6,7,8,9,10,11,12,12,0]
   act(g,winner,"自摸")
   assert.equal(project(g,first).players[winner.i].winTile,0)
  }
  assert.equal(g.phase,"end")
  assert.equal(project(g,first).nextDealer,(dealer+1)%4)
 }
})
test("首批多响含抢杠由出牌者接庄，后续多响不覆盖首胡",()=>{
 const waiting=[1,2,3,4,5,6,7,8,9,10,11,12,12]
 for(const rob of [false,true])for(const prior of [false,true]){
  const g=table(),[a,b,c,d]=g.players
  Object.assign(g,{phase:"play",dealer:2,turn:prior?0:1,wall:prior?[0,23]:[23,0]})
  for(const p of g.players)p.missing=2
  if(prior){
   a.hand=[...waiting,0]
   act(g,a,"自摸")
  }else b.hand=[0]
  if(rob)b.meld=[{kind:"碰",t:0}]
  c.hand=waiting.slice();d.hand=waiting.slice()
  act(g,b,rob?"补杠0":"打0")
  act(g,d,"胡")
  assert(!("winTile" in project(g,a).players[3]))
  for(const p of g.players)assert(project(g,p).players.every(q=>!("hand" in q)))
  act(g,c,"胡")
  if(prior){
   assert.deepEqual(g.wall,[23])
  }else{
   assert.equal(g.turn,1)
   assert.deepEqual(b.hand,[23])
   act(g,b,"打23")
   a.hand=[...waiting,0]
   act(g,a,"自摸")
  }
  const expected=prior?0:1
  assert.equal(g.phase,"end")
  assert.deepEqual(project(g,a).players.map(p=>p.winTile),[0,undefined,0,0])
  for(const p of g.players){
   const end=project(g,p)
   assert.deepEqual(end.players.map(q=>q.hand),[[...waiting,0],[],waiting,waiting])
   for(const row of end.ledger){
    if(rob && row.winner!==0)assert.equal(row.rob,true)
    else assert(!("rob" in row))
   }
  }
  assert.equal(project(g,b).nextDealer,expected)
  for(const p of g.players)vote(g,p,true)
  assert.equal(g.dealer,expected)
 }
})
test("墙空不足三胡按流局处理，零、一、两家胡均保留原庄家",()=>{
 for(const n of [0,1,2]){
  const g=table(),[a,b,c]=g.players
  Object.assign(g,{phase:"play",dealer:3,turn:0,wall:[]})
  for(const p of g.players)p.missing=2
  a.hand=[0]
  for(const p of [b,c].slice(0,n))p.hand=[1,2,3,4,5,6,7,8,9,10,11,12,12]
  act(g,a,"打0")
  for(const p of [b,c].slice(0,n))act(g,p,"胡")
  assert.equal(g.phase,"end")
  assert.equal(project(g,b).nextDealer,3)
  for(const p of g.players)vote(g,p,true)
  assert.equal(g.dealer,3)
  assert.equal(g.turn,3)
 }
})
test("胡后仅能观战，分数台账逐笔可还原。同桌续局要四票",()=>{
 const g=table(),[a,b,c,d]=g.players
 Object.assign(g,{phase:'play',turn:0,wall:[22],round:3,direction:1,dice:[2,4]})
 for(const p of g.players){p.missing=2;p.token=String(p.i)}
 a.hand=[0];b.hand=[1,2,3,4,5,6,7,8,9,10,11,12,12];c.hand=b.hand.slice();d.hand=[]
 act(g,a,'打0');act(g,b,'胡');act(g,c,'胡')
 assert.deepEqual(actions(g,b),[]);assert.throws(()=>act(g,c,'打1'))
 assert.equal(g.ledger.length,2);assert.equal(g.turn,0)
 act(g,a,'打22');assert.equal(g.phase,'end')
 const check=[0,0,0,0]
 for(const e of g.ledger)for(const l of e.payers){check[l]-=e.amount;check[e.winner]+=e.amount}
 assert.deepEqual(check,g.players.map(q=>q.points))
 vote(g,b,true);vote(g,b,true);vote(g,c,true);vote(g,d,true);vote(g,d,false);vote(g,a,true)
 assert.equal(g.phase,'end')
 assert.equal(project(g,d).dealer,0) // 旧局缺少庄家字段，原来始终是 0 号座。
 vote(g,d,true)
 assert.equal(g.phase,'swap');assert.equal(g.round,4)
 assert.equal(g.dealer,0)
 assert(!('direction' in g || 'dice' in g))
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
 act(g,a,"摇骰子")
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
