function shout(s){
 const f=$('.fx')
 clearTimeout(fxTimeout)
 f.textContent=s
 fxTimeout=setTimeout(()=>{f.textContent=''},780)
}
function effects(g){
 motion=''
 const prev=lastView
 const tail=g.log.at(-1)||''
 const stamp=[g.round,g.left,g.log.length,tail.split(' ')[1]].join('|')
 const discard=mostRecent(g)?[g.round,g.log.length,g.last.i,g.last.t].join('|'):''
 justDiscarded=!!(prev&&discard&&prev.discard!==discard)
 lastView={phase:g.phase,n:g.hand.length,stamp,round:g.round,discard}
 if(g.phase==='wait')return
 // Never cover a response tile with an earlier call, even during fast play.
 if(g.rob||justDiscarded){
  clearTimeout(fxTimeout)
  $('.fx').textContent=''
 }
 if(g.rob)return
 if(g.phase==='swap'&&prev?.phase!=='swap'){motion='deal';clickTile(5);return}
 if(prev?.phase==='swap'&&g.phase==='choose'){motion='swap';clickTile(3);return}
 if(g.phase==='play'&&prev?.phase==='choose')shout('开局')
 if(g.phase==='play'&&g.turn===g.me&&prev&&g.hand.length>prev.n&&!g.afterPung){
  motion='draw'
  if(!table3D?.hasMotion())clickTile(1,.55)
 }
 if(justDiscarded&&g.last.i===g.me)pointOfRelease(g)
 if(!prev||prev.stamp===stamp)return
 const event=tail.includes(' 胡了 · ')?(tail.includes(' · 自摸 · ')?'自摸':'胡'):tail.match(/ (暗杠|补杠|碰|杠)/)?.[1]
 if(event){
  shout(event);clickTile(2)
  const notes=event==='碰'?[440,660]:event.includes('杠')?[392,494,784]:[587,740,880,1174]
  if(sound)notes.forEach((f,i)=>pluck(f,.48,.12,i*.086))
 }else if(justDiscarded){
  if(!motion)motion='discard'
  if(!table3D?.hasMotion())clickTile()
 }
}
