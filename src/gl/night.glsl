// Frequency-limited folds of light over blue satin. This pass runs when
// the cloth changes, independent of the number of tiles and shadow samples.
float caustic(vec2 p){
 vec2 q=p*.031;
 q+=.75*vec2(cos(.78*q.y+sin(q.x)),sin(.48*q.x+.66*q.y));
 float beam=sin(.78*q.x+.34*q.y)+.73*sin(q.y-.13*q.x)+.46*cos(q.y+.83*q.x);
 float spread=max(fwidth(beam),.012);
 return 1.-smoothstep(.006,.032+spread*1.12,abs(beam));
}
float moonGlow(vec2 p,vec2 uv){
 vec2 s=(uv-vec2(.23,.164))*vec2(1.58,.88);
 float wave=sin(p.y*.027+.42*cos(p.x*.017-.79*p.y*.03));
 return exp(-dot(s,s)*5.6)*(.6+.29*wave+.11*cos(.013*p.x+.012*p.y));
}
float brocade(vec2 p){
 // Eight split petals interleave at the corners of the repeating cell.
 vec2 q=fract(p/124.+.5)-.5;
 float d=length(q);
 float a=atan(q.y,q.x);
 float petal=sin(4.*a);
 float flower=abs(d-.204-.121*abs(petal));
 float edge=abs(max(abs(q.x),abs(q.y))+.413*min(abs(q.x),abs(q.y))-.512);
 float w=max(.012,fwidth(d));
 return (1.-smoothstep(.0,w,flower))*.81+
    (1.-smoothstep(.004,w+.006,edge))*.69+
    (1.-smoothstep(.004,w+.006,abs(d-.069)))*.92;
}
vec3 moonPool(vec3 felt,vec2 p,vec2 uv,float soft,float border,float inset){
 float rim=smoothstep(.23,.5,abs(uv.x-.5));
 float arc=caustic(p)*(.12+.84*rim)*(1.-smoothstep(.58,1.,uv.y));
 float fan=moonGlow(p,uv);
 float bounce=1.-smoothstep(.0,.24,length((uv-vec2(.87,.27))*vec2(1.52,.91)));
 vec3 color=mix(felt*vec3(.76,1.04,.98),vec3(.023,.084,.219),.13+.13*border);
 color+=vec3(.052,.147,.149)*fan+vec3(.083,.127,.184)*arc;
 color+=vec3(.061,.105,.187)*bounce*(.46+.54*soft);
 float foam=1.-smoothstep(.0,.022,abs(fract((inset+6.*sin(p.y*.034))/37.)-.5));
 color+=vec3(.126,.192,.196)*foam*(1.-smoothstep(2.,98.,inset));
 float trim=1.-smoothstep(.47,1.7,min(abs(inset-12.),abs(inset-17.)));
 return color*(.68+.32*smoothstep(-1.,23.,inset))+vec3(.15,.23,.274)*trim;
}
vec3 redSilk(vec3 felt,vec2 p,vec2 uv,float soft,float border,float inset){
 float rim=smoothstep(.16,.5,abs(uv.x-.5));
 float fold=sin(.0031*p.y+.017*p.x+.62*sin(.013*p.y)+.83*soft);
 float threads=brocade(mat2(.957,.29,-.29,.957)*p);
 float sash=1.-smoothstep(.0,.26,abs(uv.x-.76+.24*uv.y));
 vec3 gold=vec3(.989,.62,.237);
 vec3 color=mix(felt*vec3(1.052,.88,1.03),vec3(.275,.025,.065),.12+.13*border);
 color+=gold*(.014+rim*.051)*threads+vec3(.043,.014,.018)*fold*(.26+.74*rim);
 color+=vec3(.113,.038,.014)*sash*(.47+.48*soft);
 float keyline=1.-smoothstep(.65,1.84,min(abs(inset-12.),abs(inset-29.)));
 float lozenge=abs(abs(inset-20.5)+abs(mod(p.y-11.,30.)-15.)*.68-6.);
 keyline+=1.-smoothstep(.21,1.68,lozenge);
 color=color*(.64+.36*smoothstep(-4.,34.,inset))+gold*.32*keyline;
 if(teaCenter.z>0.){
  // The raised silk throws a soft amber pool onto the cloth. Leave the
  // metal foot dark where it touches the surface.
  vec2 v=(p-teaCenter.xy)/teaCenter.z;
  float d=length(v);
  float pool=exp(-.185*d*d);
  color+=vec3(.429,.174,.039)*pool*(.92+.075*cos(8.*atan(v.y,v.x)));
  color*=.47+.53*smoothstep(.49,.98,d);
 }
 return color;
}
