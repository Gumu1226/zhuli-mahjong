import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import test from 'node:test'
import assert from 'node:assert/strict'
const {awardSheet,profitBreakdown}=runInNewContext(readFileSync('src/ui/result.js','utf8')+'\n;({awardSheet,profitBreakdown})',
 {skin:'moon',demo:false,tint:()=>({title:'月下锦鲤'}),signed:n=>n>0?'+'+n:String(n)})
const data=()=>({
 round:4,phase:'end',final:true,rules:{cumulative:true,rounds:4},me:2,token:'no-exposure',code:'81542716',hand:[9,10,11],
 players:['半山听雨','微风','白露','青竹'].map((name,i)=>({
  name,points:[13,-1,-13,1][i],total:[41,-32,41,-50][i],won:i===0?'白露点炮 · 清一色 +13':''})),
 history:[{ledger:[{kind:'胡牌',winner:1,payers:[0,2,3],amount:6,self:true,name:'七对'}]}],
 ledger:[{kind:'胡牌',winner:0,payers:[2],amount:13,self:false,name:'清一色'}]
})
test('战报按实际积分决定并列名次，公开江湖称呼与房内凭据不进入匿名图片',()=>{
 const g=data(),card=awardSheet(g)
 assert.deepEqual(Array.from(card.rows,r=>r.rank),[1,1,3,4])
 assert.deepEqual(Array.from(card.rows,r=>r.seat),[0,2,1,3])
 assert.deepEqual(Array.from(card.rows,r=>r.name),['对家','我','上家','下家'])
 assert.ok(card.highlight.includes('七对 +18'))
 for(const keyword of [...g.players.map(p=>p.name),g.code,g.token,'hand','river','actions'])assert(!JSON.stringify(card).includes(keyword))
 const publicSheet=awardSheet(g,true)
 assert.equal(publicSheet.rows[0].name,'半山听雨')
 assert(!JSON.stringify(publicSheet).includes(g.code))
 assert.equal(g.players[1].name,'微风')
})
test('每局独立的多局房不产生总排名或累计，单局房可以按本局排名',()=>{
 const g=data()
 g.rules.cumulative=false
 let card=awardSheet(g)
 assert.equal(card.ranked,false)
 assert.ok(card.rows.every((row,i)=>row.total===null&&row.seat===i))
 assert.ok(card.highlight.includes('清一色 +13'))
 g.round=g.rules.rounds=1
 card=awardSheet(g)
 assert.equal(card.ranked,true)
 assert.deepEqual(Array.from(card.rows,r=>r.points),[13,1,-1,-13])
})
test('收支分类计算实付和实收，包含杠分、呼叫转移、退税与流局',()=>{
 const g=data()
 g.ledger.push({kind:'补杠',winner:2,payers:[0,1,3],amount:1,transferred:true},
  {kind:'呼叫转移',winner:0,payers:[2],amount:3},{kind:'退税',winner:2,payers:[3],amount:2},
  {kind:'查大叫',winner:1,payers:[3],amount:6})
 const receipt=profitBreakdown(g)
 assert.match(receipt,/胡牌<b[^>]*>-13</)
 assert.match(receipt,/杠分<b[^>]*>\+3</)
 assert.match(receipt,/其他<b[^>]*>-1</)
 g.ledger=[]
 g.history=[]
 assert.equal(awardSheet(g).highlight,'本局无分数变动')
})
