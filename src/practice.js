const demo=true
function applyProfile(g,p,name,avatar){
 const old=p.name
 if(old!==name){
  for(const q of g.players)if(q.won?.startsWith(old+'点炮 · '))q.won=name+q.won.slice(old.length)
  g.log=g.log.map(line=>{
   if(line.startsWith('换三张 · '))return line
   const event=line.startsWith(old+' ')?name+line.slice(old.length):line
   return event.replace(' 胡了 · '+old+'点炮 · ',' 胡了 · '+name+'点炮 · ')
  })
 }
 p.name=name;p.avatar=avatar
}
let scenario='home',timer
const milestones=['准备','换牌','定缺','出牌','胡牌','观战','结算']
const visited=new Set()
let sampleSize=null
function measureDemo(){
 const box=$('.floor')?.getBoundingClientRect?.()
 if(!box||!box.width)return
 const keys=[...root.querySelectorAll('.handKey')].map(k=>k.getBoundingClientRect()).sort((a,b)=>a.left-b.left)
 if(!keys.length)return
 const buttons=[...root.querySelectorAll('.controls button,.move button,.tips,.handKey')].map(b=>b.getBoundingClientRect())
 const inside=buttons.every(k=>k.left>=box.left-1&&k.right<=box.right+1&&k.bottom<=box.bottom+1&&k.top>=box.top-1)
 const separate=keys.every((k,i)=>!i||k.left>=keys[i-1].right-.3)
 const unobstructed=!document.elementFromPoint||keys.every(k=>document.elementFromPoint(k.left+k.width/2,k.top+k.height/2)?.classList?.contains('handKey'))
 const w=Math.round(Math.min(...keys.map(k=>k.width))),h=Math.round(Math.min(...keys.map(k=>k.height)))
 sampleSize={w,h,inside,separate,unobstructed,table:Math.round(box.width)}
}
function deviceView(){
 const rect=$('.floor')?.getBoundingClientRect?.()
 const w=Math.round(rect?.width||0),h=Math.round(rect?.height||0)
 const m=sampleSize&&Math.abs(sampleSize.table-w)<2?sampleSize:null
 const size=m?m.w+' × '+m.h+' px':'请先入座发牌'
 const hit=m?m.inside&&m.separate&&m.unobstructed?'最近一次检查正常':'请检查手牌或按钮遮挡':'等待牌桌显示'
 const path=milestones.map(t=>'<span class="'+(visited.has(t)?'done':'')+'">'+(visited.has(t)?'✓ ':'○ ')+t+'</span>').join('')
 return '<div class="read">'+line('横屏牌桌',w+' × '+h+' px')+line('单张点按区域',size)+line('按钮边界和手牌中心',hit)+'<div class="trail">'+path+'</div><small>仅在本机记录本次演示。点「等人」重新开始，切换示例不会自动补齐步骤。</small></div>'
}

const modes={home:'大厅',wait:'等人',swap:'换三张',choose:'定缺',play:'出牌',ask:'碰胡',kong:'杠牌',watch:'观战',end:'结算'}
function sampleBar(key){
 scenario=key
 if(['home','wait','end'].includes(key))$('.scenes').hidden=false
 $('.scenes').innerHTML=Object.entries(modes).map(([k,v])=>btn(k,v,k===scenario?'hot':'')).join('')+btn('tiles','看牌面')+btn('theme','换桌')+btn('device','实测')
}
function grant(i,from,self,score){
 const g=state,p=g.players[i]
 const amount=score.points+Number(self)
 const payers=self?g.players.map((q,j)=>j!==i&&!q.won?j:-1).filter(j=>j>=0):[from]
 for(const j of payers){g.players[j].points-=amount;p.points+=amount}
 p.winTile=self?(i===0?g.hand.at(-1):[0,10,3,22][i]):g.last.t
 p.won=(self?'自摸':g.players[from].name+'点炮')+' · '+score.name+' +'+(amount*payers.length)
 g.ledger.push({kind:'胡牌',winner:i,payers,self,name:score.name,base:score.points,amount,fan:score.fan??0,paidFan:score.paidFan??0})
 g.log.push(p.name+' 胡了 · '+p.won)
}
function nextDemo(g,from){
 if(g.players.filter(p=>p.won).length>=3||!g.left){
  g.nextDealer=g.players.filter(q=>q.won).length<3?g.dealer:g.ledger.find(r=>r.kind==='胡牌').winner
  g.phase='end';g.actions=[];sampleBar('end');return
 }
 let i=from
 do{i=(i+1)%4}while(g.players[i].won)
 g.phase='play';g.turn=i;g.left--;g.afterPung=false;g.players[i].n++
 if(i===0){
  g.hand.push(16);demoActions()
  sampleBar('play')
 }else{
  g.actions=[];sampleBar('watch')
 }
}
function stepDemo(){
 const g=state
 if(!g||g.phase!=='play'||g.turn===0||g.actions.length)return
 clearTimeout(timer)
 const i=g.turn
 if(g.players[0].won)visited.add('观战')
 grant(i,null,true,{name:'平胡',points:1});nextDemo(g,i)
 if(g.phase==='end')visited.add('结算')
 render()
}
function demoDice(g,dice){
 g.dice=dice
 g.direction=diceDirection(dice)
 g.log.push('换三张 · 换给'+['','下家','对家','上家'][g.direction]+' · 骰子 '+dice.join(' + ')+' = '+(dice[0]+dice[1]))
}
function change(mode,round=1,dealer=0){
 if(mode==='step')return stepDemo()
 if(mode==='wait'){visited.clear();sampleSize=null}
 if(mode==='vote')return change('swap',state.round+1,state.nextDealer??0)
 if(!Object.hasOwn(modes,mode))return
 table3D?.reset()
 lastView=null;clearTimeout(fxTimeout);$('.fx').textContent=''
 clearTimeout(timer);bookOrigin='';pop('')
 picks=[];selected=undefined;$('.toast').textContent=''
 sampleBar(mode)
 if(mode==='home'){state=null;lobby();return}
 const mine=profileName(),names=[mine,...['小满','阿川','青禾'].map(n=>n===mine?n+'乙':n)]
 const g=state={round,dealer,ledger:[],players:names.map((name,i)=>({name,avatar:i===0?(savedAvatar??0):i,online:true,points:0,n:i===dealer?14:13,river:[[26,23,22,21,25,18,19],[9,14,17,11,12,9,15],[4,6,1,8,0,12,5],[20,22,23,26,18,19,25]][i],missing:[2,1,0,2][i],meld:[]})),phase:'play',last:{i:3,t:25},me:0,turn:dealer,code:'63859217',left:27,hand:[0,1,2,4,4,5,6,7,9,10,11,13,13,16],actions:[],log:[names[3]+' 打出 8条']}
 const p=g.players[0],clean=g.hand.slice(0,13)
 demoActions()
 if(mode==='wait'||mode==='swap'||mode==='choose'){
  g.phase=mode;g.left=55;g.last=null;g.log=[]
  g.players.forEach((q,i)=>{q.river=[];q.missing=null;q.ready=mode!=='wait'||i!==0;q.chosen=mode==='choose'&&i!==0})
 }
 if(mode==='wait'){g.hand=[];g.actions=['准备'];g.players.forEach(q=>q.n=0)}
 if(mode==='swap'){
  g.hand=[0,1,2,4,4,9,10,11,13,13,16,18,19,21];g.offer=[];g.actions=[]
  if(dealer!==0)g.hand.shift()
  g.players.forEach((q,i)=>q.locked=i!==0)
 }
 if(mode==='choose'){
  g.hand=[0,1,2,4,4,9,10,11,13,13,16,5,6,7]
  demoDice(g,[2,4]);g.actions=['缺0','缺1','缺2']
 }
 if(mode==='ask'||mode==='kong'){
  g.phase='ask';g.turn=1;g.left=26;g.hand=mode==='ask'?clean:[0,1,2,4,4,5,6,7,9,10,13,13,13]
  p.n=13;g.last={i:1,t:13};g.players[1].river.push(13);g.log.push(names[1]+' 打出 5筒')
  g.actions=mode==='ask'?['胡','碰','过']:['杠','碰','过']
 }
 if(mode==='watch'||mode==='end'){
  g.hand=clean;g.actions=[];p.n=13
  g.players[1].river.push(4);g.last={i:1,t:4}
  g.log.push(names[1]+' 打出 5万')
  grant(0,1,false,{name:'平胡',points:1});nextDemo(g,1)
  if(mode==='end'){
   grant(2,null,true,{name:'平胡',points:1});nextDemo(g,2)
   grant(3,null,true,{name:'平胡',points:1});nextDemo(g,3)
  }
 }
 render()
}
function demoActions(){
 const g=state,p=g.players[0]
 const bad=g.hand.filter(t=>suit(t)===p.missing)
 g.actions=(bad.length?bad:g.hand).map(t=>'打'+t)
 if(!g.afterPung&&score({...p,hand:g.hand}))g.actions.unshift('自摸')
}
function send(a){
 if(state?.solo)return advanceTraining(a)
 const g=state,p=g.players[0]
 if(a==='准备'){visited.add('准备');return change('swap')}
 if(g.phase==='swap'){
  if(!g.offer.length){
   if(picks.length!==3||a!==swapKey(picks))return
   g.offer=picks.slice();p.locked=true
   g.actions=g.dealer===0?['摇骰子']:[]
   render()
   if(g.dealer!==0)timer=setTimeout(()=>{if(g===state)send('摇骰子')},660)
   return
  }
  if(a!=='摇骰子')return
  demoDice(g,[1+Math.floor(Math.random()*6),1+Math.floor(Math.random()*6)])
  g.hand=g.hand.filter((_,i)=>!g.offer.includes(i)).concat([5,6,7])
  delete g.offer
  g.players.forEach((q,i)=>{delete q.locked;q.chosen=i!==0})
  g.phase='choose';g.actions=['缺0','缺1','缺2']
  visited.add('换牌');sampleBar('choose');render()
  return
 }
 if(!g.actions.includes(a))return
 if(a.startsWith('缺')){
  visited.add('定缺');p.missing=+a[1];g.players.slice(1).forEach((q,i)=>q.missing=[1,0,2][i])
  delete g.dice;delete g.direction;g.phase='play';g.turn=g.dealer
  if(!g.turn)demoActions()
  else g.actions=[]
  sampleBar('play')
 }else if(a.startsWith('打')){
  const t=+a.slice(1)
  if(g.hand[selected]!==t)return
  g.afterKong=false;visited.add('出牌');p.river.push(t);g.hand.splice(selected,1);p.n--;g.last={i:0,t};g.turn=1;g.actions=[];g.afterPung=false
  g.log.push(p.name+' 打出 '+label(t));g.pendingDemo=true
  timer=setTimeout(()=>{
   if(g!==state)return
   delete g.pendingDemo
   const options=waits(g),pick=Array.from({length:27},(_,k)=>k).find(k=>options.some(s=>s.startsWith(label(k))))
   if(pick!=null&&g.left>0){
    g.last={i:1,t:pick};g.players[1].river.push(pick);g.phase='ask';g.left--
    g.actions=['胡',...(count(g.hand,pick)>=2&&g.left>0?['碰']:[]),'过']
    g.log.push(g.players[1].name+' 打出 '+label(pick));sampleBar('ask')
   }else nextDemo(g,0)
   render()
  },1050)
 }else if(a==='碰'||a==='杠'){
  const t=g.last.t;take(g.hand,t,a==='碰'?2:3);p.meld.push({kind:a,t})
  g.players[g.turn].river.pop();g.last=null;g.turn=0;g.phase='play';g.afterPung=a==='碰'
  if(a==='杠'){
   g.afterKong=true;g.hand.push(11);g.left--
   g.players[1].points-=2;p.points+=2
   g.ledger.push({kind:'直杠',winner:0,payers:[1],amount:2})
  }
  p.n=g.hand.length;demoActions();g.log.push(p.name+' '+a+label(t));sampleBar('play')
 }else if(a==='过')nextDemo(g,g.turn)
 else if(a==='胡'||a==='自摸'){
  const self=a==='自摸',s=score({...p,hand:g.hand},self?undefined:g.last.t,defaultRoom,{self,kong:g.afterKong,last:!g.left})
  if(!s)return toast('当前不能胡')
  visited.add('胡牌');grant(0,g.turn,self,s);nextDemo(g,g.turn);if(g.phase==='end')visited.add('结算')
  toast(p.won+'　进入观战')
 }
 selected=undefined;render()
}
root.insertAdjacentHTML('beforeend','<div class="scenes" aria-label="演示场景"></div>')
loadLook()
// Links open an isolated example. They never join a real room or change a
// previously saved table unless the player explicitly taps a table style.
const preview=globalThis.location?.search&&typeof URLSearchParams!=='undefined'?new URLSearchParams(location.search):null
const start=preview?.get('scene')
const boardView=Object.hasOwn(modes,start)?start:'home'
if(preview?.has('table'))setLook(preview.get('table'),false)
if(!['home','wait','end'].includes(boardView))$('.scenes').hidden=true
change(boardView)
watchTable()
resumeTraining()
