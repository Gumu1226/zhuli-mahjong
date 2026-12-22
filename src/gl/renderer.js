function createTable3D(){
 const canvas=document.createElement('canvas')
 canvas.className='table3d'
 canvas.setAttribute('aria-hidden','true')
 let gpu,raf=0,prior=null,frame=null,drag=null,film=null,disabled=false,skip=false
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let surface=null,slow=0,lastFrame=0
 let governor=qualityGovernor(qualityMode,initialQuality())
 const air=gardenAtmosphere(canvas)
 const night=nightAtmosphere(canvas)
 let tide=0
 let viewport,limit=4096
 function resize(){
  const desk=$('#desk')
  // Avoid forcing layout of the updated SVG on every discard. The viewport
  // observer already tracks the floor, safe areas, zoom and orientation.
  if(viewport?.geometry!==geometry){
   const {width,height}=desk.getBoundingClientRect()
   viewport=width&&height?{geometry,width,height}:null
  }
  if(!viewport)return
  const tier=governor.level
  canvas.dataset.qualityMode=qualityMode
  canvas.dataset.quality=tier
  const [width,height]=boardPixels(viewport.width,viewport.height,devicePixelRatio,qualityLevels[tier],limit)
  if(canvas.width===width&&canvas.height===height)return
  canvas.width=width
  canvas.height=height
  if(surface){surface.canvas.width=width;surface.canvas.height=height}
 }
 function setQuality(mode){
  governor=qualityGovernor(mode,initialQuality())
  lastFrame=slow=0
  resize()
  queue()
 }
 // Some high-DPI compositors copy the entire GL backing store even for
 // one moving tile. After repeated slow frames, retain the previous pixels
 // in a display canvas and copy only the newly rendered GL rectangles.
 function partialDisplay(){
  const layer=document.createElement('canvas')
  layer.className='tableSurface'
  layer.setAttribute('aria-hidden','true')
  layer.width=canvas.width
  layer.height=canvas.height
  const context=layer.getContext('2d',{alpha:false})
  if(!context)return
  canvas.after(layer)
  canvas.classList.add('partial')
  surface=context
 }
 // Strike the rim first, followed by a shorter, damped table resonance.
 // Tie both sounds to contact, so interrupted gestures leave no delayed cue.
 function impact(item,now){
  const draw=item.kind==='draw'
  if(!item.from||item.struck||(!draw&&item.kind!=='cast'))return
  const late=now-item.start-(draw?.81:.76)*item.duration
  if(late<0)return
  item.struck=true
  if(late>110||reduced.matches||document.hidden)return
  contactSound(draw,item.side)
 }
 function fallback(e){
  if(disabled)return
  disabled=true
  if(raf)cancelAnimationFrame(raf)
  raf=0
  canvas.remove()
  air.clear()
  night.clear()
  surface?.canvas.remove()
  root.removeAttribute('data-gl')
  console.warn('3D 牌桌不可用',e)
  toast('3D 暂不可用，已切换为普通牌桌')
  // A failed getContext may run synchronously during the first render.
  queueMicrotask(()=>{if(table3D?.failed())setView(false,false)})
 }
 function queue(){
  if(gpu&&!disabled&&!raf&&!tableHidden&&!document.hidden&&canvas.isConnected)raf=requestAnimationFrame(paint)
 }
 const nowPose=(item,now)=>item.from&&now>=item.start?
  movingTile(item.to,item.from,item.kind,(now-item.start)/item.duration):item.from||item.to
 function handDrag(pose){
  const [x,y,z,w]=pose
  const k=(glDistance-y*glCos-z*glSin)/glDistance
  const up=clamp(-drag.dy*.27,0,w*.51)
  const p=pose.slice()
  p[0]=x+drag.dx*k
  p[1]=y+(drag.dy*k+glCos*up)/glSin
  p[2]+=up
  p[4]-=up/w*.31
  p[6]+=drag.dx*.002
  return p
 }
 function paint(now){
  raf=0
  if(!frame||disabled||tableHidden||document.hidden||!canvas.isConnected)return
  try{
   const parts=[]
   let active=''
   if(film){
    film.start??=now
    // Let a single busy frame borrow at most 180 ms from the opening.
    // Never stretch the final push or hold up a server response.
    if(film.opening&&film.last!=null&&now-film.last>82&&!film.adjusted){
     film.start+=Math.min(180,now-film.last-48)
     film.adjusted=true
    }
    film.last=now
    if(reduced.matches||now-film.start>=film.duration||document.hidden)film=null
   }
   for(const [id,item] of frame.items){
    if(film?.hide.has(id))continue
    // A large UI repaint on release must not eat the lifting part of the
    // throw. Allow one bounded correction; never replay after suspension.
    if(item.from&&item.sampled&&!item.adjusted&&now-item.sampled>44&&now-item.sampled<220){
     item.start+=Math.min(90,now-item.sampled-32)
     item.adjusted=true
    }
    if(item.from)item.sampled=now
    impact(item,now)
    if(item.from&&(reduced.matches||now>=item.start+item.duration))item.from=null
    if(item.from&&(!active||['draw','cast'].includes(item.kind)))active=item.kind
    const value=nowPose(item,now)
    parts.push(drag?.id===id?handDrag(value):value)
   }
   if(film)active=film.frame(parts,now-film.start)
   if(film&&active!==canvas.dataset.motion){
    if(active==='build')filmSounds('build')
    if(active==='deal')clickTile(4,.49)
   }
   if(active&&lastFrame&&!document.hidden&&!drag)governor.observe(now-lastFrame)
   if(!active&&!drag&&governor.settle()){
    resize()
    if(layer==='quality'||layer==='menu')pop(layer,true)
   }
   if(!surface&&lastFrame&&active&&devicePixelRatio>1.25){
    const delta=now-lastFrame
    if(delta>32&&delta<550)slow++
    else slow=Math.max(0,slow-1)
    if(slow>=2)partialDisplay()
   }
   if(active&&lastFrame&&!surface&&!reduced.matches&&governor.level!=='low'&&skin==='moon'){
    tide=(tide+Math.min(now-lastFrame,50)*.0034)%(Math.PI*2)
   }
   lastFrame=active?now:0
   gpu(parts,surface,governor.level,frame.decor,tide)
   air.update(frame.decor?.kind==='tea'?frame.decor.gifts[0]:null,governor.level)
   night.update(frame.decor,governor.level)
   if(canvas.dataset.ready!=='true'){
    if(gl.getError()!==gl.NO_ERROR)throw Error('绘制首帧失败')
    canvas.dataset.ready='true'
    root.setAttribute('data-gl','')
   }
   if(canvas.dataset.motion!==(active||'idle'))canvas.dataset.motion=active||'idle'
   if(active)queue()
  }catch(e){fallback(e)}
 }
 function take(item,now,delay=0,origin=frame?.origins[0]){
  const p=item.to
  const src=origin?origin.slice():tileAt(1244,Math.max(78,arena().bottom-108),stepForDraw(),p[7],-Math.PI,-.32)
  src[4]=-Math.PI
  item.from=src
  item.kind='draw'
  item.struck=false
  item.sampled=0
  item.adjusted=false
  item.duration=src[0]<0?666:610
  item.start=now+delay
 }
 function stepForDraw(){return Math.min(64,handMetrics().step*.75)}
 function update(g,layout,replay=false){
  if(disabled)return
  const desk=$('#desk')
  if(!desk.contains(canvas))desk.prepend(canvas)
  if(surface&&!desk.contains(surface.canvas))canvas.after(surface.canvas)
  resize()
  const key=[g.code,g.me,g.round,geometry,skin].join('|')
  const now=performance.now()
  const next=tablePieces(g,layout)
  const continuous=prior?.key===key&&!skip&&!tableHidden&&!document.hidden&&!reduced.matches&&!broken&&
   (demo||g.version===prior.version||g.version===prior.version+1)
  const prev=continuous?frame:null
  const items=new Map()
  const pool=prev?[...prev.items].filter(([id])=>id.startsWith('h')&&id!=='h'+releasedIndex):[]
  const sample=demo&&!g.solo&&!g.review
  const newDraw=ordered(g).at(-1)?.drawn?'h'+(g.hand.length-1):''
  const discard=justDiscarded&&mostRecent(g)
  const who=discard?(discard.i+4-g.me)%4:-1
  const target=discard?'r'+who+'.'+(g.players[discard.i].river.length-1):''
  for(const [id,to] of next.pieces){
   let old=prev?.items.get(id)
   const held=id[0]==='h'
   if(held&&prev){
    const k=pool.findIndex(([,tile])=>tile.to[7]===to[7])
    old=k>=0?pool.splice(k,1)[0][1]:null
   }
   const item={to}
   items.set(id,item)
   if(reduced.matches)continue
   if(id===newDraw&&(replay||sample&&!prior||prev&&motion==='draw')){
    take(item,now,who>=0?238:0,prev?.origins[0]||next.origins[0])
   }else if(prev&&id===target&&!old){
    const source=prev.items.get('h'+releasedIndex)
    let from=who?prev.origins[who]:source&&nowPose(source,now)
    if(!who&&from&&drag?.id==='h'+releasedIndex)from=handDrag(from)
    if(!from)continue
    Object.assign(item,{from,start:now,duration:420,kind:'cast',side:who})
   }else if(old){
    if(to.slice(0,7).every((v,k)=>Math.abs(old.to[k]-v)<.01)){
     Object.assign(item,old)
     if(to[7]!==old.to[7]||to[8]!==old.to[8]||to[9]!==old.to[9])item.to=to
    }else if(!surface||held||id[0]!=='r'){
     const from=nowPose(old,now)
     // Only a draw being sorted may cross the row. The remaining hand
     // closes on the cloth while exchanged triplets or a meld travel above it.
     const slide=held&&Math.abs(to[0]-from[0])>24&&!tableEvent
     const dx=(to[0]-from[0])/Math.max(to[3],from[3])
     // With a slow compositor, settle neighbours together and spend the
     // frame budget on the thrown tile. A long insertion follows its landing.
     if(surface&&slide&&who===0&&Math.abs(dx)<1.65)continue
     const duration=slide?(dx< -1.2||dx>1.96?Math.min(360,288+Math.abs(dx)*6):220):to[2]>from[2]?148:125
     Object.assign(item,{from,start:now+(slide&&who===0?(surface?325:54):0),duration,kind:slide?'slide':'lift'})
    }
   }
  }
  if(!continuous||!stroke?.drag)drag=null
  const stamp=[key,g.phase,g.log.length,g.left,picks.join(),selected].join('|')
  // New input takes priority over the intro. A presence update with the
  // same tableau must neither restart nor cancel an in-progress gesture.
  // Initial safe-area measurement can replace the projection before the
  // atlas is ready. Rebuild the still-unseen deal on its final grid.
  const pending=film?.opening&&film.start==null&&g.phase==='swap'&&!picks.length&&!skip
  const cue=tableEvent||(pending?{type:'deal'}:null)
  if(!continuous||stamp!==prior?.stamp||cue)film=null
  if(cue&&!tableHidden&&!document.hidden&&!reduced.matches&&!broken){
   film=turnFilm(cue,prev,next,g)
   if(film)for(const id of film.hide){
    const item=items.get(id)
    if(item)item.from=null
   }
  }
  frame={items,origins:next.origins,newDraw,sample,decor:stillLife()}
  prior={key,version:g.version,stamp}
  skip=false
  queue()
  return !!film
 }
 function reset(){
  air.clear()
  night.clear()
  prior=frame=drag=film=null
  viewport=null
  lastFrame=0
  skip=true
  if(raf)cancelAnimationFrame(raf)
  raf=0
 }
 function move(i,dx,dy){
  if(i==null&&!drag)return
  if(i!=null)film=null
  if(i==null&&drag&&frame&&!reduced.matches&&!launched){
   const item=frame.items.get(drag.id)
   if(item){
    const start=performance.now(),from=handDrag(nowPose(item,start))
    Object.assign(item,{from,start,duration:142,kind:'lift'})
   }
  }
  drag=i==null?null:{id:'h'+i,dx,dy}
  queue()
 }
 function replay(){
  if(!frame?.newDraw||!gpu)return
  if(reduced.matches)return toast('已遵循系统的减弱动态效果设置')
  take(frame.items.get(frame.newDraw),performance.now())
  queue()
 }
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,depth:true,stencil:false,
  powerPreference:'low-power'})
 if(!gl)fallback('WebGL 2')
 else{
  limit=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),...gl.getParameter(gl.MAX_VIEWPORT_DIMS))
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback('context lost')})
  buildTileAtlas().then(atlas=>{
   if(disabled)return
   gpu=tableGPU(canvas,gl,atlas,queue)
   if(frame?.newDraw&&frame.sample&&!reduced.matches)take(frame.items.get(frame.newDraw),performance.now())
   queue()
  }).catch(fallback)
 }
 function dispose(){
  reset()
  disabled=true
  canvas.remove()
  surface?.canvas.remove()
  if(gl&&!gl.isContextLost())gl.getExtension('WEBGL_lose_context')?.loseContext()
 }
 return {update,move,reset,replay,dispose,setQuality,quality:()=>governor.level,failed:()=>disabled,
  sync(){
   skip=true;lastFrame=0;film=drag=null
   if(raf)cancelAnimationFrame(raf)
   raf=0
   if(frame)for(const item of frame.items.values())item.from=null
  },hasMotion:()=>gpu&&!disabled&&!tableHidden&&!reduced.matches&&!skip}
}
// END WEBGL TABLE
