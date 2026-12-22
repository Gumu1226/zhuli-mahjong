vec3 porcelain(int material,vec3 n,vec3 eye,float lit,float visibility,vec3 reflection,float fresnel,float glint){
 vec2 p=local.xy;
 float r=length(p),z=local.z;
 float direct=lit*visibility;
 vec3 white=vec3(1.,.968,.871);
 if(material==6){
  // Both gilded lips follow the curvature of the turned clay.
  vec3 ray=reflect(-eye,n);
  float band=1.-smoothstep(.04,.36,abs(ray.z-.58));
  vec3 brass=vec3(.96,.606,.206)*(.55+.43*direct+.19*band);
  return brass+vec3(1.,.87,.59)*(.46*reflection+.31*glint*visibility+.22*fresnel+.15*band);
 }
 if(material==8){
  float tilt=dot(n.xy,vec2(.8,-.6));
  vec3 jade=mix(vec3(.115,.212,.047),vec3(.52,.615,.132),smoothstep(-.26,.32,tilt));
  float vein=1.-smoothstep(.626,.63,z);
  return jade*(.65+.4*direct)+.14*reflection+.13*glint*white+.09*vein*vec3(.9,1.,.48);
 }
 if(material==7){
  // Light travels through less tea at the sides. The curved meniscus catches
  // a narrow line of sky above a darker band where the bowl meets the brew.
  float through=dot(p,-keyLocal.xy);
  float shallow=smoothstep(.12,.617,r);
  vec3 liquor=mix(vec3(.474,.192,.021),vec3(.996,.692,.176),.19+.57*shallow+.49*through);
  liquor*=.71+.29*visibility+.14*through;
  liquor+=vec3(.124,.092,.026)*exp(-sq((r-.493)*13.))*(.6+through);
  liquor*=1.-.45*smoothstep(.53,.63,r);
  float lip=smoothstep(.04,.42,length(n.xy));
  // A broken reflection of the high window on the otherwise flat surface.
  vec2 pane=mat2(.94,-.34,.34,.94)*p+.24*eye.xy;
  float line=pane.y+.177-.25*pane.x*pane.x;
  float frame=smoothstep(-.46,-.31,pane.x)*(1.-smoothstep(.17,.32,pane.x));
  frame*=smoothstep(.008,.037,abs(pane.x+.16));
  float light=frame*(.31*(1.-smoothstep(.02,.074,abs(line)))+
                     .14*(1.-smoothstep(.002,.022,abs(line-.095))));
  return liquor+(.15+lip*.44)*reflection+white*(light+.23*glint*visibility+.24*lip+.25*fresnel);
 }
 // Pools of blue-green glaze deepen on the lower wall. Vary the flow in
 // object space so highlights can move over it without the pigment sliding.
 float flow=sin(13.*p.x-7.*p.y+3.*z)+.63*sin(25.*p.y+9.*p.x-6.*z);
 float streak=sin(42.*p.x+26.*p.y+flow+3.*z);
 float tide=z+.025*flow+.013*streak;
 float saucer=step(z,.31*r);
 float milk=mix(smoothstep(.31,.74,tide),.64+.28*smoothstep(.62,.99,r),saucer);
 vec3 glaze=mix(vec3(.125,.426,.413),vec3(.894,.985,.932),milk);
 glaze+=vec3(.041,.026,.017)*(flow+.46*streak)*(1.-milk);
 float well=smoothstep(.07,.32,n.z)*smoothstep(.56,.68,z);
 glaze=mix(glaze,vec3(.999,.923,.736),.6*well);
 glaze-=vec3(.12,.07,.046)*saucer*exp(-sq((r-.918)*59.));
 float ambient=mix(.68+.27*n.z,.46+.31*smoothstep(.4,.91,r),saucer);
 vec3 color=glaze*(vec3(.93,.991,1.)*ambient+vec3(.36,.31,.24)*direct);
 color+=baize*.12*(1.-n.z)*(.72-.42*milk);
 // On the downward-sloping wall the glaze catches lower, narrow reflectors.
 float stripe=n.x+.38-.26*eye.x;
 float shine=.24*exp(-sq(stripe*13.))+.12*exp(-sq((stripe+.14)*25.));
 shine+=.1*exp(-sq((stripe-1.03)*16.));
 shine*=smoothstep(.34,.73,z)*(1.-smoothstep(-.09,.05,n.z));
 color+=.38*reflection+white*(.26*glint*visibility+.17*fresnel+shine);
 vec3 over=max(color-.78,vec3(0.));
 return min(color,vec3(.78))+.22*over/(.22+over);
}
