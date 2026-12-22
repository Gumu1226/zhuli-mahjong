float koiSpot(vec2 p,vec2 center,vec2 radius){
 return (length((p-center)/radius)-1.)*min(radius.x,radius.y);
}

// Recover length along the body and distance around the flank. The two
// projections track the same swept elliptical sections at either mesh LOD.
vec2 koiFlank(vec3 p){
 float s=p.x;
 for(int i=0;i<2;i++){
  float a=4.*(s+.33),slope=-.62*sin(a);
  s+=(p.x-s+slope*(p.y-.155*cos(a)))/(1.+slope*slope);
 }
 float a=4.*(s+.33),slope=-.62*sin(a);
 float v=dot(vec2(p.x-s,p.y-.155*cos(a)),normalize(vec2(-slope,1.)));
 return vec2(s,atan(v,max(.002,p.z-.188))*mix(.162,.063,smoothstep(-.12,.43,s)));
}

vec3 koiFinish(int material,vec3 n,vec3 eye,float lit,float visibility,vec3 reflection,float fresnel,float glint){
 vec3 ivory=vec3(1.,.976,.9),sky=vec3(.69,.895,1.);
 float direct=lit*(.46+.54*visibility),gold=step(.5,detail.y);
 float up=.5+.5*n.z;
 vec3 fill=mix(vec3(.18,.297,.375),vec3(.706,.782,.807),up*up);
 vec3 light=fill+vec3(.47,.379,.261)*direct;
 vec3 shine=.22*reflection+sky*(.13*fresnel+.28*glint);
 if(material>=12){
  if(material==14)return vec3(.98,1.,1.);
  if(material==13)return vec3(.025,.035,.059)+.22*reflection+.47*glint;
  // Warm lip and barbels, a brighter metallic ring around each pupil.
  float iris=smoothstep(.207,.24,local.z);
  vec3 rim=mix(vec3(1.,.676,.477),vec3(1.,.765,.256),iris);
  return rim*(.38+.67*light)+shine;
 }
 if(material>=10){
  // Light passes through the membranes between the raised fin rays.
  // At the dorsal crest the opaque body is immediately underneath.
  float ridge=material==11?1.:0.;
  float dorsal=smoothstep(.248,.304,local.z);
  float tail=smoothstep(.406,.53,local.x);
  float root=tail*(1.-smoothstep(.046,.285,length(local.xy-vec2(.446,-.153))));
  float wash=.18+.37*root+.15*ridge+.21*dorsal;
  vec3 blush=mix(vec3(1.,.478,.249),vec3(1.,.763,.274),gold);
  vec3 fin=mix(vec3(.884,.966,1.),blush,wash);
  fin*=.59+.39*light;
  fin+=shine*.39+ridge*vec3(.078,.066,.043);
  vec3 water=texture(litCloth,gl_FragCoord.xy/size).rgb;
  return mix(water,fin,mix(.45+.29*ridge+.18*root,.94,dorsal));
 }

 vec2 p=koiFlank(local);
 float s=p.x,v=p.y;
 float pixel=clamp(.52*length(fwidth(local)),.003,.026);
 // Scalloped rows, staggered by half a scale. Fade before the individual
 // crescents become smaller than a pixel on a narrow phone display.
 vec2 cell=p/vec2(.05,.043);
 float row=floor(cell.y+.5),across=cell.y-row;
 float phase=cell.x+.5*mod(row,2.)+1.47*sq(across);
 float lip=fract(phase+.5)-.5;
 float scaleMask=(1.-smoothstep(.006,.019,pixel))*smoothstep(-.625,-.545,s);
 float edge=1.-smoothstep(.013,.079+pixel*6.,abs(lip));
 float flash=exp(-sq((lip+.151)*8.))*(1.-3.5*sq(across));
 float fleck=.5+.5*cos(9.345*floor(phase+.5)+6.86*row);

 // Broken vermilion saddles and smaller sumi islands. The secondary koi
 // has a warmer metallic ground and its own pattern, mirrored across the back.
 vec2 q=vec2(s,mix(v,-v,gold));
 float wave=.009*sin(52.*q.x+32.*q.y)+.008*cos(67.*q.y-23.*q.x);
 wave+=.004*sin(121.*q.x+89.*q.y)+.005*scaleMask*(fleck-.5);
 float red=koiSpot(q,vec2(-.757,.009),vec2(.121,.112));
 red=min(red,koiSpot(q,vec2(-.404,-.072),vec2(.164,.182)));
 red=min(red,koiSpot(q,vec2(-.282,.078),vec2(.125,.128)));
 red=min(red,koiSpot(q,vec2(.027,.074),vec2(.118,.16)));
 red=min(red,koiSpot(q,vec2(.313,-.04),vec2(.101,.103)));
 float sumi=koiSpot(q,vec2(-.473,.138),vec2(.053,.063));
 sumi=min(sumi,koiSpot(q,vec2(-.106,-.093),vec2(.068,.06)));
 sumi=min(sumi,koiSpot(q,vec2(.188,.058),vec2(.039,.047)));
 float scarlet=1.-smoothstep(-pixel,pixel,red+wave-gold*.028);
 float black=(1.-smoothstep(-pixel,pixel,sumi-wave))*(1.-.88*gold);
 vec3 flame=mix(vec3(1.,.209,.058),vec3(1.,.642,.101),gold);
 flame+=vec3(.045,.119,.017)*smoothstep(-.092,.001,red+wave);
 vec3 color=mix(ivory,flame,scarlet);
 color=mix(color,vec3(.043,.059,.085),black);
 color*=light;
 // Gill cover sweeps forward at the cheek. Keep the forehead smooth.
 float gill=s+.565+2.04*sq(abs(v)-.114);
 float cheek=smoothstep(.046,.135,abs(v));
 color*=1.-.34*cheek*exp(-sq(gill/(.006+pixel)));
 color+=ivory*.128*cheek*exp(-sq((gill+.016)/(.006+pixel)));
 color*=1.-scaleMask*edge*.203;
 color+=sky*scaleMask*(.116*flash+.053*fleck)*(.41+.59*direct);
 float satin=pow(max(dot(n,eye),0.),4.);
 color+=shine+sky*(.048*satin+.047*up);
 vec3 over=max(color-.856,vec3(0.));
 return min(color,vec3(.856))+.144*over/(over+.144);
}
