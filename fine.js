/* fine.js: the detailed renderer. Draws in linear light at high range (so a lamp can be a hundred times brighter than the hill
   behind it), then adds glare and tones the picture down to the screen. sea.js is the light version, kept for slower machines.
   Directions are (east, north, up); distances in the shaders are metres from the camera. */
(function () {
'use strict';
const { W, H, STEP, NX, NY, M, D2R, E, LIGHTS, PLACES, elevAt, fineAt, fbm, dock, hash } = window.World, { mul, unit, eqMatrix, moonDir, sunDir, moonLight, daylight, sunUp, sunLight, sunColour } = window.Sea, { HELM, TALL } = window.Models, AIR = window.Air.GLSL, MAT = window.Materials, KEEP = '\n#define KEEP(c,a) vec4(c,a)\n';
const SEA = 0.6;                                               // overall height of the waves
const COLOUR = { W: [1, .86, .62], R: [1, .055, .025], G: [.04, 1, .42] };

/* ================= shaders ================= */
const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; precision highp sampler2DShadow; precision mediump sampler3D;
#define PI 3.14159265
#define TAU 6.2831853
uniform vec3 uF, uR, uU, uCam, uMoon, uSun; uniform vec2 uTan, uRes; uniform float uTime, uVis, uDusk, uDay, uLit, uAur, uFrost, uSunny, uVeil; uniform vec4 uWall; uniform vec3 uKC;   /* by day the sun stands in for the moon: uMoon is where it is and uKC how much stronger, and what colour. uSunny: 1 with the sun well up */
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float sq(float x){ return x*x; }
float web(vec2 p){ vec2 i=floor(p), f=fract(p); float a=9., b=9.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=vec2(x,y); float d=length(g+vec2(h21(i+g),h21(i+g+57.3))-f); if(d<a){ b=a; a=d; } else b=min(b,d); } return b-a; }   /* how far from the line between two bubbles */
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float a=.5,r=0.; for(int i=0;i<5;i++){ r+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return r; }
float fb3(vec2 p){ return vn(p)*.55+vn(p*2.1+4.7)*.3+vn(p*4.3+9.1)*.15; }
vec3 aurora(vec3 d){
  float az=atan(d.x+.19*d.y,d.y), el=asin(clamp(d.z,0.,1.)); vec3 c=vec3(0);
  for(int i=0;i<3;i++){ float k=float(i), b=.12+.105*k+.06*sin(az*1.7+uTime*.025+k*2.1)+.07*(vn(vec2(az*2.6+k*7.,uTime*.035))-.5), h=(el-b)/(.15+.09*k);
    float prof=h<0.?exp(h*16.):exp(-h*2.7), ray=.30+1.25*pow(vn(vec2(az*(24.-k*5.)+k*11.+uTime*.10*(k-.8),uTime*.05+k)),1.7)*(.6+.8*vn(vec2(az*70.,uTime*.4)));
    float env=exp(-az*az*.85)*(.35+.9*vn(vec2(az*1.4+k*5.,uTime*.03+k)));
    c+=mix(vec3(.10,.80,.36),vec3(.44,.16,.60),smoothstep(.2,1.7,h))*prof*ray*env/(1.+k*.8); }
  return c*uAur*.062;
}
/* a squall coming: a shelf of black cloud with a curtain of rain hanging under it, drawn where it really is. uWall: which way it is, how many metres off its front edge is, and how deep it is from front to back (0 for none).
   The base of the cloud is a flat roof 340 m up, so the edge starts low, arches, climbs the sky and goes over your head, and later the back of it lets the light in again low down */
vec3 squall(vec3 c, vec3 d){
  if(uWall.w<1.) return c; const float H=340.; float z=max(d.z,0.)+.004, far_=min(H/z,60000.), x=dot(d.xy,uWall.xy), side=dot(d.xy,vec2(uWall.y,-uWall.x)), px=x*far_, l=side*far_;
  float blur=1.-smoothstep(3000.,16000.,far_), hum=(420.+.30*max(uWall.z,0.))*(vn(vec2(l*.00085+3.,uTime*.02))-.5)+(170.*(vn(vec2(l*.0031,uTime*.05+7.))-.5)+90.*(fb3(vec2(l,px)*.011+uTime*.04)-.5))*blur, D=uWall.z+hum, B=uWall.z+uWall.w+hum*1.6;
  /* above the shelf the rest of the storm stands up behind it: heaped, murky, catching a little light along the top */
  if(uWall.z>1.&&x>.03){ float r=(uWall.z+500.)/x, h=d.z*r, L=side*r; vec2 e=vec2(L,h)*.0011; float g=fb(e*.8+vec2(3.,uTime*.004)), g2=fb(e*3.1+g*2.6+9.), top=430.+1500.*smoothstep(.22,.78,vn(vec2(L*.00042+5.,1.))*.6+g*.4)+420.*(g2-.5);
    float m=smoothstep(-40.,330.,top-h)*smoothstep(0.,500.,uWall.z), up=clamp((h-300.)/max(top-300.,1.),0.,1.), lump=smoothstep(.25,.75,g2);
    vec3 t=mix(vec3(.100,.122,.145),vec3(.36,.39,.42),up*up*(.45+.55*lump))*(.80+.36*lump); t+=uKC*uLit*uSunny*.16*up*up*lump*(1.-uVeil); c=mix(c,t*mix(uDay*.55,1.,uSunny)+t*vec3(.022,.030,.040)*(.5+.9*uLit)*(1.-mix(uDay*.55,1.,uSunny)),m*.95*smoothstep(-.02,.004,d.z+.006)); }
  float roof=smoothstep(0.,70.+.03*far_,px-D)*(1.-smoothstep(-500.,300.,px-B));
  float a=(uWall.z+hum*.5)/(abs(x)<1e-3?1e-3:x), b=B/(abs(x)<1e-3?1e-3:x), wet=1.-exp(-max(min(max(a,b),far_)-max(min(a,b),0.),0.)/950.);
  float in_=smoothstep(300.,-900.,uWall.z), lvl=mix(uDay*.55,1.,uSunny);
  vec2 q=vec2(px-uWall.z,l)*.0016; float w=fb(q*vec2(1.3,.55)), n=fb(q*2.9+w*2.2+uTime*.012), back=max(px-D,0.);
  /* the lip in front is smooth and layered, like a stack of plates; behind it the underside is torn and nearly black */
  float lip=exp(-back/260.), plate=.5+.5*sin(back*.045+hum*.02+n*2.); vec3 under=vec3(.066,.083,.100)*(.45+1.1*mix(.5,n*.6+w*.5,blur))+vec3(.105,.118,.128)*lip*(.55+.45*plate*blur);
  under=mix(under,vec3(.215,.235,.255)*(.55+.9*mix(.5,n*.55+w*.45,blur)),in_*.75);
  float az=atan(side,x), veins=vn(vec2(az*34.+d.z*9.,uTime*.05))*.6+vn(vec2(az*95.+d.z*22.,uTime*.11+4.))*.4;
  vec3 fall=mix(vec3(.108,.130,.150),vec3(.265,.285,.303),in_)*(.80+.40*veins*(1.-in_*.7))*(1.-.30*smoothstep(.0,.16,d.z)*(1.-in_));
  vec3 day_=mix(under,fall,wet*mix(.82,.55,smoothstep(.05,.5,d.z)))*lvl, night=mix(under,fall,wet*.6)*vec3(.028,.036,.044)*(.5+.9*uLit);
  return mix(c,day_+night*(1.-lvl),max(roof*.985,wet)*smoothstep(-.02,.004,d.z+.006)); }
/* the air itself: moonlight, the last of dusk, haze, aurora. No clouds, no stars */
vec3 clearSky(vec3 d){
  float u=max(d.z,0.), m=max(dot(d,uMoon),0.);
  vec3 c=mix(vec3(.0150,.0290,.0450),vec3(.0022,.0056,.0160),1.-exp(-u*3.4))*(.46+.54*uLit);
  float sw=max(dot(normalize(d.xy+1e-5),normalize(uSun.xy+1e-5)),0.);
  c+=uDusk*(vec3(.085,.050,.030)*exp(-u*17.)+vec3(.014,.034,.044)*exp(-u*5.))*pow(sw,2.6);
  if(uDay>.001){ /* daybreak: cold blue overhead, and warm low down where the sun's coming up */
    c+=uDay*(mix(vec3(.17,.215,.275),vec3(.040,.078,.155),1.-exp(-u*3.2))+vec3(.62,.27,.095)*exp(-u*8.)*pow(sw,3.4)+vec3(.13,.060,.055)*exp(-u*3.)*pow(sw,1.4))*(1.-.45*uSunny); }
  if(uSunny>.001) c+=uSunny*(mix(vec3(.46,.56,.64),vec3(.060,.165,.40),1.-exp(-u*2.7))+vec3(.34,.24,.13)*exp(-u*4.5)*pow(sw,2.4));
  /* under a whole sheet of cloud by day the light is grey, comes from everywhere and is strongest overhead */
  float shut_=uVeil*max(uSunny,uDay*.8); if(shut_>.001) c=mix(c,vec3(.335,.365,.395)*(.74+.42*u)*mix(uDay*.55,1.,uSunny),shut_*.96);
  c+=uLit*uKC*vec3(.42,.50,.58)*(.06*pow(m,220.)+.045*pow(m,40.)+.030*pow(m,9.)+.010*pow(m,2.5));
  if(uAur>.01) c+=aurora(d);
  c*=1.-.50*uVeil*(1.-uDay)*exp(-u*6.);   /* by night there's no bright rim under a whole sheet of cloud */
  float haze=clamp(1.25-uVis,0.,1.);
  return mix(c,vec3(.036,.049,.060)*(.36+.64*uLit)*(1.+2.6*uLit*pow(m,7.))+uDay*vec3(.17,.19,.215)+uSunny*mix(vec3(.40,.44,.47)+vec3(.16,.11,.05)*pow(sw,3.),vec3(.315,.335,.355),uVeil),haze*exp(-u*mix(3.2,1.2,haze))*mix(.80,.97,haze));
}
vec3 skyAt(vec3 d){ return squall(clearSky(d),d); }`;

/* ---------- clouds: a sheet of broken cloud, brighter where there's less of it between you and the moon ---------- */
const CLOUDS = window.Vault.LOOK + `
uniform vec4 uCloud;   /* cover, softness, drift x, drift y; how far the cloud hides the moon and stars altogether */
float cden(vec2 q){ float a=fb(q); return a*.66+fb(q*2.9+a*1.6)*.36; }
/* high feathers of ice, combed out by the wind up there */
float feathers(vec3 d){ vec2 q=d.xy*reach(d.z,8.5)/8.5+uCloud.zw*.4; q=mat2(.82,.57,-.57,.82)*q; q.y+=.35*texture(uPuff,vec3(q*.05,.2)).b; float a=textureLod(uPuff,vec3(q.x*.045,q.y*.17,.6),0.).b, b=textureLod(uPuff,vec3(q.x*.11,q.y*.62,.3),0.).r, c=textureLod(uPuff,vec3(q.x*.33,q.y*2.3,.7),0.).r;
  return smoothstep(.50,.74,a)*smoothstep(.30,.85,b*.6+c*.4)*smoothstep(.03,.22,d.z)*smoothstep(.10,.42,uCloud.y)*.62; }
vec4 clouds(vec3 d){
  if(d.z<.004) return vec4(0.); float over_=uVeil*max(uSunny,uDay*.8), md=max(dot(d,uMoon),0.), sw=max(dot(normalize(d.xy+1e-5),normalize(uSun.xy+1e-5)),0.); vec4 k=uVaultOn>.5?vault(d):vec4(0.); float a=k.a;
  /* light keeps its direction going through a thin edge, which is why the rims burn when the sun or moon is behind them */
  float ahead=.20+.55*pow(md,4.)+3.2*pow(md,40.)+7.*pow(md,400.), t=max(uKC.r,1e-3); vec3 key=uKC/max(max(uKC.r,uKC.g),max(uKC.b,1e-3)), base=k.rgb/max(a,1e-3);
  vec3 c=vec3(.0036,.0066,.0120)*(.45+.55*uLit)*(.35+.9*base.b)+uLit*uKC*(1.-uSunny)*(1.-uDay)*vec3(.30,.41,.56)*(base.r*ahead*.17+base.g*.085);
  c+=uDay*(1.-uSunny)*(vec3(.105,.130,.175)*(.35+.75*base.b)+vec3(.62,.25,.115)*pow(sw,2.5)*exp(-d.z*3.)*(.25+.75*(1.-a)+.35*base.b)+uLit*key*vec3(.30,.27,.25)*(base.r*ahead+base.g*.6));
  c+=uSunny*(1.-.6*uVeil)*(key*(base.r*ahead*1.05+base.g*.66)+vec3(.27,.32,.39)*(.20+.80*base.b));
  if(uVeil>.2&&uDay<.99){ vec2 q=d.xy/(d.z+.085)*.82+uCloud.zw; float w=fb(q*vec2(.55,1.5)), z=fb(q*2.6+w*2.); c*=mix(1.,.45+1.5*smoothstep(.2,.8,w*.6+z*.4),smoothstep(.2,.7,uVeil)*(1.-uDay)); }   /* rolls on the underside, just to be made out */
  float ice=feathers(d)*(1.-a)*(1.-over_); if(ice>.002){ vec3 f=vec3(.008,.013,.020)*(.3+.7*uLit)+uLit*uKC*(1.-uSunny)*vec3(.034,.046,.062)*(1.+3.*pow(md,12.))+uDay*(1.-uSunny)*(vec3(.16,.18,.22)+vec3(.75,.30,.16)*pow(sw,2.)*exp(-d.z*1.5))+uSunny*(key*.55*(1.+1.6*pow(md,10.))+vec3(.25,.29,.34)); c=mix(f,c,a/max(a+ice,1e-3)); a=a+ice; }
  if(over_>.001){ /* the underside of the sheet: long rolls and ragged darker scraps hanging below it, packed together towards the horizon */
    float lift=d.z+.085; vec2 q=d.xy/lift*.82+uCloud.zw; float n=cden(q);
    float a1=fb(q*vec2(.55,1.5)+n*.5), a2=fb(q*3.4+n*2.), roll_=smoothstep(.22,.78,a1*.62+n*.38), rag=smoothstep(.50,.72,fb(q*1.25+vec2(7.,3.)-uCloud.zw*.6)*.72+a2*.28);
    vec3 g=vec3(.355,.383,.412)*(.58+.62*roll_)*(.94+.16*a2)*mix(1.,.62,rag*.8)*(.88+.30*d.z); g+=uKC*uLit*vec3(.05,.045,.035)*pow(md,6.); a=min(a,1.)*(1.-over_); c=(c*a+g*mix(uDay*.55,1.,uSunny)*over_)/(a+over_); a+=over_; }
  float f=mix(smoothstep(.004,.050,d.z),smoothstep(-.03,.09,d.z),max(over_,uVeil))*clamp(uVis*1.35-.30,.05,1.); return vec4(c,min(a,1.)*f*.97);
}`;
const FULL_VS = `#version 300 es
in vec2 p; out vec2 v; void main(){ v=p; gl_Position=vec4(p,.99999,1); }`;
const MARIA = [[-15.6, 33, .32], [17.5, 28, .19], [31, 8.5, .235], [59, 17, .13], [51, -7.8, .20], [35.5, -15.2, .10], [-16.6, -21, .19], [-38.6, -24.4, .11], [-57, 21, .26], [-54, 3, .25], [-47, 40, .14], [-28, 57, .09], [-8, 58, .09], [12, 56, .09], [28, 55, .08], [3.6, 13.3, .07], [-31, 7.5, .15], [-23, -10, .12], [2, 2, .06]];
const SKY_FS = COMMON + CLOUDS + `
in vec2 v; out vec4 o; uniform vec3 uGP, uGC, uPole; uniform float uDome;
void main(){
  vec3 d; if(uDome>.5){ float r=dot(v,v); if(r>1.){ o=vec4(skyAt(normalize(vec3(v,.001))),1.); return; } d=vec3(v*2.,1.-r)/(1.+r); } else d=normalize(uF+uR*v.x*uTan.x+uU*v.y*uTan.y);
  if(d.z<-.02){ o=vec4(skyAt(normalize(vec3(d.xy,.002)))*.7,1.); return; }
  vec3 c=clearSky(d); vec4 cl=clouds(d);
  if(uDome<.5){
    if(uLit<.7&&uDay<.6){ float g=dot(d,uGP), l=dot(d,uGC), w=dot(d,cross(uGP,uGC)); vec2 q=vec2(l,w)*(3.4+3.1*g);
      float n=fb(q*1.7+3.), n2=fb(q*5.1+8.), n3=fb(q*19.+2.), rift=smoothstep(.43,.62,fb(q*vec2(2.6,2.6)+vec2(11.,4.))*.75+n2*.25)*exp(-g*g*170.), band=exp(-g*g*26.)*(.42+.30*l)+exp(-g*g*150.)*.45;
      float dark_=(1.-uLit/.7)*smoothstep(-.02,.26,d.z)*clamp(uVis*1.6-.6,0.,1.)*(1.-uDusk)*(1.-uDay)*(1.-uVeil);
      c+=mix(vec3(.0140,.0146,.0180),vec3(.0185,.0160,.0140),smoothstep(.2,.9,l)*exp(-g*g*90.))*band*(.10+1.05*smoothstep(.30,.75,n)+.8*(n2-.4)+.9*(n3-.42))*1.45*(1.-.86*rift)*dark_;
      /* the thousands of stars too faint for the list, thickest along the Milky Way */
      if(dark_>.02){ vec3 e=vec3(l,w,g); float pw=uTan.y*2./uRes.y, crowd=.10+.55*clamp(band*(1.-.8*rift)*(.4+1.2*n),0.,1.);
        for(int k=0;k<3;k++){ float S=k==0?46.:k==1?88.:150.; vec3 p=e*S, id=floor(p); float h=h21(id.xy+id.z*17.3+float(k)*41.); if(h>crowd) continue; vec3 r=vec3(h21(id.yz+id.x*7.1+3.),h21(id.zx+id.y*9.7+5.),h21(id.xy+id.z*3.3+7.)); vec3 st=normalize(id+.10+.80*r); float a=length(e-st)/max(pw,.0004), m=pow(h/crowd,9.); c+=mix(vec3(.80,.88,1.),vec3(1.,.90,.76),r.x)*(.016+.20*m)*(k==0?1.:k==1?.62:.36)*exp(-a*a*1.1)*dark_*(.65+.35*sin(uTime*(3.+4.*r.y)+r.z*40.)); } } }
    c=mix(c,cl.rgb,cl.a);
    /* the moon, with its own face the right way up */
    float R=.0083, cm=dot(d,uMoon), px=uTan.y*2./uRes.y;
    if(uKC.r>1.5){ float a=acos(clamp(cm,-1.,1.)), S=.0052; c+=uKC*(5.*smoothstep(S+px,S-px,a)+.10*exp(-a*a*900.))*pow(clamp(1.-1.05*cl.a,0.,1.),1.8)*(1.-uVeil)*smoothstep(-.012,.004,d.z); }
    else if(cm>.9985){
      vec3 up=normalize(uPole-uMoon*dot(uPole,uMoon)), ri=cross(uMoon,up); vec2 q=vec2(dot(d,ri),dot(d,up))/R; float r=length(q), disc=smoothstep(1.+px/R,1.-px/R,r);
      vec3 s=vec3(q,sqrt(max(1.-r*r,0.))); float sea=0.; vec2 wob=(vec2(fb(q*5.),fb(q*5.+9.))-.48)*.17;
      ${MARIA.map(([lo, la, r]) => { const a = lo * D2R, b = la * D2R; return `sea=max(sea,smoothstep(${(r + .045).toFixed(3)},${Math.max(.01, r - .05).toFixed(3)},distance(s+vec3(wob,0.),vec3(${(Math.cos(b) * Math.sin(a)).toFixed(3)},${Math.sin(b).toFixed(3)},${(Math.cos(b) * Math.cos(a)).toFixed(3)}))));`; }).join('\n      ')}
      vec3 ty=vec3(-.144,-.686,.713), co=vec3(-.337,.168,.926); float dt=distance(s,ty), a=atan(s.x-ty.x,s.y-ty.y);
      float bright=exp(-dt*dt*900.)*.5+(.20*pow(vn(vec2(a*5.,1.)),2.)*exp(-dt*2.2)+.10*exp(-dt*9.))+exp(-pow(distance(s,co),2.)*420.)*.35;
      float face=(.80+.26*(fb(q*8.)-.45)+.10*(fb(q*21.)-.45))*(1.-.47*sea)+bright;
      vec3 ball=ri*q.x+up*q.y-uMoon*s.z; float day=smoothstep(-.05,.18,dot(ball,uSun)); 
      c+=vec3(1.,.955,.88)*face*(day*mix(1.55,.40,smoothstep(.34,.12,uTan.y))+.008)*disc*clamp(1.-1.02*cl.a,0.,1.)*(1.-uVeil); }
    /* a ring of light in thin haze */
    float ring=acos(clamp(cm,-1.,1.))/D22; c+=uLit*uKC*vec3(.45,.42,.38)*.012*exp(-sq((ring-1.)*(ring<1.?26.:9.)))*clamp(1.4-uVis,0.,.7)*(1.-uVeil);
  } else c=mix(c,cl.rgb,cl.a);
  o=vec4(squall(c,d),1.);
}`.replace('D22', '.3840');

const STAR_VS = COMMON + CLOUDS + `
in vec4 s; uniform mat3 uEq; uniform float uPx; out vec3 vc;
void main(){
  vec3 d=uEq*s.xyz; float z=dot(d,uF); gl_Position=vec4(9,9,9,1); gl_PointSize=1.; vc=vec3(0); if(z<=0.||d.z<=0.) return;
  float mag=mod(s.w,100.)-3., bv=floor(s.w/100.)/10.-.5, ext=clamp(1.-exp(-(d.z-.004)*12.),0.,1.);
  float b=pow(2.512,-(mag-1.))*ext*mix(.10,1.,clamp(uVis*1.4-.4,0.,1.)); b*=1.+.42*(1.-d.z)*sin(uTime*(5.+3.*fract(s.x*91.))+s.y*400.)*(1.-ext*.4);
  b*=1.-clamp(squall(vec3(0),d).r*1e4,0.,1.); b*=(1.-.8*uLit*pow(max(dot(d,uMoon),0.),6.))*pow(clamp(1.-1.05*clouds(d).a,0.,1.),1.4)*(1.-.5*uDusk)*pow(1.-uDay,3.)*(1.-uVeil);
  vec3 col=mix(vec3(.62,.77,1.),vec3(1.,.94,.84),clamp(bv*1.4,0.,1.)); col=mix(col,vec3(1.,.62,.32),clamp((bv-.8)*1.1,0.,1.));
  float a=pow(clamp(b,0.,12.),.72); vc=col*a*(.66+1.25*(1.-uLit)); float w=1.5+.75*clamp(a,0.,2.2); vc*=1.9/w; gl_PointSize=uPx*w*1.9; gl_Position=vec4(vec2(dot(d,uR),dot(d,uU))/z/uTan,.9999,1.);
}`;
const STAR_FS = `#version 300 es
precision highp float; in vec3 vc; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); o=vec4(vc*max(exp(-r*5.5)-.004,0.),0.); }`;

const PROJ = `
vec4 proj(vec3 p){ float z=dot(p,uF); const float n=.22, f=60000.; return vec4(dot(p,uR)/uTan.x,dot(p,uU)/uTan.y,(f+n)/(f-n)*z-2.*f*n/(f-n),z); }
float drop(float d){ float o=max(d-6200.,0.); return o*o/14900000.; }`;
/* light that reaches solid things: moon (and the hills in its way), sky, sweeping beams, lit villages */
const LIGHT = AIR.LANT + `
uniform sampler2D uShade; uniform vec4 uBP[2], uGlow[3]; uniform float uBA[10]; uniform int uBC[2];
vec2 mapUV(vec2 w){ return (w/${(STEP * M).toFixed(4)}+.5)/vec2(${NX}.,${NY}.); }
vec3 beams(vec3 p,vec3 n){ vec3 c=vec3(0); for(int i=0;i<2;i++){ if(uBP[i].w<=0.) continue; vec3 q=p-uBP[i].xyz; float r=length(q.xy), az=atan(q.x,q.y), k=0.; for(int j=0;j<uBC[i];j++){ float e=abs(mod(az-uBA[i*5+j]+PI,TAU)-PI); k+=exp(-pow(e/.055,2.)); }
  c+=vec3(1.,.88,.66)*uBP[i].w*k*smoothstep(8.,60.,r)/(1.+r*r/52000.)*(.35+.65*max(dot(n,-normalize(q)),0.)); } return c; }
vec3 village(vec3 p,vec3 n){ vec3 c=vec3(0); for(int i=0;i<3;i++){ if(uGlow[i].w<=0.) continue; vec3 q=uGlow[i].xyz-p; float d2=dot(q,q); c+=vec3(1.,.55,.22)*uGlow[i].w/(1.+d2/9000.)*(.20+.55*max(dot(n,q)/sqrt(d2+1.),0.)); } return c; }
vec3 ambient(vec3 n){ return vec3(.0175,.0300,.0530)*(.40+.60*uLit)*(.55+.45*n.z)+uAur*vec3(.002,.012,.006)*max(n.y+.4,0.)+uDay*(vec3(.125,.150,.195)*(.55+.45*n.z)+vec3(.20,.10,.05)*max(dot(n,normalize(vec3(uSun.xy,.12))),0.))*(1.-.75*uVeil)+uSunny*mix(vec3(.24,.33,.46)*(.55+.45*n.z)+vec3(.075,.070,.055)*(.5-.5*n.z),vec3(.42,.455,.485)*(.52+.48*n.z)+vec3(.045,.048,.050)*(.5-.5*n.z),uVeil); }
vec3 air(vec3 c,vec3 p){ float d=length(p), f=1.-exp(-d/(uVis*13000.)); return mix(c,skyAt(normalize(vec3(p.xy,30.)))*.82,f); }`;

const LAND_VS = COMMON + PROJ + `
in vec3 p, n; uniform float uFlip; centroid out vec3 vp, vn_, vw; centroid out float vh;
void main(){ vec3 q=p-uCam; vh=p.z-drop(length(q.xy)); q.z=uFlip*vh-uCam.z; vp=vec3(q.xy,vh-uCam.z); vw=p; vn_=n; gl_Position=proj(q); }`;
/* two patterns painted once, when the picture starts, and then laid over every hill at several sizes: rough ground (uStage 0) and broken rock (1).
   red is how high each spot stands, green and blue which way it leans, alpha a second pattern: patches for the ground, cracks for the rock. Both join up edge to edge */
const GRAIN = 1024, GRAIN_FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform float uStage;
vec3 h3(vec2 p,float n){ p=mod(p,n)+n*3.; vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
float vn(vec2 p,float n){ vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h3(i,n).x,h3(i+vec2(1,0),n).x,f.x),mix(h3(i+vec2(0,1),n).x,h3(i+1.,n).x,f.x),f.y); }
float fb(vec2 u,float n){ float a=.5,r=0.; for(int i=0;i<6;i++){ r+=a*vn(u*n+float(i)*3.,n); n*=2.; a*=.5; } return r; }
float land(vec2 u){ vec2 w=u+.07*vec2(fb(u+.3,3.),fb(u+.7,3.)); float a=.5,r=0.,n=4.,k=1.; for(int i=0;i<6;i++){ float q=1.-abs(vn(w*n+float(i)*5.,n)*2.-1.); q*=q; r+=a*q*k; k=clamp(q*1.4,.25,1.); n*=2.; a*=.5; } return r; }
/* split stone: every cell is a flat face with a lean of its own, and the faces break into smaller ones */
vec2 split(vec2 u,float n){ vec2 p=u*n, i=floor(p), f=fract(p); float d1=9.,d2=9.; vec2 b=vec2(0); vec3 c=vec3(0); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec3 h=h3(i+g,n); vec2 r=g+.12+.76*h.xy-f; float d=max(abs(r.x)*.9+abs(r.y)*.35,abs(r.y)*1.05); if(d<d1){ d2=d1; d1=d; b=r; c=h; } else d2=min(d2,d); } return vec2(c.z+dot(b,c.yx*2.-1.)*.75,d2-d1); }
float crack=0.;
float rock(vec2 u){ vec2 w=u+.030*vec2(fb(u,5.),fb(u+.4,5.)); vec2 a=split(w,5.), b=split(w+.013*a.x,13.), c=split(w+.007*b.x,34.); crack=smoothstep(.0,.10,a.y)*(.35+.65*smoothstep(.0,.13,b.y))*(.55+.45*smoothstep(0.,.2,c.y)); return a.x*.50+b.x*.24+c.x*.10+fb(u,24.)*.16-.10*(1.-crack); }
void main(){ vec2 u=v*.5+.5; float e=1./${GRAIN}.; if(uStage<.5){ float h=land(u); vec2 g=vec2(land(u+vec2(e,0)),land(u+vec2(0,e)))-h; o=vec4(h,clamp(g/e/18.+.5,0.,1.),fb(u+.17,5.)); } else { float gx=rock(u+vec2(e,0)), gy=rock(u+vec2(0,e)), h=rock(u); o=vec4(h*.75+.12,clamp((vec2(gx,gy)-h)/e/44.+.5,0.,1.),crack); } }`;
const LAND_FS = COMMON + LIGHT + `
/* centroid: worked out inside the hill, never past its edge, which put bright dots along the skyline */
centroid in vec3 vp, vn_, vw; centroid in float vh; out vec4 o; uniform vec4 uCut[8]; uniform int uNCut; uniform float uBase; uniform sampler2D uGrain, uRock;${MAT.GLSL}${window.Shade.GLSL}
/* a photograph laid over a whole hillside shows its repeats, so each patch of hill takes a different piece of it, and the patches melt into one another */
vec2 pcA, pcB; float pcS;
vec4 far4(vec2 p,vec2 dx,vec2 dy){ vec4 a=pcS<.99?textureGrad(uRock,p+pcA,dx,dy):vec4(0), b=pcS>.01?textureGrad(uRock,p+pcB,dx,dy):a; return pcS>.99?b:mix(a,b,pcS); }
vec3 farS(float l,vec2 p,vec2 dx,vec2 dy){ vec3 a=pcS<.99?shot(l,p+pcA,dx,dy):vec3(0), b=pcS>.01?shot(l,p+pcB,dx,dy):a; return pcS>.99?b:mix(a,b,pcS); }
void main(){
  if(vh<-.6) discard; if(uBase>.5) for(int i=0;i<uNCut;i++) if(all(lessThan(abs(vw.xy-uCut[i].xy),uCut[i].zz))) discard;
  float d=length(vp), near=exp(-d/420.); vec2 w=vw.xy; vec3 n0=normalize(vn_); float h=vw.z;
  /* gullies, hummocks, tussocks, stones: one pattern at four sizes, turned so that it never lines up with itself */
  vec4 a=texture(uGrain,w/1370.), b=texture(uGrain,vec2(w.y,-w.x)/241.+.31), c=texture(uGrain,-w/47.+.67), e=texture(uGrain,vec2(-w.y,w.x)/7.9);
  float low=smoothstep(1.,14.,h); vec2 A=(a.gb-.5)*18., B=(b.gb-.5)*18., C=(c.gb-.5)*18., D=(e.gb-.5)*18.;
  vec2 big=(A*52./1370.+vec2(-B.y,B.x)*13./241.)*low, small=-C*1.9/47.+vec2(D.y,-D.x)*.24/7.9;
  float k=max(n0.z,.35); vec3 n1=normalize(vec3(n0.xy-big*k,n0.z)), n=normalize(vec3(n1.xy-small*k,n1.z));
  float steep=1.-n1.z, rk=smoothstep(.17,.30,steep+(c.r-.45)*.16+(b.a-.5)*.24+(1.-n0.z)*.25), cav=1.;
  /* bare rock, laid on from the side and from above so that it never smears down a cliff */
  vec3 gx=dFdx(vw), gy=dFdy(vw), col=vec3(0); float shore=1.-smoothstep(1.6,4.2,h+(b.a-.5)*5.+(c.r-.5)*2.); float rs=max(rk,shore*smoothstep(.05,.13,1.-n0.z));
  if(rs>.004){ vec3 q=vw; q.z+=(b.r-.5)*9.; vec3 m=pow(abs(n1),vec3(5.)); m.z*=.4; m/=m.x+m.y+m.z; vec3 G=vec3(0); float H=0., K=0.; { float l=texture(uGrain,vec2(w.x+w.y*.7,h*1.6+w.y*.4)/640.+.13).r*19.+b.r*2.5, i=floor(l); pcA=sin(vec2(3.1,7.3)*i)*1.7; pcB=sin(vec2(3.1,7.3)*(i+1.))*1.7; pcS=smoothstep(.25,.75,l-i); }
    /* gullies running down between buttresses, and ledges where the grass has got a hold */
    vec2 bl=m.xy/(m.x+m.y+1e-4); vec4 g1=texture(uGrain,vec2(w.y/520.+.2,h/1500.)), g2=texture(uGrain,vec2(w.x/520.+.6,h/1500.)), g3=texture(uGrain,vec2((w.x-w.y)/610.,h/104.+b.r*.35)); float gu=bl.x*g1.r+bl.y*g2.r, gul=smoothstep(.62,.30,gu+(b.r-.5)*.30), wall=smoothstep(.35,.9,1.-m.z)*low; G.y+=bl.x*wall*(g1.g-.5)*3.1; G.x+=bl.y*wall*(g2.g-.5)*3.1; G.z+=wall*(g3.b-.5)*1.3;
    rs*=1.-wall*.88*smoothstep(.50,.66,g3.r+(c.r-.5)*.35+(e.r-.5)*.15*near+(gu-.5)*.35)*(1.-shore);
    m=max(m-.07,0.); m/=m.x+m.y+m.z; float far2=near>.06?1.:0., W=0.;
    for(int i=0;i<3;i++){ if(i==1&&far2<.5) continue; float L=i==0?46.:i==1?9.5:210., am=i==0?3.0:i==1?.62:13., wt=i==0?.36:i==1?.34*(.4+.6*near):.30; vec3 p=q/L, dx=gx/L, dy=gy/L; W+=wt; am*=44./L*(i==1?near:1.);
      if(m.x>0.){ vec4 X=i==1?textureGrad(uRock,p.yz,dx.yz,dy.yz):far4(p.yz,dx.yz,dy.yz); H+=wt*m.x*X.r; K+=wt*m.x*X.a; G.yz+=am*m.x*(X.gb-.5); }
      if(m.y>0.){ vec4 Y=i==1?textureGrad(uRock,p.xz+.4,dx.xz,dy.xz):far4(p.xz+.4,dx.xz,dy.xz); H+=wt*m.y*Y.r; K+=wt*m.y*Y.a; G.xz+=am*m.y*(Y.gb-.5); }
      if(m.z>0.){ vec4 Z=textureGrad(uRock,p.xy+.7,dx.xy,dy.xy); H+=wt*m.z*Z.r; K+=wt*m.z*Z.a; G.xy+=am*m.z*(Z.gb-.5); } }
    H/=W; K/=W; vec3 ph=vec3(1.); if(uMats>.5){ ph=vec3(0.); for(int i=0;i<2;i++){ bool fr=near<.10; float L=i==0?(fr?150.:19.):(fr?43.:4.3), wt=i==0?(fr?.4+.4*c.r:.55):(fr?.6-.4*c.r:.45); vec3 p=vw/L+(i==1&&fr?vec3(.37,.61,.13):vec3(0.)), dx=gx/L, dy=gy/L; vec3 t=vec3(0.); float ly=fr&&i==0?11.:6.; if(fr){ if(m.x>0.) t+=m.x*farS(ly,p.yz,dx.yz,dy.yz); if(m.y>0.) t+=m.y*farS(ly,p.xz+.4,dx.xz,dy.xz); if(m.z>0.) t+=m.z*farS(ly,p.xy+.7,dx.xy,dy.xy); } else { if(m.x>0.) t+=m.x*shot(6.,p.yz,dx.yz,dy.yz); if(m.y>0.) t+=m.y*shot(6.,p.xz+.4,dx.xz,dy.xz); if(m.z>0.) t+=m.z*shot(6.,p.xy+.7,dx.xy,dy.xy); } ph+=wt*t; } ph=grey(ph,.35)*1.05; } G-=n1*dot(G,n1); vec3 nr=normalize(n1-G*1.15); n=normalize(mix(n,nr,rs)); cav=mix(1.,(.30+.70*K)*(.45+1.1*H),rs);
    float bed=.5+.5*sin(q.z*.55+(w.x*.021+w.y*.013)+b.r*5.); vec3 r0=mix(vec3(.052,.053,.058),vec3(.150,.140,.124),clamp(H*1.1+bed*.35-.25,0.,1.)); r0=mix(r0,vec3(.150,.135,.075),smoothstep(.56,.72,e.a)*smoothstep(.5,.65,c.a)*.55*near); col=r0*ph*mix(1.30,.56,gul*wall); }
  vec3 grass=mix(vec3(.040,.045,.022),vec3(.105,.088,.044),smoothstep(.35,.65,c.a)), heath=mix(vec3(.040,.030,.024),vec3(.062,.040,.034),e.a); grass=mix(grass,heath,smoothstep(.46,.60,b.a+(c.r-.5)*.2)); grass*=.55+.9*mix(.5,e.r,.35+.65*near); if(uMats>.5){ grass*=mix(vec3(1.),grey(shot(8.,w/13.,gx.xy/13.,gy.xy/13.)*.5+shot(8.,w.yx/3.7,gx.yx/3.7,gy.yx/3.7)*.5,.5),.9); }
  vec3 shingle=mix(vec3(.070,.067,.062),vec3(.165,.155,.138),mix(.5,e.r,near))*(.7+.6*c.a); if(uMats>.5&&shore>.003){ /* stones of every size: from a way off it's the boulders that show, with dark gaps between them */ vec2 W=mat2(.8,.6,-.6,.8)*w; vec3 s1=shot(9.,w/2.6,gx.xy/2.6,gy.xy/2.6), s2=textureGrad(uMatC,vec3(W/9.5+.3,9.),mat2(.8,.6,-.6,.8)*gx.xy/9.5,mat2(.8,.6,-.6,.8)*gy.xy/9.5).rgb/MEAN[9]; s2=clamp(s2,0.,3.); float t=dot(s2,vec3(.3333)); s2=grey(s2,.5)*mix(.55,1.25,smoothstep(.45,1.15,t))*smoothstep(.10,.62,t); shingle*=mix(grey(s1,.6),s2*mix(vec3(1.),grey(s1,.6),.6),mix(.85,.45,near)); } vec3 soil=mix(grass,shingle,shore); col=mix(soil,col*cav,rs);
  /* where the tide has been: black weed, then a pale band, then the splash line */
  float tide=h+(c.a-.5)*1.1+(e.r-.5)*.5, wet=1.-smoothstep(1.0,1.9,tide); col=mix(col,col*1.35+.012,smoothstep(1.6,2.1,tide)*smoothstep(3.0,2.3,tide)*rs); col=mix(col,mix(col*.42,vec3(.020,.021,.010),smoothstep(.42,.60,e.a+.12)*.8),wet);
  /* snow lies in the hollows and on ledges, and blows off the ridges and the steep */
  float up=smoothstep(95.,200.,h+130.*(a.a-.5)+60.*(b.a-.5)), fall=max(up*1.15,uFrost*smoothstep(1.9,5.5,h+(c.a-.5)*3.)*1.45), lie=n.z*.35+n1.z*.65;
  float deep=fall+(.42-a.r)*.60*low+(.36-b.r)*.95+(.45-c.r)*.42+(.45-e.r)*.26*near-smoothstep(.10,.42,1.-lie)*1.55-rs*.22; float snow=smoothstep(.14,.40,deep)*step(.001,fall), thick=smoothstep(.40,.95,deep);
  n=normalize(mix(n,normalize(mix(n1,n,.38)),snow*thick)); cav=mix(cav,1.,snow*.7); col=mix(col,vec3(.46,.512,.58)*(.86+.18*c.a)*(uMats>.5?mix(vec3(1.),grey(shot(10.,w/3.3,gx.xy/3.3,gy.xy/3.3),0.),near):vec3(1.)),snow*(.80+.20*thick));
  float sh=texture(uShade,mapUV(w)).r, l, open_=mix(1.,.55+.75*clamp(b.r*.5+c.r*.5,0.,1.),.8); vec3 v=-vp/d, hv=normalize(v+uMoon); if(uLit>.02&&dot(n0,uMoon)>-.1) sh*=open(vp,n0); l=max(dot(n,uMoon),0.)*sh;
  vec3 c0=col*(uLit*uKC*vec3(.86,.93,1.)*l*.66+ambient(n)*(1.05+1.5*(1.-uLit))*open_*mix(cav,1.,.4)+beams(vp,n)*1.4+lamps(vp,n,n0)+village(vp,n)*(.75+.5*c.r));
  c0+=uLit*uKC*vec3(.8,.9,1.)*sh*(wet*.07*pow(max(dot(n,hv),0.),40.)+snow*.07*pow(max(dot(n,hv),0.),24.)+snow*near*.5*step(.985,h21(floor(w*7.)))*pow(max(dot(n,hv),0.),6.));
  o=vec4(air(c0,vp),1.);
}`;

/* tussocks and heather standing up from the ground near the landings. Each takes its colour from the ground under it, and none grows where the ground is rock, shingle or deep snow */
const TUFT_VS = COMMON + PROJ + `
in vec3 p, nn, cc, tt; in float w; in vec2 side; in vec3 at, up; in vec2 r; uniform float uStone, uScan; out vec2 vuv; uniform sampler2D uGrain;${MAT.GLSL} out vec3 vp, vn_, vc; out vec2 vg; out float vh;
void main(){ vec2 g=at.xy; float h=at.z, d=length(g-uCam.xy); vec4 a=textureLod(uGrain,g/1370.,0.), b=textureLod(uGrain,vec2(g.y,-g.x)/241.+.31,0.), c=textureLod(uGrain,-g/47.+.67,0.), e=textureLod(uGrain,vec2(-g.y,g.x)/7.9,1.);
  float low=smoothstep(1.,14.,h), k=max(up.z,.35); vec2 A=(a.gb-.5)*18., B=(b.gb-.5)*18.; vec3 n1=normalize(vec3(up.xy-(A*52./1370.+vec2(-B.y,B.x)*13./241.)*low*k,up.z));
  float rk=smoothstep(.17,.30,1.-n1.z+(c.r-.45)*.16+(b.a-.5)*.24+(1.-up.z)*.25), shore=1.-smoothstep(1.6,4.2,h+(b.a-.5)*5.+(c.r-.5)*2.);
  vuv=tt.xy; if(uStone>.5){ /* stones along the shore: thickest where the ground turns to shingle, black and wet below the tide mark */
    float f=fract(r.x*7.3), keep=step(r.x,.45+.95*c.a)*smoothstep(.25,.6,max(shore,rk*step(h,6.)))*(1.-smoothstep(300.,430.,d)), size=(.09+.16*f+.40*pow(f,9.))*keep, C=cos(r.y*TAU), S=sin(r.y*TAU); vec3 k3=vec3(1.+.5*fract(r.y*9.1),.8+.4*fract(r.y*5.7),.55+.4*fract(r.x*17.)); if(uScan>.5) k3=mix(vec3(1.),k3,.55)*vec3(1.05,1.05,1.12); vec3 q=p*k3, m=(uScan>.5?nn:p)/k3; q.xy=mat2(C,S,-S,C)*q.xy; m.xy=mat2(C,S,-S,C)*m.xy;
    vec3 v=at+q*size+vec3(0,0,size*.12); if(keep<.05) v.z-=4.; vh=v.z-drop(d); vp=vec3(v.xy-uCam.xy,vh-uCam.z); vg=v.xy; vn_=normalize(m); gl_Position=proj(vp);
    float tide=h+(c.a-.5)*1.1+(e.r-.5)*.5, wet=1.-smoothstep(1.0,1.9,tide); vc=mix(vec3(.085,.082,.080),vec3(.185,.172,.150),fract(r.x*31.7))*(uScan>.5?.35+.75*min(cc.r,1.1):.55+.45*smoothstep(-.3,.5,p.z)); vc*=mix(1.,1.3,smoothstep(1.6,2.1,tide)*smoothstep(3.,2.3,tide)); vc=mix(vc,mix(vc*.42,vec3(.020,.021,.010),smoothstep(.42,.60,e.a+.12)*.8),wet); vc=mix(vc,vec3(.46,.512,.58)*.9,uFrost*smoothstep(1.9,3.5,h)*smoothstep(.45,.8,vn_.z)*.85); return; }
  float hs=smoothstep(.46,.60,b.a+(c.r-.5)*.2), fall=max(smoothstep(95.,200.,h+130.*(a.a-.5)+60.*(b.a-.5))*1.15,uFrost*smoothstep(1.9,5.5,h+(c.a-.5)*3.)*1.45), snow=smoothstep(.14,.40,fall+(.42-a.r)*.60*low+(.36-b.r)*.95+(.45-c.r)*.42)*step(.001,fall);
  float keep=(1.-smoothstep(.25,.6,rk))*(1.-smoothstep(.15,.5,shore))*step(r.x,.65+.7*c.a)*(1.-smoothstep(360.,520.,d))*smoothstep(2.,8.,length(at-uCam)), size=(.45+.75*fract(r.x*7.3)+.5*c.r)*keep*mix(1.,.72,snow);
  float t=r.y*TAU, C=cos(t), S=sin(t); /* fine blades close by, broader ones far off, where a fine one would be thinner than a pixel */ vec3 q=vec3(p.xy*mix(1.,1.45,hs)+side*mix(.32,1.35,smoothstep(12.,110.,d)),p.z*mix(1.,.72,hs))*size; q.xy=mat2(C,S,-S,C)*q.xy; q.xy+=vec2(.05,.03)*p.z*p.z*size*(1.+sin(uTime*1.7+g.x*.21+g.y*.13)); if(keep<.05) q=vec3(0,0,-3.);
  vec3 v=at+q+vec3(0,0,-.05); vh=v.z-drop(d); vp=vec3(v.xy-uCam.xy,vh-uCam.z); vg=v.xy; vn_=normalize(up+vec3(q.xy,0.)*.55/max(size,.1)); gl_Position=proj(vp);
  vec3 grass=mix(vec3(.040,.045,.022),vec3(.105,.088,.044),smoothstep(.35,.65,c.a)), heath=mix(vec3(.040,.030,.024),vec3(.062,.040,.034),e.a); grass=mix(grass,heath,hs)*(.80+.45*fract(r.x*31.7)); if(uMats>.5) grass*=mix(vec3(1.),grey(shot(8.,g/13.,vec2(.02,0.),vec2(0.,.02))*.5+shot(8.,g.yx/3.7,vec2(.06,0.),vec2(0.,.06))*.5,.5),.9);
  vc=mix(grass*mix(.34,1.22,w),vec3(.46,.512,.58)*.9,snow*smoothstep(.2,.8,w)*.75); }`;
const TUFT_FS = COMMON + LIGHT + `
in vec3 vp, vn_, vc; in vec2 vg, vuv; in float vh; out vec4 o; uniform float uStone, uScan; uniform vec4 uScanC;${MAT.GLSL}${window.Shade.GLSL}
void main(){ vec3 n=normalize(vn_), skin=vec3(1.); if(uScan>.5){ vec3 px=dFdx(vp), py=dFdy(vp); vec2 gx=dFdx(vuv), gy=dFdy(vuv); vec3 n0=n; skin=min(textureGrad(uModC,vec3(vuv,uScanC.w),gx,gy).rgb/uScanC.rgb,1.7); float l=dot(skin,vec3(.3,.5,.2)); skin=mix(vec3(l),skin,.42)*pow(max(l,.05),-.28); leanM(uScanC.w,vuv,gx,gy,px,py,1.,n); if(!(dot(n,n)<1.5)) n=n0; } else if(uStone>.5){ vec3 g=cross(dFdx(vp),dFdy(vp)); float q=dot(g,g); if(q>1e-14){ g*=inversesqrt(q); n=normalize(n*.45+g*sign(dot(g,n))); } } float sh=texture(uShade,mapUV(vg)).r; if(uLit>.02) sh*=open(vp,n); float l=uStone>.5?max(dot(n,uMoon),0.)*sh:clamp(dot(n,uMoon)*.75+.25,0.,1.)*sh;
  vec3 c1=vc*skin; if(uStone>.5&&uScan<.5) c1*=.55+.9*fb3(vg*7.+vp.z*5.);
  o=vec4(air(c1*(uLit*uKC*vec3(.86,.93,1.)*l*.66+ambient(n)*(1.05+1.5*(1.-uLit))*.9+beams(vp,n)*1.4+lamps(vp,n,n)+village(vp,n)),vp),1.); }`;

const SOLID_VS = COMMON + PROJ + `
in vec3 p, n, c, t; uniform mat3 uRot; uniform vec3 uOrg; uniform float uFlip; uniform mat4 uL; out vec3 vp, vn_, vc, vt, vl, vo; out float vh;
void main(){ vec3 l=(uL*vec4(p,1.)).xyz, q=uRot*l+uOrg; vl=l; vo=p; vn_=uRot*(mat3(uL)*n); vc=c; vt=t; float d=length(q.xy); vh=q.z+uCam.z-drop(d); vp=vec3(q.xy,vh-uCam.z); q.z=uFlip*vh-uCam.z; gl_Position=proj(q); }`;
const SOLID_FS = COMMON + LIGHT + `
in vec3 vp, vn_, vc, vt, vl, vo; uniform mat4 uL; in float vh; out vec4 o; uniform float uHours, uIn; uniform vec3 uLampP, uDial; uniform float uFlip, uOn[${LIGHTS.length}]; uniform vec3 uHue[${LIGHTS.length}], uLamp; uniform float uBoat; uniform sampler2D uEnv; uniform mat3 uRot; uniform vec4 uSide; uniform sampler2D uGrain, uRock; uniform float uOwn; uniform vec2 uOwnN;${window.Shade.GLSL}
${window.Props.CARD_GLSL}${MAT.GLSL}${MAT.ROOM_GLSL}
vec3 env(vec3 r,float l){ r.z=abs(r.z); return textureLod(uEnv,r.xy/(1.+r.z)*.5+.5,l).rgb; }
/* tilt the surface by a height map h, in metres, without needing to know how it was laid on */
vec3 bumpN(vec3 n,float h,float k){ vec3 a=dFdx(vp), b=dFdy(vp), r1=cross(b,n), r2=cross(n,a); float det=dot(a,r1); vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2)*k; g*=min(1.,1.2*abs(det)/max(length(g),1e-12)); g=abs(det)*n-g; float gl=dot(g,g); return gl>1e-24?g*inversesqrt(gl):n; }
/* how a surface shines, from how rough the photograph says it is: 0 is glass, 1 is chalk */
void shine(float r,out float sp,out float gl,out float lodr){ r=clamp(r,.05,1.); sp=mix(1.25,.07,smoothstep(.12,.92,r)); gl=exp2(mix(9.,2.6,r)); lodr=.6+4.6*r; }
/* snow lying on the boat has depth: it is thickest in the middle of a board, thins to wet grains at a ragged edge, and drifts in low humps */
float drift(vec2 p){ return fb3(p*2.6)*.75+vn(p*13.)*.16+vn(p*37.)*.09; }
void blanket(vec2 p,float thick,inout vec3 col,inout vec3 n,vec3 n0,inout float sp,inout float gl,float near){
  float e=.012, a=drift(p), grit=vn(p*170.), lie=smoothstep(.55,.93,n0.z), d=a+thick-.52-(1.-lie)*.4+(grit-.5)*.07;
  float sn=smoothstep(.0,.035,d), wet=smoothstep(-.10,-.01,d)*(1.-sn), deep=smoothstep(0.,.16,d);
  col*=1.-.45*wet; sp=mix(sp,1.2,wet*.6);
  vec2 g=vec2(drift(p+vec2(e,0.))-a,drift(p+vec2(0.,e))-a)/e; g*=mix(.16,.05,deep); 
  vec3 s=normalize(n0-vec3(g,0.)+near*.22*vec3(vn(p*210.)-.5,vn(p.yx*230.+7.)-.5,0.));
  col=mix(col,mix(vec3(.50,.54,.59),vec3(.62,.66,.71),deep)*(.90+.10*grit),sn*(.80+.20*deep)); n=normalize(mix(n,s,sn)); sp=mix(sp,.05,sn); gl=mix(gl,14.,sn);
}
void main(){
  bool pic=uMats>.5; vec3 px=dFdx(vp), py=dFdy(vp); vec2 ux=dFdx(vt.xy), uy=dFdy(vt.xy); float metal=0.;
  if(uBoat<.5&&vh<-1.) discard; int m=int(vt.z+.5); float awake=m==5&&vt.z<5.39&&uHours>21.+4.2*((vt.z-5.)/.8+.5)?0.:1.; vec3 n=normalize(vn_), v=-normalize(vp); float dist=length(vp); if(dot(n,v)<0.) n=-n; vec2 u=vt.xy; vec3 col=vc, em=vec3(0); float gl=22., sp=.10, near=exp(-dist/160.), lodr=4., soft=0., sheen=0., shy=1.; vec3 n0=n;
  if(m>=100){ float L=float(m-100); vec4 t=textureGrad(uModC,vec3(u,L),ux,uy); col=t.rgb*vc; metal=clamp((t.a-.5)*2.,0.,1.); shine(leanM(L,u,ux,uy,px,py,1.,n),sp,gl,lodr); if(!(dot(n,n)<1.5)) n=n0; float in_=min(1.,max(vc.r,max(vc.g,vc.b))*1.7); sp*=in_*in_; /* nothing gleams at the bottom of a crack */ }
  else if(m==0&&pic){ vec2 q=u/1.3; vec3 t=shot(7.,q,ux/1.3,uy/1.3); col*=mix(vec3(1.),grey(t,0.),.75); float s=fb3(vec2(u.x*1.7,u.y*.35)); col*=.86+.22*s; float r=lean(7.,q,ux/1.3,uy/1.3,px,py,.8*near,n); shine(r*.9,sp,gl,lodr); sp*=.8; }
  else if(m==0){ float s=fb3(vec2(u.x*1.7,u.y*.35))*.6+vn(u*7.)*.4*near; col*=.80+.34*s; col=mix(col,col*vec3(.62,.52,.40),smoothstep(.62,.80,fb3(vec2(u.x*2.3,u.y*.22)))*.45*(1.-uBoat)); sp=.16; gl=50.; }
  else if(m==1||m==8||m==27){ float w=m==1?.16:m==27?.40:.115, k=u.y/w, pl=floor(k), f=fract(k), ph=h21(vec2(pl+floor(vc.r*97.),3.+floor(u.x/2.7+h21(vec2(pl,9.))))), y=f*w, fw=length(fwidth(u))+1e-6, fine_=smoothstep(.0024,.0008,fw), mid=smoothstep(.0085,.0022,fw);
    if(pic){ /* the grain is a photograph, moved along for every board so that no two match. Weathered softwood out on the docks, varnish aboard */
      bool raw=m==1; float L=raw?1.:0., Z=raw?1.25:.66, side=min(f,1.-f)*w, seam=1.-smoothstep(.0008,.0034+fw,side); vec2 q=(raw?u.yx:u)/Z+vec2(ph*7.3,fract(ph*13.7)*3.), gx=(raw?ux.yx:ux)/Z, gy=(raw?uy.yx:uy)/Z; vec3 t=shot(L,q,gx,gy);
      if(raw) col=mix(col,vec3(dot(col,vec3(.36))),.55)*.86; col*=(.74+.50*ph)*mix(vec3(1.),grey(t,raw?.6:.45),raw?1.15:.80); float r=lean(L,q,gx,gy,px,py,raw?1.25:.9,n);
      float worn=smoothstep(.50,.78,fb3(u*vec2(1.7,6.)+ph*9.)); r=raw?.55+.45*r:mix(.20+.34*r,.62,worn*.6); col=mix(col,vec3(dot(col,vec3(.36)))*1.15,worn*(raw?.25:.16)); shine(r,sp,gl,lodr);
      col*=mix(1.,.12,seam*clamp(near*1.6,0.,1.)); n=bumpN(n,-.0024*(1.-smoothstep(.0,.0060,side))*mid,near);
      if(raw){ vec2 nq=vec2((fract(u.x/.42)-.5)*.42,(abs(f-.5)-.30)*w); float nr=length(nq); col=mix(col,vec3(.055,.038,.028),smoothstep(.0052,.0036,nr)*near); col*=1.-.45*smoothstep(.030,.004,length(nq*vec2(.35,1.)))*near; } }
    else {
    /* a board sawn from a log: rings cut on the slant, fibres, pores, and now and then a knot */
    float cx=w*(.5+1.1*(ph-.5)), wob=vn(vec2(u.x*1.3+ph*40.,pl*7.)), R=sqrt(sq(y-cx)+sq(.010+.050*wob))+.0035*vn(vec2(u.x*5.+ph*11.,y*70.)); vec2 kq=vec2((fract(u.x/1.1+ph*7.)-.5)*1.1,y-w*(.25+.5*fract(ph*13.))); float kr=length(kq*vec2(.55,1.)), kn=step(.60,fract(ph*29.+floor(u.x/1.1+ph*7.)*.37)); R=mix(R,kr*.8,kn*smoothstep(.040,.010,kr));
    float ring=.5+.5*sin(R*(430.+380.*wob)+ph*20.); ring=mix(.5,ring*ring,mid); float fib=vn(vec2(u.x*9.+ph*9.,y*620.)), pore=smoothstep(.74,.86,vn(vec2(u.x*11.+ph*5.,y*1050.)))*fine_, broad=vn(vec2(u.x*.9+ph*31.,y*16.+ph*17.));
    col*=(.70+.36*ph)*(.74+.42*broad)*(1.12-.30*ring)*(1.+.26*(fib-.5)*fine_)*(1.-.24*pore)*mix(1.,.34,kn*smoothstep(.013,.006,kr)*mid); col=mix(col,col*vec3(1.12,.94,.76),broad*.5);
    float gap=min(f,1.-f)*w, seam=1.-smoothstep(.0010,.0040+fw,gap); col*=mix(1.,.22,seam*clamp(near*1.6,0.,1.)); float ht=(-.00005*ring-.00012*fib*fine_-.00010*pore)*mid-.0022*(1.-smoothstep(.0,.0065,gap))*mid;
    if(m==1){ float nr=length(vec2((fract(u.x/.42)-.5)*.42,(abs(f-.5)-.30)*w)); col=mix(col,vec3(.10,.07,.05),smoothstep(.0050,.0030,nr)*near*.8); col*=1.-.35*smoothstep(.022,.004,nr)*near; }
    float worn=smoothstep(.50,.74,fb3(u*vec2(2.2,9.)+ph*9.)); if(m!=1){ col=mix(col,mix(col*1.10,vec3(dot(col,vec3(.33)))*1.15,.45),worn*.55); sp=.62*(1.-.6*worn)*(1.-.5*pore); gl=mix(95.,24.,worn); lodr=mix(2.6,4.2,worn); } else { col=mix(col,vec3(dot(col,vec3(.33))),.22+.25*worn); sp=.10; gl=14.; }
    n=bumpN(n,ht,near); } }
  else if(m==12&&pic&&n0.z>.995){ /* the top of a quay: big worn flagstones, laid in rows, no two quite the same, with grass and dirt in the joints */
    vec2 q=u; q+=(vec2(vn(u*.7),vn(u*.7+31.))-.5)*.10; float row=floor(q.y/.92), w=1.15+.7*h21(vec2(row,4.)), x=q.x/w+h21(vec2(row,9.)), id=floor(x); vec2 f=vec2((.5-abs(fract(x)-.5))*w,(.5-abs(fract(q.y/.92)-.5))*.92); float e=min(f.x,f.y), k=h21(vec2(id,row)), fw=length(fwidth(u)), nr=smoothstep(.075,.012,fw);
    vec2 g=u*(.8+.1*k)+k*17.; vec3 t=shot(6.,g/3.4,ux/3.4,uy/3.4); col=mix(vec3(.155,.150,.140),vec3(.215,.200,.178),k)*mix(vec3(1.),grey(t,.7),.55)*(.80+.35*vn(u*.30)); float r=lean(6.,g/3.4,ux/3.4,uy/3.4,px,py,.40,n);
    float jt=smoothstep(.022+fw*.5,.005,e)*nr; col=mix(col,mix(vec3(.030,.027,.022),vec3(.040,.052,.018),smoothstep(.45,.65,vn(u*.9))),jt*.85); col*=1.-.30*smoothstep(.16,.0,e)*nr; n=bumpN(n,-.010*smoothstep(.05,.0,e),near*nr); float damp=smoothstep(.52,.72,fb3(u*.21+5.)); col*=1.-.42*damp; shine(mix(.85,.58,damp),sp,gl,lodr); }
  else if((m==2||m==12)&&pic){ float Z=m==2?2.3:2.0, L=m==2?2.:6.; vec2 q=u/Z+(m==12?vc.xy*9.:vec2(0.)); vec3 t=shot(L,q,ux/Z,uy/Z); float big=vn(u*.33+3.); col*=grey(t,.75)*(.72+.5*big)*(m==2?.70:.60); if(m==12&&n.z>.8) col*=.62+.55*fb3(u*.35+vc.yz*20.); float r=lean(L,q,ux/Z,uy/Z,px,py,1.35,n); shine(r+.12,sp,gl,lodr);
    if(uBoat<.5){ float tide=vh+(vn(u*2.1)-.5)*.9, wd=1.-smoothstep(1.0,1.7,tide); col=mix(col,mix(col*.40,vec3(.018,.023,.009),smoothstep(.30,.62,fb3(u*3.))),wd); shine(mix(r+.12,.52,wd),sp,gl,lodr); } }
  else if(m==2||m==12){ float far_=exp(-dist/300.); vec2 q=u; float joint=1., k=.5;
    if(m==2){ /* courses of uneven height, stones of uneven length, and here and there two courses in one */
      float y=u.y/.40+.35*vn(vec2(u.x*.35,floor(u.y/3.2)*7.)), r=floor(y), len=.62+.75*h21(vec2(r,3.)), x=u.x/len+h21(vec2(r,1.))*9., i=floor(x); float wob=(vn(u*5.)-.5)*.10; vec2 f=vec2(fract(x)*len,fract(y)*.40), ed=min(f,vec2(len,.40)-f)+wob*.25; joint=smoothstep(.004,.032,min(ed.x,ed.y)); k=h21(vec2(i,r)); q=u+vec2(k*7.,r*.37); }
    else k=vn(u*.8+vc.xy*40.);
    vec4 t1=texture(uRock,q/2.6), t2=texture(uGrain,q/1.1); vec3 T=vec3(k-.5,fract(k*7.)-.5,fract(k*13.)-.5);
    col*=mix(1.,(.55+.75*k)*mix(.38,1.,joint)*(.55+.80*t1.r),far_)*(.72+.5*t2.a); col=mix(col,col*vec3(1.12,.98,.80),fract(k*17.)*.6*far_); n=normalize(n+far_*(.16*T+.55*vec3(t1.g-.5,t1.b-.5,t2.g-.5))); sp=.07;
    /* weed and wet up to the tide mark, on anything standing in the sea */
    if(uBoat<.5){ float tide=vh+(t2.a-.5)*.9, wd=1.-smoothstep(1.0,1.7,tide); col=mix(col,mix(col*.45,vec3(.020,.024,.010),smoothstep(.35,.6,t2.r)),wd); sp+=wd*.4; gl=mix(gl,60.,wd); } }
  else if(m==30&&pic){ const float Z=3.1; vec2 q=u/Z+vc.xy*5.; vec3 t=shot(3.,q,ux/Z,uy/Z); float foot=u.y-3.; col*=.84*mix(vec3(1.),grey(t,.6),.95)*(.62+.62*fb3(vec2(u.x*1.9,u.y*.13)))*(.80+.42*fb3(u*.45+vc.xy*30.)); col=mix(col,vec3(.20,.195,.18),smoothstep(.60,.74,fb3(u*.7+vc.yz*50.))*.7); col=mix(col,vec3(.075,.085,.050),.75*exp(-max(foot,0.)*1.7)*smoothstep(.25,.7,fb3(u*1.7)+.15)); float r=lean(3.,q,ux/Z,uy/Z,px,py,1.5,n); shine(r+.1,sp,gl,lodr); }
  else if(m==30){ /* limewash over rubble: lumpy, streaked below the eaves, green and damp at the foot, worn through in patches */
    float far_=exp(-dist/300.); vec4 t1=texture(uRock,u/3.1), t2=texture(uGrain,u/4.3), t3=texture(uGrain,vec2(u.x*1.6,u.y*.10)+.2); float foot=u.y-3., bare=smoothstep(.60,.74,t2.a+.14*exp(-foot*1.4)+.06*t1.r);
    col*=.70+.34*t2.a+.12*t3.a; col*=mix(1.,.62+.45*t3.r,.55); col=mix(col,vec3(.20,.18,.155)*(.4+.9*t1.r),bare*.85); col=mix(col,vec3(.085,.095,.060),.72*exp(-max(foot,0.)*2.1)*smoothstep(.2,.7,t2.r+.25)); n=normalize(n+far_*(.30+.4*bare)*vec3(t1.g-.5,t1.b-.5,t2.g-.5)); sp=.04; }
  else if(m==3){ if(pic){ const float Z=3.0; vec2 Q=u/Z+vc.yz*7.; col*=grey(shot(4.,Q,ux/Z,uy/Z),.4)*1.05; float R=lean(4.,Q,ux/Z,uy/Z,px,py,1.4,n), a=fb3(u*.8+vc.xy*40.), b=fb3(u*vec2(2.6,.5)+7.); col*=vec3(1.10,1.0,.86)*(.62+.75*b); col=mix(col,vec3(.062,.066,.030),smoothstep(.52,.78,a)*.75); col=mix(col,vec3(.17,.17,.13),smoothstep(.70,.80,fb3(u*4.3+a*3.))*.55); shine(max(R,.62),sp,gl,lodr); sp*=.7; } else { float r=u.y/.24, q=u.x/.30+.5*mod(floor(r),2.), k=h21(vec2(floor(q),floor(r))), far_=exp(-dist/180.); col*=mix(1.,(.62+.8*k)*mix(.45,1.,smoothstep(.0,.16,fract(r)))*mix(.6,1.,smoothstep(0.,.07,min(fract(q),1.-fract(q)))),far_); n=normalize(n+far_*.10*vec3(k-.5,fract(k*5.)-.5,0.)); sp=.34; gl=34.; }
    /* snow on the roof: thick at the eaves, thin near the ridge, sliding off in patches, with an uneven edge */
    vec4 t1=texture(uGrain,u/9.+vc.xy), t2=texture(uGrain,u/2.3); float dp=uFrost*1.5+(.46-t1.r)*.75+(t1.a-.5)*1.1+(.45-t2.r)*.22-u.y*.035, sn=smoothstep(.12,.34,dp)*step(.02,uFrost); col=mix(col,vec3(.47,.522,.59)*(.88+.18*t1.a),sn); n=normalize(mix(n,n0,sn)-sn*.10*vec3(t1.gb-.5,0.)); sp*=1.-.9*sn; }
  else if(m==35){ col*=.95+.08*vn(u*60.); sp=.12; gl=18.; }   /* sugar icing: clean and dull */
  else if(m==34){ /* a lighthouse: many coats of paint over courses of stone, streaked by salt and rust, flaking on the weather side, green at the foot */
    float far_=exp(-dist/260.), row=floor(u.y/.46), qx=u.x/.95+.5*mod(row,2.), jy=fract(u.y/.46), jx=fract(qx), joint=1.-smoothstep(0.,.05,min(jy,1.-jy))*smoothstep(0.,.03,min(jx,1.-jx)), k=h21(vec2(floor(qx),row)); vec4 t1=texture(uRock,u/2.3), t2=texture(uGrain,u/5.1), t3=texture(uGrain,vec2(u.x*.55,u.y*.022)+.2), t4=texture(uGrain,vec2(u.x*1.3,u.y*.05)+.6);
    col*=(.80+.10*k*far_+.22*t2.a)*mix(1.,.60+.55*t3.r,.75); col*=1.-.22*joint*far_; col=mix(col,col*vec3(.72,.56,.40),smoothstep(.55,.78,t4.a)*.60); float bare=smoothstep(.70,.735,t2.a+.12*(texture(uGrain,u/1.1).r-.4)+.05*t1.r); col=mix(col,vec3(.21,.19,.165)*(.5+.8*t1.r),bare*.85); col=mix(col,vec3(.070,.085,.045),.80*exp(-max(u.y,0.)*.75)*smoothstep(.25,.65,t2.r+.2));
    n=normalize(n+far_*vec3(t1.gb-.5,t2.g-.5)*(.22+.5*bare)-far_*joint*vec3(0,0,.16)*sign(jy-.5)); sp=.16*(1.-bare); gl=26.; }
  else if(m==33){ /* a buoy: chalky old paint with rust run down it, weed and wet where the water laps, .2 up from its own zero */
    float a=atan(vo.y,vo.x), run=vn(vec2(a*11.,vo.z*.7))*vn(vec2(a*31.,vo.z*1.3)), h=vo.z-.2+(vn(vec2(a*9.,uTime*.55))-.5)*.10+(vn(vec2(a*26.,3.))-.5)*.05; col*=.74+.34*fb3(vec2(a*3.,vo.z*2.6)); col=mix(col,vec3(.10,.045,.02),smoothstep(.34,.62,run)*.45*near);
    float wd=1.-smoothstep(.03,.12,h), weed=1.-smoothstep(-.03,.05,h+(vn(vec2(a*40.,vo.z*9.))-.5)*.10); col*=mix(1.,.42,wd); col=mix(col,vec3(.016,.022,.010),weed*.85); sp=mix(.14,1.3,wd); gl=mix(26.,140.,wd); lodr=mix(4.,2.,wd); shy=.38; }
  else if(m==4&&pic&&vc.r>vc.b*2.2&&vc.g>vc.b*1.6&&vc.r>.2){ /* brass: rubbed bright where hands go, brown in the hollows, finely scratched */
    float t1=fb3(u*vec2(7.,5.)+3.), t2=fb3(vo.xy*31.+vo.z*23.), sc=vn(vo.xz*vec2(420.,900.)+vo.y*370.)*near, dull=smoothstep(.40,.72,t1*.6+t2*.4); metal=.96; col=mix(vec3(.62,.41,.17),vec3(.26,.15,.065),dull*.6)*(.96+.08*sc); shine(mix(.24,.50,dull)+.06*sc,sp,gl,lodr); }
  else if(m==4&&pic){ const float Z=.62; vec2 q=u/Z+vo.xy*.01; vec3 t=shot(5.,q,ux/Z,uy/Z); float r=lean(5.,q,ux/Z,uy/Z,px,py,.55,n), lum=dot(vc,vec3(.333)), old_=smoothstep(.45,.75,r); metal=mix(.95,.35,old_); col*=mix(vec3(1.),grey(t,.5),.55); col=mix(col,vec3(.085,.040,.018),old_*.55*step(lum,.2)); shine(lum>.2?r*.42:r*.85,sp,gl,lodr); }
  else if(m==4){ sp=.9; gl=60.; col*=.6+.7*vn(u*30.); }
  else if(m==5){ /* a sash window: a painted frame, four panes that don't sit quite flat, curtains, and a room behind that's lit in the evening and dim by day */
    vec2 g=u; float fw=length(fwidth(g)), id=h21(floor(vo.xy*.7+vo.z*.3)+vc.xy*31.), fr=smoothstep(.07-fw,.07+fw,g.x)*smoothstep(.93+fw,.93-fw,g.x)*smoothstep(.05-fw,.05+fw,g.y)*smoothstep(.95+fw,.95-fw,g.y), bar=smoothstep(.016,.030+fw,abs(g.x-.5))*smoothstep(.014,.026+fw,abs(g.y-.5)), glass=fr*bar;
    float drawn=mix(.44,.24,id), cu=smoothstep(drawn-.03,drawn+.01,abs(g.x-.5)+.035*vn(vec2(g.y*3.,id*90.))), fold_=.72+.28*sin(abs(g.x-.5)*(95.+40.*id)+vn(vec2(g.y*4.,g.x*6.))*2.), blind=fract(id*7.)>.62?smoothstep(.0,.012,g.y-mix(.60,.85,fract(id*19.))):0.; float room=.62+.5*vn(g*vec2(5.,4.)+vc.xy*9.)-.35*smoothstep(.55,1.,g.y)*vn(g*9.);
    em=vc*glass*room*mix(1.,.55*fold_+.1,cu)*mix(1.,.72,blind)*1.05*(1.-.97*uSunny)*(1.-.4*uDay)*awake;
    float day=max(uSunny*(1.-.35*uVeil),uDay*.30); vec3 in_=mix(vec3(.020,.019,.018)*(.5+vn(g*5.+id*9.)),vec3(.20,.185,.16)*fold_,cu); in_=mix(in_,vec3(.23,.21,.17),blind);
    vec2 pn=floor(g*2.); vec3 rn=normalize(n+(vec3(h21(pn+id*7.),h21(pn+id*13.+3.),h21(pn+id*29.))-.5)*.035+.012*(vec3(vn(g*7.+id*5.),vn(g*6.+9.),0.)-.5)); float fz=pow(1.-clamp(dot(rn,v),0.,1.),4.);
    em+=glass*(in_*day*1.1*(1.-fz)+env(reflect(-v,rn),1.)*(.055+.90*fz)); col=vec3(.42,.42,.40)*(.85+.25*vn(vo.xy*9.+vo.z*13.))*(1.-glass); n=normalize(n0); }
  else if(m==6||m==14){ float fz=pow(1.-clamp(dot(n,v),0.,1.),3.); if(m==14&&fz<.25) discard; em=env(reflect(-v,n),1.)*(.10+.9*fz); col=vc*.3; sp=1.; gl=300.; }
  else if(m==7&&pic){ /* laid rope: three strands wound round each other, and the yarns in each */
    float a=u.x*38.+u.y*56., h=abs(sin(a*1.5708)), y=.5+.5*sin((u.x*2.1-u.y*1.3)*900.), fw=length(ux)+length(uy), k1=smoothstep(.022,.006,fw), k2=smoothstep(.0024,.0008,fw); col*=mix(.80,.34+.72*sqrt(h),k1)*(1.-.22*y*k2)*(.82+.36*vn(u*vec2(9.,30.))); n=bumpN(n,.0042*sqrt(h)*k1+.0003*y*k2,near); sp=.05; gl=7.; }
  else if(m==7){ float s=sin((u.x*150.+u.y*90.)); col*=.72+.4*s*near; sp=.03; }
  else if(m==9){ int i=int(vc.r+.5); float ring=.65+.35*sin(vl.z*46.); em=uHue[i]*uOn[i]*(9.*ring+4.)+env(reflect(-v,n),2.)*.35; col=vec3(.02); }
  else if(m==10){ em=vc*1.25*(1.-.72*uSunny); col=vec3(0); }
  else if(m==11){ col*=.6+.9*vn(vl.xy*3.+vl.z*2.); n=normalize(n+.8*vec3(vn(vl.xy*5.)-.5,vn(vl.yz*5.)-.5,vn(vl.zx*5.)-.5)); col=mix(col,vec3(.7,.76,.82),.55*uFrost*smoothstep(.3,.8,n.z)); sp=0.; }
  else if(m==16&&pic){ /* wool cloth: a photographed weave, and the creases of a real piece of cloth pushed together (tools/people/crease.py), laid on from the front, the side and above */
    vec3 on=normalize(transpose(mat3(uL))*(transpose(uRot)*n0)), w=abs(on); w*=w; w*=w; w/=w.x+w.y+w.z; vec3 own=vc/max(vc.r+vc.g+vc.b,1e-4), q=vo/.62+own*vec3(37.,53.,41.), gx=dFdx(vo)/.62, gy=dFdy(vo)/.62, t=vec3(0); float d=0., a=.34+.75*smoothstep(.30,.68,fb3(vo.xz*4.+vo.y*3.+own.rg*20.)); q.xy+=step(0.,on.yx)*.37;
    if(w.y>.03){ t+=w.y*shot(12.,q.xz*2.1,gx.xz*2.1,gy.xz*2.1); d+=w.y*lean(12.,q.xz,gx.xz,gy.xz,px,py,a*w.y,n); }
    if(w.x>.03){ t+=w.x*shot(12.,q.yz*2.1,gx.yz*2.1,gy.yz*2.1); d+=w.x*lean(12.,q.yz+.21,gx.yz,gy.yz,px,py,a*w.x,n); }
    if(w.z>.03){ t+=w.z*shot(12.,q.xy*2.1,gx.xy*2.1,gy.xy*2.1); d+=w.z*lean(12.,q.xy+.43,gx.xy,gy.xy,px,py,a*w.z*.6,n); }
    float blot=fb3(vec2(vo.x+vo.y*.8,vo.z)*6.+own.rg*9.), lint=vn(vec2(vo.x*420.+vo.y*300.,vo.z*420.)); col*=mix(vec3(1.),t,1.25)*(.70+.44*blot)*(1.+(d-.5)*1.1*a); col=mix(col,vec3(dot(col,vec3(.33)))*1.25+.004,.16*smoothstep(.45,.75,blot)); n=bumpN(n,.00018*lint*smoothstep(.002,.0006,length(fwidth(vo))),near); sp=.02; gl=6.; sheen=.16; }
  else if(m==16){ vec3 q=vo; float fw=length(fwidth(q))+1e-6, k1=smoothstep(.016,.004,fw), k2=smoothstep(.0011,.00035,fw); vec2 a=vec2(q.x+q.y*.8,q.z+q.y*.35); float felt=vn(a*46.)*.6+vn(a*105.+7.)*.4, blot=fb3(a*7.), twill=.5+.5*sin((a.x+a.y)*1700.), rub=vn(vec2(a.x*300.,a.y*300.));
    col*=.76+.30*blot+.24*(felt-.5)*k1+.20*(twill-.5)*k2; n=bumpN(n,(.0011*felt*k1+.00016*twill*k2+.0002*rub*k2),near); sp=.03; gl=6.; sheen=.34; }
  else if(m==25){ vec2 q=vec2(u.x,u.y)/vec2(.0085,.0070); float c0=fract(q.x), s=abs(c0-.5)*2., v=fract(q.y+s*.75), fw=length(fwidth(q)), k=smoothstep(.50,.16,fw), h=sin(v*PI)*(1.-.55*pow(abs(s-.5)*2.,3.)); col*=mix(.86,.52+.62*h,k); n=bumpN(n,.0016*h*k,near); sp=.02; gl=6.; sheen=.6; }
  else if(m==23){ vec2 q=vec2(u.x/.0065,u.y/.0052); float r=floor(q.y), fw=length(fwidth(q)), k=smoothstep(1.,.35,fw), a=abs(fract(q.x+.5*mod(r,2.))-.5)*2., b=sin(fract(q.y)*PI), h=b*(.6+.4*a), t=h21(vec2(floor(q.x+.5*mod(r,2.)),r)); col*=mix(.90,(.62+.45*h)*(.86+.26*t),k); n=bumpN(n,.0011*h*k,near); sp=.12; gl=18.; }
  else if(m==19){ sp=.12; gl=11.; sheen=.18; soft=.25; }
  else if(m==20){ float bar=.5+.5*sin((u.x+abs(u.y)*.9)*2600.), k=smoothstep(.0012,.0004,length(fwidth(u))); col*=1.-.14*bar*k-.22*smoothstep(.0009,.0003,abs(u.y))*k; sp=.10; gl=16.; soft=.30; sheen=.22; }
  else if(m==21){ float fw=length(fwidth(vo)), p=vn(vec2(vo.x+vo.y*.6,vo.z+vo.y*.4)*900.), p2=vn(vec2(vo.x-vo.y*.5,vo.z+vo.y*.7)*430.), b=vn(vo.xz*60.+vo.y*40.), k=smoothstep(.0014,.0004,fw); col*=.93+.12*b-.10*k*smoothstep(.62,.80,p); col.r*=1.+.08*vn(vo.xz*28.+3.); n=bumpN(n,(.00010*p+.00016*p2)*k,near); sp=.20; gl=13.; soft=.34; sheen=.03; }
  else if(m>=60&&m<100){ /* a face, from its photograph: the colour, and the pores and lines, which stand up or lie down with how light they are */
    int L=m-60; vec3 mean=FACE[L]; col=vc*mean; float fw=length(fwidth(vo)); if(uSkins>.5){ vec3 q=vec3(u,float(L)), t=textureGrad(uFace,q,ux,uy).rgb, t2=textureLod(uFace,q,4.5).rgb; float l=dot(t,vec3(.4,.4,.2))/max(dot(t2,vec3(.4,.4,.2)),.01); col=vc*t; n=bumpN(n,.0011*clamp(l-1.,-.5,.5),near); sp=.13+.10*smoothstep(1.02,1.2,l); float lip=smoothstep(.10,.24,t.r/max(t.g,.01)/(mean.r/mean.g)-1.)*step(.25,mean.r); sp+=.16*lip; }
    float p=vn(vec2(vo.x+vo.y*.6,vo.z+vo.y*.4)*900.), p2=vn(vec2(vo.x-vo.y*.5,vo.z+vo.y*.7)*430.), k=smoothstep(.0014,.0004,fw); n=bumpN(n,(.00007*p+.00010*p2)*k,near); gl=15.; soft=.30; sheen=.03; }
  else if(m==28){ /* an eye: white with a few fine veins, a dark ring, the iris in fibres, the pupil wide open for the night */
    float r=length(u), a=atan(u.y,u.x), fib=vn(vec2(a*9.,r*2.5))*.6+vn(vec2(a*26.,r*5.))*.4; vec3 white=mix(vec3(.40,.37,.34),vec3(.42,.24,.20),smoothstep(1.35,2.2,r)*.75); white*=1.-.10*smoothstep(.60,.72,vn(vec2(a*14.,r*3.))); vec3 ir=vc*(.34+.8*fib)*(1.+.6*smoothstep(.95,.55,r)); ir=mix(ir,vc*.18,smoothstep(.80,1.,r)); ir=mix(ir,vec3(.004),smoothstep(.54,.48,r)); col=mix(ir,white,smoothstep(.96,1.08,r)); col*=1.-.55*smoothstep(.35,1.1,u.y+.12*r); sp=1.3; gl=340.; lodr=1.; }
  else if(m==29){ float a=vn(vo.xz*95.+vo.y*70.), b2=vn(vo.yz*240.+vo.x*180.), k=smoothstep(.006,.0015,length(fwidth(vo))); col*=.80+.34*a+.18*(b2-.5)*k; n=bumpN(n,(.0018*a+.0007*b2)*k,near); sp=.03; gl=6.; sheen=.75; soft=.30; }
  else if(m==31){ float r=length(u), slot=length(u*vec2(1.,3.4)); vec3 ir=vc*(.7+.8*vn(vec2(atan(u.y,u.x)*8.,r*3.)))*(1.+.6*smoothstep(.2,.9,r)); col=mix(vec3(.004),ir,smoothstep(.62,.74,slot)); col*=1.-.9*smoothstep(1.05,1.30,r); sp=1.4; gl=300.; lodr=1.; }
  else if(m==32){ vec2 q=vec2(u.x/.0052,u.y/.0052); float rr=floor(q.y), sc=length(vec2(fract(q.x+.5*mod(rr,2.)),fract(q.y))-vec2(.0,.5)), k=smoothstep(.9,.3,length(fwidth(q))); col*=mix(1.,.74+.42*smoothstep(1.05,.3,sc),k); col*=mix(vec3(1.),vec3(.92,1.04,1.10)+.10*sin(vec3(0.,2.,4.)+u.x*70.+dot(n,v)*6.),.7); sp=1.7; gl=70.; lodr=2.4; soft=.10; }
  else if(m==22){ float a=atan(vo.x,vo.y+.02), s=vn(vec2(a*70.,vo.z*16.)), s2=vn(vec2(a*210.,vo.z*30.)); col*=.55+.60*s+.30*s2; n=normalize(n+near*.22*vec3(s-.5,s2-.5,0.)); sp=.24; gl=22.; sheen=.10; }
  else if(m==26){ float ch=smoothstep(.70,.78,vn(vo.xz*95.+vo.y*60.)); col=mix(col*(.92+.16*vn(vo.xz*30.)),vec3(.05,.045,.04),ch*.7); sp=1.1; gl=130.; lodr=2.; }
  else if(m==35){ /* the wet skin of a dolphin or a whale: smooth as rubber, old scratches, and a film of water running back over it */
    float k=smoothstep(.02,.004,length(fwidth(vo))), scr=smoothstep(.80,.86,vn(vec2(vo.y*3.+vo.x*9.,(vo.z+vo.x)*70.)))*smoothstep(.45,.7,vn(vo.yz*4.)); col*=.90+.20*vn(vo.yz*7.+vo.x*5.); col=mix(col,col*1.5+.02,scr*.5*k); float run=vn(vec2(vo.y*5.+uTime*3.5,vo.x*34.+vo.z*21.)); n=normalize(n+(.10*(run-.5))*vec3(.6,.2,1.)*k); sp=1.75; gl=150.; lodr=1.4; soft=.06; }
  else if(m==36){ /* a bird's body: small soft feathers lying over one another like tiles */
    float a=atan(vo.x,vo.z), rw=floor(vo.y/.015), k=smoothstep(.55,.12,fwidth(vo.y)/.015); vec2 q=vec2(a*4.6+.5*mod(rw,2.),fract(vo.y/.015)); float sc=length(vec2((fract(q.x)-.5)*1.5,q.y*.9)), id=h21(vec2(floor(q.x),rw)), st=vn(vec2(a*60.,vo.y*30.)); col*=.90*mix(1.,(.925+.09*smoothstep(1.1,.2,sc))*(.94+.10*id),k)*mix(1.,.93+.13*st,near); n=normalize(n+vec3(id-.5,sc-.6,st-.5)*.05*k); sp=.05; gl=9.; sheen=.30; soft=.30; }
  else if(m==37){ /* a bird's wing. Long flight feathers along the back edge, each lying over the next, with a shaft and a rounded tip; in front of them rows of smaller ones. u: metres out from the body, and how far forward from 0 to 1 */
    float un=step(1.5,u.y), q=u.y-2.*un, w=.030, X=u.x-(.5-q)*.05*smoothstep(.15,.6,u.x), id=floor(X/w), f=fract(X/w), k=smoothstep(.55,.15,fwidth(X)/w), tip=.045*sq(abs(f-.42)*2.)+.030*h21(vec2(id,3.)); if(q<tip*smoothstep(1.2,.4,fwidth(X)/w)) discard;
    float sh_=mix(.74,1.08,smoothstep(0.,.30,f))*(.93+.12*h21(vec2(id,9.)))*(1.-.30*smoothstep(.055,.0,abs(f-.42))), barbs=vn(vec2(X*900.+q*60.,q*24.)); sh_*=.95+.10*barbs;
    for(int i=0;i<4;i++){ float fi=float(i), wi=.024-.004*fi, b0=.44+.13*fi, fx=fract(u.x/wi+fi*.37), bb=b0+.035*sq(abs(fx-.5)*2.); if(q>bb) sh_=mix(.70,1.05,smoothstep(0.,.055,q-bb))*(.95+.10*h21(vec2(floor(u.x/wi+fi*.37),fi+20.))); }
    col*=.92*mix(.96,sh_,k); float thro=max(dot(-v,uMoon),0.); em=vc*uLit*uKC*(.05+.30*thro)*smoothstep(.55,.1,q)*uSunny*.8; sp=.05; gl=9.; sheen=.25; soft=.35; }
  else if(m==38){ /* old tanned sailcloth: strips sewn together with a double seam, creases pulled from the corners, faded and salt-stained, and the sun coming through it. u: along the foot, and up from it */
    float h=u.y*11.+u.x*.8, st=fract(h), fw=fwidth(h), seam=1.-smoothstep(.035,.05+fw,abs(st-.06)), strip=h21(vec2(floor(h),4.)); float cr=vn(vec2(atan(u.y+.02,u.x+.02)*16.,length(u)*2.2))*.6+vn(vec2(atan(u.y+.02,1.02-u.x)*18.,length(vec2(1.-u.x,u.y))*2.))*.6, puck=vn(vec2(u.x*46.,floor(h)))*exp(-sq((st-.06)/.16));
    col*=(.80+.24*strip)*(.70+.55*fb3(u*vec2(5.,9.)+3.))*(1.-.42*seam)*(.84+.26*cr)*(.92+.2*puck); col=mix(col,vec3(.36,.27,.20),.30*smoothstep(.45,.8,fb3(u*vec2(3.,14.)+9.))); n=normalize(n+vec3(cr-.6,puck*.6,(cr-.6)*.5+seam*.15)*.34);
    em=col*uLit*uKC*uSunny*(.10+.55*pow(max(dot(-v,uMoon),0.),2.))*(1.-.4*seam); sp=.03; gl=6.; sheen=.10; soft=.22; }
  else if(m==39&&pic){ /* rock that the tide covers and uncovers, from a photograph laid on from three sides: weed and wet at the foot, then barnacles, then lichen */
    vec3 an=pow(abs(n0),vec3(4.)); an/=an.x+an.y+an.z; vec3 p=vo/2.1, ox=dFdx(vo), oy=dFdy(vo), dx=ox/2.1, dy=oy/2.1; vec3 t=an.x*shot(6.,p.yz,dx.yz,dy.yz)+an.y*shot(6.,p.xz+.4,dx.xz,dy.xz)+an.z*shot(6.,p.xy+.7,dx.xy,dy.xy); vec3 p2=vo/.62; vec3 t2=an.x*shot(6.,p2.yz,ox.yz/.62,oy.yz/.62)+an.y*shot(6.,p2.xz,ox.xz/.62,oy.xz/.62)+an.z*shot(6.,p2.xy,ox.xy/.62,oy.xy/.62);
    float lum=dot(t,vec3(.3333))*.6+dot(t2,vec3(.3333))*.4, b=fb3(vo.xy*1.7+vo.z*1.3), b2=vn(vo.yz*5.+vo.x*4.), h=vh+(b-.5)*.9; col*=grey(t,.5)*(.45+.6*dot(t2,vec3(.3333)))*(.75+.5*b); col=mix(col,vec3(.36,.35,.31),.55*smoothstep(.62,.72,vn(vo.xz*38.+vo.y*31.))*smoothstep(.35,.7,h)*smoothstep(1.25,.8,h)*near); col=mix(col,vec3(.27,.20,.06),.6*smoothstep(.60,.74,b2*.5+b*.5)*smoothstep(1.5,2.3,h));
    float weed=smoothstep(.75,.25,h)*smoothstep(.30,.55,b2*.4+b*.6+.12); col=mix(col,vec3(.045,.043,.014)*(.5+.9*vn(vec2(vo.x*22.+vo.y*19.,vo.z*5.))),weed*.9); float wet_=smoothstep(1.2,.5,h); col*=1.-.45*wet_; n=normalize(n+vec3(lum-1.,b2-.5,.3*(lum-1.))*.28); sp=mix(.05,.75,wet_); gl=mix(9.,46.,wet_); }
  else if(m==40){ /* sea ice: rotten and white on top, hard and blue in the hollows and at the waterline, with old cracks running through and the light coming in */
    float b=fb3(vo.xy*.9+vo.z*.7), c1=vn(vec2(vo.x*1.3+vo.z*.8,vo.y*1.1-vo.z*1.7)), cr=1.-smoothstep(.0,.05,abs(c1-.5)), pit=vn(vo.xy*7.+vo.z*6.)*.6+vn(vo.yz*17.+vo.x*13.)*.4, up=smoothstep(.25,.75,n0.z+(b-.5)*.6), lap_=smoothstep(.95,.25,vh+(b-.5)*.5); vec3 blue=mix(vec3(.07,.20,.28),vec3(.19,.33,.40),b), white=vec3(.40,.44,.465)*(.80+.28*pit);
    col=mix(blue,white,clamp(.35+.75*up+.35*(pit-.5)-.55*lap_-.5*cr,0.,1.)); col=mix(col,vec3(.05,.20,.30),.45*cr*(1.-up)); n=normalize(n+(vec3(pit,vn(vo.zx*7.),vn(vo.yx*9.))-.5)*.34*near); em=blue*(uSunny*vec3(.10,.17,.20)*(1.-.5*uVeil)+uDay*(1.-uSunny)*vec3(.03,.05,.07))*(1.-.6*up)+blue*uLit*uKC*.05*(1.-uSunny); sp=mix(.25,1.4,max(lap_,cr*.7)); gl=mix(22.,140.,lap_); lodr=mix(3.,1.2,lap_); soft=.35; }
  else if(m==24){ sp=1.6; gl=260.; lodr=1.; }
  else if(m==18){ em=uLamp*7.; col=vec3(0); }
  else if(m==17){ /* a printed glass scale lit from behind by two small bulbs: three bands of marks, station names too small to read, and a needle with its shadow */
    float fx=fwidth(u.x)+1e-5, fy=fwidth(u.y)+1e-5, ink=0.; for(int i=0;i<3;i++){ float b=float(i), y0=.20+.25*b, k=i==0?28.:i==1?40.:22., x=u.x*k+b*.37, big=step(mod(floor(x),5.),.5), h=mix(.045,.095,big), in_=smoothstep(.04,.05,u.x)*smoothstep(.96,.95,u.x);
        ink+=in_*(1.-smoothstep(.07,.07+fx*k*1.2,abs(fract(x)-.5)))*step(y0,u.y)*step(u.y,y0+h)*.85; ink+=in_*(1.-smoothstep(.006,.006+fy,abs(u.y-y0)))*.7;
        vec2 w=vec2(u.x*k*2.6,(u.y-y0-.115)/.06); float word=step(.45,h21(vec2(floor(u.x*k/5.+b*.3),b+3.))); ink+=in_*word*step(0.,w.y)*step(w.y,1.)*step(.35,h21(floor(vec2(w.x*3.,w.y*4.))+b*7.))*step(fract(w.x*.33),.8)*.6; }
    float bulb=.55*exp(-pow((u.x-.22)*3.4,2.)-pow((u.y-.95)*1.6,2.))+.55*exp(-pow((u.x-.78)*3.4,2.)-pow((u.y-.95)*1.6,2.))+.30, rim=smoothstep(0.,.05,u.x)*smoothstep(1.,.95,u.x)*smoothstep(0.,.10,u.y)*smoothstep(1.,.90,u.y);
    vec3 paper=mix(vec3(1.,.56,.17),vec3(1.,.70,.32),bulb)*bulb*mix(.45,1.,rim); float nd=1.-smoothstep(.005,.005+fx,abs(u.x-uDial.x)), sh=1.-smoothstep(.004,.022,abs(u.x-uDial.x-.012));
    col=vec3(.40,.33,.20)*mix(.35,1.,rim)*(1.-.85*min(ink,1.))*(1.-.4*sh); em=paper*(1.-.93*min(ink,1.))*(1.-.5*sh)*mix(.30,1.,uDial.y); col=mix(col,vec3(.45,.02,.01),nd); em=mix(em,vec3(.55,.04,.015),nd*uDial.y); sp=1.; gl=600.; lodr=.5; }
  else if(m==15||m==13){ vec2 q=m==15?vec2(vo.x,vo.y-(${window.Props.DIAL.y.toFixed(4)}))/${window.Props.DIAL.r.toFixed(4)}:northUp(vec2(vl.x,vl.y+.75)/.118,uRot); em=dialInk(q)*(uLamp*(m==15?.46:.55)+(m==15?vec3(.105,.070,.035):vec3(.02))); col=vec3(.04); sp=.03; gl=300.; }
  float inn=uIn*uBoat*step(abs(vl.x),.945)*step(-3.13,vl.y)*step(vl.y,-1.225)*step(vl.z,2.99), wetb=0.;
  /* boards out in the weather: spray lies in patches, darkens the wood and shines */
  if(uBoat>.5&&(m==8||m==1||m==0||m==4)&&inn<.5&&vl.z<2.05){ vec3 up=transpose(uRot)*n0; float lie=smoothstep(.55,.92,up.z); wetb=lie*smoothstep(.40,.62,fb3(vl.xy*vec2(3.4,1.9)+3.)+.10*vn(vl.xy*21.)-.02-.16*uSunny)*(1.-.75*uFrost)*(1.-.35*uSunny)+(1.-lie)*.22*(1.-.7*uSunny); col*=mix(1.,.50,wetb); sp=mix(sp,1.5,wetb); gl=mix(gl,240.,wetb*lie); lodr=mix(lodr,1.2,wetb*lie); n=normalize(mix(n,n0,wetb*lie*.72)); if(near>.5) n=normalize(n+lie*wetb*.030*vec3(vn(vl.xy*38.)-.5,vn(vl.yx*41.+5.)-.5,0.)); }
  float sh=uBoat>.5?1.:texture(uShade,mapUV(vp.xy+uCam.xy)).r;
  if(uBoat>.5) sh=texture(uShade,mapUV(uCam.xy)).r; if(uLit>.02&&dot(n,uMoon)+soft+.05>0.) sh*=open(vp,n0); if(uBoat>.5&&inn<.5&&uFrost>.02&&(m<19||m==23||m==25)&&n0.z>.5) blanket(vl.xy,.30*uFrost,col,n,n0,sp,gl,near);
  /* the landings are walked on: snow stays in hollows and along the edges, and feet have worn it away down the middle */
  if(uBoat<.5&&uFrost>.02&&m==1&&n0.z>.5&&vh>.6&&dist<220.) blanket(u,.24*uFrost-.02-.10*smoothstep(.45,.7,fb3(u*.9+7.)),col,n,n0,sp,gl,near);
  vec3 hv=normalize(v+uMoon); float l=max((dot(n,uMoon)+soft)/(1.+soft),0.)*sh, fr=pow(1.-clamp(dot(n,v),0.,1.),5.); vec3 F0=mix(vec3(.04),min(col*1.7,vec3(.95)),metal), F=F0+(1.-F0)*fr, tint=mix(vec3(1.),min(F0*2.2,vec3(1.)),metal); col*=1.-.80*metal; vec3 room=vec3(1.,.28,0.), rl=transpose(uRot)*n; bool lit3=uLit3>.5&&inn>.5; if(lit3) room=roomAt(vl,rl);
  float rim=pow(1.-clamp(dot(n,v),0.,1.),3.); vec3 lampL=vec3(0); lampG=gl; if(inn<.99) lampL=lamps(vp,n,n0);
  vec3 c=col*(uLit*uKC*vec3(.86,.93,1.)*l*.62+ambient(n)*mix(1.,room.g*(1.+.45*uSunny),inn)+beams(vp,n)*1.4*(1.-inn)+lampL*shy*(1.-inn)+(uBoat>.5?village(vp,n)*.5*(1.-inn):village(vp,n)*.8)); c+=tint*sp*lampS*(1.-inn);
  c+=tint*uLit*uKC*vec3(1.,.96,.88)*sh*sp*pow(max(dot(n,hv),0.),gl)*(.35+gl*.012)*.35+env(reflect(-v,n),lodr)*F*sp*mix(1.3,.80,metal)*mix(uBoat>.5&&m<100?.6:.22,1.,smoothstep(-.30,.12,reflect(-v,n).z))*(1.-.85*inn);   /* what faces down mirrors dark sea and planks, not the sky */
  if(sheen>0.) c+=(col*.9+vec3(.012))*sheen*rim*(uLit*uKC*vec3(.86,.93,1.)*(.25+.75*sh)*(.35+.65*max(dot(-v,uMoon),0.))*.55+ambient(n)*1.5)*(1.-.8*inn);
  if(uBoat>.5){
    /* the chart lamp, low down and aft, and the sidelights */
    vec3 L=uLampP-vl; float q=dot(L,L); vec3 ln=normalize(L)*transpose(uRot), rn=n; vec3 Lw=uRot*normalize(L); float wl=max(dot(rn,Lw),0.); if(uOwn>.5&&wl+sp>0.) room.r*=lampOpen(${window.Shade.LAMPS + 2},uRot*-L+n0*(.010+.005*sqrt(q)),uOwnN.y); c+=col*uLamp*wl*.62*room.r/(q+.18)+tint*uLamp*sp*room.r*pow(max(dot(rn,normalize(Lw+v)),0.),gl)*(.35+gl*.006)*.5/(q+.4);
    if(lit3){ c+=col*uLamp*room.b*.40; /* what shiny things see of the lit room round them */ vec3 rr=transpose(uRot)*reflect(-v,n), far3=roomAt(clamp(vl+rr*.55,vec3(-.88,-3.05,1.1),vec3(.88,-1.30,2.92)),vec3(0.)); c+=F*sp*uLamp*vec3(.62,.40,.24)*(far3.b*.9+far3.r*.10); }
    for(int i=0;i<2;i++){ float s=i==0?-1.:1.; vec3 S=vec3(s*uSide.x,uSide.y,uSide.z)-vl; float r=dot(S,S), op=step(-.12,s*vl.x); if(uOwn>.5&&op>0.&&r<25.&&inn<1.) op*=lampOpen(${window.Shade.LAMPS}+i,uRot*-S+n0*(.008+.005*sqrt(r)),uOwnN.x); op=max(op,.30*smoothstep(.40,.06,sqrt(r))); /* a little leaks round the housing */ c+=op*col*(i==0?vec3(1.,.05,.02):vec3(.02,.9,.32))*uSide.w*(.25+.75*max(dot(rn,uRot*normalize(S)),0.))*.050/(r+.035)*(1.-inn); if(wetb>.02) c+=op*(i==0?vec3(1.,.05,.02):vec3(.02,.9,.32))*uSide.w*wetb*pow(max(dot(rn,normalize(uRot*normalize(S)+v)),0.),60.)*.10/(r+.12)*(1.-inn); }
    { vec3 R=vec3(.545,-1.47,2.15)-vl; float r=dot(R,R); c+=col*vec3(1.,.55,.18)*uDial.y*inn*.010/(r+.012); }
  }
  if(uFlip<0.) em*=3.2;
  if(m>=100) c=clamp(c,0.,2.5); /* no sparks off edges thinner than a pixel */ o=vec4(air(c+em,vp),1.);
}`;
const DEPTH_VS = `#version 300 es
in vec3 p; uniform mat4 uSM, uL; void main(){ gl_Position=uSM*(uL*vec4(p,1.)); }`;
const DEPTH_FS = `#version 300 es
precision highp float; void main(){}`;
const LID_VS = COMMON + PROJ + `
in vec3 p; uniform mat3 uRot; uniform vec3 uOrg; void main(){ gl_Position=proj(uRot*p+uOrg); }`;

/* ---------- the sea ---------- */
const WAVES = `
uniform sampler2DArray uD0, uD1, uS0, uS1, uS2; uniform vec3 uFr, uInv; uniform vec2 uOf[3]; uniform float uSea; uniform sampler2D uGround;
float bed(vec2 p){ return texture(uGround,(((p+uCam.xy)/${(STEP * M).toFixed(4)})+.5)/vec2(${NX}.,${NY}.)).r; }
vec4 lay(sampler2DArray s,vec2 u,float f,float lod){ float a=floor(f); return mix(textureLod(s,vec3(u,mod(a,64.)),lod),textureLod(s,vec3(u,mod(a+1.,64.)),lod),f-a); }
vec4 layA(sampler2DArray s,vec2 u,float f){ float a=floor(f); return mix(texture(s,vec3(u,mod(a,64.))),texture(s,vec3(u,mod(a+1.,64.))),f-a); }`;
const WATER_VS = COMMON + PROJ + WAVES + `
in vec3 g; out vec2 vq; out vec3 vp; out float vz, vb;
void main(){ vec2 q=g.xy*g.z; float r=g.z; vb=-bed(q); float calm=mix(.18,1.,smoothstep(0.,7.,vb))*uSea; vec3 D=vec3(0);
  if(r<2600.){ float s=r*.055; D+=lay(uD0,q*uInv.x+uOf[0],uFr.x,max(0.,log2(s/.76))).xyz*(1.-smoothstep(1700.,2600.,r)); if(r<340.) D+=lay(uD1,q*uInv.y+uOf[1],uFr.y,max(0.,log2(s/.18))).xyz*(1.-smoothstep(200.,340.,r)); }
  D*=calm; vz=D.z; vq=q; vp=vec3(q+D.xy,D.z-uCam.z); gl_Position=proj(vp); }`;
const WATER_FS = COMMON + LIGHT + WAVES + `
in vec2 vq; in vec3 vp; in float vz, vb; out vec4 o; uniform sampler2D uEnv, uRefl;${window.Shade.GLSL} uniform int uN; uniform vec3 uLP[8], uLC[8]; uniform vec4 uHull, uShip; uniform float uWake, uGleam, uRain; uniform vec4 uLiv[8]; uniform vec2 uLivD[8]; uniform int uLivN; uniform vec3 uShipL; uniform int uNB; uniform vec4 uBy[4], uByC[4], uByT;
vec3 env(vec3 r,float l){ r.z=max(r.z,.0)+.002; return textureLod(uEnv,r.xy/(1.+r.z)*.5+.5,l).rgb; }
void main(){
  float t=length(vp); vec3 d=vp/t; vec2 vd=normalize(d.xy), vs=vec2(vd.y,-vd.x), wp=vq+uCam.xy;
  float gust=.55+.9*vn(wp*.0075+uTime*.018)*(.6+.8*vn(wp*.031-uTime*.03)), calm=mix(.25,1.,smoothstep(0.,6.,vb));
  vec4 a=layA(uS0,vq*uInv.x+uOf[0],uFr.x), b=layA(uS1,vq*uInv.y+uOf[1],uFr.y), c3=layA(uS2,vq*uInv.z+uOf[2],uFr.z); vec3 k=vec3(1.,.95,.85*gust)*uSea*calm;
  vec2 S=a.xy*k.x+b.xy*k.y+c3.xy*k.z; float V=.0011+.5*(max(a.z-dot(a.xy,a.xy),0.)*k.x*k.x+max(b.z-dot(b.xy,b.xy),0.)*k.y*k.y+max(c3.z-dot(c3.xy,c3.xy),0.)*k.z*k.z)+.0040*gust*gust*smoothstep(8.,120.,t);
  /* rain: every drop leaves a ring that runs out and dies. Further off there are only the pits they make, which take the shine off */
  if(uRain>.02&&t<60.){ float nr=smoothstep(16.,5.,t); if(nr>0.) for(int i=0;i<3;i++){ float cs=i==0?.31:i==1?.23:.41, fi=float(i); vec2 g=wp/cs+fi*7.7, id=floor(g); float h=h21(id+fi*19.), T=uTime*(1.1+.5*h)+h*9., k=floor(T), f=T-k; if(h21(id+k*3.7+fi)>uRain*.85) continue; vec2 c0=vec2(h21(id+k+5.),h21(id+k+11.))*.36+.32, q=(fract(g)-c0)*cs; float L=length(q), r=f*.30*cs, w=.006+.008*f, e=(L-r)/w; S+=q/max(L,1e-3)*sin(e*2.2)*exp(-e*e)*(1.-f)*(1.-f)*.75*nr; }
    V+=uRain*(.004+.010*vn(wp*9.+uTime*7.))*smoothstep(2.,12.,t)*smoothstep(60.,25.,t); }
  vec3 view=-d, n=normalize(vec3(-S,1.)); float gv=max(-d.z,.012), cv=clamp(dot(n,view),.02,1.);
  float F=.02+.98*pow(1.-cv,5.)/(1.+20.*V); vec3 r=reflect(d,n); r.z=abs(r.z)+.03+V*1.5; r=normalize(r);
  vec3 sky=env(r,clamp(2.+log2(1.+V*160.),0.,6.));
  /* hills, houses and windows in the water: look up the mirrored picture where each facet would send you */
  vec2 uv=gl_FragCoord.xy/uRes; float sr=dot(S,vd), sl=dot(S,vs), blur=sqrt(V)*1.30+.003, lod=clamp(log2(blur*.30/uTan.y*.25*uRes.y),0.,2.7); vec4 R=vec4(0); float ws=0.;
  for(int i=-6;i<=6;i++){ float q=float(i)*.33, w=exp(-q*q*.62); vec2 o2=uv+vec2(sl*2.*cv/uTan.x*.5+q*blur*.05/uTan.x,-(sr+q*blur)/uTan.y); vec4 s=textureLod(uRefl,vec2(clamp(o2.x,.001,.999),o2.y),lod); float in_=step(0.,o2.y); R+=s*w*in_; ws+=w; } R/=ws;
  vec3 mir=sky*(1.-R.a)+R.rgb;
  /* buoys close by. The mirrored picture is too soft to join a thing to the water it's in, so look for each one along the ray the water throws back: sharp at its foot, breaking up further down.
     uBy: where, how wide. uByC: colour, how wide at the top against the foot. uByT: how tall */
  float lap=9.; for(int i=0;i<uNB;i++){ vec3 e=uBy[i].xyz-vp; float w=uBy[i].w, L=length(e.xy); if(L>9.*w) continue; lap=min(lap,L-w); vec3 q=reflect(d,normalize(vec3(-S*.8,1.))); q.z=abs(q.z)+.01; vec2 f=normalize(q.xy); float s=dot(e.xy,f), b0=abs(e.x*f.y-e.y*f.x), up=max(s-w,0.)*q.z/length(q.xy)-e.z, hi=up/uByT[i], foot=1.-smoothstep(.05*w,.45*w,up), soft_=.05+sqrt(V)*.9*max(s,0.), wide_=w*mix(mix(.80,uByC[i].w,clamp((hi-.1)/.9,0.,1.)),1.,foot), cov=smoothstep(wide_+soft_,wide_-soft_,b0)*step(0.,s)*smoothstep(1.+soft_/uByT[i],1.-soft_/uByT[i],hi);
    vec3 bc=mix(uByC[i].rgb,vec3(.5),step(w,1.2)*step(.45,hi)*step(hi,.57)), bn=normalize(vec3(-f,.15)); mir=mix(mir,bc*(uLit*uKC*.24+ambient(bn)*.9+lantern(vp+q*max(s-w,0.),bn)*.20),cov*(.90-.30*clamp(hi,0.,1.))); }
  float sh=texture(uShade,mapUV(wp)).r*(uLit>.02&&t<420.?open(vp,vec3(0,0,1)):1.), moonF=max(dot(vd,normalize(uMoon.xy+1e-5)),0.);
  vec3 body=mix(vec3(.0005,.0030,.0050),vec3(.0045,.0110,.0110),exp(-max(vb,0.)*.45))*(.35+.65*uLit)+uLit*sh*uKC*vec3(.004,.020,.022)*pow(moonF,3.)*clamp(vz*.9+.12,0.,1.)*(1.-F)+(uSunny+.35*uDay)*mix(mix(vec3(.004,.026,.036),vec3(.030,.085,.080),exp(-max(vb,0.)*.30)),vec3(.013,.026,.030),uVeil*.65)*(.6+.4*mix(sh,1.,uVeil));
  vec3 c=mix(body,mir*.92,clamp(F,0.,1.));
  { vec3 h=normalize(uMoon+view); vec2 s=-h.xy/h.z-S; float D=exp(-dot(s,s)/(2.*V))/(TAU*V), fh=.02+.98*pow(1.-clamp(dot(h,view),0.,1.),5.); c+=(1.-.92*uVeil*uDay)*uLit*sh*uKC*vec3(1.,.93,.82)*min(fh*D/(4.*gv+.08),60.)*.040; }
  for(int i=0;i<uN;i++){ vec3 L=uLP[i]-vp; float q=length(L), tot=length(uLP[i]); L/=q; if(t>tot*1.02) continue; vec3 h=normalize(L+view); vec2 s=-h.xy/h.z-S; float D=exp(-dot(s,s)/(2.*V))/(TAU*V), fh=.02+.98*pow(1.-clamp(dot(h,view),0.,1.),5.); c+=uLC[i]*min(fh*D/(4.*gv+.05),60.)*.026*min(tot*tot/(q*q+400.),9.); }
  /* foam: breaking crests, surf along the shore, and your own wake */
  float lace=fb3(wp*1.15+vec2(uTime*.10,-uTime*.07)+S*1.4), fine_=vn(wp*7.+S*3.), foam=smoothstep(.50,.80,(a.w*1.35+b.w*.75)*uSea*gust+.10+.17*smoothstep(.75,1.7,uSea))*smoothstep(.38,.62,lace)*.85*exp(-t/900.);
  float edge=vb+vz*.8, wild=clamp(uSea*1.1-.12,0.,1.), surf=smoothstep(mix(.55,3.,wild),.1,edge)*mix(.55,1.,wild)*smoothstep(.42,.82,.5+.5*sin(edge*1.9+uTime*.75+vn(wp*.05)*7.)*.8+lace*.45-.25)+smoothstep(mix(.30,.75,wild),.02,edge)*.8; foam=max(foam,clamp(surf,0.,1.)*smoothstep(.34,.70,lace+.10)*.74);
  vec2 hb=vp.xy-uHull.xy; vec2 bq=vec2(dot(hb,vec2(uHull.w,-uHull.z)),dot(hb,uHull.zw)); float ax_=abs(bq.x), hw=1.27*pow(max(0.,1.-pow(max(0.,(bq.y+.8)/5.4),2.35)),.74), skin=ax_-hw;
  if(bq.y<4.9&&bq.y>-90.){ float st=-3.4-bq.y, wk=uWake*(st>0.?smoothstep(1.25+st*.035,.3,ax_)*exp(-st*.045)*smoothstep(0.,.5,st):0.), arm=uWake*exp(-sq((ax_-1.0-max(0.,3.4-bq.y)*.30)/(.16+max(0.,3.4-bq.y)*.016)))*exp(-max(0.,3.4-bq.y)*.075)*smoothstep(4.9,3.6,bq.y), sk=bq.y>-3.6?exp(-max(skin,0.)*7.)*(.22+.75*uWake)*smoothstep(4.7,3.9,bq.y):0.; foam=max(foam,clamp((wk*.95+arm*.62)*smoothstep(.36,.70,lace+.10*fine_)+sk*smoothstep(.35,.6,lace+.15*fine_),0.,1.)); }
  if(uShipL.z>0.){ vec2 h=vp.xy-uShip.xy; vec2 b2=vec2(dot(h,vec2(uShip.w,-uShip.z)),dot(h,uShip.zw)); float ax=abs(b2.x), st=-uShipL.x*.5-b2.y, a0=max(0.,st+uShipL.x); if(st>-uShipL.x*1.05&&st<320.){ float wk=st>0.?smoothstep(uShipL.y*.55+st*.03,uShipL.y*.08,ax)*exp(-st/80.):0., arm=exp(-sq((ax-uShipL.y*.42-a0*.25)/(.7+a0*.03)))*exp(-a0/75.)*smoothstep(-.02,.06,a0/uShipL.x); foam=max(foam,uShipL.z*(wk*.95+arm*.7)*smoothstep(.34,.68,lace+.1*fine_)); } }
  /* the water laps round a buoy: dark up against it, with a broken line of bubbles that comes and goes */
  if(lap<3.){ float g=max(lap,0.), in_=.5+.5*sin(uTime*1.1-g*7.+vn(wp*1.3)*4.); c*=1.-.62*exp(-g*7.); foam=max(foam,smoothstep(.17+.10*in_+.25*(uSea>1.?1.:uSea),.0,g)*smoothstep(.34,.60,lace+.22*fine_)*(.35+.45*in_)); foam=max(foam,exp(-sq((g-.30-.55*fract(uTime*.35))/.05))*(1.-fract(uTime*.35))*smoothstep(.46,.66,lace+.15*fine_)*.30); }
  /* close to, foam is a net of bubbles that tears into holes as it dies away, over water that's paler for the air in it */
  float airy=0.; if(foam>.015&&t<110.){ float k=smoothstep(110.,45.,t); vec2 wq=wp+.40*vec2(lace-.5,vn(wp*2.3+7.)-.5); float n1=1.-smoothstep(.02,.36,web(wq*1.35)), n2=1.-smoothstep(.03,.46,web(wq*3.9+3.)), n3=t<26.?1.-smoothstep(.05,.50,web(wq*11.+S)):.45, bub=n1*.42+n2*.34+n3*.24, cut=1.-foam*1.38; airy=foam*k*mix(.35,1.,smoothstep(1.5,5.,edge)); float solid_=smoothstep(cut-.03,cut+.22,bub), torn=smoothstep(cut-.16,cut+.42,bub+(vn(wq*17.)-.5)*.22); foam=mix(foam*.92,mix(solid_,torn,.75)*min(1.,.30+foam),k); }
  c+=airy*(1.-.55*uVeil)*(uLit*uKC*vec3(.010,.034,.036)*sh+(uSunny+.35*uDay)*vec3(.026,.060,.064)+ambient(vec3(0,0,1))*vec3(.03,.055,.055));
  /* thick foam is a heap of froth, not paint: it has lumps with a lit side and a dark side, and the water shows through where it thins */
  float heap=1.; vec2 lean=vec2(0.); if(foam>.02&&t<140.){ float k=smoothstep(140.,50.,t), e=.07; vec2 q=wp*vec2(1.)+S*.8+vec2(uTime*.16,-uTime*.11); q+=.35*vec2(vn(q*1.9)-.5,vn(q*1.9+5.)-.5);
    #define FROTH(p) (vn((p)*2.3)*.46+vn((p)*6.1+3.)*.32+vn((p)*15.+8.)*.22*smoothstep(45.,14.,t))
    float h0=FROTH(q), hx=FROTH(q+vec2(e,0.)), hy=FROTH(q+vec2(0.,e)); lean=(vec2(hx,hy)-h0)/e*.55*k*smoothstep(.1,.6,foam); heap=mix(1.,.50+.95*smoothstep(.22,.74,h0),k); foam*=mix(1.,smoothstep(.12,.50,h0+foam*.42),k*.85); }
  foam*=.72+.45*fine_; vec3 fn=normalize(vec3(-S*.6-lean,1.));
  c=mix(c,vec3(.60,.66,.70)*heap*(uLit*uKC*vec3(.86,.93,1.)*max(dot(fn,uMoon),0.)*sh*.62+ambient(fn)*1.4+beams(vp,fn)+lamps(vp,fn,vec3(0,0,1))+village(vp,fn)*.8),clamp(foam,0.,.92));
  if(uLivN>0&&t<90.){ float g=0.; for(int i=0;i<uLivN;i++){ vec2 q=vp.xy-uLiv[i].xy; float a=-dot(q,uLivD[i]), s=dot(q,vec2(uLivD[i].y,-uLivD[i].x)), f=a/uLiv[i].z; if(f<-.25||f>1.) continue; s+=(vn(wp*.9+uTime*.4)-.5)*.9*max(f,0.); float wd=.26+.85*max(f,0.); g+=uLiv[i].w*exp(-s*s/(wd*wd))*smoothstep(-.25,.05,f)*pow(1.-max(f,0.),1.6); }
    if(g>.004){ float n1=fb3(wp*2.2+vec2(uTime*.5,-uTime*.35)), n2=1.-smoothstep(.02,.40,web(wp*3.1+n1*1.3)); vec2 sp_=wp*9., si=floor(sp_); float mote=smoothstep(.16,.04,length(fract(sp_)-.25-.5*vec2(h21(si+3.),h21(si+8.))))*step(.80,h21(si))*(.5+.5*sin(uTime*5.+h21(si+5.)*40.)); c+=vec3(.012,.33,.27)*g*(.10+.42*smoothstep(.36,.76,n1)*(.45+.55*n2)+.9*mote*n1); } }
  /* where the water's full of living light, whatever breaks it shines: your wake most of all */
  if(uGleam>0.){ float ck=smoothstep(.40,.85,a.w*uSea*gust+.35*lace), sw=pow(max(0.,vn(wp*.55+uTime*.13)*vn(wp*1.7-uTime*.21)),3.); c+=vec3(.015,.40,.46)*uGleam*(1.-.45*uLit)*(foam*(.75+.7*fine_)+ck*.16*exp(-t/60.)+sw*.55*exp(-t/45.)); }
  c+=vec3(.034,.043,.048)*clamp(surf,0.,1.)*smoothstep(.28,.58,lace+.12)*(1.-.8*uLit)*exp(-t/2600.);      /* you can always make out the white water along a shore */
  c+=beams(vp,vec3(0,0,1))*.010+lantern(vp,vec3(0,0,1))*vec3(.010,.022,.022)*(1.-F);
  float far=1.-exp(-t/(uVis*11000.)); c=mix(c,skyAt(vec3(vd*.9999,.004)),far*far*.92);
  o=vec4(c,1.);
}`;

/* ---------- lamps as points of light, beams, smoke ---------- */
const GLOW_VS = COMMON + `
in vec2 k; in vec4 a, b; out vec2 q; out vec4 vc;
void main(){ float z=dot(a.xyz,uF); q=k; vc=b; float n=.22, f=60000.; gl_Position=vec4((vec2(dot(a.xyz,uR),dot(a.xyz,uU))/uTan+k*a.w*2./uRes*z),((f+n)/(f-n)*z-2.*f*n/(f-n))-z*.0006,z); if(z<=0.) gl_Position=vec4(9,9,9,1); }`;
const GLOW_FS = `#version 300 es
precision highp float; in vec2 q; in vec4 vc; out vec4 o;   /* vc.a: how wide the soft part is */
void main(){ float r=length(q); if(r>1.) discard; float e=(1.-r)*(1.-r), core=exp(-r*r*vc.a), sk=e*(exp(-abs(q.x)*120.)*exp(-abs(q.y)*7.)+exp(-abs(q.y)*120.)*exp(-abs(q.x)*7.)); o=vec4(vc.rgb*(core+.0045/(r*r*7.+.02)*e+sk*.035),0.); }`;
const PANE_VS = COMMON + PROJ + `
in vec2 k; in vec4 a; in float b; uniform float uPx, uFlip, uHours; out vec2 q; out vec3 vc;
void main(){ vec3 p=a.xyz-uCam; float d=length(p.xy); p.z=uFlip*(a.z-drop(d))-uCam.z; float z=dot(p,uF); q=k; gl_Position=vec4(9,9,9,1); vc=vec3(0); if(z<=0.||d>uVis*7600.) return; int t=int(b+.5); float bed=(b-float(t))/.8+.5; if(uSunny>.75||bed<.985&&uHours>21.+4.2*bed) return;
  vec3 c=t==3?vec3(.55,.70,1.):t==4?vec3(1.,.14,.06):t==5?vec3(1.,.66,.16):t==6?vec3(.12,1.,.36):t==7?vec3(.26,.48,1.):vec3(1.,.56,.21);
  float f=1.-d/(uVis*7600.), tw=t>3?.75+.25*sin(uTime*1.3+a.x*3.):1.; float s=uPx*(2.6+7.*a.w*140./(d+70.)); vc=(1.-.9*uDay)*c*a.w*tw*f*(uFlip<0.?3.4:1.)*(1.15*min(1.,420./(d+120.))+.15)*mix(t>3?.8:.16,1.,smoothstep(120.,900.,d)); gl_Position=proj(p*.9995); gl_Position.xy+=k*s*2./uRes*gl_Position.w; }`;
const PANE_FS = `#version 300 es
precision highp float; in vec2 q; in vec3 vc; out vec4 o; void main(){ float r=dot(q,q); if(r>1.) discard; o=vec4(vc*(exp(-r*7.)+.05*(1.-r)),0.); }`;
const BEAM_VS = COMMON + PROJ + `
in vec2 k; uniform vec3 uA, uB; uniform float uLen; out float al, si, ph, vs_;
void main(){ float s=k.x*k.x*uLen; vec3 p=uA+uB*s, side=normalize(cross(uB,p)); float w=1.1+s*.0185; p+=side*k.y*w; al=k.x*k.x; si=k.y; vs_=s; ph=dot(uB,-normalize(uA)); gl_Position=proj(p); }`;
const BEAM_FS = COMMON + `
in float al, si, ph, vs_; uniform vec3 uC; out vec4 o;
void main(){ float e=exp(-si*si*4.)*(1.-si*si), mote=.72+.56*vn(vec2(vs_*.035-uTime*.5,si*2.+uTime*.12)); o=vec4(uC*smoothstep(0.,22.,vs_)*e*mote*(exp(-al*6.)*.92+.08)*pow(max(1.-al,0.),1.5)*(.26+.74*pow(max(.5+.5*ph,0.),4.)),0.); }`;
const SMOKE_VS = COMMON + PROJ + `
in vec2 k; in vec4 a; in float b; out vec2 q; out float al; out vec3 vp;
void main(){ float g=fract(uTime*.045+a.w+b*.2), s=.45+g*4.2; vec3 p=a.xyz+vec3(.68,.72,0.)*(g*g*13.+g*4.)+vec3(sin(uTime*.4+a.w*40.+g*6.)*g*.8,0.,g*7.-g*g*2.4)-uCam; vp=p; q=k; al=(1.-g)*smoothstep(0.,.08,g)*smoothstep(1500.,700.,length(p)); p+=(uR*k.x+uU*k.y)*s; gl_Position=proj(p); }`;
const SMOKE_FS = COMMON + LIGHT + `
in vec2 q; in float al; in vec3 vp; out vec4 o; void main(){ float r=length(q); float n=fb3(q*1.6+vp.xy*.2+uTime*.15), a=al*.17*smoothstep(1.,.1,r+(n-.5)*.9); o=vec4((uLit*uKC*vec3(.40,.43,.47)*.42+ambient(vec3(0,0,1))+village(vp,vec3(0,0,1))*.25)*a,a); }`;

/* ---------- contact shadows: how boxed-in each spot close to you is, worked out from the depths in the picture ---------- */
const DEEP = `
uniform highp sampler2D uZ; uniform vec2 uTan; float deep(vec2 u){ float d=textureLod(uZ,u,0.).r*2.-1.; const float n=.22, f=60000.; return 2.*f*n/(f-n)/max((f+n)/(f-n)-d,1e-7); }`;
const AO_FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o;` + DEEP + ` uniform vec2 uPxl; uniform vec4 uUp;   /* which way is up, and how high the eye is over the water */
vec3 spot(vec2 u){ float z=deep(u); return vec3((u*2.-1.)*uTan,1.)*z; }
void main(){ vec2 u=(floor((v*.5+.5)/uPxl+.25)+.5)*uPxl; vec3 p=spot(u); if(p.z>75.){ o=vec4(1.); return; }
  vec3 a=spot(u+vec2(uPxl.x,0.))-p, b=p-spot(u-vec2(uPxl.x,0.)), c=spot(u+vec2(0.,uPxl.y))-p, d=p-spot(u-vec2(0.,uPxl.y)), n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d)); if(dot(n,p)>0.) n=-n;
  float swell=smoothstep(.82,.93,dot(n,uUp.xyz))*smoothstep(1.1,.7,dot(p,uUp.xyz)+uUp.w); if(swell>.99){ o=vec4(1.); return; }   /* open water isn't boxed in by its own waves */
  float turn=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*6.2831853, R=mix(.10,.42,smoothstep(.8,5.,p.z))+.55*smoothstep(5.,40.,p.z), s=0.; vec2 k=R/p.z/uTan*.5; k=min(k,vec2(.16));
  for(int i=0;i<20;i++){ float r=(float(i)+.5)/20., t=turn+float(i)*2.39996*1.7; r*=.35+.65*r; vec3 q=spot(u+vec2(cos(t),sin(t))*r*k)-p; float l=dot(q,q); s+=max(dot(q,n)-.006*p.z*.35-.0015,0.)/(l+.0006)*smoothstep(R*R*2.2,0.,l)*R; }
  float near=0.; if(p.z<16.){ float r1=.085; vec2 k1=min(r1/p.z/uTan*.5,vec2(.1)); for(int i=0;i<12;i++){ float r=(float(i)+.7)/12., t=turn+float(i)*2.39996*1.3+1.; vec3 q=spot(u+vec2(cos(t),sin(t))*r*k1)-p; float l=dot(q,q); near+=max(dot(q,n)-.002*p.z-.0008,0.)/(l+.00015)*smoothstep(r1*r1*2.6,0.,l)*r1; } near*=smoothstep(16.,9.,p.z); }   /* and close in: the dark line under a boot */
  o=vec4(clamp(1.-s/20.*2.3,0.,1.)*clamp(1.-near/12.*2.2,.12,1.)); o=mix(o,vec4(1.),swell); }`;
const AOBLUR_FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uAO; uniform vec2 uPxl;` + DEEP + `
void main(){ vec2 u=v*.5+.5; float z=deep(u), s=0., w=0.; if(z>75.){ o=vec4(1.); return; } for(int y=-2;y<2;y++) for(int x=-2;x<2;x++){ vec2 q=u+(vec2(x,y)+.5)*uPxl; float k=exp(-abs(deep(q)-z)/(.012*z+.004))+1e-4; s+=textureLod(uAO,q,0.).r*k; w+=k; } o=vec4(mix(s/w,1.,smoothstep(45.,75.,z))); }`;

/* ---------- glare and tone ---------- */
const DOWN_FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uT; uniform vec2 uPxl; uniform float uFirst;
void main(){ vec2 u=v*.5+.5; vec3 a=textureLod(uT,u,0.).rgb*4., b=vec3(0); for(int i=0;i<4;i++){ vec2 s=vec2(i%2==0?-1.:1.,i<2?-1.:1.); b+=textureLod(uT,u+s*uPxl,0.).rgb; } a+=b; for(int i=0;i<4;i++){ vec2 s=vec2(i<2?float(i)*2.-1.:0.,i<2?0.:float(i-2)*2.-1.); a+=textureLod(uT,u+s*uPxl*2.,0.).rgb*2.; } a/=16.; if(!(a.r+a.g+a.b<1e5)) a=vec3(0); if(uFirst>.5){ float m=max(a.r,max(a.g,a.b)); a*=smoothstep(.02,.45,m)*min(1.,24./max(m,1e-3)); } o=vec4(a,1.); }`;
const UP_FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uT; uniform vec2 uPxl; uniform float uK;
void main(){ vec2 u=v*.5+.5; vec3 c=vec3(0); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ float w=(x==0?2.:1.)*(y==0?2.:1.)/16.; c+=textureLod(uT,u+vec2(x,y)*uPxl,0.).rgb*w; } o=vec4(c*uK,1.); }`;
const POST_FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uT, uB, uAO; uniform float uExp, uTime, uGlass, uShut, uHaze; uniform vec2 uRes;
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec2 u=v*.5+.5; vec3 c=textureLod(uT,u,0.).rgb; if(!(c.r+c.g+c.b<1e5)) c=vec3(0); if(uShut>.5) c*=mix(textureLod(uAO,u,0.).r,1.,smoothstep(.25,1.1,max(c.r,max(c.g,c.b)))); vec3 b=textureLod(uB,u,0.).rgb; c+=b*uHaze;
  c*=(.35+.65*uExp)*2.25; float l=dot(c,vec3(.25,.6,.15)); c=mix(vec3(l)*vec3(.80,.97,1.22),c,smoothstep(.0,.09,l)*.55+.45);      /* eyes lose colour in the dark */
  { float m=max(c.r,max(c.g,c.b)); c=mix(1.-exp(-c),c*(1.-exp(-m))/max(m,1e-4),.72); } c=pow(c,vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.46); l=dot(c,vec3(.3,.59,.11)); c=max(mix(vec3(l),c,1.14),0.);
  vec2 q=v; c*=1.-.17*dot(q*q,q*q)*(1.-uGlass); c+=(h21(gl_FragCoord.xy+fract(uTime)*61.)-.5)*(.010+.012*(1.-l)); o=vec4(c,1.); }`;

/* ================= renderer ================= */
function create(canvas, sky, water) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
  if (!gl || !water || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const prog = (v, f, name) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); p[t] = o; } gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); return { p, name, v: p[gl.VERTEX_SHADER], f: p[gl.FRAGMENT_SHADER] }; };
  const P = { sky: [FULL_VS, SKY_FS], star: [STAR_VS, STAR_FS], land: [LAND_VS, LAND_FS], tuft: [TUFT_VS, TUFT_FS], grain: [FULL_VS, GRAIN_FS], solid: [SOLID_VS, SOLID_FS], depth: [DEPTH_VS, DEPTH_FS], folk: [COMMON + PROJ + window.Folk.VS, window.Folk.fragment(SOLID_FS)], folkD: [window.Folk.DEPTH, DEPTH_FS], lid: [LID_VS, DEPTH_FS], sea: [WATER_VS, WATER_FS], glow: [GLOW_VS, GLOW_FS], pane: [PANE_VS, PANE_FS], beam: [BEAM_VS, BEAM_FS], smoke: [SMOKE_VS, SMOKE_FS], down: [FULL_VS, DOWN_FS], up: [FULL_VS, UP_FS], post: [FULL_VS, POST_FS], ao: [FULL_VS, AO_FS], aoblur: [FULL_VS, AOBLUR_FS], fall: [COMMON + PROJ + AIR.FALL_VS, COMMON + KEEP + AIR.FALL_FS], spray: [COMMON + PROJ + AIR.SPRAY_VS, COMMON + KEEP + AIR.SPRAY_FS], puff: [window.Vault.VS, window.Vault.PUFF_FS], cloud: [window.Vault.VS, window.Vault.CLOUD_FS], glass: [COMMON + PROJ + AIR.GLASS_VS, COMMON + KEEP + 'uniform sampler2D uEnv; vec3 SKY(vec3 r){ return textureLod(uEnv,r.xy/(1.+r.z)*.5+.5,1.).rgb; }' + AIR.GLASS_FS] };
  for (const k in P) P[k] = prog(P[k][0], P[k][1], k);
  for (const k in P) { const q = P[k]; if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw new Error(k + ': ' + (gl.getShaderInfoLog(q.v) || '') + (gl.getShaderInfoLog(q.f) || '') + gl.getProgramInfoLog(q.p)); q.u = {}; const n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(q.p, i); q.u[a.name.replace('[0]', '')] = [gl.getUniformLocation(q.p, a.name), a.type]; } }

  /* ---------- buffers ---------- */
  const vao = (pr, parts, index) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); const bufs = parts.map(([data, layout, usage]) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW); const st = layout.reduce((a, l) => a + l[1], 0) * 4; let o = 0; for (const [n, s, div] of layout) { const loc = n ? gl.getAttribLocation(pr.p, n) : -1; if (loc >= 0) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, s, gl.FLOAT, false, st, o); if (div) gl.vertexAttribDivisor(loc, div); } o += s * 4; } return b; }); if (index) { const i = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); } gl.bindVertexArray(null); return { v, b: bufs }; };
  const QUAD = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), SOLID = [['p', 3], ['n', 3], ['c', 3], ['t', 3]], PN = [['p', 3], ['n', 3]];
  const vFull = vao(P.sky, [[new Float32Array([-1, -1, 3, -1, -1, 3]), [['p', 2]]]]);
  /* the hills as drawn: crags and gullies added to the smooth ground, but none where there are houses, a lighthouse or a close-up plot */
  const calm = [...PLACES.map(p => [p.on[0] + 0.17 * Math.sin(p.az * D2R), p.on[1] + 0.17 * Math.cos(p.az * D2R), p.id === 'enough' ? 0.33 : 0.2]), ...LIGHTS.filter(L => !L.buoy).map(L => [L.cx, L.cy, 0.14]), ...window.Models.LONE.map(([x, y]) => [x, y, 0.03])];
  const crags = E.slice(); for (let j = 1; j < NY - 1; j++) for (let i = 1; i < NX - 1; i++) { const k = j * NX + i; if (E[k] < 5) continue; const x = i * STEP, y = j * STEP; let keep = 1; for (const [a, b, r] of calm) keep = Math.min(keep, Math.max(0, Math.min(1, (Math.max(Math.abs(x - a), Math.abs(y - b)) - r - 0.03) / 0.08))); if (!keep) continue; const steep = Math.min(1, Math.hypot(E[k + 1] - E[k - 1], E[k + NX] - E[k - NX]) / 30), hi = Math.min(1, (E[k] - 5) / 40), r = 1 - Math.abs(fbm(x * 6.5, y * 6.5, 4, 171)) * 2.6; crags[k] += keep * hi * ((r - 0.45) * (7 + 20 * steep) + fbm(x * 17, y * 17, 2, 181) * (4 + 10 * steep)); }
  /* sorts triangles into squares of the chart 900 m across, so that whole squares behind you needn't be drawn. `at` gives a corner of a triangle, `size` is how many numbers each one takes and `over` how far one can stick out */
  function bySquare(count, at, from, size, over) {
    const S = 900, squares = new Map(); for (let t = 0; t < count; t++) { const [x, y] = at(t), i = Math.floor(x / S), j = Math.floor(y / S), id = i * 1000 + j; if (!squares.has(id)) squares.set(id, { x: (i + 0.5) * S, y: (j + 0.5) * S, r: S * 0.708 + over, list: [] }); squares.get(id).list.push(t); }
    const out = new from.constructor(count * size), parts = []; let n = 0; for (const q of squares.values()) { parts.push({ x: q.x, y: q.y, r: q.r, from: n, n: q.list.length }); for (const t of q.list) out.set(from.subarray(t * size, (t + 1) * size), n++ * size); }
    return [out, parts];
  }
  const land = (() => { const E = crags, idx = new Int32Array(NX * NY).fill(-1), pos = [], tri = [], g = (a, b) => E[Math.min(NY - 1, Math.max(0, b)) * NX + Math.min(NX - 1, Math.max(0, a))] * TALL, s = 2 * STEP * M;
    const vert = (i, j) => { const k = j * NX + i; if (idx[k] >= 0) return idx[k]; const nx = (g(i - 1, j) - g(i + 1, j)) / s, ny = (g(i, j - 1) - g(i, j + 1)) / s, l = Math.hypot(nx, ny, 1); pos.push(i * STEP * M, j * STEP * M, E[k] * TALL, nx / l, ny / l, 1 / l); return (idx[k] = pos.length / 6 - 1); };
    for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) { const k = j * NX + i; if (Math.max(E[k], E[k + 1], E[k + NX], E[k + NX + 1]) <= -0.3) continue; const a = vert(i, j), b = vert(i + 1, j), c = vert(i + 1, j + 1), d = vert(i, j + 1); if ((i + j) & 1) tri.push(a, b, c, a, c, d); else tri.push(a, b, d, b, c, d); }
    const [ix, parts] = bySquare(tri.length / 3, t => [pos[tri[t * 3] * 6], pos[tri[t * 3] * 6 + 1]], new Uint32Array(tri), 3, 2 * STEP * M); return { ...vao(P.land, [[new Float32Array(pos), PN]], ix), n: tri.length, parts }; })();
  /* close-up ground around the places you might look at from nearby, made when you first come near */
  const plots = []; for (const p of PLACES) plots.push({ id: p.id, x: p.on[0] + 0.17 * Math.sin(p.az * D2R), y: p.on[1] + 0.17 * Math.cos(p.az * D2R), r: p.id === 'enough' ? 0.33 : 0.2, d: 7 }); for (const L of LIGHTS) if (!L.buoy && !/pier/.test(L.id) && !L.lead && !plots.some(p => Math.max(Math.abs(p.x - L.cx), Math.abs(p.y - L.cy)) < p.r - 0.05)) plots.push({ x: L.cx, y: L.cy, r: 0.14, d: 7 });
  /* a rock knocked into shape: a ball cut by a few flat faces */
  function boulder(out, base, tri, x, y, z, r, id) {
    const cuts = [], NA = 8, NR = 5, H = n => hash(id, n, 47); for (let i = 0; i < 9; i++) { const a = H(i) * 6.283, u = i === 0 ? 0.9 : H(i + 20) * 1.7 - 0.6, c = Math.sqrt(Math.max(0, 1 - u * u)); cuts.push([Math.cos(a) * c, Math.sin(a) * c, u, 0.62 + 0.38 * H(i + 40)]); }
    const sx = 0.8 + 0.6 * H(60), sy = 0.8 + 0.5 * H(61), sz = 0.6 + 0.35 * H(62), t = H(63) * 6.283, ct = Math.cos(t), st = Math.sin(t);
    for (let j = 0; j <= NR; j++) for (let i = 0; i < NA; i++) { const e = -0.7 + j / NR * 2.27, a = (i + (j & 1) * 0.5) / NA * 6.283, d = [Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)]; let q = 1.1, N = [0, 0, 0]; for (const c of cuts) { const k = d[0] * c[0] + d[1] * c[1] + d[2] * c[2]; if (k > 0.05) q = Math.min(q, c[3] / k); } for (const c of cuts) { const k = d[0] * c[0] + d[1] * c[1] + d[2] * c[2]; if (k > 0.05) { const w = Math.exp(-(c[3] / k - q) * 16); N = N.map((v, n) => v + c[n] * w); } }
      const X = d[0] * q * sx, Y = d[1] * q * sy, n = [(N[0] + d[0] * 0.25) / sx, (N[1] + d[1] * 0.25) / sy, (N[2] + d[2] * 0.25) / sz], l = Math.hypot(...n) || 1; out.push(x + (X * ct - Y * st) * r, y + (X * st + Y * ct) * r, z + d[2] * q * sz * r, (n[0] * ct - n[1] * st) / l, (n[0] * st + n[1] * ct) / l, n[2] / l); }
    for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = base + j * NA + i, b = base + j * NA + (i + 1) % NA, c = a + NA, d = b + NA; if (j & 1) tri.push(a, b, d, a, d, c); else tri.push(a, b, c, b, d, c); }
  }
  /* one mound: a couple of paces of blades, tallest in the middle. w runs from 0 at the ground to 1 at the tip */
  const BLADES = 68, TUFT = (() => { const o = [], R = (i, k) => hash(i, k, 331); for (let i = 0; i < BLADES; i++) { const a = i * 2.39996, f = 1.25 * Math.sqrt((i + 0.5) / BLADES), dome = 1 - 0.62 * (f / 1.25) ** 2, hi = (0.30 + 0.34 * R(i, 1)) * dome, t = a + (R(i, 2) - 0.5) * 2.2, lean = 0.12 + 0.30 * R(i, 3), wd = 0.05 + 0.055 * R(i, 4), x = Math.cos(a) * f, y = Math.sin(a) * f, s = R(i, 5) * 6.283, X = Math.cos(s) * wd, Y = Math.sin(s) * wd; o.push(x, y, -0.12, 0, -X, -Y, x, y, -0.12, 0, X, Y, x + Math.cos(t) * lean, y + Math.sin(t) * lean, hi, 1, 0, 0); } return new Float32Array(o); })();
  /* one stone: the boulder shape, with no more corners than something this size needs */
  const STONE = (() => { const v = [], t = [], o = []; boulder(v, 0, t, 0, 0, 0, 1, 5); for (const i of t) o.push(v[i * 6], v[i * 6 + 1], v[i * 6 + 2], 0, 0, 0); return new Float32Array(o); })();
  /* stones near enough to look at are real ones, scanned: three shapes, taking turns. LOOK: the average colour of each one's picture, and which picture */
  const LOOK = { shoreA: [.257, .181, .104], shoreB: [.176, .093, .044], shoreC: [.149, .099, .062] };
  function scans(k) {
    if (!k.near) { if (room <= 0 && !allNow) return false; room--; k.near = Object.keys(LOOK).map((name, j, all) => { const g = mats.shapes[name].body, n = Math.floor((k.n + all.length - 1 - j) / all.length), t = new Float32Array(n * 8); for (let i = 0; i < n; i++) t.set(k.list.subarray((i * all.length + j) * 8, (i * all.length + j) * 8 + 8), i * 8); return { n, len: g.ix.length, c: [...LOOK[name], g.vs[11] - 100], v: vao(P.tuft, [[g.vs, [['p', 3], ['nn', 3], ['cc', 3], ['tt', 3]]], [t, [['at', 3, 1], ['up', 3, 1], ['r', 2, 1]]]], g.ix).v }; }); }
    for (const e of k.near) { put(P.tuft.u, { uScan: 1, uScanC: e.c }); gl.bindVertexArray(e.v); gl.drawElementsInstanced(gl.TRIANGLES, e.len, gl.UNSIGNED_INT, 0, e.n); } put(P.tuft.u, { uScan: 0 }); return true;
  }
  const TILE = 9;
  /* done a little at a time, a few thousandths of a second in each frame, long before you're near enough to see it */
  function* sow(q, z, m, pier) {
    const side = q.r * 2 * M, x0 = (q.x - q.r) * M, y0 = (q.y - q.r) * M, homes = window.Models.plans.filter(p => Math.abs(p[0] - q.x * M) < q.r * M + 20 && Math.abs(p[1] - q.y * M) < q.r * M + 20), cell = side / (m - 1), seed = Math.round(q.x * 131 + q.y * 877);
    for (const [kind, gap] of [[0, 1.9], [1, 0.95]]) {
      const tiles = Array.from({ length: TILE * TILE }, () => []), n = Math.floor(side / gap), lo = kind ? -0.7 : 2, hi = kind ? 6 : 1e9;
      for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) {
        { const k = (Math.floor(j * gap / cell) + 1) * (m + 2) + Math.floor(i * gap / cell) + 1, a = z[k], b = z[k + 1], c = z[k + m + 2], d = z[k + m + 3]; if (Math.max(a, b, c, d) < lo - 1 || Math.min(a, b, c, d) > hi + 1) continue; }
        const a = (i + hash(i, j, seed)) * gap, b = (j + hash(j, i, seed + 5)) * gap, u = Math.min(m - 1.001, a / cell), v = Math.min(m - 1.001, b / cell), I = Math.floor(u), J = Math.floor(v), f = u - I, g = v - J, k = (J + 1) * (m + 2) + I + 1, A = z[k], B = z[k + 1], C = z[k + m + 3], D = z[k + m + 2]; if (A < lo || A > hi || Math.min(a, b, side - a, side - b) < 6) continue;
        const h = Math.abs(A - C) < Math.abs(B - D) ? (f > g ? A + (B - A) * f + (C - B) * g : A + (C - D) * f + (D - A) * g) : (f + g < 1 ? A + (B - A) * f + (D - A) * g : C + (D - C) * (1 - f) + (B - C) * (1 - g)), nx = -(B - A + C - D) / 2 / cell, ny = -(D - A + C - B) / 2 / cell, l = Math.hypot(nx, ny, 1); if (1 / l < (kind ? 0.7 : 0.76)) continue;
        if (pier) { const X = x0 + a - pier.E[0], Y = y0 + b - pier.E[1]; if (Math.abs(X * pier.rx + Y * pier.ry) < 5 && X * pier.dx + Y * pier.dy < 40) continue; }
        if (homes.some(([X, Y, c, s, w, l]) => { const e = x0 + a - X, f = y0 + b - Y; return Math.abs(e * c + f * s) < w + 1 && Math.abs(f * c - e * s) < l + 1; })) continue;
        tiles[Math.min(TILE - 1, Math.floor(b / side * TILE)) * TILE + Math.min(TILE - 1, Math.floor(a / side * TILE))].push(x0 + a, y0 + b, h, nx / l, ny / l, 1 / l, hash(i, j, seed + 9), hash(i, j, seed + 13)); } yield; }
      for (let i = 0; i < tiles.length; i++) { const t = new Float32Array(tiles[i]), n = t.length / 8; tiles[i] = null; if (!n) continue;
        /* mixed up, so that a far tile can draw only the first part of its list */
        for (let a = n - 1; a > 0; a--) { const b = Math.floor(hash(a, i, seed + 17) * (a + 1)); for (let e = 0; e < 8; e++) { const v = t[a * 8 + e]; t[a * 8 + e] = t[b * 8 + e]; t[b * 8 + e] = v; } }
        q.tufts.push({ kind, list: kind ? t : null, x: x0 + (i % TILE + 0.5) * side / TILE, y: y0 + (Math.floor(i / TILE) + 0.5) * side / TILE, r: side / TILE * 0.71, n, v: vao(P.tuft, [[kind ? STONE : TUFT, [['p', 3], ['w', 1], ['side', 2]]], [t, [['at', 3, 1], ['up', 3, 1], ['r', 2, 1]]]]).v }); yield; }
    }
  }
  function plough(q) {
    const n = Math.round(q.r * 2 * M / q.d), m = n + 1, pos = new Float32Array(m * m * 6), z = new Float32Array((m + 2) * (m + 2)), at = (i, j) => { const x = q.x - q.r + i / n * q.r * 2, y = q.y - q.r + j / n * q.r * 2, e = Math.min(i, j, n - i, n - j) / 6, c = elevAt(x, y); if (e <= 0) return c; const f = fineAt(x, y); return e >= 1 ? f : c + (f - c) * e; };
    for (let j = -1; j <= m; j++) for (let i = -1; i <= m; i++) z[(j + 1) * (m + 2) + i + 1] = at(i, j) * TALL;
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const k = (j + 1) * (m + 2) + i + 1, o = (j * m + i) * 6, nx = (z[k - 1] - z[k + 1]) / (2 * q.d), ny = (z[k - m - 2] - z[k + m + 2]) / (2 * q.d), l = Math.hypot(nx, ny, 1); pos.set([(q.x - q.r) * M + i * q.r * 2 * M / n, (q.y - q.r) * M + j * q.r * 2 * M / n, z[k], nx / l, ny / l, 1 / l], o); }
    const tri = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * m + i, b = a + 1, c = a + m + 1, d = a + m; if (Math.max(pos[a * 6 + 2], pos[b * 6 + 2], pos[c * 6 + 2], pos[d * 6 + 2]) < -0.8) continue; if (Math.abs(pos[a * 6 + 2] - pos[c * 6 + 2]) < Math.abs(pos[b * 6 + 2] - pos[d * 6 + 2])) tri.push(a, b, c, a, c, d); else tri.push(a, b, d, b, c, d); }
    /* boulders along the tide line and fallen below the steep places, kept clear of the landing */
    const bare = tri.length, more = [], seed = Math.round(q.x * 97 + q.y * 1031), pier = q.id && dock(q.id), R = (a, b) => hash(a, b, seed); let count = 0;
    for (let j = 2; j < m - 2; j++) for (let i = 2; i < m - 2; i++) { const k = (j + 1) * (m + 2) + i + 1, h = z[k], id = j * m + i, slope = Math.hypot(z[k + 1] - z[k - 1], z[k + m + 2] - z[k - m - 2]) / (2 * q.d); if (h < -0.9 || h > 26) continue; const clump = fbm(i * 0.11, j * 0.11, 2, seed & 255) + 0.5, odds = h < 2.6 ? clump * 0.62 : slope > 0.22 ? clump * 0.07 : 0; if (count >= 380 || R(id, 1) > odds) continue;
      for (let c = 0; c < (h < 2.6 ? 1 + 2 * R(id, 9) : 1); c++) { const x = pos[id * 6] + (R(id, 2 + c * 20) - 0.5) * q.d, y = pos[id * 6 + 1] + (R(id, 3 + c * 20) - 0.5) * q.d; if (pier) { const a = (x - pier.E[0]) * pier.dx + (y - pier.E[1]) * pier.dy, b = (x - pier.E[0]) * pier.rx + (y - pier.E[1]) * pier.ry; if (Math.abs(b) < 11 && a > -30 && a < 60) continue; } const big = 0.45 + 2.3 * R(id, 4 + c * 20) ** 3 + (h > 2.6 ? 0.5 : 0), low = (u, v) => { const I = Math.max(0, Math.min(m, Math.floor((u - pos[0]) / q.d + 1))), J = Math.max(0, Math.min(m, Math.floor((v - pos[1]) / q.d + 1))), o = J * (m + 2) + I; return Math.min(z[o], z[o + 1], z[o + m + 2], z[o + m + 3]); };   /* sunk to the lowest ground under it, so that none hangs over a slope */
        boulder(more, (m * m) + more.length / 6, tri, x, y, Math.min(h, low(x, y), low(x - big * .6, y), low(x + big * .6, y), low(x, y - big * .6), low(x, y + big * .6)) + 0.1 * big, big, id * 3 + c); count++; } }
    const all = new Float32Array(pos.length + more.length); all.set(pos); all.set(more, pos.length); q.mesh = { ...vao(P.land, [[all, PN]], new Uint32Array(tri)), n: tri.length, bare }; q.tufts = []; q.sow = sow(q, z, m, pier);
  }
  const lampZ = L => L.buoy ? 4 : /pier/.test(L.id) ? 7.2 : L.ground * TALL + L.tower * 1.25, [built, builtParts] = (() => { const d = window.Models.world(lampZ); return bySquare(d.length / 36, t => [d[t * 36], d[t * 36 + 1]], d, 36, 60); })(); LIGHTS.forEach(L => { L.lampZ = lampZ(L); });
  const things = { ...vao(P.solid, [[built, SOLID]]), n: built.length / 12, parts: builtParts }, hull = window.Models.boat(), boat = { ...vao(P.solid, [[hull.data, SOLID]]), n: hull.data.length / 12 }, boatD = vao(P.depth, [[hull.data, [['p', 3], ['', 9]]]]), lid = { ...vao(P.lid, [[hull.lid, [['p', 3]]]]), n: hull.lid.length / 3 };
  const floats = {}; for (const L of LIGHTS) if (L.buoy) { const k = new window.Models.Kit(); window.Models.buoy(k, L); const d = k.data; const g = new window.Models.Kit(); g.turn(0, 0, [[0.02, 3.98], [0.17, 4.0], [0.2, 4.08], [0.2, 4.26], [0.17, 4.33], [0.02, 4.35]], 20, [L.i, 0, 0], 9); floats[L.id] = { ...vao(P.solid, [[d, SOLID]]), n: d.length / 12, lens: { ...vao(P.solid, [[g.data, SOLID]]), n: g.data.length / 12 } }; }
  const pd = new Float32Array(window.Models.windows.flatMap(w => w)), panes = { ...vao(P.pane, [[QUAD, [['k', 2]]], [pd, [['a', 4, 1], ['b', 1, 1]]]]), n: pd.length / 5 };
  const sd0 = []; for (const s of window.Models.smokes) for (let i = 0; i < 5; i++) sd0.push(...s, i); const smoke = { ...vao(P.smoke, [[QUAD, [['k', 2]]], [new Float32Array(sd0), [['a', 4, 1], ['b', 1, 1]]]]), n: sd0.length / 5 };
  const nStars = sky.stars.length + 3, star4 = (ra, dec, mag, bv) => [...unit(ra, dec), mag + 3 + 100 * Math.round((bv + 0.5) * 10)], sd = sky.stars.flatMap(s => star4(...s)); sd.push(...new Array(12).fill(0)); const stars = vao(P.star, [[new Float32Array(sd), [['s', 4]]]]); let planetsFor = -1;
  const GMAX = 220, gdata = new Float32Array(GMAX * 8), glows = vao(P.glow, [[QUAD, [['k', 2]]], [gdata, [['a', 4, 1], ['b', 4, 1]], gl.DYNAMIC_DRAW]]);
  const weld = window.Props.weld, cardT = window.Props.cardTexture(gl);
  /* a close-up model goes to the graphics card a part at a time, one a frame, and the simple one stands in until it's all there: sending a whole person at once makes the picture stick */
  const meshes = new Map(), whole = new Set(); let allNow = false, room = 1;
  const upload = (id, w) => { const d = w.data, [vs, ix] = w.weld || weld(d), q = { ...vao(P.solid, [[vs, SOLID]], ix), n: d.length / 12, solid: w.solid || d.length / 12 }; meshes.set(id, q); return q; };
  let NONE = null; const mesh = (k, i) => {
    const real = mats.shapes && mats.shapes[k]; if (real) { const r = real[window.Props.parts(k)[i].name]; if (!r) return NONE; if (!r.q) { r.q = { ...vao(P.solid, [[r.vs, SOLID]], r.ix), n: r.ix.length }; r.vs = r.ix = null; } return r.q; }
    const id = k + ':' + i; if (folk.has(k)) return meshes.get('~' + id) || upload('~' + id, window.Props.parts(k)[i]); if (whole.has(k)) return meshes.get(id); const c = window.Props.closeUp(k, allNow);
    if (c) { const free = allNow || !window.Props.hasClose(k); let left = 0; c.forEach((w, j) => { if (meshes.has(k + ':' + j)) return; if (free || room-- > 0) upload(k + ':' + j, w); else left++; }); if (!left) { whole.add(k); return meshes.get(id); } }
    return meshes.get('~' + id) || upload('~' + id, window.Props.parts(k)[i]);
  };
  for (const k of ['shipcat']) window.Props.closeUp(k);
  const fall = vao(P.fall, [[QUAD, [['k', 2]]], [window.Air.seeds, [['a', 4, 1]]]]), sprayV = vao(P.spray, [[QUAD, [['k', 2]]], [window.Air.drops, [['a', 4, 1], ['b', 4, 1]], gl.DYNAMIC_DRAW]]), paneD = window.Air.glass(), glassV = { ...vao(P.glass, [[paneD, [['p', 3], ['u', 3]]]]), n: paneD.length / 6 };
  /* the lamps that light up what's round them: how bright, what colour, and how far from the flame their shadows start */
  const BULBS = { quaylamp: { c: [1, .62, .27], k: 3.4, near: .075 }, streetlamp: { c: [1, .68, .34], k: 5.2, near: .17 } };
  /* what's built close to a lamp, by itself, so that the whole village needn't be drawn six times for each one */
  const nearby = new Map(), lit3 = (x, y) => { const id = Math.round(x / 2) + ' ' + Math.round(y / 2); if (nearby.has(id)) return nearby.get(id); if (nearby.size > 60) { for (const q of nearby.values()) if (q.n) { gl.deleteVertexArray(q.v); gl.deleteBuffer(q.b[0]); } nearby.clear(); }
    const out = []; for (const p of things.parts) if (Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) < 470) for (let t = p.from; t < p.from + p.n; t++) { const o = t * 36; let hit = false; const ax = Math.min(built[o], built[o + 12], built[o + 24]), bx = Math.max(built[o], built[o + 12], built[o + 24]), ay = Math.min(built[o + 1], built[o + 13], built[o + 25]), by = Math.max(built[o + 1], built[o + 13], built[o + 25]); hit = ax < x + 15 && bx > x - 15 && ay < y + 15 && by > y - 15; if (hit) for (let c = 0; c < 3; c++) out.push(built[o + c * 12], built[o + c * 12 + 1], built[o + c * 12 + 2]); }
    const q = out.length ? { ...vao(P.depth, [[new Float32Array(out), [['p', 3]]]]), n: out.length / 3 } : { n: 0 }; nearby.set(id, q); return q; };
  /* what stands on the landings and lies at the moorings: Models.stand says where */
  const moor = (list, cam, t, afloat, calm) => { for (const q of window.Models.stand) {
    const d = Math.hypot(q.x - cam[0], q.y - cam[1]); if (d > (q.swim ? 1800 : q.k === 'gorse' || q.k === 'hedge' ? 700 : q.dry ? 1500 : 900)) continue; let m;
    if (q.swim) { const a = q.x % 7, b = calm ? 0 : 1; m = window.Life.sit(afloat, q.x, q.y, q.a, 1.2, Math.sin(t * 0.9 + a) * 0.05 * b, Math.sin(t * 0.8 + a * 2) * 0.03 * b, Math.sin(t * 1.1 + a) * 0.05 * b); }
    else { const c = Math.cos(q.a), s = Math.sin(q.a), w = q.w || 1; m = [c * w, s * w, 0, 0, -s * w, c * w, 0, 0, 0, 0, q.h || 1, 0, q.x, q.y, q.z, 1]; }
    list.push({ k: q.k, i: 0, m, wet: q.dry ? 0 : 1 }); } };
  let hullPaint = '|'; const bare = boat.n, repaint = (c, name = '') => { const key = (c ? c.join() : '') + '|' + name; if (key === hullPaint) return; hullPaint = key; const d = window.Models.boat(c || undefined, name).data; boat.n = d.length / 12; gl.bindBuffer(gl.ARRAY_BUFFER, boat.b[0]); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); };
  const bd = []; for (let i = 0; i <= 28; i++) bd.push(i / 28, -1, i / 28, 1); const beamV = vao(P.beam, [[new Float32Array(bd), [['k', 2]]]]);
  /* the sea is a disc of rings about you, finest close in */
  const NA = 420, NR = 196, R0 = 0.7, FAR = Math.log(52000 / R0), sea = (() => { const p = new Float32Array(NA * NR * 3), ix = new Uint32Array(NA * (NR - 1) * 6); for (let a = 0; a < NA; a++) for (let r = 0; r < NR; r++) p.set([Math.sin(a / NA * 6.2831853), Math.cos(a / NA * 6.2831853), R0 * Math.exp(r / (NR - 1) * FAR)], (a * NR + r) * 3); let k = 0; for (let a = 0; a < NA; a++) for (let r = 0; r < NR - 1; r++) { const i = a * NR + r, j = (a + 1) % NA * NR + r; ix[k++] = i; ix[k++] = i + 1; ix[k++] = j; ix[k++] = j; ix[k++] = i + 1; ix[k++] = j + 1; } return vao(P.sea, [[p, [['g', 3]]]], ix); })();

  /* ---------- textures and targets ---------- */
  const tex = (target, set) => { const t = gl.createTexture(); gl.bindTexture(target, t); const q = (k, v) => gl.texParameteri(target, k, v); q(gl.TEXTURE_MIN_FILTER, gl.LINEAR); q(gl.TEXTURE_MAG_FILTER, gl.LINEAR); q(gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); q(gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); set(t, q); return t; };
  const tile = data => tex(gl.TEXTURE_2D_ARRAY, (t, q) => { q(gl.TEXTURE_WRAP_S, gl.REPEAT); q(gl.TEXTURE_WRAP_T, gl.REPEAT); q(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA16F, water.N, water.N, water.F, 0, gl.RGBA, gl.HALF_FLOAT, data); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); });
  const D0 = tile(water.tiles[0].disp), D1 = tile(water.tiles[1].disp), S0 = tile(water.tiles[0].slope), S1 = tile(water.tiles[1].slope), S2 = tile(water.tiles[2].slope);
  const ground = tex(gl.TEXTURE_2D, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, NX, NY, 0, gl.RED, gl.FLOAT, E));
  const shadeA = new Uint8Array(NX * NY).fill(255); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); const shade = tex(gl.TEXTURE_2D, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, NX, NY, 0, gl.RED, gl.UNSIGNED_BYTE, shadeA));
  const shadow = window.Shade.create(gl);
  const paper = (w, h, mip) => { const t = tex(gl.TEXTURE_2D, (t, q) => { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); if (mip) q(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
  const grain = (stage, sharp) => { const f = gl.createFramebuffer(), t = tex(gl.TEXTURE_2D, (t, q) => { q(gl.TEXTURE_WRAP_S, gl.REPEAT); q(gl.TEXTURE_WRAP_T, gl.REPEAT); q(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (aniso && sharp) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(sharp, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, GRAIN, GRAIN, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); }); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.viewport(0, 0, GRAIN, GRAIN); gl.useProgram(P.grain.p); gl.uniform1f(P.grain.u.uStage[0], stage); gl.bindVertexArray(vFull.v); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); gl.deleteFramebuffer(f); return t; };
  const grainT = grain(0, 3), rockT = grain(1);
  const dome = paper(256, 256, true); let T = null;
  const kill = t => { if (!t) return; gl.deleteTexture(t.t); gl.deleteFramebuffer(t.f); };
  function targets(w, h, ms) {
    if (T && T.w === w && T.h === h && T.ms === ms) return; if (T) { for (const t of [T.scene, T.refl, T.ao, T.aoFull, ...T.mips]) kill(t); gl.deleteTexture(T.deep); gl.deleteFramebuffer(T.deepF); for (const r of T.rb) gl.deleteRenderbuffer(r); gl.deleteFramebuffer(T.main); }
    const rb = (f, w, h, n) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); if (n > 1) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, f, w, h); return r; };
    const max = Math.max(1, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) || [1])), n = Math.min(ms, max), scene = paper(w, h), rw = Math.max(2, w >> 1), rh = Math.max(2, h >> 1), refl = paper(rw, rh, true), c = rb(gl.RGBA16F, w, h, n), z = rb(gl.DEPTH24_STENCIL8, w, h, n), zr = rb(gl.DEPTH_COMPONENT24, rw, rh, 1), main = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, main); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, z); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, refl.f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, zr); const mips = []; for (let i = 1, a = w >> 1, b = h >> 1; i < 8 && a > 3 && b > 3; i++, a >>= 1, b >>= 1) mips.push(paper(a, b)); const one = (w, h) => { const t = tex(gl.TEXTURE_2D, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, null)), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
    const deep = tex(gl.TEXTURE_2D, (t, q) => { gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH24_STENCIL8, w, h, 0, gl.DEPTH_STENCIL, gl.UNSIGNED_INT_24_8, null); q(gl.TEXTURE_MIN_FILTER, gl.NEAREST); q(gl.TEXTURE_MAG_FILTER, gl.NEAREST); }), deepF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, deepF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.TEXTURE_2D, deep, 0);
    T = { w, h, ms, scene, refl, mips, main, deep, deepF, ao: one(rw, rh), aoFull: one(w, h), rb: [c, z, zr] }; if (!ok && ms > 1) { targets(w, h, 1); T.ms = ms; }
  }

  /* ---------- hills in the way of the moon: worked out a strip at a time ---------- */
  let shadeFor = null, shadeRow = NY, shadeDir = null;
  function shadeStep(moon, rows) {
    if (shadeRow >= NY && (!shadeFor || moon[0] * shadeFor[0] + moon[1] * shadeFor[1] + moon[2] * shadeFor[2] < 0.9986)) { if (moon[2] < 0.01) { if (shadeFor && shadeFor.down) return; shadeFor = [0, 0, -1]; shadeFor.down = 1; return; } shadeDir = shadeFor = moon.slice(); shadeRow = 0; }
    if (shadeRow >= NY) return; const [mx, my, mz] = shadeDir, hz = Math.hypot(mx, my) || 1e-6, sx = mx / hz, sy = my / hz, tan = mz / hz / TALL * (STEP * M), from = shadeRow; shadeRow = Math.min(NY, shadeRow + rows);
    for (let j = from; j < shadeRow; j++) for (let i = 0; i < NX; i++) { const h0 = Math.max(0, E[j * NX + i]); let s = 1; for (let d = 1.5, n = 0; n < 30; n++, d *= 1.17) { const a = Math.round(i + sx * d), b = Math.round(j + sy * d); if (a < 0 || b < 0 || a >= NX || b >= NY) break; const line = h0 + tan * d, o = E[b * NX + a] - line; if (o > -tan * 0.6) { s = Math.min(s, Math.max(0, -o / (tan * 0.6 + 1e-3))); if (s <= 0) break; } if (line > 230) break; } shadeA[j * NX + i] = s * 255; }
    gl.bindTexture(gl.TEXTURE_2D, shade); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, from, NX, shadeRow - from, gl.RED, gl.UNSIGNED_BYTE, shadeA.subarray(from * NX, shadeRow * NX));
  }

  /* ---------- uniforms by name ---------- */
  const unitOf = {}; let units = 0; const slot = () => units === 15 ? (units = 17, 16) : units++;   // number 15 is kept free for odd jobs
  const bind = (name, target, t) => { if (!(name in unitOf)) unitOf[name] = slot(); gl.activeTexture(gl.TEXTURE0 + unitOf[name]); gl.bindTexture(target, t); };
  function put(u, o) { for (const k in o) { const q = u[k]; if (!q) continue; const [l, t] = q, v = o[k]; switch (t) { case gl.FLOAT: v.length === undefined ? gl.uniform1f(l, v) : gl.uniform1fv(l, v); break; case gl.INT: v.length === undefined ? gl.uniform1i(l, v) : gl.uniform1iv(l, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(l, v); break; case gl.FLOAT_MAT3: gl.uniformMatrix3fv(l, false, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(l, false, v); break; } } }
  const SAMPLERS = new Set([gl.SAMPLER_2D, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_2D_SHADOW, gl.SAMPLER_2D_ARRAY_SHADOW, gl.SAMPLER_3D]); for (const k in P) { gl.useProgram(P[k].p); for (const n in P[k].u) if (SAMPLERS.has(P[k].u[n][1])) { if (!(n in unitOf)) unitOf[n] = slot(); gl.uniform1i(P[k].u[n][0], unitOf[n]); } }
  const folk = window.Folk.create(gl, { prog: P.folk, depth: P.folkD, bind, aniso, scratch: (target, t) => { gl.activeTexture(gl.TEXTURE15); gl.bindTexture(target, t); }, half: matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 900 });
  const vault = window.Vault.create(gl, { puffP: P.puff, cloudP: P.cloud, put, bind, paper });
  const mats = MAT.load(gl, aniso); NONE = { ...vao(P.solid, [[new Float32Array(36), SOLID]], new Uint32Array(3)), n: 3 };
  const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1], I4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nz = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  let shot = null, frame = 0, cast = null, dimmed = null;
  /* where the drawn sea is at a spot, a and b metres east and north of you: the same sums as WATER_VS, between the same corners. (The waves are drawn more coarsely further off, so working from the real ones would leave things above or below the water you see.)
     Gives the height over a circle r metres across the middle, and how it slopes east and north. Anything that floats should use this */
  function floating(s, t, seaK) {
    const step = (lo, hi, v) => { const k = Math.min(1, Math.max(0, (v - lo) / (hi - lo))); return k * k * (3 - 2 * k); }, Q = water.tiles, fr = Q.map(q => (t / q.T % 1) * water.F), seen = new Map();
    const corner = (i, j) => {
      const id = i * NA + j; let D = seen.get(id); if (D) return D; const r = R0 * Math.exp(i / (NR - 1) * FAR), x = Math.sin(j / NA * 2 * Math.PI) * r, y = Math.cos(j / NA * 2 * Math.PI) * r, sp = r * 0.055, k = (0.18 + 0.82 * step(0, 7, -elevAt(s.x + x / M, s.y + y / M))) * seaK; D = [0, 0, 0];
      [[0.76, 1700, 2600], [0.18, 200, 340]].forEach(([texel, near, far], n) => { if (r >= far) return; const m = window.Water.moved(water, n, (x + s.offX) / Q[n].L, (y + s.offY) / Q[n].L, fr[n], Math.log2(sp / texel)), w = k * (1 - step(near, far, r)); for (let c = 0; c < 3; c++) D[c] += m[c] * w; }); seen.set(id, D); return D;
    };
    const sheet = (x, y) => { const p = Math.min(NR - 1.001, Math.max(0, Math.log(Math.max(R0, Math.hypot(x, y)) / R0) / FAR * (NR - 1))), q = ((Math.atan2(x, y) / 2 / Math.PI * NA) % NA + NA) % NA, i = Math.floor(p), j = Math.floor(q) % NA, u = p - i, v = q - Math.floor(q), j1 = (j + 1) % NA, A = corner(i, j), B = corner(i + 1, j), C = corner(i, j1), E = corner(i + 1, j1); return A.map((a, c) => (a * (1 - u) + B[c] * u) * (1 - v) + (C[c] * (1 - u) + E[c] * u) * v); };
    /* waves lean sideways as well as rising, so look for the bit of sea that has ended up here */
    const height = (a, b) => { let D = sheet(a, b); for (let n = 0; n < 4; n++) D = sheet(a - D[0], b - D[1]); return D[2]; };
    return (a, b, r = 1) => { const e = height(a + r, b), w = height(a - r, b), n = height(a, b + r), o = height(a, b - r); return [(e + w + n + o) / 4, (e - w) / 2 / r, (n - o) / 2 / r]; };
  }

  function render(s) {
    s = { ...s }; if (s.wall) s.dull = s.wall.dull; frame++; allNow = !!s.all; room = 1; const N = sky.nights[s.night], w = canvas.width, h = canvas.height, asp = w / h, tv = Math.tan(s.fov * D2R / 2) / Math.sqrt(asp), th = tv * asp, t = s.t, seaK = SEA * (s.sea || 1), EQ = eqMatrix(s.hours, N), sun = sunDir(s.hours, N), high = Math.asin(sun[2]) / D2R, sunKey = high > -0.6, moon = sunKey ? sun : moonDir(s.hours, N), lit = (sunKey ? sunLight(sun) : moonLight(s.hours, N) * (1 - daylight(sun))) * (1 - (s.dull || 0)), sunny = sunUp(sun), key = sunKey ? sunColour(sun) : [1, 1, 1], dusk = Math.max(0, Math.min(1, (Math.asin(sun[2]) / D2R + 18.5) / 9)), day = daylight(sun), px = Math.pow(h / 460, 0.8);
    targets(w, h, s.ms || 4); if (planetsFor !== s.night) { planetsFor = s.night; gl.bindBuffer(gl.ARRAY_BUFFER, stars.b[0]); gl.bufferSubData(gl.ARRAY_BUFFER, (nStars - 3) * 16, new Float32Array(N.planets.flatMap(([ra, dec, mag], i) => star4(ra, dec, mag, [0.8, 0.6, 1.5][i])))); }
    shadeStep(moon, s.all ? NY : 26);
    /* the boat rides the big waves */
    const hd = s.heading * D2R, sh = Math.sin(hd), ch = Math.cos(hd), { heave, pit, rol } = window.Air.ride; repaint(s.paint, s.named);
    const f0 = [sh, ch, 0], r0 = [ch, -sh, 0], bf = [f0[0] * Math.cos(pit), f0[1] * Math.cos(pit), Math.sin(pit)], u1 = [-f0[0] * Math.sin(pit), -f0[1] * Math.sin(pit), Math.cos(pit)], br = r0.map((v, i) => v * Math.cos(rol) + u1[i] * Math.sin(rol)), bu = u1.map((v, i) => v * Math.cos(rol) - r0[i] * Math.sin(rol)), rot = [...br, ...bf, ...bu], arm = [0, 1, 2].map(i => br[i] * HELM[0] + bf[i] * HELM[1] + bu[i] * HELM[2]), eye = (s.lift || 0) + heave + arm[2], org = [-arm[0], -arm[1], heave - eye];
    /* you hold your head nearly level */
    const az = s.az * D2R, rl = az - hd, give = s.lift ? 0 : s.fov < 30 ? 0.05 : 0.30 + 0.70 * (s.steady || 0), pt = (s.raw === undefined ? s.pitch : s.raw) * D2R + (Math.cos(rl) * pit + Math.sin(rl) * rol) * give, tilt = (Math.cos(rl) * rol - Math.sin(rl) * pit) * give, cz = Math.cos(az), sz = Math.sin(az), cp = Math.cos(pt), sp = Math.sin(pt), Fw = [sz * cp, cz * cp, sp], R0 = [cz, -sz, 0], U0 = [-sz * sp, -cz * sp, cp], Rt = R0.map((v, i) => v * Math.cos(tilt) + U0[i] * Math.sin(tilt)), Up = U0.map((v, i) => v * Math.cos(tilt) - R0[i] * Math.sin(tilt));
    const cam = [s.x * M, s.y * M, eye], rel = (x, y, z) => { const a = x - cam[0], b = y - cam[1], d = Math.max(Math.hypot(a, b) - 6200, 0); return [a, b, z - d * d / 14900000 - eye]; };

    const ride = floating(s, t, seaK), afloat = (x, y, r) => ride(x - cam[0], y - cam[1], r);
    const Z = s.scene ? s.scene({ heave, pit, rol, afloat }) : { aboard: [], ashore: [], lights: [], lantern: null }, near0 = [cam[0], cam[1], cam[2]], toCam = m => { const o = m.slice(); o[12] -= near0[0]; o[13] -= near0[1]; o[14] -= near0[2]; return o; }, aboard = p => [0, 1, 2].map(i => br[i] * p[0] + bf[i] * p[1] + bu[i] * p[2] + org[i]);
    for (const k of Z.soon || []) folk.has(k) ? folk.want(k) : mesh(k, 0); folk.tick(!!s.all); const onDeck = folk.sort(Z.aboard, t), onLand = folk.sort(Z.ashore, t); Z.aboard = onDeck.rest; Z.ashore = onLand.rest; moor(Z.ashore, cam, t, afloat, s.calm);   // models that will be wanted shortly
    s.lamp = (s.lamp || [0, 0, 0]).map(v => v * (1 - 0.86 * sunny) * (1 - 0.35 * day));   // the chart lamp is nothing beside daylight
    const veil = Math.max(0, Math.min(1, ((s.dull || 0) - 0.1) / 0.6)); cast = { Fw, Rt, Up, th, tv, aboard }; const lan = Z.lantern && Z.lantern.d < 70 ? [...rel(...Z.lantern.p), Z.lantern.k * Math.min(1, (70 - Z.lantern.d) / 25) * (1 - 0.9 * sunny)] : [0, 0, 0, 0], spA = s.spot ? s.spot.az * D2R : 0;
    /* what's lit, how brightly, and what it lights up */
    const on = new Float32Array(LIGHTS.length), hue = new Float32Array(LIGHTS.length * 3), wet = [], bp = new Float32Array(8), ba = new Float32Array(10), bc = new Int32Array(2), glow = new Float32Array(12); let n = 0; const zoom = Math.pow(60 / s.fov, 0.5);
    const pale = 1 - 0.45 * day - 0.35 * sunny;   // lamps don't look like much by day
    const lamp = (p, size, c, k, soft) => { if (n < GMAX) gdata.set([...p, size * px, c[0] * k * pale, c[1] * k * pale, c[2] * k * pale, soft], n++ * 8); };
    const near = s.lights.filter(q => q.L.rot && q.d < 1.6 && !q.L.out).sort((a, b) => a.d - b.d).slice(0, 2); near.forEach((q, i) => { const L = q.L, p = rel(L.x * M, L.y * M, L.lampZ); bp.set([...p, 0.55 * (1 - q.d / 1.6) * (1 - 0.9 * sunny)], i * 4); bc[i] = Math.min(5, L.seq.length); L.seq.slice(0, 5).forEach(([a, d], j) => { ba[i * 5 + j] = ((t + L.ph - a - d / 2) / L.T % 1) * 2 * Math.PI; }); });
    const spots = {}; for (const q of s.lights) {
      const L = q.L; hue.set(COLOUR[q.c], L.i * 3); on[L.i] = L.out ? 0 : L.rot ? Math.max(0.10, q.on) : q.on; let z = L.lampZ; if (L.buoy) { const a = (L.x - s.x) * M, b = (L.y - s.y) * M, [y0, sx, sy] = Math.hypot(a, b) < 2500 ? ride(a, b, 1.2) : [0, 0, 0]; spots[L.id] = [a, b, y0 - 0.22, sx, sy]; z = 4 + y0 - 0.22; }
      if (q.on * q.k < 0.004) continue; const p = rel(L.x * M, L.y * M, z), d = Math.hypot(p[0], p[1]) / M, b = Math.min(1.9, Math.pow(L.r * s.vis / Math.max(d, 0.06), 0.55) * 0.34) * q.on * q.k * (0.5 + 0.5 * Math.min(1, s.adapt)), c = COLOUR[q.c];
      lamp(p, (30 + 30 * b) * zoom * (L.lead ? 0.55 : 1), c, (1.8 + Math.min(L.rot ? 1.5 : 1.12, b) ** 2 * 11) * (L.lead ? 0.4 : 1), 420); wet.push([b, p, c]);
    }
    const liv = [], livD = []; for (const q of Z.lights) { if (q.trail) { if (liv.length < 32) { const p = rel(...q.p); liv.push(p[0], p[1], q.trail[2], q.trail[3]); livD.push(q.trail[0], q.trail[1]); } continue; } const p = q.boat ? aboard(q.boat) : rel(...q.p), d = Math.hypot(p[0], p[1]) / M; if (d > q.r * 1.6 * s.vis) continue; const b = Math.min(1.5, Math.pow(q.r * s.vis / Math.max(d, 0.02), 0.55) * 0.34) * q.k * (0.42 + 0.58 * Math.min(1, d / 1.1)) * (1 - Math.max(0, d / (q.r * 1.6 * s.vis) - 0.7) / 0.3), c = q.c; if (b < 0.01) continue; if (q.dry) lamp(p, (5 + 26 * b) * zoom, c, 1.2 * b + 0.25 * q.k, q.soft); else { lamp(p, (12 + 34 * b) * zoom, c, 0.9 + b * b * 5, 260); wet.push([b * 0.72, p, c]); } }
    wet.sort((a, b) => b[0] - a[0]); const nw = Math.min(8, wet.length), lp = new Float32Array(24), lc = new Float32Array(24); for (let i = 0; i < nw; i++) { lp.set(wet[i][1], i * 3); lc.set(wet[i][2].map(v => v * Math.min(1.45, wet[i][0]) ** 2 * 1.25 * (1 - 0.6 * day) * (1 - 0.92 * sunny)), i * 3); }
    PLACES.map(p => ({ p, d: Math.hypot(p.x - s.x, p.y - s.y) })).filter(q => q.d < 1.6).sort((a, b) => a.d - b.d).slice(0, 3).forEach(({ p }, i) => { const big = p.id === 'enough', x = p.on[0] + Math.sin(p.az * D2R) * (big ? 0.16 : 0.1), y = p.on[1] + Math.cos(p.az * D2R) * (big ? 0.16 : 0.1); glow.set([...rel(x * M, y * M, Math.max(4, elevAt(x, y) * TALL) + 9), (big ? 0.30 : 0.13) * (1 - 0.72 * Math.min(1, Math.max(0, (s.hours - 21) / 4.2))) * (1 - sunny)], i * 4); });
    if (!shot && Math.random() < s.dt / 55 && s.vis > 0.7) { shot = { o: unit(217 + (Math.random() - 0.5) * 150, 75 - Math.random() * 60), r: unit(217, 75), t: 0, l: 0.5 + Math.random() * 0.5 }; }
    if (shot) { shot.t += s.dt / shot.l; for (let i = 0; i < 16; i++) { const f = shot.t * 0.32 - i * 0.0085; if (f < 0) break; const d = mul(EQ, shot.o.map((a, j) => a + (a - shot.r[j]) * f)); if (d[2] > 0) lamp(d.map(k => k * 50000), 9 * zoom, [.8, .92, 1], 1.5 * (1 - i / 16) * Math.sin(Math.min(1, shot.t) * Math.PI), 30); } if (shot.t > 1) shot = null; }

    const wd = [0.0026, 0.0028], over = s.over === undefined ? t : s.over, cover = s.cover === undefined ? 0.5 : s.cover, all = { uMats: mats.ready, uSkins: mats.skins, uLit3: mats.lit, uF: Fw, uR: Rt, uU: Up, uTan: [th, tv], uRes: [w, h], uTime: t % 3600, uVis: s.vis, uDusk: dusk, uDay: day, uSunny: sunny, uKC: sunKey ? key.map(v => v + ((key[0] + key[1] + key[2]) / 3 - v) * veil * 0.85) : key, uLit: sunKey ? lit * (1 - 0.72 * veil * veil) : lit, uAur: s.aurora || 0, uFrost: s.frost || 0, uMoon: moon, uSun: sun, uCam: cam, uVeil: veil, uWall: s.wall ? [Math.sin(s.wall.from * D2R), Math.cos(s.wall.from * D2R), s.wall.d, s.wall.deep] : [0, 1, 0, 0], uCloud: [cover, Math.max(0, Math.min(1, (0.80 - cover) / 0.7)), wd[0] * (over % 90000) + 3.1, wd[1] * (over % 90000) + 1.7], uGP: mul(EQ, unit(192.86, 27.13)), uGC: mul(EQ, unit(266.4, -28.94)), uPole: mul(EQ, [0, 0, 1]), uBP: bp, uBA: ba, uBC: bc, uGlow: glow, uOn: on, uHue: hue, uPx: px, uFlip: 1, uDome: 0, uHours: s.hours, uL: I4, uLan: lan, uSpP: s.spot ? [...aboard(s.spot.at), 2.6] : [0, 0, 0, 0], uSpD: [Math.sin(spA) * 0.9997, Math.cos(spA) * 0.9997, -0.022], uIn: s.house ? 1 : 0, uLampP: s.house ? [0, -1.82, 2.74] : [0.05, -1.55, 1.12], uDial: s.dial || [0, 0, 0] };
    const windy = [0.0060 * (over % 90000), 0.0052 * (over % 90000)]; vault.step({ to: moon, full: Math.max(0, Math.min(1, (0.74 - cover) / 0.62)), drift: windy, all: s.all }); Object.assign(all, vault.look(windy));
    /* when a cloud goes in front of the sun or moon, its light on everything below fades, and comes back when the cloud has gone by */
    const bright = all.uLit, hid = vault.hide() * (1 - veil) * Math.min(1, Math.max(0.05, s.vis * 1.35 - 0.3)); dimmed = dimmed === null || s.all ? hid : dimmed + (hid - dimmed) * Math.min(1, s.dt * 0.7); all.uLit = bright * (1 - 0.80 * dimmed) * (sunKey ? Math.min(1, 0.35 + 0.65 * s.vis) : 1 - 0.93 * veil * veil);
    const use = (p, more) => { gl.useProgram(p.p); put(p.u, all); if (more) put(p.u, more); };

    /* the dome of the sky, small, for the water and the brass to reflect */
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.STENCIL_TEST); gl.depthMask(false);
    if (frame % 4 === 1 || s.all) { gl.bindFramebuffer(gl.FRAMEBUFFER, dome.f); gl.viewport(0, 0, 256, 256); use(P.sky, { uDome: 1, uLit: bright }); gl.bindVertexArray(vFull.v); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, dome.t); gl.generateMipmap(gl.TEXTURE_2D); }

    /* shadows: from the sun or moon, from the lamps ashore and from the searchlight. Everything solid casts one, aboard and ashore */
    const BM = [...br, 0, ...bf, 0, ...bu, 0, ...org, 1], mul4 = window.Life.mul4, all4 = [...s.showBoat ? Z.aboard.map(q => ({ q, m: mul4(BM, q.m), r: 1.2 })) : [], ...Z.ashore.map(q => ({ q, m: toCam(q.m), r: q.big ? 34 : 6 }))].filter(e => Math.hypot(e.m[12], e.m[13]) < 700), folks = [...s.showBoat ? onDeck.people.map(e => ({ e, m: mul4(BM, e.M.body) })) : [], ...onLand.people.map(e => ({ e, m: toCam(e.M.body) }))].filter(e => Math.hypot(e.m[12], e.m[13]) < 120), T0 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -cam[0], -cam[1], -cam[2], 1];
    const casts = (SM, c, r, i, face) => { const own = face && face.own, far = (x, y, z, R) => { const a = [x - c[0], y - c[1], z - c[2]], d = Math.hypot(...a); if (face) return d > 13 + R || a[face.ax] * face.s < -R; return Math.hypot(a[0], a[1]) > r + R + (i < 4 ? [12, 25, 50, 90][i] : 0); };
      gl.useProgram(P.depth.p); put(P.depth.u, { uSM: SM, uL: T0 }); gl.bindVertexArray(things.v);
      if (own) ; else if (face) { const q = lit3(c[0] + cam[0], c[1] + cam[1]); if (q.n) { gl.bindVertexArray(q.v); gl.drawArrays(gl.TRIANGLES, 0, q.n); } }
      else for (const p of things.parts) if (Math.max(Math.abs(p.x - cam[0] - c[0]), Math.abs(p.y - cam[1] - c[1])) < 450 + 60 + r) gl.drawArrays(gl.TRIANGLES, p.from * 3, p.n * 3);
      if (s.showBoat && own !== 'things' && i < 8 + (face ? 2 : 0) && !far(...org, 6)) { put(P.depth.u, { uL: BM }); gl.bindVertexArray(boatD.v); gl.drawArrays(gl.TRIANGLES, 0, bare); }
      if (i < 3 || i > 7) for (const e of all4) { if (face && e.q.k === face.key.split(' ')[0] && Math.hypot(e.m[12] - c[0], e.m[13] - c[1]) < .05 && e.q.k !== 'quaylamp' && e.q.k !== 'streetlamp') continue; if ((i === 2 && e.r < 5) || (i === 8 && e.m[12] === 0) || far(e.m[12], e.m[13], e.m[14], e.r)) continue; const g = mesh(e.q.k, e.q.i); put(P.depth.u, { uL: e.m }); gl.bindVertexArray(g.v); gl.drawElements(gl.TRIANGLES, g.solid || g.n, gl.UNSIGNED_INT, 0); }
      if (i === 3) for (const e of all4) if (e.q.big) { const g = mesh(e.q.k, e.q.i); put(P.depth.u, { uL: e.m }); gl.bindVertexArray(g.v); gl.drawElements(gl.TRIANGLES, g.solid || g.n, gl.UNSIGNED_INT, 0); }
      if (i !== 3) { const who = folks.filter(e => !far(e.m[12], e.m[13], e.m[14], 1.5)); if (who.length) { gl.useProgram(P.folkD.p); put(P.folkD.u, { uSM: SM }); for (const e of who) folk.shade(put, [e.e], () => e.m); } } };
    const casOn = lit > 0.02; if (casOn) shadow.sun(moon, Fw, cam, -Math.min(eye, 25), casts);
    const dim = (1 - 0.6 * day) * (1 - 0.8 * sunny), bulbs = []; for (const q of window.Models.stand) { const K = BULBS[q.k]; if (!K) continue; const d = Math.hypot(q.x - cam[0], q.y - cam[1]); if (d < 150) bulbs.push({ key: q.k + ' ' + q.x.toFixed(1) + ' ' + q.y.toFixed(1), d, p: [q.x - cam[0], q.y - cam[1], q.z - eye], c: K.c.map(v => v * K.k * dim * Math.min(1, (150 - d) / 30)), near: K.near }); }
    if (lan[3] > 0) bulbs.push({ key: 'lantern', d: Z.lantern.d * 0.3, p: lan.slice(0, 3), c: [1, .60, .24].map(v => v * lan[3] * 2.1), near: .19 }); for (const q of Z.lights) if (!q.trail && q.dry && q.k > .3 && !q.boat && q.r <= .6) { const p = rel(...q.p), d = Math.hypot(p[0], p[1]); if (d < 45) bulbs.push({ key: 'docklamp ' + q.p[0].toFixed(1), d: d + 4, p, c: q.c.map(v => v * q.k * 1.3 * dim * Math.min(1, (45 - d) / 15)), near: .13 }); }
    bulbs.sort((a, b) => a.d - b.d); const nq = dim > 0.02 ? shadow.lamps(bulbs, cam, s.all, casts) : 0;
    if (s.spot) shadow.spot(aboard(s.spot.at), [Math.sin(spA) * 0.9997, Math.cos(spA) * 0.9997, -0.022], casts);
    /* the boat's own. In the lit wheelhouse the walls' and furniture's shadows are already in the light worked out beforehand, so there only what moves is drawn */
    const LP = s.house ? [0, -1.82, 2.74] : [0.05, -1.55, 1.12], mine = s.showBoat; if (mine) shadow.own([-0.62, 0.62].map(x => ({ key: 'own', own: 'boat', p: aboard([x, 3.47, 1.27]), near: 0.03 })).concat(Math.max(...[].concat(s.lamp || 0)) > .001 && { key: 'own', own: s.house && mats.lit ? 'things' : 'boat', p: aboard(LP), near: 0.12 }), casts);
    Object.assign(all, { uOwn: mine ? 1 : 0, uOwnN: [0.03, 0.12], uCM: shadow.CM, uCasOn: casOn ? 1 : 0, uQN: nq, uQP: shadow.QP, uQC: shadow.QC, uSpM: shadow.SpM }); bind('uCas', gl.TEXTURE_2D_ARRAY, shadow.cas); bind('uBulb', gl.TEXTURE_2D_ARRAY, shadow.bulb);

    /* close-up plots: make at most one a frame */
    const cuts = []; let made = s.all ? 99 : 1; for (const q of plots) { const d = Math.max(Math.abs(q.x - s.x), Math.abs(q.y - s.y)) - q.r; if (d < 1.5 && !q.mesh && made-- > 0) plough(q); if (q.mesh && d < 1.9 && cuts.length < 8) cuts.push(q); }
    { const q = cuts.filter(q => q.sow).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y)), until = performance.now() + (s.all ? 1e9 : 4); while (q.length && performance.now() < until) if (q[0].sow.next().done) { q[0].sow = null; q.shift(); } }
    const cut = new Float32Array(32); cuts.forEach((q, i) => cut.set([q.x * M, q.y * M, q.r * M - 6, 0], i * 4));   // the two overlap by a few metres, or the sky shows through the join as a row of bright dots
    /* only the squares of the chart you're facing, joined up where they follow on */
    const spread = Math.atan(Math.hypot(th, tv)) + Math.abs(pt) * 1.2 + 0.1, around = pt < -0.6 || spread > 1.5, inSight = p => { const a = p.x - cam[0], b = p.y - cam[1], d = Math.hypot(a, b); if (around || d < p.r * 1.5) return true; let o = Math.abs(Math.atan2(a, b) - az) % (2 * Math.PI); if (o > Math.PI) o = 2 * Math.PI - o; return o < spread + Math.asin(p.r / d); }, seen = (parts, draw) => { let from = 0, n = 0; for (const p of parts) { const on = inSight(p); if (on && from + n === p.from) n += p.n; else if (on) { if (n) draw(from, n); from = p.from; n = p.n; } } if (n) draw(from, n); };
    const scenery = flip => {
      bind('uShade', gl.TEXTURE_2D, shade); bind('uEnv', gl.TEXTURE_2D, dome.t); bind('uGrain', gl.TEXTURE_2D, grainT); bind('uRock', gl.TEXTURE_2D, rockT); bind('uCard', gl.TEXTURE_2D, cardT); bind('uMatC', gl.TEXTURE_2D_ARRAY, mats.colour); bind('uMatN', gl.TEXTURE_2D_ARRAY, mats.detail); bind('uFace', gl.TEXTURE_2D_ARRAY, mats.faces); bind('uModC', gl.TEXTURE_2D_ARRAY, mats.modelC); bind('uModN', gl.TEXTURE_2D_ARRAY, mats.modelN); bind('uRoom', gl.TEXTURE_3D, mats.room);
      use(P.land, { uFlip: flip, uCut: cut, uNCut: cuts.length, uBase: 1 }); gl.bindVertexArray(land.v); seen(land.parts, (f, n) => gl.drawElements(gl.TRIANGLES, n * 3, gl.UNSIGNED_INT, f * 12)); put(P.land.u, { uBase: 0 }); for (const q of cuts) { if (!inSight({ x: q.x * M, y: q.y * M, r: q.r * M * 1.42 + 20 })) continue; gl.bindVertexArray(q.mesh.v); gl.drawElements(gl.TRIANGLES, flip > 0 && Math.max(Math.abs(q.x - s.x), Math.abs(q.y - s.y)) - q.r < 0.6 ? q.mesh.n : q.mesh.bare, gl.UNSIGNED_INT, 0); }
      if (flip > 0) for (const kind of [0, 1]) { use(P.tuft, { uStone: kind, uScan: 0 }); for (const q of cuts) for (const k of q.tufts) { if (k.kind !== kind) continue; const d = Math.hypot(k.x - cam[0], k.y - cam[1]) - k.r; if (d > 520 || !inSight(k)) continue; if (kind && d < 32 && mats.shapes && mats.shapes.shoreA && scans(k)) continue; gl.bindVertexArray(k.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, (kind ? STONE.length / 6 : BLADES * 3), Math.ceil(k.n * Math.min(1, 200 / Math.max(d, 1)) * (s.ms > 2 ? 1 : 0.6))); } }
      use(P.solid, { uFlip: flip, uRot: I3, uOrg: [-cam[0], -cam[1], -cam[2]], uBoat: 0, uLamp: [0, 0, 0] }); gl.bindVertexArray(things.v); seen(things.parts, (f, n) => gl.drawArrays(gl.TRIANGLES, f * 3, n * 3));
      for (const L of LIGHTS) if (L.buoy) { const [a, b, z, sx, sy] = spots[L.id]; if (Math.hypot(a, b) > 6000) continue; const U = nz([-sx * 0.8, -sy * 0.8, 1]), X = nz(cr([0, 1, 0], U)), Y = cr(U, X); put(P.solid.u, { uRot: [...X, ...Y, ...U], uOrg: [a, b, z - eye] }); if (mats.shapes && mats.shapes['buoy' + L.buoy]) { const g = mesh('buoy' + L.buoy, 0), e = floats[L.id].lens; gl.bindVertexArray(g.v); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0); gl.bindVertexArray(e.v); gl.drawArrays(gl.TRIANGLES, 0, e.n); continue; } gl.bindVertexArray(floats[L.id].v); gl.drawArrays(gl.TRIANGLES, 0, floats[L.id].n); }
      put(P.solid.u, { uRot: I3, uOrg: [0, 0, 0] }); for (const q of Z.ashore) { if ((flip < 0 && !q.big && !q.wet) || !inSight({ x: q.m[12], y: q.m[13], r: q.big ? 150 : 12 })) continue; const g = mesh(q.k, q.i); put(P.solid.u, { uL: toCam(q.m) }); gl.bindVertexArray(g.v); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0); } put(P.solid.u, { uL: I4 });
      if (flip > 0) { const seen_ = onLand.people.filter(e => { const m = e.M.body, d = Math.hypot(m[12] - cam[0], m[13] - cam[1]); return d < 700 && inSight({ x: m[12], y: m[13], r: 3 }); }); if (seen_.length) { use(P.folk, { uFlip: flip, uRot: I3, uOrg: [0, 0, 0], uBoat: 0, uLamp: [0, 0, 0] }); folk.draw(put, seen_, toCam, s.ms || 4); bind('uFace', gl.TEXTURE_2D_ARRAY, mats.faces); } }
    };
    const by = LIGHTS.filter(L => L.buoy).map(L => ({ L, p: spots[L.id] })).filter(q => q.p && Math.hypot(q.p[0], q.p[1]) < 160).map(({ L, p }) => ({ d: Math.hypot(p[0], p[1]), a: p[0], b: p[1], z: p[2] + 0.22, r: 1.36, top: 3.4, tip: 0.25, c: L.buoy === 'A' ? [.36, .08, .06] : [.075, .06, .022] })).concat((Z.floats || []).map(q => ({ ...q, a: q.x - cam[0], b: q.y - cam[1] }))).sort((p, q) => p.d - q.d).slice(0, 4), uBy = new Float32Array(16), uByC = new Float32Array(16), uByT = new Float32Array(4).fill(1); by.forEach((q, i) => { uBy.set([q.a, q.b, q.z - eye, q.r], i * 4); uByC.set([...q.c, q.tip], i * 4); uByT[i] = q.top; });
    const lampsLit = flip => { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); use(P.pane, { uFlip: flip }); gl.bindVertexArray(panes.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, panes.n); gl.depthMask(true); gl.disable(gl.BLEND); };

    /* the world upside down, at half size, for the water */
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.refl.f); gl.viewport(0, 0, T.refl.w, T.refl.h); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); scenery(-1); lampsLit(-1); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, T.refl.t); gl.generateMipmap(gl.TEXTURE_2D);

    /* and the right way up */
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.main); gl.viewport(0, 0, w, h); gl.stencilMask(255); gl.clear(gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    /* what's closest first, so that nothing is spent on sea and sky you can't see */
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); bind('uShade', gl.TEXTURE_2D, shade); bind('uEnv', gl.TEXTURE_2D, dome.t);
    if (s.showBoat) { use(P.solid, { uRot: rot, uOrg: org, uBoat: 1, uLamp: s.lamp, uSide: [0.62, 3.47, 1.27, 1] }); gl.bindVertexArray(boat.v); gl.drawArrays(gl.TRIANGLES, 0, boat.n); for (const q of Z.aboard) { const g = mesh(q.k, q.i); put(P.solid.u, { uL: q.m }); gl.bindVertexArray(g.v); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0); } if (onDeck.people.length) { bind('uMatC', gl.TEXTURE_2D_ARRAY, mats.colour); bind('uMatN', gl.TEXTURE_2D_ARRAY, mats.detail); use(P.folk, { uRot: rot, uOrg: org, uBoat: 1, uLamp: s.lamp, uSide: [0.62, 3.47, 1.27, 1] }); folk.draw(put, onDeck.people, m => m, s.ms || 4); bind('uFace', gl.TEXTURE_2D_ARRAY, mats.faces); } }
    gl.depthMask(false); use(P.sky, { uLit: bright }); gl.bindVertexArray(vFull.v); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); use(P.star, { uEq: EQ, uLit: bright }); gl.bindVertexArray(stars.v); gl.drawArrays(gl.POINTS, 0, nStars); gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); scenery(1);
    if (s.showBoat) { gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); gl.colorMask(false, false, false, false); gl.depthMask(false); use(P.lid, { uRot: rot, uOrg: org }); gl.bindVertexArray(lid.v); gl.drawArrays(gl.TRIANGLES, 0, lid.n); gl.colorMask(true, true, true, true); gl.depthMask(true); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); }
    { const Q = water.tiles, of = Q.flatMap(q => [(s.offX / q.L) % 1, (s.offY / q.L) % 1]), o2 = [org[0], org[1]]; bind('uD0', gl.TEXTURE_2D_ARRAY, D0); bind('uD1', gl.TEXTURE_2D_ARRAY, D1); bind('uS0', gl.TEXTURE_2D_ARRAY, S0); bind('uS1', gl.TEXTURE_2D_ARRAY, S1); bind('uS2', gl.TEXTURE_2D_ARRAY, S2); bind('uGround', gl.TEXTURE_2D, ground); bind('uRefl', gl.TEXTURE_2D, T.refl.t); bind('uEnv', gl.TEXTURE_2D, dome.t);
      use(P.sea, { uFr: Q.map(q => (t / q.T % 1) * water.F), uInv: Q.map(q => 1 / q.L), uOf: of, uSea: seaK, uGleam: s.gleam || 0, uRain: s.rain || 0, uLivN: livD.length / 2, ...(liv.length ? { uLiv: new Float32Array(liv), uLivD: new Float32Array(livD) } : {}), uNB: by.length, uBy, uByC, uByT, uN: nw, uLP: lp, uLC: lc, uHull: [...o2, f0[0], f0[1]], uWake: s.showBoat ? Math.min(1, s.speed / 7) : 0, uShip: Z.wake ? [Z.wake.x - cam[0], Z.wake.y - cam[1], Math.sin(Z.wake.a), Math.cos(Z.wake.a)] : [0, 0, 0, 1], uShipL: Z.wake ? [Z.wake.len, Z.wake.beam, 1] : [1, 1, 0] }); if (!s.showBoat) put(P.sea.u, { uHull: [1e6, 1e6, 0, 1] });
      gl.bindVertexArray(sea.v); const halfA = Math.min(Math.PI, Math.atan(Math.hypot(th, tv)) + Math.abs(pt) * 1.2 + 0.12), wide = pt < -0.6 || halfA > 2.6, per = (NR - 1) * 6; if (wide) gl.drawElements(gl.TRIANGLES, NA * per, gl.UNSIGNED_INT, 0); else { const a = Math.floor((az - halfA) / (2 * Math.PI) * NA), c = Math.ceil(2 * halfA / (2 * Math.PI) * NA) + 1, st = ((a % NA) + NA) % NA, c1 = Math.min(c, NA - st); gl.drawElements(gl.TRIANGLES, c1 * per, gl.UNSIGNED_INT, st * per * 4); if (c > c1) gl.drawElements(gl.TRIANGLES, (c - c1) * per, gl.UNSIGNED_INT, 0); } gl.disable(gl.STENCIL_TEST); }
    gl.enable(gl.BLEND); gl.depthMask(false); if (near.length || glow[3] > 0) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); use(P.smoke); gl.bindVertexArray(smoke.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, smoke.n); }
    gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(beamV.v); use(P.beam);
    for (const q of s.lights) { const L = q.L; if (!L.rot || L.out || q.d > 7) continue; const p = rel(L.x * M, L.y * M, L.lampZ); if (p[2] < -eye) continue; const k = Math.min(0.20, 0.30 / (1 + q.d * 0.55)) * (0.42 + 1.7 * Math.max(0, 1 - s.vis)) * (0.6 + 0.4 * s.adapt) * (1 - 0.94 * sunny) * (1 - 0.5 * day), c = COLOUR[L.col]; if (k < 0.004) continue; put(P.beam.u, { uA: p, uLen: 3300, uC: c.map(v => v * k) }); for (const [st, du] of L.seq) { const a = ((t + L.ph - st - du / 2) / L.T % 1) * 2 * Math.PI; put(P.beam.u, { uB: [Math.sin(a), Math.cos(a), 0.0015] }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 58); } }
    lampsLit(1); gl.enable(gl.BLEND); gl.depthMask(false); gl.bindBuffer(gl.ARRAY_BUFFER, glows.b[1]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, gdata.subarray(0, n * 8)); use(P.glow); gl.bindVertexArray(glows.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    /* the hand lamp on the lighthouse gallery (keep.js): from where, which way, and how far down */
    if (s.ray) { const q = s.ray, a = q.az * D2R; use(P.beam, { uA: rel(...q.from), uLen: 5200, uC: [0.17, 0.16, 0.13].map(v => v * (1 + 0.9 * Math.max(0, 1 - s.vis))), uB: [Math.sin(a), Math.cos(a), -q.dip] }); gl.bindVertexArray(beamV.v); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 58); }
    if (s.spot) { use(P.beam, { uA: aboard(s.spot.at).map((v, i) => v + [Math.sin(spA), Math.cos(spA), -0.022][i] * 14), uLen: 240, uC: [0.10, 0.095, 0.08].map(v => v * (0.16 + 1.2 * Math.max(0, 1 - s.vis) + (s.rain || 0) + (s.snow || 0))), uB: [Math.sin(spA), Math.cos(spA), -0.022] }); gl.bindVertexArray(beamV.v); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 58); }
    /* what's in the air */
    const air = { uShift: [s.offX, s.offY, eye], uWind: s.wind || [0, 0], uBlown: s.blown || [0, 0, t, 1], uRot: rot, uOrg: org, uHullAt: [org[0], org[1], -eye] }; for (const [k, sn] of [[s.rain || 0, 0], [s.snow || 0, 1]]) if (k > 0.02) { use(P.fall, { ...air, uSnow: sn }); gl.bindVertexArray(fall.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round((sn ? window.Air.FLAKES : window.Air.DROPS) * Math.min(2, k) * (s.ms > 2 ? 1 : 0.6))); }
    if (s.showBoat && window.Air.alive) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindBuffer(gl.ARRAY_BUFFER, sprayV.b[1]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, window.Air.drops); use(P.spray, air); gl.bindVertexArray(sprayV.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, window.Air.MAX); }
    if (s.house && s.showBoat && s.wet > 0.02) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); bind('uEnv', gl.TEXTURE_2D, dome.t); use(P.glass, { uRot: rot, uOrg: org, uWet: Math.min(1, s.wet), uWipe: s.wipe === undefined ? -1 : s.wipe, uWarm: s.lamp }); gl.bindVertexArray(glassV.v); gl.drawArrays(gl.TRIANGLES, 0, glassV.n); }
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);

    /* glare: blur ever smaller copies and add them back */
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.main); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.scene.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindVertexArray(vFull.v); const shut = s.fov > 24;
    if (shut) { gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.deepF); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST); bind('uZ', gl.TEXTURE_2D, T.deep); gl.bindFramebuffer(gl.FRAMEBUFFER, T.ao.f); gl.viewport(0, 0, T.ao.w, T.ao.h); gl.useProgram(P.ao.p); put(P.ao.u, { uTan: [th, tv], uPxl: [1 / w, 1 / h], uUp: [Rt[2], Up[2], Fw[2], eye] }); gl.drawArrays(gl.TRIANGLES, 0, 3); bind('uAO', gl.TEXTURE_2D, T.ao.t); gl.bindFramebuffer(gl.FRAMEBUFFER, T.aoFull.f); gl.viewport(0, 0, w, h); gl.useProgram(P.aoblur.p); put(P.aoblur.u, { uTan: [th, tv], uPxl: [1 / T.ao.w, 1 / T.ao.h] }); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.useProgram(P.down.p); let from = T.scene;
    T.mips.forEach((m, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, m.f); gl.viewport(0, 0, m.w, m.h); bind('uT', gl.TEXTURE_2D, from.t); put(P.down.u, { uPxl: [1 / from.w, 1 / from.h], uFirst: i === 0 ? 1 : 0 }); gl.drawArrays(gl.TRIANGLES, 0, 3); from = m; });
    gl.useProgram(P.up.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = T.mips.length - 1; i > 0; i--) { const m = T.mips[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, m.f); gl.viewport(0, 0, m.w, m.h); bind('uT', gl.TEXTURE_2D, T.mips[i].t); put(P.up.u, { uPxl: [1 / T.mips[i].w, 1 / T.mips[i].h], uK: 0.82 }); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(P.post.p); bind('uT', gl.TEXTURE_2D, T.scene.t); bind('uB', gl.TEXTURE_2D, T.mips[0].t); bind('uAO', gl.TEXTURE_2D, T.aoFull.t); put(P.post.u, { uHaze: 0.16 - 0.115 * sunny, uExp: (1 - sunny) * s.adapt * (1 + 0.5 * (1 - lit)) + sunny * (0.50 + 0.16 * veil), uTime: t % 3600, uRes: [w, h], uGlass: s.fov < 30 ? 1 : 0, uShut: shut ? 1 : 0 }); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
    return n;
  }
  /* where something aboard is on the screen, from 0 to 1 across and down */
  const project = p => { if (!cast) return null; const q = cast.aboard(p), z = dot(q, cast.Fw); return z < 0.05 ? null : [0.5 + dot(q, cast.Rt) / z / cast.th / 2, 0.5 - dot(q, cast.Up) / z / cast.tv / 2]; };
  return { gl, render, project, rebuild() { LIGHTS.forEach(L => { L.lampZ = lampZ(L); }); }, fine: true, warm: id => { const q = plots.find(p => !p.mesh && (!id || p.id === id)); if (q) plough(q); return !!q; } };
}
window.Fine = { create };
})();
