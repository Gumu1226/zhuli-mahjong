import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'

const src=readFileSync(new URL('../src/gl/lantern.js',import.meta.url),'utf8')
const lanternGeometry=vm.runInNewContext(src+'\nlanternGeometry',{Float32Array,Uint16Array})
const points=mesh=>Array.from({length:mesh.vertices.length/6},(_,i)=>mesh.vertices.subarray(i*6,i*6+6))
const radius=([x,y])=>Math.hypot(x,y)
const near=(a,b)=>Math.abs(a-b)<1e-6

for(const coarse of [false,true]){
 const label=coarse?'简化':'精细'
 const parts=lanternGeometry(coarse)
 test(label+'宫灯按材质合批，顶盖、提环和灯身封闭且绕序一致',()=>{
  assert.deepEqual(Array.from(parts,p=>p.material),[15,16,17,18])
  const edges=new Map()
  let total=0
  for(const {mesh} of parts){
   const {vertices,indices}=mesh
   assert(vertices instanceof Float32Array&&indices instanceof Uint16Array)
   assert(vertices.every(Number.isFinite)&&vertices.length%6===0)
   assert(indices.length>0&&indices.length%3===0)
   total+=indices.length/3
   const rows=points(mesh),keys=rows.map(p=>p.subarray(0,3).join(','))
   assert(indices.every(i=>i<rows.length))
   for(const p of rows)assert(near(Math.hypot(...p.subarray(3)),1))
   for(let i=0;i<indices.length;i+=3){
    const a=rows[indices[i]],b=rows[indices[i+1]],c=rows[indices[i+2]]
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
    const u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2]
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
    const area=Math.hypot(nx,ny,nz)
    assert(area>1e-8)
    for(const p of [a,b,c])assert(nx*p[3]+ny*p[4]+nz*p[5]>.5*area)
    for(let j=0;j<3;j++){
     const from=keys[indices[i+j]],to=keys[indices[i+(j+1)%3]]
     const edge=from+'|'+to
     assert(!edges.has(edge))
     edges.set(edge,to+'|'+from)
    }
   }
  }
  for(const reverse of edges.values())assert(edges.has(reverse))
  assert(total<(coarse?3200:8000))
 })

 test(label+'宫灯底座落桌，八瓣绸面、透光顶盖及提环与摆放范围匹配',()=>{
  const [silk,brass,wood,grille]=parts.map(p=>points(p.mesh))
  const all=[...silk,...brass,...wood,...grille]
  assert(near(Math.max(...all.map(radius)),1))
  assert.equal(Math.min(...all.map(p=>p[2])),0)
  const top=Math.max(...all.map(p=>p[2]))
  assert(top>1.9&&top<=2.35)
  assert(wood.some(p=>p[2]===0&&radius(p)>.5))
  assert(silk.filter(p=>near(radius(p),1)).length===8)
  assert(silk.filter(p=>near(p[2],.983)&&near(radius(p),.944)).length===8)
  assert(grille.every(p=>p[2]>1.8&&p[5]>0))
  assert(brass.some(p=>p[2]===top))
  for(const side of [-1,1])assert(brass.some(p=>p[2]>2&&side*p[0]>.25))
 })
}
