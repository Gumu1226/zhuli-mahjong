// Store the current hand only. A finished hand is delivered from the next
// regular state response, so a sleeping phone can recover the same sequence.
// No pending responses, future wall tiles or hidden meld faces in shared rows.
const reels=new WeakMap()
const tileText=values=>String.fromCharCode(...values.map(t=>65+t))
export function recordTurn(g,makeId,actor,action){
 if(g.phase==='wait')return
 let reel=reels.get(g)
 if(g.phase==='swap'&&(!reel||reel.round!==g.round)){
  reel={id:makeId(),round:g.round,logAt:0,public:[],own:[[],[],[],[]],given:[]}
  reels.set(g,reel)
 }
 if(!reel||reel.round!==g.round)return
 if(typeof action==='string'&&action.startsWith('换')){
  const slots=action.slice(1).split(',').map(Number)
  if(slots.length===3)reel.given[actor]=slots
 }
 // A partially submitted swap, declaration or response is private. Only
 // capture the resulting tableau once the declaration has resolved.
 const previous=reel.public.at(-1)
 if(previous?.[0]===g.phase&&g.phase!=='play')return reel.public.length-1
 if(g.phase==='choose'&&g.dice)reel.dice=g.dice.slice()
 // A nickname may change mid-hand, even being reused by another seat.
 // Keep log offsets or the acting seat until the final projection so every
 // caption matches the names on that viewer's four seat cards.
 const event=g.phase==='swap'?'开局发牌':g.phase==='choose'?'换给'+['','下家','对家','上家'][g.direction]:
   previous?.[0]==='choose'?'四家定缺':g.rob?null:
   g.log.length>reel.logAt?[reel.logAt,g.log.length]:g.phase==='end'?'牌局结束':'无人接牌'
 reel.logAt=g.log.length
 const seats=g.players.map(p=>{
  const shown=p.meld.map(m=>[m.kind,m.kind==='暗杠'?null:m.t])
  const concealed=p.meld.filter(m=>m.kind==='暗杠').map(m=>m.t)
  reel.own[p.i].push([tileText(p.hand),tileText(concealed)])
  const seat=[p.hand.length,tileText(p.river),shown,g.phase==='choose'?-1:p.missing??-1,p.points,+!!p.won]
  if(p.won&&Number.isInteger(p.winTile)&&p.winTile>=0&&p.winTile<=26)seat.push(p.winTile)
  return seat
 })
 const last=g.last?g.last.i*27+g.last.t:-1
 reel.public.push([g.phase,g.turn,g.wall.length,last,(g.rob?1:0)+(g.phase==='play'&&g.afterPung?2:0),
    g.phase==='choose'?g.direction:0,event,seats,g.ledger?.length||0])
 return reel.public.length-1
}
export function seatReel(g,me,seen){
 const reel=reels.get(g)
 if(g.phase!=='end'||!reel||reel.round!==g.round||!reel.own[me])return
 if(seen===reel.id)return
 return {id:reel.id,frames:reel.public.map((row,i)=>{
   const frame=[...row,...reel.own[me][i],i===0?reel.given[me]||[]:[]]
   if(row[0]==='choose'&&reel.dice)frame.push(reel.dice.slice())
   const ref=row[6]
   if(ref===null)frame[6]=g.players[row[1]].name+' 尝试补杠'
   else if(Array.isArray(ref))frame[6]=g.log.slice(...ref).join('　')
   return frame
 })}
}
