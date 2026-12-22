import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'

const model=vm.runInNewContext(['client/events.js','gl/director.js'].map(name=>
 readFileSync(new URL('../src/'+name,import.meta.url),'utf8')).join('\n')+
 '\n;({eventSnapshot,tableTransition,turnFilm,filmFlight,filmFloor})',
 {picks:[1,3,7],tableH:745,clamp:(x,a,b)=>Math.min(b,Math.max(a,x))})
const {eventSnapshot,tableTransition,turnFilm,filmFlight,filmFloor}=model
const game=()=>({code:'12345678',round:1,version:17,me:2,phase:'swap',
 log:[],ledger:[],players:[0,1,2,3].map(()=>({meld:[]}))})

test('首局、续局、投影断层、牌局重连和改名不应混淆',()=>{
 const g=game()
 assert.equal(tableTransition(g,null,false),null)
 assert.equal(tableTransition(g,null,true).type,'deal')
 assert.equal(tableTransition(g,null,true,true),null)
 const snap=eventSnapshot(g)
 g.phase='choose';g.direction=3
 assert.deepEqual([...tableTransition(g,snap,false).offer],[1,3,7])
 for(const change of [{round:2},{code:'12345679'},{version:19},{me:3}])
  assert.equal(tableTransition({...g,...change},snap,false),null)
 g.phase='play'
 assert.equal(tableTransition(g,snap,false),null)
 g.players[1].won='庄家点炮'
 g.players[0].won='庄家点炮'
 const event=tableTransition(g,snap,false)
 assert.equal(event.winners.length,2)
 assert.deepEqual(Array.from(event.winners,p=>p.d),[2,3])
 const next=eventSnapshot(g)
 g.players[1].won='改过名的庄家点炮'
 assert.equal(tableTransition(g,next,false),null)
})

test('暗杠覆盖、补杠和自摸只使用投影可见数据',()=>{
 const g=game()
 g.phase='play'
 let snap=eventSnapshot(g)
 g.players[3].meld.push({kind:'暗杠'})
 const event=tableTransition(g,snap)
 assert.equal(event.t,undefined)
 assert.equal(event.kind,'暗杠')
 assert.equal(event.d,1)
 g.players[3].meld.push({kind:'碰',t:6})
 snap=eventSnapshot(g)
 g.players[3].meld[1].kind='补杠'
 assert.equal(tableTransition(g,snap).j,1)
 snap=eventSnapshot(g)
 g.players[2].won='自摸'
 g.ledger.push({kind:'胡牌',winner:2,self:true})
 assert.equal(tableTransition(g,snap).winners[0].self,true)
})

test('开局逐帧保持 108 张实体，散牌和砌墙不显示任何花色',()=>{
 const to=new Map()
 for(let j=0;j<108;j++){
  const hand=j<14
  to.set(hand?'h'+j:'w'+Math.floor(j/2)+'.'+j%2,[(j-60)*10,200,36,90,hand?0:Math.PI,0,0,hand?j:-1,0,0])
 }
 const film=turnFilm({type:'deal'},null,{pieces:to})
 const names=new Set()
 for(let t=0;t<film.duration;t+=8){
  const poses=[]
  const phase=film.frame(poses,t)
  names.add(phase)
  assert.equal(poses.length,108)
  for(const a of poses){
   assert.ok(a.every(Number.isFinite))
   if(phase!=='deal')assert.equal(a[7],-1)
   assert.ok(a[2]+.001>=filmFloor(a))
  }
 }
 assert.deepEqual([...names],['shuffle','build','deal'])
})

test('不同翻角的换牌与归位不能穿入桌面，原始姿态保持不变',()=>{
 for(const angle of [0,Math.PI/2,Math.PI])for(const tilt of [-.3,.2,Math.PI]){
  const a=Object.freeze([10,-20,67,89,angle,.05,.5,-1,0,0])
  const b=Object.freeze([70,34,71,80,tilt,0,-1.8,13,0,0])
  for(let n=0;n<=100;n++){
   const p=filmFlight(a,b,n/100,26,-24)
   assert.ok(filmFloor(p)<=p[2]+.001)
  }
  assert.equal(filmFlight(a,b,-.1),a)
  assert.equal(filmFlight(a,b,1.1),b)
 }
})

test('矮屏收起侧家手牌，只有看得见的赢家才播放推牌',()=>{
 const to=[0,0,18,38,0,0,0,-1,0,0]
 const next={pieces:new Map([['b2.0',to]])}
 const prior={items:new Map([['b2.0',{to}]])}
 const win=dirs=>turnFilm({type:'win',winners:dirs.map(d=>({d}))},prior,next)
 assert.equal(win([1,3]),null)
 assert.deepEqual([...win([1,2,3]).hide],['b2.0'])
})

test('局部画布区分首帧、相同姿态、大面积变化和单牌移动',()=>{
 const damage=vm.runInNewContext(readFileSync(new URL('../src/gl/damage.js',import.meta.url),'utf8')+
   '\n;tileDamage',{tableH:750,glDistance:2500,glCos:.58,glSin:.81})
 const tiles=Array.from({length:65},(_,i)=>[i-32,17,15,38,0,0,0,i%27,0,0])
 assert.equal(damage(null,tiles),null)
 assert.equal(damage(tiles,tiles.slice().reverse()),false)
 assert.equal(damage(tiles,[]),null)
 const next=tiles.slice()
 next[2]=[130,115,...next[2].slice(2)]
 for(const box of Object.values(damage(tiles,next))){
  assert.ok(box.every(Number.isFinite))
  assert.ok(box[0]<box[2]&&box[1]<box[3])
 }
})
