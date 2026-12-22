function audioReady(){
 try{
  const Device=globalThis.AudioContext||globalThis.webkitAudioContext
  if(!Device)return false
  if(!audioCtx){
   audioCtx=new Device()
   master=audioCtx.createGain();master.gain.value=.64*volume/100;master.connect(audioCtx.destination)
   musicBus=audioCtx.createGain();musicBus.gain.value=.28;musicBus.connect(master)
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
}
function clickTile(n=1,weight=1){
 if(!sound||!audioCtx||document.hidden)return
 for(let i=0;i<n;i++){
  const jitter=Math.random()*70,delay=i*.079
  pluck(715+jitter,.085,.34*weight,delay,master,'triangle')
  pluck(1830+jitter,.066,.12*weight,delay+.008)
  pluck(325+jitter,.115,.24*weight,delay+.017)
  pluck(1250+jitter,.041,.14*weight,delay+.022)
 }
}
function melody(){
 if(!music||!audioCtx||document.hidden)return
 const notes=[0,7,12,14,16,14,12,7,9,12,7,-1,4,7,9,-1,0,4,7,9,12,16,14,12,9,7,4,2,0,-1,-1,-1,12,9,7,4,2,7,4,-1,2,4,7,12,9,7,4,-1,9,12,14,19,16,12,7,4,7,4,2,-1,0,-1,-1,-1]
 const k=phr++%notes.length
 if(k%8===0){
  const bass=[147,110,123.47,98,110,147,123.47,147][k/8]
  pluck(bass,4.2,.35,0,musicBus);pluck(bass*1.5,3.1,.13,.34,musicBus)
 }
 if(notes[k]<0)return
 const f=293.665*2**(notes[k]/12)
 pluck(f,1.9,.26,0,musicBus);pluck(f*2.003,.81,.079,0,musicBus)
 pluck(f,1.6,.07,.265,musicBus)
}
function toggle(id){
 if(!audioReady())return toast('当前浏览器未提供音频')
 if(id==='sound'){sound=!sound;clickTile(2)}
 else if(id==='music'){
  music=!music;clearInterval(pulse);musicBus.gain.value=music ? .28 : 0
  if(music){melody();pulse=setInterval(melody,560)}
 }else{
  volume=Math.min(100,Math.max(0,volume+(id==='louder'?5:-5)))
  master.gain.value=.64*volume/100
  if(volume>0)pluck(587,.22,.22)
 }
 if(!demo)persist('bamboo-volume',String(volume))
 if(layer)pop(layer)
}
document.addEventListener?.('visibilitychange',()=>{
 if(document.hidden){if(audioCtx)audioCtx.suspend().catch(()=>{})}
 else if(audioCtx&&(sound||music))audioReady()
})
