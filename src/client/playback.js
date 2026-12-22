// Decode by position, never by spreading a saved object into the live game.
// Rebuild the viewer below the UI only after checking every tile and seat.
function reviewFrame(record,index){
 const fail=()=>{throw Error('无法读取这局复盘')}
 const num=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b?v:fail()
 function tiles(s,n){
  if(typeof s!=='string'||s.length>n)return fail()
  return Array.from(s,c=>num(c.charCodeAt(0)-65,0,26))
 }
 const frame=record.frames[index]
 if(!Array.isArray(frame)||![12,13].includes(frame.length))fail()
 const [phase,turn,left,last,flags,direction,event,seats,paid,handText,secret,slots,dice]=frame
 if(frame.length===13&&(phase!=='choose'||!direction||diceDirection(dice)!==direction))fail()
 if(!['swap','choose','play','ask','end'].includes(phase)||typeof event!=='string'||event.length>512||
   !Array.isArray(seats)||seats.length!==4||!Array.isArray(slots)||![0,3].includes(slots.length))fail()
 const {round,rules,me}=record
 const hand=tiles(handText,14),privateKongs=tiles(secret,4)
 const players=seats.map((seat,i)=>{
  if(!Array.isArray(seat)||![6,7].includes(seat.length))fail()
  const [n,river,sets,missing,points,won,winTile]=seat
  if(seat.length===7&&(won!==1||phase==='swap'||phase==='choose'))fail()
  if(!Array.isArray(sets)||sets.length>4)fail()
  const meld=sets.map(([kind,t])=>{
   if(!['碰','杠','暗杠','补杠'].includes(kind))fail()
   if(kind==='暗杠'){
    if(t!==null)fail()
    return i===me?{kind,t:num(privateKongs.shift(),0,26)}:{kind}
   }
   return {kind,t:num(t,0,26)}
  })
  const final=record.players[i]
  const {name,avatar}=final
  const total=rules?.cumulative&&Number.isInteger(final.total)?final.total-final.points+points:undefined
  return {name,avatar,total,n:num(n,0,14),river:tiles(river,108),meld,points:num(points,-100000,100000),
    missing:missing===-1?null:num(missing,0,2),won:num(won,0,1)?'已胡':'',online:true,
    ...(seat.length===7?{winTile:num(winTile,0,26)}:{}),
    ...(phase==='swap'?{locked:i===me}:{})}
 })
 if(privateKongs.length||players[me].n!==hand.length)fail()
 num(last,-1,107);num(flags,0,3);num(direction,0,3)
 num(paid,0,record.ledger.length)
 const chosen=slots.map(i=>num(i,0,hand.length-1))
 const discard=last===-1?null:{i:Math.floor(last/27),t:last%27}
 const log=phase==='swap'||(index===2&&phase==='play')?[]:[event]
 // The opening deal records the banker as the first active seat, even on old tapes.
 const dealer=record.frames[0]?.[0]==='swap'?num(record.frames[0][1],0,3):0
 return {review:true,dealer,code:'复盘',round,rules,me,players,hand,phase,version:index,
  left:num(left,0,108),turn:num(turn,0,3),last:discard,ledger:record.ledger.slice(0,paid),
  direction,...(dice?{dice:dice.slice()}:{}),offer:chosen,actions:[],log,rob:!!(flags&1),afterPung:!!(flags&2),event}
}
let playback=null,receivedReplay=null
function rememberReplay(g){
 const tape=g.replay
 delete g.replay
 if(g.phase!=='end'){receivedReplay=null;return}
 if(!tape)return
 try{
  const local=archiveSave(g,tape)
  receivedReplay={id:tape.id,key:local?.key}
 }catch{receivedReplay=null}
}
function reviewEntry(){
 const key=receivedReplay?.key
 return key?archiveGet(key):null
}
function stopPlayback(){
 const r=playback
 if(!r)return
 playback=null
 clearTimeout(r.timer)
 root.removeAttribute('data-review')
 $('.reelBar')?.remove()
 if($('.scenes'))$('.scenes').hidden=r.hidden
 picks=[];raised=null;tableEvent=null;drawnTable=null;previousHand=null
 table3D?.reset()
 $('#desk').inert=false
 geometry=''
 fitTable()
}
function leavePlayback(){
 const r=playback
 if(!r)return
 stopPlayback()
 if(state)render()
 else lobby()
 if(r.origin)pop(r.origin)
}
function openPlayback(record,origin=''){
 if(!record)return toast('这局复盘已不在本机')
 let frames
 try{frames=record.frames.map((_,i)=>reviewFrame(record,i))}
 catch{return toast('这局记录不完整，请查看其他牌局')}
 const hidden=$('.scenes')?.hidden
 pop('');cancelStroke()
 if($('.scenes'))$('.scenes').hidden=true
 selected=undefined;motion='';tableEvent=null;justDiscarded=false
 root.setAttribute('data-review','')
 const marked=frames.map((f,i)=>i<=2||f.phase==='end'||f.rob||f.ledger.length!==frames[i-1].ledger.length||
    f.players.some((p,j)=>p.meld.length!==frames[i-1].players[j].meld.length)||
    /补杠|杠上/.test(f.event)?i:-1).filter(i=>i>=0)
 playback={record,frames,position:0,origin,hidden,marked,playing:false,speed:1}
 const bar=document.createElement('div')
 bar.className='reelBar'
 bar.setAttribute('role','region')
 bar.setAttribute('aria-label','复盘控制')
 bar.innerHTML=btn('endPlayback','返回')+
  '<div class="scrub"><div><b></b><span aria-live="polite"></span></div>'+
  '<input aria-label="复盘进度" type="range" min="0" value="0" max="'+(frames.length-1)+'" step="1"></div>'+
  btn('rewind','上一步')+btn('runFilm','播放','hot')+btn('advance','下一步')+
  btn('keyStep','关键步')+btn('filmSpeed','1×')
 root.append(bar)
 bar.querySelector('input').addEventListener('input',e=>seekFrame(+e.target.value))
 $('#desk').inert=true
 geometry=''
 fitTable()
 if(!$('.fieldLayer'))drawPlayback()
}
function drawPlayback(){
 const r=playback
 if(!r)return
 const g=r.frames[r.position],count=r.frames.length
 const bar=$('.reelBar')
 const title=g.event
 const next=r.marked.find(i=>i>r.position)
 bar.querySelector('.scrub b').textContent=(r.position+1)+' / '+count
 bar.querySelector('.scrub span').textContent=title
 bar.querySelector('.scrub span').title=title
 const slider=bar.querySelector('input')
 slider.value=String(r.position)
 slider.style.setProperty('--watched',100*r.position/Math.max(1,count-1)+'%')
 slider.setAttribute('aria-valuetext','第 '+(r.position+1)+' 步，'+title)
 bar.querySelector('[data-ui=rewind]').disabled=!r.position
 bar.querySelector('[data-ui=advance]').disabled=r.position>=count-1
 bar.querySelector('[data-ui=keyStep]').disabled=next===undefined
 bar.querySelector('[data-ui=runFilm]').textContent=r.playing?'暂停':r.position>=count-1?'重播':'播放'
 bar.querySelector('[data-ui=filmSpeed]').textContent=r.speed+'×'
 picks=g.offer.slice()
 const layout=cardLayout(g)
 table3D?.sync()
 const me=g.players[g.me]
 const info=g.phase==='end'?'本局结束 · 我 '+signed(me.points)+' 分':g.phase==='play'&&g.turn===g.me&&ordered(g).at(-1)?.drawn?
   '摸入 '+label(g.hand.at(-1)):g.rob?'补杠 · '+label(g.last.t):''
 mountTable(g,layout,board(g),cards(g,undefined,layout),'',info?'<div class="stat">'+safe(info)+'</div>':'',
  '<h2>'+safe(title)+'</h2>')
}
function seekFrame(i,playing=false){
 const r=playback
 if(!r||!Number.isInteger(i))return
 clearTimeout(r.timer)
 r.position=clamp(i,0,r.frames.length-1)
 r.playing=playing&&r.position<r.frames.length-1&&!document.hidden
 drawPlayback()
 if(r.playing)r.timer=setTimeout(()=>{
  if(r===playback)seekFrame(r.position+1,!document.hidden)
 },(r.marked.includes(r.position)?1920:1150)/r.speed)
}
function playbackCommand(id){
 const r=playback
 if(id==='endPlayback')return leavePlayback()
 if(id==='rewind')return seekFrame(r.position-1)
 if(id==='advance')return seekFrame(r.position+1)
 if(id==='keyStep')return seekFrame(r.marked.find(i=>i>r.position))
 if(id==='filmSpeed'){
  r.speed=r.speed===1?2:r.speed===2?.5:1
  return seekFrame(r.position,r.playing)
 }
 if(id==='runFilm')return seekFrame(r.position>=r.frames.length-1?0:r.position,!r.playing)
}
document.addEventListener?.('visibilitychange',()=>{
 if(document.hidden&&playback?.playing)seekFrame(playback.position)
})
