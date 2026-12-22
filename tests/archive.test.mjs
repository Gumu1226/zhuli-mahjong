import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {project,roomRules} from '../game.mjs'
import {validFace} from '../src/avatars.mjs'

const source=readFileSync(new URL('../src/client/archive.js',import.meta.url),'utf8')
const prefix='zhuli-reel-v1-'
const tape=i=>({id:i.toString(16).padStart(24,'0'),frames:[[0,[3,4,7]],[1,[3,4]]]})
const key=i=>tape(i).id+'-2'
function storage(){
 const slots=new Map()
 return {
  slots,get length(){return slots.size},key:i=>Array.from(slots.keys())[i],
  getItem:k=>slots.get(k)??null,setItem:(k,v)=>slots.set(k,String(v)),removeItem:k=>slots.delete(k)
 }
}
let now=1800000000000
function open(localStorage){
 return runInNewContext(source+'\n;({archiveSave,archiveList,archiveGet,archiveDelete,archiveClear,archiveTransient})',
  {localStorage,validFace,defaultRoom:roomRules(),Date:{now:()=>++now}})
}
function result(){
 const players=['白露','小满','青竹','半山听雨'].map((name,i)=>({
  name,i,points:[2,-2,0,0][i],hand:[1,2,3],river:[9,10],meld:[],token:'private'
 }))
 players[0].won='小满点炮 · 碰碰胡 +2'
 players[1].finish='未听'
 const ledger=[{kind:'胡牌',winner:0,payers:[1],amount:2,base:2,name:'碰碰胡',fan:1,paidFan:1,add:0,self:false}]
 return project({code:'12345678',phase:'end',round:2,wall:[],ledger,log:['private'],history:['private'],players},players[2])
}

test('只保存结束局的公开白名单与本座帧，返回值与原始数据均不能修改存档',()=>{
 const store=storage(),a=open(store),g=result(),t=tape(1)
 assert.equal(a.archiveSave({...g,phase:'play'},t),null)
 assert.equal(a.archiveSave(g,{...t,id:'A'.repeat(24)}),null)
 assert.equal(a.archiveSave(g,null),null)
 assert.equal(store.length,0)
 g.rules={...g.rules,extra:'private'}
 g.players[0].hand=['private']
 g.ledger[0].token='private'
 g.token='private'
 const entry=a.archiveSave(g,t)
 assert.equal(a.archiveTransient(),false)
 assert.equal(entry.key,key(1))
 assert.deepEqual(Object.keys(entry),['key','ts','me','round','final','solo','rules','players','ledger','frames'])
 assert.deepEqual(Object.keys(entry.players[0]),['name','avatar','points','total','won'])
 assert.equal(entry.players[1].finish,'未听')
 assert.deepEqual(structuredClone(entry.rules),roomRules())
 assert.doesNotMatch(store.getItem(prefix+entry.key),/private|12345678|hand|river|meld|history|profileVersion|actions/)
 t.frames[0].pop()
 entry.ledger[0].payers[0]=3
 entry.frames.length=0
 const saved=a.archiveGet(key(1))
 assert.equal(saved.ledger[0].payers[0],1)
 assert.deepEqual(structuredClone(saved.frames),tape(1).frames)
})

test('战绩仅保留胡家的合法胡牌，兼容旧局没有牌值',()=>{
 const store=storage(),a=open(store),g=result()
 a.archiveSave(g,tape(1))
 for(const [i,tile] of [0,26].entries()){
  g.players[0].winTile=tile
  a.archiveSave(g,tape(i+2))
  assert.equal(open(store).archiveGet(key(i+2)).players[0].winTile,tile)
 }
 assert.ok(!('winTile' in open(store).archiveGet(key(1)).players[0]))
})

test('多标签、同局不同座位独立；结算轮询、改名、刷新不重写，删除或清空后不复活',()=>{
 const store=storage(),a=open(store),b=open(store),g=result()
 const foreign=['recent','bamboo-nick','zhuli-room-rules',prefix+'unknown',prefix+key(1)+'-other']
 for(const k of foreign)store.setItem(k,'keep')
 const first=a.archiveSave(g,tape(1))
 g.players[2].name='新名字'
 assert.deepEqual(structuredClone(b.archiveSave(g,tape(1))),structuredClone(first))
 const other=b.archiveSave({...g,me:1},tape(1))
 const last=a.archiveSave({...g,solo:true},tape(2))
 assert.equal(last.solo,true)
 assert.deepEqual(Array.from(open(store).archiveList(),r=>r.key),[last.key,other.key,first.key])
 assert.equal(b.archiveDelete(first.key),true)
 assert.equal(a.archiveDelete(first.key),false)
 assert.equal(a.archiveSave(g,tape(1)),null)
 assert.equal(open(store).archiveSave(g,tape(1)),null)
 assert.equal(a.archiveDelete('unknown'),false)
 b.archiveClear()
 assert.equal(a.archiveList().length,0)
 assert.equal(open(store).archiveSave(g,tape(2)),null)
 assert.equal(open(store).archiveSave({...g,me:1},tape(1)),null)
 for(const k of foreign)assert.equal(store.getItem(k),'keep')
})

test('限制 32 局、160 万 UTF-16 码元和最近 96 条删除标记',()=>{
 const store=storage(),a=open(store),g=result()
 for(let i=1;i<=34;i++)a.archiveSave(g,tape(i))
 assert.equal(store.length,32)
 assert.equal(a.archiveGet(key(2)),null)
 assert.equal(a.archiveList().at(-1).key,key(3))
 a.archiveClear()
 for(let i=35;i<=100;i++){
  a.archiveSave(g,tape(i))
  assert.equal(a.archiveDelete(key(i)),true)
 }
 assert.equal(store.length,96)
 assert.equal(a.archiveSave(g,tape(100)),null)
 assert.equal(a.archiveSave(g,tape(3)).key,key(3))
 const large=i=>({...tape(i),frames:[['竹'.repeat(810000)]]})
 a.archiveSave(g,large(101))
 a.archiveSave(g,large(102))
 assert.equal(a.archiveList().length,1)
 assert.equal(a.archiveGet(key(101)),null)
 assert.equal(a.archiveGet(key(102)).frames[0][0].length,810000)
 assert.equal(a.archiveSave(g,{...tape(103),frames:[['竹'.repeat(1600000)]]}),null)
 assert.equal(a.archiveList()[0].key,key(102))
})

test('存储不可用时仍能在本页保存和删除，配额不足不挤掉已有记录',()=>{
 for(const store of [undefined,{getItem(){},setItem(){}},{...storage(),get length(){throw Error()}},
  {...storage(),getItem(){throw Error()},setItem(){throw Error()}}]){
  const a=open(store),g=result()
  a.archiveSave(g,tape(1))
  assert.equal(a.archiveTransient(),true)
  assert.equal(a.archiveList().length,1)
  assert.equal(a.archiveDelete(key(1)),true)
  assert.equal(a.archiveSave(g,tape(1)),null)
  assert.equal(a.archiveList().length,0)
 }
 const store=storage(),a=open(store),g=result()
 a.archiveSave(g,tape(1))
 store.setItem=()=>{throw Error('QuotaExceededError')}
 for(let i=2;i<=35;i++)a.archiveSave(g,tape(i))
 assert.equal(a.archiveTransient(),true)
 assert.equal(a.archiveList().length,32)
 assert.equal(a.archiveList()[0].key,key(35))
 assert.equal(store.length,1)
 assert.equal(open(store).archiveGet(key(1)).key,key(1))
 a.archiveClear()
 assert.equal(store.length,0)
 assert.equal(a.archiveList().length,0)
})

test('脚本读取 localStorage 属性即被拒绝时，仍可打开战绩',()=>{
 const a=runInNewContext(`Object.defineProperty(globalThis,'localStorage',{get(){throw Error('denied')}})\n`+
  source+'\n;({archiveSave,archiveGet,archiveTransient})',{validFace,defaultRoom:roomRules()})
 assert.equal(a.archiveTransient(),true)
 assert.equal(a.archiveSave(result(),tape(1)).key,key(1))
 assert.equal(a.archiveGet(key(1)).round,2)
})

test('旧头像与动物头像可在同一版战绩中共存，刷新后各座位编号保持不变',()=>{
 const store=storage(),a=open(store),g=result()
 const groups=[[0,1,2,3],[4,5,6,7],[8,9,10,11]]
 for(const [i,avatars] of groups.entries()){
  g.players.forEach((p,j)=>p.avatar=avatars[j])
  assert.equal(a.archiveSave(g,tape(i+1)).key,key(i+1))
 }
 const reopened=open(store)
 for(const [i,avatars] of groups.entries())
  assert.deepEqual(Array.from(reopened.archiveGet(key(i+1)).players,p=>p.avatar),avatars)
})

test('逐条跳过坏 JSON、非法座位或计分与错误帧，不影响其他战绩',()=>{
 const store=storage(),a=open(store),g=result()
 a.archiveSave(g,tape(1))
 const good=store.getItem(prefix+key(1))
 for(const damage of [
  r=>r.me=1,r=>r.players.pop(),r=>r.players[0].points='0',r=>r.players[0].name='<script>',
  r=>r.players[0].avatar=12,r=>r.players[0].avatar=-1,r=>r.players[0].avatar='11',r=>r.players[0].avatar=4.5,
  r=>r.players[1].winTile=0,r=>r.players[0].winTile=-1,r=>r.players[0].winTile=27,r=>r.players[0].winTile='0',
  r=>r.ledger[0].payers=[4],r=>r.ledger[0].winner=1,r=>r.ledger[0].amount={},
  r=>r.ledger[0].base='<b>',r=>r.rules.self='fake',r=>r.frames=[{}],r=>r.frames=[],
  r=>r.frames=Array(513).fill([0]),r=>r.ts='0',r=>r.key=key(3)
 ]){
  const row=JSON.parse(good)
  row.key=key(2)
  damage(row)
  store.setItem(prefix+key(2),JSON.stringify(row))
  assert.equal(a.archiveGet(key(2)),null,String(damage))
  assert.equal(a.archiveList().length,1)
 }
 store.setItem(prefix+key(2),'{')
 store.setItem(prefix+key(3),'x'.repeat(1600001))
 assert.equal(a.archiveList().length,1)
 assert.equal(a.archiveSave(g,tape(2)).key,key(2))
 a.archiveClear()
 assert.equal(a.archiveList().length,0)
 assert.ok(store.getItem(prefix+key(3)).length<20)
})

test('仅陪练展示难度和本人建议，越界步数或损坏说明不会破坏原复盘',()=>{
 const a=open(storage()),g=result(),notes=[[0,'缺万','缺筒','这门张数少。']]
 const practice={...g,solo:true,level:'hard',notes}
 const first=a.archiveSave(practice,tape(7))
 assert.equal(first.level,'hard')
 assert.deepEqual(structuredClone(a.archiveGet(first.key).notes),notes)
 assert.equal(a.archiveSave({...practice,solo:false},tape(8)).notes,undefined)
 for(const [i,bad] of [[[2,'缺万','缺筒','越界']],[[0,'<img>','缺筒','无效']],[[0,'缺万','缺筒',42]]].entries()){
  const record=a.archiveSave({...practice,notes:bad},tape(20+i))
  assert.equal(record.notes,undefined)
  assert.equal(record.frames.length,2)
 }
})

test('旧战绩默认一分底，新战绩保留底分和抢杠标记，不保存摊开的手牌',()=>{
 const store=storage(),a=open(store),g=result()
 const next=structuredClone(g)
 next.rules.basePoints=10
 next.ledger[0].rob=true
 const saved=a.archiveSave(next,tape(6))
 assert.equal(saved.rules.basePoints,10)
 assert.equal(saved.ledger[0].rob,true)
 assert(saved.players.every(p=>!('hand' in p)))
 const row=JSON.parse(store.getItem(prefix+key(6)))
 delete row.rules.basePoints
 store.setItem(prefix+key(6),JSON.stringify(row))
 assert.equal(open(store).archiveGet(key(6)).rules.basePoints,1)
})
