#version 300 es
precision highp float;
in vec3 world;
uniform vec2 size;
uniform sampler2D cloth;
uniform vec3 baize;
uniform bool hasArt;
out vec4 frag;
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
void main(){
 vec2 uv=vec2(gl_FragCoord.x/size.x,1.-gl_FragCoord.y/size.y);
 vec2 p=world.xy;
 vec2 warp=vec2(uv.x+(.5-uv.x)*(.16*uv.y),uv.y);
 vec3 art=hasArt?texture(cloth,warp).rgb:baize;
 bool moon=baize.b>.3,silk=baize.r>.3;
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
 if(!moon&&!silk&&uv.x<.375&&uv.y<.56)
  shade=canopy(uv+vec2(.008,.013)*soft);
 float light=.46*pool+.55*window*(1.-.96*shade)+.1*soft;
 float border=dot(uv-.5,uv-.5);
 vec3 felt=mix(art,baize,.21)*(.88+.43*light-.85*border);
 felt+=tint*(.025*pool+.114*window*(1.-.94*shade));
 felt+=vec3(.035,.065,.091)*smoothstep(.5,1.,uv.x)*(.3+.7*soft);
 felt*=1.-.24*shade;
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
