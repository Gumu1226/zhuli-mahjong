function seatValue(n,x,y,size,width,total=false,anchor='middle'){
 const value=signed(n),ink=n<0?'#ffb996':n>0?tint().trim:'#f2f5f9'
 const attr='data-score="'+(total?'total':'round')+'" aria-label="'+(total?'累计':'本局')+' '+value+'"'
 // Compress long scores horizontally so that their baselines never move.
 const fit=(value.length*.63+.18)*size>width?' textLength="'+width+'" lengthAdjust="spacingAndGlyphs"':''
 return txt(x,y,value,size,ink,'sans-serif',700,anchor,attr+fit)
}
function seatTotals(p,x,y,row,narrow=false){
 const half=narrow?25:44,size=Math.min(row*.93,21)
 const line=(label,n,baseline,total)=>
  txt(x-half,baseline,label,Math.min(row*.82,narrow?15:18),tint().light,'sans-serif',600,'start')+
  seatValue(n,x+half,baseline,size,narrow?34:49,total,'end')
 return line(narrow?'局':'本局',p.points,y,false)+line(narrow?'总':'累计',p.total,y+row,true)
}
function seatName(p,x,y,size,anchor='middle'){
 const chars=[...p.name]
 const name=chars.length>4?chars.slice(0,2).join('')+'…':p.name
 const fit=chars.length>=3?'textLength="50" lengthAdjust="spacingAndGlyphs"':''
 return txt(x,y,safe(name),size,'#fffdf7','sans-serif',700,anchor,fit)
}
// Keep a face-up copy on the nameplate, outside the WebGL tile layer. A
// shared discard can then belong to two winners without changing any rack.
function winBadge(p,cx,cy,s,h,flip){
 const t=p.winTile,w=h*.76
 const x=cx-s*26,tx=cx+s*29
 const row=h*.31
 const words=seatName(p,x,cy-row*.69,Math.min(17,row*.9))+
  (p.total!=null?seatTotals(p,x,cy+row*.31,row,true):
   txt(x,cy+row*.31,'已胡',Math.min(18,row*.9),'#ffe197')+
   seatValue(p.points,x,cy+row*1.31,Math.min(21,row),50))
 const rim=rect(-w/2-1,-h/2-1,w+2,h+2,7,'url(#instInset)',edge('url(#gilt)',2))
 const back=flip?group('',faceAt(null,0,0,w,h),'class="winBack"'):''
 const face=group('',faceAt(t,0,0,w,h),'class="winFront"')
 return words+group('translate('+tx+' '+cy+')',rim+back+face,
  'class="winTile'+(flip?' winFlip':'')+'" data-kind="'+t+'" role="img" aria-label="'+safe(p.name)+' 胡牌 '+label(t)+'"')
}
function seat(p,side,i,active,reveal=false){
 const x=seatX(side),y=seatY(side),r=side%2?sideRadius():seatRadius(),c=tint()
 const mini=side%2&&miniPanel()
 const status=p.won?'已胡':p.missing!=null?'缺'+'万筒条'[p.missing]:p.trust?'托管':!p.online?'离线':'locked' in p?(p.locked?'已选':'换牌'):p.chosen?'已选':'定缺'
 const nm=[...p.name],flip=side===1,s=flip?-1:1,tower=side%2&&sidePanel()
 const name=nm.slice(0,4).join('')+(nm.length>4?'…':'')
 const count=side>0&&!p.won&&p.n>0&&(side===2?skin==='moon':!showRail())
 const width=tower?123:r+117,cap=skin==='moon'?(tower?24:r):skin==='silk'?7:14
 const live=p.won||active
 const show=p.won&&Number.isInteger(p.winTile)&&p.winTile>=0&&p.winTile<27
 const base=tower?(mini?r+48:108)+(count?29:0):r*(count?1.96:1.66)
 const height=tower&&(show||p.total!=null&&!count)?r+(mini?69:82):base
 const lx=tower?-width*.5:flip?-width:0,ly=tower?-1:-height*.5
 const panel=(inset,dy,fill,more='')=>rect(lx+inset,ly+inset+dy,width-inset*2,height-inset*2,cap-inset,fill,more)
 const bar=panel(0,4,'#010612','opacity=".38"')+
   panel(0,2,'#030913','opacity=".8"')+
   panel(0,0,'url(#instEnamel)',edge(live?c.trim:'url(#instMetal)',live?2.45:1.65)+' stroke-opacity="'+(live?1:.66)+'"')+
   panel(1.7,0,'url(#instGloss)',edge('url(#instInset)',1.15))
 const cx=tower?0:s*(r+57),cy=tower?(mini?r+19:69):count?-r*.44:-r*.16
 const size=Math.min(22,r*.57)
 const statusY=tower?(mini?r+41:97):count?r*.14:r*.53
 const row=(height-(tower?r:0)-6)/(count?4:3)
 const first=(tower?r:-height/2)+3+row*.81
 const badge=show?winBadge(p,cx,tower?(height+r)/2:0,s,tower?height-r-12:height-5,reveal):
   p.total!=null?
   seatName(p,cx-44,first,Math.min(row*.9,17),'start')+
   txt(cx+44,first,status,Math.min(row*.9,17),p.won||p.trust?'#ffe197':p.online?c.light:'#ffc8a7','sans-serif',600,'end')+
   seatTotals(p,cx,first+row,row):
   txt(cx,cy,safe(name),nm.length>4?19:mini?20:22,'#fffdf7','sans-serif',700)+
   txt(cx-26,statusY,status,size,p.won||p.trust?'#ffe197':p.online?c.light:'#ffc8a7','sans-serif',600)+
   seatValue(p.points,cx+30,statusY,Math.abs(p.points)>=10?size*.86:size,51)
 const badgeRing=disk(1,2,r+2,'#010816','opacity=".62"')+
   disk(0,0,r+1.8,'url(#instMetal)')+
   (active?disk(0,0,r+3,'none',edge(c.trim,3)):'')
 const footY=p.total!=null?first+row*2.67:tower?(mini?r+60:118):r*.725-6
 const scale=p.total!=null?Math.min(1,row/24):tower?1:r/46
 const footer=count?group('translate('+cx+' '+footY+') scale('+scale+')',
   (tower&&p.total==null?path('M-40 -12H40','none',edge('#ffffff38',1)):'')+
   group('translate(-24 -1)',range(3,k=>group('rotate('+((k-1)*19)+' 0 11)',rect(-7,-9,14,19,3,'url(#bone)',edge(c.dim,1.8)))))+
   txt(18,8,p.n+' 张',19,c.light,'sans-serif',550),'class="countRow" aria-label="手牌 '+p.n+' 张"'):''
 return group('translate('+x+' '+y+')',bar+badge+badgeRing+footer,'data-seat="'+side+'"'+
   (p.trust&&!p.won&&p.missing!=null?' aria-label="'+safe(p.name)+' 托管 '+status+'"':''))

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
