// Each digit is a pentatonic step (5 = middle tonic),
// a dot lets the string ring or continues the breath, and a space ends a bar.
function createSalonScore(ctx,bus){
 const samples=new Map(),groups=new Set()
 let playing=null,timer=null,closed=false
 const instruments={
  // reference pitch, length, stereo position, partial strengths, decay time
  qin:[139,4,-.21,[.57,.23,.14,.07,.02,.05],1.05],
  zheng:[392,3,.18,[.55,.21,.12,.045,.015,.04,.025],.8],
  pipa:[349,2,.23,[.5,.27,.08,.14,.06,.03,.04],.39],
  chime:[554,3,-.28,[.46,.1,.08,.02],.94],
  xiao:[330,5,.07,[.49,.1,.062,.019],1],
  wood:[552,.3,-.12,[.5,.24,.075],.042]
 }
 // Render one stereo sample per instrument on first use. Upper modes of
 // plucked strings sharpen slightly and die away before the soundboard.
 function sample(id){
  if(samples.has(id))return samples.get(id)
  const [hz,seconds,pan,modes,decay]=instruments[id],rate=24000,n=seconds*rate
  const buffer=ctx.createBuffer(2,n,rate),l=buffer.getChannelData(0),r=buffer.getChannelData(1)
  const flute=id==='xiao',wood=id==='wood',dt=1/rate,tau=2*Math.PI
  const phase=new Float64Array(modes.length)
  const steps=modes.map((_,i)=>tau*dt*hz*(wood?[1,1.69,2.57][i]:(i+1)*(1+.00028*i*i)))
  const loss=modes.map((_,i)=>flute?1:Math.exp(-dt*(1+i*.76)/decay))
  const levels=modes.slice()
  let rng=33,air=0,body=0,flex=1
  for(let j=0;j<n;j++){
   const t=j*dt
   rng=(Math.imul(rng,1664525)+1013904223)>>>0
   air+=.55*(rng/2147483648-1-air)
   body+=.16*(air-body)
   const vibrato=flute?Math.sin(t*27+Math.sin(t*3))*(1-flex):0
   const press=id==='zheng'&&t>.16&&t<.96?.012*Math.sin((t-.16)*Math.PI/.8)**2:0
   const bend=flute?1-.023*flex+.003*vibrato+.001*body:1+.005*flex+press
   let y=0
   for(let i=0;i<steps.length;i++){
    phase[i]+=steps[i]*bend
    y+=Math.sin(phase[i]+i*.23)*levels[i]
    levels[i]*=loss[i]
   }
   if(flute)y=y*(1+.052*vibrato+.05*body)+(.046+.13*flex)*(air-body)
   else{
    y+=flex*(air-body)*(wood?.32:.084)
    if(!wood)y+=levels[0]*.115*Math.sin(phase[0]*.9965)
   }
   flex*=flute?.99945:wood?.983:.996
   y*=Math.min(1,t/(flute?.115:wood?.001:.003), (seconds-t)/.07)
   // Short asymmetric reflections and a diffuse, quiet tail inside the sample.
   l[j]=y*(1-pan)+(j>781?.12*l[j-781]:0)+(j>2053?.19*r[j-2053]:0)
   r[j]=y*(1+pan)+(j>611?.11*r[j-611]:0)+(j>2447?.17*l[j-2447]:0)
  }
  samples.set(id,buffer)
  return buffer
 }
 function arrange(name){
  const moon=name==='moon',silk=name==='silk'
  const pals=name==='pals',coast=name==='coast'
  const bpm=pals?84:coast?86:moon?52:silk?90:68,beats=moon||pals?3:4,beat=60/bpm
  const tonic=pals?65:coast?60:moon?57:silk?55:62,mode=moon?[0,3,5,7,10]:[0,2,4,7,9]
  const scale=d=>tonic+12*(Math.floor(d/5)-1)+mode[d%5]
  // Picnic and shore roots in order: I V vi iii IV ii.
  const roots=pals?[41,48,50,45,46,43]:coast?[48,43,45,40,41,50]:
   moon?[45,40,43,38,41,36]:silk?[43,50,40,47,48,45]:[50,45,47,42,43,40]
  const bass=pals?'01234010 45025110 23405110 45024110 01234010':
   coast?'04235110 23045110 42035110 04235110':
   moon?'02534010 23450123 02534010':silk?'04102510 23104310 45023121 04102510':'01234010 45230121 01234510'
  // 奶油野餐 · F 宫. A music-box waltz with short plucked answers.
  const picnic=[
   '7..58. 6...3. 4.57.. 7..... 9..75. 8.7... 6..34. 5.....',
   '5.49.. 6...4. 7..58. 9..... 6.94.. 8...6. 3.46.. 5.....',
   '9..a9. 7.8... 5..49. a..... 9.6..4 6.8... 8..76. 7.....',
   '9...a. 9.64.. 5.78.. 7..... 5..49. 8.6... 3..46. 5.....',
   '7..58. 6...3. 4.57.. 7...8. 9..a9. 8.75.. 6..34. 5.....'
  ]
  // 晴空海岸 · C 宫. Offbeat paired strings and a lingering flute.
  const shore=[
   '7..8..a9 9...5... .4.57..9 8....... 6..49.6. .3.68... 8..76... 5.......',
   '9...7..5 7..38... .5.78..a 9.....54 6..9..a9 8...6... 3..46.8. 7.......',
   'a..9..5. .4.79... 8...7..5 7....... 9..64..6 8..96... .6.38... a.......',
   '7..8..a9 9...5..4 .4.57..9 8.....7. 6..49.6. .3.68... 6..43.4. 5.......'
  ]
  // 竹影茶庭 · D 宫. The last eight bars answer the opening higher up.
  const jade=[
   '5..67.8. 6...3..4 5.47..6. 3....... 4..58.7. 6...5..3 4.36..4. 5.......',
   '8..9a... ..98.76. 7..45.7. 8....... a.98..57 6..54... 7..98.7. 6.......',
   '7..68.9. 8...6..3 4.57..4. 3....... 5..47.8. 9.86..5. 6..34... 5.......'
  ]
  // 月下锦鲤 · A 羽. Long breaths in triple time, answered by harmonics.
  const lake=[
   '8..... 74.... ...... 5..... 6..7.. 8...a. 9..8.7 5.....',
   '9...8. 7..... 6..57. 8..... ..a.9. 8..7.. 4.67.. 5.....',
   '8..a.. 9..87. 6..... ...... 6..4.. 5.6.8. 7...4. 5.....'
  ]
  // 锦城灯火 · G 宫. Pipa pickups, paired strokes and syncopated wood.
  const lights=[
   '5.7..87. .5.45... 6..3.46. 5.....34 7.79..8. 6.5..4.. 3..46.4. 5.......',
   '9..7.89. 8.7..3.. 6.68..6. 7....578 9..a.97. 8.7..5.. 4..63.4. 5.......',
   'a..9.8.. 6.9..8.. 7..5.35. 4...6..8 9.7..45. 7.8..7.. 9..a9.7. 8.....34',
   '5.78..7. .5.47... 8..6.43. 5.....78 9.79..8. 6.54..5. 4..36.4. 5.......'
  ]
  const line=(pals?picnic:coast?shore:moon?lake:silk?lights:jade).join(' ').split(' ')
  const chords=bass.replaceAll(' ',''),notes=[]
  for(let i=0;i<line.length;i++){
   const root=roots[chords[i]],cadence=i%8===7,bar=line[i]
   const add=(at,id,pitch,level,length=4)=>{
    const time=(i*beats+at)*beat
    notes.push({time,id,rate:440*2**((pitch-69)/12)/instruments[id][0],level,length:length*beat})
   }
   add(0,'qin',root,[.37,.28,.32,.265][i%4])
   if(pals){
    if(!cadence){
     add(1.03,'pipa',root+12,.2,.74)
     add(2.04,'pipa',root+19,.15,.66)
    }
    if(i%4===3)add(1.46,'zheng',scale(cadence?8:5),.19,1.45)
   }else if(coast){
    if(!cadence){
     add(.53,'pipa',root+12,.18,1.2)
     add(.56,'pipa',root+19,.14,1.2)
     add(2.04,'qin',root+7,.2,1.7)
     if(i%2===0)add(3.51,'pipa',root+12,.15,.6)
    }
    if(i%4===3)add(1.32,'xiao',scale(cadence?8:7),.205,2.62)
   }else if(moon){
    if(bar==='......'){
     const reply=i===2?[6,8,7,6]:[7,9,8,5]
     reply.forEach((d,j)=>add([.25,.74,1,1.97][j],'zheng',scale(d),.3-.027*j))
    }else{
     if(!cadence)add(i%3===1?.78:.29,'qin',root+7,.19)
     if(i%2===0||cadence)add(1.6,'chime',scale([8,7,6,5][(i>>1)%4])+12,.18)
     if(i%4===1||cadence)add(2.1,'zheng',root+12,.2)
    }
   }else if(silk){
    if(!cadence)add(i%4===2?1.05:.56,'qin',root+7,.21,1.7)
    if(!cadence){
     add(2,'qin',root+12,.24,1.7)
     add(i%3===1?2.54:1.52,'wood',73,.135)
     if(i%4===2)add(3.51,'wood',70,.085)
    }
    if(i%4===3&&i!==31)add(1.45,'xiao',scale(i%8===3?7:8),.235,2.7)
   }else{
    if(!cadence)add(i%4===1?.86:.38,'qin',root+7,.22)
    if(!cadence)add(i%2?1.55:2.52,'zheng',root+12,.205)
    if(i%4===3)add(1.26,'chime',scale(i%8===3?8:5)+12,.18)
    if(i%8===2||i%8===5)add(1.75,'xiao',scale(i%8===2?4:6),.21,3.4)
   }
   for(let k=0;k<bar.length;k++){
    if(bar[k]==='.')continue
    const degree=parseInt(bar[k],16)+(silk?5:0),pitch=scale(degree)
    const at=k/2+(k%2&&silk?.058:.025)+.012*Math.sin(i*3+k)
    const accent=k===0?1:k%2?.77:.93
    if(pals){
     add(at,i>=8&&i<24?'zheng':'chime',pitch,.33*accent,2.2)
    }else if(coast){
     add(at,'zheng',pitch,.34*accent,2.8)
    }else if(moon){
     const next=bar.slice(k+1).search(/[^.]/)
     add(at,'xiao',pitch,.31*accent,(next<0?bar.length-k:next+1)*.5+.05)
    }else{
     if((i+k)%7===4&&!cadence)add(at-.14,silk?'pipa':'zheng',scale(degree-1),.17,.49)
     add(at,silk?'pipa':'zheng',pitch,(silk?.4:.38)*accent)
     if(silk&&k===0&&i%4===2)add(.19,'pipa',pitch,.21)
    }
   }
  }
  return {notes:notes.sort((a,b)=>a.time-b.time),duration:line.length*beats*beat}
 }
 function release(g){
  if(groups.delete(g))g.out.disconnect()
 }
 function voice(g,n,t){
  const src=ctx.createBufferSource(),env=ctx.createGain()
  src.buffer=sample(n.id)
  src.playbackRate.value=n.rate
  const len=Math.min(n.length,src.buffer.duration/n.rate)
  env.gain.setValueAtTime(n.level,t)
  env.gain.setValueAtTime(n.level,t+len-Math.min(n.id==='xiao'?.31:.14,len*.48))
  env.gain.linearRampToValueAtTime(0,t+len)
  src.connect(env);env.connect(g.out)
  g.active.set(src,env)
  src.onended=()=>{
   src.disconnect();env.disconnect();g.active.delete(src)
   if(!g.active.size&&g!==playing)release(g)
  }
  src.start(t);src.stop(t+len)
 }
 function start(name,seconds){
  const {notes,duration}=arrange(name)
  // Take the audio clock after building the first samples, even on a slow phone.
  for(const n of notes){
   if(n.time>=Math.min(.72,seconds))break
   sample(n.id)
  }
  const g={name,out:ctx.createGain(),active:new Map(),begin:ctx.currentTime}
  const gain=g.out.gain
  groups.add(g);g.out.connect(bus)
  gain.setValueAtTime(.28,g.begin)
  gain.linearRampToValueAtTime(1,g.begin+Math.min(.72,seconds*.5))
  let base=g.begin+.035,index=0
  function schedule(until){
   const now=ctx.currentTime
   base+=Math.max(0,Math.floor((now-base)/duration))*duration
   while(base+notes[index].time<until){
    const n=notes[index++],time=base+n.time
    if(time>=now-.02)voice(g,n,time)
    if(index===notes.length){index=0;base+=duration}
   }
  }
  if(Number.isFinite(seconds)){
   const end=g.begin+seconds
   gain.setValueAtTime(1,end-Math.min(.8,seconds*.45))
   gain.linearRampToValueAtTime(0,end)
   schedule(end)
   if(!g.active.size)release(g)
  }else{
   playing=g
   const tick=()=>{if(playing===g)schedule(ctx.currentTime+.72)}
   tick();timer=setInterval(tick,210)
  }
 }
 function stop(fade=.055){
  if(timer!==null)clearInterval(timer)
  timer=null;playing=null
  const now=ctx.currentTime
  for(const g of groups){
   if(g.cut<=now+fade)continue
   const gain=g.out.gain
   const level=gain.value
   gain.cancelScheduledValues(now)
   gain.setValueAtTime(level,now)
   gain.linearRampToValueAtTime(0,now+fade)
   g.cut=now+fade
   for(const src of g.active.keys())src.stop(g.cut)
   if(!g.active.size)release(g)
  }
 }
 function dispose(){
  stop(0);closed=true
  for(const g of groups){
   for(const [src,env] of g.active){
    src.onended=null;src.disconnect();env.disconnect()
   }
   g.active.clear();release(g)
  }
  samples.clear()
 }
 return {
  play(name='jade'){
   if(closed||playing?.name===name||ctx.state==='closed')return
   stop(.64);start(name,Infinity)
  },
  stop:()=>stop(),dispose,
  render(name,seconds){
   if(!closed&&Number.isFinite(seconds)&&seconds>0)start(name,seconds)
  }
 }
}
