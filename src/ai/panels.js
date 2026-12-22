const adviceIcon='M9 18H15M10 21H14M8 15Q5 12 5 9A7 7 0 1 1 19 9Q19 12 16 15L8 15M12 15V9M9 8L12 10L15 8'
const practiceIcon='M5 4H13Q15 4 15 6V20H5Q3 20 3 18V6Q3 4 5 4ZM9 8V16M6 12H12M18 5L20 6Q22 7 21 10L18 20'
function practiceEntry(online){
 const room=online?'<button class="hot" id="create">'+symbol(lobbyIcons.create)+'创建房间</button>':
  btn('wait','入座试一局','hot mainChoice')
 return '<div class="entryPair">'+room+btn('ai',symbol(practiceIcon)+'AI 陪练','aiEntry')+'</div>'
}
function trainingRail(g){
 return '<div class="controls aiRail" aria-label="陪练助手"><span>'+trainingLabels[g.level]+'</span>'+
  btn('advice',symbol(adviceIcon)+'提示')+
  '<button data-ui="pace" aria-label="切换陪练速度">'+pace+'×</button></div>'
}
function paintTraining(){
 const hint=$('.aiRail [data-ui=advice]'),speed=$('.aiRail [data-ui=pace]')
 if(hint)hint.disabled=!state?.actions.length
 if(speed){
  speed.textContent=pace+'×'
  speed.setAttribute('aria-label','陪练速度 '+pace+' 倍，轻触切换')
 }
}
function practiceOptions(){
 return '<div class="networkRow soloOptions">'+line(trainingLabels[state.level]+'陪练',btn('menuPace','速度 '+pace+'×'))+
  btn('quitAI','退出陪练')+'</div>'
}
function trainingDialog(panel,k){
 if(k==='coach')return lessonDialog(panel)
 const heading=(title,extra='',cancel='返回')=>'<div class="menuCap"><h3>'+title+'</h3>'+extra+btn('close',cancel)+'</div>'
 const tiles=faces=>'<div class="adviceFaces" aria-hidden="true">'+faces.map(t=>'<svg viewBox="0 0 80 111">'+use('z'+t,'')+'</svg>').join('')+'</div>'
 let body,title
 if(k==='aiSetup'){
  title='AI 陪练'
  const choices=[['easy','熟悉玩法','熟悉牌型',[0,1,2]],['normal','练习取舍','尽快听牌',[9,10,11]],['hard','实战进阶','攻守兼顾',[22,22,22]]]
  const levels=choices.map(([id,hint,desc,faces])=>'<button type="button" data-ui="level-'+id+'" aria-pressed="'+
    (trainingLevel===id)+'" title="'+hint+'">'+tiles(faces)+'<b>'+trainingLabels[id]+'</b><small>'+desc+'</small></button>').join('')
  body=heading(title,viewButton())+
   '<div class="aiBrief"><b>单局血战到底</b><span>你坐庄 · 换三张 · 定缺 · 3 番封顶</span></div>'+
   '<div class="aiLevels" role="group" aria-label="三位陪练的难度">'+levels+'</div>'+
   '<div class="aiFoot"><small>三位对手只看自己的手牌和公开信息。<br>本机运行，可随时查看出牌建议。</small>'+
   btn('startAI','开始陪练','hot')+'</div>'
 }else if(k==='quitAI'){
  title='退出本局陪练？'
  body=heading(title,'','继续打牌')+'<div class="orderText">未打完的牌局不会计入战绩，退出后本局进度会清除。</div>'+
   '<div class="navrow">'+btn('confirmQuitAI','退出并回大厅','win')+'</div>'
 }else{
  const tip=training?.advice()
  if(!tip)return pop('')
  const a=tip.action,swap=a.startsWith('换'),discard=a.startsWith('打')
  const faces=swap?a.slice(1).split(',').map(i=>state.hand[+i]):discard?[+a.slice(1)]:
   a.startsWith('缺')?[]:isSelfKong(a)?[+a.slice(2)]:state.phase==='ask'?[state.last.t]:[]
  const text=swap?'换出 '+faces.map(label).join('、'):discard?'打出 '+label(faces[0]):caption(a)
  title='这手怎么打'
  body=heading(title)+'<div class="suggestion">'+(faces.length?tiles(faces):'')+
    '<div><b>'+safe(text)+'</b><p>'+safe(tip.reason)+'</p></div></div>'+
    '<div class="aiFoot"><small>根据你的手牌和桌面公开信息判断。<br>未见的牌也可能在其他人手里。</small>'+
    (swap||discard?btn('selectAI',swap?'选中这三张':'选中这张','hot'):'')+'</div>'
 }
 panel.innerHTML='<div class="menu '+(k==='aiSetup'?'aiSetup':k+'Box')+'" role="dialog" aria-modal="true" aria-label="'+title+'">'+body+'</div>'
}
