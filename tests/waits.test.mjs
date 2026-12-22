import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {act,project,roomRules} from '../game.mjs'
import {robFixture} from './fixture.mjs'

const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8')
const clientWaits=vm.runInNewContext(app.slice(0,app.indexOf('let readerSeat'))+';waits',{
 document:{getElementById(){}}
})
const waits=(view,idx)=>Array.from(clientWaits(view,idx))

function beforeKong(){
 const g={phase:'wait',rules:roomRules(),wall:[],log:[],players:Array.from('甲乙丙丁',
  (name,i)=>({name,i,hand:[],river:[],meld:[],points:0}))}
 const move=(i,a)=>act(g,g.players[i],a,robFixture,()=>1)
 for(const a of ['准备','换0,1,2'])for(const {i} of g.players)move(i,a)
 move(0,'摇骰子')
 for(const {i} of g.players)move(i,i?'缺2':'缺1')
 for(const [i,a] of [[0,'打0'],[1,'碰'],[2,'过'],[3,'过'],[1,'打14'],[2,'打26'],[3,'打25'],[0,'打15']])move(i,a)
 return {move,view:i=>project(g,g.players[i])}
}

for(const reply of ['过','胡'])test('抢杠待决及末家选择'+reply+'后，第四张均已公开',()=>{
 const {move,view}=beforeKong()
 const before=waits(view(2))
 assert(before.includes('1万×1'))
 const after=before.filter(mark=>mark!=='1万×1')
 assert(after.length>0)
 move(1,'补杠0')
 assert(view(2).actions.includes('胡'))
 assert.deepEqual(waits(view(2)),after)
 move(2,'过')
 assert(view(2).rob&&view(2).responded)
 assert.deepEqual(waits(view(2)),after)
 move(3,reply)
 const result=view(2),owner=result.players[1]
 assert(!result.rob)
 if(reply==='胡'){
  assert.equal(owner.river.at(-1),0)
  // 丁单独抢杠胡，丁的下家甲摸牌，丙的听牌不变。
  assert.equal(result.turn,0)
  assert.equal(view(0).hand.at(-1),18)
  assert.equal(result.hand.length,13)
  assert.deepEqual(waits(result),after)
 }else{
  assert.equal(owner.meld[0].kind,'补杠')
  assert.deepEqual(waits(result),after)
 }
})

test('已有一家抢杠胡，另一家待回应时仍扣除第四张',()=>{
 const {move,view}=beforeKong()
 move(1,'补杠0')
 move(2,'胡')
 assert(view(2).rob&&view(2).responded)
 assert.deepEqual(waits(view(2)),['4万×3','7万×3'])
 assert(view(3).actions.includes('胡'))
 assert(!waits(view(3)).includes('1万×1'))
 assert(!view(2).watchHands)
 const left=view(1).left
 move(3,'胡')
 const owner=view(1)
 assert.equal(owner.turn,1)
 assert.equal(owner.left,left-1)
 assert.equal(owner.hand.at(-1),18)
 assert.deepEqual(owner.actions,['打18'])
 assert.deepEqual(owner.players.map(p=>p.winTile),[undefined,undefined,0,0])
 for(const i of [0,1,2,3]){
  const s=view(i)
  assert(s.players.every(p=>!('hand' in p)))
  if(i>=2)assert.deepEqual(s.watchHands[1].hand,owner.hand)
  else assert(!s.watchHands)
 }
 move(1,'打18')
 move(0,'胡')
 for(const i of [0,1,2,3]){
  const s=view(i)
  assert.equal(s.phase,'end')
  assert.equal(s.left,left-1)
  assert.equal(s.nextDealer,1)
  assert(!s.watchHands)
  assert.deepEqual(s.players.map(p=>p.hand),[0,1,2,3].map(j=>view(j).hand))
  assert.deepEqual(s.players[1].meld,[{kind:'碰',t:0}])
 }
})

test('他家自摸亮出最后一张五万后，听牌不再显示五万，点炮多响不重复扣牌',()=>{
 const g={phase:'play',turn:1,wall:[10,15],rules:roomRules(),log:[],players:Array.from('甲乙丙丁',
  (name,i)=>({name,i,missing:2,points:0,river:[],meld:[],hand:[]}))}
 const [me,winner,c,d]=g.players
 me.hand=[0,0,0,9,9,9,12,12,12,15,15,15,4]
 winner.hand=[5,6,7,7,7,8,8,8,10,10,10,11,11,4]
 c.river=[4];d.river=[4]
 assert.deepEqual(waits(project(g,me)),['5万×1'])
 act(g,winner,'自摸')
 const view=project(g,me)
 assert.equal(view.players[1].winTile,4)
 assert.deepEqual(waits(view),[])
 const shared=structuredClone(view)
 shared.ledger=[1,2].map(winner=>({kind:'胡牌',winner,self:false,payers:[3]}))
 for(const i of [1,2])Object.assign(shared.players[i],{won:'丁点炮',winTile:4})
 assert.deepEqual(waits(shared),['5万×1'])
})

test('选牌预览仍扣除拟打的牌，普通出牌只扣一次，其他人的暗牌不计',()=>{
 const g={me:0,hand:[0,0,1,2,3,4,5,6,9,10,11,12,13,14],players:[
  {missing:2,river:[],meld:[]},{river:[],meld:[{kind:'暗杠'}]}
 ]}
 const preview=waits(g,0)
 assert(preview.includes('1万×2'))
 g.hand.shift()
 g.players[0].river.push(0)
 g.last={i:0,t:0}
 assert.deepEqual(waits(g),preview)
 g.players[1].hand=[0]
 g.players[1].meld=[{kind:'暗杠',t:0}]
 assert.deepEqual(waits(g),preview)
})
