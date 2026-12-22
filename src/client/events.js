// Remember small public deltas, never a live player object. Practice and the
// local opponents mutate arrays in place. Online snapshots replace them.
let tableEvent=null,skipEffects=false
function eventSnapshot(g){
 return {code:g.code,me:g.me,round:g.round,version:g.version,phase:g.phase,
  ledgerCount:g.ledger?.length||0,
  offered:(g.offer?.length?g.offer:picks).slice(),
  won:g.players.map(p=>!!p.won),melds:g.players.map(p=>p.meld?.map(m=>m.kind)||[])}
}
function tableTransition(g,prev,opening,quiet=false){
 if(quiet)return null
 if(opening&&g.phase==='swap')return {type:'deal'}
 if(!prev||prev.code!==g.code||prev.me!==g.me||prev.round!==g.round)return null
 if(Number.isInteger(prev.version)&&Number.isInteger(g.version)&&
   (g.version<prev.version||g.version>prev.version+1))return null
 if(prev.phase==='swap'&&g.phase==='choose'&&[1,2,3].includes(g.direction)){
  return {type:'exchange',direction:g.direction,offer:prev.offered}
 }
 const side=i=>(i+4-g.me)%4
 const winners=[]
 for(const [i,p] of g.players.entries())if(p.won&&!prev.won[i]){
  const row=g.ledger?.slice(prev.ledgerCount).find(r=>r.kind==='胡牌'&&r.winner===i)
  winners.push({i,d:side(i),self:!!row?.self})
 }
 if(winners.length)return {type:'win',winners}
 for(const [i,p] of g.players.entries()){
  const j=p.meld?.findIndex((m,j)=>m.kind!==prev.melds[i]?.[j])??-1
  if(j>=0){
   const {kind,t}=p.meld[j]
   return {type:'meld',kind,t,d:side(i),i,j}
  }
 }
 return null
}

let finale
function cancelFinale(){
 if(finale)clearTimeout(finale.timer)
 finale=null
}
function finishMotion(g){
 const pending=finale
 const id=[g.code,g.round,g.me].join('/')
 if(pending&&pending.id===id)return true
 if(tableEvent?.type!=='win'||!table3D?.hasMotion()||!root.hasAttribute?.('data-gl'))return false
 // The final public turn has settled on the server. Complete the actual
 // physical push before swapping the desk for the result sheet.
 const layout=cardLayout(g)
 if(!table3D.update(g,layout))return false
 // The normal mount is skipped during the last push. Show the same public
 // win faces and settled portraits here before the results replace the desk.
 $('.fieldLayer').innerHTML=board(g)
 $('.portraitLayer').innerHTML=portraits(g)
 $('.moveLayer')?.replaceChildren?.()
 root.setAttribute('data-finishing','')
 const timer=setTimeout(()=>{
  if(finale?.id!==id)return
  cancelFinale()
  root.removeAttribute('data-finishing')
  if(state?.phase==='end')render()
 },745)
 finale={id,timer}
 return true
}
