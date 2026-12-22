#version 300 es
precision highp float;
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 placement;
layout(location=3) in vec4 angles;
layout(location=4) in vec4 info;
uniform vec4 camera;
uniform bool sunView;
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
 N=rot*normal;
 world=placement.xyz+rot*point*placement.w;
 lightPos=vec3((world.xy+vec2(.64,.48)*world.z)/vec2(1120.,1200.),(.0-world.z)/400.);
 if(sunView){
  gl_Position=vec4(lightPos,1);
 }else{
  float depth=camera.x-dot(camera.yz,world.zy);
  gl_Position=vec4(world.x*camera.x/800.,(world.z*camera.z-world.y*camera.y)*camera.x/camera.w,
                   1.020202*depth-101.0101,depth);
 }
}
