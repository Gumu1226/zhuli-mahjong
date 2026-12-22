// Lay out a landscape playfield at the actual aspect ratio. Only the edges
// that can be covered by a sensor or the home indicator are reserved for input.
let tableH=750, padL=0, padR=0, bleedT=0, bleedB=0
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n))
const gapY=()=>tableH-750
const compact=()=>tableH<740
// Tall landscapes can show a larger tile face while keeping the physical
// height/width ratio. The hand, the hit areas, and the centre scale together.
const extraRoom=()=>clamp((tableH-830)/230,0,1)
function handMetrics(){
 const h=compact()?clamp(Math.round(tableH*.235),102,139):139+Math.round(13*extraRoom())
 const step=Math.min(99+8*extraRoom(),h*.851,(1600-2*Math.max(padL,padR)-40)/14)
 const lift=compact()?Math.round(h*.145):22
 const base=compact()?15.5:31.5
 const y=tableH-base-h*.5
 const top=y-h*.5-lift
 return {h,step,lift,base,y,top}
}
function arena(){
 const top=compact()?58:82
 const bottom=handMetrics().top-12
 const mid=(top+bottom)*.5
 const span=bottom-top
 const hubH=clamp(span*(skin==='moon'?.34:.36),85,185+21*extraRoom())
 const hubW=clamp(2*hubH+42,242,336+40*extraRoom())
 const railPad=Math.max(padL,padR)
 // Leave enough room for both a side portrait and a face-up meld at
 // the projected centre of the rail, including the landscape cutout.
 const standing=use3D?Math.max(303,railPad+289):Math.min(352,303+railPad*.4)
 const rackX=showRail()?standing:railPad+(sidePanel()?158:222)
 return {top,bottom,mid,span,hubH,hubW,rackX}
}
const centerY=()=>arena().mid
const centeredOpponent=()=>!use3D&&skin==='moon'&&tableH>=668
function seatX(d){
 if(d===0)return Math.max(80,padL+51)
 if(d===2)return centeredOpponent()?741:1105
 const inset=d===3?padL:padR
 const near=sidePanel()?Math.max(84,inset+(use3D&&showRail()?63:74)):Math.max(72,inset+51)
 return d===1?1600-near:near
}
const seatRadius=()=>miniPanel()?clamp(Math.round(36+(tableH-470)*.08),35,44):clamp(Math.floor((tableH-240)/5.4),32,45)
const sideRadius=()=>miniPanel()?clamp(Math.round(33+(tableH-476)*.12),31,43):seatRadius()
function seatY(d){
 const {mid,bottom}=arena(),r=seatRadius()
 if(d===0)return compact()?bottom-r-4:bottom-40.5
 if(d===2)return compact()?r+5:55
 if(miniPanel())return 83+sideRadius()+clamp((tableH-470)*.38,0,39)
 if(sidePanel())return clamp(mid-60,159,bottom-213)
 if(tableH<470)return d===1?(bottom+8)/2:Math.min(mid-10,bottom-3*r-14)
 return Math.min(mid-23,bottom-152)
}

function boardHeight(width,height){
 if(!width||!height)return 750
 return Math.max(280,Math.round(1600*height/width))
}
let geometry='',tableHidden=false
function positionSeats(){
 const set=(k,v)=>root.style.setProperty('--'+k,v)
 for(let i=0;i<4;i++){
  set('seat'+i,(seatY(i)*100/tableH)+'%')
  set('sx'+i,seatX(i)/16+'%')
 }
 set('portrait',seatRadius()*1.965/16+'cqw')
 set('side-face',sideRadius()*1.965/16+'cqw')
}
function fitTable(){
 const floor=$('.floor'),box=floor?.getBoundingClientRect?.()
 if(!box)return
 if(!box.width||!box.height){
  if(!tableHidden){
   tableHidden=true
   refreshAtmosphere()
   cancelStroke();pauseTraining();table3D?.sync()
   if(playback?.playing){clearTimeout(playback.timer);playback.playing=false}
  }
  return
 }
 const restored=tableHidden
 tableHidden=false
 if(restored)refreshAtmosphere()
 if(restored&&state)skipEffects=true
 const css=globalThis.getComputedStyle?.(floor)
 const spacing=k=>Math.round((parseFloat(css?.[k])||0)*1600/box.width)
 bleedT=spacing('paddingTop');bleedB=spacing('paddingBottom')
 padL=spacing('paddingLeft');padR=spacing('paddingRight')
 const next=boardHeight(box.width,Math.max(1,box.height-(bleedT+bleedB)*box.width/1600))
 const hash=[next,padL,padR,bleedT,bleedB,Math.round(box.width),use3D].join('/')
 if(!restored&&hash===geometry)return
 cancelStroke()
 geometry=hash;tableH=next
 root.toggleAttribute('data-roomy',next>750)
 root.toggleAttribute('data-short',next<690)
 root.toggleAttribute('data-tight',next<552)
 root.toggleAttribute('data-inset',padR>32)
 const set=(k,v)=>root.style.setProperty('--'+k,v)
 positionSeats()
 const hand=handMetrics()
 set('step',hand.step/16+'%')
 set('hit-base',Math.max(0,hand.base-15.75)/16+'cqw')
 set('hit-size',(hand.h+21.5)/16+'cqw')
 set('lift',hand.lift/16+'cqw')
 set('action-y',(tableH-hand.top+10)/16+'cqw')
 set('safe-h',(next/16)+'cqw')
 const {mid,hubW,hubH}=arena()
 set('hub-w',hubW/16+'cqw')
 set('hub-h',hubH/16+'cqw')
 set('hub-y',mid/16+'cqw')
 if(playback)drawPlayback()
 else if(state&&!['wait','end'].includes(state.phase))render()
}
function watchTable(){
 const viewport=globalThis.visualViewport
 const sync=()=>{
  if(viewport&&Math.abs(viewport.scale-1)<.02&&viewport.height>0&&
     !document.activeElement?.matches?.('input,textarea')){
   root.style.setProperty('--visible-h',Math.round(viewport.height*100)/100+'px')
  }
  fitTable()
 }
 sync()
 if(globalThis.ResizeObserver)new ResizeObserver(fitTable).observe($('.floor'))
 if(!globalThis.addEventListener)return
 let raf=0
 const refresh=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;sync()})}
 viewport?.addEventListener('resize',refresh)
 globalThis.addEventListener('resize',refresh)
 globalThis.addEventListener('pageshow',refresh)
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){table3D?.sync();return}
  if(tableHidden)return
  if(playback)drawPlayback()
  else if((demo||training)&&state&&!['wait','end'].includes(state.phase)){
   skipEffects=true
   render()
  }
 })
 document.addEventListener('focusout',refresh)
}
