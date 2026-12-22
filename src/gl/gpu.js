const glDistance=2240,glSin=.782,glCos=Math.sqrt(1-glSin**2)
const daySet=()=>skin==='pals'?1:skin==='coast'?2:0
const glFinish={
 pals:[[.976,.588,.235],[.209,.558,.471]],
 coast:[[.028,.537,.734],[.057,.397,.604]],
 jade:[[.025,.54,.371],[.042,.286,.18]],
 moon:[[.105,.39,.79],[.038,.206,.369]],
 silk:[[.874,.34,.065],[.41,.075,.128]]
}
function tableGPU(canvas,gl,atlas,refresh){
 let depthSize=0
 function program(fragment){
  const p=gl.createProgram()
  function attach(type,code){
   const s=gl.createShader(type)
   gl.shaderSource(s,code)
   gl.compileShader(s)
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
   gl.attachShader(p,s)
   gl.deleteShader(s)
  }
  attach(gl.VERTEX_SHADER,tableVertex)
  attach(gl.FRAGMENT_SHADER,fragment)
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  return p
 }
 const sun=program('#version 300 es\nprecision highp float;void main(){}')
 const textile=program(textileFragment)
 const view=program(tableFragment)
 const shadowTide=gl.getUniformLocation(sun,'tide')
 gl.useProgram(sun)
 gl.uniform1i(gl.getUniformLocation(sun,'sunView'),1)
 gl.useProgram(view)
 const uniforms={}
 for(const k of ['camera','size','atlas','litCloth','depthMap','lacquer','baize','shadowTaps','tide','daylight'])uniforms[k]=gl.getUniformLocation(view,k)
 const fabric={}
 for(const k of ['camera','size','cloth','hasArt','baize','teaCenter','daylight'])fabric[k]=gl.getUniformLocation(textile,k)
 function texture(unit,source){
  const tex=gl.createTexture()
  gl.activeTexture(gl.TEXTURE0+unit)
  gl.bindTexture(gl.TEXTURE_2D,tex)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,source?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR)
  if(source){
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source)
   gl.generateMipmap(gl.TEXTURE_2D)
  }
  return tex
 }
 gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
 texture(0,atlas)
 const felt=texture(1)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]))
 const depths=texture(2)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL)
 const framebuffer=gl.createFramebuffer()
 gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer)
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depths,0)
 gl.drawBuffers([gl.NONE])
 gl.readBuffer(gl.NONE)
 function shadowTarget(size){
  if(size===depthSize)return
  gl.activeTexture(gl.TEXTURE2)
  gl.bindTexture(gl.TEXTURE_2D,depths)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,size,size,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null)
  gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer)
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('无法建立阴影缓冲')
  depthSize=size
  canvas.dataset.shadowSize=String(size)
 }
 gl.bindFramebuffer(gl.FRAMEBUFFER,null)
 gl.uniform1i(uniforms.atlas,0)
 gl.uniform1i(uniforms.litCloth,3)
 gl.uniform1i(uniforms.depthMap,2)
 const clothMap=texture(3)
 const clothPass=gl.createFramebuffer()
 let artwork='',loaded=false,baked='',previous=null
 function loadCloth(){
  const url=getComputedStyle(root).getPropertyValue('--cloth').trim().match(/^url\(["']?([^"')]+)["']?\)$/)?.[1]
  loaded=false
  artwork=skin
  if(!url)return
  const image=new Image(),key=skin
  image.onload=()=>{
   if(artwork!==key||gl.isContextLost())return
   gl.activeTexture(gl.TEXTURE1)
   gl.bindTexture(gl.TEXTURE_2D,felt)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
   loaded=true
   baked=''
   refresh()
  }
  image.src=url
 }
 function batch({vertices,indices}){
  const vao=gl.createVertexArray()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
  for(let i=0;i<2;i++){
   gl.enableVertexAttribArray(i)
   gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12)
  }
  const instances=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,instances)
  for(let i=2;i<5;i++){
   gl.enableVertexAttribArray(i)
   gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,(i-2)*16)
   gl.vertexAttribDivisor(i,1)
  }
  let count=0
  return {
   set(data){
    count=data.length/12
    gl.bindBuffer(gl.ARRAY_BUFFER,instances)
    gl.bufferData(gl.ARRAY_BUFFER,data instanceof Float32Array?data:new Float32Array(data),gl.DYNAMIC_DRAW)
   },
   draw(){
    if(!count)return
    gl.bindVertexArray(vao)
    gl.drawElementsInstanced(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0,count)
   }
  }
 }
 const plane={vertices:new Float32Array([-1.35,-1.35,0,0,0,1, 1.35,-1.35,0,0,0,1, 1.35,1.35,0,0,0,1, -1.35,1.35,0,0,0,1]),
   indices:new Uint16Array([0,1,2,0,2,3])}
 const table=batch(plane),contacts=batch(plane),meshes=new Map()
 const rail=batch(glTileMesh(79,3600,47,10,9)),line=batch(glTileMesh(4,3600,4,1.5,1.3,3))
 table.set([0,0,0,2200, 0,0,0,0, 1,0,0,0])
 const models=new Map()
 let ornaments=[]
 function furnish(scene,level){
  const {borders,fillets}=joinery()
  rail.set(borders)
  line.set(fillets)
  ornaments=[]
  if(!scene)return
  const coarse=level==='low'||level==='balanced'
  const key=scene.kind+(coarse?'-low':'')
  if(!models.has(key)){
   const make={tea:teaGeometry,koi:koiGeometry,lantern:lanternGeometry,pals:palsGeometry,coast:coastGeometry}[scene.kind]
   models.set(key,make(coarse).map(({mesh,material})=>({obj:batch(mesh),material})))
  }
  ornaments=models.get(key)
  for(const {obj,material} of ornaments)obj.set(scene.gifts.flatMap(p=>
    [p.wx,p.wy,.5,p.radius,0,0,p.rz,0,material,p.secondary,0,0]))
 }
 gl.enable(gl.DEPTH_TEST)
 gl.enable(gl.CULL_FACE)
 gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
 function bake(width,height,tea){
  gl.activeTexture(gl.TEXTURE3)
  gl.bindTexture(gl.TEXTURE_2D,clothMap)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
  gl.bindFramebuffer(gl.FRAMEBUFFER,clothPass)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,clothMap,0)
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('无法建立桌布缓存')
  gl.viewport(0,0,width,height)
  gl.useProgram(textile)
  gl.frontFace(gl.CW)
  gl.uniform1i(fabric.cloth,1)
  gl.uniform1i(fabric.hasArt,loaded?1:0)
  gl.uniform4f(fabric.camera,glDistance,glSin,glCos,tableH*.5)
  gl.uniform2f(fabric.size,width,height)
  gl.uniform1i(fabric.daylight,daySet())
  gl.uniform3fv(fabric.baize,glFinish[skin][1])
  gl.uniform3f(fabric.teaCenter,tea?.wx||0,tea?.wy||0,tea?.radius||0)
  table.draw()
  previous=null
 }
 function clip(rect,w,h){
  const x=Math.floor(rect[0]*w),y=Math.floor(rect[1]*h)
  gl.scissor(x,y,Math.ceil(rect[2]*w)-x,Math.ceil(rect[3]*h)-y)
 }
 let solids,blobs
 return function draw(parts,surface,level,scene,tide){
  if(artwork!==skin)loadCloth()
  const budget=qualityLevels[level]
  shadowTarget(budget.shadow)
  if(!meshes.has(level))meshes.set(level,batch(glTileMesh(1,1.30,.70,.132,.078,budget.steps)))
  const tiles=meshes.get(level)
  const w=canvas.width,h=canvas.height,key=[skin,w,h,geometry,level].join('/')
  if(baked!==key){furnish(scene,level);bake(w,h,scene?.gifts[0]);baked=key}
  const rect=surface&&tileDamage(previous,parts)
  previous=surface?parts:null
  if(rect===false)return
  if(solids?.length!==parts.length*12){
   solids=new Float32Array(parts.length*12)
   blobs=new Float32Array(solids.length)
  }
  let j=0
  for(const [x,y,z,w,a,b,c,t,mark,emphasis] of parts){
   const h=.65*Math.abs(Math.cos(a))+.35*Math.abs(Math.sin(a))
   const height=z/w
   solids.set([x,y,z,w,a,b,c,t,0,mark,emphasis,height],j)
   blobs.set([x+.052*w,y+.052*w,1,w,0,0,c,0,4,.5,h,clamp(1.32-height,.02,1)],j)
   j+=12
  }
  tiles.set(solids)
  contacts.set(blobs)
  gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer)
  gl.viewport(0,0,depthSize,depthSize)
  if(rect){
   gl.enable(gl.SCISSOR_TEST)
   clip(rect.sun,depthSize,depthSize)
  }
  gl.clear(gl.DEPTH_BUFFER_BIT)
  gl.useProgram(sun)
  gl.uniform1f(shadowTide,tide)
  gl.frontFace(gl.CCW)
  tiles.draw()
  rail.draw()
  for(const {obj} of ornaments)obj.draw()
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  gl.viewport(0,0,canvas.width,canvas.height)
  if(rect)clip(rect.camera,w,h)
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  gl.useProgram(view)
  gl.uniform1f(uniforms.tide,tide)
  gl.frontFace(gl.CW)
  gl.uniform4f(uniforms.camera,glDistance,glSin,glCos,tableH*.5)
  gl.uniform2f(uniforms.size,canvas.width,canvas.height)
  gl.uniform1i(uniforms.shadowTaps,budget.filter)
  gl.uniform1i(uniforms.daylight,daySet())
  gl.uniform3fv(uniforms.lacquer,glFinish[skin][0])
  gl.uniform3fv(uniforms.baize,glFinish[skin][1])
  table.draw()
  gl.enable(gl.BLEND)
  gl.depthMask(false)
  contacts.draw()
  gl.depthMask(true)
  gl.disable(gl.BLEND)
  rail.draw()
  line.draw()
  for(const {obj} of ornaments)obj.draw()
  tiles.draw()
  if(rect)gl.disable(gl.SCISSOR_TEST)
  if(surface){
   const [l,b,r,t]=rect?.camera||[0,0,1,1]
   const x=Math.max(0,Math.floor(l*w)),y=Math.max(0,Math.floor((1-t)*h))
   const rw=Math.min(w,Math.ceil(r*w))-x,rh=Math.min(h,Math.ceil((1-b)*h))-y
   if(rw>0&&rh>0)surface.drawImage(canvas,x,y,rw,rh,x,y,rw,rh)
  }
 }
}
