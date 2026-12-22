import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
const src=id=>readFileSync(new URL('../src/audio/'+id+'.js',import.meta.url),'utf8')
const soundModel=vm.runInNewContext(src('acoustics')+'\n;({tileImpulse,roomAir,makeFoley,strikes})')
const mock={createBuffer(c,n,s){return {data:new Float32Array(n),getChannelData(){return this.data},duration:n/s}}}

test('六种牌声和三种环境的峰值、长短、波形与尾音',()=>{
 const {tileImpulse,strikes,roomAir}=soundModel
 const peaks=new Map()
 for(const [kind,[sec,,target]] of Object.entries(strikes)){
  const a=tileImpulse(mock,kind),b=tileImpulse(mock,kind,2)
  assert.ok(Math.abs(a.duration-sec)<.001)
  const peak=Math.max(...a.data.map(Math.abs))
  assert.ok(Math.abs(peak-target)<.0001)
  assert.equal(Math.abs(a.data[0]),0)
  assert.ok(Math.abs(a.data.at(-1))<.0005)
  assert.ok(a.data.every(Number.isFinite))
  assert.notDeepEqual(a.data,b.data)
  peaks.set(kind,peak)
 }
 assert.ok(peaks.get('cast')>peaks.get('draw')&&peaks.get('draw')>peaks.get('pick'))
 const room=Array.from(['jade','moon','silk'],theme=>roomAir(mock,theme).data)
 for(const a of room){
  let v=0
  for(const x of a)v+=x*x
  const rms=Math.sqrt(v/a.length)
  assert.ok(rms>.001&&rms<.03)
  assert.ok(Math.abs(a.at(-1))<.0002)
 }
 for(let i=0;i<2;i++)assert.notDeepEqual(room[i],room[i+1])
})

test('音效并发有上限，停止后能复用缓存，不残留上轮牌声',()=>{
 let n=0,buffers=0
 const ctx={currentTime:0,
  createBuffer(...args){buffers++;return mock.createBuffer(...args)},
  createGain(){return {connect(){},gain:{}}},
  createBufferSource(){return {playbackRate:{},connect(){},start(){n++},stop(){n--}}}
 }
 const f=soundModel.makeFoley(ctx,{})
 for(let i=0;i<35;i++)f.hit('cast')
 assert.equal(n,16)
 assert.equal(buffers,3)
 f.stop()
 assert.equal(n,0)
 f.hit('cast');assert.equal(n,1);assert.equal(buffers,3)
})
function reader(){
 const context={document:{hidden:false},volume:65,voiceAtlas:{sichuan:{clips:{start:[0,.4],self:[.5,.5]},path:'/voice/test.mp3'}},
  notes:[],master:{},music:false,layer:null,alerts:[],requests:0,toast(s){context.alerts.push(s)},
  XMLHttpRequest:class{
   open(method,path){assert.equal(method,'GET');assert.equal(path,'/voice/test.mp3')}
   send(){context.requests++;context.send=this}
  },audioCtx:{
   currentTime:1,decodeAudioData(data){return Promise.resolve(data)},
   createGain(){return {connect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){},setTargetAtTime(){}}}},
   createBufferSource(){return {connect(){},stop(){},start(...args){context.notes.push(args)}}}
  }}
 const model=vm.runInNewContext(src('voices')+`\n;({announceCall,stopCall,publicCall,
  on(){voice='sichuan';nameTiles=true},off(){voice='off';stopCall()}})`,context)
 return {context,...model}
}
test('未开启语音不请求。解码过程中发生新动作、静音、离线时只播放仍然有效的事件',async()=>{
 const {context:c,announceCall,on,off}=reader()
 await announceCall('self')
 assert.equal(c.requests,0)
 on()
 const a=announceCall('start'),b=announceCall('self')
 assert.equal(c.requests,1)
 c.send.status=200;c.send.response={};c.send.onload()
 await Promise.all([a,b])
 assert.deepEqual(c.notes,[[1,.5,.5]])
 const pending=announceCall('start')
 off();await pending
 on();c.document.hidden=true;await announceCall('self')
 assert.equal(c.notes.length,1)
 assert.equal(c.requests,1)
 const failure=reader()
 failure.on()
 const broken=failure.announceCall('start')
 failure.context.send.onerror()
 await broken
 assert.equal(failure.context.alerts.length,1)
 assert.equal(failure.context.notes.length,0)
})
test('报牌只读公开河牌，抢杠待决不报出牌，暗杠不报牌名，多响只报一次',()=>{
 const {on,publicCall}=reader()
 const g={last:{i:1,t:0},phase:'ask',players:[{river:[]},{river:[0]}]}
 assert.equal(publicCall(g,{},null,true),undefined)
 on()
 assert.equal(publicCall(g,{},null,true),'tile0')
 assert.equal(publicCall({...g,rob:true},{},null,true),undefined)
 assert.equal(publicCall({...g,last:{i:1,t:3}},{},null,true),undefined)
 assert.equal(publicCall(g,{},null,false),undefined)
 assert.equal(publicCall(g,{},{type:'meld',kind:'暗杠',t:1},false),'hidden')
 const win=n=>publicCall(g,{},{type:'win',winners:Array(n).fill({self:false})},true)
 assert.equal(win(1),'hu');assert.equal(win(2),'two');assert.equal(win(3),'three')
})
