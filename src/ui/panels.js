function waits(g,idx){
 const p=g.players[g.me],hand=g.hand.filter((t,i)=>i!==idx)
 if(hand.length%3!==1||hand.some(t=>suit(t)===p.missing))return []
 const left=Array(27).fill(4)
 for(const t of g.hand)left[t]--
 for(const q of g.players){
  for(const t of q.river)left[t]--
  for(const m of q.meld)if(m.t!=null&&(q===p||m.kind!=='暗杠'))left[m.t]-=m.kind==='碰'?3:4
 }
 // 点炮和抢杠张已在牌河里，多响也只算一次。自摸亮出的牌仍在胡家手中。
 for(const row of g.ledger||[]){
  if(row.kind!=='胡牌'||!row.self||row.winner===g.me)continue
  const t=g.players[row.winner].winTile
  if(t!=null)left[t]--
 }
 // 抢杠待决时，公开的第四张仍在补杠者手里。
 if(g.rob&&g.last.i!==g.me)left[g.last.t]--
 const list=[],candidate={...p,hand}
 for(let t=0;t<27;t++)if(left[t]>0&&suit(t)!==p.missing&&score(candidate,t))list.push(label(t)+'×'+left[t])
 return list
}


// This panel only uses public discards already visible at the table.
let readerSeat=-1
function riverPanel(g,only=-1){
 const last=mostRecent(g)
 const rows=range(4,d=>{
  const i=(g.me+d)%4,q=g.players[i]
  if(!q||(only>=0&&d!==only))return ''
  const tiles=q.river.map((t,j)=>{
   const now=last?.i===i&&j===q.river.length-1
   return '<svg class="'+(now?'newest':'past')+'" viewBox="0 0 80 111" role="img" aria-label="'+label(t)+(now?' 最近打出':'')+'">'+use('z'+t,'')+'</svg>'
  }).join('')
  const who=[g.watching?'本家':'自己','下家','对家','上家'][d]
  const melds=q.meld.map(m=>safe(m.kind)+(m.kind==='暗杠'||m.t==null?'':' '+label(m.t))).join('　')
  const count=q.river.length+' 张'
  const detail=only>=0?'<small>'+count+'</small>':btn('river'+d,count+'　放大','zoomSeat')
  return '<section class="publicRow"><div><b>'+who+' · '+safe(q.name)+'</b>'+detail+'</div><div class="publicTiles">'+(tiles||'<small>暂未出牌</small>')+'</div>'+(melds?'<small class="shownSets">'+melds+'</small>':'')+'</section>'
 })
 return '<div class="read riverView'+(only>=0?' oneSeat':'')+'">'+rows+'</div>'
}
const isSelfKong=a=>/^(暗杠|补杠)\d+$/.test(a)
function actionRow(g){
 const more=g.actions.filter(a=>!a.startsWith('打'))
 if(g.phase==='choose')return more.map(a=>{
  const count=g.hand.reduce((n,t)=>n+(suit(t)===+a[1]?1:0),0)
  const text=caption(a)
  return '<button class="hot suitChoice" data-a="'+a+'" aria-label="'+text+'" data-count="'+count+' 张">'+text+'</button>'
 }).join('')
 const kongs=more.filter(isSelfKong)
 const visible=kongs.length>1?more.filter(a=>!isSelfKong(a)):more
 return visible.map(a=>action(a,caption(a),a==='胡'||a==='自摸'?'win':a==='过'?'':'hot')).join('')+
   (kongs.length>1?btn('chooseKong','选杠','hot'):'')
}
function switchKey(key,on){
 return '<button data-ui="'+key+'" aria-pressed="'+on+'">'+(on?'开':'关')+'</button>'
}
function pop(k,keep=false,listening){
 if(k)cancelStroke()
 if(/^river[0-3]$/.test(k)){readerSeat=+k.at(-1);k='river'}
 else if(k==='river'&&!keep)readerSeat=-1
 const prior=layer
 if(!demo&&prior==='ballot'&&k!=='ballot')clearTimeout(ballotTimer)
 if(prior==='postcard'&&k!=='postcard')dismissReport()
 layer=k
 if(state?.solo)scheduleTraining()
 if(prior==='aiSetup'&&k!=='aiSetup'&&!training)trainingURL(false)
 const panel=$('#overlay');panel.hidden=!k
 $('#desk').inert=!!k
 if(demo&&$('.scenes'))$('.scenes').inert=k==='themes'||k==='profile'||k==='aiSetup'||!!training
 if(!k){bookOrigin='';panel.innerHTML='';return}
 if(k==='themes'){
  if(!keep||prior!==k)themePicker(panel)
  return
 }
 if(trainingLayers.includes(k))return trainingDialog(panel,k)
 if(!demo&&adminLayers.includes(k))return adminDialog(panel,k)
 if(k==='archive')return archiveDialog(panel)
 if(k==='erase'){
  const all=pendingDelete==='*'
  panel.innerHTML='<div class="menu eraseBox" role="dialog" aria-modal="true" aria-label="删除确认"><h3>'+
   (all?'清空本机战绩？':'删除这局战绩？')+'</h3><div class="read">'+(all?'全部战绩和复盘':'本局得分和复盘')+
   '将从本浏览器移除，无法撤销。</div><div class="navrow">'+btn('close','取消')+btn('confirmDelete','确认删除','win')+'</div></div>'
  return
 }
 if(k==='postcard')return printPanel(panel,keep,keep&&!!reportJob?.show)
 if(k==='setup')return roomEditor(panel)
 if(k==='profile'){
  if(!keep||prior!==k)profileDialog(panel)
  return
 }
 const names={device:'手机实测',menu:'牌桌设置',audio:'声音',book:'牌局记录',river:'牌河大图',chooseKong:'选择杠牌',rules:state?.rules?'本桌房规':'血战到底',tiles:'万 · 筒 · 条',waiting:'可听的牌',invite:'邀请好友',ledger:'得分明细',history:'各局战绩',leaveConfirm:'要离开房间吗？'}
 let body=''
 names.quality='画质设置'
 if(k==='quality')body=qualityPanel()
 if(/^showSeat[0-3]$/.test(k)&&state?.phase==='end'){
  const i=Number(k.at(-1))
  names[k]=safe(state.players[i].name)+' · 摊牌'
  body=inspectHand(state,i)
 }
 if(k==='menu')body=themeEntry('themeSetting')+(use3D?line('画质',btn('quality',qualityLabel())):'')+
  '<div class="tableAids">'+line('自动理牌',switchKey('sort',sortOn))+line('听牌提示',switchKey('hint',hints))+'</div>'+
  (state?.solo?practiceOptions():demo?'':'<div class="networkRow">'+signalPanel()+trustSetting(state)+btn('dissolve','解散投票')+'</div>')+
  '<div class="navrow">'+btn('profile','我的资料')+btn('audio','声音')+btn('rules',state?.rules?'本桌房规':'玩法')+btn('tiles','看牌面')+'</div>'
 if(k==='audio')body=soundPanel()
 if(k==='book')body='<div class="read">'+(state.rules?'<b>第 '+state.round+' / '+state.rules.rounds+' 局　'+roomSummary(state.rules)+'</b>':'')+state.players.map(p=>line(safe(p.name)+' · '+(p.trust?'本局托管':p.online?'在线':'离线'),safe(p.won||'手牌 '+p.n+' 张')+'　'+p.points+' 分'+(p.total!=null?' · 累计 '+signed(p.total):''))).join('')+'<br>'+safe([...state.log].reverse().join('\n')||'本局还没有出牌')+'</div>'
 if(k==='river')body=riverPanel(watchView(state),readerSeat)
 if(k==='watch'){
  names.watch='切换视角'
  body=watchOptions(state)
 }
 if(k==='chooseKong')body='<div class="waitChoices">'+state.actions.filter(isSelfKong).map(a=>{
  const t=Number(a.slice(2))
  return action(a,'<svg viewBox="0 0 80 111" aria-hidden="true">'+use('z'+t,'')+'</svg><b>'+caption(a)+'</b>','waitTile')
 }).join('')+'</div>'
 if(k==='rules')body='<div class="read">'+(state?.rules?roomCard(state.rules):'')+roomGuide(rules)+'</div>'
 if(k==='device'&&demo)body=deviceView()
 if(k==='ledger')body=ledgerView(state)
 const expanded=k==='history'&&keep&&prior===k?
  Array.from(panel.querySelectorAll?.('details')||[],el=>el.open):[]
 if(k==='history')body=historyView(state)
 if(k==='leaveConfirm')body='<div class="read">离开后会释放座位，重新加入需要有空位。</div><div class="navrow">'+btn('leave','确认离开','win')+'</div>'
 if(k==='invite'&&!demo)body=inviteView()
 if(k==='waiting'){
  const choices=(listening??waits(state,selected)).map(mark=>{
   const [name,n]=mark.split('×')
   const t='万筒条'.indexOf(name[1])*9+Number(name[0])-1
   return '<div class="waitTile"><svg viewBox="0 0 80 111" aria-label="'+name+'">'+use('z'+t,'')+'</svg><b>'+name+' × '+n+'</b></div>'
  })
  body='<div class="read"><div class="waitChoices">'+choices.join('')+'</div><small>未见张数已扣除自己的手牌和公开牌，也可能在其他人手里。</small></div>'
 }
 if(k==='tiles')body='<div class="sample">'+range(27,i=>`<svg viewBox="0 0 80 111" aria-label="${label(i)}">${use('z'+i,'')}</svg>`)+'</div>'
 const scroll=keep&&prior===k?$('.read')?.scrollTop:0
 const more=k==='ledger'&&state.rules?btn('history','各局战绩'):k==='book'?btn('river','牌河大图'):k==='river'&&readerSeat>=0?btn('river','看四家'):''
 const cap='<div class="menuCap"><h3>'+names[k]+'</h3>'+(k==='menu'?viewButton():more)+btn('close','返回')+'</div>'
 panel.innerHTML=`<div class="menu ${k}Box" role="dialog" aria-label="${names[k]}" aria-modal="true">${cap}${body}</div>`
 if(expanded.length)panel.querySelectorAll('details').forEach((el,i)=>{el.open=expanded[i]})
 if(scroll&&$('.read'))$('.read').scrollTop=scroll
}
