vec3 lanternFinish(int material,vec3 n,vec3 eye,float lit,float visibility,vec3 reflection,float fresnel,float glint){
 float r=length(local.xy),z=local.z;
 float direct=lit*visibility;
 vec3 ray=reflect(-eye,n);
 float stripe=exp(-sq((ray.z-.54)*6.))+.46*exp(-sq((ray.x+.48)*10.));
 vec3 warm=vec3(1.,.79,.45);
 vec3 gold=vec3(.94,.548,.163)*(.49+.49*direct+.16*n.z+.21*stripe);
 gold+=warm*(reflection*.53+.39*glint*visibility+.19*stripe+.21*fresnel);
 // Warm bounce from the shade on the underside of the rim and the handle.
 gold+=vec3(.23,.059,.009)*max(-n.z,0.);
 if(material==16)return gold;
 vec3 wood=vec3(.244,.046,.032)*(.61+.64*direct+.32*n.z);
 wood+=warm*(.21*reflection+.21*glint*visibility+.12*fresnel+.088*stripe);
 if(material==17)return wood;

 // Fold the azimuth into eight panels. The angle seam is at a panel centre.
 float a=atan(local.y,local.x);
 float u=abs(fract(a*1.273239545+.5)-.5)*2.;
 float pixel=clamp(length(fwidth(local)),.002,.10);
 if(material==18){
  // Petal-shaped openings in the dark lid reveal the diffuser underneath.
  float petal=length(vec2((r-.27)*.82,.115*u));
  float inset=1.-smoothstep(.047,.047+pixel,petal);
  float light=1.-smoothstep(.025,.025+pixel,petal);
  return mix(mix(wood,gold,inset),vec3(1.,.48,.112),light);
 }

 float facing=clamp(dot(n,eye),0.,1.);
 float middle=1.-u*u;
 float glow=exp(-sq((z-1.07)*1.95))*(.18+.82*middle)*(.46+.54*facing);
 vec3 silk=mix(vec3(.562,.017,.045),vec3(1.24,.20,.034),glow);
 silk+=vec3(.22,.64,.24)*glow*glow;
 silk*=.71+.29*smoothstep(.0,.77,facing);
 // A woven lozenge repeat under fine horizontal silk threads. Fade the
 // smaller frequencies first as an entire panel contracts to a few pixels.
 float yarn=cos(142.*z+.55*middle)*(1.-smoothstep(.009,.043,pixel));
 float weave=cos(24.*a)*cos(23.*z)*(1.-smoothstep(.033,.095,pixel));
 silk*=1.+.039*yarn+.08*weave+.057*direct;
 silk+=warm*(.041*reflection+.036*glint*visibility);

 // Double-lobed ruyi border following the curved shoulders of the shade.
 float hem=.726-abs(z-.97)+.53*(r-.456);
 float scallop=hem-.29-.074*cos(3.141593*u)-.053*cos(9.424778*u);
 float band=1.-smoothstep(-pixel,pixel,scallop);
 silk=mix(silk,vec3(.426,.012,.042)+.32*silk,.81*band);
 float line=1.-smoothstep(.009,.009+pixel,abs(scallop));
 float bead=length(vec2(.32*u,hem-.259));
 line=max(line,1.-smoothstep(.028,.028+pixel,bead));
 // Recessed seams carry a thin couched gold cord above a dark backing.
 float dist=(1.-u)*.392699*r;
 silk*=.78+.22*smoothstep(.012,.055+pixel,dist);
 float cord=1.-smoothstep(.004,.004+pixel,dist);
 vec3 thread=gold*.83+vec3(.254,.12,.027)+.12*glow*warm;
 return mix(silk,thread,max(line,.88*cord));
}
