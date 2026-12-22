import test from 'node:test'
import assert from 'node:assert/strict'
import {webcrypto} from 'node:crypto'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {server} from '../server.mjs'
import {fixture} from './fixture.mjs'
import {listenLoopback} from './loopback.mjs'

const client=new vm.Script(readFileSync(new URL('../public/app.js',import.meta.url),'utf8'))

async function localTable(t){
 const app=await listenLoopback(()=>server(fixture,()=>1))
 t.after(()=>{app.closeAllConnections();app.close()})
 const origin='http://127.0.0.1:'+app.address().port
 async function request(body,expectedError){
  const r=await fetch(origin+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  const data=await r.json()
  assert.equal(data.error,expectedError)
  return data
 }
 const storage=new Map([['bamboo-avatar','2']])
 function open(code=''){
  const location=new URL(origin+'/'+(code?'#'+code:''))
  const history={replaceState:(_,__,url)=>{location.href=new URL(url,location).href}}
  const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)}
  const nodes=new Map(),events={},pending=[]
  const node=k=>{
   if(!nodes.has(k))nodes.set(k,{innerHTML:'',style:{},value:''})
   return nodes.get(k)
  }
  const root={querySelector:node,addEventListener:(k,v)=>events[k]=v,style:{setProperty(){}},toggleAttribute(){}}
  const listeners=[]
  const document={getElementById:()=>root,hidden:false,addEventListener:(k,v)=>{if(k==='visibilitychange')listeners.push(v)}}
  function sync(hidden=false){
   document.hidden=hidden
   for(const fn of listeners)fn()
  }
  // Hold foreground fetches until explicitly delivered. Timers never start a background poll.
  client.runInNewContext({document,window:{crypto:webcrypto},crypto:webcrypto,location,history,localStorage,
   navigator:{},AbortController,setTimeout(){},clearTimeout(){},
   fetch:(path,opts)=>new Promise((resolve,reject)=>pending.push({path,body:JSON.parse(opts.body),resolve,reject}))
  })
  async function deliver(op,lose=false,expectedError){
   assert.deepEqual(pending.map(p=>p.body.op),[op])
   const {path,body,resolve,reject}=pending.shift()
   assert.equal(path,'/api')
   const data=await request(body,expectedError)
   if(lose)reject(new TypeError('response lost'))
   else resolve({json:async()=>structuredClone(data)})
   await new Promise(ok=>setImmediate(ok))
   return data
  }
  function tap(dataset){
   const [k,v]=Object.entries(dataset)[0]
   const html=node('#desk').innerHTML+node('#overlay').innerHTML+node('#avatarOptions').innerHTML
   assert(html.includes('data-'+k+'="'+v+'"'),'找不到按钮 '+v)
   events.click({target:{closest:()=>({dataset})}})
  }
  function join(code){
   node('#code').value=code
   node('#code').oninput()
   node('#join').onclick()
  }
  return {node,tap,join,location,deliver,pending,sync,escape:()=>events.keydown({key:'Escape'})}
 }
 return {open,request,storage}
}

test('回座 A 未完成时点加入 B，房号、地址和后续同步仍指向 A',async t=>{
 const {open,storage,request}=await localTable(t)
 const a=await request({op:'create',name:'甲'}),b=await request({op:'create',name:'乙'})
 storage.set('bamboo-'+a.code,a.token)
 const page=open(a.code)
 page.join(b.code)
 await page.deliver('state')
 assert(page.node('#desk').innerHTML.includes('好友房 · '+a.code))
 assert.equal(page.location.hash,'#'+a.code)
 page.sync()
 assert.equal(page.pending[0].body.code,a.code)
 assert(page.pending[0].body.token===a.token)
 await page.deliver('state')
})

for(const mode of ['next','restart','queued'])test({
 next:'另一页续局后，换三张选择和旧托管确认框不能带到下一局',
 restart:'另一页原班重开后，同为第 1 局也要清理旧托管确认框',
 queued:'回前台同步中确认托管，旧请求不能套用新场次的版本号',
}[mode],async t=>{
 const {open,storage,request}=await localTable(t)
 const a=await request({op:'create',name:'东',rules:{rounds:mode==='next'?4:1}})
 const players=[a],seats=[0,1,2,3]
 for(const name of '南西北')players.push(await request({op:'join',code:a.code,name}))
 async function cmd(i,op,data){
  const {code,token}=players[i]
  const {version}=await request({op:'state',code,token})
  return request({op,code,token,version,...data})
 }
 const act=(i,action)=>cmd(i,'act',{action})
 for(const i of seats)await act(i,'准备')
 storage.set('bamboo-'+a.code,a.token)
 const page=open(a.code)
 await page.deliver('state')
 for(const pick of ['4','5','13'])page.tap({pick})
 assert.ok(page.node('#desk').innerHTML.includes('data-a="换4,5,13"'))
 page.tap({ui:'menu'})
 page.tap({ui:'trust'})
 assert.ok(page.node('#overlay').innerHTML.includes('data-ui="trustRound"'))
 page.sync(true)
 // A second tab plays through the hand and confirms the new deal.
 for(const i of seats)await act(i,'换0,1,2')
 await act(0,'摇骰子')
 for(const i of seats)await act(i,i?'缺2':'缺1')
 await act(0,'打0')
 await act(1,'胡')
 await act(2,'自摸')
 await act(3,'自摸')
 if(mode==='next'){
  for(const i of seats)await cmd(i,'vote',{yes:true})
 }else{
  const {ballot}=await cmd(0,'proposal',{order:{kind:'restart'}})
  for(const i of [1,2,3])await cmd(i,'decision',{order:{yes:true,id:ballot.id}})
 }
 page.sync()
 if(mode==='queued')page.tap({ui:'trustRound'})
 const resumed=await page.deliver('state')
 assert.equal(resumed.phase,'swap')
 assert.equal(resumed.round,mode==='next'?2:1)
 assert.equal(page.pending.length,0)
 assert.ok(!page.node('#overlay').innerHTML.includes('data-ui="trustRound"'))
 assert.ok(!page.node('#desk').innerHTML.includes('data-a="换4,5,13"'))
 page.tap({ui:'menu'})
 page.tap({ui:'trust'})
 page.tap({ui:'trustRound'})
 assert.equal((await page.deliver('trust')).players[0].trust,'round')
})

const cases=[
 ['版本相同只出一次','send'],
 ['版本已变不出牌','changed'],
 ['同步失败不补打','offline'],
 ['退回后台不补打','hidden'],
 ['同步结束前切后台又切回不补打','resume'],
 ['出牌回包丢失不重发','lost']
]
for(const [title,mode] of cases)test('回前台同步中再点已选手牌，'+title,async t=>{
 const {open,storage,request}=await localTable(t)
 const a=await request({op:'create',name:'东'}),players=[a]
 for(const name of '南西北')players.push(await request({op:'join',code:a.code,name}))
 async function act({code,token},action){
  const {version}=await request({op:'state',code,token})
  return request({op:'act',code,token,version,action})
 }
 for(const step of ['准备','换0,1,2'])for(const p of players)await act(p,step)
 await act(a,'摇骰子')
 for(const p of players)await act(p,p===a?'缺1':'缺2')
 storage.set('bamboo-'+a.code,a.token)
 const page=open(a.code)
 const before=await page.deliver('state')
 const pick=String(before.hand.indexOf(0))
 page.tap({pick})
 assert.match(page.node('#desk').innerHTML,new RegExp('data-pick="'+pick+'"[^>]*aria-pressed="true"'))
 page.sync()
 page.tap({pick})
 if(mode==='changed')await act(a,'打0') // 同一座位在另一页先出牌
 if(mode==='hidden'||mode==='resume')page.sync(true)
 if(mode==='resume')page.sync()
 const after=await page.deliver('state',mode==='offline')
 assert.equal(after.version!==before.version,mode==='changed')
 const lost=mode==='lost'
 if(mode==='send'||lost){
  assert.equal(page.pending[0]?.body.action,'打0')
  assert.equal(page.pending[0].body.version,before.version)
  page.tap({pick}) // 出牌回包前继续点按
  const result=await page.deliver('act',lost)
  assert.deepEqual(result.players[0].river,[0])
  if(lost)page.tap({pick})
 }
 assert.equal(page.pending.length,0)
 if(lost||mode==='offline'||mode==='hidden'||mode==='resume'){
  page.sync()
  const restored=await page.deliver('state')
  assert.deepEqual(restored.players[0].river,lost?[0]:[])
  assert.equal(page.pending.length,0)
 }
})

for(const op of ['create','join'])test((op==='create'?'建房':'加入')+'回包丢失，重试和刷新复用请求标识，离桌后换新',async t=>{
 const {open,storage,request}=await localTable(t)
 const code=op==='join'?(await request({op:'create',name:'房主'})).code:''
 let page=open(code)
 function enter(){
  if(code)page.join(code)
  else{
   if(!page.node('#overlay').innerHTML)page.node('#create').onclick()
   page.tap({ui:'confirmRoom'})
  }
  return page.pending[0]?.body.requestId
 }
 const id=enter()
 assert(enter()===id) // 首个响应未到时连点也只能有一个请求
 const first=await page.deliver(op,true)
 assert(/^[a-f0-9]{64}$/.test(id),'缺少有效的请求标识')
 assert(enter()===id)
 await page.deliver(op,true)
 page=open(code)
 assert(enter()===id)
 const seat=await page.deliver(op)
 assert.equal(seat.code,first.code)
 assert.equal(seat.players.length,first.players.length)
 assert(seat.token===first.token&&storage.get('bamboo-'+seat.code)===first.token)
 assert.equal(page.location.hash,'#'+seat.code)
 assert(![...storage.values()].some(value=>value.includes(id)))
 assert(!page.node('#desk').innerHTML.includes(id))
 page.tap({ui:'leaveConfirm'})
 page.tap({ui:'leave'})
 assert((await page.deliver('leave')).leftRoom)
 const next=enter()
 assert(/^[a-f0-9]{64}$/.test(next)&&next!==id)
 const fresh=await page.deliver(op)
 assert(fresh.token!==seat.token)
})

test('自选房规建房回包丢失，刷新后仍按未确认的设置重试',async t=>{
 const {open}=await localTable(t)
 const page=open()
 page.node('#create').onclick()
 for(const ui of ['cfg-rounds-3','cfg-basePoints-1','cfg-cap-2','cfg-page-1','cfg-kong','confirmRoom'])page.tap({ui})
 const {rules,requestId}=page.pending[0].body
 assert.equal(rules.rounds,16)
 assert.equal(rules.basePoints,5)
 assert.equal(rules.cap,5)
 assert.equal(rules.kong,false)
 const first=await page.deliver('create',true)
 const reload=open()
 reload.node('#create').onclick()
 assert(reload.node('#overlay').innerHTML.includes('16 局累计 · 5 番封顶'))
 reload.tap({ui:'confirmRoom'})
 assert.deepEqual(reload.pending[0].body.rules,rules)
 assert(reload.pending[0].body.requestId===requestId)
 const retry=await reload.deliver('create')
 assert(retry.code===first.code&&retry.token===first.token)
})

test('旧版建房回包丢失，默认底分重试恢复原桌，改底分才另建',async t=>{
 const {open,storage}=await localTable(t)
 const slot='zhuli-pending-create'
 const page=open()
 page.node('#create').onclick()
 page.tap({ui:'cfg-cap-2'})
 page.tap({ui:'confirmRoom'})
 const old=JSON.parse(storage.get(slot))
 delete old.input.rules.basePoints
 delete page.pending[0].body.rules.basePoints
 storage.set(slot,JSON.stringify(old))
 const first=await page.deliver('create',true)
 const reload=open()
 reload.node('#create').onclick()
 reload.tap({ui:'confirmRoom'})
 assert.equal(reload.pending[0].body.requestId,old.id)
 const retry=await reload.deliver('create',true)
 assert.equal(retry.code,first.code)
 assert.equal(retry.token,first.token)
 assert.equal(retry.rules.basePoints,1)
 reload.tap({ui:'cfg-basePoints-2'})
 reload.tap({ui:'confirmRoom'})
 assert.notEqual(reload.pending[0].body.requestId,old.id)
 const other=await reload.deliver('create')
 assert.equal(other.rules.basePoints,10)
 assert.notEqual(other.code,first.code)
})

function editLobby(page,name,avatar){
 page.tap({ui:'profile'})
 if(name)page.node('#profileName').value=name
 if(avatar!=null)page.tap({ui:'avatar'+avatar})
 page.tap({ui:'saveProfile'})
}

for(const name of ['小竹',null])test('加入丢回包后修改'+(name?'昵称':'头像')+'，重试恢复原座并同步新资料',async t=>{
 const {open,storage,request}=await localTable(t)
 storage.set('bamboo-guest','竹友12')
 const {code}=await request({op:'create',name:'竹友12'})
 const page=open(code)
 page.join(code)
 const original=page.pending[0].body
 const first=await page.deliver('join',true)
 assert.equal(first.players[first.me].name,'竹友13')
 editLobby(page,name,name?null:11)
 const retry=open(code)
 retry.join(code)
 assert(retry.pending[0].body.requestId===original.requestId)
 await retry.deliver('join',false,'入座请求不匹配')
 assert.deepEqual(retry.pending[0].body,original)
 const seat=await retry.deliver('join')
 assert(seat.token===first.token&&storage.get('bamboo-'+code)===first.token)
 assert.equal(seat.players.length,2)
 if(name)assert.equal(storage.get('bamboo-nick'),name)
 else assert.equal(storage.get('bamboo-avatar'),'11')
 const updated=await retry.deliver('profile')
 assert.equal(updated.players[updated.me].name,name||'竹友13')
 assert.equal(updated.players[updated.me].avatar,name?2:11)
 assert.equal(updated.players.length,2)
 assert.equal(retry.pending.length,0)
})

test('首个加入未送达，改名重试被受理后又丢回包，刷新后仍能恢复同一席',async t=>{
 const {open,request,storage}=await localTable(t)
 const {code}=await request({op:'create',name:'同名'})
 const page=open(code)
 editLobby(page,'同名')
 page.join(code)
 const {body,reject}=page.pending.shift()
 reject(new TypeError('offline'))
 await new Promise(ok=>setImmediate(ok))
 editLobby(page,'新名字')
 page.join(code)
 assert(page.pending[0].body.requestId===body.requestId)
 const first=await page.deliver('join',true)
 assert.equal(first.players[first.me].name,'新名字')
 editLobby(page,'后来改名',1)
 const retry=open(code)
 retry.join(code)
 const seat=await retry.deliver('join')
 assert(first.token===seat.token&&storage.get('bamboo-'+code)===first.token)
 const updated=await retry.deliver('profile')
 assert.equal(updated.players.length,2)
 assert.equal(updated.players[updated.me].name,'后来改名')
 assert.equal(updated.players[updated.me].avatar,1)
})

test('被移除后另一页已补位，旧页迟到的凭据失效响应不清除新座位和最近房间',async t=>{
 const {open,request,storage}=await localTable(t)
 const {code,token}=await request({op:'create',name:'房主'})
 const old=open(code)
 old.join(code)
 const first=await old.deliver('join')
 const current=open(code)
 const seat=await current.deliver('state')
 assert.equal(seat.me,first.me)
 old.sync()
 assert(old.pending[0].body.token===first.token)
 await request({op:'manage',code,token,version:seat.version,
  order:{kind:'remove',target:seat.me,name:seat.players[seat.me].name}})
 current.sync()
 await current.deliver('state',false,'座位凭据无效')
 assert.equal(current.location.hash,'')
 assert(!storage.has('bamboo-'+code)&&!storage.has('recent'))
 current.join(code)
 const replacement=await current.deliver('join')
 assert(replacement.token&&replacement.token!==first.token)
 assert.equal(replacement.me,first.me)
 await old.deliver('state',false,'座位凭据无效')
 assert(storage.get('bamboo-'+code)===replacement.token)
 assert.equal(storage.get('recent'),code)
 current.sync()
 assert(current.pending[0].body.token===replacement.token)
 assert.equal((await current.deliver('state')).me,replacement.me)
})

for(const mode of ['点击取消','按 Escape','切到后台再返回'])test('前台同步期间确认移除后'+mode+'，同步完成不再移除',async t=>{
 const {open,request,storage}=await localTable(t)
 const {code,token}=await request({op:'create',name:'房主'})
 await request({op:'join',code,name:'南'})
 storage.set('bamboo-'+code,token)
 const page=open(code)
 const before=await page.deliver('state')
 page.tap({ui:'manageRoom'})
 page.tap({ui:'remove-1'})
 page.sync(true)
 page.sync()
 page.tap({ui:'confirmManage'})
 if(mode==='点击取消')page.tap({ui:'close'})
 else if(mode==='按 Escape')page.escape()
 else{page.sync(true);page.sync()}
 const after=await page.deliver('state')
 assert.equal(after.version,before.version)
 assert.deepEqual(page.pending.map(p=>p.body.op),[])
})

test('保存未改动的资料排队时收到解散投票，保存回包后仍可表态',async t=>{
 const {open,request,storage}=await localTable(t)
 const host=await request({op:'create',name:'东'}),{code}=host
 const players=[host]
 for(const name of '南西北')players.push(await request({op:'join',code,name}))
 for(const {token} of players){
  const {version}=await request({op:'state',code,token})
  await request({op:'act',code,token,version,action:'准备'})
 }
 storage.set('bamboo-'+code,players[1].token)
 const page=open(code)
 const before=await page.deliver('state')
 page.tap({ui:'menu'})
 page.tap({ui:'profile'})
 page.sync()
 page.tap({ui:'saveProfile'})
 assert.equal(page.node('#profileName').disabled,true)
 const {ballot}=await request({op:'proposal',code,token:host.token,version:before.version,order:{kind:'dissolve'}})
 const voting=await page.deliver('state')
 assert.equal(voting.ballot.id,ballot.id)
 const checkBallot=()=>{
  const panel=page.node('#overlay')
  assert.equal(panel.hidden,false)
  assert.match(panel.innerHTML,/data-ui="approveBallot"/)
  assert.match(panel.innerHTML,/data-ui="rejectBallot"/)
 }
 checkBallot()
 if(page.pending.length){
  const saved=await page.deliver('profile')
  assert.equal(saved.profileVersion,before.profileVersion)
  assert.equal(saved.ballot.id,ballot.id)
  checkBallot()
 }
 page.tap({ui:'rejectBallot'})
 assert.deepEqual(page.pending[0].body.order,{id:ballot.id,yes:false})
 assert.equal((await page.deliver('decision')).ballot,undefined)
})
