function shout(s){
 const f=$('.fx')
 clearTimeout(fxTimeout)
 if(f.dataset)f.dataset.call=s.length>=4?'many':s==='自摸'||s==='胡'?'win':'meld'
 f.textContent=s
 fxTimeout=setTimeout(()=>{f.textContent=''},780)
}
function effects(g){
 motion=''
 const prev=lastView
 const quiet=skipEffects||broken||tableHidden||globalThis.document?.hidden
 skipEffects=false
 const opening=prev?.phase==='wait'||prev?.phase==='end'||(!prev&&(demo||g.solo))
 const scene=eventSnapshot(g)
 tableEvent=tableTransition(g,prev?.scene,opening,quiet)
 const tail=g.log.at(-1)||''
 const stamp=[g.round,g.left,g.log.length,tail.split(' ')[1]].join('|')
 const discard=mostRecent(g)?[g.round,g.log.length,g.last.i,g.last.t].join('|'):''
 justDiscarded=!!(!quiet&&prev&&discard&&prev.discard!==discard)
 if(!prev||prev.phase!==g.phase||prev.stamp!==stamp)refreshAtmosphere()
 lastView={phase:g.phase,n:g.hand.length,stamp,round:g.round,discard,scene}
 if(g.phase==='wait'||quiet)return
 const call=publicCall(g,prev,tableEvent,justDiscarded)
 if(call)announceCall(call)
 // Never cover a response tile with an earlier call, even during fast play.
 if(g.rob||justDiscarded){
  clearTimeout(fxTimeout)
  $('.fx').textContent=''
 }
 if(g.rob)return
 if(tableEvent?.type==='deal'){motion='deal';filmSounds('deal');return}
 if(prev?.phase==='swap'&&g.phase==='choose'){motion='swap';filmSounds('exchange');return}
 if(g.phase==='play'&&prev?.phase==='choose')shout('开局')
 if(g.phase==='play'&&g.turn===g.me&&prev&&g.hand.length>prev.n&&!g.afterPung){
  motion='draw'
  if(!table3D?.hasMotion())contactSound(true)
 }
 if(justDiscarded&&g.last.i===g.me)pointOfRelease(g)
 if(!prev||prev.stamp===stamp)return
 const winners=tableEvent?.winners
 const event=winners?(winners.length>1?'一炮'+['','','双','三'][winners.length]+'响':winners[0].self?'自摸':'胡'):
  tableEvent?.type==='meld'?tableEvent.kind:null
 if(event){
  shout(event);filmSounds(tableEvent.type)
  if(tableEvent.d===0||winners?.some(w=>w.d===0))buzz(winners?32:14)
  const notes=event==='碰'?[440,660]:event.includes('杠')?[392,494,784]:[587,740,880,1174]
  if(sound)notes.forEach((f,i)=>pluck(f,.48,.12,i*.086))
 }else if(justDiscarded){
  if(!motion)motion='discard'
  if(!table3D?.hasMotion())contactSound(false,(g.last.i+4-g.me)%4)
 }
}
