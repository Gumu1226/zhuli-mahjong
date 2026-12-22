const portrait=(i,cls='')=>`<i aria-hidden="true" class="portrait p${i} ${cls}"></i>`
const signed = n=>n>0?'+'+n:String(n)
function netCell(n,label){
 return '<strong class="'+(n<0?'neg':'')+'">'+(label?'<i>'+label+'</i>':'')+signed(n)+'</strong>'
}
function roomNumber(g){
 const room=safe(g.code)
 const digits='<strong>'+room.slice(0,4)+'<wbr>'+room.slice(4)+'</strong>'
 return '<div class="roomNumber" role="group" aria-label="'+(demo?'演示房间':'好友房')+' · '+room+'"><span>'+(demo?'演示房间':'房间码')+'</span>'+
  (demo?digits:btn('roomCopy',digits+symbol(lobbyIcons.copy)))+
  '<small>'+(demo?'准备后开始示例对局':'轻触复制　·　邀好友入座')+'</small>'+
  (!demo&&g.me===g.host?btn('manageRoom',symbol(signs.menu)+'房间管理'):'')+'</div>'
}
function roster(g,waiting,title,seats){
 const countReady=g.players.filter(q=>waiting?q.ready:q.again).length
 const card=waiting?null:awardSheet(g)
 const cumulative=card?.cumulative,ranked=card?.ranked
 const opened=!waiting&&g.players.every(p=>Array.isArray(p.hand))
 const order=waiting?[0,1,2,3]:card.rows.map(row=>row.seat)
 const list=order.map(i=>{
  const q=g.players[i]
  if(waiting&&!q&&!demo)return '<div class="guest empty"><button class="openSeat" data-ui="openSeat" aria-label="邀请好友入座，第 '+(i+1)+' 席"><i aria-hidden="true" class="portrait vacant">＋</i><span>第 '+(i+1)+' 席</span><small>邀请入座　›</small></button></div>'
  const status=waiting?(q?(q.online?'':'离线 · ')+(q.ready?'已准备':'未准备'):'等人加入'):
   (!g.final&&!q.online?'离线 · ':'')+(q.again?'等待续局':q.won||q.finish||'未胡')
  const rank=ranked?'<b class="place">'+card.rows.find(row=>row.seat===i).rank+'</b>':''
  const person=q?(i===g.me?btn('profile',portrait(q.avatar??i)+'<span class="announce">我的资料</span>','guestFace'):portrait(q.avatar??i)):'<i class="portrait vacant" aria-hidden="true">＋</i>'
  const tile=!waiting&&q.won&&q.winTile!=null?'<svg class="huFace" viewBox="0 0 80 111" role="img" aria-label="胡牌 '+label(q.winTile)+'">'+use('z'+q.winTile,'')+'</svg>':''
  const next=!waiting&&g.nextDealer===i?'<b class="nextDealer">下局坐庄</b>':''
  const scores=waiting?'':netCell(q.points,cumulative?'本局':'')+(cumulative?netCell(q.total,'累计'):'')
  if(opened)return openRow(g,i,rank,person,next,scores)
  return '<div class="guest" data-seat-index="'+i+'"'+(waiting?' data-host="'+(i===g.host)+'" data-readiness="'+(!q?.online?'away':q.ready?'ready':'waiting')+'"':'')+'>'+rank+person+'<span>'+safe(q?.name||'空位')+(i===g.me?'（我）':'')+next+'</span>'+tile+(waiting&&i===g.host?'<b class="hostTag">房主</b>':'')+'<small class="'+(q?.ready&&waiting||!waiting&&q?.again?'good':'')+'">'+safe(status)+'</small>'+scores+'</div>'
 }).join('')
 const me=g.players[g.me]
 const corner=waiting?(demo?btn('home','离桌'):btn('leaveConfirm','离桌')):btn('home','返回大厅')
 const actions=waiting?
  (demo?btn('rules','玩法'):btn('rules','本桌房规')+btn('invite','邀请好友'))+(me.ready?action('取消准备','取消准备'):action('准备','准备','hot')):
  btn('ledger','得分明细')+btn('book','牌局记录')+(g.solo?(receivedReplay?.key?btn('coach','本局建议'):'')+btn('againAI','再练一局','restartAction hot'):g.final?btn('history','各局战绩',demo?'hot':'')+(demo?'':btn('restart','原班重开','restartAction hot')):btn(me.again?'noVote':'vote',me.again?'取消续局':'再来一局',me.again?'':'hot'))
 const progress=g.rules?(g.round||1)+' / '+g.rules.rounds+' 局':'第 '+(g.round||1)+' 局'
 const stage=waiting?(g.rules?g.rules.rounds+' 局 · ':'')+countReady+'/4 已准备':(countReady?countReady+'/4 续局':progress)
 const sub=waiting?title:g.final?(ranked?'本场结算 · 排名':'本场结算 · 单局计分'):g.players.filter(q=>q.won).length>=3?'本局结算 · 三家已胡':'本局结算 · 牌墙已空'
 const stamp=[g.code,g.phase,g.me,g.round||1,skin,g.solo?'solo':'',waiting?g.host:''].join('/')
 const venue=btn('theme',symbol(skinIcons[skin])+tint().title+' '+symbol('M19 11a7 7 0 0 0-12-5L4 9m0 0V4m0 5h5m-4 4a7 7 0 0 0 12 5l3-3m0 0v5m0-5h-5'),'venue')
 const same=$('.summary')?.getAttribute?.('data-room')===stamp
 const cap='<h2>'+(waiting?(g.players.length<4?'等待入座':'等待准备'):sub)+'</h2><small>'+stage+(!waiting&&!cumulative?' · 得分':'')+'</small>'+
   (waiting?'<div class="readyTrack" aria-hidden="true">'+range(4,j=>'<i class="'+(g.players[j]?.ready?'filled':'')+'"></i>')+'</div>':'')
 if(!same&&opened)openSheet(g,card,stamp,corner,cap,seats,list,actions)
 else if(!same){
  $('#desk').innerHTML=svg(defs())+`<div class="salon summary${waiting?' gathering':' awards'}" data-room="${stamp}">${venue}<div class="soundspot">${corner}${btn('profile','我的资料')}${waiting||demo||g.solo?btn('audio','声音'):btn('menu','设置')}</div>${waiting?roomNumber(g):myResult(g,card)}<div class="bamboo"><div class="cap">${cap}</div><div class="announce" aria-live="polite">${seats}</div><div class="guestList${waiting?'':' scoreList'}">${list}</div><div class="navrow rosterActions">${actions}</div></div></div>`
 }
 // A ready signal updates just the list and counter. Keep the action row mounted
 // when another guest joins so an in-progress tap still lands on the same button.
 for(const [selector,source] of [['.cap',cap],['.announce',seats],['.guestList',list],['.rosterActions',actions]]){
  const node=$('.summary '+selector)
  if(!node||node._drawn===source)continue
  if(same)node.innerHTML=source
  node._drawn=source
 }
}
