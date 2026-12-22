let networkDelay,signalLost=false

function recordSignal(elapsed,held=0){
 const wait=Number(held)
 if(!Number.isFinite(elapsed)||elapsed<0||!Number.isFinite(wait)||wait<0||wait>elapsed+1)return
 // Server wait is rounded to milliseconds. Smooth only the remaining round trip.
 const sample=Math.max(0,elapsed-wait)
 networkDelay=networkDelay==null?sample:networkDelay+(sample-networkDelay)/4
 if(!signalLost)paintSignal()
}

function signalReading(){
 if(signalLost)return {level:'lost',value:'',detail:'正在重连'}
 if(networkDelay==null)return {level:'pending',value:'',detail:'等待同步'}
 const ms=Math.round(networkDelay),value=ms+' ms'
 const [level,label]=ms<150?['good','流畅']:ms<450?['fair','稍慢']:['slow','延迟较高']
 return {level,value,detail:label+' · '+value}
}

function signalPanel(){
 const {level,detail}=signalReading()
 return '<div class="line"><span>网络延迟</span><b class="signalRead" data-link="'+level+'">'+detail+'</b></div>'
}
function signalBadge(){
 const {level,value,detail}=signalReading()
 return '<span class="signalBadge" data-link="'+level+'" role="img" aria-label="网络延迟 '+detail+'">'+value+'</span>'
}

function paintSignal(){
 if(typeof $!=='function')return
 const {level,value,detail}=signalReading()
 const badge=$('.signalBadge'),read=$('.signalRead')
 if(badge){
  if(badge.textContent!==value)badge.textContent=value
  badge.setAttribute?.('data-link',level)
  badge.setAttribute?.('aria-label','网络延迟 '+detail)
 }
 if(read){
  if(read.textContent!==detail)read.textContent=detail
  read.setAttribute?.('data-link',level)
 }
}
function paintConnection(down){
 signalLost=down
 if(down)networkDelay=undefined
 const banner=typeof $==='function'&&$('.net')
 if(banner){
  banner.textContent=down?'网络中断 · 正在重连':''
  if(down)banner.insertAdjacentHTML?.('beforeend','<button type="button" data-ui="retry">立即重试</button>')
 }
 paintSignal()
}
