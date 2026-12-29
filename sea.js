/* sea.js: everything outside the boat, drawn with WebGL2.
   Directions are (east, north, up). Distances in the shaders are metres. */
(function () {
'use strict';
const { W, H, STEP, NX, NY, M, D2R, E, LIGHTS, PIERS, PLACES, hash, fbm } = window.World;
const TALL = 1.4;            // land drawn a little taller than life
const LAT = 58.2 * D2R;

/* ---------- shaders ---------- */
const COMMON = `#version 300 es
precision highp float; precision highp int;
uniform vec3 uF, uR, uU; uniform vec2 uTan; uniform vec2 uRes;
uniform float uTime, uExp, uVis, uDusk, uDay, uLit, uSunny; uniform vec3 uMoon, uSun, uKC; uniform vec4 uAir;   /* uAir: how broken the cloud is (higher is clearer), how far it has drifted, how thick it is, how high the waves are.  uLit: how much light the moon is giving, 0 to 1 */
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float a=.5,r=0.; for(int i=0;i<5;i++){ r+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return r; }
/* the sky without stars: moonlight, the last of dusk in the south-west, haze */
vec3 skyAt(vec3 d){
  float u=max(d.z,0.), m=max(dot(d,uMoon),0.);
  vec3 c=mix(vec3(.0165,.0320,.0500),vec3(.0026,.0066,.0185),1.-exp(-u*3.6))*(.50+.50*uLit);
  float sw=max(dot(normalize(d.xy+1e-5),normalize(uSun.xy+1e-5)),0.);
  c+=uDusk*(vec3(.085,.052,.034)*exp(-u*17.)+vec3(.014,.035,.044)*exp(-u*5.))*pow(sw,2.6);
  if(uDay>.001){ /* daybreak: cold blue overhead, and warm low down where the sun's coming up */
    c+=uDay*(mix(vec3(.17,.215,.275),vec3(.040,.078,.155),1.-exp(-u*3.2))+vec3(.62,.27,.095)*exp(-u*8.)*pow(sw,3.4)+vec3(.13,.060,.055)*exp(-u*3.)*pow(sw,1.4))*(1.-.45*uSunny); }
  if(uSunny>.001) c+=uSunny*(mix(vec3(.46,.56,.64),vec3(.060,.165,.40),1.-exp(-u*2.7))+vec3(.34,.24,.13)*exp(-u*4.5)*pow(sw,2.4));
  c+=uLit*uKC*vec3(.42,.50,.58)*(.17*pow(m,900.)+.060*pow(m,70.)+.034*pow(m,10.)+.011*pow(m,2.5));
  float haze=clamp(1.25-uVis,0.,1.);
  c=mix(c,vec3(.040,.054,.066)*(.38+.62*uLit)*(1.+2.2*uLit*pow(m,6.))+uDay*vec3(.17,.19,.215)+uSunny*(vec3(.40,.44,.47)+vec3(.16,.11,.05)*pow(sw,3.)),haze*exp(-u*3.2)*.85);
  return c;
}
/* the light of the sky at daybreak, on a surface that faces n */
#define DAYS(n) (uDay*(vec3(.125,.150,.195)*(.6+.4*(n).z)+vec3(.20,.10,.05)*max(dot(n,normalize(vec3(uSun.xy,.12))),0.))+uSunny*(vec3(.24,.33,.46)*(.55+.45*(n).z)+vec3(.075,.070,.055)*(.5-.5*(n).z)))
vec3 tone(vec3 c){ c=1.-exp(-c*(.35+.65*uExp)*2.1); c=pow(c,vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.42); return max(mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.16),0.); }
`;
const DITHER = `vec3 dither(vec3 c){ return c+(h21(gl_FragCoord.xy+fract(uTime)*61.)-.5)/200.; }
`;
/* waves: length in metres, heading, steepness */
const WAVES = [[34, 38, .034], [21, 61, .040], [14, 22, .046], [9.2, 74, .050], [6.1, 44, .055], [4.1, 8, .055], [2.8, 88, .055], [1.9, 30, .055], [1.25, 63, .055], [.82, 110, .05], [.55, 15, .05], [.36, 52, .05]];
const waveGLSL = WAVES.map(([l, a, s]) => { const k = 2 * Math.PI / l; return `wave(vec2(${Math.sin(a * D2R).toFixed(4)},${Math.cos(a * D2R).toFixed(4)}),${k.toFixed(4)},${Math.sqrt(9.81 * k).toFixed(4)},${s.toFixed(3)});`; }).join('\n  ');

const FULL_VS = `#version 300 es
in vec2 p; out vec2 v; void main(){ v=p; gl_Position=vec4(p,0,1); }`;
const FULL_FS = COMMON + DITHER + `
in vec2 v; out vec4 o;
uniform vec3 uGP, uGC;   /* the Milky Way: its pole, and its middle */
uniform float uEye; uniform vec2 uOff; uniform float uGleam; uniform int uN; uniform vec3 uLP[8]; uniform vec3 uLC[8];
vec2 S; float V2; vec2 P, vd; float fr, fl, gA, gB;
void wave(vec2 d,float k,float w,float a){
  float c=dot(d,vd); float fp=sqrt(c*c*fr*fr+(1.-c*c)*fl*fl);
  float g=exp(-pow(k*fp*.30,2.)); a*=.35+1.3*mix(gA,gB,fract(k*1.7+d.x*3.));
  S+=d*a*g*cos(dot(d,P)*k-w*uTime+a*90.); V2+=.5*a*a*(1.-g*g);
}
void main(){
  vec3 d=normalize(uF+uR*v.x*uTan.x+uU*v.y*uTan.y);
  vec3 c; float px=2.*uTan.y/uRes.y;
  float hz=-.0004;
  if(d.z>hz){
    c=skyAt(d);
    if(uLit<.7&&uDay<.6){ float g=dot(d,uGP), l=dot(d,uGC), w=dot(d,cross(uGP,uGC)); vec2 q=vec2(l,w)*(3.4+3.1*g);
      float n=fb(q*1.7+3.), rift=smoothstep(.46,.70,fb(q*2.6+vec2(11.,4.)))*exp(-g*g*150.);
      float band=exp(-g*g*26.)*(.42+.30*l)+exp(-g*g*150.)*.42;
      c+=vec3(.0125,.0148,.0205)*band*(.35+1.5*smoothstep(.30,.75,n))*1.75*(1.-.75*rift)*(1.-uLit/.7)*smoothstep(-.02,.26,d.z)*clamp(uVis*1.6-.6,0.,1.)*(1.-uDusk)*(1.-uDay); }
    /* thin high cloud */
    vec2 q=d.xy/(d.z+.16); float t=uAir.y*.0035;
    float a=fb(q*vec2(1.1,2.3)+vec2(t,-t)+3.1), b=fb(q*3.6+a*1.7-t*2.);
    float cl=smoothstep(uAir.x-.06,uAir.x+.36,a*.72+b*.36)*smoothstep(.02,.16,d.z);
    float m=max(dot(d,uMoon),0.);
    c=mix(c,vec3(.0125,.0185,.029)*(.32+.68*uLit)+uDay*(vec3(.11,.13,.17)+vec3(.50,.20,.10)*pow(max(dot(normalize(d.xy+1e-5),normalize(uSun.xy+1e-5)),0.),3.)*exp(-d.z*3.5))+uSunny*vec3(.32,.35,.39)+uLit*uKC*vec3(.34,.38,.42)*(.13*pow(m,5.)+.34*pow(m,42.)),cl*min(.94,.42+.20*uLit+.6*uAir.z));
    /* the moon, lit from where the sun is */
    float R=.0083, cm=dot(d,uMoon);
    if(uKC.r>1.5){ float a=acos(clamp(cm,-1.,1.)); c+=uKC*(5.*smoothstep(.0052+px,.0052-px,a)+.10*exp(-a*a*900.))*(1.-cl*.9)*(1.-clamp((uAir.z-.1)/.6,0.,1.))*smoothstep(-.012,.004,d.z); }
    else if(cm>.999){
      vec3 e1=normalize(cross(vec3(0,0,1),uMoon)), e2=cross(uMoon,e1); vec2 mq=vec2(dot(d,e1),dot(d,e2))/R; float r=length(mq);
      float disc=smoothstep(1.+px/R,1.-px/R,r);
      float mare=fb(mq*1.9+vec2(4.2,1.7)); mare=smoothstep(.46,.68,mare+.13*mq.y-.09*mq.x);
      float shade=(1.-.42*mare)*(.93+.12*fb(mq*9.))*(1.-.22*pow(min(r,1.),6.));
      vec3 ball=e1*mq.x+e2*mq.y-uMoon*sqrt(max(1.-min(r*r,1.),0.)); shade*=.022+smoothstep(-.06,.16,dot(ball,uSun));
      c+=vec3(1.,.955,.87)*shade*1.15*(1.-cl*.35)*(1.-clamp((uAir.z-.1)/.6,0.,1.))*disc;
      c+=vec3(.5,.52,.55)*.05*exp(-max(r-1.,0.)*1.1)*(1.-disc)*uLit;
    }
  } else {
    float t=uEye/-d.z; vd=normalize(d.xy); P=d.xy*t+uOff;
    fr=min(uEye*px/(d.z*d.z),4000.); fl=t*px;
    S=vec2(0); V2=.0032;
    float gust=.62+.8*vn(P*.011+uTime*.02);
    gA=vn(P*.13+3.); gB=vn(P*.43-uTime*.05+31.);
    P+=1.6*vec2(vn(P*.07),vn(P*.07+19.))+.55*vec2(vn(P*.31),vn(P*.31+7.))+.10*vec2(vn(P*1.7),vn(P*1.7+5.));
    ${waveGLSL}
    S*=gust*uAir.w; V2*=gust*uAir.w*uAir.w;
    vec3 n=normalize(vec3(-S,1.)); vec3 view=-d;
    float cv=clamp(dot(n,view),.015,1.);
    float F=.02+.98*pow(1.-cv,5.)/(1.+18.*V2);
    vec3 r=reflect(d,n); r.z=abs(r.z)+.05+V2; r=normalize(r);
    c=mix(vec3(.0007,.0036,.0060)+(uSunny+.35*uDay)*vec3(.006,.030,.040),skyAt(r)*.86,clamp(F,0.,1.));
    float gv=max(-d.z,.02);
    /* the moon's road */
    { vec3 h=normalize(uMoon+view); vec2 s=-h.xy/h.z-S; float D=exp(-dot(s,s)/(2.*V2))/(6.283*V2);
      float fh=.02+.98*pow(1.-clamp(dot(h,view),0.,1.),5.);
      c+=uLit*uKC*vec3(1.,.93,.82)*min(fh*D/(4.*gv+.10),26.)*.044; }
    /* one road under each light */
    for(int i=0;i<uN;i++){ vec3 L=uLP[i]-vec3(P-uOff,0.); float q=length(L); L/=q; float tot=length(uLP[i]);
      if(t>tot*1.02) continue;
      vec3 h=normalize(L+view); vec2 s=-h.xy/h.z-S; float D=exp(-dot(s,s)/(2.*V2))/(6.283*V2);
      float fh=.02+.98*pow(1.-clamp(dot(h,view),0.,1.),5.);
      c+=uLC[i]*min(fh*D/(4.*gv+.05),30.)*.021*min(tot*tot/(q*q+900.),5.); }
    /* white water on the crests, once it's rough enough */
    if(uAir.w>1.12){ float crest=smoothstep(.10,.34,dot(S,vec2(.62,.78))*.5+.42*vn(P*.21+vec2(uTime*.22,-uTime*.3))+.10*uAir.w-.32), lace=smoothstep(.42,.66,fb(P*vec2(1.3,.9)+S*2.)); c+=vec3(.34,.38,.42)*(.10+.90*uLit+1.3*uSunny)*crest*lace*smoothstep(1.12,1.75,uAir.w)*.55*exp(-t/200.); }
    /* water full of living light */
    if(uGleam>0.) c+=vec3(.02,.42,.46)*uGleam*(1.-.45*uLit)*(pow(vn(P*.9+uTime*.25)*vn(P*2.3-uTime*.3),2.)*1.5+.25*smoothstep(.1,.4,dot(S,vec2(.62,.78))))*exp(-t/45.);
    float far=1.-exp(-t/(uVis*9000.));
    c=mix(c,skyAt(vec3(vd*.9999,.004)),far*far*.9);
  }
  o=vec4(dither(tone(c)),1.);
}`;

const STAR_VS = COMMON + `
in vec4 s; uniform mat3 uEq; uniform float uPx; out vec3 vc;
void main(){
  vec3 d=uEq*s.xyz; float z=dot(d,uF); vec2 q=vec2(dot(d,uR),dot(d,uU))/z/uTan;
  float ext=clamp(1.-exp(-(d.z-.004)*13.),0.,1.);
  float mag=mod(s.w,100.)-3., bv=floor(s.w/100.)/10.-.5;
  float b=pow(2.512,-(mag-1.2))*ext*mix(.35,1.,clamp(uVis,0.,1.));
  float tw=1.+.38*(1.-d.z)*sin(uTime*(5.+3.*fract(s.x*91.))+s.y*400.);
  b*=tw*pow(1.-uDay,3.)*(1.-clamp((uAir.z-.1)/.6,0.,1.)); float moon=1.-.75*uLit*pow(max(dot(d,uMoon),0.),6.);
  vec3 col=mix(vec3(.70,.82,1.),vec3(1.,.95,.86),clamp(bv*1.4,0.,1.)); col=mix(col,vec3(1.,.70,.42),clamp((bv-.8)*1.1,0.,1.));
  float a=pow(clamp(b,0.,9.),.50)*moon*(uExp*uExp); a*=1.+.55*(1.-uLit); vc=col*min(a*1.7,2.2);
  gl_PointSize=uPx*(3.0+3.0*clamp(a,0.,2.6)); gl_Position=(z>0.&&d.z>0.)?vec4(q,0.,1.):vec4(9,9,9,1);
}`;
const STAR_FS = `#version 300 es
precision highp float; in vec3 vc; out vec4 o;
void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); float a=exp(-r*4.5)-.011; if(a<=0.) discard; o=vec4(vc*a,1.); }`;

const PROJ = `
vec4 proj(vec3 p){ float z=dot(p,uF); const float n=.12, f=30000.; return vec4(dot(p,uR)/uTan.x,dot(p,uU)/uTan.y,(f+n)/(f-n)*z-2.*f*n/(f-n),z); }`;
const LAND_VS = COMMON + PROJ + `
in vec3 p; in vec3 n; in vec3 c; uniform vec3 uCam; out vec3 vp, vn_, vc; out float vh;
void main(){ vec3 q=p-uCam; float d=length(q.xy), over=max(d-6200.,0.); vh=p.z-over*over/14900000.; q.z=vh-uCam.z; vp=q; vn_=n; vc=c; gl_Position=proj(q); }`;
const LAND_FS = COMMON + DITHER + `
in vec3 vp, vn_, vc; in float vh; uniform vec3 uCam; out vec4 o;
void main(){
  if(vh<0.) discard;
  vec2 w=vp.xy+uCam.xy; float d=length(vp);
  vec3 n=normalize(vn_); vec3 col=vc; float snow=0.;
  if(vc.r<0.){                                   /* ground, coloured by height and slope */
    float a=fb(w*.012), b=fb(w*.05); n=normalize(n+vec3(a-.5,b-.5,0.)*.5*exp(-d/5000.));
    col=mix(vec3(.050,.058,.048),vec3(.075,.066,.052),a); col=mix(vec3(.085,.085,.082),col,smoothstep(.55,.85,n.z)*smoothstep(1.,9.,vh+a*6.));
    snow=smoothstep(95.,190.,vh+90.*(a-.45)+30.*(b-.5))*smoothstep(.62,.86,n.z); col=mix(col,vec3(.80,.86,.92),snow);
  }
  float l=max(dot(n,uMoon),0.)*smoothstep(-.02,.12,uMoon.z);
  vec3 c=col*(vec3(.85,.93,1.)*l*.52*uLit*uKC+vec3(.020,.034,.060)*(.95+.05*uLit)*(.6+.4*n.z)+DAYS(n));
  if(vc.r<0.) c+=vec3(.05,.06,.07)*exp(-vh*.7)*.30*(.65+.35*uLit+2.5*uSunny);          /* pale line of broken water */
  float far=1.-exp(-d/(uVis*13000.)); c=mix(c,skyAt(normalize(vec3(vp.xy,30.)))*.82,far);
  o=vec4(dither(tone(c)),1.);
}`;

const GLOW_VS = COMMON + `
in vec2 k; in vec4 a; in vec4 b; out vec2 q; out vec3 vc; out float sp;   /* a: direction, size px; b: colour, spikes */
void main(){ float z=dot(a.xyz,uF); vec2 s=vec2(dot(a.xyz,uR),dot(a.xyz,uU))/z/uTan; q=k; vc=b.rgb; sp=b.a;
  gl_Position=z>0.?vec4(s+k*a.w*2./uRes,0.,1.):vec4(9,9,9,1); }`;
const GLOW_FS = `#version 300 es
precision highp float; in vec2 q; in vec3 vc; in float sp; out vec4 o;
void main(){ float r=length(q); if(r>1.) discard; float e=(1.-r)*(1.-r);
  float core=exp(-r*r*150.), halo=.030/(r*r*9.+.05)*e, sk=max(sp,0.)*e*(exp(-abs(q.x)*70.)*exp(-abs(q.y)*5.)+exp(-abs(q.y)*70.)*exp(-abs(q.x)*4.))*.35;
  vec3 c=vc*(halo+sk)+mix(vc,vec3(dot(vc,vec3(.4))+.2),sp<0.?.12:.7)*core*1.6; o=vec4(1.-exp(-c),1.); }`;

const BEAM_VS = COMMON + PROJ + `
in vec2 k; uniform vec3 uA, uB; uniform float uLen; out float al, si; out float ph;
void main(){ float s=k.x*k.x*uLen; vec3 p=uA+uB*s; vec3 side=normalize(cross(uB,p)); float w=1.6+s*.021; p+=side*k.y*w; al=k.x*k.x; si=k.y;
  ph=dot(uB,-normalize(uA)); gl_Position=proj(p); }`;
const BEAM_FS = `#version 300 es
precision highp float; in float al, si, ph; uniform vec3 uC; out vec4 o;
void main(){ float e=exp(-si*si*3.2)*(1.-abs(si)); float a=e*(exp(-al*5.5)*.9+.1)*pow(1.-al,1.4)*(.42+.58*pow(.5+.5*ph,3.)); o=vec4(uC*a,1.); }`;

/* the boat, what's on it, other ships, and people ashore: the same models as the full picture, plainly lit */
const meshShaders = () => [COMMON + PROJ + `
in vec3 p, n, c, t; uniform mat4 uL; uniform mat3 uRot; uniform vec3 uOrg; out vec3 vp, vn_, vc, vt, vl, vo;
void main(){ vec3 l=(uL*vec4(p,1.)).xyz; vo=p; vl=l; vp=uRot*l+uOrg; vn_=uRot*(mat3(uL)*n); vc=c; vt=t; gl_Position=proj(vp); }`, COMMON + DITHER + window.Air.GLSL.LANT + `
in vec3 vp, vn_, vc, vt, vl, vo; uniform vec3 uLamp, uLampP, uDial; uniform float uBoat, uIn, uHours, uEye; uniform mat3 uRot; out vec4 o;
${window.Props.CARD_GLSL}void main(){ if(uBoat<.5&&vl.z<-uEye-.04) discard; vec3 n=normalize(vn_); if(dot(n,vp)>0.) n=-n; int m=int(vt.z+.5); vec2 u=vt.xy; float d=length(vp), near=exp(-d/60.); vec3 col=vc, em=vec3(0); if(m==5&&vt.z<5.39&&uHours>21.+4.2*((vt.z-5.)/.8+.5)) m=6;
  if(m==1||m==8||m==27){ float w=m==1?.16:m==27?.40:.115, f=fract(u.y/w), k=h21(vec2(floor(u.y/w),3.)); col*=(.7+.4*k)*(.8+.3*vn(vec2(u.x*2.,u.y*40.)))*mix(1.,.45,(1.-smoothstep(0.,.06,min(f,1.-f)))*near); } else if(m==16) col*=.88+.24*mix(.5,vn(vec2(vo.x-vo.y,vo.z)*70.),near);
  if(m==5){ em=vc*.55*(1.-.95*uSunny)*step(.05,u.x)*step(u.x,.95)*step(.04,u.y)*step(u.y,.96); col=vec3(.1); } else if(m==10){ em=min(vc*.6,vec3(1.6)); col=vec3(0); } else if(m==18){ em=uLamp*2.2; col=vec3(0); } else if(m==6||m==14){ if(m==14) discard; col=vc*.4; em=vec3(.004,.006,.009); }
  else if(m==17){ float nd=smoothstep(.012,.006,abs(u.x-uDial.x)), tk=step(.90,fract(u.x*14.))*step(u.y,.42); em=mix(mix(vec3(1.,.60,.20),vec3(.05,.02,.0),tk),vec3(.7,.05,.02),nd)*uDial.y*.55; col=vec3(.2,.16,.1); }
  else if(m==15||m==13){ vec2 q=m==15?vec2(vo.x,vo.y-(${window.Props.DIAL.y.toFixed(4)}))/${window.Props.DIAL.r.toFixed(4)}:northUp(vec2(vl.x,vl.y+.75)/.118,uRot); em=dialInk(q)*(uLamp*.30+vec3(.07,.05,.03)); col=vec3(.03); }
  float inn=uIn*uBoat*step(abs(vl.x),.945)*step(-3.13,vl.y)*step(vl.y,-1.225)*step(vl.z,2.99);
  vec3 c=col*(vec3(.85,.93,1.)*(max(dot(n,uMoon),0.)*.52*uLit*uKC*(1.-inn*.8))+(vec3(.024,.040,.066)*(.42+.58*uLit)+DAYS(n))*(1.-.7*inn))+col*lantern(vp,n)*(1.-inn);
  if(uBoat>.5){ vec3 L=uLampP-vl; float q=dot(L,L); c+=col*uLamp*(.55/(q+.25))*(.25+.75*max(dot(n,normalize(vp+L)),n.z)); vec3 R=vec3(.545,-1.47,2.15)-vl; c+=col*vec3(1.,.55,.18)*uDial.y*inn*.010/(dot(R,R)+.012);
    for(int i=0;i<2;i++){ float s=i==0?-1.:1.; vec3 S=vec3(s*.62,3.47,1.27)-vl; c+=col*(i==0?vec3(1.,.06,.03):vec3(.03,.9,.4))*.05/(dot(S,S)+.04)*step(-.12,s*vl.x)*(1.-inn); } }
  float far=1.-exp(-d/(uVis*13000.)); c=mix(c,skyAt(normalize(vec3(vp.xy,30.)))*.82,far*(1.-uBoat)); o=vec4(dither(tone(c+em)),1.); }`.replaceAll('TAU_', '6.2831853')];
const KEEP = '\n#define KEEP(c,a) vec4(1.-exp(-(c)*2.2),a)\n';

/* ---------- small geometry kit ---------- */
function tube(out, cx, cy, z0, z1, r0, r1, col, seg = 10) {
  const [or, og, ob] = col;
  for (let i = 0; i < seg; i++) {
    const a = i / seg * 2 * Math.PI, b = (i + 1) / seg * 2 * Math.PI, p = [];
    for (const [t, r, z] of [[a, r0, z0], [b, r0, z0], [a, r1, z1], [b, r1, z1]]) p.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r, z, Math.cos(t), Math.sin(t), 0.1, or, og, ob]);
    out.push(...p[0], ...p[1], ...p[2], ...p[1], ...p[3], ...p[2]);
  }
  for (let i = 0; i < seg; i++) { const a = i / seg * 2 * Math.PI, b = (i + 1) / seg * 2 * Math.PI; for (const [t, r] of [[0, 0], [a, r1], [b, r1]]) out.push(cx + Math.cos(t) * r, cy + Math.sin(t) * r, z1, 0, 0, 1, or, og, ob); }
}
function quad(out, a, b, c, d, col) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map(k => k / l);
  for (const p of [a, b, c, a, c, d]) out.push(...p, ...n, ...col);
}
function house(out, x, y, z, w, l, h, ang, wall, roof) {
  const c = Math.cos(ang), s = Math.sin(ang), P = (u, v, k) => [x + u * c - v * s, y + u * s + v * c, z + k];
  const a = P(-w, -l, 0), b = P(w, -l, 0), d = P(w, l, 0), e = P(-w, l, 0), A = P(-w, -l, h), B = P(w, -l, h), Dd = P(w, l, h), Ee = P(-w, l, h), r0 = P(0, -l, h + w * 0.95), r1 = P(0, l, h + w * 0.95);
  quad(out, a, b, B, A, wall); quad(out, b, d, Dd, B, wall); quad(out, d, e, Ee, Dd, wall); quad(out, e, a, A, Ee, wall);
  quad(out, B, Dd, r1, r0, roof); quad(out, Ee, A, r0, r1, roof); quad(out, A, B, r0, r0, wall); quad(out, Dd, Ee, r1, r1, wall);
}

/* ---------- the solid world: land, towers, buoys, village ---------- */
function buildLand() {
  const idx = new Int32Array(NX * NY).fill(-1), pos = [], tri = [];
  const vert = (i, j) => {
    const k = j * NX + i; if (idx[k] >= 0) return idx[k];
    const g = (a, b) => E[Math.min(NY - 1, Math.max(0, b)) * NX + Math.min(NX - 1, Math.max(0, a))] * TALL;
    const s = 2 * STEP * M; let nx = (g(i - 1, j) - g(i + 1, j)) / s, ny = (g(i, j - 1) - g(i, j + 1)) / s; const l = Math.hypot(nx, ny, 1);
    pos.push(i * STEP * M, j * STEP * M, E[k] * TALL, nx / l, ny / l, 1 / l, -1, 0, 0); return (idx[k] = pos.length / 9 - 1);
  };
  for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) {
    const k = j * NX + i; if (Math.max(E[k], E[k + 1], E[k + NX], E[k + NX + 1]) <= 0) continue;
    const a = vert(i, j), b = vert(i + 1, j), c = vert(i + 1, j + 1), d = vert(i, j + 1);
    if ((i + j) & 1) tri.push(a, b, c, a, c, d); else tri.push(a, b, d, b, c, d);
  }
  return { pos: new Float32Array(pos), tri: new Uint32Array(tri) };
}
const lampHeight = L => L.buoy ? 4 : L.pier ? L.h : L.ground * TALL + L.tower * 1.25;
const WHITE = [.62, .64, .64], RED = [.42, .06, .05], BLACK = [.02, .02, .024], GREY = [.28, .28, .27], YEL = [.52, .40, .05], GREEN = [.04, .30, .14];
const windows = [];
function buildThings() {
  const o = []; windows.length = 0;
  for (const L of LIGHTS) {
    const x = L.x * M, y = L.y * M; L.lampZ = lampHeight(L);
    if (L.buoy) {
      const c = { S: [YEL, BLACK], W: [YEL, BLACK], A: [WHITE, RED] }[L.buoy];
      tube(o, x, y, 0, 0.9, 1.3, 1.3, c[1]); tube(o, x, y, 0.9, 2.2, 0.75, 0.5, c[0]); tube(o, x, y, 2.2, 3.4, 0.45, 0.3, c[1]);
      if (L.buoy === 'S') { tube(o, x, y, 4.3, 4.9, 0.05, 0.42, BLACK, 6); tube(o, x, y, 5.0, 5.6, 0.05, 0.42, BLACK, 6); }
      if (L.buoy === 'W') { tube(o, x, y, 4.3, 4.9, 0.42, 0.05, BLACK, 6); tube(o, x, y, 5.0, 5.6, 0.05, 0.42, BLACK, 6); }
      if (L.buoy === 'A') { tube(o, x, y, 4.3, 4.6, 0.1, 0.35, RED, 8); tube(o, x, y, 4.6, 4.9, 0.35, 0.1, RED, 8); }
      continue;
    }
    const z = /pier/.test(L.id) ? 1.5 : L.ground * TALL - 1, top = L.lampZ - 1, w = Math.max(0.5, (top - z) * 0.115);
    const body = L.id === 'aunts' || L.id === 'far' ? GREY : L.col === 'R' && !L.lead ? RED : L.id === 'spier' ? GREEN : L.id === 'crumbs' ? YEL : WHITE;
    if (L.frame) { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) tube(o, x + a * w * 0.9, y + b * w * 0.9, z, top, 0.28, 0.2, BLACK, 5); tube(o, x, y, top - 2.4, top, w * 0.9, w * 0.9, body, 8); }
    else {
      const n = L.band ? (L.band === 1 ? 3 : 5) : 1;
      for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, r = t => w * (1 - 0.36 * t); tube(o, x, y, z + (top - z) * a, z + (top - z) * b, r(a), r(b), L.band && i % 2 ? (L.band === 1 ? BLACK : RED) : body, 14); }
      tube(o, x, y, top, top + 0.35, w * 0.86, w * 0.86, BLACK, 12);
    }
    tube(o, x, y, top + 0.35, top + 2.2, w * 0.4, w * 0.4, [.10, .10, .11], 8); tube(o, x, y, top + 2.2, top + 3.1, w * 0.5, 0.05, BLACK, 8);
  }
  for (const [a, b] of PIERS) {
    const ax = a[0] * M, ay = a[1] * M, bx = b[0] * M, by = b[1] * M, l = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / l * 4, ny = (bx - ax) / l * 4, z = 3.2, c = [.20, .20, .19];
    const A = [ax + nx, ay + ny], B = [bx + nx, by + ny], C = [bx - nx, by - ny], D = [ax - nx, ay - ny];
    quad(o, [...A, -1], [...B, -1], [...B, z], [...A, z], c); quad(o, [...C, -1], [...D, -1], [...D, z], [...C, z], c); quad(o, [...B, -1], [...C, -1], [...C, z], [...B, z], c); quad(o, [...A, z], [...B, z], [...C, z], [...D, z], c);
  }
  /* Port Merrin: two streets, a quay, and lights in most of the windows */
  const H0 = window.World.HARBOUR, ax = Math.sin(50 * D2R), ay = Math.cos(50 * D2R), el = window.World.elevAt;
  let n = 0;
  for (let i = 0; i < 520 && n < 86; i++) {
    const al = 0.24 + hash(i, 1, 5) * 0.4, ac = (hash(i, 2, 5) - 0.5) * (0.62 - al * 0.5), x = H0.x + al * ax + ac * ay, y = H0.y + al * ay - ac * ax, e = el(x, y);
    if (e < 2.5 || e > 60 || Math.abs(ac - 0.004) < 0.012) continue; n++;
    const w = 3.2 + hash(i, 3, 5) * 1.6, l = 4.5 + hash(i, 4, 5) * 5, h = 4.5 + hash(i, 5, 5) * 2.5, z = e * TALL, wall = hash(i, 6, 5) < 0.75 ? [.42, .42, .40] : [.30, .22, .16];
    house(o, x * M, y * M, z - 1, w, l, h, 0.7 + (hash(i, 7, 5) - 0.5) * 0.5, wall, [.05, .055, .065]);
    const lit = 1 + (hash(i, 8, 5) * 3 | 0); for (let k = 0; k < lit; k++) if (hash(i, 9 + k, 5) < 0.86) windows.push([x * M - ax * w * 1.2 + (k - 1) * 2.6 * ay, y * M - ay * w * 1.2 - (k - 1) * 2.6 * ax, z + 1.2 + (k === 2 ? 2.4 : 0), 0.8 + hash(i, 12 + k, 5) * 0.7, (hash(i, 15 + k, 5) < 0.12 ? 3 : 0) + (hash(i, 18 + k, 5) - 0.5) * 0.78]);
  }
  /* coloured bulbs strung along the quay, because of the date */
  for (let i = 0; i < 34; i++) { const f = i / 33 - 0.5, sag = 1.6 * (1 - Math.cos((i % 11) / 10 * 2 * Math.PI)) / 2, x = (H0.x + 0.262 * ax) * M + f * 330 * ay, y = (H0.y + 0.262 * ay) * M - f * 330 * ax; windows.push([x, y, 10.5 - sag, 0.55, 4.4 + i % 4]); }
  /* the other places */
  const WALL = [.42, .42, .40], SLATE = [.05, .055, .065];
  const cottage = (x, y, e, q, w, l, h, face) => { house(o, x * M, y * M, e * TALL - 1, w, l, h, face, WALL, SLATE); const n = 1 + (hash(q, 3, 8) * 2.4 | 0); for (let k = 0; k < n; k++) windows.push([x * M + Math.cos(face) * w * 1.15 + (k - 0.5) * 2.6 * -Math.sin(face), y * M + Math.sin(face) * w * 1.15 + (k - 0.5) * 2.6 * Math.cos(face), e * TALL + 1.3 + (k === 2 ? 2.2 : 0), 0.9 + hash(q, 4 + k, 8) * 0.6, (hash(q, 11 + k, 8) - 0.5) * 0.78]); };
  PLACES.forEach((P, pi) => {
    const face = (x, y) => Math.atan2(P.y - y, P.x - x);
    for (const [cx, cy, count, r] of P.homes || []) for (let i = 0, n = 0; i < 400 && n < count; i++) {
      const q = pi * 1000 + Math.round(cx * 90) + i, a = hash(q, 1, 8) * 6.283, d = Math.sqrt(hash(q, 2, 8)) * r, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d, e = el(x, y); if (e < 2.5 || e > 48) continue; n++;
      cottage(x, y, e, q, 3.2 + hash(q, 6, 8) * 1.4, 4.5 + hash(q, 7, 8) * 4, 4.5 + hash(q, 8, 8) * 2, face(x, y) + (hash(q, 9, 8) - 0.5) * 0.5);
    }
    if (P.manor) { const [x, y] = P.manor, e = el(x, y), f = face(x, y), u = -Math.sin(f), v = Math.cos(f); house(o, x * M, y * M, e * TALL - 2, 6, 17, 11, f, [.34, .33, .31], SLATE); for (const s of [-1, 0, 1]) tube(o, x * M + u * 13 * s, y * M + v * 13 * s, e * TALL + 8, e * TALL + 18, 0.9, 0.8, [.3, .2, .15], 6); for (const [k, z] of [[-13, 2], [-8, 2], [-3, 2], [3, 2], [13, 2], [-13, 6], [-8, 6], [8, 6], [13, 6]]) windows.push([x * M + Math.cos(f) * 7 + u * k, y * M + Math.sin(f) * 7 + v * k, e * TALL + z, 1.25, (hash(k + 20, z, 8) - 0.5) * 0.78]); }
  });
  windows.push(...window.Models.landings().windows);
  /* a few other people out here */
  for (const [x, y] of [[5.2, 6.86], [1.72, 4.28], [8.3, 7.0], [9.75, 4.4]]) { const e = el(x, y); if (e > 1) cottage(x, y, e, Math.round(x * 100), 3.6, 6, 5, x * 3); }
  return new Float32Array(o);
}

/* ---------- sky mechanics, at longitude 6.5 west. h is hours GMT, N one of the nights in sky.js ---------- */
const lst = (h, N) => (N.lst + (h - 17) * 1.0027379) / 24 * 2 * Math.PI;
function eqMatrix(h, N) {
  const t = lst(h, N), c = Math.cos(t), s = Math.sin(t), p = Math.sin(LAT), q = Math.cos(LAT);
  return [-s, -p * c, q * c, c, -p * s, q * s, 0, q, p]; // column-major
}
const unit = (ra, dec) => [Math.cos(dec * D2R) * Math.cos(ra * D2R), Math.cos(dec * D2R) * Math.sin(ra * D2R), Math.sin(dec * D2R)];
const mul = (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
const moonDir = (h, N) => mul(eqMatrix(h, N), unit(N.moon[0] + N.moon[2] * (h - 17), N.moon[1] + N.moon[3] * (h - 17)));
/* how light it's got, from the first grey (0) to just before the sun's up (1). In winter that's from about half past seven to half past eight */
const daylight = sun => { const u = Math.max(0, Math.min(1, (Math.asin(sun[2]) / D2R + 9.5) / 9)); return u * u * (3 - 2 * u); };
/* once it's up: how full the day is (1 by the time it's five degrees high; at midwinter it only reaches eight), how strong the sun is, and its colour, red at first and never quite white */
const ramp = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, highOf = sun => Math.asin(sun[2]) / D2R;
const sunUp = sun => ramp(-2.5, 4.5, highOf(sun)), sunLight = sun => ramp(-0.6, 3.2, highOf(sun)), sunColour = sun => { const t = ramp(-0.5, 8, highOf(sun)); return [4.6 + 0.6 * t, 2.2 + 2.0 * t, 0.85 + 2.3 * t]; };
const sunDir = (h, N) => mul(eqMatrix(h, N), unit(N.sun[0] + 0.0411 * (h - 17), N.sun[1]));
/* how much light the moon is giving: none below the horizon, and a half moon far less than half */
const moonLight = (h, N) => { const z = moonDir(h, N)[2], f = Math.min(1, Math.max(0, (z + 0.02) / 0.10)); return Math.pow(N.lit, 1.35) * f * f * (3 - 2 * f); };
const COLOUR = { W: [1, .90, .70], R: [1, .075, .035], G: [.05, 1, .46] };

/* ---------- renderer ---------- */
function create(canvas, sky) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!gl) return null;
  const prog = (v, f) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  };
  const full = prog(FULL_VS, FULL_FS), star = prog(STAR_VS, STAR_FS), land = prog(LAND_VS, LAND_FS), glow = prog(GLOW_VS, GLOW_FS), beam = prog(BEAM_VS, BEAM_FS), solid = prog(...meshShaders()), AIR = window.Air.GLSL, fallP = prog(COMMON + PROJ + AIR.FALL_VS, COMMON + KEEP + AIR.FALL_FS), sprayP = prog(COMMON + PROJ + AIR.SPRAY_VS, COMMON + KEEP + AIR.SPRAY_FS), glassP = prog(COMMON + PROJ + AIR.GLASS_VS, COMMON + KEEP + '\n#define SKY(d) (skyAt(d)*1.7)\n' + AIR.GLASS_FS);
  const vao = (pr, data, layout, index, usage) => {
    const v = gl.createVertexArray(); gl.bindVertexArray(v); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW);
    const stride = layout.reduce((a, l) => a + l[1], 0) * 4; let off = 0;
    for (const [n, s, div] of layout) { const loc = gl.getAttribLocation(pr.p, n); if (loc >= 0) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, s, gl.FLOAT, false, stride, off); if (div) gl.vertexAttribDivisor(loc, div); } off += s * 4; }
    if (index) { const i = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); }
    gl.bindVertexArray(null); return { v, b };
  };
  const PNC = [['p', 3], ['n', 3], ['c', 3]];
  const vFull = vao(full, new Float32Array([-1, -1, 3, -1, -1, 3]), [['p', 2]]);
  const L0 = buildLand(), vLand = vao(land, L0.pos, PNC, L0.tri); let things = buildThings(); const vThings = vao(land, things, PNC);
  const SOLID = [['p', 3], ['n', 3], ['c', 3], ['t', 3]], meshes = new Map(), mesh = (id, make) => { let q = meshes.get(id); if (!q) { const d = make(); q = { ...vao(solid, d, SOLID), n: d.length / 12 }; meshes.set(id, q); } return q; }, prop = (k, i) => mesh(k + ':' + i, () => window.Props.parts(k)[i].data);
  let hullPaint = '|'; const hull = (c, name = '') => { const key = (c ? c.join() : '') + '|' + name, q = mesh('boat', () => window.Models.boat().data); if (key !== hullPaint) { hullPaint = key; const d = window.Models.boat(c || undefined, name).data; q.n = d.length / 12; gl.bindBuffer(gl.ARRAY_BUFFER, q.b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); } return q; };
  const inst = (pr, data, names, usage) => { const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, qb); { const l = gl.getAttribLocation(pr.p, 'k'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); } gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage); names.forEach((n, i) => { const l = gl.getAttribLocation(pr.p, n); if (l < 0) return; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, names.length * 16, i * 16); gl.vertexAttribDivisor(l, 1); }); gl.bindVertexArray(null); return { v, b }; };
  const nStars = sky.stars.length + 3, sd = [], star4 = (ra, dec, mag, bv) => [...unit(ra, dec), mag + 3 + 100 * Math.round((bv + 0.5) * 10)];
  for (const s of sky.stars) sd.push(...star4(...s)); sd.push(...new Array(12).fill(0)); let planetsFor = -1;
  const vStar = vao(star, new Float32Array(sd), [['s', 4]]);
  const GMAX = 260, gdata = new Float32Array(GMAX * 8);
  const vGlow = gl.createVertexArray(); gl.bindVertexArray(vGlow);
  const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  { const l = gl.getAttribLocation(glow.p, 'k'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); }
  const gb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, gb); gl.bufferData(gl.ARRAY_BUFFER, gdata.byteLength, gl.DYNAMIC_DRAW);
  for (const [n, o] of [['a', 0], ['b', 16]]) { const l = gl.getAttribLocation(glow.p, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(l, 1); }
  gl.bindVertexArray(null);
  const bv = []; for (let i = 0; i <= 24; i++) bv.push(i / 24, -1, i / 24, 1); const vBeam = vao(beam, new Float32Array(bv), [['k', 2]]);

  const vFall = inst(fallP, window.Air.seeds, ['a'], gl.STATIC_DRAW), vSpray = inst(sprayP, window.Air.drops, ['a', 'b'], gl.DYNAMIC_DRAW), paneD = window.Air.glass(), vGlass = vao(glassP, paneD, [['p', 3], ['u', 3]]);
  const cardT = window.Props.cardTexture(gl); let shot = null, cast = null; // a passing meteor; where things aboard were last drawn
  function rebuild() { things = buildThings(); gl.bindBuffer(gl.ARRAY_BUFFER, vThings.b); gl.bufferData(gl.ARRAY_BUFFER, things, gl.STATIC_DRAW); }
  function render(s) {
    const N = sky.nights[s.night];
    if (planetsFor !== s.night) { planetsFor = s.night; const p = N.planets.flatMap(([ra, dec, mag], i) => star4(ra, dec, mag, [0.8, 0.6, 1.5][i])); gl.bindBuffer(gl.ARRAY_BUFFER, vStar.b); gl.bufferSubData(gl.ARRAY_BUFFER, (nStars - 3) * 16, new Float32Array(p)); }
    const w = canvas.width, h = canvas.height, asp = w / h, tv = Math.tan(s.fov * D2R / 2) / Math.sqrt(asp) * 1.0, th = tv * asp;
    const hd = s.heading * D2R, sh = Math.sin(hd), ch = Math.cos(hd), { heave, pit, rol } = window.Air.ride, HELM = window.Models.HELM, f0 = [sh, ch, 0], r0 = [ch, -sh, 0], bf = [sh * Math.cos(pit), ch * Math.cos(pit), Math.sin(pit)], u1 = [-sh * Math.sin(pit), -ch * Math.sin(pit), Math.cos(pit)], br = r0.map((v, i) => v * Math.cos(rol) + u1[i] * Math.sin(rol)), bu = u1.map((v, i) => v * Math.cos(rol) - r0[i] * Math.sin(rol)), rot = [...br, ...bf, ...bu], arm = [0, 1, 2].map(i => br[i] * HELM[0] + bf[i] * HELM[1] + bu[i] * HELM[2]), org = [-arm[0], -arm[1], -arm[2]];
    const az = s.az * D2R, rl = az - hd, give = s.lift ? 0 : s.fov < 30 ? 0.05 : 0.30 + 0.70 * (s.steady || 0), pt = (s.raw === undefined ? s.pitch : s.raw) * D2R + (Math.cos(rl) * pit + Math.sin(rl) * rol) * give, tilt = (Math.cos(rl) * rol - Math.sin(rl) * pit) * give, cz = Math.cos(az), sz = Math.sin(az), cp = Math.cos(pt), sp = Math.sin(pt), cr = Math.cos(tilt), sr = Math.sin(tilt);
    const F = [sz * cp, cz * cp, sp], R0 = [cz, -sz, 0], U0 = [-sz * sp, -cz * sp, cp];
    const R = R0.map((v, i) => v * cr + U0[i] * sr), U = U0.map((v, i) => v * cr - R0[i] * sr);
    const EQ = eqMatrix(s.hours, N), sun = sunDir(s.hours, N), sunKey = highOf(sun) > -0.6, moon = sunKey ? sun : moonDir(s.hours, N), lit = (sunKey ? sunLight(sun) : moonLight(s.hours, N) * (1 - daylight(sun))) * (1 - (s.dull || 0)), sunny = sunUp(sun), key = sunKey ? sunColour(sun) : [1, 1, 1], pale = 1 - 0.45 * daylight(sun) - 0.35 * sunny, dusk = Math.max(0, Math.min(1, (Math.asin(sun[2]) / D2R + 18.5) / 9)), day = daylight(sun), eye = (s.lift || 0) + heave + arm[2], cam = [s.x * M, s.y * M, eye], I4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const px = Math.pow(h / 460, 0.7);
    const set = pr => { gl.useProgram(pr.p); const u = pr.u; if (u.uF) gl.uniform3fv(u.uF, F); if (u.uR) gl.uniform3fv(u.uR, R); if (u.uU) gl.uniform3fv(u.uU, U); if (u.uTan) gl.uniform2f(u.uTan, th, tv); if (u.uRes) gl.uniform2f(u.uRes, w, h); if (u.uTime) gl.uniform1f(u.uTime, s.t % 3600); if (u.uExp) gl.uniform1f(u.uExp, (1 - sunny) * s.adapt * (1 + 0.5 * (1 - lit)) + sunny * 0.5); if (u.uSunny) gl.uniform1f(u.uSunny, sunny); if (u.uKC) gl.uniform3fv(u.uKC, key); if (u.uLit) gl.uniform1f(u.uLit, lit); if (u.uSun) gl.uniform3fv(u.uSun, sun); if (u.uGP) gl.uniform3fv(u.uGP, mul(EQ, unit(192.86, 27.13))); if (u.uGC) gl.uniform3fv(u.uGC, mul(EQ, unit(266.4, -28.94))); if (u.uVis) gl.uniform1f(u.uVis, s.vis); if (u.uDusk) gl.uniform1f(u.uDusk, dusk); if (u.uDay) gl.uniform1f(u.uDay, day); if (u.uMoon) gl.uniform3fv(u.uMoon, moon); if (u.uCam) gl.uniform3fv(u.uCam, cam); if (u.uEye) gl.uniform1f(u.uEye, eye); if (u.uAir) gl.uniform4f(u.uAir, s.cover === undefined ? 0.5 : s.cover, (s.over === undefined ? s.t : s.over) % 90000, s.dull || 0, Math.max(0.3, Math.min(1.9, Math.pow(s.sea || 1, 0.7)))); return u; };
    const rel = (x, y, z) => { const a = x - cam[0], b = y - cam[1], d = Math.hypot(a, b), o = Math.max(d - 6200, 0); return [a, b, z - o * o / 14900000 - eye]; };

    const Z = s.scene ? s.scene({ heave, pit, rol }) : { aboard: [], ashore: [], lights: [], lantern: null }, aboard = p => [0, 1, 2].map(i => br[i] * p[0] + bf[i] * p[1] + bu[i] * p[2] + org[i]); cast = { F, R, U, th, tv, aboard };
    const lan = Z.lantern && Z.lantern.d < 70 ? [...rel(...Z.lantern.p), Z.lantern.k * Math.min(1, (70 - Z.lantern.d) / 25)] : [0, 0, 0, 0], spA = s.spot ? s.spot.az * D2R : 0;
    const more = (pr, o) => { const u = set(pr); for (const k in o) { const l = u[k], v = o[k]; if (!l) continue; if (v.length === undefined) gl.uniform1f(l, v); else if (v.length === 2) gl.uniform2fv(l, v); else if (v.length === 3) gl.uniform3fv(l, v); else if (v.length === 4) gl.uniform4fv(l, v); else if (v.length === 9) gl.uniformMatrix3fv(l, false, v); else gl.uniformMatrix4fv(l, false, v); } return u; };
    const kit = { uL: I4, uLamp: s.lamp, uLampP: s.house ? [0, -1.82, 2.74] : [0.05, -1.55, 1.12], uDial: s.dial || [0, 0, 0], uIn: s.house ? 1 : 0, uHours: s.hours, uLan: lan, uSpP: s.spot ? [...aboard(s.spot.at), 2.6] : [0, 0, 0, 0], uSpD: [Math.sin(spA), Math.cos(spA), -0.022] }, I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1], show = (g, l) => { if (l) gl.uniformMatrix4fv(solid.u.uL, false, l); gl.bindVertexArray(g.v); gl.drawArrays(gl.TRIANGLES, 0, g.n); }, toCam = m => { const o = m.slice(); o[12] -= cam[0]; o[13] -= cam[1]; o[14] -= cam[2]; return o; };
    /* glows: lit lights first, brightest eight also shine on the water */
    let n = 0, late = false; const close = [], put = (d, size, c, k, sp) => { const l = Math.hypot(...d); if (l < 90 && !late) { close.push([d, size, c, k, sp]); return; } k *= sp === -1 ? 1 - 0.95 * sunny : pale; if (n >= GMAX) return; gdata.set([d[0] / l, d[1] / l, d[2] / l, size * px, c[0] * k, c[1] * k, c[2] * k, sp], n * 8); n++; };
    const onWater = []; const zoom = Math.pow(60 / s.fov, 0.6);
    for (const q of s.lights) {
      if (q.on * q.k < 0.004) continue; const L = q.L, p = rel(L.x * M, L.y * M, L.lampZ), d = Math.hypot(p[0], p[1]) / M;
      const b = Math.min(1.7, Math.pow(L.r * s.vis / Math.max(d, 0.08), 0.55) * 0.34) * q.on * q.k * (0.55 + 0.45 * s.adapt), c = COLOUR[q.c];
      put(p, (34 + 74 * b) * zoom * (L.lead ? 0.62 : 1), c, 0.35 + b * 1.9, L.lead ? 0 : Math.min(1, b * 0.9)); onWater.push([b, p, c]);
    }
    for (const q of Z.lights) { const p = q.boat ? aboard(q.boat) : rel(...q.p), d = Math.hypot(p[0], p[1]) / M; if (d > q.r * 1.6 * s.vis) continue; const b = Math.min(1.5, Math.pow(q.r * s.vis / Math.max(d, 0.02), 0.55) * 0.34) * q.k * (0.42 + 0.58 * Math.min(1, d / 1.1)) * (1 - Math.max(0, d / (q.r * 1.6 * s.vis) - 0.7) / 0.3); if (b < 0.01) continue; if (q.dry) put(p, (6 + 30 * b) * zoom, q.c.map(v => Math.min(1, v)), 0.25 + b * 1.4, -1); else { put(p, (16 + 46 * b) * zoom, q.c, 0.3 + b * 1.5, 0); onWater.push([b * 0.7, p, q.c]); } }
    const nLights = n;
    onWater.sort((a, b) => b[0] - a[0]); const nw = Math.min(8, onWater.length), lp = new Float32Array(24), lc = new Float32Array(24);
    for (let i = 0; i < nw; i++) { lp.set(onWater[i][1].map((v, j) => j === 2 ? v + eye : v), i * 3); lc.set(onWater[i][2].map(v => v * onWater[i][0] * onWater[i][0] * (1 - 0.95 * sunny)), i * 3); }
    /* windows: brightest first by distance */
    const COL = [[1, .62, .26], 0, 0, [.65, .75, 1], [1, .2, .1], [1, .72, .2], [.2, 1, .45], [.35, .55, 1]];
    for (const [x, y, z, br, kind] of windows) { const t = Math.round(kind), bed = (kind - t) / 0.8 + 0.5; if (bed < 0.985 && s.hours > 21 + 4.2 * bed) continue; const p = rel(x, y, z), d = Math.hypot(p[0], p[1]); if (d > 6500 * s.vis || p[2] < -eye) continue; if (p[0] * F[0] + p[1] * F[1] < 0) continue; const k = br * Math.min(1, 900 / (d + 260)) * (1 - d / (6500 * s.vis)); put(p, (8 + 17 * k) * zoom, COL[t], 0.22 + k * 1.2, -1); }

    gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    let u = set(full); gl.uniform2f(u.uOff, s.offX, s.offY); gl.uniform1f(u.uGleam, s.gleam || 0); gl.uniform1i(u.uN, nw); gl.uniform3fv(u.uLP, lp); gl.uniform3fv(u.uLC, lc);
    gl.bindVertexArray(vFull.v); gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
    u = set(star); gl.uniformMatrix3fv(u.uEq, false, EQ); gl.uniform1f(u.uPx, px); gl.bindVertexArray(vStar.v); gl.drawArrays(gl.POINTS, 0, nStars);
    gl.disable(gl.BLEND);

    gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); set(land);
    gl.bindVertexArray(vLand.v); gl.drawElements(gl.TRIANGLES, L0.tri.length, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(vThings.v); gl.drawArrays(gl.TRIANGLES, 0, things.length / 9);

    more(solid, { ...kit, uBoat: 0, uEye: eye, uRot: I3, uOrg: [0, 0, 0] }); show(mesh('landings', () => window.Models.landings().data), toCam(I4)); for (const q of Z.ashore) show(prop(q.k, q.i), toCam(q.m));

    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); gl.depthMask(false);
    u = set(beam); gl.bindVertexArray(vBeam.v);
    for (const q of s.lights) {
      const L = q.L; if (!L.rot || L.out || q.d > 7) continue; const p = rel(L.x * M, L.y * M, L.lampZ); if (p[2] < -eye) continue;
      const k = Math.min(0.6, 0.95 / (1 + q.d * 0.55)) * (0.55 + 1.5 * Math.max(0, 1 - s.vis)) * s.adapt * (1 - 0.95 * sunny); if (k < 0.01) continue;
      gl.uniform3fv(u.uA, p); gl.uniform1f(u.uLen, 3300); const c = COLOUR[L.col]; gl.uniform3f(u.uC, c[0] * k, c[1] * k, c[2] * k * 1.1);
      for (const [st, du] of L.seq) { const a = ((s.t + L.ph - st - du / 2) / L.T) * 2 * Math.PI; gl.uniform3f(u.uB, Math.sin(a), Math.cos(a), 0.0015); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 50); }
    }
    if (s.ray) { const q = s.ray, a = q.az * D2R; gl.uniform3fv(u.uA, rel(...q.from)); gl.uniform1f(u.uLen, 5200); gl.uniform3f(u.uC, 0.3, 0.28, 0.23); gl.uniform3f(u.uB, Math.sin(a), Math.cos(a), -q.dip); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 50); }
    gl.disable(gl.DEPTH_TEST);

    /* a shooting star now and then */
    if (!shot && Math.random() < s.dt / 55 && s.vis > 0.7) { const o = unit(217 + (Math.random() - 0.5) * 150, 75 - Math.random() * 60), r = unit(217, 75); shot = { o, r, t: 0, l: 0.5 + Math.random() * 0.5 }; }
    if (shot) { shot.t += s.dt / shot.l; const m = EQ; for (let i = 0; i < 16; i++) { const f = shot.t * 0.32 - i * 0.0085; if (f < 0) break; const v = shot.o.map((a, j) => a + (a - shot.r[j]) * f); const d = mul(m, v); if (d[2] > 0) put(d.map(k => k * 100), 9 * zoom, [.8, .92, 1], 0.9 * (1 - i / 16) * Math.sin(Math.min(1, shot.t) * Math.PI), 0); } if (shot.t > 1) shot = null; }
    gl.bindBuffer(gl.ARRAY_BUFFER, gb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, gdata.subarray(0, n * 8));
    set(glow); gl.bindVertexArray(vGlow); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    /* whoever and whatever is close by goes over the lights behind it, and then come the lights that are closer still */
    if (close.length) {
      const by = Z.ashore.map(q => [q, toCam(q.m)]).filter(([, m]) => Math.hypot(m[12], m[13]) < 60); if (by.length) { gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); more(solid, { ...kit, uBoat: 0, uEye: eye, uRot: I3, uOrg: [0, 0, 0] }); for (const [q, m] of by) show(prop(q.k, q.i), m); gl.depthFunc(gl.LESS); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); }
      n = 0; late = true; for (const q of close) put(...q); gl.bindBuffer(gl.ARRAY_BUFFER, gb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, gdata.subarray(0, n * 8)); set(glow); gl.bindVertexArray(vGlow); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    }
    gl.disable(gl.BLEND); gl.depthMask(true);

    const air = { uShift: [s.offX, s.offY, eye], uWind: s.wind || [0, 0], uBlown: s.blown || [0, 0, s.t, 1], uRot: rot, uOrg: org, uHullAt: [org[0], org[1], -eye], uIn: s.house ? 1 : 0, uLan: lan, uSpP: kit.uSpP, uSpD: kit.uSpD };
    if (s.showBoat) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, cardT); gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); const g = hull(s.paint, s.named); more(solid, { ...kit, uBoat: 1, uRot: rot, uOrg: org }); show(g, I4); for (const q of Z.aboard) show(prop(q.k, q.i), q.m); }
    gl.enable(gl.BLEND); gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
    { let m = 0; for (const q of Z.lights) if (q.boat) { const p = aboard(q.boat), l = Math.hypot(...p); gdata.set([p[0] / l, p[1] / l, p[2] / l, 11 * zoom * px, ...q.c.map(v => Math.min(1, v) * 0.5), -1], m++ * 8); } if (m && s.showBoat) { gl.disable(gl.DEPTH_TEST); gl.bindBuffer(gl.ARRAY_BUFFER, gb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, gdata.subarray(0, m * 8)); set(glow); gl.bindVertexArray(vGlow); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m); if (s.showBoat) gl.enable(gl.DEPTH_TEST); } }
    for (const [k, sn] of [[s.rain || 0, 0], [s.snow || 0, 1]]) if (k > 0.02) { more(fallP, { ...air, uSnow: sn }); gl.bindVertexArray(vFall.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round((sn ? window.Air.FLAKES * 0.3 : window.Air.DROPS) * Math.min(2, k) * 0.7)); }
    if (s.showBoat && window.Air.alive) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindBuffer(gl.ARRAY_BUFFER, vSpray.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, window.Air.drops); more(sprayP, air); gl.bindVertexArray(vSpray.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, window.Air.MAX); }
    if (s.house && s.showBoat && s.wet > 0.02) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); more(glassP, { uRot: rot, uOrg: org, uWet: Math.min(1, s.wet), uWipe: s.wipe === undefined ? -1 : s.wipe, uWarm: s.lamp }); gl.bindVertexArray(vGlass.v); gl.drawArrays(gl.TRIANGLES, 0, paneD.length / 6); }
    gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
    return nLights;
  }
  /* where a compass bearing and height sit on screen, in pixels, or null */
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], project = p => { if (!cast) return null; const q = cast.aboard(p), z = dot(q, cast.F); return z < 0.05 ? null : [0.5 + dot(q, cast.R) / z / cast.th / 2, 0.5 - dot(q, cast.U) / z / cast.tv / 2]; };
  return { gl, render, project, rebuild };
}
window.Sea = { create, moonDir, sunDir, moonLight, daylight, sunUp, sunLight, sunColour, eqMatrix, unit, mul };
})();
