function createTable3D(){
 const canvas=document.createElement('canvas')
 canvas.className='table3d'
 canvas.setAttribute('aria-hidden','true')
 let gpu,raf=0,prior=null,frame=null,drag=null,disabled=false,skip=false
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let surface=null,slow=0,lastFrame=0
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
  if(late>110||reduced.matches||!sound||!audioCtx||document.hidden)return
  const amp=draw?.65:1,pitch=draw?1.14:1
  pluck(1030*pitch,.048,.19*amp,0,master,'triangle')
  pluck(2021*pitch,.032,.074*amp,.004)
  pluck(354*pitch,.094,.27*amp,.005)
  pluck(159*pitch,.122,.165*amp,.009)
  pluck(790*pitch,.041,.074*amp,.043,master,'triangle')
 }
 function fallback(e){
  if(disabled)return
  disabled=true
  if(raf)cancelAnimationFrame(raf)
  raf=0
  canvas.remove()
  surface?.canvas.remove()
  root.removeAttribute('data-gl')
  console.warn('3D 牌桌不可用',e)
  toast('3D 暂不可用，已切换为普通牌桌')
  // A failed getContext may run synchronously during the first render.
  queueMicrotask(()=>{if(table3D?.failed())setView(false,false)})
 }
 function queue(){
  if(gpu&&!disabled&&!raf&&canvas.isConnected)raf=requestAnimationFrame(paint)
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
  if(!frame||disabled||!canvas.isConnected)return
  try{
   const parts=[]
   let active=''
   for(const [id,item] of frame.items){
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
   if(!surface&&lastFrame&&active&&devicePixelRatio>1.25){
    const delta=now-lastFrame
    if(delta>32&&delta<550)slow++
    else slow=Math.max(0,slow-1)
    if(slow>=2)partialDisplay()
   }
   lastFrame=active?now:0
   gpu(parts,surface)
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
  const rect=desk.getBoundingClientRect()
  const scale=Math.min(devicePixelRatio||1,2.25,Math.sqrt(2420000/Math.max(1,rect.width*rect.height)))
  const width=Math.max(1,Math.round(rect.width*scale)),height=Math.max(1,Math.round(rect.height*scale))
  if(canvas.width!==width||canvas.height!==height){
   canvas.width=width
   canvas.height=height
   if(surface){surface.canvas.width=width;surface.canvas.height=height}
  }
  const key=[g.code,g.me,g.round,geometry,skin].join('|')
  const now=performance.now()
  const next=tablePieces(g,layout)
  const continuous=prior?.key===key&&!skip&&!document.hidden&&!reduced.matches&&!broken&&
   (demo||g.version===prior.version||g.version===prior.version+1)
  const prev=continuous?frame:null
  const items=new Map()
  const pool=prev?[...prev.items].filter(([id])=>id.startsWith('h')&&id!=='h'+releasedIndex):[]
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
   if(id===newDraw&&(replay||demo&&!prior||prev&&motion==='draw')){
    take(item,now,who>=0?238:0,prev?.origins[0]||next.origins[0])
   }else if(prev&&id===target&&!old){
    const source=prev.items.get('h'+releasedIndex)
    let from=who?prev.origins[who]:source&&nowPose(source,now)
    if(!who&&from&&drag?.id==='h'+releasedIndex)from=handDrag(from)
    if(!from)continue
    Object.assign(item,{from,start:now,duration:420,kind:'cast'})
   }else if(old){
    if(to.slice(0,7).every((v,k)=>Math.abs(old.to[k]-v)<.01)){
     Object.assign(item,old)
     if(to[7]!==old.to[7]||to[8]!==old.to[8]||to[9]!==old.to[9])item.to=to
    }else if(!surface||held||id[0]!=='r'){
     const from=nowPose(old,now)
     const slide=held&&Math.abs(to[0]-from[0])>24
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
  frame={items,origins:next.origins,newDraw}
  prior={key,version:g.version}
  skip=false
  queue()
 }
 function reset(){
  prior=frame=drag=null
  lastFrame=0
  skip=true
  if(raf)cancelAnimationFrame(raf)
  raf=0
 }
 function move(i,dx,dy){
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
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback('context lost')})
  buildTileAtlas().then(atlas=>{
   if(disabled)return
   gpu=tableGPU(canvas,gl,atlas,queue)
   if(frame?.newDraw&&demo&&!reduced.matches)take(frame.items.get(frame.newDraw),performance.now())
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
 return {update,move,reset,replay,dispose,failed:()=>disabled,sync(){skip=true},hasMotion:()=>gpu&&!disabled&&!reduced.matches&&!skip}
}
// END WEBGL TABLE
