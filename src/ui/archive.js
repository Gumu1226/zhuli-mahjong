let archiveKind='all',pendingDelete='',archiveScroll=0
function archiveDialog(panel){
 const entries=archiveList()
 const rows=entries.filter(g=>archiveKind==='all'||(archiveKind==='solo')===g.solo)
 const count=rows.length,wins=rows.filter(g=>g.players[g.me].won).length
 const sum=rows.reduce((n,g)=>n+g.players[g.me].points,0)
 const tabs=[['all','全部'],['room','好友房'],['solo','AI 陪练']].map(([id,text])=>
  '<button data-ui="archive-'+id+'" aria-pressed="'+(archiveKind===id)+'">'+text+'</button>').join('')
 const summary=count?count+' 局　胡牌 '+Math.round(100*wins/count)+'%　净分 '+signed(sum):'暂无战绩'
 const items=rows.map(g=>{
  const q=g.players[g.me],date=new Date(g.ts),digits=n=>String(n).padStart(2,'0')
  const time=[date.getMonth()+1,date.getDate()].map(digits).join('/')+' '+digits(date.getHours())+':'+digits(date.getMinutes())
  const players=g.players.map((p,i)=>'<span>'+safe(p.name)+(g.me===i?'（我）':'')+' '+signed(p.points)+'</span>').join('')
  const detail=g.rules.rounds===1?'单局':'第 '+g.round+' / '+g.rules.rounds+' 局'
  return '<section class="matchRow" data-record="'+g.key+'"><div class="recordHead">'+
   '<div><b>'+(g.solo?'AI 陪练'+(g.level?' · '+trainingLabels[g.level]:''):'好友房')+' · '+detail+'</b><small>'+time+'　'+(g.frames.length)+' 步</small></div>'+
   '<div><b class="recordScore'+(q.points<0?' neg':'')+'">'+signed(q.points)+'</b><small>'+safe(q.won||q.finish||'未胡')+'</small></div>'+
   btn('reviewRecord','复盘','hot')+btn('deleteRecord','删除')+'</div>'+
   '<details><summary>'+safe(roomSummary(g.rules))+'　·　查看得分</summary><div class="stampSeats">'+players+'</div>'+
    (g.notes?btn('pastCoach','本局建议　›','coachLink'):'')+profitBreakdown(g)+bills(g,g.ledger)+'</details></section>'
 }).join('')
 const note=archiveTransient()?'存储受限，部分记录仅本页有效':'战绩仅存本浏览器，最多保留最近 32 局'
 panel.innerHTML='<div class="menu archiveBox" role="dialog" aria-label="本机战绩" aria-modal="true">'+
   '<div class="menuCap"><h3>本机战绩</h3>'+(entries.length?btn('deleteAll','清空'):'')+btn('close','返回','hot')+'</div>'+
   '<div class="recordTabs">'+tabs+'<small>'+summary+'</small></div>'+
   '<div class="read">'+(items||'<div class="blankShelf">'+symbol(signs.book)+'<b>还没有这类战绩</b><span>完成一局好友房或 AI 陪练后，来这里逐手回看。</span></div>')+
   '</div><small class="recordNote">'+note+'</small></div>'
 if(archiveScroll)panel.querySelector('.read').scrollTop=archiveScroll
}
function archiveCommand(id,b){
 if(id==='archive'){
  archiveScroll=0
  archiveKind='all'
  return pop('archive')
 }
 if(id==='currentReplay')return openPlayback(reviewEntry())
 if(layer==='archive'){
  if(id.startsWith('archive-')){
   archiveKind=id.slice(8)
   archiveScroll=0
   return pop('archive')
  }
  if(['reviewRecord','pastCoach','deleteRecord','deleteAll'].includes(id)){
   archiveScroll=$('.archiveBox .read').scrollTop
   const key=b.closest('.matchRow')?.dataset.record
   if(id==='pastCoach')return openLesson(archiveGet(key),'archive')
   if(id==='reviewRecord')return openPlayback(archiveGet(key),'archive')
   pendingDelete=id==='deleteAll'?'*':key
   bookOrigin='archive'
   return pop('erase')
  }
 }
 if(layer==='erase'&&id==='confirmDelete'){
  if(pendingDelete==='*')archiveClear()
  else archiveDelete(pendingDelete)
  pendingDelete='';bookOrigin=''
  pop('archive')
  return toast(archiveTransient()?'已移除，请检查浏览器的存储权限':'战绩已删除')
 }
}
