import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'

const source=file=>readFileSync(new URL('../src/'+file+'.js',import.meta.url),'utf8')
const context=vm.createContext({Float32Array,Uint16Array})
const {palsGeometry,coastGeometry,place,nightAtmosphere}=vm.runInContext([
 'const use3D=true',source('table/material').split('// BEGIN TILE MATERIALS')[0],
 source('table/layout'),source('gl/gpu'),source('gl/scene'),source('gl/night'),source('gl/keepsakes'),
 `function place(theme,width,height,left=0,right=0){
   skin=theme;globalThis.innerWidth=width;tableH=height;padL=left;padR=right
   return {scene:stillLife(),lower:seatY(3)-sideRadius(),rack:arena().rackX,glDistance,glSin,glCos}
  }
  ;({palsGeometry,coastGeometry,place,nightAtmosphere})`
].join('\n'),context)

for(const [kind,make,ids] of [['pals',palsGeometry,[19,20,21]],['coast',coastGeometry,[22,23,24]]]){
 for(const coarse of [true,false])test(kind+(coarse?' 简化':' 精细')+'桌饰闭合，法向与绕序一致，按材质合批',()=>{
  const parts=make(coarse)
  assert.deepEqual(Array.from(parts,p=>p.material),ids)
  let triangles=0,base=Infinity
  for(const {mesh:{vertices,indices}} of parts){
   assert(vertices instanceof Float32Array&&indices instanceof Uint16Array)
   assert(vertices.every(Number.isFinite)&&vertices.length%6===0)
   assert(indices.length>0&&indices.length%3===0)
   triangles+=indices.length/3
   const edges=new Set()
   const points=Array.from({length:vertices.length/6},(_,i)=>vertices.subarray(6*i,6*i+6))
   for(const p of points){
    assert(Math.abs(Math.hypot(...p.subarray(3))-1)<1e-6)
    base=Math.min(base,p[2])
   }
   for(let i=0;i<indices.length;i+=3){
    const [a,b,c]=Array.from(indices.subarray(i,i+3),index=>points[index])
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
    const u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2]
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
    for(const p of [a,b,c])assert(nx*p[3]+ny*p[4]+nz*p[5]>1e-8)
    for(let j=0;j<3;j++){
     const edge=indices[i+j]*65536+indices[i+(j+1)%3]
     assert(!edges.has(edge))
     edges.add(edge)
    }
   }
   for(const edge of edges)assert(edges.has(edge%65536*65536+Math.floor(edge/65536)))
  }
  assert.equal(base,0)
  assert(triangles<(coarse?1300:2600))
 })

 test(kind+' 仅在左侧空位摆一件静物，投影避开边框、头像和牌架',()=>{
  for(const viewport of [[640,800],[960,530],[900,610],[1180,1040,125]])
   assert.equal(place(kind,...viewport).scene,null)
  const parts=make()
  for(const [w,h,l=0,r=0] of [[852,738],[1024,680],[1180,1112],[1366,900,93],[1680,980,0,115]]){
   const {scene,lower,rack,glDistance:D,glSin:S,glCos:C}=place(kind,w,h,l,r)
   assert.equal(scene.kind,kind)
   assert.equal(scene.gifts.length,1)
   const {wx,wy,radius,rz}=scene.gifts[0],c=Math.cos(rz),s=Math.sin(rz)
   for(const {mesh:{vertices:p}} of parts)for(let i=0;i<p.length;i+=6){
    const x=wx+radius*(c*p[i]-s*p[i+1]),y=wy+radius*(s*p[i]+c*p[i+1]),z=.5+radius*p[i+2]
    const k=D/(D-C*y-S*z),sx=800+x*k,sy=h*.5+(S*y-C*z)*k
    assert(sy>64&&sy<lower-7)
    assert(sx>Math.max(l,75-86*sy/h)&&sx<800-(800-rack+112)*k-30)
   }
   // Any attempt to create a CSS animation in this DOM-free context throws.
   nightAtmosphere({dataset:{}}).update(scene,'high')
  }
 })
}
