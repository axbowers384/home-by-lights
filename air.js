/* air.js: how the boat rides the sea, and what's in the air: rain, snow, spray and drops on the glass. Both renderers use it. */
(function () {
'use strict';
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- riding the waves: heave in metres, pitch and roll in radians. Works out when the bow comes down hard ---------- */
const ride = { heave: 0, pit: 0, rol: 0, slap: 0, dip: 0, was: 0, rest: 0, started: 0 };
/* o: {t, dt, offX, offY, heading, sea (height of the waves), speed, still, water} */
function move(o) {
  const { t, dt, water, speed } = o, k = o.still ? 0 : 1, h = o.heading * Math.PI / 180, sh = Math.sin(h), ch = Math.cos(h); let want, wave;
  if (water) { wave = (r, f) => window.Water.heightAt(water, o.offX + ch * r + sh * f, o.offY - sh * r + ch * f, t) * o.sea; want = [(wave(-0.9, 1.6) + wave(0.9, 1.6) + wave(0, -2)) / 3 * k, Math.atan((wave(0, 3) - wave(0, -3)) / 6) * 0.85 * k + 0.012 * speed / 8, Math.atan((wave(1.1, 0) - wave(-1.1, 0)) / 2.2) * 0.75 * k]; }
  else { const a = o.sea * k; want = [a * (0.24 * Math.sin(t * 0.9) + 0.10 * Math.sin(t * 1.43 + 2)), a * (0.060 * Math.sin(t * 1.05) + 0.035 * Math.sin(t * 1.71 + 1)) + 0.012 * speed / 8, a * (0.042 * Math.sin(t * 0.83 + 1) + 0.022 * Math.sin(t * 1.37))]; wave = (r, f) => a * (0.30 * Math.sin(t * 0.9 + f * 0.35) + 0.12 * Math.sin(t * 1.43 + 2 + f * 0.5)); }
  if (!ride.started || o.now) { ride.started = 1;[ride.heave, ride.pit, ride.rol] = want; }
  const f = Math.min(1, dt * 5.5); ride.heave += (want[0] - ride.heave) * f; ride.pit += (want[1] - ride.pit) * f; ride.rol += (want[2] - ride.rol) * f;
  /* how deep the bow is, and how fast it's going in */
  const dip = wave(0, 4.1) * k - (ride.heave + 4.1 * Math.sin(ride.pit)), rate = dt > 0 ? (dip - ride.was) / dt : 0; ride.was = dip; ride.dip = dip; ride.rest -= dt; ride.slap = 0;
  if (dip > 0.13 && rate > 0.32 && ride.rest <= 0 && speed > 1.2 && !o.now) { ride.slap = clamp((rate - 0.2) * 0.8 + (dip - 0.1) * 1.6, 0.15, 1) * (0.35 + 0.65 * Math.min(1, speed / 7)); ride.rest = 0.9; }
  return ride;
}

/* ---------- spray: thrown out from the bow, carried back over the boat. Metres from the middle of the boat, east, north and up ---------- */
const MAX = 1500, D = new Float32Array(MAX * 8), V = new Float32Array(MAX * 4); let at = 0, alive = 0, wet = 0;
function burst(k, h) {
  const n = Math.round(40 + 260 * k), sh = Math.sin(h), ch = Math.cos(h);
  for (let i = 0; i < n; i++) { const s = Math.random() < 0.5 ? -1 : 1, f = 3.0 + Math.random() * 1.5, r = s * (0.25 + (4.6 - f) * 0.42), out = s * (0.6 + 2.4 * Math.random()) * (0.5 + k), ahead = 0.4 + Math.random() * 1.6, size = 0.018 + 0.10 * Math.random() ** 3, up = (1.0 + 3.2 * Math.random()) * (0.4 + 0.7 * k) * (size > 0.06 ? 0.62 : 1), q = at * 8, v = at * 4; at = (at + 1) % MAX;
    D[q] = ch * r + sh * f; D[q + 1] = -sh * r + ch * f; D[q + 2] = 0.20 + ride.heave + Math.random() * 0.4; D[q + 3] = size; D[q + 4] = 1; D[q + 5] = Math.random(); V[v] = ch * out + sh * ahead; V[v + 1] = -sh * out + ch * ahead; V[v + 2] = up; V[v + 3] = 0.8 + Math.random() * 0.6; }
}
/* something goes into the water, or comes out of it: a ragged crown of drops, a few heavy ones thrown high and a puff of mist. x, y: metres from the middle of the boat; k: how big, in metres; n: how many */
function plunge(x, y, k, n) {
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, mist = Math.random() < 0.10, high = Math.random() ** 2.2, out = k * (0.35 + 1.5 * Math.random()) * (1 - 0.55 * high), size = mist ? 0.08 + 0.05 * k * Math.random() : 0.012 + 0.045 * Math.random() ** 2.5, r = 0.22 * k * Math.sqrt(Math.random()), q = at * 8, v = at * 4; at = (at + 1) % MAX;
    D[q] = x + Math.cos(a) * r; D[q + 1] = y + Math.sin(a) * r; D[q + 2] = 0.02; D[q + 3] = size; D[q + 4] = 1; D[q + 5] = Math.random(); V[v] = Math.cos(a) * out; V[v + 1] = Math.sin(a) * out; V[v + 2] = Math.sqrt(19.6 * k * (0.12 + 0.95 * high)) * (mist ? 0.45 : 1); V[v + 3] = 0.7 + Math.random() * 0.6; }
}
/* o: {dt, h (heading, radians), speed, wind: [east, north], rain} */
function spray(o) {
  const { dt } = o; if (ride.slap > 0.12) burst(ride.slap, o.h); alive = 0; const back = 2.2 + o.speed * 0.45, wx = -Math.sin(o.h) * back + o.wind[0] * 0.5, wy = -Math.cos(o.h) * back + o.wind[1] * 0.5;
  for (let i = 0; i < MAX; i++) { const q = i * 8, v = i * 4; if (D[q + 4] <= 0) continue; const s = D[q + 3], drag = Math.min(1, dt * (0.5 + 0.05 / s)); V[v] += (wx - V[v]) * drag; V[v + 1] += (wy - V[v + 1]) * drag; V[v + 2] += (-9.8 * (s > 0.06 ? 0.55 : 0.9)) * dt; D[q] += V[v] * dt; D[q + 1] += V[v + 1] * dt; D[q + 2] += V[v + 2] * dt; D[q + 3] += dt * 0.10 * s * 6; D[q + 4] -= dt / V[v + 3]; if (D[q + 2] < -0.3) D[q + 4] = 0; if (D[q + 4] > 0) alive++; }
  wet = clamp(wet + (ride.slap > 0.3 ? ride.slap * 0.5 : 0) - dt * 0.09, 0, 1); return Math.max(wet, o.rain);
}

/* ---------- shaders. Each goes after the renderer's own COMMON and proj(). KEEP(c, a) turns light into what that renderer writes ---------- */
const LANT = `
uniform vec4 uLan, uSpP; uniform vec3 uSpD;   /* the lantern on the quay, and your searchlight: where, how strong, which way */
vec3 lantern(vec3 p,vec3 n){ vec3 c=vec3(0);
  if(uLan.w>0.){ vec3 q=uLan.xyz-p; float d=dot(q,q); c+=vec3(1.,.60,.24)*uLan.w*1.5/(d+.7)*(.25+.75*max(dot(n,q)/sqrt(d+1e-3),0.)); }
  if(uSpP.w>0.){ vec3 q=p-uSpP.xyz; float d=length(q); q/=max(d,1e-3); float k=dot(q,uSpD); c+=vec3(1.,.95,.82)*uSpP.w*(smoothstep(.988,.9992,k)+.10*smoothstep(.93,.995,k))/(1.+d*d/16000.)*(.2+.8*max(dot(n,-q),0.)); }
  return c; }`;
/* uBlown: how far the wind has carried things so far, east and north; how long they've been falling; how fast they're falling now. These are added up as the game goes along, so a change of wind doesn't move every drop at once */
const FALL_VS = LANT + `
in vec2 k; in vec4 a; uniform float uSnow, uIn; uniform vec2 uWind; uniform vec4 uBlown; uniform vec3 uShift, uOrg; uniform mat3 uRot; out vec2 q; out vec3 vc; out float al, sd;
void main(){
  vec3 B=uSnow>.5?vec3(14.,14.,9.):vec3(20.,20.,13.), v=uSnow>.5?vec3(uWind*.45,-1.15-.5*a.w):vec3(uWind*1.1,-8.4-2.*a.w), go=vec3(uBlown.xy*(uSnow>.5?.45:1.1),v.z*uBlown.z), p=mod(a.xyz*B+go-uShift,B)-B*.5; v.z*=uBlown.w; if(uSnow>.5) p+=vec3(sin(uTime*.9+a.x*40.),cos(uTime*.8+a.y*40.),0.)*.22;
  float d=length(p); q=k; vec3 b=transpose(uRot)*(p-uOrg); bool house=uIn>.5&&abs(b.x)<1.03&&b.y>-3.22&&b.y<-1.04&&b.z<3.05; vec3 c=p; float px=2.*uTan.y/uRes.y*d;
  sd=a.w; if(uSnow>.5){ /* single flakes are a few millimetres across, and now and then a few have stuck together */ float big=fract(a.w*7.3), s=.0032+.0036*a.w+.0060*big*big*big*big; al=min(1.,s/px*.85); s=max(s,px*.95); c+=(uR*k.x+uU*k.y)*s+v*.0012*k.y; }
  else { float w=.0016+.0012*a.w; al=min(1.,w/px*1.2)*.60; w=max(w,px*.80); c+=normalize(cross(v,p))*k.x*w+v*.013*k.y; }
  al*=smoothstep(.45,1.3,d)*(1.-smoothstep(uSnow>.5?5.:7.5,uSnow>.5?7.:9.8,d)); vc=vec3(.20,.25,.30)*(uSnow>.5?.26+.6*uLit+1.75*uDay:.22+.78*uLit+1.6*uDay)*(uSnow>.5?1.6:.8)+lantern(p,-p/d)*(uSnow>.5?.8:.5);
  gl_Position=proj(c); if(house||p.z+uShift.z<0.||dot(p,uF)<.1) gl_Position=vec4(9,9,9,1); }`;
const FALL_FS = `
in vec2 q; in vec3 vc; in float al, sd; uniform float uSnow; out vec4 o; void main(){ float r=dot(q,q), an=atan(q.y,q.x); if(uSnow>.5) r*=1.+.30*sin(an*3.+sd*40.)+.22*sin(an*2.+sd*90.); float a=uSnow>.5?smoothstep(1.,.05,r):(1.-q.y*q.y)*(1.-q.x*q.x); o=KEEP(vc*a*al,0.); }`;
const SPRAY_VS = LANT + `
in vec2 k; in vec4 a, b; uniform float uIn; uniform vec3 uHullAt, uOrg; uniform mat3 uRot; out vec2 q; out vec3 vc; out float al, mist, seed;
void main(){ vec3 p=a.xyz+uHullAt; float d=length(p); q=k; mist=a.w>.075?1.:0.; seed=b.y; al=b.x>0.?smoothstep(0.,.5,b.x)*(mist>.5?.13:.90):0.; vec3 h=transpose(uRot)*(p-uOrg); float side=clamp(1.-abs(h.y-3.4)*.6,0.,1.);
  vc=vec3(.42,.48,.52)*(.16+.84*uLit+1.9*uDay)*.55+lantern(p,-p/d)*.6+side*(h.x<0.?vec3(.5,.10,.07):vec3(.07,.42,.20))*.16; float px=2.*uTan.y/uRes.y*d, s=max(a.w*(mist>.5?2.3:.20),px*.8); bool house=uIn>.5&&abs(h.x)<1.03&&h.y>-3.22&&h.y<-1.04&&h.z<3.05;
  gl_Position=proj(p+(uR*k.x+uU*k.y)*s); if(al<=0.||house||dot(p,uF)<.15) gl_Position=vec4(9,9,9,1); }`;
const SPRAY_FS = `
in vec2 q; in vec3 vc; in float al, mist, seed; out vec4 o; void main(){ float r=length(q); if(r>1.) discard; float n=mist>.5?smoothstep(.30,.85,vn(q*2.6+seed*90.)*.6+vn(q*6.+seed*40.)*.4+.25*(1.-r)):1., f=(1.-r)*(mist>.5?1.-r:1.)*n; o=KEEP(vc*al*f*1.5,al*f*.4); }`;
/* rain on the windows, with a wiper going on the middle one. SKY(d) is the light from that way */
const GLASS_VS = `
in vec3 p; in vec3 u; uniform mat3 uRot; uniform vec3 uOrg; out vec3 vu, vd; void main(){ vec3 q=uRot*p+uOrg; vu=u; vd=q; gl_Position=proj(q); }`;
const GLASS_FS = `
in vec3 vu, vd; uniform float uWet, uWipe; uniform vec3 uWarm; out vec4 o;
float g1(vec2 p){ return h21(p+17.3); }
void main(){
  vec2 u=vu.xy; float w=uWet, blade=0.;
  if(vu.z>.5&&vu.z<1.5&&uWipe>=0.){ vec2 c=u-vec2(.33,.735); float r=length(c), a=atan(c.x,-c.y), sw=.92*sin(uWipe*2.7), dir=cos(uWipe*2.7); if(r<.60&&abs(a)<.94){ float since=dir>0.?(a<sw?(sw-a):(1.84+(.92-a)+(.92-sw))):(a>sw?(a-sw):(1.84+(a+.92)+(sw+.92))); w*=smoothstep(.0,3.2,since)*.55; } blade=smoothstep(.009,.004,abs(sin(a-sw)*r))*step(r,.60)*step(.06,r)*step(cos(a-sw),2.)*step(0.,cos(a-sw)); }
  /* every drop is a little lens: it shows the whole view, upside down and shrunk, with a dark rim where the light bends away. No two are the same size or quite round */
  vec2 n=vec2(0); float m=0.;
  for(int i=0;i<3;i++){ float s=i==0?19.:i==1?43.:97., fi=float(i); vec2 g=u*s*vec2(1.,.92)+fi*5.1; g+=(vec2(vn(u*s*.35+fi*9.),vn(u*s*.35+fi*9.+40.))-.5)*1.3; vec2 id=floor(g), f=fract(g)-.5; float k=h21(id+fi*31.), on=step(1.-w*(i==0?.30:i==1?.52:.66),k), big=h21(id+9.);
    float rr=mix(.07,.36,big*big*big*.7+big*.3); vec2 o2=(vec2(h21(id+3.),g1(id))-.5)*(.92-2.*rr), q=(f-o2)*vec2(1.+.12*big,1.-.16*big*step(fi,.5)); float an=atan(q.y,q.x), wob=1.+.13*sin(an*2.+k*40.)+.08*sin(an*3.+k*90.); q/=rr*wob; float d=length(q), a=on*smoothstep(1.,.86,d); if(a>m){ m=a; n=q; } }
  for(int j=0;j<2;j++){ float cw=j==0?.085:.052, cx=u.x/cw+float(j)*.37, id=floor(cx)+float(j)*50., sp=.03+.13*h21(vec2(id,2.)), ph=h21(vec2(id,8.))*7., go=uTime*sp+.035*sin(uTime*(1.+h21(vec2(id,4.))*2.)+id), run=fract(ph+go), hd=1.12-run*1.35, on=step(1.-w*.34,h21(vec2(id,floor(ph+go)+3.)));
    float y=u.y/.70, wob=.5+(vn(vec2(id*7.,y*6.))-.5)*.55+(vn(vec2(id*3.,y*21.))-.5)*.10, dx=(fract(cx)-wob)*cw, dy=(y-hd)*.70, r=(.0038+.0034*h21(vec2(id,6.)));
    vec2 h=vec2(dx,dy)/r; h.y*=h.y>0.?.52:1.; float head=smoothstep(1.,.84,length(h)); /* and what it leaves behind: a wet streak that breaks up into beads */
    float bs=r*2.6, by=dy/bs, bi=floor(by), br=.16+.30*h21(vec2(id,bi)); vec2 b=vec2(dx/bs+(h21(vec2(bi,id))-.5)*.25,fract(by)-.5)/br; float bead=dy>r*2.?smoothstep(1.,.8,length(b))*step(.35,h21(vec2(bi+9.,id)))*smoothstep(.42,.25,dy):0.;
    if(on*head>m){ m=on*head; n=h; } else if(on*bead>m){ m=on*bead; n=b; } }
  float d2=min(dot(n,n),1.); vec3 d=normalize(vd); d=normalize(vec3(d.xy+vec2(-d.y,d.x)*n.x*-1.5,.05)); float up=-n.y*.95+.06; vec3 low=SKY(normalize(vec3(d.xy,.02)))*vec3(.20,.27,.30), hi=SKY(normalize(vec3(d.xy,max(up,.02)*1.4))), c=mix(low,hi,smoothstep(-.10,.10,up));
  c*=mix(1.,.30,smoothstep(.55,1.,d2)); c+=SKY(normalize(vec3(d.xy*.4,1.)))*.9*smoothstep(.34,.10,length(n-vec2(-.30,.42)))+uWarm*.05*smoothstep(.45,.0,length(n-vec2(.25,-.4))); float al=m*.86;
  o=KEEP(mix(c*al,vec3(.004),blade),max(al,blade*.96)); }`;
/* where each drop starts: the same scatter for rain and snow. There's enough for twice the usual, for the heaviest weather you can mix */
const DROPS = 2600, FLAKES = 26000, seeds = (() => { const a = new Float32Array(FLAKES * 8); let s = 12345; const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; for (let i = 0; i < a.length; i++) a[i] = r(); return a; })();
const glass = () => { const o = []; window.Props.PANES.forEach(([c, a, b], i) => { const la = Math.hypot(...a), lb = Math.hypot(...b), P = (s, t) => [c[0] + a[0] * s + b[0] * t, c[1] + a[1] * s + b[1] * t, c[2] + a[2] * s + b[2] * t, s * la + i * 0.0, t * lb, i]; o.push(...P(0, 0), ...P(1, 0), ...P(1, 1), ...P(0, 0), ...P(1, 1), ...P(0, 1)); }); return new Float32Array(o); };
window.Air = { ride, move, spray, burst, plunge, drops: D, MAX, get alive() { return alive; }, get wet() { return wet; }, DROPS, FLAKES, seeds, glass, GLSL: { LANT, FALL_VS, FALL_FS, SPRAY_VS, SPRAY_FS, GLASS_VS, GLASS_FS } };
})();
