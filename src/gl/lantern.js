// Eight stretched silk panels, turned brass fittings and a hinged bail.
function lanternGeometry(coarse=false){
 const silk=15,brass=16,lacquer=17,grille=18
 const parts=new Map([silk,brass,lacquer,grille].map(id=>[id,{vertices:[],indices:[]}]))
 const sides=coarse?32:64,tau=2*Math.PI
 // Radius, height, material of the next strip, depth of the rib channel.
 // The channels fade out where the cloth is tucked into the round collars.
 const profile=[
  [0,0,lacquer],[.53,0,brass],[.56,.028,brass],[.56,.061,lacquer],
  [.512,.087,lacquer],[.392,.115,lacquer],[.378,.16,brass],
  [.46,.176,brass],[.48,.207,brass],[.456,.243,silk],
  [.65,.314,silk,.018],[.813,.437,silk,.039],
  [.919,.594,silk,.049],[.982,.79,silk,.054],[1,.983,silk,.056],
  [.983,1.182,silk,.054],[.923,1.373,silk,.049],
  [.809,1.524,silk,.039],[.65,1.628,silk,.018],[.456,1.696,brass],
  [.45,1.71,brass],[.489,1.727,brass],[.49,1.751,brass],[.461,1.768,lacquer],
  [.426,1.769,lacquer],[.417,1.791,brass],[.404,1.807,brass],
  [.366,1.804,grille],[.301,1.829,grille],[.175,1.856,brass],
  [.149,1.876,brass],[.119,1.873,lacquer],[.098,1.901,lacquer],
  [.065,1.916,brass],[0,1.916]
 ]
 function connect(indices,a,b,count){
  for(let j=0;j<count;j++){
   const k=(j+1)%count
   indices.push(a+j,a+k,b+k,a+j,b+k,b+j)
  }
 }
 function ring(i,vertices){
  const [radius,z,,depth=0]=profile[i],start=vertices.length/6
  if(!radius){
   vertices.push(0,0,z,0,0,i?1:-1)
   return start
  }
  for(let j=0;j<sides;j++){
   const a=tau*j/sides,x=Math.cos(a),y=Math.sin(a)
   const groove=.5-.5*Math.cos(8*a),r=radius-depth*groove*groove
   const slope=-8*depth*groove*Math.sin(8*a)/r
   // Bisect the adjoining profile normals. Include the angular derivative
   // so each curved panel catches light along the edge of the recessed rib.
   let nr=0,nz=0
   for(const sign of [-1,1]){
    const [next,height,,cut=0]=profile[i+sign]
    const dr=next-cut*groove*groove-r,dz=height-z,d=sign*Math.hypot(dr,dz)
    nr+=dz/d
    nz-=dr/d
   }
   const d=Math.hypot(nr,nr*slope,nz)
   vertices.push(x*r,y*r,z,(x+y*slope)*nr/d,(y-x*slope)*nr/d,nz/d)
  }
  return start
 }
 let last
 for(let i=0;i<profile.length-1;i++){
  const material=profile[i][2],{vertices,indices}=parts.get(material)
  const a=profile[i-1]?.[2]===material?last:ring(i,vertices),b=ring(i+1,vertices)
  if(!i||i===profile.length-2){
   for(let j=0;j<sides;j++){
    const k=(j+1)%sides
    if(!i)indices.push(a,b+k,b+j)
    else indices.push(a+j,a+k,b)
   }
  }else connect(indices,a,b,sides)
  last=b
 }

 // Lean the loop away from the player. Its lower arc sits in the finial.
 const {vertices,indices}=parts.get(brass)
 const segments=coarse?24:40,tube=coarse?6:10,start=vertices.length/6
 const s=Math.sin(.46),c=Math.cos(.46)
 for(let i=0;i<segments;i++){
  const a=tau*i/segments,x=Math.cos(a),y=Math.sin(a)
  const row=vertices.length/6
  for(let j=0;j<tube;j++){
   const b=tau*j/tube,u=Math.cos(b),v=Math.sin(b)
   const nx=x*u,ny=-s*y*u+c*v,nz=c*y*u+s*v
   vertices.push(.254*x+.038*nx,-.254*s*(1+y)+.038*ny,1.84+.254*c*(1+y)+.038*nz,nx,ny,nz)
  }
  connect(indices,row,i+1===segments?start:row+tube,tube)
 }
 return Array.from(parts,([material,{vertices,indices}])=>({
  material,mesh:{vertices:new Float32Array(vertices),indices:new Uint16Array(indices)}
 }))
}
