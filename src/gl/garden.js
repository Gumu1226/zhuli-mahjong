// A solid rail runs along each side of the visible playing area. The camera
// moves with the device, so align both ends on the felt before applying roll.
function joinery(){
 const borders=[],fillets=[]
 for(const sign of [-1,1]){
  const a=onTable(800+sign*765,0,19),b=onTable(800+sign*851,tableH,19)
  const angle=Math.atan2(a[0]-b[0],b[1]-a[1])
  const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2
  borders.push(x,y,-4,1,0,0,angle,0,2,sign,0,0)
  for(const dx of [-27,26]){
   fillets.push(x+Math.cos(angle)*dx,y+Math.sin(angle)*dx,18.6,1,0,0,angle,0,3,sign,dx,0)
  }
 }
 return {borders,fillets}
}

// Keep the cup off the 4th player's rack, outside the opening swap panel,
// the safe inset and the upper-left controls. Tiny landscapes stay uncluttered.
function teaPlace(){
 if(skin!=='jade'||!showRail())return null
 const d=clamp((tableH-640)/440,0,1),{rackX}=arena()
 const y=134+d*56,outer=77+padL*.36
 const edge=800-(800-rackX+112)/onTable(800,y,20)[2]-29
 const r=Math.min(50+14*d,(edge-outer)/2,(seatY(3)-sideRadius()-y-7)/.82)
 if(r<32)return null
 const x=outer+r,[wx,wy,k]=onTable(x,y,0)
 return {wx,wy,radius:r*k,x,y,r}
}
function gardenAtmosphere(canvas){
 let wisp,signature=''
 function clear(){
  wisp?.remove()
  wisp=null
  signature=''
  delete canvas.dataset.tea
 }
 function update(tea,level){
  if(!tea){if(wisp)clear();return}
  const {x,y,r}=tea
  const next=[x,y,r,tableH,level].join('/')
  if(signature===next&&wisp?.isConnected)return
  signature=next
  canvas.dataset.tea=[x/1600,y/tableH,r/1600].map(v=>v.toFixed(6)).join(',')
  if(!wisp){
   wisp=document.createElement('div')
   wisp.className='gardenBreath'
   wisp.setAttribute('aria-hidden','true')
   // Two narrow, translucent trails evaporate over the tea, independent of
   // the render loop. Their local clip keeps compositor surfaces very small.
   wisp.innerHTML='<svg viewBox="0 0 100 146" fill="none" aria-hidden="true"><g><path d="M43 145C83 104 5 77 47 33Q67 12 53 0Q76 19 53 44C22 82 93 110 43 145" fill="#f6fffd"/></g><g><path d="M58 144C39 121 91 100 57 67Q38 47 51 28Q26 49 47 72C79 110 24 115 58 144" fill="#fffbea"/></g></svg>'
  }
  if(!wisp.isConnected)canvas.parentElement.append(wisp)
  wisp.hidden=level==='low'
  wisp.style.left=((x-r*.56-5)/16)+'%'
  wisp.style.top=((y-r*.42)*100/tableH)+'%'
  wisp.style.width=(r*1.12/16)+'%'
  if(!wisp.lastElementChild.matches('i')){
   for(let i=0;i<4;i++)wisp.append(document.createElement('i'))
  }
 }
 return {update,clear}
}
