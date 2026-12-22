function mostRecent(g){
 const last=g.last
 if(g.rob)return null // A pending supplemental kong is not a discard.
 if(!last||g.players[last.i]?.river.at(-1)!==last.t)return null
 return g.log.at(-1)?.includes(' 打出 ')?last:null
}
function compass(g,d,left,ask=false){
 const {mid,hubH:h,hubW:w}=arena(),last=g.rob?g.last:mostRecent(g),c=tint(),half=w/2
 const moon=skin==='moon',silk=skin==='silk'
 const a=h/2,cut=clamp(h*.15,12,26)
 // Parallel insets keep the rim even as the playfield changes height.
 const plate=(inset,fill,more='')=>{
  const x=half-inset,y=a-inset,k=cut-inset*.586
  if(!silk)return rect(-x,-y,x*2,y*2,moon?y:skin==='pals'?Math.min(y,38-inset):20-inset,fill,more)
  return path('M'+(k-x)+' '+(-y)+'H'+(x-k)+'l'+k+' '+k+'V'+(y-k)+'l-'+k+' '+k+'H'+(k-x)+'l-'+k+' -'+k+'V'+(k-y)+'Z',fill,more)
 }
 const responding=ask&&g.actions.length>0
 const turn=g.phase==='end'?'本局结束':ask?(responding?'请你回应':g.responded?'已回应':'等待回应'):d<0?'定缺中':[g.watching?'本家出牌':g.players[g.me]?.trust?'托管出牌':'轮到你','下家出牌','对家出牌','上家出牌'][d]
 const source=last?[g.watching?'本家':'我','下家','对家','上家'][(last.i+4-g.me)%4]:''
 const bright=responding||d===0&&!ask
 const radius=clamp(h*.405,32,71+9*extraRoom())
 const tx=last?(moon?h*.46:radius*.92):0
 const z=moon?'#91eaff':silk?'#ffdc87':c.trim
 const title=last?(g.rob?'抢杠 ':source+' ')+label(last.t):'血战到底'
 const slot=-half+(moon?a:radius+17)
 const rim=clamp(h*.024,2.8,4.4)
 let body=group('translate(1 6)',plate(0,'#020710',edge('#020710',4)),'opacity=".32"')+
   group('translate(.7 3)',plate(0,'#040b13',edge('#070c13',2)),'opacity=".86"')+
   plate(0,'url(#instMetal)',edge('#040912',1.6))+
   plate(rim,'url(#instInset)')+
   plate(rim+2.25,'url(#instEnamel)')+
   plate(rim+2.25,'url(#instGloss)')
 // The bead track is also useful without sound when the wall is low.
 const rail=last?half*.65:half*1.1
 const tipsColor=left<9?'#ffa77c':c.light
 if(moon&&last){
  const ring=a-rim-2
  body+=group('translate('+slot+' 0)',
   disk(0,0,ring,'url(#instInset)',edge('url(#instMetal)',2.3))+
   disk(0,0,ring-4,'url(#instEnamel)')+
   path('M'+(-ring*.96)+' '+(-ring*.28)+'a'+ring+' '+ring+' 0 0 1 '+ring*.72+' '+(-ring*.69),'none',edge('#e9ffff',2.6)+' opacity=".85"'))
 }else if(!moon){
  body+=range(4,i=>{
   const dx=(i&1?1:-1)*(half-(silk?cut+2:16)),dy=(i<2?1:-1)*(a-(silk?15:16))
   return group('translate('+dx+' '+dy+')',silk?
    path('M0 -5L3.5 0L0 5L-3.5 0Z','url(#instMetal)'):
    disk(0,0,3.5,'url(#instMetal)',edge('#07201e',1.5)))
  })
 }
 if(last){
  const shadow=rect(-radius*.7+2,-radius*.96+4,radius*1.4,radius*1.96,radius*.13,'#00050e','opacity=".56"')
  body+=group('translate('+slot+' 0)',shadow+faceAt(last.t,0,0,radius*1.45,radius*2.01),'class="lastFace'+(justDiscarded?' newFace':'')+'"')
 }
 const word=clamp(h*.189,17,31+3*extraRoom())
 // Keep the full hub as the target. Reserve the widest line for the
 // active turn, and let the last tile and remaining count frame that line.
 const span=last?2*Math.min(half-tx-(moon?14:11),tx-slot-radius*.72-5):w-42
 const titleSize=Math.min(word*.94,span/Math.max(title.length,1))
 const turnSize=Math.min(word*1.16,span/turn.length)
 body+=txt(tx,-h*.216,title,titleSize,c.light,'sans-serif',500)+
   txt(tx,h*.062,turn,turnSize,bright?z:'#edf8ff','sans-serif',bright?750:600)+
   txt(tx,h*.295,'余 '+left+' 张',word*.86,tipsColor,'sans-serif',500)+
   rect(tx-rail*.5,h*.36,rail,3,1.5,'#ffffff33')+
   rect(tx-rail*.5,h*.36,rail*clamp(left/55,0,1),3,1.5,tipsColor)
 if(d>=0)body+=group('rotate('+[0,-90,180,90][d]+') translate(0 '+(d%2?half:a)+')',
   path('M-24 -4L0 9L24 -4Z',z,edge('#fffceb',1.65))+path('M0 7L18 -3H0Z',c.dim,'opacity=".24"'))
 return group('translate(800 '+mid+')',body,'class="turnIndicator"')

}

// Silk follows the orientation of each seat. Jade keeps standing hands
// but turns the discards face-up to the reader, like the spacious moon room.
function sideField(sets=0){
 const z=arena()
 const top=Math.max(z.top+8,seatY(2)+seatRadius()+9)
 const edge=z.bottom-(tableH>=570?112:miniPanel()?2*seatRadius()+21:92)
 const band=sets&&!showRail()?clamp((edge-top)*.36,39,82):0
 return {top,edge,band}
}
function riverGrid(d,n,sets=0){
 const {top,bottom,mid,hubH,rackX}=arena()
 const side=d%2===1
 const inside=538,outer=rackX+(showRail()&&skin==='silk'?47:30)
 const w=side?inside-outer:504
 const field=sideField(sets)
 const oppTop=centeredOpponent()?field.top+3:top+4
 const y1=side?field.top+field.band:d===2?oppTop:mid+hubH/2+15
 const y2=side?field.edge:d===2?mid-hubH/2-15:bottom-4
 const h=Math.max(30,y2-y1)
 const center=side?(d===1?1600-(inside+outer)/2:(inside+outer)/2):800
 // Allocate a complete row from the first discard. A second tile must not
 // move the first one. Phone sides read horizontally in the moon room.
 const spacious=tableH>=960
 const preferred=side?(w>325?5:4)-(spacious?1:0):spacious?6:7
 const max=side?8:14
 let cols=preferred,u=0
 for(let i=preferred;i<=max;i++){
  const unit=Math.min(68+16*extraRoom(),w/i,h/(Math.ceil(n/i)*1.22))
  if(unit>u*1.06){u=unit;cols=i}
 }
 const rows=Math.ceil(n/cols)
 const x0=center-u*cols/2+u*.5
 const reserved=Math.min(h,Math.max(2,rows)*u*1.22)
 const first=side?(y1+y2-reserved)/2+u*.61:d===2?y2-u*.61:y1+u*.61
 return {u,cols,rows,x0,first,y1,y2,inside,w,h}
}
function riverPositions(d,n,sets=0){
 const {u,cols,x0,first,y1,y2,inside,w,h}=riverGrid(d,n,sets)
 const angle=orientRiver(d)
 if(Math.abs(angle)===90){
  // Six across a normal seat, four or five when the Safari bars are open.
  // Add a parallel row on the cloth instead of balancing tiles atop tiles.
  const per=clamp(Math.round(h/53),3,6),rows=Math.ceil(n/per)
  const unit=Math.min(63,w/(1.22*Math.max(rows,2)),h/per)
  const start=(y1+y2-per*unit)*.5+unit*.5
  return Array.from({length:n},(_,j)=>{
   const x=inside-(Math.floor(j/per)+.5)*unit*1.22,y=start+j%per*unit
   return {cx:d===3?x:1600-x,cy:d===3?y:y1+y2-y,u:unit,angle}
  })
 }
 return Array.from({length:n},(_,j)=>{
  const x=x0+(j%cols)*u
  return {cx:angle===180?1600-x:x,cy:first+Math.floor(j/cols)*u*1.22*(d===2?-1:1),u,angle}
 })
}
function river(p,d,last,proxy=false){
 if(!p.river.length)return ''
 const layout=riverPositions(d,p.river.length,p.meld.length)
 if(proxy)return layout.map(({cx,cy,u,angle},i)=>{
  const side=Math.abs(angle)===90,w=u*(side?1.195:.973),h=u*(side ? .973 : 1.195)
  const hit=rect(-w/2,-h/2,w,h,u*.1,'transparent','class="discardTile" data-kind="'+p.river[i]+'"')
  return group('translate('+cx+' '+cy+')',hit,'class="riverCard" data-side="'+d+'"')
 }).join('')
 const shade=layout.map(({cx,cy,u,angle})=>Math.abs(angle)===90?tileShade(cx,cy,u*1.195,u*.973):tileShade(cx,cy,u*.973,u*1.195)).join('')
 return shade+p.river.map((t,j)=>{
  const {cx,cy,u,angle}=layout[j]
  const recent=last&&j===p.river.length-1
  const fx=recent&&justDiscarded?' discarding toss'+d:''
  if(fx&&d!==0){
   const {rackX,mid}=arena()
   const rail=showRail()?rackX-54:(d===3?padL:padR)+110
   const x=d===2?800:d===3?rail:1600-rail
   const y=d===2?48:mid-48
   root.style.setProperty('--from-x',(x-cx).toFixed(1)+'px')
   root.style.setProperty('--from-y',(y-cy).toFixed(1)+'px')
  }
  const w=u*.973,h=u*1.195
  // Turn the engraving for the side seats, keeping the raised lip and
  // the cast shadow facing the camera on all four sides of the table.
  const side=Math.abs(angle)===90
  const face=angle===0?faceAt(t,0,0,w,h):
   group('scale('+(side?h/80:w/80)+' '+(side?w/110:h/110)+')',
     use('shell','translate(-40 -55)')+
     use('suit'+t,'translate(0 -7) '+(side?'scale(.78 1.22) ':'')+'rotate('+angle+') translate(-40 -48)'))
  const mark=rect(-w/2,-h/2,w,h,u*.1,recent?'#ffba181a':'#ffd43355',edge(recent?'#ff8325':'#ffdd31',Math.min(4,u*.09))+(recent?'':' class="echo" opacity="0"'))
  const flag=recent?path('M'+(w*.06)+' '+(-h*.49)+'h'+(w*.43)+'v'+(w*.43)+'Z','#ec471c'):''
  return group('translate('+cx+' '+cy+')',group('',
   face+group('rotate('+angle+')',mark+flag),
   'class="discardTile'+fx+'" data-kind="'+t+'"'),'class="riverCard" data-side="'+d+'"')
 }).join('')
}

// The server state and table geometry determine the standing tiles and
// rivers. A tap changes just the hand and the matching discard highlights.
let drawnTable
function board(g){
 const proxy=use3D&&root.hasAttribute?.('data-gl')
 const flips=!g.review&&tableEvent?.type==='win'?tableEvent.winners.map(w=>w.i):[]
 // Keep the already-mounted SVG on the first tap. The next river update
 // swaps it for hit targets. Geometry includes use3D for context recovery.
 const view=JSON.stringify([geometry,skin,g.code,g.round,g.phase,g.direction,g.dice,g.turn,g.left,g.me,flips,
  g.players,g.log.at(-1),g.last,g.hand,g.offer,g.responded,g.phase==='ask'?g.actions:null,g.phase==='swap'?picks:null,demo&&$('.scenes')?.hidden])
 if(drawnTable?.view===view)return drawnTable.art
 const swapping=g.phase==='swap'||(g.phase==='choose'&&g.direction)
 const active=swapping||g.phase==='choose'?-1:(g.turn+4-g.me)%4
 const last=mostRecent(g)
 let content=''
 for(let i=0;i<4;i++){
  const p=g.players[i],d=(i+4-g.me)%4
  const groupTiles=(proxy?'':racks(p,d,g))+river(p,d,last?.i===i,proxy)
  content+=(use3D?group('',groupTiles,'class="tileLayer"'):groupTiles)+seat(p,d,i,active===d,flips.includes(i))
 }
 const bx=Math.max(27,padL+20),by=compact()?35:48
 const guide=demo&&$('.scenes')?.hidden
 const badge=g.solo?'':demo&&!g.review?group('translate('+bx+' '+by+')',
  rect(-9,-27,247,55,skin==='silk'?5:27,tint().dim,'opacity=".89"')+
  path(guide?'M10 -2H38M10 -9H38M13 7L24 15L35 7':'M10 7H38M10 14H38M13 -4L24 -12L35 -4','none',edge(tint().trim,3))+
  txt(51,9,guide?'展开底栏':'收起底栏',25,'#fffbea','sans-serif',630,'start')+
  txt(196,8,'演示',21,tint().light,'sans-serif',500)):
  group('translate('+bx+' '+by+')',rect(-9,-25,296,50,skin==='silk'?5:25,tint().dim,'opacity=".8"')+
  path('M10 0L26 -13L42 0V15H14V0M23 14V3H32V14','none',edge(tint().trim,3))+
  txt(54,9,g.code,26,'#fffbea','sans-serif',650,'start')+
  path('M216 -13V13','none',edge('#ffffff55',1.4))+
  txt(250,8,(g.round||1)+(g.rules?'/'+g.rules.rounds:'')+' 局',g.rules?18:21,tint().light,'sans-serif',500))
 content+=(swapping?swapBoard(g):compass(g,active,g.left,g.phase==='ask'))+badge
 drawnTable={view,art:content}
 return content
}
