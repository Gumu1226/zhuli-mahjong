// The network client and the offline preview share this controller. Only
// the human projection is ever assigned to the rendering layer.
const trainingSlot='zhuli-solo-v1'
const trainingLabels={easy:'初级',normal:'中级',hard:'高级'}
const trainingLayers=['aiSetup','advice','quitAI','coach']
const trainingSpeed=v=>[1,2,4].includes(Number(v))?Number(v):1
let training=null,trainingTimer=null,trainingInvite='',trainingLevel=stored('zhuli-ai-level')
if(!Object.hasOwn(trainingLabels,trainingLevel))trainingLevel='normal'
let pace=trainingSpeed(stored('zhuli-ai-pace')),trainingWarning=false
function trainingURL(on){
 if(typeof URL==='undefined'||!globalThis.location?.href||location.protocol==='file:')return
 try{
  const url=new URL(location.href)
  if(on){
   url.hash='';url.searchParams.set('mode','ai')
   url.searchParams.delete('scene')
  }else{
   if(url.searchParams.get('mode')==='ai')url.searchParams.delete('mode')
   if(trainingInvite)url.hash=trainingInvite
  }
  history.replaceState(history.state,'',url)
 }catch{}
}
function checkpoint(){
 const keep=training&&state?.solo&&state.phase!=='end'
 try{
  if(keep)sessionStorage.setItem(trainingSlot,JSON.stringify({
   ...training.save(),invite:trainingInvite,scene:demo?preview?.get('scene')||'':''
  }))
  else sessionStorage.removeItem(trainingSlot)
 }catch{
  if(keep&&!trainingWarning){
   trainingWarning=true
   toast('浏览器存储受限，本局刷新后可能无法恢复')
  }
 }
}
function pauseTraining(){
 clearTimeout(trainingTimer)
 trainingTimer=null
}
function scheduleTraining(){
 pauseTraining()
 if(!training||tableHidden||document.hidden||layer||playback||!state?.solo||state.phase==='end'||state.actions.length)return
 // Keep the visible draw, claim and winning animation legible at normal pace.
 const ms=state.phase==='swap'||state.phase==='choose'?180:
  tableEvent?.type==='win'?1170:tableEvent?.type==='meld'?880:state.phase==='ask'?405:700
 const game=training,position=state
 trainingTimer=setTimeout(()=>{
  trainingTimer=null
  if(game!==training||state!==position||tableHidden||document.hidden||layer||playback)return
  advanceTraining()
 },Math.max(60,ms/pace))
}
function reflectTraining(){
 state=training.view()
 rememberReplay(state)
 selected=undefined
 checkpoint()
 render()
}
function advanceTraining(action){
 if(!training||!state?.solo||state.phase==='end'||layer||playback)return
 if(action!==undefined&&!state.actions.includes(action))return
 pauseTraining()
 // The throw starts at the actual finger release pose. Consume it before
 // clearing the gesture, just as a confirmed online discard does.
 try{
  training.step(action)
  reflectTraining()
 }finally{clearPending()}
}
function enterTraining(game,restored=false){
 pauseTraining()
 pop('')
 if(demo){clearTimeout(timer);$('.scenes').hidden=true}
 else{
  stopWatch()
  if(!restored&&!training)trainingInvite=code
  code=''
 }
 cancelStroke();cancelFinale()
 clearTimeout(fxTimeout);$('.fx').textContent=''
 root.removeAttribute('data-finishing')
 root.removeAttribute('data-invited')
 table3D?.reset()
 picks=[];previousHand=null;lastView=null;drawnTable=null;raised=null;tableEvent=null;launched=null
 skipEffects=restored
 training=game;trainingLevel=game.save().level
 trainingWarning=false
 root.setAttribute('data-solo',trainingLevel)
 trainingURL(true)
 state=null;geometry='';fitTable()
 reflectTraining()
 if(restored&&!trainingWarning)toast('已恢复上次陪练')
}
function startTraining(){
 if(!demo&&(busy||watcher||broken||awaiting||queued))return
 if(state&&(!state.solo||state.phase!=='end'))return
 const save=trainingEngine.newSession(trainingLevel,profileName(),savedAvatar??0)
 persist('zhuli-ai-level',trainingLevel)
 enterTraining(trainingEngine.openSession(save))
}
function leaveTraining(){
 pauseTraining()
 training=null;checkpoint()
 root.removeAttribute('data-solo')
 trainingURL(false)
 if(demo)change('home')
 else{code=trainingInvite;home()}
 trainingInvite=''
 geometry='';fitTable()
}
function resumeTraining(){
 if(typeof URLSearchParams==='undefined'||!globalThis.location)return
 const url=new URLSearchParams(location.search)
 if(location.hash&&!demo)return
 const direct=url.get('mode')==='ai'||url.get('scene')==='ai'
 const file=location.protocol==='file:'
 if(!file&&!direct)return
 let raw,restored
 try{raw=sessionStorage.getItem(trainingSlot)}catch{}
 if(raw){
  try{
   if(raw.length>16384)throw Error()
   const data=JSON.parse(raw)
   if(file&&data.scene!==(url.get('scene')||''))return
   // A duplicate tab gets a copy of sessionStorage. Its eventual decisions
   // may diverge, so reserve a new replay key while retaining the exact deal.
   const fork=trainingEngine.newSession(data.level,data.name,data.avatar)
   restored=trainingEngine.openSession({...data,id:fork.id})
   trainingInvite=!demo&&typeof data.invite==='string'&&/^[1-9]\d{7}$/.test(data.invite)?data.invite:''
  }catch{checkpoint();toast('上次陪练进度无法恢复，可开始新局')}
 }
 if(restored)return enterTraining(restored,true)
 if(direct)pop('aiSetup')
}
function syncTraining(){
 if(!training)return
 if(tableHidden||document.hidden){pauseTraining();table3D?.sync()}
 else if(!trainingTimer)scheduleTraining()
}
document.addEventListener?.('visibilitychange',syncTraining)
globalThis.addEventListener?.('pageshow',syncTraining)
globalThis.addEventListener?.('pagehide',pauseTraining)

function trainingAction(id){
 if(id==='ai'&&!state){
  if(!demo&&(busy||queued))return true
  if(!demo&&(broken||awaiting||watcher)){
   stopWatch();awaiting=false;broken=false;notice=undefined;faults=0
   paintConnection(false)
  }
  bookOrigin=''
  pop('aiSetup');return true
 }
 if(layer==='aiSetup'){
  if(id.startsWith('level-')&&Object.hasOwn(trainingLabels,id.slice(6))){
   trainingLevel=id.slice(6);pop('aiSetup',true);return true
  }
  if(id==='startAI'){startTraining();return true}
 }
 if(layer==='coach'&&(id.startsWith('jumpDecision-')||id==='filterLessons'||id==='changeAI')){
  lessonAction(id);return true
 }
 if(!training||!state?.solo)return false
 if(id==='coach'&&state.phase==='end'){openLesson(reviewEntry(),'');return true}
 if(id==='home'&&state.phase==='end'){leaveTraining();return true}
 if(id==='againAI'&&state.phase==='end'){trainingLevel=state.level;startTraining();return true}
 if(id==='pace'||id==='menuPace'){
  pace=pace===4?1:pace*2
  persist('zhuli-ai-pace',String(pace))
  paintTraining()
  if(layer==='menu')pop('menu',true)
  else scheduleTraining()
  return true
 }
 if(id==='advice'){
  if(state.actions.length)pop('advice')
  return true
 }
 if(id==='selectAI'&&layer==='advice'){
  const a=training.advice()?.action
  if(a?.startsWith('换'))picks=a.slice(1).split(',').map(Number)
  if(a?.startsWith('打'))selected=state.hand.indexOf(+a.slice(1))
  pop('');render();return true
 }
 if(id==='quitAI'&&layer==='menu'){
  bookOrigin='menu'
  pop('quitAI');return true
 }
 if(id==='confirmQuitAI'&&layer==='quitAI'){leaveTraining();return true}
 return false
}
