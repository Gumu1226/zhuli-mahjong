// The centreline is also used to lay the pigment and scales down in koi.glsl.
function koiGeometry(coarse=false){
 const skin=9,web=10,ray=11,amber=12,ink=13,pearl=14
 const parts=new Map([skin,web,ray,amber,ink,pearl].map(id=>
  [id,{vertices:[],indices:[],lookup:new Map()}]))
 const {cos,sin,PI,hypot}=Math
 const unit=v=>{const d=hypot(...v);return v.map(x=>x/d)}
 const add=(a,b,k)=>a.map((x,i)=>x+b[i]*k)
 const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x]
 const point=p=>({p,n:[0,0,0]})
 function triangle(mat,a,b,c){
  if(a===b||b===c||a===c)return
  const n=unit(cross(add(b.p,a.p,-1),add(c.p,a.p,-1)))
  const {lookup,indices}=parts.get(mat)
  for(const v of [a,b,c]){
   v.n=add(v.n,n,1)
   if(!lookup.has(v))lookup.set(v,lookup.size)
   indices.push(lookup.get(v))
  }
 }
 // Smooth normals across material seams. A single vertex closes a pole.
 function strip(a,b,mat,flip=false){
  for(let j=0;j<a.length-1;j++){
   const m=typeof mat==='function'?mat(j):mat
   const [lo,hi]=flip?[b,a]:[a,b]
   triangle(m,lo[j],hi[j],hi[j+1])
   triangle(m,lo[j],hi[j+1],lo[j+1])
  }
 }
 function lathe(count,profile,position){
  let prev
  for(const row of profile){
   const ring=row[1]===0?Array(count).fill(point(position(row,0,0))):
    Array.from({length:count},(_,i)=>{
     const a=i*2*PI/count
     return point(position(row,cos(a),sin(a)))
    })
   ring.push(ring[0])
   if(prev)strip(prev,ring,row[3]??skin,true)
   prev=ring
  }
 }
 function spine(s,y,z){
  const a=4*(s+.33),slope=-.62*sin(a),d=y/hypot(1,slope)
  return [s-slope*d,.155*cos(a)+d,z]
 }
 // Elliptical cross sections (distance, half breadth, half depth). The
 // belly flattens below the lateral line and narrows into the caudal joint.
 const stations=[
  [-.98,0,0],[-.975,.032,.025],[-.966,.049,.041],[-.948,.07,.058],
  [-.925,.089,.073],[-.893,.108,.089],[-.854,.126,.103],[-.815,.139,.114],
  [-.775,.149,.125],[-.734,.158,.134],[-.69,.165,.143],[-.645,.171,.15],
  [-.6,.177,.156],[-.556,.182,.162],[-.512,.186,.167],[-.46,.19,.172],
  [-.406,.192,.175],[-.347,.193,.176],[-.29,.192,.175],[-.225,.189,.172],
  [-.162,.182,.166],[-.105,.173,.158],[-.044,.16,.148],[.015,.144,.135],
  [.075,.126,.12],[.13,.108,.106],[.185,.092,.094],[.236,.078,.083],
  [.286,.066,.074],[.337,.055,.065],[.378,.047,.057],[.416,.042,.05],
  [.448,.039,.042],[.484,.037,.03],[.504,.033,.019],[.522,.023,.01],[.53,0,0]
 ]
 lathe(coarse?16:28,stations.filter((_,i)=>!coarse||!(i%2)),([s,w,h],c,t)=>
  spine(s,w*c*(1-.055*t),.188+h*t*(1+.05*t)))

 // Radiating fins. Each ray has a raised leading edge and its own scallop
 // at the margin. The two outermost rays bind the free edges of the fin.
 function fan(count,steps,side,shape){
  let prev
  for(let i=0;i<=steps;i++){
   const t=i/steps,row=[]
   for(let j=0;j<=count*2;j++){
    const u=(Math.floor(j/2)+(j%2?.18:0))/count
    const ridge=j%2?1:0
    row.push(point(shape(t,u,ridge)))
   }
   if(prev)strip(prev,row,j=>j%2&&j!==count*2-1?web:ray,side<0)
   prev=row
  }
 }
 // A flexed fork, longer on the outside of the turn. Sweep the fan
 // forwards first, then curl the tips back across the wake.
 fan(coarse?12:22,coarse?6:11,1,(t,u,ridge)=>{
  const q=2*u-1,k=Math.abs(q)
  const a=.31+.59*q
  const length=.284+.375*k**1.77-.079*k**14-.015*q+.006*ridge
  const r=.022+t*(length-.022)
  const dx=r*cos(a)
  return [.414+dx,-.159+r*sin(a)-.059*sin(PI*dx/.565),
   .19+.04*q*t+.022*sin(PI*t)*cos(3*q)+t*(.007*sin(7*q)+.0015*ridge)]
 })
 for(const side of [-1,1]){
  for(const pelvic of [false,true]){
   const base=spine(pelvic?-.047:-.592,side*(pelvic?.095:.114),pelvic?.114:.157)
   const size=pelvic?.63:1,turn=pelvic?-.45:.305
   fan(pelvic?(coarse?4:7):(coarse?7:12),coarse?4:8,side,(t,u,ridge)=>{
    const a=turn+side*(.05+1.16*u-.32*t)
    const rim=.205+.153*sin(2.14*u+.19)-.044*u**12+.006*ridge
    const r=size*(.046+t*(rim-.046))
    return [base[0]+r*cos(a),base[1]+r*sin(a),
     base[2]+size*(.033*sin(PI*t)-.044*t+.023*u*t+.0014*t*ridge)]
   })
  }
 }
 // A swept-back dorsal fin with a slightly folded, translucent crest.
 let prev
 const spans=coarse?14:30
 for(let i=0;i<=spans;i++){
  const u=i/spans,t=Math.sin(PI*u),s=-.437+.683*u
  const h=.188+.185-.201*(s+.36)**2-.17*Math.max(0,s+.14)
  const row=[-1,-.5,-.19,0,.19,.5,1].map(v=>{
   const fold=1-v*v,lift=.015+.057*Math.pow(t,.47)*(1-.54*u)
   return point(spine(s+.024*t*fold,v*(.017+.014*t)+fold*.004*t,
    h-.035+fold*(lift+.028+(i%2?.003:0))))
  })
  if(prev)strip(prev,row,j=>j===2||j===3?ray:web)
  prev=row
 }

 // A turned bezel, iris, pupil and curved cornea share rings. Keep the
 // catchlight visible even when the iris is only a few pixels across.
 function dome(center,axis,profile){
  const u=unit(cross([0,0,1],axis)),v=cross(axis,u)
  lathe(coarse?10:16,profile,([z,r,h],c,t)=>
   add(add(add(center,axis,z),u,c*r),v,t*h))
 }
 for(const side of [-1,1]){
  const center=spine(-.824,.112*side,.25)
  const axis=unit([-.31*side,.51*side,.78])
  dome(center,axis,[
   [-.018,0,0],[-.005,.037,.033,amber],[.007,.035,.031,ink],
   [.014,.029,.026,amber],[.018,.022,.02,amber],[.024,.015,.014,ink],[.027,0,0,ink]
  ])
  dome(add(add(center,axis,.025),[-1,0,.25],.007),axis,[
   [-.003,0,0],[.001,.0065,.0065,pearl],[.005,0,0,pearl]
  ])
  // Paired barbels curve back towards the opercula.
  const steps=coarse?6:11
  let last
  for(let i=0;i<=steps;i++){
   const t=i/steps,s=-.953-.047*sin(t*PI)+.088*t
   const y=side*(.042+.164*t),r=.0085-.0065*t,z=.175+.017*sin(PI*t)
   const row=[-1,0,1].map(k=>point(spine(s+k*r,y,z+(1-Math.abs(k))*r*.54)))
   if(last)strip(last,row,amber,side>0)
   last=row
  }
 }
 dome(spine(-.963,0,.18),unit([-1,-.29,.05]),[
  [-.044,0,0],[-.012,.065,.035,skin],[.012,.057,.028,amber],
  [.021,.045,.017,amber],[.018,.034,.009,amber],[.013,0,0,ink]
 ])
 return Array.from(parts,([material,{vertices,indices,lookup}])=>{
  for(const {p,n} of lookup.keys())vertices.push(...p,...unit(n))
  return {material,mesh:{vertices:new Float32Array(vertices),indices:new Uint16Array(indices)}}
 })
}
