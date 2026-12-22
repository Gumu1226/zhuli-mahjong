// Preserve the physical hand. A claimed tile is shared by all its winners,
// whereas a drawn tile is already the final element of exactly one hand.
function exposedTiles(p,win){
 const tiles=p.hand.slice()
 if(win?.self&&p.winTile!=null)tiles.pop()
 tiles.sort((a,b)=>a-b)
 let x=3,body=''
 function tile(t,last=false){
  if(last)body+=rect(x-5,-4,90,119,10,'#e9b851',edge('#fff1a9',3))
  body+=group('translate('+x+' 0)',use('z'+t,''),'class="'+(last?'huFace':'openTile')+'" data-tile="'+t+'" aria-label="'+(last?'胡牌 ':'')+label(t)+'"')
  x+=82
 }
 for(const m of p.meld){
  const left=x
  for(let j=0;j<(m.kind==='碰'?3:4);j++)tile(m.t)
  body+=rect(left,114,x-left-2,4,2,'#eac068')
  x+=18
 }
 for(const t of tiles)tile(t)
 if(win&&p.winTile!=null){x+=22;tile(p.winTile,true)}
 return '<svg viewBox="-4 -8 '+(x+9)+' 132" preserveAspectRatio="xMidYMid meet" class="openedTiles">'+body+'</svg>'
}
function showHand(g,i){
 const p=g.players[i]
 const win=g.ledger.find(e=>e.kind==='胡牌'&&e.winner===i)
 const payer=win&&!win.self?g.players[win.payers[0]].name:''
 const method=win?(win.self?'自摸':win.rob?'抢杠胡 · '+payer+' 补杠':payer+' 点炮'):p.finish||'未胡'
 return {method,pattern:win?.name,tiles:exposedTiles(p,win)}
}
function openRow(g,i,rank,person,next,scores){
 const p=g.players[i],row=showHand(g,i)
 const caption=(i===g.me?'我 · ':'')+safe(p.name)
 const status=p.again?'已确认续局':!p.online&&!g.final?'离线':''
 const tags=next&&status?'<b class="nextDealer" aria-label="下局坐庄，'+status+'">庄 · '+(p.again?'已续局':status)+'</b>':next||(status?'<em>'+status+'</em>':'')
 return '<div class="guest" data-seat-index="'+i+'">'+rank+person+
  '<div class="openName"><b>'+caption+'</b>'+tags+'</div>'+
  '<button class="openCards" data-ui="showSeat'+i+'" aria-label="放大查看'+safe(p.name)+'的牌">'+row.tiles+'</button>'+
  '<div class="winExplain"><b>'+safe(row.method)+'</b>'+(row.pattern?'<em>'+safe(row.pattern)+'</em>':'')+'</div>'+scores+'</div>'
}
function inspectHand(g,i){
 const p=g.players[i],row=showHand(g,i)
 const sets=p.meld.map(m=>m.kind+' '+label(m.t))
 if(row.pattern)sets.push('胡 '+label(p.winTile))
 return '<div class="inspectCards">'+row.tiles+'<b>'+safe(row.method)+(row.pattern?'　'+safe(row.pattern):'')+
  '</b><small>'+sets.join('　')+'</small></div>'
}
function openSheet(g,card,stamp,corner,cap,seats,list,actions){
 const mine=card.rows.find(r=>r.me)
 const summary=(g.solo?'陪练 · ':card.ranked?'第 '+mine.rank+' 名 · ':'')+'本局 '+signed(mine.points)
 const tools=(receivedReplay?.key?btn('currentReplay','复盘'):'')+btn('postcard','分享战报')
 const settings=btn(g.solo?'audio':'menu',g.solo?'声音':'设置')
 $('#desk').innerHTML=svg(defs())+'<div class="salon summary awards openHands" data-room="'+stamp+'">'+
  '<section class="showdown"><header>'+corner+settings+'<div class="cap">'+cap+'</div>'+tools+'</header>'+
  '<div class="announce" aria-live="polite">'+seats+'</div><div class="guestList scoreList">'+list+'</div>'+
  '<footer><div class="myAward">'+summary+'</div><div class="navrow rosterActions">'+actions+'</div></footer></section></div>'
}
