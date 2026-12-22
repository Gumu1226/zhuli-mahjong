function stopWatch(){
 clearTimeout(retryTimer)
 if(watcher){const w=watcher;watcher=null;w.abort?.()}
}
function watchAgain(){
 clearTimeout(retryTimer)
 if(training||(!state&&!awaiting)||document.hidden||busy||watcher)return
 const pause=broken?Math.min(5000,650*2**Math.min(3,faults)):notice?45:850
 retryTimer=setTimeout(()=>api('state',undefined,true),pause)
}
async function api(op,action,watch=false,room=state?.code||awaiting||code) {
 if(training||state?.solo)return
 if(watch&&(busy||watcher||document.hidden))return
 if(!watch)stopWatch()
 if(busy){
  if(state&&['act','vote','leave','profile',...adminOps].includes(op)&&busy==='state'&&!queued){
    queued={op,action,version:state.version,inputVersion:state.inputVersion,code:state.code,
     round:state.round,matchStart:state.matchStart,me:state.me}
    root.toggleAttribute('data-sending',true)
    if(op==='profile')profileBusy(true)
  }else if(op==='profile')profileError('正在同步牌局，请稍后保存')
  return
 }
 const fresh=op==='create'||op==='join'
 const edit=op==='profile'
 const credential=fresh?undefined:seatedToken||token(room)
 const replaced=()=>{
  if(fresh||credential===token(room))return false
  forget(room,credential)
  toast('本浏览器的座位已变化，请重新回桌')
  return true
 }
 if(replaced())return
 const autoNick=fresh&&!savedNick
 const name=fresh?profileName():edit?action.name:undefined
 const avatar=fresh?savedAvatar:edit?action.avatar:undefined
 const rules=op==='create'?action:undefined
 const entering=!state&&!watch
 let attempt
 if(fresh){
  try{
   localStorage.setItem(autoNick?'bamboo-guest':'bamboo-nick',name)
   attempt=entryAttempt(op,room,name,avatar,autoNick,rules)
  }catch{return toast('浏览器不能保存座位，请允许本站存储')}
  awaiting=false
 }
 if(entering)lockLobby(true)
 if(edit)profileBusy(true)
 const controller=globalThis.AbortController?new AbortController():{}
 if(watch)watcher=controller
 else busy=op
 if(adminOps.includes(op))markAdminBusy(true)
 const timer=controller.abort?setTimeout(()=>controller.abort(),watch?8200:6500):null
 if(op!=='state'||entering)root.toggleAttribute('data-sending',true)
 let done=false
 try{
  const sent=Date.now(),longPoll=watch&&state&&!broken&&notice
  const post=profile=>fetch('/api',{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({op,rules,requestId:attempt?.id,waitFor:watch&&state&&!broken?notice:undefined,
    code:op==='create'?undefined:room,name:profile.name,avatar:profile.avatar,autoNick:profile.autoNick||undefined,profileVersion:edit?action.profileVersion:undefined,token:credential,
    action:op==='act'?action:undefined,yes:op==='vote'?action:undefined,version:state?.version,
    order:adminOps.includes(op)?action:undefined,seenReplay:state?.code===room?receivedReplay?.id:undefined}),
   signal:controller.signal||globalThis.AbortSignal?.timeout?.(6500)
  })
  let profile=attempt?.candidates.shift()||{name,avatar,autoNick}
  let r=await post(profile),data=await r.json()
  if(data.error==='入座请求不匹配'&&attempt?.candidates.length){
   profile=attempt.candidates.shift()
   r=await post(profile)
   data=await r.json()
  }
  if(watch&&watcher!==controller)return
  if(replaced())return
  notice=Number(r.headers?.get?.('X-Table-Seq'))||undefined
  connection(false);awaiting=false;faults=0
  const held=r.headers?.get?.('X-Table-Held')
  if(!longPoll||held!=null)recordSignal(Date.now()-sent,Number(held)||0)
  if(data.error){
   const reason=r.headers?.get?.('X-Table-Exit')
   if(op==='state'&&/过期|不存在|凭据无效|已解散/.test(data.error))forget(room,credential)
   if(attempt&&/入座请求已过期|房间不存在|昵称已占用|房间已满/.test(data.error))attempt.finish()
   if(op==='trust')notice=undefined
   if(edit)profileError(data.error)
   else if(op==='join'&&data.error.startsWith('昵称已占用')){
    pop('profile')
    profileError('同桌已有人用这个昵称，请改名后再点加入')
   }else toast(reason==='dissolved'?'全员同意，房间已解散':reason==='removed'||
    data.error.includes('房主已移除')?'房主已移除该座位，仍可重新加入':data.error)
   return
  }
  if(data.leftRoom){forget(room,credential);toast(data.dissolved?'全员同意，房间已解散':'已离开房间');return}
  if(op!=='create'&&data.code!==room)throw Error('房间号不一致')
  if(data.token){
   if(op==='create')persist('zhuli-room-rules',JSON.stringify(data.rules))
   localStorage.setItem(key(data.code),data.token);persist('recent',data.code)
   seatedToken=data.token
   attempt?.finish()
   delete data.token
  }
  if(!state){
   code=data.code
   seatedToken??=credential
   pop('')
   history.replaceState(null,'',(use3D?'/?view=3d#':'/#')+code)
  }
  if(!state||edit||state.profileVersion!==data.profileVersion){
   const me=data.players[data.me]
   // Save the seat first. Apply lobby changes through the regular versioned
   // profile endpoint, respecting automatic names and newer edits in other tabs.
   const wantedName=autoNick?me.name:name,wantedAvatar=avatar??me.avatar
   if(op==='join'&&data.profileVersion===0&&(wantedName!==me.name||wantedAvatar!==me.avatar)){
    queued={op:'profile',code:data.code,me:data.me,action:{name:wantedName,avatar:wantedAvatar,profileVersion:0}}
   }else rememberProfile(me.name,me.avatar,data.autoNick)
  }
  if(edit){if(layer==='profile')pop('');toast('资料已保存')}
  rememberReplay(data)
  // A foreground refresh consumes the silent frame even when no one
  // moved. Otherwise it would suppress the very next live discard.
  if((skipEffects&&!document.hidden)||(data.ballot&&layer!=='ballot')||JSON.stringify(state)!==JSON.stringify(data)){
   if((state?.inputVersion??state?.version)!==(data.inputVersion??data.version))selected=undefined
   if(data.phase==='swap'&&(!sameHand(state,data)||state?.phase!=='swap'))picks=[]
   const old=state
   state=data
   adminSync(old,data,op,Number(r.headers?.get?.('X-Table-Now')))
   render()
  }
  done=true
 }catch(e){
  if(watch&&watcher!==controller)return
  faults++
  if(state||op==='state'){
   awaiting=room;connection(true)
   if(edit)profileError('网络中断，重连后请检查资料')
   if(op==='trust')toast('未收到确认，请重连后查看托管状态')
  }else toast('未收到入座确认，请检查网络后重试')
 }finally{
  clearTimeout(timer)
  if(watch){
   if(watcher===controller){watcher=null;watchAgain()}
   return
  }
  busy=false
  if(adminOps.includes(op))markAdminBusy(false)
  if(entering)lockLobby(false)
  if(op==='act'){
   clearPending()
   if(!done)launched=null
  }
  root.toggleAttribute('data-sending',false)
  const n=queued;queued=null
  if(edit)profileBusy(false)
  const sameSeat=n&&state&&n.code===state.code&&n.me===state.me
  const stillLegal=sameSeat&&!n.cancelled&&sameHand(n,state)&&
   (n.op==='trust'?n.action.revision===(state.trustRevision??0):
    n.op==='act'||n.op==='vote'?(n.inputVersion??n.version)===(state.inputVersion??state.version):
    n.version===state.version)&&
   (n.op!=='act'||state.actions.includes(n.action))
  if(done&&sameSeat&&(n.op==='profile'||stillLegal&&!document.hidden&&!broken))api(n.op,n.action)
  else if(n?.op==='profile'){profileBusy(false);profileError('牌桌连接已变更，请重新确认')}
  else if(n&&state){
   launched=null
   clearPending()
   if(done&&!n.cancelled)toast('牌局已更新，请重新选择')
  }
  watchAgain()
 }
}
try{
 const p=JSON.parse(stored('bamboo-prefs')||'{}')
 hints=p.hints!==false;sortOn=p.sortOn!==false
 const val=Number(stored('bamboo-volume')??65)
 volume=Number.isFinite(val)?Math.max(0,Math.min(val,100)):65
}catch{}
loadLook()
home()
watchTable()
if(code&&token())api('state')
else resumeTraining()
window.onhashchange=()=>location.reload()
const sync=()=>{
 if(training)return
 if(document.hidden){suspend();return}
 if(state||awaiting)api('state')
}
function suspend(){
 if(training)return
 skipEffects=true
 table3D?.sync()
 stopWatch()
 if(queued?.op==='act'||queued?.op==='vote'||adminOps.includes(queued?.op))queued.cancelled=true
}
window.addEventListener?.('pagehide',suspend)
document.addEventListener('visibilitychange',sync)
window.addEventListener?.('pageshow',sync)
window.addEventListener?.('online',sync)
window.addEventListener?.('offline',()=>{if(state&&!state.solo){stopWatch();connection(true);watchAgain()}})
