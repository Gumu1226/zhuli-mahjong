// Read only the already saved perspective. No seed, new simulation or
// access to the live table is required to review a practice decision.
let lesson=null
function openLesson(record,origin){
 if(!record?.solo||!record.notes?.length)return toast('这局没有可回看的建议')
 const count=record.notes.filter(([,a,b])=>a!==b).length
 lesson={key:record.key,origin,count,filtered:count>0,scroll:0}
 pop('coach')
}
function lessonDialog(panel){
 const g=lesson&&archiveGet(lesson.key)
 if(!g?.notes?.length){
  pop('')
  return toast('这局建议已从本机删除')
 }
 bookOrigin=lesson.origin
 const rows=g.notes.map(([frame,actual,proposed,why])=>{
  const same=actual===proposed
  if(lesson.filtered&&same)return ''
  const pick=same?'与建议相同':'建议 '+safe(proposed)
  return '<section class="lessonRow"><div><b>你'+safe(actual)+'</b><span>'+pick+
    '</span><small>'+safe(why)+'</small></div>'+
    btn('jumpDecision-'+frame,'第 '+(frame+1)+' 步　›')+'</section>'
 }).join('')
 const filter=lesson.count?btn('filterLessons',lesson.filtered?'看全部':'只看不同选择'):''
 const choose=lesson.origin?'':btn('changeAI','换难度')
 panel.innerHTML='<div class="menu coachBox" role="dialog" aria-modal="true" aria-label="本局建议">'+
  '<div class="menuCap"><h3>本局建议</h3>'+choose+btn('close','返回','hot')+'</div>'+
  '<div class="lessonSummary"><span>'+trainingLabels[g.level]+'陪练 · '+g.notes.length+' 次选择　'+
  (lesson.count?lesson.count+' 次与建议不同':'全部与建议相同')+'</span>'+filter+'</div>'+
  '<div class="read">'+rows+'</div><small>点步数回看当时的牌面。建议只用当时能看到的信息，不保证最优。</small></div>'
 panel.querySelector('.read').scrollTop=lesson.scroll
}
function lessonAction(id){
 if(!lesson)return
 if(id==='filterLessons'){
  lesson.filtered=!lesson.filtered;lesson.scroll=0
  return pop('coach')
 }
 lesson.scroll=$('.coachBox .read')?.scrollTop||0
 if(id==='changeAI'&&state?.solo&&state.phase==='end'){
  trainingLevel=state.level;bookOrigin='coach'
  return pop('aiSetup')
 }
 const frame=Number(id.slice('jumpDecision-'.length))
 const g=archiveGet(lesson.key)
 if(!g?.notes?.some(row=>row[0]===frame))return toast('本局建议已不可用')
 openPlayback(g,'coach')
 if(playback)seekFrame(frame)
}
