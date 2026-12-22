// Project back from the existing tap grid onto a horizontal world plane.
// This keeps the same physical target on a phone and a wide tablet.
function onTable(sx,sy,z){
 const q=sy-tableH*.5,D=glDistance
 const y=(q*(D-glSin*z)+D*glCos*z)/(D*glSin+q*glCos)
 const k=(D-glCos*y-glSin*z)/D
 return [(sx-800)*k,y,k]
}
function tileAt(x,y,unit,t,rx=0,rz=0,up=0,mark=0,tone=0){
 const floor=.65*Math.abs(Math.sin(rx))+.35*Math.abs(Math.cos(rx))
 let w=unit
 for(let i=0;i<3;i++)w=unit*onTable(x,y,w*floor+up)[2]
 const z=floor*w+up+.25
 const [wx,wy]=onTable(x,y,z)
 return [wx,wy,z,w,rx,0,rz,t,mark,tone]
}
function tablePieces(g,layout){
 const pieces=new Map(),origins=[]
 const {y,step,lift}=handMetrics(),{top,bottom,rackX}=arena()
 const {handWidth,extra,size}=ownSpacing(g)
 const recent=mostRecent(g),canPlay=g.actions.some(a=>a.startsWith('打'))
 const pi=Math.PI
 for(const {i,t,x} of layout){
  const up=raised.items.has(i)
  const off=g.phase==='swap'?!up&&!selectable(g,i):g.phase==='play'&&g.turn===g.me&&canPlay&&!g.actions.includes('打'+t)
  const held=g.players[g.me].won?tileAt(x,y-15,step*.935,t,0):
   tileAt(x,y-(up?lift+4:0),step*.949,t,up?-.34:-.203,0,up?17:0,up?2:0,up?1:off?-1:0)
  pieces.set('h'+i,held)
 }
 function meld(m,j,d,cx,cy,u,angle,worldSpace=false){
  const hidden=d&&m.kind==='暗杠'
  const n=m.kind==='碰'?3:4
  for(let k=0;k<n;k++){
   const off=k===3?0:(k-1)*u
   const x=cx+Math.cos(angle)*off,y=cy+Math.sin(angle)*off,t=hidden?-1:m.t
   const tile=worldSpace?[x,y,u*.336,u*.955,0,0,angle,t,0,0]:tileAt(x,y,u*.955,t,0,angle)
   if(k===3)tile[2]+=tile[3]*.704
   if(hidden)tile[4]=pi
   pieces.set('m'+d+'.'+j+'.'+k,tile)
  }
 }
 g.players.forEach((p,i)=>{
  const d=(i+4-g.me)%4,sets=p.meld.length
  const n=p.n,count=n+3.32*sets
  if(!d){
   p.meld.forEach((m,j)=>meld(m,j,d,(1600-handWidth-extra)*.5+(j*3.28+1.55)*size,y+6,size,0))
  }else if(d===2){
   const u=Math.min(compact()?34:39,494/Math.max(count,1)),cy=top*.5
   const start=800-u*count*.5
   for(let j=0;j<n;j++){
    const back=tileAt(start+(j+.5)*u,cy+(p.won?12:0),u*.972,-1,p.won?pi:pi/2)
    pieces.set('b2.'+j,back)
    origins[2]=back
   }
   p.meld.forEach((m,j)=>meld(m,j,2,start+(n+j*3.32+1.65)*u,cy,u,0))
  }else{
   const sign=d===1?1:-1,edge=d===1?1600:0
   const high=top+74,low=bottom-97
   const far=onTable(800,high,0)[1],near=onTable(800,low,0)[1]
   const u=clamp((near-far)/Math.max(count,13),15,51)
   const x=sign*(800-(showRail()?rackX-112:Math.max(padL,padR)+165))
   const left=(far+near-count*u)*.5
   for(let j=0;j<n;j++){
    const back=[x+sign*(p.won?9:0),left+(j+.5)*u,(p.won?.35:.65)*u,u*.969,p.won?pi:pi/2,0,sign*pi/2,-1,0,0]
    if(showRail())pieces.set('b'+d+'.'+j,back)
    origins[d]=back
   }
   // Only the public wall count is known. Render two banks of covered
   // pairs, taking the foremost pair from alternating sides.
   if(showRail()){
    const unit=Math.min(40,(near-far)/14.8)
    const wallX=x-sign*(.45*u+.79*unit+6)
    const slots=Math.ceil(g.left/2)
    for(let j=d===1?0:1;j<slots;j+=2){
     const cy=far+(near-far)*.50+(Math.floor(j/2)-Math.floor(slots/2)*.5+.50)*unit*1.045
     const levels=Math.min(2,g.left-j*2)
     for(let k=0;k<levels;k++){
      const back=[wallX,cy,unit*(.353+k*.704),unit,pi,0,sign*pi/2,-1,0,0]
      pieces.set('w'+j+'.'+k,back)
      if(j===slots-1)origins[0]=back
     }
    }
   }
   p.meld.forEach((m,j)=>{
    if(showRail()){
     meld(m,j,d,x,left+(n+j*3.32+1.66)*u,u,-sign*pi/2,true)
    }else{
     const field=sideField(sets)
     const scale=Math.min(field.band*.60,(538-rackX-10)/(3.32*sets))
     meld(m,j,d,edge-sign*(538-(j*3.32+1.65)*scale),field.top+field.band*.5,scale,0)
    }
   })
  }
  const pos=riverPositions(d,p.river.length,sets)
  p.river.forEach((t,j)=>{
   const {cx,cy,u,angle}=pos[j]
   const last=recent?.i===i&&j===p.river.length-1
   const mark=last?1:g.hand[selected]===t?2:0
   pieces.set('r'+d+'.'+j,tileAt(cx,cy,u*.907,t,0,angle*pi/180,0,mark,0))
  })
 })
 return {pieces,origins}
}
