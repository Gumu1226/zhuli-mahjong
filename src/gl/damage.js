// A moving tile changes the screen inside its silhouette, its previous
// silhouette and the path of its shadow down to the felt. The light and
// camera are fixed for a given layout. All other pixels can be retained.
function tileDamage(before,after){
 if(!before)return null
 let x0=1600,y0=tableH,x1=0,y1=0
 let l0=1,t0=1,l1=-1,t1=-1
 const D=glDistance
 function include([x,y,z,w]){
  const lx=x+.64*z,ly=y+.48*z,r=1.35*w+18
  l0=Math.min(l0,(lx-r)/1120);l1=Math.max(l1,(lx+r)/1120)
  t0=Math.min(t0,(ly-r)/1200);t1=Math.max(t1,(ly+r)/1200)
  function project(px,py,pz,radius){
   const dist=D-glCos*py-glSin*pz
   const sx=px*D/dist,sy=(glSin*py-glCos*pz)*D/dist
   const rx=(D+Math.abs(sx))*radius/(dist-radius)
   const ry=(D+Math.abs(sy))*radius/(dist-radius)
   x0=Math.min(x0,800+sx-rx);x1=Math.max(x1,800+sx+rx)
   y0=Math.min(y0,tableH*.5+sy-ry);y1=Math.max(y1,tableH*.5+sy+ry)
  }
  project(x,y,z,w+4)
  project(x,y,0,w*1.53+5)
  project(lx,ly,0,r)
 }
 // Sorting and inserting a discard shift the instance indices. Poses of
 // unchanged meshes keep their identity even when their index changes.
 const dirty=new Set(before)
 for(const p of after)if(!dirty.delete(p))dirty.add(p)
 // false retains the displayed surface; null means a full repaint.
 if(!dirty.size)return false
 if(dirty.size>56)return null
 for(const p of dirty)include(p)
 return {sun:[(l0+1)/2,(t0+1)/2,(l1+1)/2,(t1+1)/2],
  camera:[x0/1600,1-y1/tableH,x1/1600,1-y0/tableH]}
}
