// Offline material pass, orthographic rounded resin tile under a softbox.
// C++17 + libwebp. No network or runtime dependencies in the browser.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <vector>
#include <string>
#include <stdexcept>
using namespace std;
using byte_t=unsigned char;
extern "C" size_t WebPEncodeRGBA(const byte_t*,int,int,int,float,byte_t**);
extern "C" void WebPFree(void*);
struct V {
 double x,y,z;
 V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
 V operator*(double a)const{return {x*a,y*a,z*a};}
 double dot(V b)const{return x*b.x+y*b.y+z*b.z;}
 V unit()const{return *this*(1/sqrt(dot(*this)+1e-12));}
};
double sat(double a){return clamp(a,0.,1.);}
double fall(double a){return exp(-a*a);}
double soft(double a){a=sat(a);return a*a*(3-2*a);}
V mix(V x,V y,double a){return x+(y-x)*sat(a);}
double rounded(double x,double y){
 return hypot(max(x,0.),max(y,0.))+min(max(x,y),0.);
}
// The large corner radius and smaller rim radius are independent. The face
// also has a shallow crown so that a broad reflection rolls across it.
double tile(V p){
 double xy=rounded(abs(p.x)-31.45,abs(p.y)-42.9)-8.25;
 double crown=.48*(p.x*p.x/1600.+p.y*p.y/2600.);
 return rounded(xy+4.65,abs(p.z)+crown-16.35)-4.65;
}
V normal(V p){
 const V x{.025,0,0}, y{0,.025,0}, z{0,0,.025};
 return V{tile(p+x)-tile(p-x),tile(p+y)-tile(p-y),tile(p+z)-tile(p-z)}.unit();
}
constexpr double s=.338,c=.9411461098;
const V view{0,s,c}, lamp=V{-.46,-.57,.89}.unit();
const V white{255,255,255};
struct Palette {const char* name; V light,edge,glaze,glint;};
const Palette rooms[]={
 {"jade",{255,251,232},{200,167,114},{5,111,82},{89,238,187}},
 {"moon",{248,252,255},{150,176,211},{29,76,154},{113,214,255}},
 {"silk",{255,249,228},{206,155,91},{174,64,15},{255,205,74}}
};
bool trace(double x,double y,const Palette& m,bool back,V& out){
 V p=V{x,c*y,-s*y}+view*44;
 for(int i=0;i<68;i++){
  double d=tile(p);
  if(d<.002)break;
  p=p-view*d;
  if(p.z< -21.02||abs(p.x)>39.71||p.y< -51.16||i==67)return false;
 }
 V n=normal(p);
 double nv=sat(view.dot(n)), key=sat(lamp.dot(n));
 V refl=n*(2*nv)-view;
 // Diffuse wrap and indirect colour from the mat on the underside.
 double face=soft((n.z-.12)/.87);
 double flank=soft((abs(p.x)-31)/9);
 double lum=.943-.029*x/40-.036*y/54-.076*flank-.025*fall((y-37)/13);
 V base=mix(m.edge*.75,m.light,face);
 V body=base*(lum*(.842+.19*key+.055*n.z));
 body=body+mix(m.edge,m.light,.48)*((1-face)*(.085+.29*fall((p.z-6.)/7)+.03*x/40));
 double line=back?6.2:-1.0;
 double enamel=back?soft((p.z-line+.5)/1.4):soft((line-p.z+.5)/1.4);
 V resin=mix(m.glaze*.32,m.glaze,face*.79+.41+.28*key);
 resin=mix(resin,m.glint,.29*fall((p.z-line+(back?-1.8:4))/4)+.23*fall((x+23)/29)*face+.09*face);
 resin=resin*(.92-.19*flank-.09*y/55);
 body=mix(body,resin,enamel);
 body=body*(1-.24*fall((p.z-line)/1.25));
 // A cool rectangular key, a thin warm card on the right, and bounce
 // from the back edge. These depend on the reflection vector, not a border.
 double l=refl.x+.004*x, b=refl.y+.0025*y;
 double sky=fall((l+.19)/.4)*soft((-.31-b-l*.43)/.08)*soft((b+.81)/.14)*sat(refl.z*3);
 double strip=fall((refl.x-.78)/.12)*fall((refl.y+.29)/.49);
 double rim=fall((refl.z-.38)/.22)*sat(-refl.y+.2);
 double kick=fall((refl.z+.52)/.09)*sat(refl.y*3);
 double glint=fall((refl.x+.76)/.14)*fall((refl.z-.52)/.38);
 double front=fall((refl.y-.17)/.18)*sat(refl.z*2);
 double reflection=.67*glint+.43*strip+.72*rim+.46*kick+.31*front+.48*sky;
 body=mix(body,white,reflection*.76);
 body=body+V{32,34,36}*(.31*sky+.77*rim+.4*kick+.5*glint+.28*strip+.26*front);
 // Highlights in the coloured foot pick up the long studio light and mat.
 double under=fall((p.z+9.)/2.4)*(.31+.56*fall((x+26)/8));
 body=mix(body,m.glint,enamel*(under*.49+.27*fall((p.z+2.3)/2.4)));
 body=mix(body,white,enamel*.41*fall((x+35.)/1.45)*fall((p.z+9)/10));
 out=body*(.86+.14*soft(nv/.25));
 return true;
}
void encode(const string& name,int w,int h,const vector<byte_t>& pixels,float quality){
 byte_t* bytes=nullptr;
 size_t n=WebPEncodeRGBA(pixels.data(),w,h,w*4,quality,&bytes);
 if(!n)throw runtime_error("WebP encoding failed");
 FILE* f=fopen((name+".webp").c_str(),"wb");
 if(!f||fwrite(bytes,1,n,f)!=n||fclose(f))throw runtime_error("write failed");
 WebPFree(bytes);
 printf("%s %zu bytes\n",name.c_str(),n);
}
void shell(const Palette& m,bool back){
 const int scale=back?2:4, w=80*scale,h=110*scale;
 vector<byte_t> pixels(w*h*4);
 for(int j=0;j<h;j++)for(int i=0;i<w;i++){
  V sum{}; int hits=0;
  for(double a:{.25,.75})for(double b:{.25,.75}){
   V v;
   if(trace((i+a)/scale-40,(j+b)/scale-55,m,back,v)){sum=sum+v;hits++;}
  }
  if(!hits)continue;
  int k=(i+j*w)*4;
  for(double t:{sum.x,sum.y,sum.z})pixels[k++]=byte_t(clamp(round(t/hits),0.,255.));
  pixels[k]=byte_t(round(255.*hits/4));
 }
 encode(string(m.name)+(back?"-back":""),w,h,pixels,back?91:95);
}
int main(){
 for(auto &theme:rooms){shell(theme,false);shell(theme,true);}
 // Reusable penumbra. Occlusion is tight near the base and widens
 // as the distance to the playing surface increases.
 int w=224,h=300;
 vector<byte_t> pixels(w*h*4);
 for(int j=0;j<h;j++)for(int i=0;i<w;i++){
  double x=(i+.5)/2-56,y=(j+.5)/2-69;
  auto mask=[&](double dx,double dy,double blur){
    double d=rounded(abs(x-dx)-29,abs(y-dy)-36)-9;
    return .5*erfc(d/blur);
  };
  double a=1-(1-.78*mask(0,13,2.5))*(1-.6*mask(3,16,6.5))*(1-.28*mask(4,17,11));
  int k=(i+j*w)*4;
  pixels[k+1]=6; pixels[k+2]=17; pixels[k+3]=byte_t(round(a*255));
 }
 encode("shadow",w,h,pixels,90);
}
