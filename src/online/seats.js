let queued=null,code=location.hash.slice(1),busy=false,awaiting=false
if(!/^[1-9]\d{7}$/.test(code))code=''
const key=(room=code)=>'bamboo-'+room
const token=room=>stored(key(room))
// An unacknowledged entry can be repeated after a lost response or a reload.
// Treat the random ID like a seat credential. Never put it in a link or a view.
function pendingEntry(slot){
 let entry
 try{entry=JSON.parse(stored(slot))}catch{}
 if(entry&&typeof entry.id==='string'&&/^[0-9a-f]{64}$/.test(entry.id)&&Date.now()-entry.time<21600000)return entry
}
function entryAttempt(op,room,name,avatar,autoNick,rules){
 const slot='zhuli-pending-'+(op==='create'?'create':room)
 const input={name,avatar,autoNick,rules}
 let entry=pendingEntry(slot)
 // An older client may already have created a 1-point room and lost its reply.
 // Restore the new key in the same order as loadRoom before comparing inputs.
 if(op==='create'&&entry?.input?.rules&&entry.input.rules.basePoints===undefined)
  entry.input.rules={...defaultRoom,...entry.input.rules}
 if(!entry?.input||op==='create'&&JSON.stringify(entry.input)!==JSON.stringify(input)){
  const bytes=crypto.getRandomValues(new Uint8Array(32))
  const id=Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('')
  entry={id,input,time:Date.now()}
  localStorage.setItem(slot,JSON.stringify(entry))
 }
 // Reuse the same ID across profile edits. If the original join never arrived,
 // the server will accept today's profile. If it did, only the original input
 // can recover the seat. Persist both before sending in case this reply is lost too.
 const candidates=[entry.input]
 if(op==='join'){
  if(entry.alternate)candidates.unshift(entry.alternate)
  else if(JSON.stringify(entry.input)!==JSON.stringify(input)){
   entry.alternate=input
   localStorage.setItem(slot,JSON.stringify(entry))
   candidates.unshift(input)
  }
 }
 return {id:entry.id,candidates,finish(){
  // A different tab may have started another entry since we sent this one.
  try{if(JSON.parse(stored(slot))?.id===entry.id)localStorage.removeItem(slot)}catch{}
 }}
}
function lockLobby(lock){
 for(const el of root.querySelectorAll?.('#code,#join,#create,[data-ui="ai"],#resume button,.profileTag,[data-ui="confirmRoom"]')||[])el.disabled=lock
}
function connection(down){
 if(broken===down)return
 broken=down
 if(down){skipEffects=true;table3D?.sync()}
 paintConnection(down)
 if(!down)toast('已重新连接')
}
const link=()=>location.origin+'/#'+state.code
function inviteView(){
 const url=link()
 const local=['127.0.0.1','localhost','[::1]'].includes(location.hostname)
 const hint=local?'当前仅限本机。用局域网入口才能让手机加入。':location.protocol==='https:'?'扫码或打开邀请链接即可入座':'同一 Wi-Fi 下扫码或打开邀请链接'
 return '<div class="invitation">'+(local?'':qrImage(url))+'<div><div>房间码</div>'+'<button data-ui="copyCode" class="codeCopy" aria-label="复制房间码 '+state.code+'" title="复制房间码"><b>'+state.code+'</b>'+symbol('M8 8h12v13H8ZM4 16H3V3h12v1')+'</button>'+'<small>'+hint+'</small><div class="navrow">'+btn('copy','复制链接','hot')+(navigator.share&&!local?btn('share','分享'):'')+'</div></div></div>'
}
function change(id){
 if(id==='home'){location.href='/';return}
 if(id==='copy'||id==='copyCode'){
  const text=id==='copy'?link():state.code
  const what=id==='copy'?'邀请链接':'房间码'
  if(navigator.clipboard)navigator.clipboard.writeText(text).then(()=>toast(what+'已复制'),()=>prompt('长按复制'+what,text))
  else prompt('长按复制'+what,text)
 }else if(id==='share'&&navigator.share)navigator.share({title:'竹里川麻',text:'血战到底 · 房间 '+state.code,url:link()}).catch(()=>{})
 else if(id==='vote'||id==='noVote')api('vote',id==='vote')
 else if(id==='leave')api('leave')
}
function send(action){
 if(state?.solo)return advanceTraining(action)
 api('act',action)
}
function home(){bookOrigin='';pop('');state=null;picks=[];selected=undefined;lobby()}
// A second tab can rejoin after removal while an old long poll is in flight.
// Never use the new credential to act from an old view or delete its seat.
let seatedToken=null
function forget(room=code,expected=seatedToken){
 try{
  if(token(room)===expected){
   localStorage.removeItem(key(room))
   if(stored('recent')===room)localStorage.removeItem('recent')
  }
 }catch{}
 seatedToken=null;notice=undefined
 history.replaceState(null,'',use3D?'/?view=3d':'/')
 code='';awaiting=false;connection(false);home()
}
let notice, watcher=null, retryTimer, faults=0
