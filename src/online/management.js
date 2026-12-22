let confirmation=null,ballotTimer=null,ballotEnds=0
const adminOps=['manage','proposal','decision','trust']
const adminLayers=['manager','confirmManage','confirmProposal','ballot','trustPrompt']
const adminClick=id=>['trust','trustRound','takeBack','stopTrust','manageRoom','confirmManage','dissolve','restart','confirmProposal','approveBallot','rejectBallot','retry'].includes(id)||/^(transfer|remove)-[0-3]$/.test(id)
function markAdminBusy(lock){
 for(const button of root.querySelectorAll?.('.adminBox [data-ui=close],.adminBox .navrow [data-ui]')||[])button.disabled=lock
}
function adminDismiss(){
 if(adminOps.includes(busy))return false
 if(adminOps.includes(queued?.op))queued.cancelled=true
 return true
}
function trustSetting(g){
 const p=g.players[g.me]
 return p.trust?btn('stopTrust','取消托管'):!p.won&&['swap','choose','play','ask'].includes(g.phase)?btn('trust','托管'):''
}
function sameHand(a,b){
 return a?.code===b.code&&a.me===b.me&&a.round===b.round&&a.matchStart===b.matchStart
}
function currentTrustPrompt(g){
 return confirmation&&sameHand(confirmation,g)&&confirmation.revision===(g.trustRevision??0)&&
  !g.ballot&&!g.players[g.me].trust&&!!trustSetting(g)
}
function adminAction(id){
 if(id==='retry'){
  if(!busy&&(state||awaiting)){faults=0;api('state')}
  return
 }
 if(broken)return toast('正在重连，请稍候')
 if(busy&&busy!=='state'||queued)return
 const g=state
 if(!g)return
 const mine=g.players[g.me]
 if(id==='trust'&&trustSetting(g)&&!mine.trust){
  confirmation={code:g.code,me:g.me,round:g.round,matchStart:g.matchStart,revision:g.trustRevision??0}
  bookOrigin='menu'
  return pop('trustPrompt')
 }
 if((id==='takeBack'||id==='stopTrust')&&mine.trust||id==='trustRound'&&layer==='trustPrompt'&&currentTrustPrompt(g)){
  return api('trust',{mode:mine.trust?'off':'round',round:g.round,revision:g.trustRevision??0})
 }
 if(id==='manageRoom'&&g.phase==='wait'&&g.host===g.me)return pop('manager')
 if(layer==='manager'&&/^(transfer|remove)-[0-3]$/.test(id)){
  const [kind,index]=id.split('-'),target=+index
  confirmation={version:g.version,order:{kind,target,name:g.players[target].name}}
  bookOrigin='manager'
  return pop('confirmManage')
 }
 if(id==='dissolve'||id==='restart'){
  confirmation={version:g.version,order:{kind:id}}
  bookOrigin=layer==='menu'?'menu':''
  return pop('confirmProposal')
 }
 if(id===layer&&confirmation){
  if(g.version!==confirmation.version){
   bookOrigin='';pop('')
   return toast('牌桌已变化，请重新确认')
  }
  return api(id==='confirmManage'?'manage':'proposal',confirmation.order)
 }
 if(g.ballot&&layer==='ballot'&&['approveBallot','rejectBallot'].includes(id)){
  return api('decision',{id:g.ballot.id,yes:id==='approveBallot'})
 }
}
function adminDialog(panel,k){
 const g=state
 let title,body
 const close=btn('close',k==='manager'?'返回':'取消')
 if(k==='trustPrompt'){
  if(!g||!currentTrustPrompt(g)){bookOrigin='';return pop('')}
  title='开启本局托管？'
  body='<div class="orderText">由中级 AI 代你换牌、定缺、出牌和碰杠胡，坐庄时也会摇骰子。看到「托管中」后就可以关掉网页。</div>'+
   '<small>随时回桌接管。本局结束自动解除，下一局等你本人确认。</small>'+
   '<div class="navrow">'+btn('trustRound','确认托管本局','hot')+'</div>'
 }else if(k==='manager'){
  if(g?.phase!=='wait'||g.host!==g.me)return pop('')
  title='房间管理'
  const rows=g.players.map((q,i)=>{
   const control=(action,text,disabled)=>'<button data-ui="'+action+'-'+i+'"'+(disabled?' disabled':'')+'>'+text+'</button>'
   const status=!q.online?'离线':q.ready?'已准备':'未准备'
   const buttons=i===g.me?'<b>房主</b>':control('transfer','转交',!q.online)+control('remove','移除',q.online&&q.ready)
   return '<div class="managerSeat">'+portrait(q.avatar??i)+'<span>'+safe(q.name)+(i===g.me?'（我）':'')+'</span><small>'+status+'</small>'+buttons+'</div>'
  }).join('')
  body='<div class="seatTools">'+rows+'</div><small>开局前可移除未准备或离线的玩家。房主离线满 60 秒后，房主将转给最早入座的在线玩家。</small>'
 }else if(k==='ballot'){
  if(!g?.ballot)return pop('')
  const b=g.ballot,open=b.kind==='restart',voted=b.votes[g.me]
  title=open?'原班重开':'解散房间'
  const count=b.votes.filter(Boolean).length
  const rows=g.players.map((q,i)=>'<div class="voter">'+portrait(q.avatar??i)+
    '<span>'+safe(q.name)+'</span><small class="'+(b.votes[i]?'voted':'')+'">'+
    (b.votes[i]?i===b.caller?'已发起':'已同意':q.online?'待表态':'离线')+'</small></div>').join('')
  body='<div class="ballotSummary">'+safe(g.players[b.caller].name)+' 发起　·　'+count+'/4 同意</div>'+
   '<div class="votes">'+rows+'</div><small>'+(open?'沿用房规和座位，分数归零。':'解散后无法回桌，未完成的本局不计分。')+
    '一人拒绝或超时将保留原桌。</small><div class="navrow">'+btn('rejectBallot',voted?'撤回并保留原桌':'不同意')+
    (voted?'<button disabled>已同意</button>':btn('approveBallot',open?'同意重开':'同意解散','hot'))+'</div>'
 }else{
  if(!confirmation||!g||g.version!==confirmation.version)return pop('')
  const {kind,target,name}=confirmation.order
  if(k==='confirmManage'){
   const q=g.players[target]
   if(!q||q.name!==name||g.host!==g.me||g.phase!=='wait'||(kind==='remove'?q.ready&&q.online:!q.online)){
    bookOrigin='';toast('座位状态已变化，请重新选择')
    return pop('manager')
   }
  }
  const copy={
   remove:['移除玩家？','移除「'+safe(name)+'」后会腾出座位，此人仍可通过房间码重新加入。','确认移除'],
   transfer:['转交房主？','「'+safe(name)+'」将接管房间。你的座位和准备状态会保留。','确认转交'],
   dissolve:['发起解散投票？','投票期间暂停打牌。60 秒内四人同意才会解散，未完成的本局不计分。已保存的战绩会保留。','发起解散'],
   restart:['原班重开一场？','四人同意后沿用房号、座位与房规。新一场从 0 分开始，原战绩保留在各自浏览器。','发起重开']
  }[kind]
  title=copy[0]
  body='<div class="orderText">'+copy[1]+'</div><div class="navrow">'+btn(k,copy[2],kind==='remove'||kind==='dissolve'?'win':'hot')+'</div>'
 }
 panel.innerHTML='<div class="menu adminBox '+k+'Box" role="dialog" aria-modal="true" aria-label="'+title+'">'+
  '<div class="menuCap"><h3>'+title+'</h3>'+(k==='ballot'?'<b class="voteClock"></b>':close)+'</div>'+body+'</div>'
 if(adminOps.includes(busy))markAdminBusy(true)
 if(k==='ballot')tickBallot()
}
function tickBallot(){
 clearTimeout(ballotTimer)
 const el=$('.voteClock')
 if(layer!=='ballot'||!state?.ballot||!el)return
 const left=Math.ceil((ballotEnds-Date.now())/1000)
 el.textContent=left>0?left+' 秒':'正在同步'
 if(left>0)ballotTimer=setTimeout(tickBallot,1000)
}
function adminSync(old,g,op,serverNow){
 if(g.ballot){
  ballotEnds=Date.now()+Math.max(0,Math.min(60000,g.ballot.expiresAt-(serverNow||Date.now())))
  if(playback)stopPlayback()
  bookOrigin=''
  if(layer!=='ballot')pop('ballot')
  return
 }
 if(layer==='ballot'||(adminOps.includes(op)&&adminLayers.includes(layer))){
  bookOrigin='';pop('')
 }
 if(old?.code!==g.code)return
 const was=old.players[old.me].trust,now=g.players[g.me].trust
 if(was!==now){
  picks=[];selected=undefined;launched=null
  if(layer==='trustPrompt'||op==='trust'&&layer==='menu')pop('')
  if(g.phase!=='end')toast(now?'本局已托管，可以离线':'已恢复手动操作')
 }
 if(g.roomNotice&&old.roomNotice?.version!==g.roomNotice.version)toast(g.roomNotice.text)
 else if(old.ballot?.kind==='restart'&&g.phase==='swap')toast('已原班重开 · 第 1 局')
 else if(g.phase==='wait'&&g.host===g.me&&old.host!==old.me)toast('你已成为房主')
 else if(op==='manage')toast(g.me===g.host?'座位已移除':'房主已转交')
}
