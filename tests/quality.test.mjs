import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'

const src=readFileSync(new URL('../src/gl/quality.js',import.meta.url),'utf8')
const model=opts=>vm.runInNewContext(src+'\n;({qualityGovernor,qualityLevels,initialQuality,boardPixels,qualityMode})',{
 URLSearchParams,stored:()=>opts?.stored,navigator:opts||{},location:{search:opts?.search}
})
const {qualityGovernor,qualityLevels,boardPixels}=model()

test('画质的设备提示和临时链接不会破坏偏好',()=>{
 assert.equal(model({hardwareConcurrency:2}).initialQuality(),'low')
 assert.equal(model({deviceMemory:2,maxTouchPoints:5}).initialQuality(),'low')
 assert.equal(model({maxTouchPoints:5}).initialQuality(),'balanced')
 assert.equal(model().initialQuality(),'high')
 assert.equal(model({stored:'typo',search:'?quality=constructor'}).qualityMode,'auto')
 assert.equal(model({stored:'high',search:'?quality=bad'}).qualityMode,'high')
 assert.equal(model({stored:'high',search:'?quality=balanced'}).qualityMode,'balanced')
})

test('画质自动调整有迟滞，孤立卡顿与长时间后台不会降档',()=>{
 const a=qualityGovernor('auto','high')
 for(let i=0;i<60;i++)a.observe(i%10===0?100:i%4===0?4000:16)
 assert(!a.settle())
 for(let i=0;i<8;i++)a.observe(50)
 assert.equal(a.level,'high')
 assert(a.settle())
 assert.equal(a.level,'balanced')
 for(let i=0;i<12;i++)a.observe(44)
 assert(!a.settle())
 for(let i=0;i<190;i++)a.observe(16)
 assert(a.settle())
 assert.equal(a.level,'high')
 for(let i=0;i<500;i++)a.observe(12)
 assert(!a.settle())
 const b=qualityGovernor('auto','low')
 for(let i=0;i<100;i++)b.observe(72)
 assert(!b.settle())
})

test('手选档位固定，各种屏幕在硬件和像素预算之内',()=>{
 for(const [tier,budget] of Object.entries(qualityLevels)){
  const a=qualityGovernor(tier,'balanced')
  for(let i=0;i<300;i++){a.observe(75);assert(!a.settle())}
  assert.equal(a.level,tier)
  for(const [w,h,d] of [[852,393,3],[1180,820,2],[3440,1440,1],[10000,300,4],[0,0,2]]){
   const [x,y]=boardPixels(w,h,d,budget,2048)
   assert(x>0&&y>0&&Math.max(x,y)<=2048)
   assert(x*y<=budget.pixels+x+y)
   if(w&&h)assert(Math.abs(x/w-y/h)<=1/w+1/h)
  }
 }
})
