// Wheel-thrown profiles in (radius, height), traversed from underside to well.
// A material on a station applies to the strip leading to the next station.
function teaGeometry(coarse=false){
 const china=5,gold=6,tea=7,leaf=8
 const parts=new Map([china,gold,tea,leaf].map(id=>[id,{vertices:[],indices:[]}]))
 const sides=coarse?32:64
 const circle=Array.from({length:sides},(_,i)=>{
  const a=2*Math.PI*i/sides
  return [Math.cos(a),Math.sin(a)]
 })
 function turn(profile){
  const path=profile.filter(p=>!coarse||!p[3])
  const edges=path.slice(1).map(([r,z],i)=>{
   const dr=r-path[i][0],dz=z-path[i][1],d=Math.hypot(dr,dz)
   return [dz/d,-dr/d]
  })
  // Bisect the unit edge normals, including across the porcelain/gold seam.
  function ring(i,vertices){
   const [r,z]=path[i],at=vertices.length/6
   if(!r){
    vertices.push(0,0,z,0,0,i?1:-1)
    return at
   }
   const [ar,az]=edges[i-1]||edges[i],[br,bz]=edges[i]||edges[i-1]
   const d=Math.hypot(ar+br,az+bz),nr=(ar+br)/d,nz=(az+bz)/d
   for(const [x,y] of circle)vertices.push(x*r,y*r,z,x*nr,y*nr,nz)
   return at
  }
  let previous,last
  for(let i=0;i<edges.length;i++){
   const material=path[i][2]??china
   const {vertices,indices}=parts.get(material)
   const a=material===previous?last:ring(i,vertices),b=ring(i+1,vertices)
   for(let j=0;j<sides;j++){
    const k=(j+1)%sides
    if(!path[i][0])indices.push(a,b+k,b+j)
    else if(!path[i+1][0])indices.push(a+j,a+k,b)
    else indices.push(a+j,a+k,b+k,a+j,b+k,b+j)
   }
   previous=material
   last=b
  }
 }

 // Recessed base, foot ring, swept saucer and rolled rim. Extra stations on
 // the finer mesh soften the silhouette without changing the contact heights.
 turn([
  [0,.029],[.358,.029],[.383,.024,china,true],[.401,0],[.448,0],
  [.464,.023],[.665,.055],[.828,.096,china,true],[.963,.148],
  [.993,.169,china,true],[1,.19],[.991,.204,gold],[.968,.205],
  [.92,.178,china,true],[.82,.14],[.656,.101],[.478,.079],[.36,.076],[0,.076]
 ])
 turn([
  [0,.1],[.211,.1],[.224,.076],[.284,.076],[.296,.092,china,true],
  [.298,.13],[.322,.149,china,true],[.43,.193],[.504,.248,china,true],
  [.566,.314],[.618,.4,china,true],[.658,.492],[.69,.638],[.709,.696,china,true],
  [.721,.719],[.718,.732,gold],[.705,.741,gold,true],[.692,.74],
  [.675,.728],[.657,.683,china,true],[.645,.637],[.609,.484],
  [.56,.374,china,true],[.493,.284],[.411,.226,china,true],[.28,.177],[0,.177]
 ])
 // The meniscus shares its last ring with the inside wall. The surface is
 // traversed inward so its center fan faces up under back-face culling.
 turn([[.645,.637,tea],[.637,.625,tea,true],[.614,.62,tea],[0,.62]])

 // Curled, folded leaves. The two halves slope toward the central vein.
 const {vertices,indices}=parts.get(leaf)
 function blade(x,y,angle,length,width,bend){
  const c=Math.cos(angle),s=Math.sin(angle),steps=coarse?4:8
  let prev
  for(let i=0;i<=steps;i++){
   const t=i/steps,h=Math.sin(Math.PI*t),slope=Math.PI*Math.cos(Math.PI*t)/length
   const row=[]
   for(const u of [-1,0,1]){
    if(row.length&&(i===0||i===steps)){row.push(row[0]);continue}
    const across=(bend+u*width)*h,up=.005+.012*Math.abs(u)+u*(t-.5)*.014
    const ny=-(u*.012+(t-.5)*.014)/width
    const nx=-slope*(up+ny*(bend+u*width))-u*.014*h/length
    const d=Math.hypot(nx,ny,1)
    row.push(vertices.length/6)
    vertices.push(x+c*length*t-s*across,y+s*length*t+c*across,.622+h*up,
      (c*nx-s*ny)/d,(s*nx+c*ny)/d,1/d)
   }
   if(prev)for(let j=0;j<2;j++){
    if(i<steps)indices.push(prev[j],row[j],row[j+1])
    if(i>1)indices.push(prev[j],row[j+1],prev[j+1])
   }
   prev=row
  }
 }
 blade(.025,.05,-2.44,.36,.052,.032)
 blade(.014,.061,2.56,.27,.041,.022)
 blade(.27,-.224,1.05,.22,.033,-.02)
 return Array.from(parts,([material,{vertices,indices}])=>({
  material,mesh:{vertices:new Float32Array(vertices),indices:new Uint16Array(indices)}
 }))
}
