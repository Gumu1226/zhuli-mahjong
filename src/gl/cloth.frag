#version 300 es
precision highp float;
in vec3 world;
uniform vec2 size;
uniform int daylight;
uniform sampler2D cloth;
uniform vec3 baize;
uniform vec3 teaCenter;
uniform bool hasArt;
out vec4 frag;
#include "night.glsl"
float hash(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
 v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
float softNoise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
            mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
}
float leaf(vec2 p,vec2 axis,float width,float bend){
 float t=dot(p,axis)/dot(axis,axis);
 float v=dot(p,vec2(-axis.y,axis.x))/length(axis);
 float profile=4.*t*(1.-t);
 return 1.-smoothstep(-.014,.014,abs(v-bend*profile)-width*profile);
}
float canopy(vec2 p){
 float m=leaf(p-vec2(-.02,.09),vec2(.28,.27),.015,-.043);
 m=max(m,leaf(p-vec2(.11,.17),vec2(.102,.24),.012,-.016));
 m=max(m,leaf(p-vec2(.16,.215),vec2(.09,.235),.018,-.033));
 m=max(m,leaf(p-vec2(.18,.239),vec2(.155,.075),.014,-.02));
 m=max(m,leaf(p-vec2(.08,.15),vec2(.23,.013),.016,-.024));
 m=max(m,leaf(p-vec2(.08,.14),vec2(.14,-.042),.013,-.011));
 m=max(m,leaf(p-vec2(.03,.29),vec2(.082,.20),.013,-.014));
 m=max(m,leaf(p-vec2(.02,.27),vec2(.145,.125),.012,-.021));
 return m;
}
// The weave is baked once at the actual backing resolution. The tiny loops
// and the alternating metallic threads follow the table plane in perspective.
float damask(vec2 p){
 vec2 cell=abs(fract((p+12.)/48.)-.5)*48.;
 float ring=abs(length(cell)-15.65);
 float nearRing=abs(length(24.-cell)-15.65);
 float d=min(ring,nearRing);
 float petal=abs(min(cell.x,cell.y)-4.)+abs(max(cell.x,cell.y)-5.);
 return (1.-smoothstep(.42,1.52,d))+.58*(1.-smoothstep(2.,4.,petal));
}
float reed(vec2 q){
 vec2 p=q*vec2(1.,1.25);
 float v=canopy(p);
 v=max(v,.89*canopy((p-vec2(.245,.115))*vec2(-1.38,1.83)));
 v=max(v,.82*canopy(vec2(.28-p.y,p.x-.18)*1.48));
 v=max(v,.94*canopy((p-vec2(.045,.36))*vec2(1.4,1.25)));
 return v;
}
void main(){
 vec2 uv=vec2(gl_FragCoord.x/size.x,1.-gl_FragCoord.y/size.y);
 vec2 p=world.xy;
 vec2 warp=daylight>0?uv:vec2(uv.x+(.5-uv.x)*(.16*uv.y),uv.y);
 vec3 art=hasArt?texture(cloth,warp).rgb:baize;
 bool moon=daylight==0&&baize.b>.3,silk=daylight==0&&baize.r>.3;
 vec3 tint=moon?vec3(.52,.86,1.):silk?vec3(1.,.62,.31):vec3(.97,.94,.64);
 vec2 spot=(uv-vec2(.358,.34))*vec2(1.36,1.);
 float pool=exp(-4.5*dot(spot,spot));
 float soft=softNoise(p*.003);
 float broken=softNoise(p*.009);
 float diagonal=uv.x-.39*uv.y+.035*soft;
 float panes=smoothstep(-.036,.04,diagonal)* (1.-smoothstep(.17,.30,diagonal));
 panes*=.36+.64*smoothstep(.0,.028,abs(diagonal-.09));
 float window=panes*(1.-smoothstep(.07,.76,uv.y))*(.76+.24*broken);
 float shade=0.;
 bool jade=daylight==0&&!moon&&!silk;
 if(jade){
  if(uv.x<.51&&uv.y<.65)shade=reed(uv+vec2(.008,.013)*soft)*
    (1.-smoothstep(.285,.51,uv.x))*(1.-smoothstep(.38,.65,uv.y));
  if(uv.x>.59)shade=max(shade,.65*reed(vec2(1.-uv.x,.82-uv.y)*1.23)*smoothstep(.59,.79,uv.x));
 }
 float light=.46*pool+.55*window*(1.-.96*shade)+.1*soft;
 float border=dot(uv-.5,uv-.5);
 vec3 felt=mix(art,baize,.21)*(.88+.43*light-.85*border);
 felt+=tint*(.025*pool+.114*window*(1.-.94*shade));
 felt+=vec3(.035,.065,.091)*smoothstep(.5,1.,uv.x)*(.3+.7*soft);
 felt*=1.-.24*shade;
 float inset=1600.*min(uv.x,1.-uv.x)-75.+86.*uv.y;
 if(moon){
  felt=moonPool(felt,p,uv,soft,border,inset);
  light+=.29*moonGlow(p,uv);
 }
 if(silk){
  felt=redSilk(felt,p,uv,soft,border,inset);
  if(teaCenter.z>0.)light+=.36*exp(-.24*length(p-teaCenter.xy)/teaCenter.z);
 }
 if(jade){
  // Deep malachite in the shade, a warm sunlit patch on the left. The
  // reflected window remains subdued under the ivory faces.
  vec3 cool=vec3(.022,.18,.165);
  float strip=uv.x-.31*uv.y;
  float bars=smoothstep(.007,.021,abs(fract((strip+.11)*6.)-.5));
  float shaft=smoothstep(.01,.2,strip)*(1.-smoothstep(.21,.48,strip));
  shaft*=mix(.48,1.,bars)*(1.-smoothstep(.01,.78,uv.y))*(1.-.92*shade);
  felt=mix(felt*vec3(.85,.9,1.09),cool,.15+.12*border);
  float bounce=1.-smoothstep(.0,.27,distance(uv*vec2(1.35,1.),vec2(.15,.115)));
  felt+=vec3(.092,.076,.02)*shaft+vec3(.058,.047,.008)*window*(1.-shade);
  felt+=vec3(.117,.082,.022)*bounce*(1.-.72*shade);
  felt*=1.-.13*shade;
  float trim=1.-smoothstep(.54,1.86,min(abs(inset-17.),abs(inset-23.)));
  float tick=1.-smoothstep(1.,4.,abs(inset-20.)+abs(mod(p.y+18.,36.)-18.));
  float pattern=damask(p);
  float fade=(.33+.67*smoothstep(.18,.42,abs(uv.x-.5)))*(1.-smoothstep(.78,1.,uv.y));
  felt+=vec3(.031,.033,.021)*pattern*fade;
  felt+=vec3(.74,.493,.176)*(.38*trim+.58*tick)*(.58+.39*light);
  felt*=.72+.28*smoothstep(-3.,26.,inset);
  if(teaCenter.z>.0){
   vec2 tc=(p-teaCenter.xy)/teaCenter.z;
   float ao=1.-smoothstep(.67,1.04,length(tc));
   float pool=1.-smoothstep(.81,1.37,length(tc-vec2(.08,.09)));
   felt*=1.-.64*ao-.186*pool;
  }
 }
 // Daylight scenes leave the woven markings visible in the side gutters.
 if(daylight>0){
  light=.36*pool+.21*window+.14*broken;
  felt=mix(art,baize,.073)*(.88+.34*light-.38*border);
  felt+=vec3(.036,.043,.01)*window;
  if(teaCenter.z>0.){
   vec2 q=(p-teaCenter.xy)/teaCenter.z;
   if(daylight==1){
    // The paws and the curve of the tail touch the cloth beyond the haunch.
    q=mat2(.993,.12,-.12,.993)*q;
    float body=length((q-vec2(.12,-.19))*vec2(1.03,.98))-.32;
    float cheek=length((q-vec2(-.3,.31))*vec2(.86,1.))-.21;
    float paws=length((q-vec2(-.38,.664))*vec2(.57,1.))-.115;
    float tail=abs(length(q-vec2(.067,-.064))-.72);
    tail+=max(0.,max(-q.y-.29,-q.x-.06));
    float touch=min(min(body,cheek),min(paws*2.,tail*1.47));
    felt*=1.-.58*(1.-smoothstep(.005,.46,touch));
   }else{
    q=mat2(.858,.514,-.514,.858)*q*vec2(.9,2.26);
    felt*=1.-.39*(1.-smoothstep(.39,.85,length(q)));
   }
  }
 }
 // Short fibres lie across the warp. Reduce high frequencies at grazing angles.
 vec2 w=mat2(.89,-.456,.456,.89)*p;
 float focus=1.-smoothstep(.65,2.65,length(fwidth(p)));
 float fleck=hash(floor(w*vec2(.51,1.23)))-.5;
 float thread=hash(floor(w*vec2(.95,.315)))-.5;
 float grain=sin(w.x*1.95+thread)*sin(w.y*2.16+.65*fleck);
 float nap=(.045*fleck+.038*thread+.019*grain)*(.3+.7*focus);
 nap+=(softNoise(w*vec2(.078,.029))-.5)*.015;
 felt+=vec3(nap)*(.61+.68*light)+vec3(.008,.019,.011)*(broken-.5);
 frag=vec4(felt,clamp(light-.12*shade,0.,1.));
}
