function movingTile(to,from,kind,f){
 if(f>=1)return to
 const u=clamp(f,0,1),draw=kind==='draw',cast=kind==='cast'
 const ease=(v,start=0,end=1)=>{
  const p=clamp((v-start)/(end-start),0,1)
  return p*p*(3-2*p)
 }
 const mix=(a,b,t)=>a+(b-a)*t
 const dx=to[0]-from[0],dy=to[1]-from[1]
 const w=Math.max(to[3],from[3])
 const a=to.slice()
 // Distance to the lowest corner for the shader's Z * Y * X rotation.
 // Keep both the thickness and the tilted face clear of the felt.
 function support(p){
  const x=p[4],y=p[5]
  return p[3]*(.5*Math.abs(Math.sin(y))+Math.abs(Math.cos(y))*
   (.65*Math.abs(Math.sin(x))+.35*Math.abs(Math.cos(x))))
 }
 if(!draw&&!cast){
  // Inserting a draw from the right also shifts part of the row up
  // to two places rightward. Keep that group on the felt.
  const slide=kind==='slide'
  const cross=slide?(dx<0?ease(-dx/w,1.2,1.72):ease(dx/w,1.96,2.4)):0
  const travel=ease(u,.19*cross,1-.24*cross)
  for(let i=0;i<7;i++)a[i]=mix(from[i],to[i],travel)
  if(slide){
   // A tile being sorted over the row has to clear the backs first.
   const air=ease(u,0,.23)*(1-ease(u,.74,1))
   const arc=4*travel*(1-travel)
   a[2]+=mix(Math.min(3,Math.abs(dx)*.04)*arc,w*1.04*air,cross)
   a[1]-=w*.13*arc*cross
   a[5]+=Math.sign(dx)*.075*arc*cross
  }else if(to[2]>from[2]){
   const press=ease(u,0,.68)*(1-ease(u,.68,1))
   a[2]+=Math.min(3,(to[2]-from[2])*.16)*press
  }
  a[2]=Math.max(a[2],support(a))
  return a
 }

 // The hand lifts before it translates. Pitch lags behind travel, and
 // horizontal momentum dies away just before the leading corner touches.
 const hit=draw?.81:.76,t=Math.min(1,u/hit),settle=(u-hit)/(1-hit)
 const reach=clamp(Math.hypot(dx,dy)/800,0,1)
 const side=draw?(from[0]<0?-1:1):Math.sign(dx||1)
 const travel=ease(t,draw?.075:.10,.94)
 const arc=4*travel*(1-travel)
 const peak=draw?.45:.36
 const air=t<peak?ease(t,0,peak):1-((t-peak)/(1-peak))**2
 const height=draw?clamp(.83*w+34*reach,68,113):clamp(.82*w+22*reach,56,96)
 // A short, diminishing rock about the contact edge, never a second toss.
 const rock=settle>0?Math.cos(1.55*Math.PI*settle)*(1-settle)**2:ease(t,.6,1)
 const turn=ease(t,draw?.19:.12,draw?.88:.93)
 const bank=4*turn*(1-turn)
 const scale=ease(t,.09,.89)
 a[3]=mix(from[3],to[3],scale)
 a[4]=mix(from[4],to[4],turn)-(draw?.12:.21)*bank-(draw?.045:.080)*rock
 a[5]=mix(from[5],to[5],turn)+side*((draw?.31:.145)*bank+.054*rock)
 a[6]=mix(from[6],to[6],ease(t,.12,.90))-side*((draw?.16:.085)*arc+.022*rock)
 const floor=support(a),base=support(to)
 a[2]=Math.max(floor+mix(from[2]-support(from),to[2]-base,scale),
  mix(from[2],to[2],scale)+height*air+ease(t,.73,.96)*(floor-base))
 if(settle>0)a[2]+=Math.min(2.2,w*.026)*Math.sin(Math.PI*settle)*(1-settle)**2
 a[0]=mix(from[0],to[0],travel)-side*arc*(draw?Math.min(50,w*.54):8)
 // Come toward the player early on a long draw so the tile passes in
 // front of the turn indicator, including on a low landscape viewport.
 const along=draw&&side<0?ease(t,.04,.77):travel
 a[1]=mix(from[1],to[1],along)
 if(draw&&side<0)a[1]+=Math.min(119,Math.abs(dy)*.31)*4*along*(1-along)
 // Counter the camera's upward projection of a high throw. The far
 // player's hand begins close to the top of the viewport.
 if(cast){
  const toward=from[4]>1?.87*(1-ease(t,.34,.84)):clamp(.51+(570-tableH)*.0009,.45,.94)
  a[1]+=height*air*toward
 }
 return a
}
