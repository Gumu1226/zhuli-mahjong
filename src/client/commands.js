// Ambient motion is decorative. After thirty seconds without a turn or
// input, hold each ornament at its current pose until someone plays again.
let restTimer
function refreshAtmosphere(){
 if(!globalThis.document?.visibilityState||!root.toggleAttribute)return
 clearTimeout(restTimer)
 const off=document.hidden||tableHidden
 root.toggleAttribute('data-resting',off)
 if(!off)restTimer=setTimeout(()=>root.toggleAttribute('data-resting',true),30000)
}
document.addEventListener?.('visibilitychange',refreshAtmosphere)
document.addEventListener?.('pointerdown',refreshAtmosphere,{passive:true})
document.addEventListener?.('keydown',refreshAtmosphere)
globalThis.addEventListener?.('pageshow',refreshAtmosphere)
refreshAtmosphere()

root.addEventListener('click',e=>{
 if(swallowed&&e.detail){swallowed=false;e.preventDefault();return}
 const b=e.target.closest('button')
 if(!b){
  const hit=e.target.closest?.('.riverCard[data-side]')
  if(hit&&state&&!layer)pop('river'+hit.dataset.side)
  return
 }
 if(b.disabled)return
 if(!demo&&b.dataset.ui==='retry')return adminAction('retry')
 if(playback)return playbackCommand(b.dataset.ui)
 if(['sound','music','ambient','haptic','softer','louder','sayTiles','voiceTry'].includes(b.dataset.ui)||
    b.dataset.ui?.startsWith('voice-'))return toggle(b.dataset.ui)
 if(audioCtx&&audioCtx.state!=='running'&&mediaOn())audioReady()
 if(!demo&&(queued||busy&&busy!=='state')&&(b.dataset.pick!=null||b.dataset.a||['vote','noVote','leave','undo'].includes(b.dataset.ui)))return
 if(broken&&(b.dataset.pick!=null||b.dataset.a||['vote','noVote','leave'].includes(b.dataset.ui)))return toast('正在重连，请稍候')
 if((watchSeat!==null||state?.players[state.me]?.trust)&&(b.dataset.a||b.dataset.pick!=null))return
 if(b.dataset.pick!=null){clickTile();buzz(6)}
 if(b.dataset.pick!=null){pick(+b.dataset.pick);return}
 if(b.dataset.a){
  if(layer==='chooseKong')pop('')
  if(b.dataset.a.startsWith('打')&&selected!=null)return submitTile(selected)
  send(b.dataset.a);return
 }
 const id=b.dataset.ui
 if(!id)return
 if(/^showSeat[0-3]$/.test(id)&&state?.phase==='end'&&state.players[+id.at(-1)]?.hand)return pop(id)
 if(id==='watch'&&canWatch(state))return pop('watch')
 if(/^watchSeat[0-3]$/.test(id))return chooseWatch(+id.at(-1))
 if(trainingAction(id))return
 if(!demo&&adminClick(id))return adminAction(id)
 if(id==='archive'||id==='currentReplay'||id.startsWith('archive-')||
    ['reviewRecord','pastCoach','deleteRecord','deleteAll','confirmDelete'].includes(id))return archiveCommand(id,b)
 if(id==='postcard'&&state?.phase==='end')return pop('postcard')
 if(id==='showNames'&&layer==='postcard')return printPanel($('#overlay'),false,!reportJob?.show)
 if(id==='sharePrint'&&layer==='postcard')return sharePrint()
 if(id==='roomCopy'&&!demo&&state?.phase==='wait')return change('copyCode')
 if(id==='view3d')return setView(!use3D)
 if(id==='quality'&&use3D){bookOrigin='menu';return pop('quality')}
 if(layer==='quality'&&id.startsWith('quality-'))return chooseQuality(id.slice(8))
 if(id==='replayDraw')return table3D?.replay()
 if(layer==='setup'&&!demo){
  if(busy)return
  if(id==='confirmRoom')return api('create',chosenRules(draftRoom))
  if(id.startsWith('cfg-'))return setRoomOption(id)
 }
 if(savingProfile&&layer==='profile')return
 if(layer==='profile'&&id.startsWith('avatar')){
  const face=readFace(id.slice(6))
  if(face===undefined)return
  draftFace=face
  const options=$('#avatarOptions')
  if(options.children?.length===avatarNames.length)Array.from(options.children).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===draftFace)))
  else drawChoices()
  return
 }
 if(id==='saveProfile')return saveProfile()
 if(id==='resetSwap'){picks=[];return render()}
 if(id==='close'){
  if(layer==='themes')return closeThemes()
  if(!demo&&!adminDismiss())return
  const back=bookOrigin;bookOrigin='';return pop(back)
 }
 if(id==='history'&&layer==='ledger')bookOrigin='ledger'
 if(id==='river'&&layer==='book')bookOrigin='book'
 if(layer==='river'&&/^river[0-3]$/.test(id))return pop(id)
 if(layer==='menu'&&['rules','audio','tiles','profile'].includes(id))bookOrigin='menu'
 if(id==='openSeat'&&!demo&&state?.phase==='wait')return pop('invite')
 if(layer==='invite'&&['copy','share','copyCode'].includes(id))return change(id)
 if(['rules','menu','book','river','chooseKong','tiles','waiting','leaveConfirm','audio','ledger','history','invite','device','profile'].includes(id))return pop(id)
 if(demo&&id==='toggleScenes'){
  const bar=$('.scenes')
  bar.hidden=!bar.hidden
  geometry=''
  fitTable()
  return
 }
 if(id==='theme'){
  bookOrigin=layer==='menu'?'menu':''
  return pop('themes')
 }
 if(id.startsWith('look-')&&layer==='themes')return closeThemes(id.slice(5))
 if(id==='sort')sortOn=!sortOn
 else if(id==='hint')hints=!hints
 else if(id==='undo')selected=undefined
 else return change(id)
 if(!demo)persist('bamboo-prefs',JSON.stringify({sortOn,hints}))
 render()
})

root.addEventListener('keydown',e=>{
 if(layer==='ballot')return
 if(playback){
  if(e.key==='Escape')leavePlayback()
  else if(e.target?.tagName!=='INPUT'&&['ArrowLeft','ArrowRight'].includes(e.key)){
   e.preventDefault();playbackCommand(e.key==='ArrowLeft'?'rewind':'advance')
  }
  return
 }
 if(layer==='profile'&&e.key==='Enter'&&e.target?.id==='profileName'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();return saveProfile()}
 if(layer==='themes'){
  if(e.key==='Escape')return closeThemes()
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')return moveThemeFocus(e)
 }
 if(e.key==='Escape'&&layer&&!savingProfile){
  if(!demo&&!adminDismiss())return
  bookOrigin='';return pop('')
 }
 if(e.key==='Escape'&&!layer&&selected!=null){selected=undefined;return render()}
 if(e.key==='Enter'&&!layer&&!demo&&e.target?.id==='code'&&!e.isComposing&&e.keyCode!==229){
  e.preventDefault();$('#join').click()
 }
})
