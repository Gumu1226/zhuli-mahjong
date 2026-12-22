// Match the confirmed hand to its previous physical slots. Remove only
// the copy that actually flew out. There can be four copies of one tile.
let previousHand=null
function bridgeHand(g,layout){
 const key=[g.code,g.round,g.me,geometry,skin].join('|')
 const prior=previousHand
 previousHand={key,layout}
 const gone=releasedIndex
 releasedIndex=-1
 if(gone<0||!prior||prior.key!==key||prior.layout.length!==layout.length+1||
    !globalThis.matchMedia?.('(prefers-reduced-motion: no-preference)').matches)return
 const before=prior.layout.filter(v=>v.i!==gone)
 const step=handMetrics().step
 for(const item of layout){
  const j=before.findIndex(v=>v.t===item.t)
  if(j<0)continue
  const [from]=before.splice(j,1)
  const dx=(from.x-item.x)*99/step
  if(Math.abs(dx)<1)continue
  const el=$('[data-hand="'+item.i+'"] .grip')
  const far=Math.abs(dx)>135
  // The last draw sometimes slides past several tiles after auto-sorting.
  // Lift it slightly so the eye can follow it into its new slot.
  const frames=[{transform:'translateX('+dx.toFixed(2)+'px)'}]
  if(far)frames.push({transform:'translate('+(dx*.46).toFixed(2)+'px,-18px)',offset:.48})
  frames.push({transform:'translate(0,0)'})
  el?.animate?.(frames,{duration:far?227:158,easing:'cubic-bezier(.21,.68,.32,1)'})
 }
}

// Retain the tablecloth, vector tile library and stable touch targets between
// actions. Replacing a pressed button between taps can lose the second tap on iOS.
function mountTable(g,layout,art,pieces,buttons,ui,announce){
 const key=geometry+skin+(g.review?'review':g.solo?'solo':'')
 const faces=pieces.join('')
 const field=$('.fieldLayer')
 const layers=[['.fieldLayer',art],['.handLayer',faces],['.portraitLayer',portraits(g)],
  ['.keyLayer',buttons],['.moveLayer',ui],['.boardInfo',announce]]
 const same=field?.getAttribute?.('data-table')===key
 if(!same){
  const bg=group('translate(0 '+(-bleedT)+') scale(1 '+((tableH+bleedT+bleedB)/750)+')',felt())
  const scene=defs()+(use3D?group('',bg,'class="matArt"'):bg)+group('',art,'class="fieldLayer" data-table="'+key+'"')+group('',faces,'class="handLayer"')
  const toggle=g.solo?trainingRail(g):demo?'<button class="sceneSwitch" data-ui="toggleScenes" aria-label="'+($('.scenes')?.hidden?'展开底栏':'收起底栏')+'"></button>':''
  const controls=g.review?'':toggle+'<div class="controls">'+btn('book',symbol(signs.book)+'记录')+btn('menu',symbol(signs.menu)+'设置')+(demo||g.solo?'':signalBadge())+'</div>'
  $('#desk').innerHTML=svg(scene)+'<div class="portraitLayer">'+layers[2][1]+'</div>'+
   '<div class="boardInfo announce" aria-live="polite">'+announce+'</div>'+controls+
   '<div class="keyLayer">'+buttons+'</div><div class="moveLayer">'+ui+'</div>'
 }
 for(const [selector,source] of layers){
  const node=$(selector)
  const signature=selector==='.keyLayer'?source.replaceAll('aria-pressed="true"','aria-pressed="false"'):source
  if(!node||node._drawn===signature)continue
  if(selector==='.handLayer'){
   // A selection changes one or two tiles. Rebuilding the entire hand also
   // recreates the corresponding SVG instances and interrupts their motion.
   const old=node._pieces
   if(same&&old?.length===pieces.length&&node.children?.length===pieces.length){
    for(let i=0;i<pieces.length;i++)if(old[i]!==pieces[i])node.children[i].outerHTML=pieces[i]
   }else if(same)node.innerHTML=source
   node._pieces=pieces
  }else if(same)node.innerHTML=source
  node._drawn=signature
 }
 const focus=g.hand[selected]
 for(const tile of root.querySelectorAll?.('.discardTile[data-kind]')||[]){
  tile.classList.toggle('match',Number(tile.dataset.kind)===focus)
 }
 const step=handMetrics().step
 if(use3D){
  table3D??=createTable3D()
  table3D.update(g,layout)
 }
 if(table3D?.hasMotion())releasedIndex=-1
 else bridgeHand(g,layout)
 if(g.review)return
 if(g.solo)paintTraining()
 for(const {x,i} of layout){
  const key=$('[data-pick="'+i+'"]')
  const left=(x-step/2)/16+'%'
  if(key.style.left!==left)key.style.left=left
  const mark=g.phase==='swap'?picks.includes(i):i===selected
  if(key.getAttribute?.('aria-pressed')!==String(mark))key.setAttribute?.('aria-pressed',String(mark))
 }
}

function render(){
 const managed=state.players[state.me].trust
 const observing=canWatch(state)
 if(!observing){
  clearWatch()
  if(layer==='watch')pop('')
 }
 const g=watchView(state),p=g.players[g.me],phase=g.phase
 if(playback){
  if(phase==='end')return
  stopPlayback()
 }
 // Reuse this frame's waits and geometry for the tips, dialog and hit targets.
 const listen=!observing&&!managed&&(hints||layer==='waiting')&&!p.won&&(phase==='play'||phase==='ask')?waits(g,selected):[]

 if(stroke&&!canThrow(stroke.i))cancelStroke()
 if(layer&&layer!=='profile'&&layer!=='ballot'&&(
    phase!=='wait'&&['invite','leaveConfirm'].includes(layer)||
    phase!=='end'&&(['ledger','history','postcard'].includes(layer)||layer.startsWith('showSeat'))||
    layer==='chooseKong'&&!g.actions.some(isSelfKong)||
    (phase==='end'&&lastView?.phase!=='end')||
    (phase==='swap'&&lastView?.phase!=='swap')||
    layer==='waiting'&&!listen.length
 ))pop('')
 if(holdForDice(g))return
 effects(g)
 const w=phase==='wait',end=phase==='end',can=g.actions.some(a=>a.startsWith('打'))
 const swap=phase==='swap',locked=!!g.offer?.length
 if(!swap)picks=[]
 else if(locked)picks=g.offer.slice()
 const roll=swap&&g.actions.includes('摇骰子')
 const title=managed?'本局托管中':observing?'已胡 · 观战':roll?'请摇骰子':swap&&g.players.every(q=>q.locked)?'等待庄家摇骰子':swap?(locked?'等待其他人换牌':'换三张'):w?'好友房 · '+g.code:end?'本局结算':p.won?'已胡 · 观战':phase==='choose'?g.actions.length?'请选择缺门':'等待定缺':phase==='ask'?g.players[g.turn].name+(g.rob?' 补杠 ':' 打出 ')+label(g.last.t):can?'轮到你出牌':'等待'+g.players[g.turn].name+'出牌'
 const desc=q=>q?[q.name,q.trust?'托管':q.online?'':'离线',swap?q.locked?'已确认':'换牌中':w?q.ready?'已准备':'未准备':q.missing==null?q.chosen?'已选':'定缺中':'缺'+'万筒条'[q.missing],q.won||''].join(' '):'等待加入'
 const seats=range(4,i=>`<div class="seat">${safe(desc(g.players[i]))}</div>`)
 if(end&&finishMotion(g))return
 if(finale){cancelFinale();root.removeAttribute('data-finishing')}
 if(w||end){
 table3D?.reset()
 roster(g,w,title,seats)
 }else{
 const layout=cardLayout(g),art=board(g),faces=cards(g,selected,layout)
 // In browsers the selected state is patched without replacing the hit area.
 const pressed=i=>swap?picks.includes(i):i===selected
 const buttons=layout.map(({i,t})=>`<button class="handKey" data-pick="${i}" aria-label="${label(t)}" aria-pressed="${pressed(i)}" ${!managed&&(swap?!locked:g.actions.includes('打'+t))?'':'disabled'}></button>`).join('')
 let moves=observing?watchToggle(g):roll?action('摇骰子',diceButton()+'摇骰子','hot rollButton'):swap?locked?'':btn('resetSwap','重选')+(picks.length===3?action(swapKey(picks),'确认换牌','hot'):'<button disabled>确认换牌</button>'):actionRow(g)
 if(demo&&!g.solo&&phase==='play'&&g.turn!==g.me&&!g.pendingDemo)moves=btn('step',p.won?'观战 · 下一手':'下一手','hot')
 if(selected!=null&&can)moves=action('打'+g.hand[selected],'打出 '+label(g.hand[selected]),'hot')+btn('undo','重选')
 if(managed)moves=(observing?watchToggle(g):'<span class="trustLabel">本局托管中</span>')+btn('takeBack','取消托管','hot takeBack')
 const absent=g.players.filter(q=>!q.online&&!q.won&&!q.trust)
 const shortName=q=>[...q.name].slice(0,4).join('')+([...q.name].length>4?'…':'')
 const who=absent.length?absent.length===1?shortName(absent[0])+' 离线':absent.length+' 人离线':''
 const missing=can&&g.hand.some(t=>suit(t)===p.missing)
 const info=safe(can?(missing?'先出缺门 · '+('万筒条'[p.missing]):'点选或上滑出牌'):p.won?'已胡 · 观战':g.responded?'已回应，等待其他人':who||(phase==='play'?'等待'+shortName(g.players[g.turn])+'出牌':phase==='ask'?'等待回应':title))
 const hint=listen.length===1?listen[0]:listen.length+' 种牌'
 let tip=listen.length?`<button class="tips" data-ui="waiting">听　${hint} ›</button>`:''
 if(can&&missing&&!listen.length&&moves)tip='<div class="tips">先打完'+('万筒条'[p.missing])+'</div>'
 if(phase==='ask'&&moves&&tableH>530)tip=`<div class="tips">${safe(shortName(g.players[g.turn]))} · ${label(g.last.t)}</div>`
 if(phase==='choose'&&!g.direction&&moves)tip=`<div class="tips">${title}</div>`
 const shortcut=!swap&&phase!=='choose'?'<button class="readRiver" aria-label="放大查看四家出牌" data-ui="river"></button>':''
 const dragHint=can?'<div class="stat dragHint" hidden></div>':''
 const replay=use3D&&demo&&!g.solo&&['play','ask'].includes(phase)?
  (ordered(g).at(-1)?.drawn?btn('replayDraw','↻ 重演摸牌','replayDraw'):btn('play','↻ 重新试打','replayDraw')):''
 const tools=replay+shortcut+tip+dragHint+(moves?'<div class="move'+(phase==='ask'?(g.actions.length===4?' askMoves fourMoves':' askMoves'):'')+'">'+moves+'</div>':'<div class="stat" data-signal="'+(can?(missing?'missing':'act'):p.won?'won':who?'away':'wait')+'">'+info+'</div>')
 mountTable(g,layout,art,faces,buttons,tools,'<h2>'+safe(title)+'</h2>'+seats)
 }
 if(layer)pop(layer,true,listen)
 else if(g.solo)scheduleTraining()
 else if(demo&&typeof requestAnimationFrame==='function')requestAnimationFrame(()=>{if(!layer)measureDemo()})
}
