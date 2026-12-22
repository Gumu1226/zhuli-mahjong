// Project a shallow pool or a lantern into the free space between a rack
// and the rail. Include the projection of its height when checking the edge.
// The two sides have different touch targets above them.
function nightPlace(){
 if(!showRail())return null
 const lantern=skin==='silk',room=clamp((tableH-620)/480,0,1)
 const gifts=[]
 for(const side of lantern?[3]:[3,1]){
  const left=side===3,inset=left?padL:padR
  const outer=Math.max(77,inset+7),upper=left?64:111
  const lower=seatY(side)-sideRadius()-10
  const y=Math.min((upper+lower)*.5,(left?139:155)+room*83)
  const edge=800-(800-arena().rackX+112)/onTable(800,y,30)[2]-32
  const a=lantern?1.1:left?.84:.95
  const r=Math.min((edge-outer)*.5,(y-upper)/a,(lower-y)/a,
    lantern?44+14*room:(left?62:53)+room*21)
  if(r<(lantern?29:33))continue
  const x=left?outer+r:1600-outer-r
  const height=lantern?.89:.16
  let radius=r
  for(let k=0;k<2;k++)radius=r*onTable(x,y,radius*height)[2]
  const [wx,wy]=onTable(x,y,radius*height)
  gifts.push({x,y,r,wx,wy,radius,rz:lantern?-.16:left?-.84:2.52,secondary:left?0:1})
 }
 return gifts.length?{kind:lantern?'lantern':'koi',gifts}:null
}
function stillLife(){
 if(skin==='pals'||skin==='coast')return keepsakePlace()
 if(skin!=='jade')return nightPlace()
 const item=teaPlace()
 return item?{kind:'tea',gifts:[{...item,rz:-.32,secondary:0}]}:null
}

// Ripples and the light reflected on silk live in small independent layers.
// No idle timers, no extra frame required from the WebGL table.
function nightAtmosphere(canvas){
 let element,signature=''
 function clear(){
  element?.remove()
  element=null
  delete canvas.dataset.ornament
  delete canvas.dataset.footprint
  signature=''
 }
 function update(scene,level){
  if(scene?.kind!=='koi'&&scene?.kind!=='lantern'){if(element)clear();return}
  const {kind,gifts}=scene
  const footprints=gifts.map(({x,y,r})=>[x/1600,y/tableH,r/1600].map(v=>v.toFixed(6)).join(',')).join('|')
  const key=[kind,footprints,level].join('/')
  if(key===signature&&element?.isConnected)return
  clear()
  signature=key
  canvas.dataset.ornament=kind
  canvas.dataset.footprint=footprints
  element=document.createElement('div')
  element.className='nightLight'
  element.setAttribute('aria-hidden','true')
  element.hidden=level==='low'
  for(const {x,y,r} of gifts){
   const spot=document.createElement('div')
   spot.className=kind==='koi'?'pond':'lamplight'
   spot.style.left=x/16+'%'
   spot.style.top=y*100/tableH+'%'
   spot.style.width=r*2.54/16+'%'
   spot.innerHTML='<i></i><i></i><i></i><i></i>'
   element.append(spot)
  }
  canvas.parentElement.append(element)
 }
 return {update,clear}
}
