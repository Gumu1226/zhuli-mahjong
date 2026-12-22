// Both accents are shipped with the game. There is no microphone access,
// device speech synthesis, remote voice service, or per-turn network call.
let voice='off',nameTiles=false,voiceSerial=0,spoken=null
const decodedVoices=new Map()
function voiceFile(path){
 if(typeof offlineTracks!=='undefined'){
  const binary=atob(offlineTracks[path])
  return Promise.resolve(Uint8Array.from(binary,c=>c.charCodeAt(0)).buffer)
 }
 return new Promise((resolve,reject)=>{
  const request=new XMLHttpRequest()
  request.open('GET',path)
  request.responseType='arraybuffer'
  request.timeout=12000
  request.onload=()=>request.status===200&&request.response?resolve(request.response):reject(Error('找不到语音'))
  request.onabort=request.ontimeout=request.onerror=()=>reject(Error('语音未加载完成'))
  request.send()
 })
}
function voiceBuffer(name){
 if(!decodedVoices.has(name)){
  const file=voiceAtlas[name]
  const pending=voiceFile(file.path).then(bytes=>audioCtx.decodeAudioData(bytes)).catch(e=>{
   decodedVoices.delete(name)
   throw e
  })
  decodedVoices.set(name,pending)
 }
 return decodedVoices.get(name)
}
function stopCall(){
 voiceSerial++
 if(!spoken)return
 const {node,gain}=spoken,t=audioCtx.currentTime
 spoken=null
 gain.gain.cancelScheduledValues(t)
 gain.gain.setTargetAtTime(0,t,.008)
 try{node.stop(t+.032)}catch{}
}
async function announceCall(id,preview=false){
 const entry=voiceAtlas[voice]
 if(!audioCtx||!entry?.clips[id]||document.hidden||!volume)return
 stopCall()
 const serial=voiceSerial,tapped=Date.now(),name=voice
 try{
  const sample=await voiceBuffer(name)
  if(voice!==name||serial!==voiceSerial||document.hidden||!volume||(!preview&&Date.now()-tapped>1100))return
  const [offset,length]=entry.clips[id]
  const node=audioCtx.createBufferSource(),gain=audioCtx.createGain(),t=audioCtx.currentTime
  node.buffer=sample
  node.connect(gain);gain.connect(master)
  gain.gain.setValueAtTime(0,t)
  gain.gain.linearRampToValueAtTime(.91,t+.006)
  gain.gain.setValueAtTime(.91,t+length-.022)
  gain.gain.linearRampToValueAtTime(0,t+length)
  if(music&&musicBus){
   const bg=musicBus.gain
   bg.cancelScheduledValues(t)
   bg.setTargetAtTime(.085,t,.03)
   bg.setTargetAtTime(.23,t+length,.13)
  }
  spoken={node,gain}
  node.onended=()=>{
   if(spoken?.node===node)spoken=null
   node.disconnect();gain.disconnect()
  }
  node.start(t,offset,length)
 }catch{
  if(serial!==voiceSerial)return
  voice='off'
  toast('语音未能载入，可重新选择声线试听')
  if(layer==='audio')pop(layer,true)
 }
}
function publicCall(g,previous,cue,discard){
 if(cue?.type==='win'){
  const wins=cue.winners
  return wins.length>2?'three':wins.length===2?'two':wins[0].self?'self':'hu'
 }
 if(cue?.type==='meld')return ({碰:'peng',杠:'gang',暗杠:'hidden',补杠:'added'})[cue.kind]
 if(cue?.type==='deal')return 'swap'
 if(!previous)return
 if(cue?.type==='exchange')return 'choose'
 if(previous.phase==='choose'&&g.phase==='play')return 'start'
 if(previous.phase!=='end'&&g.phase==='end'&&!g.left)return 'draw'
 if(discard&&!g.rob&&nameTiles&&g.last&&g.players[g.last.i]?.river.at(-1)===g.last.t)return 'tile'+g.last.t
}
