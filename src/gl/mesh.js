// BEGIN WEBGL TABLE
function glTileMesh(w=1,h=1.30,d=.70,corner=.132,bevel=.068,steps=5) {
 if (![w,h,d,corner,bevel,steps].every(Number.isFinite) || Math.min(w,h,d)<=0)
  throw new RangeError('Invalid solid dimensions')
 // 8*(steps+1)^2 perimeter vertices plus two cap centers must fit Uint16.
 const n=Math.max(1,Math.min(89,Math.round(steps)))
 const r=Math.max(0,Math.min(corner,w/2,h/2))
 const b=Math.max(0,Math.min(bevel,r,d/2))
 const x=w/2-r, y=h/2-r, z=d/2-b
 const vertices=[], indices=[], outline=[]
 function point(px,py,pz,nx,ny,nz) {
  vertices.push(px,py,pz,nx,ny,nz)
  return vertices.length/6-1
 }
 // Counterclockwise in XY. Exact axis tangents keep straight runs flat.
 const arc=Array.from({length:n+1},(_,i)=>i===n ? [0,1] :
  [Math.cos(i*Math.PI/(2*n)),Math.sin(i*Math.PI/(2*n))])
 for (const [cx,cy,ux,uy] of [[x,y,1,0],[-x,y,0,1],[-x,-y,-1,0],[x,-y,0,-1]]) {
  for (const [c,s] of arc) {
   if (!r && c && s) continue
   outline.push([cx,cy,ux*c-uy*s,uy*c+ux*s])
  }
 }
 // Sweep a quarter circle around each rim. Its radial direction follows
 // the side normal, so both the straight and curved sections meet smoothly.
 function ring(sign,[c,s]) {
  const radius=r-b+b*c, height=sign*(z+b*s)
  const shared=new Map()
  return outline.map(([cx,cy,u,v])=>{
   const px=Math.fround(cx+radius*u), py=Math.fround(cy+radius*v)
   // Weld collapsed corner arcs and coincident endpoints of capsule shapes.
   if (!r && c) return point(px,py,height,u,v,0)
   const key=px+','+py
   if (!shared.has(key)) shared.set(key,point(px,py,height,c*u,c*v,sign*s))
   return shared.get(key)
  })
 }
 function bridge(lo,hi) {
  for (let i=0;i<lo.length;i++) {
   if (!r && i%2===0) continue
   const j=(i+1)%lo.length
   if (lo[i]!==lo[j]) indices.push(lo[i],lo[j],hi[j])
   if (hi[i]!==hi[j]) indices.push(lo[i],hi[j],hi[i])
  }
 }
 const bottom=ring(-1,arc[0]), top=z ? ring(1,arc[0]) : bottom
 if (z) bridge(bottom,top)
 for (const sign of [-1,1]) {
  let rim=sign===1 ? top : bottom
  if (b) {
   for (let k=1;k<=n;k++) {
    const next=ring(sign,arc[k])
    if (sign===1) bridge(rim,next)
    else bridge(next,rim)
    rim=next
   }
  } else rim=ring(sign,arc[n]) // Separate normals on an unbeveled edge.
  if (b===w/2 || b===h/2) continue
  const center=point(0,0,sign*d/2,0,0,sign)
  for (let i=0;i<rim.length;i++) {
   const a=rim[i], t=rim[(i+1)%rim.length]
   if (a!==t) indices.push(center,sign===1 ? a : t,sign===1 ? t : a)
  }
 }
 return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)}
}
