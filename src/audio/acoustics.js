// Damped modes of a hard two-piece tile. Direct resin contact is short and
// bright. A slightly later, lower resonance travels into the felt and frame.
const strikes={
 pick:[.082,1.21,.32,.4],draw:[.123,1.11,.44,.61],cast:[.186,.94,.6,1],
 stack:[.127,1,.55,.88],brush:[.176,.79,.25,.45],push:[.23,.82,.62,1.15]
}
function acousticSeed(seed){
 let word=seed>>>0
 return ()=>{word=(Math.imul(word,1664525)+1013904223)>>>0;return word/2147483648-1}
}
function tileImpulse(ctx,name,variant=0){
 const [duration,pitch,level,body]=strikes[name]
 const rate=24000,n=Math.ceil(rate*duration)
 const buffer=ctx.createBuffer(1,n,rate),out=buffer.getChannelData(0)
 const rand=acousticSeed(923+variant*829+name.charCodeAt(0)*57)
 const rub=name==='brush',push=name==='push',cast=name==='cast'
 let last=0,rough=0,peak=0
 const modes=[[143,.43*body,39],[249,.32*body,62],[367,.395*body,52],[602,.24,78],
   [1151,.32,79],[1741,.25,157],[2771,.48,193],[4712,.33,244],[8729,.18,349]]
 for(const [freq,amp,decay] of modes){
  const omega=freq*pitch*(1+.021*rand())*2*Math.PI/rate
  const fall=Math.exp(-decay/rate)
  let x1=0,x2=-Math.sin(omega)*amp*(rub?.075:1)
  const scale=2*Math.cos(omega)*fall
  for(let i=0;i<n;i++){
   const v=x1*scale-x2*fall*fall
   out[i]+=v;x2=x1;x1=v
  }
 }
 for(let i=0;i<n;i++){
  const t=i/rate,noise=rand(),lo=last+(noise-last)*.36
  rough+=.052*(lo-rough)
  const tail=1-t/duration
  const grain=(lo-rough)*Math.sin(Math.PI*t/duration)*tail*(1.34+.52*Math.sin(162*t))
  let v=out[i]+(noise-last)*Math.exp(-397*t)*.94+grain*(rub?.57:push?.33:.071)
  if(!rub){
   const table=cast||push
   v+=body*(table?.51:.21)*Math.sin(2*Math.PI*(116*t+23*t*t))*Math.exp(-35*t)
   // The second corner makes contact just after the first. Tiny changes
   // in delay and pitch avoid a tuned double beep on repeated discards.
   const dt=t-(table?.009:.0037)-variant*.00069
   if(dt>0)v+=(Math.sin(7609*dt)+noise*.88)*Math.exp(-265*dt)*(table?.34:.18)
  }
  out[i]=v*Math.min(1,t*8200)*Math.min(1,tail*6)+(i>251?.065*out[i-251]:0)
  peak=Math.max(peak,Math.abs(out[i]))
  last=lo
 }
 for(let i=0;i<n;i++)out[i]*=level/Math.max(.001,peak)
 return buffer
}
function makeFoley(ctx,bus){
 const cache=new Map(),playing=new Set()
 let count=0
 function hit(name,weight=1,delay=0,pan=0){
  if(!strikes[name]||playing.size>=16)return
  const v=count++%3,key=name+v
  if(!cache.has(key))cache.set(key,tileImpulse(ctx,name,v))
  const src=ctx.createBufferSource(),level=ctx.createGain()
  src.buffer=cache.get(key);src.playbackRate.value=1+(Math.random()-.5)*.074
  level.gain.value=weight
  const space=pan&&ctx.createStereoPanner?.()
  src.connect(level)
  if(space){space.pan.value=pan;level.connect(space);space.connect(bus)}
  else level.connect(bus)
  playing.add(src)
  src.onended=()=>{playing.delete(src);src.disconnect();level.disconnect();if(space)space.disconnect()}
  src.start(ctx.currentTime+delay)
 }
 function stop(){
  for(const src of playing){try{src.stop()}catch{}}
  playing.clear()
 }
 return {hit,stop}
}

// Air through bamboo, a pond, a lantern street, a meadow and the shore.
// Render only on request. The ends meet at silence to avoid a loop click.
function* buildAir(ctx,theme){
 const rate=16000,duration=19,n=rate*duration
 const buffer=ctx.createBuffer(1,n,rate),out=buffer.getChannelData(0)
 const rand=acousticSeed(126+theme.charCodeAt(1)),moon=theme==='moon',silk=theme==='silk'
 const pals=theme==='pals',coast=theme==='coast'
 let lo=0,mid=0,high=0,breath=0,breeze=.7,foam=0
 for(let i=0;i<n;i++){
  const t=i/rate,noise=rand()
  lo+=.009*(noise-lo)
  mid+=.072*(noise-mid)
  high+=.36*(noise-high)
  if(i%38===0)breath=breath*.992+rand()*.008
  const fade=Math.min(1,t*2,(duration-t)*2)
  if(!(i%64)){
   if(coast){
    // A low swell reaches the beach before the brighter wash of foam.
    const phase=1.33*t+.43*Math.sin(.94*t)
    breeze=.64+.28*Math.sin(phase)+breath
    foam=(.5+.5*Math.sin(phase-.8))**2
   }else if(pals)breeze=.65+.19*Math.sin(.83*t)+.09*Math.sin(3.14*t)+breath
   else breeze=.62+.21*Math.sin(t*1.53)+.12*Math.cos(t*.79)+breath
  }
  if(coast)out[i]=fade*(breeze*(.25*lo+.057*(mid-lo))+.028*foam*(high-mid))
  else if(pals)out[i]=fade*breeze*(.19*lo+.045*(mid-lo)+.023*breeze*(high-mid))
  else out[i]=fade*((moon?.26:.23)*lo+(moon?.069:.033)*(mid-lo)+
   (high-mid)*(silk?.008:moon?.019:.03)*breeze)*breeze
  if(i%16384===16383)yield
 }
 if(coast)return buffer
 if(pals){
  // Two distant birds trading short, rounded whistles.
  for(const [when,hz,bend] of [[3.1,1530,410],[3.35,1920,-480],[8.9,1300,270],[9.22,1560,-210],[15,1530,370]]){
   const at=Math.round(when*rate)
   for(let i=0;i<rate*.18;i++){
    const u=i/(rate*.18)
    out[at+i]+=.009*Math.sin(Math.PI*u)**2*Math.sin(2*Math.PI*.18*u*(hz+.5*bend*u))
   }
  }
  return buffer
 }
 const count=moon?26:silk?3:5
 for(let j=0;j<count;j++){
  const when=moon||silk?.85+(duration-2.6)*(j+.34*rand()+.42)/count:[2.2,2.56,9.83,15.23,15.62][j]
  const at=Math.floor(rate*when)
  const frequency=(moon?638:silk?612:2190)*(1+rand()*.38)
  const length=moon?.21:silk?1.08:.16+.055*rand()
  const level=moon?.022:silk?.012:.013
  const decay=moon?32:silk?4.7:14
  for(let i=0;i<rate*length;i++){
   const t=i/rate,env=Math.min(1,100*t,(length-t)*40)*Math.exp(-decay*t)
   const slide=moon?.38*t:silk?.0004*t:.9*t-.24*Math.sin(31*t)*t
   const q=2*Math.PI*frequency*t*(1+slide)
   out[at+i]+=env*level*(Math.sin(q)+.29*Math.sin(q*2.014))
  }
 }
 return buffer
}
function roomAir(ctx,theme){
 const recipe=buildAir(ctx,theme)
 let part
 do{part=recipe.next()}while(!part.done)
 return part.value
}
