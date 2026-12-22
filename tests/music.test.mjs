import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const source=readFileSync(new URL('../src/audio/score.js',import.meta.url),'utf8')
function studio(){
 const buffers=[],sources=[],gains=[],timers=new Set(),bus={}
 const create=runInNewContext(source+'\n;createSalonScore',{
  Math,Float64Array,
  setInterval(fn){timers.add(fn);return fn},
  clearInterval(fn){timers.delete(fn)}
 })
 const connector=()=>({
  connect(to){this.to=to},
  disconnect(){this.to=null}
 })
 const ctx={
  currentTime:0,state:'running',
  createBuffer(c,n,rate){
   const channels=Array.from({length:c},()=>new Float32Array(n))
   const b={channels,rate,duration:n/rate,getChannelData:i=>channels[i]}
   buffers.push(b)
   return b
  },
  createGain(){
   const node={...connector(),gain:{
    value:1,events:[],
    setValueAtTime(v,t){this.value=v;this.events.push([v,t])},
    linearRampToValueAtTime(v,t){this.setValueAtTime(v,t)},
    cancelScheduledValues(t){this.events=this.events.filter(e=>e[1]<t)}
   }}
   gains.push(node)
   return node
  },
  createBufferSource(){
   const src={...connector(),playbackRate:{value:1},
    start(t){assert.equal(this.time,undefined);this.time=t},
    stop(t){this.end=t}
   }
   sources.push(src)
   return src
  }
 }
 function advance(time){
  ctx.currentTime=time
  for(const s of sources)if(!s.done&&s.end<=time){s.done=true;s.onended?.()}
  for(const tick of timers)tick()
 }
 return {score:create(ctx,bus),ctx,bus,buffers,sources,gains,timers,advance}
}

test('按需合成，重复开关与快速换桌不遗留定时器或旧音轨',()=>{
 const {score,buffers,sources,gains,timers,advance,bus}=studio()
 score.stop()
 assert.equal(buffers.length+gains.length+timers.size,0)
 score.play('jade')
 const first=sources.slice(),count=buffers.length
 assert.ok(first.length>=2)
 assert.equal(timers.size,1)
 assert.ok(first.every(s=>s.to.to.to===bus))
 score.play('jade')
 assert.equal(sources.length,first.length)
 assert.equal(buffers.length,count)
 advance(.35)
 score.play('moon')
 assert.ok(first.every(s=>s.end>.35&&s.end<=1))
 assert.equal(timers.size,1)
 advance(.43)
 score.play('silk')
 advance(.51)
 score.play('pals')
 advance(.55)
 score.play('coast')
 assert.equal(timers.size,1)
 advance(1.2)
 assert.ok(first.every(s=>s.to===null))
 score.stop();score.stop()
 assert.equal(timers.size,0)
 advance(1.4)
 assert.ok([...sources,...gains].every(n=>n.to===null))
 const cached=buffers.length
 score.play('jade')
 assert.equal(buffers.length,cached)
 score.dispose();score.dispose()
 const total=sources.length
 score.play('moon');score.render('moon',1)
 assert.equal(sources.length,total)
 assert.ok([...sources,...gains].every(n=>n.to===null))
 assert.equal(timers.size,0)
})

test('后台计时中断后跳过已过期的乐句，不集中补发',()=>{
 const {score,sources,advance}=studio()
 score.play('silk')
 const count=sources.length
 advance(3600)
 advance(3600.45)
 advance(3600.9)
 const added=sources.slice(count)
 assert.ok(added.length>0&&added.length<12)
 assert.ok(added.every(s=>s.time>=3599.98))
 score.dispose()
})

// Conservative check before gain staging. Sum both channels separately and
// omit note releases and the bus fade, sampling every fourth output frame.
function levels(sources,duration,channel){
 const rate=6000,pcm=new Float32Array(Math.ceil(duration*rate))
 for(const s of sources){
  const start=Math.round(s.time*rate),step=s.buffer.rate*s.playbackRate.value/rate
  const data=s.buffer.channels[channel],amp=s.to.gain.events[0][0]
  const len=Math.min((s.end-s.time)*rate,pcm.length-start,data.length/step)
  for(let j=0;j<len;j++)pcm[start+j]+=data[Math.floor(j*step)]*amp
 }
 let peak=0,power=0
 for(const x of pcm){peak=Math.max(peak,Math.abs(x));power+=x*x}
 return {peak,rms:Math.sqrt(power/pcm.length)}
}

test('五首原曲各有八十秒以上乐句，离线排谱与实时循环共用缓存且有混音余量',()=>{
 const {score,sources,buffers,timers}=studio()
 const signatures=new Set()
 for(const [theme,bars,beats,bpm] of [['jade',24,4,68],['moon',24,3,52],['silk',32,4,90],['pals',40,3,84],['coast',32,4,86]]){
  const cycle=bars*beats*60/bpm,from=sources.length
  score.render(theme,cycle+1)
  const notes=sources.slice(from)
  assert.equal(timers.size,0)
  assert.ok(cycle>80&&notes.length>100)
  assert.ok(notes.every(s=>s.time>=0&&s.time<cycle+1&&s.end>s.time&&s.end<s.time+6))
  const motif=notes.filter(s=>s.time<1)
  const repeated=notes.filter(s=>s.time>=cycle)
  assert.equal(motif.length,repeated.length)
  motif.forEach((n,i)=>{
   assert.ok(Math.abs(repeated[i].time-n.time-cycle)<.001)
   assert.equal(repeated[i].buffer,n.buffer)
   assert.equal(repeated[i].playbackRate.value,n.playbackRate.value)
  })
  signatures.add(motif.map(s=>s.playbackRate.value).join(','))
  for(const ch of [0,1]){
   const {peak,rms}=levels(notes,cycle,ch)
   assert.ok(peak<1&&rms>.045&&rms<.2,theme+' '+JSON.stringify({ch,peak,rms}))
  }
 }
 assert.equal(signatures.size,5)
 assert.equal(buffers.length,6)
 for(const b of buffers){
  const [l,r]=b.channels
  assert.ok(l.every(Number.isFinite)&&r.every(Number.isFinite))
  assert.ok(l.some((x,i)=>Math.abs(x-r[i])>.02))
 }
 score.dispose()
})

test('草地与海浪分段合成，首尾静音且音量适合循环',()=>{
 const air=readFileSync(new URL('../src/audio/acoustics.js',import.meta.url),'utf8')
 const generate=runInNewContext(air+'\n;buildAir',{Math})
 const {ctx}=studio()
 const clips=[]
 for(const theme of ['pals','coast']){
  const builder=generate(ctx,theme)
  let part=builder.next(),chunks=0
  while(!part.done){chunks++;part=builder.next()}
  const data=part.value.getChannelData(0)
  assert.ok(chunks>=18)
  assert.equal(part.value.duration,19)
  assert.ok(data[0]===0&&Math.abs(data.at(-1))<.0001)
  let peak=0,power=0
  for(const x of data){peak=Math.max(peak,Math.abs(x));power+=x*x}
  const rms=Math.sqrt(power/data.length)
  assert.ok(peak<.1&&rms>.004&&rms<.015,theme+' '+JSON.stringify({peak,rms}))
  clips.push(data)
 }
 assert.ok(clips[0].some((v,i)=>Math.abs(v-clips[1][i])>.01))
})
