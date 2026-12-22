let foley,scorePlayer,airSource,airLevel,airTheme,airTimer
let ambience=false,haptic=false
const vibrationAvailable=()=>typeof globalThis.navigator?.vibrate==='function'
const mediaOn=()=>sound||music||ambience||voice!=='off'
function audioReady(){
 try{
  const Device=globalThis.AudioContext||globalThis.webkitAudioContext
  if(!Device)return false
  if(!audioCtx){
   audioCtx=new Device()
   master=audioCtx.createGain();master.gain.value=.64*volume/100;master.connect(audioCtx.destination)
   musicBus=audioCtx.createGain();musicBus.gain.value=.23;musicBus.connect(master)
   foley=makeFoley(audioCtx,master)
   scorePlayer=createSalonScore(audioCtx,musicBus)
  }
  if(audioCtx.state!=='running')audioCtx.resume().catch(()=>{})
  return true
 }catch{return false}
}
function pluck(f,duration,amp,delay=0,bus=master,tone='sine'){
 if(!audioCtx||!bus||document.hidden)return
 const start=audioCtx.currentTime+delay,env=audioCtx.createGain(),osc=audioCtx.createOscillator()
 osc.type=tone;osc.frequency.value=f
 env.gain.setValueAtTime(.0001,start)
 env.gain.exponentialRampToValueAtTime(amp,start+.004)
 env.gain.exponentialRampToValueAtTime(.0001,start+duration)
 osc.connect(env);env.connect(bus);osc.start(start);osc.stop(start+duration+.01)
 osc.onended=()=>{osc.disconnect();env.disconnect()}
}
function buzz(ms){
 if(!haptic||!vibrationAvailable()||document.hidden)return
 try{navigator.vibrate(ms)}catch{}
}
function hitTile(kind,amp=1,delay=0,pan=0){
 if(sound&&foley&&!document.hidden&&volume)foley.hit(kind,amp,delay,pan)
}
function clickTile(n=1,weight=1){
 for(let i=0;i<n;i++)hitTile(n===1?'pick':'stack',weight,i*.069)
}
function contactSound(draw,side=0){
 const pan=[0,.55,0,-.55][side]||0
 hitTile(draw?'draw':'cast',draw?.86:1,0,pan)
 hitTile('stack',draw?.23:.31,.044,pan)
 if(!side)buzz(draw?7:13)
}
function filmSounds(kind){
 if(kind==='deal'){
  hitTile('brush',.77)
  for(let i=0;i<5;i++)hitTile('stack',.55,i*.084,(i%2?.47:-.47))
 }else if(kind==='build')clickTile(4,.74)
 else if(kind==='exchange'){hitTile('brush',.86);clickTile(3,.58)}
 else if(kind==='win'){hitTile('push');clickTile(2,.54)}
 else clickTile(2,.77)
}
function stopAir(){
 clearTimeout(airTimer)
 if(!airSource){airTheme=null;return}
 const now=audioCtx.currentTime,src=airSource,gain=airLevel
 gain.gain.cancelScheduledValues(now)
 gain.gain.setValueAtTime(gain.gain.value,now)
 gain.gain.linearRampToValueAtTime(0,now+.2)
 src.stop(now+.21)
 src.onended=()=>{src.disconnect();gain.disconnect()}
 airSource=airLevel=airTheme=null
}
function audioScene(){
 if(!audioCtx||document.hidden)return
 if(music)scorePlayer.play(skin)
 else scorePlayer.stop()
 if(airTheme!==skin||!ambience)stopAir()
 if(!ambience||airTheme)return
 airTheme=skin
 const builder=buildAir(audioCtx,skin)
 function generate(){
  if(!ambience||document.hidden||airTheme!==skin)return
  const part=builder.next()
  if(!part.done){airTimer=setTimeout(generate,8);return}
  beginAir(part.value)
 }
 generate()
}
function beginAir(buffer){
 airSource=audioCtx.createBufferSource()
 airLevel=audioCtx.createGain()
 airSource.buffer=buffer
 airSource.loop=true
 airSource.connect(airLevel);airLevel.connect(master)
 const t=audioCtx.currentTime
 airLevel.gain.setValueAtTime(0,t)
 airLevel.gain.linearRampToValueAtTime(.78,t+.75)
 airSource.start(t)
}
function toggle(id){
 if(id==='haptic'){
  if(!vibrationAvailable())return
  haptic=!haptic;buzz(12)
 }else{
  if(!audioReady())return toast('当前浏览器未提供音频')
  if(id==='sound'){
   sound=!sound
   if(sound)contactSound(false)
   else foley.stop()
  }else if(id==='music'||id==='ambient'){
   if(id==='music')music=!music
   else ambience=!ambience
   audioScene()
  }else if(id.startsWith('voice-')){
   const next=id.slice(6)
   if(next!=='off'&&!Object.hasOwn(voiceAtlas,next))return toast('所选声线暂不可用')
   stopCall()
   voice=next
   if(next!=='off')announceCall('self',true)
  }else if(id==='sayTiles'){
   nameTiles=!nameTiles
   if(nameTiles)announceCall('tile4',true)
   else stopCall()
  }else if(id==='voiceTry')announceCall(nameTiles?'tile17':'hu',true)
  else{
   volume=clamp(volume+(id==='louder'?5:-5),0,100)
   master.gain.value=.64*volume/100
   if(volume>0)pluck(587,.22,.22)
   else stopCall()
   if(!demo)persist('bamboo-volume',String(volume))
  }
 }
 if(layer)pop(layer,true)
}
function soundPanel(){
 const control=(id,name,on,available=true)=>'<button type="button" class="soundToggle" data-ui="'+id+
   '" aria-pressed="'+on+'" '+(available?'':'disabled')+'><span>'+name+'</span><b>'+(available?on?'开':'关':'不支持')+'</b></button>'
 const settings=control('sound','牌桌音效',sound)+control('music','背景音乐',music)+
  control('ambient','环境声',ambience)+control('haptic','轻振动',haptic,vibrationAvailable())
 const accents=Object.entries({off:'关闭',sichuan:'四川话 · 男',mandarin:'普通话 · 女'}).map(([k,name])=>
  '<button data-ui="voice-'+k+'" aria-pressed="'+(voice===k)+'">'+name+'</button>').join('')
 return '<div class="soundMix">'+settings+'</div><div class="voiceRow"><b>动作语音</b><small>AI 合成 · 本地播放</small></div>'+
  '<div role="group" aria-label="语音声线" class="accents">'+accents+'</div>'+
  (voice==='off'?'':'<div class="soundMix">'+control('sayTiles','出牌报牌',nameTiles)+'<button data-ui="voiceTry">试听</button></div>')+
  '<div class="volumeRow">'+btn('softer','音量 −')+'<meter min="0" max="100" value="'+volume+'" aria-label="主音量"></meter>'+
  '<span class="gauge">'+volume+'%</span>'+btn('louder','音量 ＋')+'</div>'
}
document.addEventListener?.('visibilitychange',()=>{
 if(!audioCtx)return
 if(document.hidden){
  stopCall();foley.stop();scorePlayer.stop();stopAir()
  audioCtx.suspend().catch(()=>{})
 }else if(mediaOn()&&audioReady())audioScene()
})
