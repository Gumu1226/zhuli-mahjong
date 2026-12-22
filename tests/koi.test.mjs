import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const src=readFileSync(new URL('../src/gl/koi.js',import.meta.url),'utf8')
const koiGeometry=vm.runInNewContext(src+'\nkoiGeometry',{Float32Array,Uint16Array})
const points=({mesh:{vertices}})=>Array.from({length:vertices.length/6},
 (_,i)=>vertices.subarray(i*6,i*6+6))

for(const coarse of [false,true]){
 const label=coarse?'简化':'精细'
 const parts=koiGeometry(coarse)
 test(label+'锦鲤分材质合批，面绕序与法向一致且符合三角面预算',()=>{
  assert.deepEqual(Array.from(parts,p=>p.material),[9,10,11,12,13,14])
  let triangles=0
  for(const part of parts){
   const {vertices,indices}=part.mesh
   assert(vertices instanceof Float32Array&&indices instanceof Uint16Array)
   assert(vertices.length%6===0&&vertices.every(Number.isFinite))
   assert(indices.length>0&&indices.length%3===0)
   triangles+=indices.length/3
   const rows=points(part)
   assert(indices.every(i=>i<rows.length))
   assert.equal(new Set(indices).size,rows.length)
   for(const p of rows)assert(Math.abs(Math.hypot(...p.subarray(3))-1)<1e-6)
   for(let i=0;i<indices.length;i+=3){
    const a=rows[indices[i]],b=rows[indices[i+1]],c=rows[indices[i+2]]
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
    const u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2]
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
    const area2=Math.hypot(nx,ny,nz)
    assert(area2>1e-8)
    for(const p of [a,b,c])assert(nx*p[3]+ny*p[4]+nz*p[5]>.5*area2)
    // The membrane is one-sided. It must face the overhead camera.
    if(part.material===10||part.material===11)assert(nz>0)
   }
  }
  assert(triangles<(coarse?2600:7000))
 })

 test(label+'锦鲤躯干首尾闭合且法向朝外',()=>{
  const rows=points(parts[0]),{indices}=parts[0].mesh
  const links=rows.map(()=>new Set())
  for(let i=0;i<indices.length;i++){
   const a=indices[i],b=indices[i%3===2?i-2:i+1]
   assert(!links[a].has(b))
   links[a].add(b)
  }
  // Follow the body from the tail joint. A separate strip on the lip
  // shares this material but meets the rest of the mouth in another batch.
  const body=new Set([rows.findIndex(([x])=>x>.5)])
  for(const a of body)for(const b of links[a]){
   assert(links[b].has(a))
   body.add(b)
  }
  let volume6=0
  for(let i=0;i<indices.length;i+=3){
   if(!body.has(indices[i]))continue
   const [a,b,c]=rows[indices[i]],[x,y,z]=rows[indices[i+1]],[u,v,w]=rows[indices[i+2]]
   volume6+=a*(y*w-z*v)+b*(z*u-x*w)+c*(x*v-y*u)
  }
  assert(volume6>0)
 })

 test(label+'锦鲤首尾长度、曲背、双眼与叉尾在两个精度下保持一致',()=>{
  const all=parts.flatMap(points)
  const xs=all.map(p=>p[0])
  assert(Math.abs(Math.min(...xs)+1)<.01&&Math.abs(Math.max(...xs)-1)<.01)
  assert(all.every(([,y,z])=>Math.abs(y)<=.62&&z>=0&&z<=.45))
  const [body,web,rays,,,eyes]=parts.map(points)
  assert(body.some(([x,y,z])=>x<-.94&&y<-.08&&z>.16))
  assert(body.some(([x,y,z])=>x<-.23&&y>.12&&z>.36))
  assert(body.some(([x,y,z])=>x>.4&&y<-.115&&z>.18))
  assert(eyes.every(([x,,z])=>x<-.73&&z>.24))
  assert(eyes.some(([,y])=>y<-.14)&&eyes.some(([,y])=>y>.03))
  const fins=web.concat(rays)
  assert(fins.some(([x,y])=>x<-.27&&y>.42))
  assert(fins.some(([x,y])=>x<-.27&&y<-.15))
  assert(fins.some(([x,y])=>x>.94&&y<-.24))
  assert(fins.some(([x,y])=>x>.74&&y>.18))
  assert(!fins.some(([x,y])=>x>.75&&Math.abs(y+.08)<.04))
 })
}
