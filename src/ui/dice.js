// One pip layout for the resting SVG and the two moving solids.
function diePips(n,draw){
 const xy=n===1?[[0,0]]:n===2?[[-1,1],[1,-1]]:n===3?[[-1,1],[0,0],[1,-1]]:
  [[-1,-1],[1,-1],[-1,1],[1,1],...(n===5?[[0,0]]:n===6?[[-1,0],[1,0]]:[])]
 return xy.map(([x,y])=>draw(x*23,y*23,n===1?15:8.6,n===1||n===4)).join('')
}
function dieIcon(n){
 return rect(-49,-44,98,96,18,'#967747')+rect(-49,-50,98,94,17,'url(#bone)',edge('#fff8d7',3))+
   diePips(n,(x,y,r,red)=>disk(x,y-3,r+1.5,'#fffdf2')+disk(x,y-5,r,red?'#c13325':'#183148'))
}
function diceButton(){
 return '<svg aria-hidden="true" viewBox="-60 -60 120 120" width="24" height="24">'+group('rotate(-12)',
  rect(-45,-45,90,90,18,'none',edge('currentColor',8))+diePips(5,(x,y,r)=>disk(x,y,r,'currentColor')))+'</svg>'
}
function diceLabel([a,b],target){return (a+b)+' 点 · 换给'+target}
function diceResult(dice,target,low,c){
 const text=diceLabel(dice,target)
 return group('translate(0 '+(low?-19:-97)+') scale('+(low?.74:1)+')',
  group('translate(-181 0) scale(.52)',dieIcon(dice[0]))+group('translate(-120 0) scale(.52)',dieIcon(dice[1]))+
  txt(-68,12,text,35,c.trim,serif,800,'start','textLength="260" lengthAdjust="spacingAndGlyphs"'),
  'class="diceResult" data-dice="'+dice+'" aria-label="骰子 '+dice.join(' 和 ')+'，'+text+'"')
}

// Project the three visible sides onto one small canvas. The opposite
// faces always sum to seven. The network or local engine owns the outcome.
function paintDie(ctx,top,t,side){
 const spin=(1-t)**2,drift=(1-t)**3
 const arc=(start,len,h)=>{const u=(t-start)/len;return u>0&&u<1?h*4*u*(1-u):0}
 const height=arc(-.22,.65,84)+arc(.43,.34,37)+arc(.77,.23,11)
 const x=400+side*(94+156*drift+12*Math.sin(t*Math.PI))
 const y=204+side*9-43*drift
 ctx.save()
 ctx.translate(x+6,y+21);ctx.scale(1.25,.76)
 const shade=ctx.createRadialGradient(0,0,18,0,0,101)
 shade.addColorStop(0,'#000b');shade.addColorStop(.55,'#0007');shade.addColorStop(1,'#0000')
 ctx.globalAlpha=1-height/130
 ctx.fillStyle=shade;ctx.fillRect(-102,-102,204,204)
 ctx.restore()
 ctx.save()
 ctx.translate(x,y-height)
 ctx.rotate(side*(.11+2.6*spin))
 const scale=1.32+height/360
 ctx.scale(scale,scale)
 const ax=.19+(side===1?11:-13)*spin,ay=side*(.14-9*spin)
 const cx=Math.cos(ax),sx=Math.sin(ax),cy=Math.cos(ay),sy=Math.sin(ay)
 const X=[cy,0,-sy],Y=[sx*sy,cx,sx*cy],Z=[cx*sy,-sx,cx*cy]
 const neg=a=>a.map(v=>-v)
 const [right,below]=[[2,3],[3,1],[1,2],[2,1],[1,3],[3,2]][top-1]
 const faces=[[X,Y,Z,top],[neg(Z),Y,X,right],[X,neg(Z),Y,below]]
  .map(([u,v,n,k])=>n[2]>=0?[u,v,n,k]:[neg(u),v,neg(n),7-k]).sort((a,b)=>a[2][2]-b[2][2])
 // Rounded edges are shared by the three faces, so no background leaks
 // through the corners when the two dice tumble across the felt.
 const rim=ctx.createLinearGradient(-20,-60,20,58)
 rim.addColorStop(0,'#fffede');rim.addColorStop(.56,'#e8d3a7');rim.addColorStop(1,'#8c6743')
 ctx.fillStyle=ctx.strokeStyle=rim;ctx.lineJoin='round';ctx.lineWidth=20
 for(const [u,v,n] of faces){
  ctx.beginPath()
  for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]])
   ctx.lineTo(40*(i*u[0]+j*v[0]+n[0]),40*(i*u[1]+j*v[1]+n[1]))
  ctx.closePath();ctx.fill();ctx.stroke()
 }
 for(const [u,v,n,k] of faces){
  if(n[2]<.018)continue
  ctx.save()
  ctx.transform(u[0],u[1],v[0],v[1],n[0]*50,n[1]*50)
  const ivory=ctx.createLinearGradient(-44,-48,27,48)
  ivory.addColorStop(0,'#ffffff');ivory.addColorStop(.5,'#fffbea');ivory.addColorStop(1,'#eddcb9')
  ctx.beginPath();ctx.roundRect(-44,-44,88,88,10)
  ctx.fillStyle=ivory;ctx.fill()
  diePips(k,(dx,dy,r,red)=>{
   const pigment=ctx.createLinearGradient(dx,dy-r,dx,dy+r)
   pigment.addColorStop(0,red?'#6b170e':'#03101c')
   pigment.addColorStop(1,red?'#ed4430':'#264560')
   ctx.beginPath();ctx.arc(dx,dy+1,r+1,0,Math.PI*2)
   ctx.fillStyle='#fff';ctx.fill()
   ctx.beginPath();ctx.arc(dx,dy,r,0,Math.PI*2)
   ctx.fillStyle=pigment;ctx.fill()
  })
  ctx.globalAlpha=clamp(.42-.4*n[2]+.16*n[1]+.08*n[0],0,.65)
  ctx.beginPath();ctx.roundRect(-44,-44,88,88,10);ctx.fillStyle='#624523';ctx.fill()
  ctx.restore()
 }
 ctx.restore()
}

let diceRoll=null
function stopDiceRoll(){
 if(!diceRoll)return
 clearTimeout(diceRoll.timer)
 cancelAnimationFrame(diceRoll.frame)
 diceRoll.el.remove()
 root.removeAttribute('data-rolling')
 diceRoll=null
}
function holdForDice(g){
 const prev=lastView?.scene
 const canShow=g.phase==='choose'&&g.dice&&prev?.phase==='swap'&&prev.code===g.code&&
  prev.me===g.me&&prev.round===g.round&&!skipEffects&&!broken&&!tableHidden&&!document.hidden&&
  !g.review&&!playback&&!layer&&g.actions.length&&typeof requestAnimationFrame==='function'&&
  globalThis.matchMedia?.('(prefers-reduced-motion: no-preference)')?.matches
 if(diceRoll){
  if(canShow&&!diceRoll.done&&diceRoll.el.isConnected)return true
  stopDiceRoll()
  return false
 }
 if(!canShow)return false
 const el=document.createElement('div'),canvas=document.createElement('canvas')
 canvas.width=800;canvas.height=320
 const ctx=canvas.getContext('2d')
 if(!ctx?.roundRect)return false
 const tag=document.createElement('b'),pair=g.dice.slice()
 el.className='diceRoll'
 el.dataset.dice=pair.join(',')
 el.setAttribute('role','status')
 el.style.top=arena().mid/16+'cqw'
 el.append(canvas,tag)
 $('#desk').append(el)
 root.setAttribute('data-rolling','')
 const job=diceRoll={el},start=performance.now()
 // Polling can deliver newer snapshots while the dice settle. Always
 // release the latest position even if a frame gets skipped on a phone.
 job.timer=setTimeout(()=>{
  if(diceRoll!==job)return
  job.done=true
  if(state)render()
  else stopDiceRoll()
 },1280)
 const impacts=[[285,.65,-.24],[324,.62,.21],[509,.46,-.16],[565,.33,.15],[664,.21,0]]
 let next=0
 function frame(){
  if(diceRoll!==job)return
  const ms=performance.now()-start
  ctx.clearRect(0,0,800,320)
  paintDie(ctx,pair[0],Math.min(1,ms/660),-1)
  paintDie(ctx,pair[1],clamp((ms-27)/700,0,1),1)
  while(next<impacts.length&&ms>=impacts[next][0]){
   const [at,gain,pan]=impacts[next++]
   if(ms-at<60)hitTile('stack',gain,0,pan)
  }
  if(ms<727)job.frame=requestAnimationFrame(frame)
  else{
   tag.textContent=diceLabel(pair,['','下家','对家','上家'][g.direction])
   el.setAttribute('data-landed','')
  }
 }
 job.frame=requestAnimationFrame(frame)
 return true
}
