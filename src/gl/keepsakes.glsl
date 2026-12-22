float glazeMark(float d,float aa){return 1.-smoothstep(-aa,aa,d);}

vec3 tabbyGlaze(int material,float aa){
 vec3 orange=vec3(1.115,.723,.361),cream=vec3(1.09,1.019,.87);
 vec3 ginger=vec3(.815,.393,.13),cocoa=vec3(.237,.094,.054),pink=vec3(1.08,.449,.328);
 if(material==21){
  float angle=atan(local.y+.064,local.x-.067);
  float band=abs(mod(angle+.143,.551)-.275)-.105;
  vec3 tail=mix(orange,ginger,.92*glazeMark(band,aa));
  return mix(tail,cream,glazeMark(1.306-angle,aa));
 }
 if(material==20){
  if(local.y>.327&&local.x<-.04&&local.z<.318){
   float toe=abs(abs(local.x+(local.x<-.363?.512:.235))-.053);
   return cream*(1.-.155*glazeMark(toe-.008,aa)*smoothstep(.754,.878,local.y));
  }
  vec2 back=local.xy-vec2(.128,-.19);
  float t=atan(back.y,back.x);
  float stripe=min(abs(t+.42),min(abs(t+.963),abs(t+1.536)));
  float taper=.206*smoothstep(.15,.623,length(back));
  float occlusion=smoothstep(.46,.708,length((local.xy-vec2(-.29,.307))*vec2(.91,1.)));
  return mix(orange,ginger,.84*glazeMark((stripe-taper)*.515,aa)*smoothstep(.26,.439,length(back)))*
   (.76+.24*occlusion);
 }
 // Rotate the painted face with the cranium, keeping the ears and stripes
 // anchored to the surface even in the lightweight mesh.
 vec2 p=vec2(local.x+.29,dot(local.yz-vec2(.307,.455),vec2(-.602,.7985)))/.54;
 vec2 q=vec2(abs(p.x),p.y);
 aa*=1.76;
 vec3 base=mix(orange,cream,.28*smoothstep(.04,.48,-q.y));
 float bib=min(length((q-vec2(.29,-.529))*vec2(.798,1.))-.414,
               length((q-vec2(0.,-.301))*vec2(1.04,1.))-.395);
 base=mix(base,cream,glazeMark(bib,aa));
 float stripe=min(length(vec2(q.x,(q.y-.766)*.208))-.084,
                  length(vec2(q.x-.229-.191*(q.y-.56),(q.y-.725)*.223))-.067);
 stripe=min(stripe,length((q-vec2(.89,.12))*vec2(.303,1.))-.052);
 base=mix(base,ginger,glazeMark(stripe,aa));
 float ear=length(vec2(q.x-.719-.39*(q.y-.682),.654*(q.y-.682)));
 base=mix(base,mix(pink,cream,.28),glazeMark(ear-.119,aa));
 float blush=length((q-vec2(.578,-.166))*vec2(.695,1.));
 base=mix(base,pink,.87*(1.-smoothstep(.05,.144,blush)));
 vec2 lid=q-vec2(.407,.022);
 float lash=abs(length(lid-vec2(0.,.108))-.173)-.036;
 base=mix(base,cocoa,glazeMark(max(lash,lid.y-.018),aa*.75));
 float smile=abs(length(q-vec2(.085,-.088))-.082)-.025;
 base=mix(base,cocoa,glazeMark(max(smile,q.y+.09),aa*.7));
 return mix(base,vec3(.657,.214,.109),glazeMark(length(vec2(q.x,(q.y+.078)*1.3))-.06,aa*.75));
}

vec3 regattaGlaze(int material,float aa){
 vec3 navy=vec3(.027,.244,.557),blue=vec3(.052,.557,.951);
 vec3 white=vec3(1.042,1.053,1.013),gold=vec3(1.058,.667,.22),red=vec3(1.13,.225,.11);
 float z=local.z,x=local.x;
 if(material==22){
  float r=length(local.xy*vec2(1.,2.48));
  vec3 body=mix(navy,white,glazeMark(.152-z,aa));
  body=mix(body,blue,glazeMark(abs(z-.318)-.041,aa));
  body=mix(body,gold,glazeMark(.383-z,aa));
  body=mix(body,white,glazeMark(.409-z,aa));
  vec3 deck=vec3(.944,.699,.421)*(.945+.055*cos(local.y*52.));
  return mix(body,deck,glazeMark(r-.846,aa));
 }
 float h=dot(local.yz-vec2(0.,.39),vec2(-.470626,.882333));
 if(material==23){
  if(x<-.116&&h>1.4&&h<1.687)return red;
  return h>1.67?gold:vec3(.635,.342,.145);
 }
 float band=abs(h-.29)-.058;
 float hem=abs(h-.155)-.015;
 if(x>-.073)return mix(blue,white,glazeMark(min(band,hem),aa));
 vec3 sail=mix(white,navy,glazeMark(min(band,hem),aa));
 vec2 badge=vec2(x+.291,h-.666);
 float rope=abs(length(badge)-.077);
 float tabs=glazeMark(min(abs(badge.x),abs(badge.y))-.022,aa);
 return mix(sail,mix(red,white,.83*tabs),glazeMark(rope-.033,aa));
}

vec3 keepsakeFinish(int material,vec3 n,vec3 eye,float lit,float visibility,vec3 reflection,float fresnel,float glint){
 float aa=clamp(.47*length(fwidth(local)),.003,.041);
 vec3 base=material<=21?tabbyGlaze(material,aa):regattaGlaze(material,aa);
 float up=.5+.5*n.z;
 float fill=.493+.342*up+.093*max(dot(eye,n),0.);
 float ao=.67+.33*smoothstep(.0,.24,local.z);
 vec3 light=vec3(fill)+vec3(.29,.255,.219)*lit*visibility+.132*baize*(1.-up);
 float coat=material<=21?.21:material==24?.19:.69;
 return base*light*ao+coat*(.195*reflection+.209*glint*visibility+.119*fresnel);
}
