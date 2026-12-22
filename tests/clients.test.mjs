import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFileSync } from 'node:fs'
import {server} from '../server.mjs'
import {fixture} from './fixture.mjs'
import {listenLoopback} from './loopback.mjs'

// Lightweight DOM event harness. tests/browser.py separately tests browser layout.
function demoHarness(src,options={}) {
 const nodes=new Map(),events={},timers=new Map()
 let serial=0
 const node=k=>{if(!nodes.has(k))nodes.set(k,{style:{},innerHTML:'',textContent:''});return nodes.get(k)}
 const style={}
 node('.floor').getBoundingClientRect=options.measure
 const root={querySelector:node,addEventListener:(k,v)=>events[k]=v,insertAdjacentHTML(){},style:{setProperty:(k,v)=>style[k]=v},toggleAttribute:(k,v)=>style[k]=v}
 const context=vm.createContext({
  ...options,document:{getElementById:()=>root},setTimeout:(fn,n)=>{timers.set(++serial,{fn,n});return serial},clearTimeout:key=>timers.delete(key)
 })
 new vm.Script(src+'\n;globalThis.peek=()=>state;globalThis.dimensions=()=>cardLayout(state)').runInContext(context)
 function flush(){
   while(timers.size){
    const [k,{fn}]=[...timers.entries()].sort((a,b)=>a[1].n-b[1].n)[0]
    timers.delete(k);fn()
   }
 }
 const tap=dataset=>{
  const key=Object.keys(dataset)[0],val=dataset[key]
  const all=node('#desk').innerHTML+node('#overlay').innerHTML+node('#avatarOptions').innerHTML+node('.scenes').innerHTML
  assert(all.includes('data-'+key+'="'+val+'"'),'control missing '+val)
  events.click({target:{closest:()=>({dataset})}})
 }
 return {tap,flush,node,style,state:context.peek,layout:context.dimensions}
}
function readDemo(){
 const src=readFileSync(new URL('../public/app.js',import.meta.url),'utf8')
 return src.slice(0,src.indexOf('const demo=false'))+readFileSync(new URL('../demo.js',import.meta.url),'utf8')
}
test('从入座、同花色换牌到出牌、两次观战和续局',()=>{
 const js=readDemo()
 assert(!js.includes('fetch('))
 const {tap,flush,node,state,layout}=demoHarness(js)
 tap({ui:'wait'});tap({a:'准备'})
 tap({pick:'11'});tap({pick:'0'})
 assert.equal((node('#desk').innerHTML.match(/aria-pressed="true"/g)||[]).length,1)
 tap({ui:'resetSwap'})
 for(const i of [13,12,11])tap({pick:String(i)})
 tap({a:'换11,12,13'});flush();tap({a:'摇骰子'});flush()
 assert.equal(state().phase,'choose')
 tap({a:'缺2'});assert.equal(state().phase,'play')
 let k=layout().at(-1)
 assert.equal(k.t,16)
 tap({pick:String(k.i)});tap({ui:'undo'})
 tap({pick:String(k.i)});tap({pick:String(k.i)});flush()
 assert.equal(state().last.t,4)
 tap({a:'胡'});assert(state().players[0].won)
 assert.equal(state().actions.length,0)
 tap({ui:'step'});assert.equal(state().ledger.length,2)
 tap({ui:'step'});assert.equal(state().phase,'end')
 assert.equal(state().players.reduce((s,p)=>s+p.points,0),0)
 tap({ui:'device'})
 assert.equal((node('#overlay').innerHTML.match(/class="done"/g)||[]).length,7)
 tap({ui:'close'})
 tap({ui:'ledger'});assert(node('#overlay').innerHTML.includes('自摸'))
 tap({ui:'close'});tap({ui:'vote'});assert.equal(state().round,2)
 tap({ui:'kong'});tap({a:'杠'});tap({a:'自摸'})
 // 直杠 2 分，1 根 + 杠上花为 2 番，自摸加底，三家各付 5 分。
 assert.equal(state().ledger[0].kind,'直杠')
 assert.equal(state().ledger[1].name,'平胡·1根·杠上花')
 assert.equal(state().players.map(p=>p.points).join(','),'17,-7,-5,-5')
 tap({ui:'ask'});tap({a:'碰'})
 assert.equal(state().hand.length,11)
 tap({ui:'ask'});tap({a:'过'});assert.equal(state().turn,2)
})
test('所有同门三张组合和三种定缺均可走到结算，手牌热区不重叠',()=>{
 const {tap,flush,node,state,layout}=demoHarness(readDemo())
 tap({ui:'swap'})
 const h=state().hand
 let cases=0
 for(let a=0;a<h.length;a++)for(let b=a+1;b<h.length;b++)for(let c=b+1;c<h.length;c++){
  const ids=[a,b,c]
  if(new Set(ids.map(i=>Math.floor(h[i]/9))).size!==1)continue
  for(let suit=0;suit<3;suit++){
   tap({ui:'swap'});for(const i of ids)tap({pick:String(i)})
   tap({a:'换'+ids.join(',')});flush();tap({a:'摇骰子'});flush()
   tap({a:'缺'+suit})
   for(let n=0;state().phase!=='end';n++){
    assert(n<20)
    const g=state(),cards=layout()
    for(const [j,{x}] of cards.entries()){
     assert(x>=49.5&&x<=1550.5)
     if(j)assert(x-cards[j-1].x>=99)
    }
    if(g.actions.includes('胡'))tap({a:'胡'})
    else if(g.actions.includes('自摸'))tap({a:'自摸'})
    else if(g.turn!==0)tap({ui:'step'})
    else{
     const c=cards.findLast(v=>g.actions.includes('打'+v.t))
     assert(c)
     tap({pick:String(c.i)});tap({a:'打'+c.t})
    }
    flush()
   }
   assert.equal(state().ledger.length,3)
   assert.equal(state().players.reduce((a,p)=>a+p.points,0),0)
   cases++
  }
 }
 assert.equal(cases,93)
})

import {request} from 'node:http'
const proxyFetch=(path,options={})=>new Promise((ok,no)=>{
 const u=new URL(path)
 if(u.hostname!=='127.0.0.1')throw Error("Only local test")
 const req=request(u,{method:options.method||'GET',headers:{host:'mahjong.acgncards.com',origin:'https://mahjong.acgncards.com','x-real-ip':'192.0.2.24',...options.headers}},res=>{
  let data='';res.setEncoding('utf8')
  res.on('data',t=>data+=t)
  res.on('end',()=>ok({text:async()=>data,json:async()=>JSON.parse(data)}))
 })
 req.on('error',no);req.end(options.body)
})
for(const site of [false,true])test((site?'网站代理头':'本机 HTTP')+'与四套独立客户端，断线、凭据、续局',async()=>{
 const fetch=site?proxyFetch:globalThis.fetch
 const app=await listenLoopback(()=>server(fixture,()=>1,Date.now,site))
 const endpoint='http://127.0.0.1:'+app.address().port+'/api'
 try{
  const httpBase=endpoint.slice(0,-4)
 const page=await (await fetch(httpBase+'/')).text()
 assert(page.includes('id="jade"'))
 const src=await (await fetch(httpBase+page.match(/src="(.*?)"/)[1])).text()
 const css=await (await fetch(httpBase+page.match(/href="(.*?)"/)[1])).text()
 assert(css.includes('#jade .floor'));assert(src.includes('function render()'));assert(page.includes('class="fx"'))
 const storage=Array.from({length:4},()=>new Map())
 const open=(i,hash='')=>{
   const nodes=new Map(),ev={};let offline=false
   const node=k=>{
    if(k==='.fx')assert(page.includes('class="fx"'))
    if(!nodes.has(k))nodes.set(k,{innerHTML:'',style:{},value:''});return nodes.get(k)
   }
   const style={}
   const root={querySelector:node,addEventListener:(k,v)=>ev[k]=v,style:{setProperty:(k,v)=>style[k]=v},toggleAttribute:(k,v)=>style[k]=v}
   const [width,height]=[[1366,1024],[1180,820],[1024,768],[844,395.625]][i]
   node('.floor').getBoundingClientRect=()=>({width,height})
   class ResizeObserver{constructor(f){this.f=f}observe(){this.f()}}
   const document={getElementById:id=>{assert(page.includes('id="'+id+'"'));return root},addEventListener:(k,v)=>ev[k]=v}
   const location={hash,href:httpBase+'/'+hash,protocol:site?'https:':'http:',hostname:site?'mahjong.acgncards.com':'127.0.0.1',origin:site?'https://mahjong.acgncards.com':httpBase}
   const localStorage={getItem:k=>storage[i].get(k),setItem:(k,v)=>storage[i].set(k,v),removeItem:k=>storage[i].delete(k)}
   const context=vm.createContext({document,navigator:{},ResizeObserver,window:{},location,localStorage,crypto:globalThis.crypto,AbortSignal,setInterval(){},clearTimeout(){},setTimeout(){},history:{replaceState:(_,__,h)=>{const u=new URL(h,location.href);location.href=u.href;location.hash=u.hash}},fetch:(path,opts)=>{
    if(offline)return Promise.reject(new Error('test disconnect'))
    return fetch(httpBase+path,opts)
   }})
   new vm.Script(src+'\n;globalThis.read=()=>({state,busy});').runInContext(context)
   const wait=async()=>{
    for(let n=0;n<300&&context.read().busy;n++)await new Promise(r=>setTimeout(r,10))
    assert(!context.read().busy);return context.read().state
   }
   const trigger=async data=>{
     const k=Object.keys(data)[0]
     const v=data[k]
     if(k==='id')node('#'+v).onclick()
     else{
       assert((node('#desk').innerHTML+node('#overlay').innerHTML+node('#avatarOptions').innerHTML).includes('data-'+k+'="'+v+'"'),'not on screen: '+k+' '+v)
       ev.click({target:{closest:()=>({dataset:data})}})
     }
     return await wait()
   }
   return {node,trigger,wait,location,offline(v){offline=v},sync:()=>{ev.visibilitychange();return wait()}}
 }
 const clientsUI=[]
 for(let i=0;i<4;i++){
   const u=open(i,i%2===1?clientsUI[0].location.hash:'')
   clientsUI.push(u)
   assert(!u.node('#desk').innerHTML.includes('id="name"'))
   if(i===2)u.node('#code').value=clientsUI[0].location.hash.slice(1)
   await u.trigger({ui:'profile'})
   assert.match(u.node('#profileName').value,/^竹友[0-9]{2}$/)
   u.node('#profileName').value='竹'+i
   await u.trigger({ui:'avatar'+(i===2?3:i)})
   await u.trigger({ui:'saveProfile'})
   if(i===2)assert.equal(u.node('#code').value,clientsUI[0].location.hash.slice(1))
   if(!i)await u.trigger({id:'create'})
   const q=await u.trigger(i?{id:'join'}:{ui:'confirmRoom'})
   assert.equal(q.players[i].avatar,i===2?3:i)
   assert.equal(q.me,i)
   if(i===0){
    await u.trigger({ui:'invite'})
    assert(u.node('#overlay').innerHTML.includes(site?'扫码或打开邀请链接即可入座':'当前仅限本机'))
    assert.equal(u.node('#overlay').innerHTML.includes('class="qr"'),site)
    await u.trigger({ui:'close'})
   }
   if(i===1){
    await u.trigger({ui:'profile'})
    u.node('#profileName').value='竹0';await u.trigger({ui:'saveProfile'})
    assert(u.node('#profileHint').textContent.includes('同桌'))
    u.node('#profileName').value='新朋友'
    await u.trigger({ui:'avatar0'})
    const updated=await u.trigger({ui:'saveProfile'})
    assert.equal(updated.players[1].name,'新朋友')
    assert.equal((await clientsUI[0].sync()).players[1].avatar,0)
   }
   await u.trigger({a:'准备'})
 }
 const [a,b,c,d]=clientsUI
 for(const u of clientsUI){
   const s=await u.sync()
   assert.equal(s.phase,'swap')
   assert(u.node('#desk').innerHTML.includes('viewBox="0 0 1600 '+[1199,1112,1200,750][s.me]+'"'))
   assert(!s.players.some(q=>'hand'in q||'token'in q))
   assert(!('wall'in s))
   for(const pick of ['0','1','2'])await u.trigger({pick})
   if(u===a){
    await u.trigger({ui:'profile'})
    u.node('#profileName').value='红梅';await u.trigger({ui:'avatar11'})
    const refresh=u.sync()
    const updated=await u.trigger({ui:'saveProfile'})
    await refresh
    assert.equal(updated.version,s.version)
    assert.equal(updated.players[0].name,'红梅')
    assert.equal(updated.players[0].avatar,11)
    assert.equal(updated.hand.join(','),s.hand.join(','))
    assert.equal((u.node('#desk').innerHTML.match(/aria-pressed="true"/g)||[]).length,3)
    for(const other of [b,c,d]){
     const obs=await other.sync();assert.equal(obs.players[0].name,'红梅')
     assert(other.node('#desk').innerHTML.includes('p11 at'+(4-obs.me)+' banker'))
    }
   }
   await u.trigger({a:'换0,1,2'})
   if(u===a){
      const test=open(0,a.location.hash)
      const mine=await test.wait()
      assert.equal(mine.me,0);assert.equal(mine.offer.join(''),'012')
      const other=await b.sync()
      assert.equal(other.offer.length,0)
   }
 }
 await a.sync()
 await a.trigger({a:'摇骰子'})
 for(const u of clientsUI){
  await u.sync()
  await u.trigger({a:u===a?'缺1':'缺2'})
 }
 const st=await a.sync()
 a.offline(true);await a.sync();assert(a.node('.net').textContent.includes('重连'))
 a.offline(false);await a.sync();assert.equal(a.node('.net').textContent,'')
 const restored=open(0,a.location.hash)
 const after=await restored.wait()
 assert.equal(after.players[0].name,'红梅');assert.equal(after.players[0].avatar,11)
 assert.equal(after.me,0);assert.equal(st.hand.join(','),after.hand.join(','))
 const bad=async payload=>(await (await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:st.code,...payload})})).json()).error
 assert(await bad({op:'state',token:'0'.repeat(64)}))
 assert(await bad({op:'join',name:'竹0'}))
 assert(await bad({op:'join',name:'新客'}))
 assert(await bad({op:'act',token:storage[1].get('bamboo-'+st.code),version:st.version,action:'打0',me:0}))
 assert(await bad({op:'act',token:storage[0].get('bamboo-'+st.code),version:st.version-1,action:'打0'}))
 await restored.trigger({pick:String(after.hand.indexOf(0))})
 await b.trigger({ui:'profile'})
 b.node('#profileName').value='晴天';await b.trigger({ui:'avatar2'})
 await restored.trigger({a:'打0'})
 await b.sync()
 assert.equal(b.node('#profileName').value,'晴天')
 const saved=await b.trigger({ui:'saveProfile'})
 assert.equal(saved.players[1].name,'晴天');assert.equal(saved.phase,'ask')
 assert(saved.actions.includes('胡'))
 const win=await b.trigger({a:'胡'})
 assert.equal(win.actions.length,0)
 assert(b.node('#desk').innerHTML.includes('已胡 · 观战'))
 assert(await bad({op:'act',token:storage[1].get('bamboo-'+st.code),version:win.version,action:'自摸'}))
 await c.sync();await c.trigger({a:'自摸'});await b.sync();assert(b.node('#desk').innerHTML.includes('自摸'))
 await d.sync();await d.trigger({a:'自摸'})
 for(const u of [restored,b,c,d]){
   const end=await u.sync()
   assert(u.node('#desk').innerHTML.includes('本局结算'))
   assert.equal(end.players.map(p=>p.points).join(','),'-11,1,10,0')
 }
 const nextRoom=[restored,b,c,d]
 for(let i=0;i<3;i++){
  const current=await nextRoom[i].trigger({ui:'vote'})
  assert(current.players[i].again);assert.equal(current.phase,'end')
 }
 const no=await nextRoom[1].trigger({ui:'noVote'})
 assert(!no.players[1].again)
 await nextRoom[1].trigger({ui:'vote'})
 await d.trigger({ui:'vote'})
 for(const [i,u] of nextRoom.entries()){
  const q=await u.sync()
  assert.equal(q.players[1].name,'晴天');assert.equal(q.players[1].avatar,2)
  assert.equal(q.phase,'swap');assert.equal(q.round,2);assert.equal(q.me,i);assert(!q.players.some(p=>p.won||p.again||p.points!==0));assert.equal(q.log.length,0);assert.equal(q.ledger.length,0)
 }

 }finally{app.closeAllConnections();app.close()}
})

test('静音启动、独立音效音乐环境和本地声线，无系统朗读，关闭声音仍有视觉反馈',()=>{
 const js=readDemo()
 const live=readFileSync(new URL('../public/app.js',import.meta.url),'utf8')
 for(const code of [js,live])assert.doesNotMatch(code,/speechSynthesis|SpeechSynthesisUtterance|callSamples|sampleSound|川音试制|本机中文/i)
 let starts=0,pulse=null
 class Audio {
  constructor(){this.state='running';this.currentTime=0;this.sampleRate=24000;this.destination={}}
  createGain(){return {gain:{value:1,setValueAtTime(){},setTargetAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){}}}
  createBuffer(ch,n,r){const d=Array.from({length:ch},()=>new Float32Array(n));return {duration:n/r,getChannelData:i=>d[i]}}
  createBufferSource(){return {playbackRate:{value:1},connect(){},disconnect(){},start(){starts++},stop(){}}}
  createOscillator(){return {frequency:{value:0},connect(){},start(){starts++},stop(){}}}
 }
 const {tap,node,flush}=demoHarness(js,{
  AudioContext:Audio,setInterval(fn){pulse=fn;return 1},clearInterval(){pulse=null}
 })
 const go=ui=>tap({ui})
 go('audio')
 const menu=()=>node('#overlay').innerHTML
 assert.deepEqual([...menu().matchAll(/data-ui="([^"]+)"/g)].map(m=>m[1]),['close','sound','music','ambient','haptic','voice-off','voice-sichuan','voice-mandarin','softer','louder'])
 assert.match(menu(),/voice-off" aria-pressed="true"/)
 assert.match(menu(),/haptic" aria-pressed="false" disabled/)
 assert.equal(starts,0)
 go('sound');assert(starts>0)
 const count=starts
 go('music');assert(starts>count);assert.equal(typeof pulse,'function')
 go('softer');assert(menu().includes('60%'));go('louder');assert(menu().includes('65%'))
 go('music');assert.equal(pulse,null);go('close')
 go('wait');tap({a:'准备'})
 for(const i of [11,12,13])tap({pick:String(i)})
 tap({a:'换11,12,13'});flush();tap({a:'摇骰子'});flush();tap({a:'缺2'})
 assert.equal(node('.fx').textContent,'开局')
 tap({pick:'10'});tap({pick:'10'});flush();tap({a:'胡'})
 assert.equal(node('.fx').textContent,'胡')
 go('ask');tap({a:'碰'});assert.equal(node('.fx').textContent,'碰')
 go('kong');tap({a:'杠'});assert.equal(node('.fx').textContent,'杠')
 tap({a:'自摸'});assert.equal(node('.fx').textContent,'自摸')
 go('menu');go('audio');go('sound');go('close');go('close')
 const silent=starts
 go('ask');tap({a:'胡'});assert.equal(node('.fx').textContent,'胡')
 assert.equal(starts,silent)
 go('device');assert.doesNotMatch(menu(),/报牌|试听|川音/)
})

test('演示入口自选头像与昵称，切场景和刷新保留，取消和错误输入无副作用',()=>{
 const prefs=new Map()
 const start=()=>demoHarness(readDemo(),{localStorage:{getItem:k=>prefs.get(k),setItem:(k,v)=>prefs.set(k,v)}})
 const {tap,state,node}=start()
 const go=ui=>tap({ui})
 go('profile')
 assert.equal(node('#profileName').value,'阿竹')
 assert.equal((node('#avatarOptions').innerHTML.match(/class="avatarChoice"/g)||[]).length,12)
 for(const i of [3,1,0,4,5,6,7,8,9,10,11,2]){
  go('avatar'+i)
  const options=node('#avatarOptions').innerHTML
  assert.equal((options.match(/aria-pressed="true"/g)||[]).length,1)
  assert.match(options,new RegExp('data-ui="avatar'+i+'"[^>]*aria-pressed="true"'))
 }
 node('#profileName').value='  '
 go('saveProfile');assert(node('#profileHint').textContent.includes('1–10'))
 node('#profileName').value='  竹影_08  '
 go('saveProfile')
 assert(node('.profileTag').innerHTML.includes('竹影_08'))
 assert.equal(prefs.get('bamboo-avatar'),'2')
 go('wait');assert.equal(state().players[0].avatar,2)
 go('profile');node('#profileName').value='小满';go('saveProfile')
 assert(node('#profileHint').textContent.includes('同桌'))
 go('avatar0');go('close')
 assert.equal(state().players[0].name,'竹影_08');assert.equal(state().players[0].avatar,2)
 go('swap');tap({pick:'11'});go('menu');go('profile');go('avatar10');go('saveProfile')
 assert(node('#desk').innerHTML.includes('portrait p10 at0 banker'))
 assert.equal((node('#desk').innerHTML.match(/ banker/g)||[]).length,1)
 assert.equal((node('#desk').innerHTML.match(/aria-pressed="true"/g)||[]).length,1)
 go('ask');tap({a:'胡'});go('profile');node('#profileName').value='观棋';go('saveProfile')
 assert(state().log.at(-1).startsWith('观棋 胡了'))
 go('step');go('step');go('ledger');assert(node('#overlay').innerHTML.includes('观棋'))
 const again=start()
 again.tap({ui:'wait'})
 assert.equal(again.state().players[0].name,'观棋');assert.equal(again.state().players[0].avatar,10)
 prefs.set('bamboo-avatar','12');prefs.set('bamboo-nick','<img>')
 const reset=start();reset.tap({ui:'play'})
 assert.equal(reset.state().players[0].name,'阿竹');assert.equal(reset.state().players[0].avatar,0)
})
test('演示不允许浏览器存储时仍可在本次试玩使用昵称，避免固定示例重名',()=>{
 const {tap,node,state}=demoHarness(readDemo(),{localStorage:{getItem(){throw Error()},setItem(){throw Error()}}})
 tap({ui:'profile'});node('#profileName').value='小满';tap({ui:'avatar1'});tap({ui:'saveProfile'})
 tap({ui:'ask'});assert.equal(state().players[0].name,'小满')
 assert.equal(new Set(state().players.map(p=>p.name)).size,4)
 assert.equal(state().players[1].avatar,state().players[0].avatar)
 assert(state().log.at(-1).startsWith('小满乙 打出'))
})

test('iPad 和 iPhone 横屏切换时手牌、头像及响应按钮始终对齐，选牌不丢',()=>{
 let width=844,height=844*750/1600,resize
 const {tap,node,state,layout,style}=demoHarness(readDemo(),{
  measure:()=>({width,height}),ResizeObserver:class{constructor(fn){resize=fn}observe(){}}
 })
 tap({ui:'swap'});tap({pick:'11'})
 const initial=state().hand.join(',')
 for(const [w,h] of [[1024,768],[1133,744],[1180,820],[1194,834],[1366,1024],[1376,1032],[1024,634],[820,642],[844,395.625],[667,312.65625]]){
  width=w;height=Math.min(w*.75,h);resize()
  const mark=node('#desk').innerHTML
  const H=+mark.match(/viewBox="0 0 1600 (\d+)"/)[1]
  assert(Math.abs(H*w/1600-height)<.51, w+' × '+h+' '+H)
  assert.equal(state().hand.join(','),initial)
  assert.equal((mark.match(/aria-pressed="true"/g)||[]).length,1)
  const cards=layout()
  assert.equal(cards.length,14)
  const sy=parseFloat(style['--seat0'])*H/100
  const step=parseFloat(style['--step'])*16
  const lift=parseFloat(style['--lift'])*16
  const base=parseFloat(style['--hit-base'])*16
  const target=parseFloat(style['--hit-size'])*16
  const heightOfFace=H>=1060?152:H<=830?139:139+Math.round(13*(H-830)/230)
  const half=heightOfFace/2
  const topCard=H-31.5-heightOfFace-lift
  assert.equal(lift,22)
  assert.equal(target,heightOfFace+21.5)
  assert(Math.abs(sy+45-topCard+7.5)<.01,'reserve the exposed edge above a selected tile')
  assert(step>=99&&step<=107)
  if(H>=1060)assert.equal(step,107)
  for(const row of cards){
   const raised=row.i===11?lift:0,y=row.y-raised
   assert(y-half>=H-base-target-raised&&y+half<=H-base)
   assert(row.x>=step*.5&&row.x<=1600-step*.5)
   if(w>=820)assert(step*w/1600>44)
  }
  assert.equal(style['data-roomy'],H>750)
 }
 tap({ui:'profile'});node('#profileName').value='横屏'
 width=1366;height=960;resize()
 assert.equal(node('#profileName').value,'横屏')
 tap({ui:'avatar1'});tap({ui:'saveProfile'})
 assert.equal(state().players[0].name,'横屏')
 tap({ui:'ask'})
 assert(node('#desk').innerHTML.includes('data-a="胡"'))
})

test('放大牌河只显示四家的桌面牌，暗杠不显示牌值，记录可返回',()=>{
 const {tap,node,state}=demoHarness(readDemo())
 const go=ui=>tap({ui})
 go('play')
 const g=state()
 g.players[1].meld=[{kind:'暗杠'},{kind:'碰',t:3}]
 go('book');go('river')
 const p=node('#overlay').innerHTML
 assert.equal((p.match(/class="publicRow"/g)||[]).length,4)
 assert.equal((p.match(/<svg /g)||[]).length,g.players.reduce((n,q)=>n+q.river.length,0))
 assert.equal((p.match(/class="newest"/g)||[]).length,1)
 assert.match(p,/暗杠　碰 4万/)
 assert(!p.includes('undefined'))
 go('river1')
 const big=node('#overlay').innerHTML
 assert.equal((big.match(/class="publicRow"/g)||[]).length,1)
 assert.equal((big.match(/<svg /g)||[]).length,g.players[1].river.length)
 assert.match(big,/下家 · 小满/)
 assert.match(big,/暗杠　碰 4万/)
 go('river')
 go('close');assert(node('#overlay').innerHTML.includes('牌局记录'))
 go('close');assert.equal(node('#overlay').innerHTML,'')
})
test('万字统一为轮廓路径，低高度和刘海场景保留全部手牌，桌心和弃牌不相交',()=>{
 const js=readDemo(),src=js.slice(0,js.indexOf('const demo=true'))
 const root={querySelector(){return {style:{}}},addEventListener(){}}
 const context=vm.createContext({document:{getElementById:()=>root}})
 new vm.Script(src+`
 globalThis.paths=tiles()
 globalThis.gestures=threshold
 globalThis.geometryFor=(height,inset,n)=>{
  tableH=height;padL=padR=inset
  return {arena:arena(),upperSeat:seatY(2)+seatRadius(),hand:handMetrics(),rivers:[0,1,2,3].map(d=>riverGrid(d,n))}
 }
 globalThis.actionsAt=(list)=>actionRow({actions:list})
 `).runInContext(context)
 for(let i=0;i<9;i++){
  const asset=context.paths.split('<g id="z'+i+'">')[1].split('<g id="z'+(i+1)+'">')[0]
  assert(!asset.includes('<text'))
  assert((asset.match(/<path/g)||[]).length>=2)
 }
 const ok=context.gestures
 assert.equal(ok(8,-55,80),true)
 for(const [x,y] of [[0,-20],[-70,-65],[20,-24],[100,-32],[0,50]])assert.equal(ok(x,y,80),false)
 const choices=context.actionsAt(['暗杠0','暗杠1','暗杠2','自摸','打3'])
 assert(choices.includes('data-ui="chooseKong"'))
 assert(choices.includes('data-a="自摸"'))
 assert(!choices.includes('data-a="暗杠'))
 for(let h=380;h<=1280;h+=12)for(const inset of [0,88,118])for(const n of [1,7,12,18,27]){
   const {arena:a,upperSeat,hand,rivers}=context.geometryFor(h,inset,n)
   assert(14*hand.step+30<=1600-2*inset)
   for(const [d,p] of rivers.entries()){
    const {u,cols,rows,x0,first}=p
    assert(u>0&&cols*rows>=n)
    const x1=x0-u/2,x2=x1+Math.min(cols,n)*u
    if(d===3||d===1){
     assert(d===3?x2<545:x1>1055)
     assert(first-u*.61>=upperSeat+8)
     assert(first+(rows-1)*u*1.22+u*.61<=a.bottom-83)
    }else{
     assert(x1>=548-.01&&x2<=1052+.01)
     assert(d===2?first+u*.61<=a.mid-a.hubH/2-14:first-u*.61>=a.mid+a.hubH/2+14)
    }
   }
 }
})

test('点相同牌时从实际选中的那一张出牌，重新选择和取消不提前发送',()=>{
 const {tap,state,style,node}=demoHarness(readDemo())
 tap({ui:'play'})
 const before=state().hand.slice()
 tap({pick:'3'})
 assert.deepEqual(state().hand,before)
 assert(node('#desk').innerHTML.includes('tileLift'))
 tap({ui:'undo'})
 assert(node('#desk').innerHTML.includes('tileSettle'))
 tap({pick:'4'})
 tap({pick:'4'})
 assert.equal(state().hand.length,13)
 assert.equal(state().players[0].river.at(-1),before[4])
 assert.match(style['--throw-x'],/px$/)
 assert.match(style['--throw-y'],/px$/)
})

function openThemes(client,current){
 client.tap({ui:'theme'})
 const html=client.node('#overlay').innerHTML
 assert.match(html,/\bthemePicker\b/)
 const options=html.match(/<button\b[^>]*data-ui="look-[^"]+"[^>]*>/g)||[]
 assert.deepEqual(options.map(tag=>tag.match(/data-ui="look-([^"]+)"/)[1]).sort(),['coast','jade','moon','pals','silk'])
 const selected=options.filter(tag=>tag.includes('aria-pressed="true"'))
 assert.equal(selected.length,1)
 assert(selected[0].includes('data-ui="look-'+current+'"'))
}
test('换桌保留手牌、选牌、轮次和房间号，记住上次风格',()=>{
 const storage=new Map(),localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}
 const x=demoHarness(readDemo(),{localStorage})
 x.tap({ui:'swap'})
 x.tap({pick:'11'})
 x.tap({pick:'12'})
 const before=JSON.stringify(x.state())
 x.tap({ui:'menu'})
 openThemes(x,'moon')
 for(const skin of ['silk','jade','moon','pals','coast']){
  x.tap({ui:'look-'+skin})
  assert.match(x.node('#overlay').innerHTML,/\bmenuBox\b/)
  assert.equal(JSON.stringify(x.state()),before)
  assert.equal(storage.get('zhuli-look'),skin)
  assert.equal((x.node('#desk').innerHTML.match(/aria-pressed="true"/g)||[]).length,2)
  openThemes(x,skin)
 }
 x.tap({ui:'close'})
 assert.match(x.node('#overlay').innerHTML,/\bmenuBox\b/)
 assert.equal(storage.get('zhuli-look'),'coast')
 x.tap({ui:'close'})
 x.tap({pick:'13'})
 x.tap({a:'换11,12,13'})
 x.flush()
 assert.equal(x.state().phase,'swap')
 assert(!x.state().dice)
 x.tap({a:'摇骰子'})
 assert.equal(x.state().phase,'choose')
 const y=demoHarness(readDemo(),{localStorage})
 openThemes(y,'coast')
})
test('五款桌面各自安排四家弃牌，左右手牌有透视或仅保留张数',()=>{
 const source=readDemo().split('const demo=true')[0]
 const root={querySelector:()=>({style:{}}),addEventListener(){}}
 const c=vm.createContext({document:{getElementById:()=>root}})
 new vm.Script(source+`
 globalThis.view=(look,h,s,n,d)=>{
  skin=look;tableH=h;padL=padR=s
  return {cards:riverPositions(d,n),side:showRail(),z:arena()}
 }
 `).runInContext(c)
 for(const theme of ['jade','moon','silk','pals','coast'])for(const [h,s] of [[400,108],[500,112],[610,102],[696,0],[762,0],[1120,0],[1240,0]]){
  for(const n of [1,6,7,11,14,19,28,45])for(const d of [0,1,2,3]){
   const {cards,side,z}=c.view(theme,h,s,n,d)
   assert.equal(cards.length,n)
   if(theme==='moon'||h<570)assert(!side)
   for(let i=0;i<n;i++){
    const a=cards[i]
    assert(a.u>0)
    assert.equal(a.angle,theme==='silk'?[0,-90,180,90][d]:0)
    if(theme!=='silk'&&d%2&&i===1)assert(a.cy===cards[0].cy&&a.cx>cards[0].cx)
    const w=a.u*(Math.abs(a.angle)===90?1.195:.973)
    const height=a.u*(Math.abs(a.angle)===90?.973:1.195)
    assert(a.cx>=w/2&&a.cx<=1600-w/2&&a.cy>=height/2&&a.cy<=z.bottom-height/2)
    for(const b of cards.slice(i+1))assert(Math.abs(a.cx-b.cx)>=w||Math.abs(a.cy-b.cy)>=height)
   }
  }
 }
})

test('演示直达链接只选择示例，非法参数不会改偏好或进入好友房',()=>{
 const store=new Map([['zhuli-look','jade']])
 const options={URLSearchParams,localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}}
 const sample=demoHarness(readDemo(),{...options,location:{search:'?table=silk&scene=play'}})
 assert.equal(sample.state().phase,'play')
 assert.equal(sample.node('.scenes').hidden,true)
 assert.equal(store.get('zhuli-look'),'jade')
 sample.tap({ui:'toggleScenes'})
 assert.equal(sample.node('.scenes').hidden,false)
 const unknown=demoHarness(readDemo(),{...options,location:{search:'?table=__proto__&scene=constructor'}})
 assert.equal(unknown.state(),null)
 openThemes(unknown,'jade')
 assert.equal(store.size,1)
})
