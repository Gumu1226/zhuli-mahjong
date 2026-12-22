// Centre the projected silhouette above the left portrait. The mast is taller
// than the cat, so leave extra room for its pennant above the projected centre.
function keepsakePlace(){
 if(!showRail()||globalThis.innerWidth<720)return null
 const cat=skin==='pals',room=clamp((tableH-640)/460,0,1)
 const top=67,bottom=seatY(3)-sideRadius()-10
 const y=Math.min((top+bottom)*.5,140+room*64),outer=Math.max(77,padL+9)
 const edge=800-(800-arena().rackX+112)/onTable(800,y,34)[2]-34
 const r=Math.min(49+14*room,(edge-outer)*.5,(y-top)/(cat?1.08:1.2),(bottom-y)/1.05)
 if(r<33)return null
 const x=outer+r,height=cat?.45:.99
 let radius=r
 for(let i=0;i<2;i++)radius=r*onTable(x,y,radius*height)[2]
 const [wx,wy]=onTable(x,y,radius*height)
 return {kind:skin,gifts:[{x,y,r,wx,wy,radius,rz:cat?-.12:-.54,secondary:0}]}
}

// Closed elliptical sections [height, centre X, radius X, radius Y, centre Y].
// The centres can drift as the section narrows, as on the ears and the sails.
// Merge all solids sharing a glaze into one indexed draw.
function keepsakeBuilder(){
 const parts=new Map()
 function shape(material,count,path,tilt=0,base=0,forward=0){
  if(!parts.has(material))parts.set(material,{vertices:[],indices:[]})
  const {vertices,indices}=parts.get(material)
  const c=Math.cos(tilt),s=Math.sin(tilt)
  let prev
  for(let i=0;i<path.length;i++){
   const [z,x,w,h,y=0]=path[i],start=vertices.length/6
   if(!w){
    const sign=i?1:-1
    vertices.push(x,forward+c*y-s*z,base+s*y+c*z,0,-sign*s,sign*c)
   }else for(let j=0;j<count;j++){
    const a=j*Math.PI*2/count,u=Math.cos(a),v=Math.sin(a)
    const px=x+w*u,py=y+h*v
    let nx=0,ny=0,nz=0
    // Bisect the normals of the adjoining strips, including the slope from
    // the moving centreline. The other tangent follows the ellipse.
    for(const sign of [-1,1]){
     const [t,b,r,d,e=0]=path[i+sign]
     const dx=b+r*u-px,dy=e+d*v-py,dz=t-z
     const X=h*u*dz,Y=w*v*dz,Z=-h*u*dx-w*v*dy
     const k=sign/Math.hypot(X,Y,Z)
     nx+=X*k;ny+=Y*k;nz+=Z*k
    }
    const len=Math.hypot(nx,ny,nz)
    vertices.push(px,forward+c*py-s*z,base+s*py+c*z,nx/len,(c*ny-s*nz)/len,(s*ny+c*nz)/len)
   }
   if(i)for(let j=0;j<count;j++){
    const k=(j+1)%count
    if(i===1)indices.push(prev,start+k,start+j)
    else if(!w)indices.push(prev+j,prev+k,start)
    else indices.push(prev+j,prev+k,start+k,prev+j,start+k,start+j)
   }
   prev=start
  }
 }
 function finish(){
  return Array.from(parts,([material,{vertices,indices}])=>({
   material,mesh:{vertices:new Float32Array(vertices),indices:new Uint16Array(indices)}
  }))
 }
 return {shape,finish}
}

function palsGeometry(coarse=false){
 const {shape,finish}=keepsakeBuilder(),n=coarse?8:12
 function oval(id,sides,rings,x,y,z,w,d,h,tilt=0,cheek=0){
  const sections=[]
  for(let i=0;i<=rings;i++){
   const u=-Math.cos(Math.PI*i/rings),r=i===rings?0:Math.sin(Math.PI*i/rings)
   sections.push([h*u,x,w*r*(1-cheek*u),d*r])
  }
  shape(id,sides,sections,tilt,z,y)
 }
 // A sleeping kitten. The near cheek rests just above the two mittens,
 // with the shoulders and rounded haunches rising behind it.
 oval(19,2*n,n,-.29,.307,.455,.508,.416,.405,.646,.11)
 for(const side of [-1,1]){
  shape(19,n,[
   [.105,-.29+side*.305,0,0],[.182,-.29+side*.311,.164,.126],
   [.267,-.29+side*.335,.163,.115],[.362,-.29+side*.375,.124,.092],
   [.498,-.29+side*.43,.066,.057],[.532,-.29+side*.44,.038,.039],
   [.54,-.29+side*.44,0,0]
  ],.646,.455,.307)
 }
 oval(20,2*n,n,.174,-.242,.332,.668,.708,.332,0,.19)
 oval(20,n,coarse?6:8,-.512,.644,.157,.181,.202,.157)
 oval(20,n,coarse?6:8,-.233,.684,.159,.167,.202,.159)

 // A round, tapering tail wraps around the right flank to the front paws.
 // Bend an indexed tube along an arc, rotating its normals with each ring.
 const steps=coarse?10:16,tail=[[-.605,0,0,0],[-.55,0,.093,.093]]
 for(let i=0;i<=steps;i++){
  const t=i/steps,r=.135+.039*Math.sin(t*2.7)
  tail.push([-.466+1.626*t,0,r,r])
 }
 tail.push([1.196,0,.129,.129],[1.26,0,.079,.079],[1.279,0,0,0])
 shape(21,n,tail)
 const parts=finish(),v=parts[2].mesh.vertices
 for(let i=0;i<v.length;i+=6){
  const angle=v[i+2]/.721,c=Math.cos(angle),s=Math.sin(angle)
  const r=.721+v[i],up=.193-v[i+1],rx=v[i+3],ry=v[i+4],rz=v[i+5]
  v.set([.067+r*c,-.064+r*s,up,rx*c-rz*s,rx*s+rz*c,-ry],i)
 }
 return parts
}

function coastGeometry(coarse=false){
 const {shape,finish}=keepsakeBuilder(),steps=coarse?16:28
 shape(22,steps*2,[
  [0,0,0,0],[0,0,.62,.19],[.035,0,.774,.267],[.157,0,.909,.359],
  [.32,0,.979,.397],[.386,0,1,.407],[.419,0,.975,.39],
  [.424,0,.904,.349],[.398,0,.837,.305],[.398,0,0,0]
 ])
 // Rake the rig aft, so both curved sails can be seen from the high camera.
 const rig=(id,n,profile)=>shape(id,n,profile,.49,.39)
 rig(23,coarse?8:12,[
  [-.04,-.073,0,0],[0,-.073,.044,.044],[1.67,-.073,.032,.032],
  [1.696,-.073,.054,.054],[1.75,-.073,.05,.05],[1.782,-.073,0,0]
 ])
 rig(23,steps,[
  [1.408,-.092,0,0],[1.44,-.135,.069,.028],
  [1.53,-.33,.275,.042],[1.57,-.321,.263,.043],
  [1.664,-.14,.078,.032],[1.68,-.092,0,0]
 ])
 for(const side of [-1,1]){
  const height=side<0?1.39:1.146,length=side<0?.719:.855
  const sail=[[.108,-.073+side*.36,0,0]]
  for(const t of [0,.033,.24,.5,.74,.94,1]){
   const span=(1-t)*length+.026,bow=Math.sin(t*Math.PI)
   sail.push([.124+t*(height-.124),-.073+side*(.021+span*.5+.049*bow),
     span*.5,.022+.052*(1-t)+.031*bow,.088*bow])
  }
  sail.push([height+.014,-.073+side*.034,0,0])
  rig(24,steps,sail)
 }
 return finish()
}
