import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'

const src=readFileSync(new URL('../src/gl/teaware.js',import.meta.url),'utf8')
const teaGeometry=vm.runInNewContext(src+'\nteaGeometry',{Float32Array,Uint16Array})
const radius=([x,y])=>Math.hypot(x,y)
const points=mesh=>Array.from({length:mesh.vertices.length/6},(_,i)=>mesh.vertices.subarray(i*6,i*6+6))
const key=p=>p.subarray(0,3).join(',')
const near=(x,y)=>Math.abs(x-y)<1e-6

for(const coarse of [false,true]){
 const label=coarse?'简化':'精细'
 const parts=teaGeometry(coarse)
 test(label+'茶具按材质合批，三角面有面积、绕序与法向一致',()=>{
  assert.deepEqual(Array.from(parts,p=>p.material),[5,6,7,8])
  let total=0
  for(const {mesh} of parts){
   const {vertices,indices}=mesh
   assert(vertices instanceof Float32Array&&indices instanceof Uint16Array)
   assert(vertices.every(Number.isFinite)&&vertices.length%6===0)
   assert(indices.length>0&&indices.length%3===0)
   total+=indices.length/3
   const rows=points(mesh)
   assert(indices.every(i=>i<rows.length))
   for(const p of rows)assert(near(Math.hypot(...p.subarray(3)),1))
   for(let i=0;i<indices.length;i+=3){
    const a=rows[indices[i]],b=rows[indices[i+1]],c=rows[indices[i+2]]
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
    const u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2]
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
    const area2=Math.hypot(nx,ny,nz)
    assert(area2>1e-8)
    for(const p of [a,b,c])assert(nx*p[3]+ny*p[4]+nz*p[5]>.5*area2)
   }
  }
  assert(total<=(coarse?2200:6000))
 })

 test(label+'杯托和金边封闭，茶面贴合杯壁且茶叶位于水面上',()=>{
  const [china,gold,tea,leaf]=parts.map(p=>points(p.mesh))
  const clay=new Set(china.map(key)),edges=new Map()
  for(const {mesh} of parts.slice(0,2)){
   const rows=points(mesh).map(key)
   const ids=mesh.indices
   for(let i=0;i<ids.length;i++){
    const a=rows[ids[i]],b=rows[ids[i%3===2?i-2:i+1]]
    const pair=a<b?a+'|'+b:b+'|'+a
    edges.set(pair,(edges.get(pair)||0)+1)
   }
  }
  for(const count of edges.values())assert.equal(count,2)
  assert(near(Math.max(...china.map(radius)),1))
  assert(near(Math.min(...china.map(p=>p[2])),0))
  assert(gold.some(p=>p[2]>.73)&&gold.some(p=>p[2]<.21))
  assert(tea.some(p=>radius(p)===0&&near(p[2],.62)))
  assert(near(Math.max(...tea.map(radius)),.645))
  for(const p of tea)if(near(radius(p),.645))assert(clay.has(key(p)))
  assert(leaf.every(p=>radius(p)<.614&&p[2]>.62&&p[2]<.65))
 })
}
