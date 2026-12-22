// Budgets apply to the whole board. Text, hit areas and seat badges are DOM
// elements at native resolution, independent of the drawing buffer.
const qualityLevels={
 low:      {name:'流畅',dpr:1.12,pixels:900000,shadow:640,steps:2,filter:1},
 balanced: {name:'均衡',dpr:1.65,pixels:1550000,shadow:896,steps:3,filter:2},
 high:     {name:'高清',dpr:2.25,pixels:2420000,shadow:1536,steps:4,filter:4},
 ultra:    {name:'极致',dpr:3,pixels:4200000,shadow:2048,steps:6,filter:8}
}
const qualityOrder=Object.keys(qualityLevels)
const qualityNames={auto:'自动',...Object.fromEntries(qualityOrder.map(k=>[k,qualityLevels[k].name]))}
const qualityQuery=typeof URLSearchParams!=='undefined'?new URLSearchParams(globalThis.location?.search).get('quality'):null
let qualityMode=[qualityQuery,stored('zhuli-quality')].find(k=>Object.hasOwn(qualityNames,k))||'auto'

function initialQuality(){
 const nav=globalThis.navigator||{}
 const small=globalThis.matchMedia?.('(pointer:coarse)')?.matches||nav.maxTouchPoints>0
 if(nav.deviceMemory<=2||nav.hardwareConcurrency<=2)return 'low'
 return small||nav.deviceMemory<=4||nav.hardwareConcurrency<=4?'balanced':'high'
}
function boardPixels(width,height,dpr,budget,limit){
 const scale=Math.min(dpr||1,budget.dpr,Math.sqrt(budget.pixels/Math.max(1,width*height)),
  limit/Math.max(1,width,height))
 return [Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(height*scale))]
}
// Only observe animation frames. A missed frame after an idle wait, a resize or
// a backgrounded page must never lower quality. Apply changes between gestures.
function qualityGovernor(mode,base){
 const ceiling=qualityOrder.indexOf(base)
 let index=mode==='auto'?ceiling:qualityOrder.indexOf(mode)
 let recent=[],fast=0,pending=0,cooldown=0
 function observe(delta){
  if(mode!=='auto'||delta<2||delta>240||pending)return
  if(cooldown>0){cooldown--;return}
  recent.push(delta>32?1:0)
  if(recent.length>8)recent.shift()
  if(index>0&&recent.length===8&&recent.reduce((a,b)=>a+b,0)>=5)pending=-1
  fast=delta<=20?fast+1:delta>32?0:Math.max(0,fast-4)
  if(index<ceiling&&fast>=150)pending=1
 }
 function settle(){
  if(!pending)return false
  index+=pending
  cooldown=pending<0?24:60
  pending=fast=0
  recent=[]
  return true
 }
 return {observe,settle,get level(){return qualityOrder[index]}}
}
function qualityLabel(){
 const effective=table3D?.quality()
 return qualityMode==='auto'&&effective?'自动 · '+qualityNames[effective]:qualityNames[qualityMode]
}
function qualityPanel(){
 const options=Object.entries(qualityNames).map(([id,name])=>
  '<button type="button" data-ui="quality-'+id+'" aria-pressed="'+(qualityMode===id)+'">'+name+'</button>').join('')
 const hint={
  auto:'根据设备和动画流畅度调整，静止时停止绘制。',
  low:'减少阴影采样与牌体面数，适合长时间对局。',
  balanced:'保留绒面、树脂高光和实时投影，兼顾功耗。',
  high:'提高牌面分辨率与软阴影精度。',
  ultra:'精细倒角与多点柔影，适合高性能设备。'
 }[qualityMode]
 const level=table3D?.quality()
 const grid=level?qualityLevels[level]:null
 return '<div class="qualityPicks" role="group" aria-label="选择画质">'+options+'</div>'+
  '<div class="qualityDetail"><b>'+qualityLabel()+'</b><span>'+hint+'</span></div>'+
  '<small class="qualityNote">'+(grid?'阴影贴图 '+grid.shadow+' px　·　':'')+'仅本机生效，可随时切回普通桌</small>'
}
function chooseQuality(mode){
 if(!Object.hasOwn(qualityNames,mode))return
 qualityMode=mode
 persist('zhuli-quality',mode)
 // Explicit links preview a preset. A manual choice takes priority on reload.
 if(globalThis.location?.protocol!=='file:'&&qualityQuery!=null){
  const url=new URL(location.href)
  url.searchParams.delete('quality')
  history.replaceState(history.state,'',url)
 }
 table3D?.setQuality(mode)
 pop('quality',true)
}
