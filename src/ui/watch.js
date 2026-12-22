// Only the authenticated seat owns the game state. Rotating the desk is
// local to the renderer and never changes the seat used for actions or saves.
let watchSeat=null
function canWatch(g){
 return !!(g&&['play','ask'].includes(g.phase)&&g.players[g.me]?.won&&g.watchHands?.length===4)
}
function watchView(g){
 if(watchSeat===null||!canWatch(g))return g
 const view=g.watchHands[watchSeat]
 if(!view||watchSeat===g.me)return g
 const players=g.players.map((p,i)=>{
  if(i!==watchSeat&&i!==g.me)return p
  let k=0
  const meld=p.meld.map(m=>m.kind!=='暗杠'?m:i===watchSeat?
   {kind:m.kind,t:view.concealed[k++]}:{kind:m.kind})
  return {...p,meld}
 })
 return {...g,watching:true,me:watchSeat,players,hand:view.hand,actions:[],responded:false}
}
function clearWatch(){
 if(watchSeat===null)return
 watchSeat=null
 root.removeAttribute('data-watching')
}
function chooseWatch(i){
 if(layer!=='watch'||!canWatch(state)||!state.watchHands[i])return
 clearWatch()
 if(i!==state.me){
  watchSeat=i
  root.setAttribute('data-watching',String(i))
 }
 clearTimeout(fxTimeout)
 $('.fx').textContent=''
 selected=undefined
 skipEffects=true
 pop('')
 render()
}
function watchToggle(g){
 const who=g.watching?'观战 · '+safe(g.players[g.me].name):'已胡 · 观战'
 return '<div class="watchToggle"><span>'+who+'</span>'+
  btn('watch',symbol('M2 9H20L15 4M22 15H4L9 20')+'切换视角','switchSeat')+'</div>'
}
function watchOptions(g){
 if(!canWatch(g))return ''
 const current=watchSeat??g.me
 return '<div class="watchSeats">'+range(4,d=>{
  const i=(g.me+d)%4,p=g.players[i]
  const status=['自己','下家','对家','上家'][d]+' · '+(p.won?'已胡':p.trust?'托管 · '+p.n+' 张':p.online?'手牌 '+p.n+' 张':'离线')
  return '<button data-ui="watchSeat'+i+'" aria-pressed="'+(current===i)+'">'+portrait(p.avatar??i)+
   '<span>'+safe(p.name)+'<small>'+status+'</small></span>'+(current===i?symbol('M4 12L10 18L20 6'):'')+'</button>'
 })+'</div><small>仅可观战，选择自己即可回到原视角。</small>'
}
