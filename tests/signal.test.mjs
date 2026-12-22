import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const src=readFileSync(new URL('../src/online/signal.js',import.meta.url),'utf8')
const signals=($)=>vm.runInNewContext(src+'\n;({recordSignal,signalPanel,signalBadge,paintConnection})',{$})

test('只按本次往返耗时减去服务器等待时间，后续样本占四分之一',()=>{
 const s=signals()
 assert.match(s.signalPanel(),/等待同步/)
 s.recordSignal(3440,'3400')
 assert.match(s.signalPanel(),/流畅 · 40 ms/)
 s.recordSignal(200)
 assert.match(s.signalPanel(),/流畅 · 80 ms/)
 assert.match(s.signalBadge(),/>80 ms<\/span>$/)
 assert.doesNotMatch(s.signalBadge(),/button|data-ui/)
})

test('忽略异常采样，允许毫秒舍入误差',()=>{
 const s=signals()
 for(const [total,held] of [[-1,0],[Infinity,0],[NaN,0],[100,-10],[5,3400],[40,'bad']]){
  s.recordSignal(total,held)
 }
 assert.match(s.signalPanel(),/等待同步/)
 s.recordSignal(3399.7,'3400')
 assert.match(s.signalPanel(),/流畅 · 0 ms/)
 s.recordSignal(80,null)
 assert.match(s.signalPanel(),/流畅 · 20 ms/)
})

test('信号图标和设置面板随同步更新，重连成功后使用新网络的时延',()=>{
 const banner={set textContent(text){this.html=text},insertAdjacentHTML(where,html){
  assert.equal(where,'beforeend')
  this.html+=html
 }}
 const node=()=>({setAttribute(k,v){this[k]=v}})
 const badge=node(),read=node()
 const s=signals(q=>({'.net':banner,'.signalBadge':badge,'.signalRead':read})[q])
 s.recordSignal(230)
 assert.equal(badge['data-link'],'fair')
 assert.equal(read.textContent,'稍慢 · 230 ms')
 s.recordSignal(1270)
 assert.equal(badge['data-link'],'slow')
 assert.equal(badge.textContent,'490 ms')
 assert.equal(badge['aria-label'],'网络延迟 '+read.textContent)
 s.paintConnection(true)
 assert.match(banner.html,/网络中断 · 正在重连<button [^>]*data-ui="retry"/)
 assert.equal(badge.textContent,'')
 assert.equal(read.textContent,'正在重连')
 assert.match(s.signalPanel(),/正在重连/)
 s.recordSignal(28)
 assert.equal(badge['data-link'],'lost')
 s.paintConnection(false)
 assert.equal(banner.html,'')
 assert.equal(badge['data-link'],'good')
 assert.equal(read.textContent,'流畅 · 28 ms')
})

test('仅有文本节点时断线提示也能正常显示和清除',()=>{
 const banner={}
 const s=signals(q=>q==='.net'?banner:null)
 s.paintConnection(true)
 assert.equal(banner.textContent,'网络中断 · 正在重连')
 s.paintConnection(false)
 assert.equal(banner.textContent,'')
 assert.match(s.signalPanel(),/等待同步/)
})
