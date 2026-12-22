import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {score,act,actions,project,vote,roomRules} from '../game.mjs'

function table(options={}){
 const g={phase:'play',round:1,rules:roomRules(options),turn:0,wall:[6,7,8,9],log:[],ledger:[],
  players:[0,1,2,3].map(i=>({i,name:'甲乙丙丁'[i],hand:[],river:[],meld:[],points:0,missing:2}))}
 return g
}
const form=(hand,meld=[])=>({hand,meld,missing:2})
const seq=[1,2,3,4,5,6,7,8,9,10,11,12,12]
const bases=[1,5,10]
function check(g,expected){
 const tally=[0,0,0,0]
 for(const e of g.ledger){
  assert(Number.isSafeInteger(e.amount)&&e.amount>0)
  for(const i of e.payers){assert.notEqual(i,e.winner);tally[i]-=e.amount;tally[e.winner]+=e.amount}
 }
 assert.deepEqual(g.players.map(p=>p.points),expected)
 assert.deepEqual(tally,expected)
 assert.equal(tally.reduce((a,b)=>a+b),0)
}
test('房规为白名单，严查类型和关联系统；牌型代码与本地提示一致',()=>{
 for(const bad of [true,null,'',[],{cap:4.2},{rounds:'8'},{rounds:2},{kong:1},{self:'bonus'},{rules:true},{constructor:null},JSON.parse('{"__proto__":{}}')])
  assert.throws(()=>roomRules(bad))
 const r=roomRules({kong:false,rounds:1})
 assert(!r.transfer&&!r.refund&&!r.cumulative&&Object.isFrozen(r))
 const app=readFileSync('public/app.js','utf8'),engine=readFileSync('game.mjs','utf8')
 assert(app.includes(engine.slice(engine.indexOf('const defaultRoom'),engine.indexOf('export function roomRules')).trim()))
 assert(app.includes(engine.slice(engine.indexOf('export function score')+7,engine.indexOf('// Each action')).trim()))
 assert(app.includes('const rules='+JSON.stringify(readFileSync('public/rules.txt','utf8').trim())))
})
test('底分只接受数字 1、5、10，默认及旧桌按 1 计，牌型底数和番数不变',()=>{
 assert.equal(roomRules().basePoints,1)
 for(const basePoints of [0,-1,2,1.5,20,'5',null,true,{},[1],undefined])
  assert.throws(()=>roomRules({basePoints}),/房规选项无效/)
 const hand=form([0,...seq])
 for(const basePoints of bases){
  const g=table({basePoints})
  assert.equal(project(g,g.players[0]).rules.basePoints,basePoints)
  assert.deepEqual(score(hand,undefined,g.rules),score(hand))
 }
 const g=table()
 g.rules={...g.rules};delete g.rules.basePoints
 g.players[0].hand=hand.hand
 act(g,g.players[0],'自摸')
 check(g,[6,-2,-2,-2])
})
test('七对加根仅计一次；清龙七对、双龙、金钩钓、碰后自用第四张与杠根',()=>{
 const full=roomRules({cap:5})
 const dragon=form([0,0,0,0,1,1,2,2,3,3,4,4,5,5])
 assert.equal(score(dragon,undefined,full).points,32)
 assert.match(score(dragon).name,/清一色·龙七对·1根/)
 assert.equal(score(dragon).points,8)
 assert.equal(score(dragon,undefined,roomRules({cap:4})).points,16)
 assert.equal(score(dragon,undefined,roomRules({roots:false,cap:5})).points,16)
 assert.equal(score(form([0,0,0,0,1,1,1,1,2,2,3,3,9,9]),undefined,full).fan,4)
 const hook=form([0,0],[1,2,3,9].map(t=>({kind:'碰',t})))
 assert.equal(score(hook).points,4);assert.match(score(hook).name,/金钩钓/)
 assert.equal(score(hook,undefined,roomRules({hook:false})).points,2)
 hook.meld[1].kind='暗杠'
 assert.equal(score(hook).points,8)
 assert.equal(score(form([0,1,2,3,4,5,6,7,8,9,9],[{kind:'碰',t:0}])).fan,1)
})
test('自摸加底在封顶之后、加番在封顶之前；杠花与海底叠加，各选项独立',()=>{
 for(const basePoints of bases)for(const self of ['base','fan']){
  const g=table({self,basePoints}),[a,b,c,d]=g.players
  a.hand=[0,0,1,1,2,2,3,3,4,4,5,5,6,6];d.won='已胡'
  act(g,a,'自摸')
  const n=(self==='base'?9:8)*basePoints
  check(g,[n*2,-n,-n,0])
  const {base,add,fan,paidFan,amount}=g.ledger[0]
  assert.deepEqual([base,add,fan,paidFan,amount],[8*basePoints,self==='base'?basePoints:0,self==='base'?4:5,3,n])
  assert(a.won.endsWith('+'+2*n)&&g.log.at(-1).endsWith(a.won))
 }
 for(const enabled of [true,false]){
  const g=table({sea:enabled,bloom:enabled,cap:5,kong:false}),[a]=g.players
  a.hand=[0,0,0,0,1,2,3,4,5,6,9,10,11,12];g.wall=[12]
  act(g,a,'暗杠0');act(g,a,'自摸')
  assert.equal(g.phase,'end');assert.equal(g.ledger.length,1)
  const unit=enabled?9:3
  check(g,[3*unit,-unit,-unit,-unit])
  if(enabled)assert.match(a.won,/杠上花·海底捞月/)
 }
})
for(const basePoints of bases)test('底分 '+basePoints+'：直杠只收来源 2 底；暗杠不泄牌，补杠仅未胡者付款，补摸从尾部取',()=>{
 const g=table({basePoints}),[a,b,c,d]=g.players
 a.hand=[0];b.hand=[0,0,0,1,1,1,1];d.won='已胡'
 act(g,a,'打0');act(g,b,'杠')
 assert.equal(b.hand.at(-1),9);check(g,[-2,2,0,0].map(n=>n*basePoints))
 act(g,b,'暗杠1')
 assert.deepEqual(project(g,c).players[1].meld[1],{kind:'暗杠'})
 assert(!JSON.stringify(g.ledger).includes('"t":'))
 check(g,[-4,6,-2,0].map(n=>n*basePoints))
 b.meld.push({kind:'碰',t:8})
 act(g,b,'补杠8')
 check(g,[-5,8,-3,0].map(n=>n*basePoints));assert.equal(b.hand.at(-1),7)
})
function robTable(rob=true,basePoints=1){
 const g=table({rob,basePoints}),[a,b,c,d]=g.players
 a.hand=[0,1,2,3,4,5,6,9,10,11,13];a.meld=[{kind:'碰',t:0}]
 b.hand=seq.slice();c.hand=seq.slice()
 act(g,a,'补杠0')
 return g
}
for(const basePoints of bases)test('底分 '+basePoints+' 的抢杠胡可多响且只移走一次。原碰保留、补杠未成立、无抢杠分和补牌',()=>{
 const g=robTable(true,basePoints),[a,b,c,d]=g.players
 assert.equal(g.phase,'ask');assert.deepEqual(actions(g,b),['胡','过'])
 assert.equal(project(g,c).rob,true);assert.deepEqual(actions(g,a),[]);assert.deepEqual(actions(g,d),[])
 assert.equal(a.meld[0].kind,'碰');assert.equal(g.ledger.length,0)
 act(g,c,'胡');assert.throws(()=>act(g,c,'胡'));act(g,b,'胡')
 assert.equal(a.meld[0].kind,'碰');assert.deepEqual(a.river,[0])
 assert.equal(g.turn,a.i);assert.equal(a.hand.length,11);assert.equal(a.hand.at(-1),6)
 assert(g.ledger.every(e=>e.name.endsWith('抢杠胡')))
 check(g,[-4,2,2,0].map(n=>n*basePoints));assert(!project(g,b).rob)
})
test('抢杠全过或关闭，恰好完成一次补杠，不能碰杠补杠牌',()=>{
 for(const enabled of [true,false]){
  const g=robTable(enabled),[a,b,c]=g.players
  if(enabled){assert.throws(()=>act(g,c,'碰'));act(g,b,'过');act(g,c,'过')}
  assert.equal(g.turn,0);assert.equal(g.phase,'play');assert.equal(a.hand.at(-1),9)
  assert.equal(a.meld[0].kind,'补杠');assert.equal(g.wall.length,3);check(g,[3,-1,-1,-1])
 }
})

test('连续杠后点炮，按座次平分实收的 9 底，回应次序不影响余分，转出后不再退税',()=>{
 for(const [basePoints,first,second] of [[1,5,4],[5,23,22],[10,45,45]])for(const transfer of [true,false]){
  const g=table({basePoints,transfer,ready:false,pig:false}),[a,b,c,d]=g.players
  a.hand=[17,17,17,17,1,3,5,7,9,11,13];a.meld=[{kind:'碰',t:8}]
  b.hand=c.hand=[1,2,3,4,5,9,10,11,12,13,14,15,15]
  g.wall=[6,0,8]
  act(g,a,'暗杠17');act(g,a,'补杠8');act(g,a,'打0')
  act(g,c,'胡');act(g,b,'胡')
  assert.match(b.won,/杠上炮/)
  const split=[-4*basePoints,first-basePoints,second-basePoints,-3*basePoints]
  check(g,transfer?split:[5,-1,-1,-3].map(n=>n*basePoints))
  assert.deepEqual(g.ledger.filter(e=>e.kind==='呼叫转移').map(e=>e.amount),transfer?[first,second]:[])
  assert.deepEqual(g.ledger.filter(e=>e.kind==='胡牌').map(e=>[e.base,e.add,e.amount,e.fan]),
    Array(2).fill([2*basePoints,0,2*basePoints,1]))
  assert.equal(g.turn,a.i)
  act(g,a,'打6')
  assert.equal(g.phase,'end')
  if(transfer)check(g,split)
  else check(g,[2,-1,-1,0].map(n=>n*basePoints))
  assert.deepEqual(g.ledger.filter(e=>e.kind==='退税').map(e=>e.amount),transfer?[]:[2*basePoints,basePoints])
 }
})
test('流局先退税，花猪不双罚，未听按听家理论最高分支付，胡家锁分',()=>{
 for(const basePoints of bases)for(const options of [{},{pig:false},{refund:false},{ready:false},{kong:false,pig:false,ready:false}]){
  const g=table({basePoints,...options}),[a,b,c,d]=g.players
  g.wall=[26];a.hand=[17,17,17,17,0,1,3,5,7,9,10,12,14,16]
  b.hand=[0,0,1,1,2,2,3,3,4,4,5,5,6]
  c.hand=[18,19,20,21,22,23,24,25,9,10,11,12,13];d.won='先胡'
  act(g,a,'暗杠17');act(g,a,'打26')
  assert.equal(g.phase,'end')
  assert.deepEqual([a.finish,b.finish,c.finish],['未听','听牌','花猪'])
  const k=g.rules.kong&&!g.rules.refund?2:0
  const pig=g.rules.pig?8:0, due=g.rules.ready?8:0, extra=pig?0:due
  check(g,[2*k+pig-due,-k+pig+due+extra,0-k-2*pig-extra,0].map(n=>n*basePoints))
  for(const row of g.ledger)assert.equal(row.amount,basePoints*({'暗杠':2,'退税':2,'查花猪':8,'查大叫':8}[row.kind]))
  assert(g.ledger.every(e=>!e.payers.includes(3)&&e.winner!==3))
 }
})
test('自己的杠不能再听第五张；海底炮可关闭；不借用他人的暗牌排除理论听口',()=>{
 const g=table({sea:false}),[a,b,c,d]=g.players
 a.meld=[{kind:'暗杠',t:2}]
 // Only 3万 completes A's 12万, but all four belong to A's kong.
 // B's 89筒 needs 7筒: the other player's concealed tiles cannot rule it out.
 a.hand=[0,1,9,10,11,12,13,14,16,16,8];g.wall=[]
 b.hand=[3,4,5,6,7,8,9,10,11,12,12,16,17];c.hand=[15,15,15,15];d.won='已胡'
 act(g,a,'打8');if(g.phase==='ask')act(g,b,'过')
 assert.equal(a.finish,'未听');assert.equal(b.finish,'听牌')
 const h=table({sea:false,ready:false}),[x,y]=h.players
 x.hand=[0];y.hand=seq.slice();h.wall=[]
 act(h,x,'打0');act(h,y,'胡')
 check(h,[-1,1,0,0])
})
test('1 / 4 / 8 / 16 局结算、累计开关、逐局账单、再次投票及末局锁定',()=>{
 for(const basePoints of bases)for(const rounds of [1,4,8,16])for(const cumulative of [true,false]){
  const g=table({basePoints,rounds,cumulative,sea:false})
  const expected=[6,-2,-2,-2].map(n=>n*basePoints)
  for(let n=1;n<=rounds;n++){
   const a=g.players[0]
   g.phase='play';g.turn=0;g.wall=[]
   a.hand=[0,...seq]
   for(const p of g.players.slice(1))p.hand=[]
   act(g,a,'自摸')
   check(g,expected)
   const s=project(g,a)
   assert.equal(s.history.length,n-1);assert.equal(s.round,n)
   assert.equal(s.final,n===rounds)
   assert.equal(s.players[0].total,g.rules.cumulative?n*expected[0]:undefined)
   assert(s.history.every(r=>r.ledger.length===1 && r.ledger[0].amount===2*basePoints && r.scores.join(',')===expected.join(',')))
   if(s.final){assert.throws(()=>vote(g,a,true));continue}
   for(const p of [...g.players].reverse())vote(g,p,true)
   assert.equal(g.phase,'swap');assert(!project(g,a).history)
   assert(g.players.every(p=>!p.finish&&!p.won&&p.points===0))
  }
 }
})
