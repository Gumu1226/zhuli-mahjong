import {act, actions, project, roomRules} from '../../game.mjs'
import {recordTurn, seatReel} from '../reel.mjs'
import {botAdvice} from './policy.mjs'
import {validFace} from '../avatars.mjs'

// The tab can replay a seed and the human's choices instead of serializing
// anyone's concealed hand. Bump format if a deal or policy change affects replay.
const rivalsPool=['青禾','阿满','子墨','南风']
const levels=['easy','normal','hard']
const validName=n=>typeof n==='string'&&/^[\p{L}\p{N}_-]{1,10}$/u.test(n)
function requireValid(ok){
 if(!ok)throw Error('陪练进度无效')
}
function validate(input){
 const {format,id,level,name,avatar,seed,steps,moves,rivals}=input
 requireValid([1,2,3].includes(format)&&typeof id==='string'&&/^[a-f0-9]{24}$/.test(id)&&levels.includes(level))
 requireValid(validName(name)&&validFace(avatar))
 requireValid(Array.isArray(seed)&&seed.length===4&&seed.some(n=>n>0)&&
   [...seed].every(n=>Number.isInteger(n)&&n>=0&&n<4294967296))
 requireValid(Array.isArray(rivals)&&rivals.length===3&&new Set([name,...rivals]).size===4&&
   [...rivals].every(n=>rivalsPool.includes(n)))
 requireValid(Number.isInteger(steps)&&steps>=0&&steps<=384&&Array.isArray(moves)&&
   moves.length<=steps&&[...moves].every(a=>typeof a==='string'&&a.length<=12))
 return {format,id,level,name,avatar,seed:[...seed],rivals:[...rivals],steps,moves:[...moves]}
}

export function newSession(level,name,avatar){
 const words=globalThis.crypto.getRandomValues(new Uint32Array(7))
 const seed=Array.from(words.slice(0,4))
 if(!seed.some(Boolean))seed[0]=1
 const id=Array.from(words.slice(4),x=>x.toString(16).padStart(8,'0')).join('')
 const rivals=rivalsPool.filter(n=>n!==name).slice(0,3)
 return validate({format:3,id,level,name,avatar,rivals,seed,steps:0,moves:[]})
}

// Local games only. xorshift128 drives a reproducible Fisher–Yates shuffle
// and the subsequent exchange roll. It never runs in a network room.
function seeded(seed){
 let [a,b,c,d]=seed
 return max=>{
  const cutoff=4294967296-4294967296%max
  do{
   const t=a^(a<<11)
   a=b;b=c;c=d
   d=(d^(d>>>19)^t^(t>>>8))>>>0
  }while(d>=cutoff)
  return d%max
 }
}
function dealWith(next){
 const tiles=Array.from({length:108},(_,i)=>i%27)
 for(let i=107;i>0;i--){
  const j=next(i+1),t=tiles[i]
  tiles[i]=tiles[j];tiles[j]=t
 }
 return tiles
}

// Build a lesson from the position *before* a decision. The hint is the
// same one offered at the table. Equivalent copies of a tile compare equal.
function lessonFor(view,action,frame){
 const tip=botAdvice(view,'hard')
 const tile=t=>String(t%9+1)+'万筒条'[Math.floor(t/9)]
 function describe(a){
  if(a.startsWith('换'))return '换出 '+a.slice(1).split(',').map(i=>view.hand[+i])
    .sort((a,b)=>a-b).map(tile).join('、')
  if(a.startsWith('缺'))return '缺'+'万筒条'[+a[1]]
  if(a.startsWith('打'))return '打出 '+tile(+a.slice(1))
  if(a.length>2&&a.includes('杠'))return a.slice(0,2)+' '+tile(+a.slice(2))
  if(view.phase==='ask')return (view.rob&&a==='胡'?'抢杠胡':a)+' '+tile(view.last.t)
  return a
 }
 return [frame,describe(action),describe(tip.action),tip.reason]
}

function rebuild(input){
 const data=validate(input)
 const {level,avatar,name,rivals,id,seed}=data
 const next=seeded(seed)
 // V1 drew the direction directly. Keep its original hands on restore.
 const exchangeRoll=data.format===1?()=>1+next(3):()=>[1+next(6),1+next(6)]
 const g={phase:'wait',code:'AI · '+['初级','中级','高级'][levels.indexOf(level)],
  rules:roomRules({rounds:1}),wall:[],turn:0,version:0,log:[],ledger:[],
  players:[name,...rivals].map((n,i)=>({i,name:n,avatar:i===0?avatar:i===avatar?0:i,points:0,
    hand:[],river:[],meld:[],seen:0}))}
 // V1 always advanced from the discarder after a win.
 if(data.format===1)g.legacyDiscardOrder=true
 let frame
 const notes=[]
 const play=(p,action)=>{
  act(g,p,action,()=>dealWith(next),exchangeRoll)
  // V1 resolved the exchange within the fourth offer, with no extra move.
  if(data.format===1&&g.phase==='swap'&&g.players.every(q=>q.offer))
   act(g,g.players[g.dealer],'摇骰子',undefined,exchangeRoll)
  g.version++
  frame=recordTurn(g,()=>id,p.i,action)
 }
 for(const p of g.players)play(p,'准备')
 const me=g.players[0]
 const clone=value=>JSON.parse(JSON.stringify(value))
 // Keep spectator hands out of bot decisions, hints and lesson generation.
 function decisionView(p){
  const seat=project(g,p,0)
  delete seat.watchHands
  // V1/V2 opponents did not count revealed self-draws. Reproduce their
  // decisions without suppressing the player's own hints or visible tiles.
  if(data.format<3&&p!==me)for(const q of seat.players)delete q.winTile
  return clone(seat)
 }
 function view(){
  const out=clone(project(g,me,0))
  out.solo=true;out.level=level
  if(g.phase==='end'){
   out.replay=clone(seatReel(g,0))
   out.notes=clone(notes)
  }
  return out
 }
 function advice(){return me.won?null:botAdvice(decisionView(me),'hard')}
 function step(action){
  if(g.phase==='end')throw Error('本局已结束')
  if(actions(g,me).length){
   if(typeof action!=='string')throw Error('等你选择')
   const before=decisionView(me)
   requireValid(before.actions.includes(action))
   const note=before.actions.length>1?lessonFor(before,action,frame):null
   play(me,action)
   if(note)notes.push(note)
   data.moves.push(action)
  }else{
   if(action!==undefined)throw Error('尚未轮到你操作')
   const bot=g.players.find(p=>p.i!==0&&actions(g,p).length)
   if(!bot)throw Error('当前没有可行动的席位')
   const suggestion=botAdvice(decisionView(bot),level)
   play(bot,suggestion.action)
  }
  data.steps++
 }
 const {steps,moves}=data
 data.steps=0;data.moves=[]
 for(let i=0;i<steps;i++){
  if(actions(g,me).length)step(moves[data.moves.length])
  else step()
 }
 requireValid(data.moves.length===moves.length)
 return {view,step,advice,save:()=>validate(data)}
}
export function openSession(input){
 let match=rebuild(input)
 return Object.freeze({
  view:()=>match.view(),step:a=>match.step(a),advice:()=>match.advice(),save:()=>match.save(),
  rename(name,avatar){
   // Rebuild the same turns so earlier event captions, the running log and
   // the eventual personal replay all refer to the same player.
   match=rebuild({...match.save(),name,avatar})
  }
 })
}
