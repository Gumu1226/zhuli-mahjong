function seat(p,side,i,active){
 const x=seatX(side),y=seatY(side),r=side%2?sideRadius():seatRadius(),c=tint()
 const mini=side%2&&miniPanel()
 const status=p.won?'已胡':!p.online?'离线':'locked' in p?(p.locked?'已选':'换牌'):p.missing!=null?'缺'+'万筒条'[p.missing]:p.chosen?'已选':'定缺'
 const nm=[...p.name],flip=side===1,s=flip?-1:1,tower=side%2&&sidePanel()
 const name=nm.slice(0,4).join('')+(nm.length>4?'…':'')
 const count=side>0&&!p.won&&p.n>0&&(side===2?skin==='moon':!showRail())
 const width=tower?123:r+117,cap=skin==='moon'?(tower?24:r):skin==='silk'?7:14
 const live=p.won||active
 const height=tower?(mini?r+48:108)+(count?29:0):r*(count?1.96:1.66)
 const lx=tower?-width*.5:flip?-width:0,ly=tower?-1:-height*.5
 const panel=(inset,dy,fill,more='')=>rect(lx+inset,ly+inset+dy,width-inset*2,height-inset*2,cap-inset,fill,more)
 const bar=panel(0,4,'#010612','opacity=".38"')+
   panel(0,2,'#030913','opacity=".8"')+
   panel(0,0,'url(#instEnamel)',edge(live?c.trim:'url(#instMetal)',live?2.45:1.65)+' stroke-opacity="'+(live?1:.66)+'"')+
   panel(1.7,0,'url(#instGloss)',edge('url(#instInset)',1.15))
 const cx=tower?0:s*(r+57),cy=tower?(mini?r+19:69):count?-r*.44:-r*.16
 const size=Math.min(22,r*.57)
 const statusY=tower?(mini?r+41:97):count?r*.14:r*.53
 const badge=txt(cx,cy,safe(name),nm.length>4?19:mini?20:22,'#fffdf7','sans-serif',700)+
   txt(cx-26,statusY,status,size,p.won?'#ffe197':p.online?c.light:'#ffc8a7','sans-serif',600)+
   txt(cx+30,statusY,(p.points>0?'+':'')+p.points,Math.abs(p.points)>=10?size*.86:size,p.points<0?'#ffb996':p.points>0?c.trim:'#f2f5f9','sans-serif',700)
 const badgeRing=disk(1,2,r+2,'#010816','opacity=".62"')+
   disk(0,0,r+1.8,'url(#instMetal)')+
   (active?disk(0,0,r+3,'none',edge(c.trim,3)):'')
 const footer=count?group('translate('+cx+' '+(tower?(mini?r+60:118):r*.725-6)+') scale('+(tower?1:r/46)+')',
   (tower?path('M-40 -12H40','none',edge('#ffffff38',1)):'')+
   group('translate(-24 -1)',range(3,k=>group('rotate('+((k-1)*19)+' 0 11)',rect(-7,-9,14,19,3,'url(#bone)',edge(c.dim,1.8)))))+
   txt(18,8,p.n+' 张',19,c.light,'sans-serif',550),'class="countRow" aria-label="手牌 '+p.n+' 张"'):''
 return group('translate('+x+' '+y+')',bar+badge+badgeRing+footer,'data-seat="'+side+'"')

}
// Project standing tiles on an oblique table. Two endpoints on the long
// edge define each tile, with the enamel facing inward and the ivory cap
// toward the camera. All adjacent tiles share a floor, never a vertical step.
function railTile(a,b){
 const [x,y,h,w,slant]=a,[u,v,k,z,next]=b
 const A=[x-slant,y-h],B=[u-next,v-k],C=[u+z-next,v-k],D=[x+w-slant,y-h]
 const E=[x+w,y],F=[u+z,v]
 const poly=(pts,fill,stroke)=>path('M'+pts.map(p=>p.join(' ')).join('L')+'Z',fill,edge(stroke,1.35))
 const shade=poly([[x-2,y+2],[u-2,v+2],[u+z+7,v+7],[x+w+7,y+6]],'#04111873','#07152844')
 const face=poly([D,C,F,E],'url(#railSide)','#112432')
 const cap=poly([A,B,C,D],'url(#railCap)','#89704b')
 const stripe=poly([[D[0]-w*.4,D[1]],[C[0]-z*.4,C[1]],C,D],'url(#glaze)','#eefad644')
 const front=poly([B,C,F,[u,v]],'url(#edgeIvory)','#6c5536')+
  poly([[C[0]-z*.4,C[1]],C,F,[u+z*.6,v]],'url(#toe)','#16202e33')
 const mix=(xx,yy)=>[0,1].map(j=>+((1-xx)*((1-yy)*D[j]+yy*E[j])+xx*((1-yy)*C[j]+yy*F[j])).toFixed(2))
 const line=(pts,color,width)=>path('M'+pts.map(p=>p.join(' ')).join('L'),'none',edge(color,width))
 const fillet=poly([mix(.115,.12),mix(.885,.12),mix(.885,.87),mix(.115,.87)],'none','#ffffd68c')
 const stamp=skin==='silk'?poly([mix(.50,.25),mix(.76,.48),mix(.5,.73),mix(.24,.48)],'#ffd3744d','#fff5bbac'):
  path('M'+mix(.27,.71)+'Q'+mix(.21,.34)+' '+mix(.75,.28)+'Q'+mix(.82,.62)+' '+mix(.27,.71),'#eaffdec9')
 const rim=line([mix(.04,.03),mix(.04,.97),mix(.965,.97)],'#041e3699',2.7)+
  line([mix(.93,.08),mix(.93,.91)],'#f1fff9ba',1.6)
 const seam=line([A,D,E],'#1c2635bb',2.25)
 const light=line([B,C,D],'#fffbece0',1.3)+line([mix(.09,.06),mix(.9,.06)],'#fff8cb88',1.4)
 return group('',shade+face+fillet+stamp+rim+front+cap+stripe+light+seam,'class="standing"')
}
function sideRail(d,n,sets){
 const {rackX,bottom,mid}=arena()
 const atRest=Math.min(500,bottom-242)
 const height=clamp(atRest*.132,30,55)
 const high=Math.max(119,mid-atRest*.54)+Math.min(86,sets*52)
 const near=Math.min(bottom-122,high+atRest)
 const width=Math.max(0,near-high-height)
 const length=Math.min(1,n/13.2)
 const outer=Math.max(padL,padR)+148
 const edgeAt=i=>{
  const t=(i/n-.5)*length+.5
  const f=t-.18*t*(1-t)
  const sz=.84+.32*t
  const rise=height*sz
  return [rackX-(rackX-outer)*f,high+width*f+rise,rise,rise*.39,rise*.29].map(v=>+v.toFixed(2))
 }
 return group(d===1?'translate(1600 0) scale(-1 1)':'',
  range(n,i=>railTile(edgeAt(i),edgeAt(i+1))),'class="rack side'+d+'"')
}

function meldSet(m,size){
 return range(3,k=>faceAt(m.t,(k-1)*size,0,size-.5,size*1.32))+
   (m.kind==='碰'?'':faceAt(m.t,0,-size*.44,size,size*1.32))
}
function ownSpacing(g){
 const {step,h}=handMetrics()
 const sets=g.players[g.me].meld.length
 const drawGap=ordered(g).at(-1)?.drawn?30:0
 const handWidth=g.hand.length*step+drawGap
 if(!sets)return {handWidth,extra:0}
 const room=1600-2*Math.max(padR,padL)-handWidth-60
 const size=Math.min(70,h*.55,room/(3.28*sets))
 const extra=sets*3.28*size+24
 return {handWidth,extra,size}
}
function racks(p,d,g){
 const {rackX}=arena()
 const n=p.won?0:p.n
 const sets=p.meld.length
 if(!d){
  if(!sets)return ''
  const {y}=handMetrics()
  const {handWidth,extra,size}=ownSpacing(g)
  const left=(1600-handWidth-extra)*.5
  return p.meld.map((m,j)=>group('translate('+(left+(j*3.28+1.55)*size)+' '+(y+7)+')',meldSet(m,size),'class="exposed"')).join('')
 }
 const count=n+3.32*sets
 if(!count)return ''
 if(d===2){
  if(centeredOpponent()){
   const k=compact()?27:31
   return p.meld.map((m,j)=>{
    const x=800+(j<2?-1:1)*(166+(j%2+.5)*3.3*k)
    return group('translate('+x+' 53)',meldSet(m,k),'class="exposed"')
   }).join('')
  }
  const visible=skin==='moon'?0:n,slots=visible+3.32*sets
  if(!slots)return ''
  const step=Math.min(39,504/slots),cy=compact()?28:38,start=800-step*slots/2
  return group('translate('+start+' '+cy+')',
   range(visible,j=>use('stood','translate('+((j+.5)*step)+' 0) scale('+(step/37)+' '+(compact()?.84:1.12)+')'))+
   p.meld.map((m,j)=>group('translate('+((visible+j*3.32+1.65)*step)+' 3)',meldSet(m,Math.min(compact()?25:32,step-1)),'class="exposed"')).join(''),
   'class="farHand"')
 }
 let result=n&&showRail()?sideRail(d,n,sets):''
 if(!sets)return result
 // Represent a public set with its tile and action at phone scale. The
 // river reader lists every meld. A concealed kong never has a face.
 const {band,top}=sideField(sets)
 const limit=Math.max(padL,padR)+154
 const size=showRail()?Math.min(46,(rackX+28-limit)/(sets*1.13)):Math.min(48,(band-16)/1.3,153/sets)
 const far=showRail()?rackX+28:538
 const offset=showRail()?143:top+size*.62
 result+=p.meld.map((m,j)=>{
  const dist=far-size*(j*1.13+.55),x=d===1?1600-dist:dist
  const hide=m.kind==='暗杠'
  const badge=hide?'暗':m.kind==='碰'?'碰':'杠'
  return group('translate('+x+' '+offset+')',faceAt(hide?null:m.t,0,0,size,size*1.25)+
   rect(-size*.52,size*.51,size*1.04,19,4,tint().dim)+
   txt(0,size*.51+15,badge,16,tint().trim),
   'class="exposed" aria-label="'+m.kind+(!hide&&m.t!=null?label(m.t):'')+'"')
 }).join('')
 return result
}
