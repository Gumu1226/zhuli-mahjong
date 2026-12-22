function portraits(g){
 return '<div class="boardFaces">'+range(4,i=>{
  const d=(i-g.me+4)%4,p=g.players[i]
  const turn=i===g.turn&&['play','ask'].includes(g.phase)
  const status=!p.online&&!p.trust?' offline':p.won?' settled':turn?' lit':p.locked||g.phase==='choose'&&p.chosen?' confirmed':''
  const care=p.trust&&!p.won&&p.missing!=null?'<b class="careMark">托管</b>':''
  return portrait(p.avatar??i,'at'+d+(i===(g.dealer??0)?' banker':'')+status,care)
 })+'<button class="selfEdit at0" data-ui="profile" aria-label="我的资料"></button></div>'
}

let picks=[]
const sameSuit=(hand,i,j)=>suit(hand[i])===suit(hand[j])
const swapKey=indices=>'换'+[...indices].sort((a,b)=>a-b).join(',')
const groupSize=(hand,i)=>hand.filter((_,j)=>sameSuit(hand,i,j)).length
function selectable(g,i){
 return !g.offer?.length && (picks.includes(i) || (picks.length<3 &&
  (!picks.length||sameSuit(g.hand,i,picks[0]))&&groupSize(g.hand,i)>=3))
}
function selectOffer(i){
 const g=state
 if(g.offer?.length)return
 if(picks.includes(i))picks=picks.filter(k=>k!==i)
 else if(selectable(g,i))picks.push(i)
 else return toast(picks.length===3?'已选满，点已选牌即可取消':groupSize(g.hand,i)<3?'这门不足三张':'请选择同一花色')
 render()
}
function swapBoard(g){
 const locked=g.offer?.length, waiting=g.phase==='swap'
 const taken=waiting?picks.map(k=>g.hand[k]):g.hand.slice(-3)
 const ready=g.players.filter(q=>q.locked).length
 const target=['','下家','对家','上家'][g.direction]
 const from=['','上家','对家','下家'][g.direction]
 const managed=g.players[g.me]?.trust
 const rolled=!waiting&&g.dice
 const rolling=waiting&&ready===4&&!g.review
 const head=rolling?'庄家摇骰':waiting?'换三张':'选定缺门'
 let desc
 if(waiting){
  if(g.review)desc='本局换出的三张牌'
  else if(managed&&!locked)desc='托管中 · 正在选牌'
  else if(rolling)desc=g.actions.includes('摇骰子')?'您坐庄 · 请摇骰子':'四家已选 · 等待庄家'
  else desc=locked?'已确认 '+ready+'/4 · 等待其他人':'选择同花色的三张牌　'+picks.length+'/3'
 }else if(rolled)desc='金边来自'+from+' · '+(g.review?'换入三张':g.actions.length?'请选择缺门':managed&&!g.players[g.me].chosen?'正在定缺':'已定缺')
 else desc=g.actions.length||g.review?'换给'+target+' · 金边来自'+from:'已定缺 · 等待其他玩家'
 const {span,mid}=arena(),c=tint()
 const low=span<333,scale=low?Math.min(1,(span-2)/155):Math.min(1.23,(span-25)/335)
 const cx=low&&!waiting?Math.min(800,857-padR):800
 const slots=range(3,j=>group('translate('+((j-1)*106)+' 0)',
  rect(-47,-62,94,124,11,'#061019','fill-opacity=".47" '+edge(c.trim+'88',2))+
  (taken[j]==null?path('M-13 0H13M0 -13V13','none',edge(c.light+'99',3)):faceAt(taken[j],0,0,88,117))))
 const words=group('translate('+(low?-163:0)+' 0)',(rolled?diceResult(g.dice,target,low,c):txt(0,low?-3:-96,head,low?38:51,c.trim,serif,800))+
  txt(0,low?39:126,desc,low?23:28,'#fff9e9','sans-serif',500))
 const visuals=group(low?'translate(159 0) scale(.84)':'translate(0 3)',slots)
 return group('translate('+cx+' '+mid+') scale('+scale+')',
  words+visuals,'class="swapTray"')
}
