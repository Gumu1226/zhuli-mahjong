function ordered(g){
 let arr=g.hand.map((t,i)=>({t,i}))
 const drawn=g.log.length>0&&!g.log.at(-1)?.startsWith('换三张 · ')&&g.turn===g.me&&g.phase==='play'&&g.hand.length%3===2&&!g.afterPung&&!g.log.at(-1)?.startsWith(g.players[g.me].name+' 碰')
 const newTile=drawn?arr.pop():null
 if(sortOn)arr.sort((a,b)=>a.t-b.t)
 if(newTile)arr.push({...newTile,drawn:true})
 return arr
}
function cardLayout(g){
 const items=ordered(g),{step,y}=handMetrics()
 const {handWidth,extra}=ownSpacing(g)
 // Leave the draw slot at the right of a closed hand. Discarding the
 // newest tile should not move thirteen other tiles under the fingers.
 const reserve=use3D&&!extra&&items.length===13&&['play','ask'].includes(g.phase)?step+30:0
 return items.map(({t,i,drawn},j)=>({i,t,x:(1600-handWidth-reserve+extra)/2+step*(j+.5)+(drawn?30:0),y}))
}
let raised=null
function cards(g,chosen,layout){
 const {step,h,lift}=handMetrics()
 const id=[g.code,g.round,g.me,g.phase,g.hand.join(','),geometry,sortOn].join('|')
 const seen=raised?.id===id?raised.items:null
 raised={id,items:new Set()}
 const isUp=i=>g.phase==='swap'?picks.includes(i):g.phase==='choose'&&g.direction?i>=g.hand.length-3:i===chosen
 // Once WebGL owns the pixels, keep the same drag anchors and accessible
 // buttons without instantiating individual SVG faces below the canvas.
 const proxy=use3D&&root.hasAttribute?.('data-gl')
 const shadows=layout.map(({i,x,y})=>{
  const up=isUp(i)
  return group('',proxy?'':tileShade(x,y-(up?lift:0),step,h,up),'data-cast="'+i+'"')
 })
 const faces=layout.map(({t,i,x,y},order)=>{
 const on=isUp(i)
 const off=g.phase==='swap'?!on&&!selectable(g,i):g.phase==='play'&&g.turn===g.me&&g.actions.some(a=>a.startsWith('打'))&&!g.actions.includes('打'+t)
 if(on)raised.items.add(i)
 const moving=seen&&!!on!==seen.has(i)?on?'tileLift':'tileSettle':''
 y-=on?lift:0
 const fx=motion==='deal'?'dealing deal'+order:motion==='swap'&&on?'swapping receive'+g.direction:motion==='draw'&&i===g.hand.length-1?'takeNew':moving
 // One broad reflection across the hand. Moving a tile changes the
 // reflection but leaves the vector artwork and the tap target intact.
 const shade=(.038+.205*((x-480)/1120)**2).toFixed(3)
 const bounce=on ? .46 : (.29*Math.exp(-(((x-372)/216)**2))).toFixed(3)
 const polish=rect(-47,-66,94,129,10,'url(#coolFalloff)','opacity="'+shade+'"')+
   rect(-46,-66,92,116,9,'url(#skyBounce)','opacity="'+bounce+'"')
 const body=proxy?'':faceAt(t,0,0,98,139)+polish+
   (on?rect(-47,-67,94,134,11,'#ffdd561a',edge('#ffb825',4.6))+
    rect(-44,-64,88,115,8,'none',edge('#fff3af',1.6)):
    off?rect(-48,-68,96,136,11,'#0e244a4a'):'')
 return group('translate('+x+' '+y+') scale('+step/99+' '+h/139+')',group('',group('',body,fx?'class="'+fx+'"':'')+rect(-47,-67,94,134,11,'none','class="pushEdge"'),'class="grip"'),'data-hand="'+i+'"')
 })
 return shadows.concat(faces)
}
