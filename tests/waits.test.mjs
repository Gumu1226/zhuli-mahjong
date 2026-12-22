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
 for(const a of ['准备','换0,1,2','缺2'])for(const {i} of g.players)move(i,!i&&a==='缺2'?'缺1':a)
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
  assert.equal(result.hand.length,14)
  // 牌墙剩余部分随机。丙若恰好摸到听张，即使预览打掉它，
  // 这张牌也已经公开给自己，剩余可摸数要减一。
  const drawn=result.hand[13]
  const name=(drawn%9+1)+'万筒条'[Math.floor(drawn/9)]
  const remaining=after.map(mark=>{
   const [face,n]=mark.split('×')
   return face===name?face+'×'+(Number(n)-1):mark
  }).filter(mark=>!mark.endsWith('×0'))
  assert.deepEqual(waits(result,13),remaining)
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
