// Only the creator sends rules, once. All seated clients read the server copy.
const roomOptions = [
 ['rounds','局数',[[1,'1 局'],[4,'4 局'],[8,'8 局'],[16,'16 局']]],
 ['cumulative','计分',[[true,'整场累计'],[false,'每局独立']]],
 ['basePoints','底分',[[1,'1 分'],[5,'5 分'],[10,'10 分']]],
 ['cap','封顶',[[3,'3 番'],[4,'4 番'],[5,'5 番']]],
 ['self','自摸',[['base',n=>'加底 · 每家 +'+n+' 分'],['fan','加番 · 封顶前 +1 番']]]
]
const roomExtras = [
 [
  ['kong','刮风下雨',n=>'直杠 '+2*n+'，暗杠各 '+2*n+'，补杠各 '+n],
  ['rob','抢杠胡','可抢补杠，胡牌加 1 番'],
  ['transfer','呼叫转移','杠后点炮，连杠分给胡家'],
  ['refund','退税','流局未听，退回未转移杠分'],
  ['pig','查花猪','缺门未清，付封顶分'],
  ['ready','查大叫','未听赔听牌者最高牌型分']
 ],
 [
  ['roots','根与龙七对','每根加 1 番，龙七对含根'],
  ['hook','金钩钓','碰杠四组后单钓加 1 番'],
  ['bloom','杠上花','杠后补牌自摸加 1 番'],
  ['cannon','杠上炮','杠后首张点炮加 1 番'],
  ['sea','海底','末张自摸或接炮加 1 番']
 ]
]
let draftRoom,roomTab=0
function loadRoom(){
 // Restore the last unacknowledged choice without replacing the saved defaults.
 let prefs=pendingEntry('zhuli-pending-create')?.input?.rules
 if(!prefs)try{prefs=JSON.parse(stored('zhuli-room-rules'))}catch{}
 const room={...defaultRoom}
 for(const [key,,opts] of roomOptions)if(opts.some(([v])=>prefs?.[key]===v))room[key]=prefs[key]
 for(const [key] of roomExtras.flat())if(typeof prefs?.[key]==='boolean')room[key]=prefs[key]
 return room
}
const blockedRule=(r,key)=>key==='cumulative'?r.rounds===1:!r.kong&&['transfer','refund'].includes(key)
function chosenRules(r){
 const out={...r}
 for(const k of ['cumulative','transfer','refund'])if(blockedRule(r,k))out[k]=false
 return out
}
function roomSummary(r){
 return r.rounds+' 局'+(r.cumulative?'累计':'独立')+' · '+r.cap+' 番封顶 · 自摸'+(r.self==='fan'?'加番':'加底')+' · 底分 '+(r.basePoints??1)+' 分'
}
function roomCard(r){
 const list=roomExtras.flat()
 return '<div class="roomCard"><b>'+roomSummary(r)+'</b><div><em>固定</em>换三张由庄家摇骰定向 · 定缺 · 一炮多响</div>'+
  '<div><em>观战</em>自己胡牌后可切换视角，查看其他玩家的手牌</div>'+
  (r.rounds>1?'<div><em>下局</em>首胡坐庄，首批多响由点炮者坐庄，流局连庄</div>':'')+
  [true,false].map(on=>{
    const names=list.filter(([k])=>r[k]===on).map(([,n])=>n)
    return names.length?'<div><em>'+(on?'开启':'关闭')+'</em><span>'+names.join('、')+'</span></div>':''
  }).join('')+'</div>'
}
// Each section in rules.txt starts with its heading, then one paragraph per line.
function roomGuide(text){
 return text.split(/\r?\n\r?\n/).map(section=>{
  const [title,...lines]=section.split(/\r?\n/)
  return '<h4>'+safe(title)+'</h4>'+lines.map(line=>'<p>'+safe(line)+'</p>').join('')
 }).join('')
}
function roomEditor(panel){
 const r=chosenRules(draftRoom)
 const captionFor=t=>typeof t==='function'?t(r.basePoints):t
 const choice=(key,label,on,disabled=false,cls='')=>'<button type="button" class="'+cls+'" data-ui="cfg-'+key+'" aria-pressed="'+on+'"'+(disabled?' disabled':'')+'>'+label+'</button>'
 const tabs=['基本设置','杠与流局','番种加成']
 const nav=tabs.map((name,i)=>choice('page-'+i,name,i===roomTab)).join('')
 let body
 if(roomTab===0){
  body=roomOptions.map(([key,label,options])=>'<div class="optionRow" role="group" aria-label="'+label+'"><b>'+label+'</b><div>'+
   options.map(([v,t],i)=>choice(key+'-'+i,captionFor(t),r[key]===v,blockedRule(r,key))).join('')+'</div></div>').join('')
 }else{
  body=roomExtras[roomTab-1].map(([key,label,note])=>{
   const locked=blockedRule(r,key)
   return choice(key,'<span><b>'+label+'</b><small>'+(locked?'需先开启刮风下雨':captionFor(note))+'</small></span><i aria-hidden="true"></i>',r[key],locked,'flag')
  }).join('')
  if(roomTab===2)body+='<div class="fixedFans">平胡 0 番 · 碰碰胡 1 番<br>七对 2 番 · 清一色加 2 番</div>'
 }
 panel.innerHTML='<div class="menu setupBox" role="dialog" aria-modal="true" aria-label="创建好友房">'+
  '<div class="setupTop"><div><h3>创建好友房</h3><small role="status">'+roomSummary(r)+'</small></div>'+
  btn('close','取消')+btn('confirmRoom','确认建房','hot')+'</div>'+
  '<div class="setupBody"><div class="categories" role="group" aria-label="房规分类">'+nav+btn('cfg-default','恢复默认')+'</div>'+
  '<div class="options '+(roomTab?'checks':'')+'" role="group" aria-label="'+tabs[roomTab]+'">'+body+'</div></div></div>'
}
function setRoomOption(id){
 const [,key,index]=id.split('-')
 if(key==='page')roomTab=+index
 else if(key==='default'){draftRoom={...defaultRoom};roomTab=0}
 else if(!blockedRule(draftRoom,key)){
  const group=roomOptions.find(([k])=>k===key)
  if(group)draftRoom[key]=group[2][+index][0]
  else if(roomExtras.flat().some(([k])=>k===key))draftRoom[key]=!draftRoom[key]
 }
 // Restore keyboard focus after replacing the controls without outlining taps.
 const selector='[data-ui="'+id+'"]'
 const restore=$(selector)?.matches?.(':focus-visible')
 roomEditor($('#overlay'))
 if(restore)$(selector)?.focus?.({preventScroll:true})
}
