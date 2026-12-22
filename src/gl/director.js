// Action choreography uses the same projected poses, lights and contact
// shadows as a live turn. It never owns the rules or delays an input.
function filmEase(x,start=0,end=1){
 const p=clamp((x-start)/(end-start),0,1)
 return p*p*(3-2*p)
}
function filmFloor(a){
 const c=Math.abs(Math.cos(a[5])),s=Math.abs(Math.sin(a[5]))
 return a[3]*(.5*s+c*(.65*Math.abs(Math.sin(a[4]))+.35*Math.abs(Math.cos(a[4]))))
}
function filmFlight(from,to,u,air=0,bend=0,turn=.14){
 if(u<=0)return from
 if(u>=1)return to
 const travel=filmEase(u,.04,.944),swing=4*travel*(1-travel),a=to.slice()
 for(let i=0;i<7;i++){
  const p=i===4||i===5?filmEase(u,turn,.93):travel
  const delta=to[i]-from[i]
  const arc=i>=4?delta-2*Math.PI*Math.round(delta/(2*Math.PI)):delta
  a[i]=from[i]+arc*p
 }
 const dx=to[0]-from[0],dy=to[1]-from[1],length=Math.hypot(dx,dy)||1
 a[0]-=dy/length*bend*swing
 a[1]+=dx/length*bend*swing
 a[5]+=.155*swing*Math.sign(bend)
 a[2]=Math.max(a[2],filmFloor(a))+air*swing+Math.min(2.2,to[3]*.028)*Math.sin(filmEase(u,.92,1)*Math.PI)
 return a
}
// The full opening is 108 real solids on a standard landscape. On very
// short screens the side racks are omitted, just as on the resting desk.
function openingFilm(next){
 const all=[...next.pieces]
 const unit=clamp((tableH-120)/16,18,39)
 const sources=new Map(),vacant=[],wallTiles=[]
 // Deal packets of four from adjacent slots. Start each rack on its own
 // side rather than throwing loose pieces through the other three hands.
 const sideDealer=all.some(([id])=>id==='b1.13'||id==='b3.13')
 for(let side=0;side<4;side++){
  const across=side%2===0,cols=across!==sideDealer?14:13
  const row=all.filter(([id])=>id.startsWith(side?'b'+side+'.':'h'))
   .sort((a,b)=>a[1][across?0:1]-b[1][across?0:1])
  const angle=across?0:side===1?Math.PI/2:-Math.PI/2
  for(let j=0;j<cols;j++){
   const offset=(j-(cols-1)/2)*unit*1.034
   const x=across?offset:(side===1?1:-1)*unit*8.02
   const y=across?(side===0?1:-1)*unit*7.58:offset
   for(let layer=0;layer<2;layer++){
    const wall=[x,y,unit*(.36+.714*layer),unit,side===0?-Math.PI:Math.PI,0,angle,-1,0,0]
    if(layer&&row[j])sources.set(row[j][0],{wall,dealAt:692+Math.floor(j/4)*104+(j%4)*8+side*9,duration:248})
    else vacant.push(wall)
   }
  }
 }
 for(const [id,to] of all)if(id.startsWith('w'))wallTiles.push({id,to})
 const order=(a,b)=>Math.sign(a[0])-Math.sign(b[0])||a[1]-b[1]||a[2]-b[2]||a[0]-b[0]
 vacant.sort(order)
 wallTiles.sort((a,b)=>order(a.to,b.to)).forEach(({id},i)=>{
  const wall=vacant[i]
  sources.set(id,{wall,dealAt:992+Math.round(wall[1]*.14),duration:319})
 })
 const pieces=all.map(([id,to],i)=>{
  // One-to-one permutation of 108 deck slots. This never uses wall values.
  const k=i*37%108
  const source=sources.get(id)
  if(!source)return {loose:to,pulled:to,wall:to,to,k,dealAt:0,duration:1}
  const {wall,dealAt,duration}=source
  const loose=[(k%18-8.5)*unit*1.48+Math.sin(k)*unit*.12,
   (Math.floor(k/18)-2.5)*unit*1.81+Math.cos(k*4)*unit*.1,
   unit*.36,unit,wall[4],0,.41*Math.sin(2.8*k),-1,0,0]
  const pulled=loose.slice()
  pulled[0]+=-loose[1]*.54
  pulled[1]+=loose[0]*.24
  pulled[6]+=.33
  return {loose,pulled,wall,to,k,dealAt,duration,reserve:id.startsWith('w')}
 })
 return {hide:new Set(next.pieces.keys()),duration:1450,opening:true,
  frame(parts,ms){
   for(const {loose,pulled,wall,to,k,dealAt,duration,reserve} of pieces){
    const t=ms-(k%8)*9
    if(t<265)parts.push(filmFlight(loose,pulled,t/265,1.55))
    else if(t<564)parts.push(filmFlight(pulled,wall,(t-265)/299,(k%2?47:12)+k%11,8))
    else if(ms<=dealAt)parts.push(wall)
    else parts.push(filmFlight(wall,to,(ms-dealAt)/duration,reserve?11:36,reserve?0:6,.29))
   }
   return ms<302?'shuffle':ms<690?'build':'deal'
  }
 }
}

function exchangeFilm(cue,prev,next,g){
 const hide=new Set(),arcs=[],n=g.hand.length
 const {mid}=arena()
 const covered=a=>[...a.slice(0,7),-1,0,0]
 function port(d,j){
  const angle=-d*Math.PI/2,s=Math.sin(angle),c=Math.cos(angle)
  const dx=(j-1)*49,y=clamp(tableH*.19,96,192)
  return tileAt(800+c*dx-s*218,mid+s*dx+c*y,44,-1,Math.PI,angle,12)
 }
 for(let d=0;d<4;d++){
  const dest=(d+cue.direction)%4
  for(let j=0;j<3;j++){
   const old=d?'b'+d+'.'+(j+5):'h'+(cue.offer[j]??(n-3+j))
   const id=dest?'b'+dest+'.'+(j+5):'h'+(n-3+j)
   const a=port(d,j),b=port(dest,j)
   const from=prev.items.get(old)?.to||prev.origins[d]||a
   const to=next.pieces.get(id)
   // Source offers and every other rack travel face down. Only a tile
   // entering the viewer's own hand receives a visible front on arrival.
   if(to)hide.add(id)
   const spin=cue.direction===3?1:-cue.direction
   b[6]=a[6]+spin*Math.PI/2
   arcs.push({from:covered(from),a,b,to:to||b,d,j,spin})
  }
 }
 return {hide,duration:884,
  frame(parts,ms){
   for(const {from,a,b,to,d,j,spin} of arcs){
    if(ms<233)parts.push(filmFlight(from,a,(ms-j*12)/209,35,7))
    else if(ms<571){
     // Rotate each rigid packet about the hub. Opposite seats exchange
     // along a half circle, never through the other packet at the centre.
     const p=filmEase(ms,233,571)
     const tile=port(d-spin*p,j)
     tile[2]+=19*4*p*(1-p)
     parts.push(tile)
    }else parts.push(filmFlight(b,to,(ms-571-j*10)/268,39,12,.27))
   }
   return 'exchange'
  }
 }
}

function declareFilm(cue,prev,next){
 const hide=new Set(),motions=[]
 if(cue.type==='win'){
  for(const {d} of cue.winners){
   let j=0
   for(const [id,to] of next.pieces){
    if(!id.startsWith(d?'b'+d+'.':'h'))continue
    const from=prev.items.get(id)?.to
    if(!from)continue
    hide.add(id)
    motions.push({from,to,delay:j++*12,span:415})
   }
  }
 }else{
  const old=[...prev.items].map(([id,item])=>[id,item.to])
  const fromRiver=old.find(([id])=>id[0]==='r'&&!next.pieces.has(id))?.[1]
  const rack=old.filter(([id,a])=>cue.d?id.startsWith('b'+cue.d+'.'):id[0]==='h'&&a[7]===cue.t)
  const covered=cue.kind==='暗杠'&&cue.d!==0
  for(let k=0;k<4;k++){
   const id='m'+cue.d+'.'+cue.j+'.'+k
   const to=next.pieces.get(id)
   if(!to||prev.items.has(id))continue
   let from=k===1&&fromRiver?fromRiver:rack.pop()?.[1]||prev.origins[cue.d]
   if(!from)from=tileAt(800,arena().mid,39,-1,Math.PI)
   if(covered)from=[...from.slice(0,7),-1,0,0]
   motions.push({from,to,delay:k===3?167:k*25,span:k===3?351:364})
   hide.add(id)
  }
 }
 if(!motions.length)return null
 const win=cue.type==='win'
 return {hide,duration:win?628:551,
  frame(parts,ms){
   for(const {from,to,delay,span} of motions){
    const u=(ms-delay)/span
    const a=filmFlight(from,to,u,win?3:55,win?0:-19)
    if(win&&u>0&&u<1){
     // Pivot the row about its lower edge and damp the contact on the felt.
     const press=Math.sin(Math.PI*filmEase(u,.04,.88))
     a[4]-=.095*press
     a[2]=Math.max(a[2],filmFloor(a))
     a[1]-=press*to[3]*.19
    }
    parts.push(a)
   }
   return cue.type
  }
 }
}
function turnFilm(cue,prev,next,g){
 if(cue?.type==='deal')return openingFilm(next)
 if(!cue||!prev)return null
 if(cue.type==='exchange')return exchangeFilm(cue,prev,next,g)
 if(['win','meld'].includes(cue.type))return declareFilm(cue,prev,next)
 return null
}
