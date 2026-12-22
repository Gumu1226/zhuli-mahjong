import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
import test from 'node:test'
import {recordTurn,seatReel} from '../src/reel.mjs'
import {actions,act,diceDirection,roomRules,project} from '../game.mjs'

const decode=runInNewContext(readFileSync('src/client/playback.js','utf8')+'\n;reviewFrame',{document:{},diceDirection})
const plain=value=>JSON.parse(JSON.stringify(value))
const avatars=[0,4,10,11]
function hand(seed,roll=1,dealer=0){
 const players=['阿竹','小满','青禾','阿川'].map((name,i)=>({i,name,avatar:avatars[i],seen:10,points:0,hand:[],river:[],meld:[]}))
 const g={dealer,code:'12345678',rules:roomRules(),phase:'wait',wall:[],log:[],version:1,players}
 const deck=()=>{
  const wall=Array.from({length:108},(_,i)=>i%27)
  for(let i=107;i;i--){
   seed=seed*16807%2147483647
   const j=seed%(i+1)
   ;[wall[i],wall[j]]=[wall[j],wall[i]]
  }
  return wall
 }
 let rolls=0
 for(let i=0;g.phase!=='end';i++){
  assert(i<180)
  const actor=players.find(q=>g.phase==='wait'?!q.ready:actions(g,q).length)
  const choices=actions(g,actor)
  const choice=choices.find(a=>/胡|自摸|杠|碰/.test(a))||choices[0]
  if(choice==='摇骰子'){
   assert.equal(g.phase,'swap')
   assert.equal(actor.i,dealer)
   assert.ok(players.every(p=>p.offer))
   rolls++
  }
  act(g,actor,choice,deck,()=>roll)
  if(choice==='摇骰子')assert.equal(g.phase,'choose')
  recordTurn(g,()=>seed.toString(16).padStart(24,'0'),actor.i,choice)
 }
 assert.equal(rolls,1)
 return players.map(p=>({...project(g,p,10),...seatReel(g,p.i)}))
}
test('四个视角回放整手，手牌和暗杠按本人重建，结束得分与公开牌河完全一致',()=>{
 for(let seed=13;seed<29;seed++){
  const dealer=seed%4
  for(const record of hand(seed,1,dealer)){
   assert.equal(record.dealer,dealer)
   record.players.forEach((p,i)=>{p.total=p.points+[40,-30,10,-20][i]})
   delete record.dealer // Saved replays carry the dealer in the opening turn.
   assert.deepEqual(record.frames[0].slice(0,2),['swap',dealer])
   assert.equal(decode(record,0).offer.length,3)
   let last
   for(let i=0;i<record.frames.length;i++){
    const f=decode(record,i)
    assert(f.review)
    assert.equal(f.dealer,dealer)
    assert.ok(!('dice' in f))
    assert.equal(f.players[f.me].n,f.hand.length)
    assert.equal(f.players.reduce((n,p)=>n+p.points,0),0)
    for(const [j,q] of f.players.entries()){
     const won=f.ledger.some(row=>row.kind==='胡牌'&&row.winner===j)
     assert.equal(q.total,q.points+[40,-30,10,-20][j])
     assert.equal(!!q.won,won)
     assert.equal('winTile' in q,won)
     if(won)assert.equal(q.winTile,record.players[j].winTile)
    }
    for(const [j,q] of f.players.entries())if(j!==record.me){
     assert.equal(q.hand,undefined)
     if(f.phase==='choose')assert.equal(q.missing,null)
     for(const m of q.meld)if(m.kind==='暗杠')assert(!('t' in m))
    }
    last=f
   }
   assert.equal(last.phase,'end')
   assert.deepEqual(plain(last.hand),record.hand)
   for(const [i,q] of last.players.entries()){
    const p=record.players[i]
    assert.equal(q.avatar,avatars[i])
    assert.deepEqual(plain(q.river),p.river)
    const replayMeld=p.meld.map(m=>i!==record.me&&m.kind==='暗杠'?{kind:'暗杠'}:m)
    assert.deepEqual(plain(q.meld),replayMeld)
    assert.equal(q.hand,undefined)
    assert.equal(q.points,p.points)
   }
  }
 }
})
test('旧帧不从结算补胡牌，未胡、越界和多余的牌均不能展示',()=>{
 const record=hand(99)[0],i=record.frames.length-1
 const seat=record.frames[i][7][1]
 seat.splice(5,Infinity,1)
 record.players[1].winTile=9
 assert.ok(!('winTile' in decode(record,i).players[1]))
 for(const bad of [[0,0],[1,null],[1,-1],[1,27],[1,'0'],[1,1.5],[1,0,1]]){
  seat.splice(5,Infinity,...bad)
  assert.throws(()=>decode(record,i))
 }
 seat.splice(5,Infinity,1,0)
 assert.equal(decode(record,i).players[1].winTile,0)
})
test('仅换牌帧记录真实两骰，四家回放点数一致并拒绝损坏或矛盾的骰子',()=>{
 const records=hand(99,[3,5])
 for(const record of records){
  const f=decode(record,1)
  assert.equal(f.event,'换给上家')
  assert.equal(f.direction,3)
  assert.deepEqual(f.dice,[3,5])
  f.dice.reverse()
  assert.deepEqual(record.frames[1][12],[3,5])
  assert.ok(record.frames.every((row,i)=>row.length===(i===1?13:12)))
 }
 const record=records[0]
 for(const bad of [null,undefined,3,'35',[],[3],[3,5,6],[0,5],[3,7],[3.5,5],['3',5],[3,4]]){
  record.frames[1][12]=bad
  assert.throws(()=>decode(record,1))
 }
 record.frames[2].push([3,5])
 record.frames[2][5]=3
 assert.throws(()=>decode(record,2))
})
test('缺损、异常索引或其他座位暗杠含点数的存档不能进入牌桌',()=>{
 const seed=hand(99)[0]
 for(const bad of [r=>r[3]=201,r=>r[7][0][0]=15,r=>r[7][1][2]=[['暗杠',4]],r=>r[9]='X!',r=>r[0]='bad',r=>r[7][1][2]=[['碰',-1]]]){
  const row=structuredClone(seed)
  bad(row.frames[0])
  assert.throws(()=>decode(row,0))
 }
})
