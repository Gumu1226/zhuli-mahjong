#version 300 es
precision highp float;
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 placement;
layout(location=3) in vec4 angles;
layout(location=4) in vec4 info;
uniform vec4 camera;
uniform bool sunView;
uniform float tide;
out vec3 world, local, N, lightPos;
flat out vec3 keyLocal;
flat out vec4 detail;
flat out float face;
void main(){
 vec3 c=cos(angles.xyz), s=sin(angles.xyz);
 mat3 rx=mat3(1,0,0, 0,c.x,s.x, 0,-s.x,c.x);
 mat3 ry=mat3(c.y,0,-s.y, 0,1,0, s.y,0,c.y);
 mat3 rz=mat3(c.z,s.z,0, -s.z,c.z,0, 0,0,1);
 mat3 rot=rz*ry*rx;
 local=point;
 face=angles.w;
 detail=info;
 keyLocal=vec3(-.64,-.48,1.)*rot;
 vec3 v=point;
 vec3 n=normal;
 if(info.x>=9.&&info.x<15.){
  // A travelling wave grows behind the pectoral fins and reaches the
  // bifurcated tail. Inverse-transpose the normals for the local shear.
  float t=max(0.,v.x+.78);
  float p=3.15*t-tide+info.y*3.14;
  v.y+=.056*t*t*sin(p)+.045*sin(tide+info.y);
  v.x+=.067*cos(tide+info.y);
  n.x-=n.y*.056*t*(2.*sin(p)+3.15*t*cos(p));
 }
 N=rot*n;
 world=placement.xyz+rot*v*placement.w;
 lightPos=vec3((world.xy+vec2(.64,.48)*world.z)/vec2(1120.,1200.),(.0-world.z)/400.);
 if(sunView){
  gl_Position=vec4(lightPos,1);
 }else{
  float depth=camera.x-dot(camera.yz,world.zy);
  gl_Position=vec4(world.x*camera.x/800.,(world.z*camera.z-world.y*camera.y)*camera.x/camera.w,
                   1.020202*depth-101.0101,depth);
 }
}
