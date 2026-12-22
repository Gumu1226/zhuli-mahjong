import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
import test from 'node:test'
import {recordTurn,seatReel} from '../src/reel.mjs'
import {actions,act,roomRules,project} from '../game.mjs'

const decode=runInNewContext(readFileSync('src/client/playback.js','utf8')+'\n;reviewFrame',{document:{}})
const plain=value=>JSON.parse(JSON.stringify(value))
const avatars=[0,4,10,11]
function hand(seed){
 const players=['阿竹','小满','青禾','阿川'].map((name,i)=>({i,name,avatar:avatars[i],seen:10,points:0,hand:[],river:[],meld:[]}))
 const g={code:'12345678',rules:roomRules(),phase:'wait',wall:[],log:[],version:1,players}
 const deck=()=>{
  const wall=Array.from({length:108},(_,i)=>i%27)
  for(let i=107;i;i--){
   seed=seed*16807%2147483647
   const j=seed%(i+1)
   ;[wall[i],wall[j]]=[wall[j],wall[i]]
  }
  return wall
 }
 for(let i=0;g.phase!=='end';i++){
  assert(i<180)
  const actor=players.find(q=>g.phase==='wait'?!q.ready:actions(g,q).length)
  const choices=actions(g,actor)
  const choice=choices.find(a=>/胡|自摸|杠|碰/.test(a))||choices[0]
  act(g,actor,choice,deck,()=>1)
  recordTurn(g,()=>seed.toString(16).padStart(24,'0'),actor.i,choice)
 }
 return players.map(p=>({...project(g,p,10),...seatReel(g,p.i)}))
}
test('四个视角回放整手，手牌和暗杠按本人重建，结束得分与公开牌河完全一致',()=>{
 for(let seed=13;seed<29;seed++){
  for(const record of hand(seed)){
   assert.equal(decode(record,0).offer.length,3)
   let last
   for(let i=0;i<record.frames.length;i++){
    const f=decode(record,i)
    assert(f.review)
    assert.equal(f.players[f.me].n,f.hand.length)
    assert.equal(f.players.reduce((n,p)=>n+p.points,0),0)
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
    assert.deepEqual(plain(q.meld),p.meld)
    assert.equal(q.points,p.points)
   }
  }
 }
})
test('缺损、异常索引或其他座位暗杠含点数的存档不能进入牌桌',()=>{
 const seed=hand(99)[0]
 for(const bad of [r=>r[3]=201,r=>r[7][0][0]=15,r=>r[7][1][2]=[['暗杠',4]],r=>r[9]='X!',r=>r[0]='bad',r=>r[7][1][2]=[['碰',-1]]]){
  const row=structuredClone(seed)
  bad(row.frames[0])
  assert.throws(()=>decode(row,0))
 }
})
