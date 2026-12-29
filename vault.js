/* vault.js: the clouds, in full detail. They're solid heaps of vapour with a top, a flat bottom and holes, 1 to 2.6 km up, and light from the sun or moon has to find its way through them.
   That's far too much work to do for every picture, so the whole sky is worked out a patch at a time, every few seconds, on to a round map with straight up in the middle. fine.js looks the clouds up there and gives them the colours of the hour.
   The map keeps, for every direction: r light that came straight through, g light that bounced about inside, b daylight from all round, a how much of the sky behind is hidden. */
(function () {
'use strict';
const HEAD = `#version 300 es
precision highp float; precision highp sampler3D; precision highp sampler2D;
`, VS = `#version 300 es
in vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }`;

/* ---------- a block of noise that repeats: billows (r), small crumbs (g) and slow swells (b) ---------- */
const N = 96;
const PUFF_FS = HEAD + `
uniform float uZ; out vec4 o;
vec3 h33(vec3 p){ uvec3 q=uvec3(ivec3(p)+ivec3(4096)); q=q*1664525u+1013904223u; q.x+=q.y*q.z; q.y+=q.z*q.x; q.z+=q.x*q.y; q^=q>>16u; q.x+=q.y*q.z; q.y+=q.z*q.x; q.z+=q.x*q.y; return vec3(q&0xffffu)/65535.; }
float cells(vec3 p,float n){ p*=n; vec3 i=floor(p), f=p-i; float d=9.; for(int x=-1;x<2;x++) for(int y=-1;y<2;y++) for(int z=-1;z<2;z++){ vec3 g=vec3(x,y,z), r=g+h33(mod(i+g,n)+n*3.)-f; d=min(d,dot(r,r)); } return 1.-min(sqrt(d),1.); }
float slope(vec3 p,float n){ p*=n; vec3 i=floor(p), f=p-i, u=f*f*f*(f*(f*6.-15.)+10.); float r=0.; for(int k=0;k<8;k++){ vec3 g=vec3(k&1,(k>>1)&1,k>>2), a=h33(mod(i+g,n)+n*7.)*2.-1., w=mix(1.-u,u,g); r+=dot(a,f-g)*w.x*w.y*w.z; } return r; }
void main(){ vec3 p=vec3(gl_FragCoord.xy,uZ)/${N}.;
  float s=slope(p,4.)+.5*slope(p,8.)+.25*slope(p,16.)+.12*slope(p,32.); s=clamp(s*.75+.5,0.,1.);
  float a=cells(p,4.)*.625+cells(p,8.)*.25+cells(p,16.)*.125, b=cells(p,8.)*.6+cells(p,16.)*.28+cells(p,32.)*.12;
  o=vec4(clamp((s-(a-1.))/(1.-(a-1.))*1.0,0.,1.)*.55+a*.45,b,clamp(slope(p,3.)*.8+slope(p,6.)*.4+.5,0.,1.),1.); }`;

/* ---------- the clouds themselves ---------- */
const LOW = 1.0, TOP = 2.6;
/* where a straight line from here meets a height: the world is round, so even a level one gets there in the end */
const REACH = `float reach(float z,float h){ float b=6371.*z; return -b+sqrt(b*b+12742.*h+h*h); }
vec2 onMap(vec3 d){ return d.xy/(1.+max(d.z,0.))*.5+.5; }
/* the map was made a moment ago, and the wind has moved the clouds on since */
vec2 moved(vec3 d,vec2 by){ float L=reach(d.z,1.4); return onMap(normalize(vec3(d.xy*L+by,d.z*L+1e-4))); }
`;
const CLOUD_FS = HEAD + REACH + `
uniform sampler3D uPuff; uniform sampler2D uOld; uniform vec3 uTo; uniform vec2 uDrift, uSince; uniform float uFull, uSize, uSeed, uKeep; out vec4 o;
float gate(float v,float a,float b){ return clamp((v-a)/(b-a),0.,1.); }
float thick(vec3 p,float fine){ /* p in kilometres; how much cloud there is just there */
  float h=(p.z-${LOW.toFixed(2)})/${(TOP - LOW).toFixed(2)}; if(h<=0.||h>=1.) return 0.; vec2 q=p.xy+uDrift; q+=vec2(.35,.20)*h;
  float big=texture(uPuff,vec3(q/19.,.37)).b*.5+texture(uPuff,vec3(q/8.3,.81)).b*.5, here=gate((big-.5)*.8+.5+(uFull-.5)*1.15,.22,.66); if(here<=0.) return 0.;
  float tall=mix(.30,1.,smoothstep(.35,.95,here))*mix(1.,.55,smoothstep(.75,1.,uFull)), form=smoothstep(0.,.10,h)*smoothstep(tall,tall*.35,h);
  float b=texture(uPuff,vec3(q/5.2,p.z/5.2)).r, d=gate(b*form,1.-here*mix(.72,.94,uFull),1.); if(d<=0.) return 0.;
  if(fine>0.){ float c=texture(uPuff,vec3(q/1.15,p.z/1.15)).g*.7+texture(uPuff,vec3(q/.43,p.z/.43)).g*.3; d=gate(d,(1.-c)*.55*fine*(1.-.55*d),1.); }
  return d*(.55+.9*h); }
void main(){
  vec2 v=gl_FragCoord.xy/uSize*2.-1.; float r=dot(v,v); if(r>1.02){ o=vec4(0.); return; } vec3 d=vec3(v*2.,max(1.-r,0.))/(1.+r);
  float a=reach(d.z,${LOW.toFixed(2)}), b=min(reach(d.z,${TOP.toFixed(2)}),a+22.); int n=int(mix(112.,64.,smoothstep(.05,.6,d.z))); float ds=(b-a)/float(n), fine=smoothstep(60.,14.,a);
  float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uSeed), T=1.; vec3 L=vec3(0.); vec3 to=normalize(vec3(uTo.xy,max(uTo.z,.10)));
  for(int i=0;i<n;i++){ float s=a+(float(i)+j)*ds; vec3 p=d*s; p.z+=s*s/12742.; float k=thick(p,fine); if(k<=.002) continue;
    float sh=0., st=.09; vec3 q=p; for(int m=0;m<5;m++){ q+=to*st; sh+=thick(q,m<2?fine*.6:0.)*st; st*=1.75; }
    float tau=sh*24., h=(p.z-${LOW.toFixed(2)})/${(TOP - LOW).toFixed(2)}, w=1.-exp(-k*26.*ds); vec3 e=vec3(exp(-tau),.62*exp(-tau*.22)*(1.-.55*exp(-k*14.))+.38*exp(-tau*.06),(.30+.70*smoothstep(0.,.55,h))*(.75+.25*exp(-sh*3.))); L+=T*w*e; T*=1.-w; if(T<.015){ T=0.; break; } }
  vec4 c=vec4(L,1.-T); if(uKeep>0.) c=mix(c,textureLod(uOld,moved(d,uSince),0.),uKeep); o=c;
}`;

/* what the sky asks for: clouds in a direction, before they're given a colour */
const LOOK = `
precision highp sampler3D; uniform sampler2D uVaultA, uVaultB; uniform sampler3D uPuff; uniform vec4 uVaultD; uniform float uVaultK, uVaultOn;
` + REACH + `
vec4 vault(vec3 d){ vec3 e=normalize(vec3(d.xy,max(d.z,.004))); return mix(textureLod(uVaultA,moved(e,uVaultD.xy),0.),textureLod(uVaultB,moved(e,uVaultD.zw),0.),uVaultK); }`;

function create(gl, o) {
  const small = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 900, SIZE = window.VAULT || (small ? 1024 : 2048), PARTS = 16, PATCH = SIZE / PARTS;
  const { puffP, cloudP } = o, v = gl.createVertexArray(), b = gl.createBuffer();
  gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); for (const q of [puffP, cloudP]) { const l = gl.getAttribLocation(q.p, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); } gl.bindVertexArray(null);
  const puff = gl.createTexture(), V3 = gl.TEXTURE_3D; gl.activeTexture(gl.TEXTURE15); gl.bindTexture(V3, puff); gl.texStorage3D(V3, 1, gl.RGBA8, N, N, N); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(V3, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(V3, k, gl.REPEAT); gl.bindTexture(V3, null);
  const puffF = gl.createFramebuffer(), maps = [0, 1, 2].map(() => ({ ...o.paper(SIZE, SIZE), drift: [0, 0] })); let slice = 0, patch = 0, passes = 0, now = null, kept = null, spin = 0, shown = 0;
  const order = [...Array(PARTS * PARTS).keys()].map(i => [i % PARTS, i / PARTS | 0]).filter(([x, y]) => { const f = q => Math.max(0, Math.abs(q + 0.5 - PARTS / 2) - 0.5) / (PARTS / 2); return Math.hypot(f(x), f(y)) < 1; }).sort((a, b) => Math.hypot(a[0] - 7.5, a[1] - 7.5) - Math.hypot(b[0] - 7.5, b[1] - 7.5));
  /* s: to (towards the sun or moon), full (0 to 1), drift (km), all (do the lot at once) */
  function step(s) {
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(v);
    if (slice < N) { gl.bindFramebuffer(gl.FRAMEBUFFER, puffF); gl.viewport(0, 0, N, N); gl.useProgram(puffP.p); for (let n = s.all ? N : 8; n-- && slice < N; slice++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, puff, 0, slice); o.put(puffP.u, { uZ: slice + 0.5 }); gl.drawArrays(gl.TRIANGLES, 0, 3); } if (slice < N) return; }
    /* a different sky altogether, such as a new trip: start again, and hurry */
    const jump = kept && (Math.abs(kept.full - s.full) > 0.35 || Math.hypot(kept.drift[0] - s.drift[0], kept.drift[1] - s.drift[1]) > 9 || kept.to[0] * s.to[0] + kept.to[1] * s.to[1] + kept.to[2] * s.to[2] < 0.97); if (jump) { patch = 0; passes = 0; now = kept = null; }
    for (let n = passes < 2 ? s.all ? order.length * (2 - passes) - patch : 12 : 1; n--;) {
      if (!patch) now = { to: s.to.slice(), full: s.full, drift: s.drift.slice() }; const M = maps[2], [x, y] = order[patch], B = maps[1];
      gl.bindFramebuffer(gl.FRAMEBUFFER, M.f); gl.viewport(0, 0, SIZE, SIZE); gl.enable(gl.SCISSOR_TEST); gl.scissor(x * PATCH, y * PATCH, PATCH, PATCH); gl.useProgram(cloudP.p); o.bind('uPuff', V3, puff); o.bind('uOld', gl.TEXTURE_2D, B.t);
      o.put(cloudP.u, { uTo: now.to, uFull: now.full, uDrift: now.drift, uSince: [now.drift[0] - B.drift[0], now.drift[1] - B.drift[1]], uSize: SIZE, uSeed: spin * 0.618034 % 1, uKeep: passes ? 0.6 * Math.max(0, 1 - Math.hypot(now.drift[0] - B.drift[0], now.drift[1] - B.drift[1]) / 2) : 0 }); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST);
      if (++patch >= order.length) { patch = 0; passes++; spin++; M.drift = now.drift; kept = now; shown = 1; maps.push(maps.shift()); ask(M); }
    }
  }
  /* how much cloud is in front of the sun or moon. The answer comes back from the graphics card a little later, so nothing has to stop and wait for it */
  const mail = gl.createBuffer(); let posted = null, hidden = 0; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, mail); gl.bufferData(gl.PIXEL_PACK_BUFFER, 16 * 9, gl.STREAM_READ); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  function ask(M) {
    if (posted || kept.to[2] < 0.02) return; const [x, y, z] = kept.to, px = v => Math.max(1, Math.min(SIZE - 2, Math.floor((v / (1 + z) * 0.5 + 0.5) * SIZE))) - 1;
    gl.bindFramebuffer(gl.FRAMEBUFFER, M.f); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, mail); gl.readPixels(px(x), px(y), 3, 3, gl.RGBA, gl.FLOAT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); posted = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  }
  function hide() {
    if (posted) { const k = gl.clientWaitSync(posted, 0, 0); if (k === gl.ALREADY_SIGNALED || k === gl.CONDITION_SATISFIED) { const a = new Float32Array(36); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, mail); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, a); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); let n = 0; for (let i = 3; i < 36; i += 4) n += a[i]; hidden = Math.max(0, Math.min(1, n / 9)) || 0; } else if (k === gl.WAIT_FAILED) { hidden = 0; } else return hidden; gl.deleteSync(posted); posted = null; }
    return hidden;
  }
  /* maps: [the one before, the latest, the one being drawn] */
  function look(drift) { const [A, B] = maps, one = passes < 2, k = one ? 1 : patch / order.length; o.bind('uPuff', V3, puff); o.bind('uVaultA', gl.TEXTURE_2D, one ? B.t : A.t); o.bind('uVaultB', gl.TEXTURE_2D, B.t); const D = one ? B : A; return { uVaultD: [drift[0] - D.drift[0], drift[1] - D.drift[1], drift[0] - B.drift[0], drift[1] - B.drift[1]], uVaultK: k, uVaultOn: shown }; }
  return { step, look, hide: () => (window.Vault.hidden = hide()), get passes() { return passes; }, SIZE };
}
window.Vault = { create, LOOK, VS, PUFF_FS, CLOUD_FS };
})();
