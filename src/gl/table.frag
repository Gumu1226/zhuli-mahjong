#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 world,local,N,lightPos;
flat in vec4 detail;
flat in vec3 keyLocal;
flat in float face;
uniform sampler2D atlas,litCloth;
uniform sampler2DShadow depthMap;
uniform int shadowTaps,daylight;
uniform vec4 camera;
uniform vec3 lacquer,baize;
uniform vec2 size;
out vec4 frag;
float sq(float x){return x*x;}
float shadow(float r,float bias){
 vec3 q=lightPos*.5+.5;
 q.z-=bias;
 if(max(abs(lightPos.x),abs(lightPos.y))>.99)return 1.;
 if(shadowTaps==1)return texture(depthMap,q);
 vec2 a=vec2(r*.87,r*.34),b=vec2(-a.y,a.x);
 float s=texture(depthMap,q+vec3(a,0))+texture(depthMap,q-vec3(a,0));
 if(shadowTaps==2)return s*.5;
 s+=texture(depthMap,q+vec3(b,0))+texture(depthMap,q-vec3(b,0));
 if(shadowTaps==4)return s*.25;
 vec2 c=(a+b)*.43,d=(a-b)*.43;
 return .125*(s+texture(depthMap,q+vec3(c,0))+texture(depthMap,q-vec3(c,0))
             +texture(depthMap,q+vec3(d,0))+texture(depthMap,q-vec3(d,0)));
}
float box(vec2 p,vec2 halfSize,float r){
 vec2 v=abs(p)-halfSize+r;
 return length(max(v,vec2(0)))+min(max(v.x,v.y),0.)-r;
}
// Soft window panes and a cool, narrow reflector across the opposite edge.
vec3 studio(vec3 r){
 vec2 uv=mat2(.973,-.23,.23,.973)*r.xy;
 float rect=box(uv-vec2(-.33,-.195),vec2(.244,.168),.015);
 float a=(1.-smoothstep(-.04,.045,rect))*(.42+.58*smoothstep(.0,.036,abs(uv.x+.35)));
 float b=1.-smoothstep(-.015,.06,box(uv-vec2(.65,-.14),vec2(.047,.43),.025));
 float c=1.-smoothstep(.0,.12,abs(r.z-.26));
 return (vec3(1.,.928,.784)*a+vec3(.58,.87,1.)*b)*smoothstep(.0,.42,r.z)+vec3(.49,.68,.86)*c*.42;
}
#include "porcelain.glsl"
#include "koi.glsl"
#include "lantern.glsl"
#include "keepsakes.glsl"
void main(){
 vec2 uv=gl_FragCoord.xy/size;
 int material=int(detail.x);
 if(material==4){
  float sd=box(local.xy,detail.yz,.11);
  float alpha=(1.-smoothstep(-.21,.49,sd))*.38+(1.-smoothstep(-.14,.13,sd))*.40;
  frag=vec4(.009,.013,.027,alpha*detail.w);
  return;
 }
 vec4 ambient=texture(litCloth,uv);
 if(material==1){
  float light=shadow(.00146,.00043);
  frag=vec4(ambient.rgb*(.68+.32*light),1.);
  return;
 }
 vec3 n=normalize(N);
 vec3 eye=normalize(vec3(0.,camera.x*camera.z,camera.x*camera.y)-world);
 vec3 sun=normalize(vec3(-.64,-.48,1.));
 float lit=max(0.,dot(n,sun));
 float visibility=shadow(.00068,.0019+.0029*(1.-lit));
 vec3 reflection=studio(reflect(-eye,n));
 float fresnel=pow(clamp(1.-dot(n,eye),0.,1.),3.);
 float glint=pow(max(0.,dot(n,normalize(eye+sun))),94.);
 if(material>=5&&material<=8){
  frag=vec4(porcelain(material,n,eye,lit,visibility,reflection,fresnel,glint),1.);
  return;
 }
 if(material>=9&&material<15){
  frag=vec4(koiFinish(material,n,eye,lit,visibility,reflection,fresnel,glint),1.);
  return;
 }
 if(material>=19){
  frag=vec4(keepsakeFinish(material,n,eye,lit,visibility,reflection,fresnel,glint),1.);
  return;
 }
 if(material>=15){
  frag=vec4(lanternFinish(material,n,eye,lit,visibility,reflection,fresnel,glint),1.);
  return;
 }
 if(material==2||material==3){
  float x=local.x,y=local.y;
  float water=x*.335+.77*sin(.012*y)+.24*sin(.025*y+x*.56)+.15*cos(.029*y+x*.25);
  float silk=.745+.124*sin(water)+.073*sin(water*4.46)+.068*cos(water*7.36);
  vec3 walnut=vec3(.359,.158,.076)*silk+vec3(.041,.021,.025);
  float moulding=abs(abs(x)-20.);
  walnut*=.76+.24*smoothstep(0.,2.,moulding);
  float rim=exp(-sq((moulding-2.)*.96));
  float ridge=smoothstep(17.,28.,abs(x));
  float cut=abs(fract((y+10.)/43.)-.5);
  float setting=max(abs(x)/9.,cut*4.78);
  float diamond=abs(abs(x)/6.9+cut*6.23-1.);
  float knot=(1.-smoothstep(.05,.22,diamond))+.45*(1.-smoothstep(.35,.6,setting));
  vec3 gold=vec3(.965,.687,.328)*(.81+.13*sin(y*.039)+.22*ridge);
  float pane=1.-smoothstep(.035,.14,abs(uv.y-.89-.008*sin(water)));
  vec3 base=material==3?gold:mix(walnut,gold,.55*knot)+(.065*rim+.019*ridge);
  vec3 gleam=.22*reflection+.41*glint+.18*fresnel+pane*(.059+.02*silk);
  if(daylight>0){
   vec3 rimColor=daylight==1?vec3(1.,.88,.648):vec3(.946,.978,1.);
   vec3 body=daylight==1?vec3(.82,.46,.235):vec3(.046,.34,.53);
   base=material==3?rimColor:body*(.67+.32*silk)+.072*ridge;
   base=mix(base,rimColor,.15*rim);
   gleam*=.73;
  }else if(baize.b>.3){
   float cloud=.8+.14*sin(.071*y+.81*sin(.017*y))+.075*sin(.53*x+.081*y);
   vec3 inlay=vec3(.622,.876,.977)*cloud;
   vec3 ebony=vec3(.037,.098,.174)*(.71+silk*.35)+.018*ridge+vec3(.062,.16,.242)*rim;
   base=material==3?inlay:mix(ebony,inlay,.68*knot);
   gleam+=vec3(.011,.041,.09)*pane;
  }else if(baize.r>.3){
   walnut=vec3(.436,.079,.047)*silk+vec3(.076,.017,.017);
   base=material==3?gold:mix(walnut,gold,.8*knot)+.062*rim;
   gleam+=vec3(.108,.056,.015)*smoothstep(.57,.98,uv.y);
  }
  frag=vec4(base*(.44+.75*lit*visibility)+gleam*vec3(1.,.84,.66),1.);
  return;
 }
 float layer=1.-smoothstep(-.128,-.095,local.z);
 float top=smoothstep(.29,.349,abs(local.z));
 float edge=-box(local.xy,vec2(.5,.65),.132);
 float thin=1.-smoothstep(0.,.164,edge);
 vec2 tc=vec2(local.x,local.y/1.3)+.5;
 float cell=local.z<0.||face<0.?27.+float(daylight):face;
 vec2 st=(vec2(mod(cell,8.),floor(cell/8.))+tc)/vec2(8.,4.);
 // Neighbouring coverage defines the slope of the two milled walls.
 // The light is expressed in tile coordinates, so the rim swaps sides on a turn.
 vec2 du=vec2(.00152,0.),dv=vec2(0.,.00236);
 vec4 paint=texture(atlas,st,-.52);
 vec2 slope=vec2(texture(atlas,st+du).a-texture(atlas,st-du).a,
                 texture(atlas,st+dv).a-texture(atlas,st-dv).a);
 float relief=dot(slope,keyLocal.xy)*top;
 float coverage=smoothstep(.022,.978,paint.a)*top;
 vec3 ink=cell<26.5?paint.rgb:daylight>0?vec3(1.,.965,.825):vec3(.998,.809,.425);
 float faceLight=.948+.053*tc.x-.109*tc.y+.046*ambient.a;
 vec3 bone=vec3(1.,.984,.943)*faceLight;
 vec3 back=lacquer*(.72+.12*tc.x+.16*tc.y+.13*thin);
 vec3 base=mix(bone,back,layer);
 base*=1.-.27*exp(-sq((local.z+.114)*70.));
 base+=.18*layer*exp(-sq((local.z+.16)*48.));
 base=mix(base,ink,coverage);
 if(detail.y>.5){
  float lip=smoothstep(.03,.045,edge)*(1.-smoothstep(.067,.082,edge));
  float line=max(lip,1.-smoothstep(-.015,.013,.79-local.x+local.y));
  base=mix(base,detail.y>1.5?vec3(1.,.71,.085):vec3(1.,.35,.024),line*smoothstep(.302,.34,local.z));
 }
 // Approximate transport through the thin lip and the coloured second pour.
 // The body stays opaque so a concealed tile never shows its pigment.
 float upper=clamp(.5+.5*n.z,0.,1.);
 float side=1.-top;
 float ao=.69+.31*smoothstep(0.,.47,detail.w+local.z);
 vec3 bounce=baize*.21+lacquer*.078;
 vec3 fill=mix(vec3(.224,.235,.281)+bounce,vec3(.649,.68,.722),upper);
 float soft=.22*(1.-lit)*smoothstep(-.34,.56,n.z);
 vec3 color=base*(fill+vec3(.4,.357,.294)*(lit*visibility+soft));
 color*=ao*(.963+.092*ambient.a);
 float seam=1.-smoothstep(-.12,.155,local.z);
 vec3 transmitted=mix(vec3(1.,.788,.417),lacquer,.93*seam);
 color+=side*(1.-layer)*(.042+.168*seam)*transmitted;
 color+=vec3(.98,.767,.48)*thin*.112*(1.-layer)*(1.-coverage);
 color+=lacquer*layer*(.09*thin+.082*side);
 float corners=smoothstep(.29,.49,abs(local.x));
 color+=side*(1.-layer)*(.104*corners-.093*seam+.057*local.z);
 // Curvature, internal edge and the polished clear coat have different falloff.
 float bead=exp(-sq((edge-.072)*63.));
 float bevel=exp(-sq((edge-.036)*61.));
 float coat=(.254+.39*side+.44*layer)*(1.-.77*coverage);
 float pane=tc.y+.38*tc.x-.417+.54*eye.x-.24*n.y;
 float streak=(1.-smoothstep(.059,.117,abs(pane)))+.55*exp(-sq((pane+.152)*36.));
 color+=(.47*reflection+.26*glint*visibility+.35*fresnel)*coat;
 color+=vec3(.862,.93,1.)*(.055*streak+.060*exp(-sq((pane-.56)*7.)))*top*(1.-.34*coverage);
 color+=(vec3(1.,.976,.88)*bead*.146-vec3(.175,.157,.136)*bevel)*top;
 color+=vec3(1.,.971,.875)*(.35*relief-.096*dot(slope,slope)*top);
 color+=vec3(.147,.11,.033)*max(detail.z,0.);
 if(daylight==0&&baize.b>.3)color+=vec3(.004,.035,.062)*(.37*thin+side+.35*layer);
 if(baize.r>.3)color+=vec3(.053,.019,.003)*(.31*thin+side+.44*layer);
 color*=detail.z<-.5?.59:1.;
 vec3 over=max(color-.881,vec3(0.));
 color=min(color,vec3(.881))+.119*(1.-exp(-over*8.4));
 frag=vec4(color,1.);
}
