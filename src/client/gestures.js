// Capture the chosen physical copy (including duplicates) for the flight only.
// The card never leaves the hand until the server has confirmed the discard.
let launched=null,releasedIndex=-1
function submitTile(i,up=0,dx=0){
 if(!canThrow(i))return
 const card=cardLayout(state).find(v=>v.i===i)
 if(!card)return
 const {h,lift}=handMetrics()
 const distance=clamp(up,0,h*1.48)
 const y=card.y-(selected===i?lift:0)-distance
 launched={geometry,x:card.x+dx,y,i,seat:state.me,t:card.t,room:state.code,round:state.round}
 if(demo||state.solo)selected=i
 else{
  const face=$('[data-hand="'+i+'"]')
  face?.setAttribute?.('data-pending','')
  if(up>0){
   const grip=face?.querySelector?.('.grip')
   grip?.setAttribute('transform','translate('+(dx*99/handMetrics().step).toFixed(1)+' '+(-distance*139/h).toFixed(1)+')')
   moveShadow($('[data-cast="'+i+'"]'),dx,-distance)
  }
 }
 send('打'+card.t)
}
function clearPending(){
 table3D?.move(null)
 root.removeAttribute?.('data-drag-edge')
 const tile=$('[data-pending]')
 if(tile?.dataset?.hand!=null)$('[data-cast="'+tile.dataset.hand+'"]')?.removeAttribute('transform')
 tile?.querySelector?.('.grip')?.removeAttribute('transform')
 tile?.removeAttribute?.('data-pending')
}
function pointOfRelease(g){
 const q=g.players[g.me],n=q.river.length
 const shot=launched
 launched=null
 const j=n-1
 if(!shot||!n||shot.geometry!==geometry||shot.seat!==g.me||
    shot.t!==q.river[j]||shot.room!==g.code||shot.round!==g.round){
  root.style.setProperty('--throw-x','0px');root.style.setProperty('--throw-y','140px')
  return
 }
 releasedIndex=shot.i
 const target=riverPositions(0,n)[j]
 const dx=shot.x-target.cx
 const dy=shot.y-target.cy
 root.style.setProperty('--throw-x',dx.toFixed(2)+'px')
 root.style.setProperty('--throw-y',dy.toFixed(2)+'px')
}

function pick(i){
 if(state.phase==='swap')return selectOffer(i)
 if(!state.actions.includes('打'+state.hand[i]))return
 if(selected===i)return submitTile(i)
 selected=i;render()
}

// A tap selects a tile. A deliberate upward stroke releases it in one go.
// Validate again at release so a stale pointer cannot act on a new hand.
let stroke=null,swallowed=false
function canThrow(i){
 return state?.phase==='play'&&state.turn===state.me&&state.hand[i]!=null&&
  state.actions.includes('打'+state.hand[i])&&!layer&&!broken&&(demo||(!busy||busy==='state')&&!queued)
}
function threshold(dx,dy,h){
 return -dy>=Math.max(28,Math.min(h*.53,68))&&-dy>Math.abs(dx)*1.36
}
function moveShadow(shadow,dx,dy){
 shadow?.setAttribute('transform','translate('+(dx-dy*.035).toFixed(1)+' '+(dy*.89).toFixed(1)+')')
}
function cancelStroke(discardClick=true,commit=false){
 if(!stroke)return
 const old=stroke;stroke=null
 old.shadow?.removeAttribute('transform')
 old.grip.removeAttribute('transform')
 old.face.removeAttribute('data-push')
 if(old.drag){
  if(!commit)table3D?.move(null)
  root.removeAttribute('data-dragging')
  if(!commit||demo)root.removeAttribute('data-drag-edge')
  if(old.hint)old.hint.hidden=true
  if(!commit&&old.grip.isConnected&&globalThis.matchMedia?.('(prefers-reduced-motion: no-preference)').matches){
   old.grip.animate?.([{transform:'translate('+old.tx+'px,'+old.ty+'px)'},{transform:'translate(0,0)'}],
     {duration:135,easing:'cubic-bezier(.24,.76,.36,1)'})
  }
 }
 if(discardClick)swallowed=true
}
root.addEventListener('pointerdown',e=>{
 if(stroke||e.isPrimary===false){cancelStroke();return}
 swallowed=false
 const target=e.target.closest?.('.handKey')
 if(!target||target.disabled||e.button!==0)return
 const i=Number(target.dataset.pick)
 if(!canThrow(i))return
 const face=$('[data-hand="'+i+'"]'),grip=face?.querySelector('.grip')
 if(!grip)return
 for(const tween of grip.getAnimations?.()||[])tween.cancel()
 const rect=target.getBoundingClientRect(),board=$('#desk').getBoundingClientRect()
 const width=board.width,position=(rect.x+rect.width/2-board.left)/width
 stroke={i,face,grip,target,shadow:$('[data-cast="'+i+'"]'),id:e.pointerId,x:e.clientX,y:e.clientY,h:rect.height,scale:1600/width,
  round:state.round,v:state.version,hand:state.hand.join(','),drag:false,hint:$('.dragHint'),kind:label(state.hand[i]),
  edge:position<.26?'left':position>.61?'right':'middle'}
 try{target.setPointerCapture(e.pointerId)}catch{}
})
root.addEventListener('pointermove',e=>{
 const s=stroke
 if(!s||e.pointerId!==s.id)return
 const dx=e.clientX-s.x,dy=e.clientY-s.y
 if(!s.drag&&dx*dx+dy*dy<100)return
 if(!s.drag)root.setAttribute('data-drag-edge',s.edge)
 s.drag=true
 if(e.cancelable)e.preventDefault()
 const {step,h}=handMetrics()
 const tx=clamp(dx*s.scale*.22,-24,24)*99/step
 const ty=clamp(dy*s.scale,-h*1.48,6)*139/h
 s.tx=tx.toFixed(1);s.ty=ty.toFixed(1)
 s.grip.setAttribute('transform','translate('+s.tx+' '+s.ty+')')
 moveShadow(s.shadow,tx*step/99,ty*h/139)
 table3D?.move(s.i,tx*step/99,ty*h/139)
 const release=threshold(dx,dy,s.h)
 if(s.ready===release)return
 s.ready=release
 const phase=release?'release':'move'
 root.setAttribute('data-dragging',phase)
 s.face.setAttribute('data-push',phase)
 if(s.hint){
  s.hint.textContent=release?'松手打出 '+s.kind+(s.edge==='right'?'\n':' · ')+'滑回取消':'松手取消'
  s.hint.hidden=false
 }
})
root.addEventListener('pointerup',e=>{
 const s=stroke
 if(!s||e.pointerId!==s.id)return
 const dx=e.clientX-s.x,dy=e.clientY-s.y
 const drag=s.drag||dx*dx+dy*dy>=100
 const valid=canThrow(s.i)&&s.target.isConnected&&s.face.isConnected&&
  state.round===s.round&&state.version===s.v&&state.hand.join(',')===s.hand
 const commit=drag&&valid&&threshold(dx,dy,s.h)
 cancelStroke(drag||!valid,commit)
 if(!commit)return
 if(e.cancelable)e.preventDefault()
 clickTile()
 submitTile(s.i,-dy*s.scale,clamp(dx*s.scale*.22,-24,24))
})
for(const k of ['pointercancel','lostpointercapture']){
 root.addEventListener(k,e=>{if(stroke?.id===e.pointerId)cancelStroke()})
}
globalThis.addEventListener?.('blur',()=>cancelStroke())
document.addEventListener?.('visibilitychange',()=>{if(document.hidden)cancelStroke()})
