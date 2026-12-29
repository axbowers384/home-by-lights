/* What gets in the way of the light: shadows from the sun or moon near and far, and from every lamp on the landings and quays, the lantern, the searchlight and your own boat's lights.
   The sun and moon: four square pictures of how far off things are as the light sees them, each wider than the last. A lamp: six pictures, one for each way it shines. All of it is measured from the camera. */
(() => {
const SUN = 2048, BULB = 640, LAMPS = 9, WIDE = [5.6, 21, 84, 400], DEEPS = [130, 150, 300, 900], REACH = 17;
const GLSL = `
uniform highp sampler2DArrayShadow uCas, uBulb; uniform mat4 uCM[4], uSpM; uniform float uCasOn; uniform int uQN; uniform vec4 uQP[${LAMPS}], uQC[${LAMPS}];   /* the lamps: where and how close they start; colour and which pictures */
vec2 spin(){ float r=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*6.2831853; return vec2(cos(r),sin(r)); }
vec2 disc(int i,float n,vec2 cs){ float a=float(i)*2.39996, r=sqrt((float(i)+.5)/n); vec2 k=vec2(cos(a),sin(a))*r; return vec2(k.x*cs.x-k.y*cs.y,k.x*cs.y+k.y*cs.x); }
/* 1 where the sun or moon gets through, 0 behind something. The further off the thing in the way, the softer the edge */
float open(vec3 p,vec3 n){ if(uCasOn<.5) return 1.; const vec4 W=vec4(${WIDE.map(v => v.toFixed(1)).join()}), H=vec4(${DEEPS.map(v => v.toFixed(1)).join()});
  for(int i=0;i<4;i++){ float S=W[i], tx=2.*S/${SUN}.; vec3 q=(uCM[i]*vec4(p+n*(tx*1.3+.004),1.)).xyz; if(max(abs(q.x),abs(q.y))>.965||abs(q.z)>.99) continue; q=q*.5+.5; vec2 cs=spin(); float bk=0., s=0., e=.5/H[i];
    for(int j=0;j<9;j++) bk+=1.-texture(uCas,vec4(q.xy+disc(j,9.,cs)*(.075/S*.5),float(i),q.z-e*(.22+tx*2.))); float w=max(mix(.009,.055,bk/9.)/S*.5,1.15/${SUN}.);
    for(int j=0;j<16;j++) s+=texture(uCas,vec4(q.xy+disc(j,16.,cs)*w,float(i),q.z-e*(.008+tx*1.2+w*S*1.2))); s/=16.; return i==3?mix(s,1.,smoothstep(.75,.965,max(abs(q.x*2.-1.),abs(q.y*2.-1.)))):s; }
  return 1.; }
float lampOpen(int l,vec3 q,float near){ vec3 a=abs(q); float f, m; vec2 t; if(a.x>=a.y&&a.x>=a.z){ f=q.x>0.?0.:1.; m=a.x; t=q.yz; } else if(a.y>=a.z){ f=q.y>0.?2.:3.; m=a.y; t=q.zx; } else { f=q.z>0.?4.:5.; m=a.z; t=q.xy; }
  if(m<near*1.02) return 1.; vec2 u=t/m*.48+.5, cs=spin(); float s=0., bk=0., k=${REACH}./(${REACH}.-near), L=float(l*6)+f, z0=k*(1.-near/(m-.02-m*.05)), w; for(int j=0;j<9;j++) bk+=1.-texture(uBulb,vec4(u+disc(j,9.,cs)*.016,L,z0)); w=mix(.0024,.013,bk/9.);
  float z=k*(1.-near/(m-.008-m*(.005+w*.8))); for(int j=0;j<18;j++) s+=texture(uBulb,vec4(u+disc(j,18.,cs)*w,L,z)); return s/18.; }
vec3 lampS=vec3(0); float lampG=0.;   /* what the lamps gleam like on something polished lampG well */
vec3 lamps(vec3 p,vec3 n,vec3 n0){ vec3 c=vec3(0), v=normalize(-p); lampS=vec3(0);
  for(int i=0;i<uQN;i++){ vec3 q=p-uQP[i].xyz; float d=dot(q,q); if(d>${REACH * REACH}.) continue; vec3 l=-q/sqrt(d+1e-4); float k=smoothstep(${REACH * REACH}.,${(REACH * REACH * .3).toFixed(1)},d)/(d+.55), a=max((dot(n,l)+.06)/1.06,0.), s=0.; if(a>0.) s=lampOpen(i,q+n0*(.012+.006*sqrt(d)),uQP[i].w); vec3 C=uQC[i].rgb*k; c+=C*(a*s+.075*(.55-.45*n.z)); if(lampG>0.&&s>0.) lampS+=C*s*step(0.,dot(n0,l))*pow(max(dot(n,normalize(v+l)),0.),lampG)*(.35+lampG*.012)*.35; }
  if(uSpP.w>0.){ vec3 q=p-uSpP.xyz; float d=length(q); q/=max(d,1e-3); float k=dot(q,uSpD); if(k>.93){ float s=1.; vec4 h=uSpM*vec4(p+n0*(.02+d*.002),1.); if(h.w>0.&&d>1.){ h.xyz=h.xyz/h.w*.5+.5; if(max(abs(h.x-.5),abs(h.y-.5))<.49&&h.z<1.){ s=0.; vec2 cs=spin(); for(int j=0;j<8;j++) s+=texture(uBulb,vec4(h.xy+disc(j,8.,cs)*.0032,${(LAMPS + 3) * 6}.,h.z-.00002-.0004/d)); s/=8.; } }
    c+=vec3(1.,.95,.82)*uSpP.w*s*(smoothstep(.988,.9992,k)+.10*smoothstep(.93,.995,k))/(1.+d*d/16000.)*(.06+.94*max(dot(n,-q),0.)); } }
  return c; }
`;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nz = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
/* draw(m, at, r): the renderer draws everything that can cast a shadow, with matrix m, if it's within r metres of at */
function create(gl) {
  const stack = (size, n) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.DEPTH_COMPONENT24, size, size, n); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v); return t; };
  const cas = stack(SUN, 4), bulb = stack(BULB, (LAMPS + 3) * 6 + 1), fb = gl.createFramebuffer(), CM = new Float32Array(64), QP = new Float32Array(LAMPS * 4), QC = new Float32Array(LAMPS * 4), slots = new Array(LAMPS).fill(null); let turn = 0, SpM = new Float32Array(16);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, cas, 0, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  const layer = (t, i, size) => { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, t, 0, i); gl.viewport(0, 0, size, size); gl.clear(gl.DEPTH_BUFFER_BIT); };
  const begin = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2, 2); }, end = () => { gl.disable(gl.POLYGON_OFFSET_FILL); };
  /* sun or moon in direction m; look: which way you face; cam: where you are in the world, so that the pictures move by whole dots */
  function sun(m, look, cam, down, draw) {
    begin(); const a = nz(cr([0, 0, 1], m)), b = cr(m, a), h = Math.hypot(look[0], look[1]) || 1;
    for (let i = 0; i < 4; i++) { const S = WIDE[i], D = DEEPS[i], f = S * [.55, .62, .66, .7][i], c = [look[0] / h * f, look[1] / h * f, down + 1], tx = 2 * S / SUN, w = [c[0] + cam[0], c[1] + cam[1], c[2] + cam[2]], snap = v => { const d = dot(v, w); return dot(v, c) - (d - Math.floor(d / tx) * tx); }, row = (v, k, o) => [v[0] * k, v[1] * k, v[2] * k, -o * k], x = row(a, 1 / S, snap(a)), y = row(b, 1 / S, snap(b)), z = row(m, -1 / D, dot(m, c)), M = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, x[3], y[3], z[3], 1]; CM.set(M, i * 16); layer(cas, i, SUN); draw(M, c, S * 1.45, i); }
    end();
  }
  /* the six pictures of one lamp, kept as number i */
  function cube(q, i, draw) {
      const N = q.near, F = REACH, A = (F + N) / (F - N), B = -2 * F * N / (F - N); for (let f = 0; f < 6; f++) { const ax = f >> 1, s = f & 1 ? -1 : 1, bx = (ax + 1) % 3, cx = (ax + 2) % 3, M = new Array(16).fill(0); M[bx * 4] = .96; M[cx * 4 + 1] = .96; M[ax * 4 + 2] = A * s; M[ax * 4 + 3] = s; for (let k = 0; k < 4; k++) M[12 + k] = -(M[k] * q.p[0] + M[4 + k] * q.p[1] + M[8 + k] * q.p[2]); M[14] += B; layer(bulb, i * 6 + f, BULB); draw(M, q.p, F, 9, { ax, s, key: q.key, own: q.own }); }
  }
  /* the boat's own lights: red, green and the chart lamp */
  function own(list, draw) { begin(); list.forEach((q, i) => q && cube(q, LAMPS + i, draw)); end(); }
  /* list: lamps nearest first, { key, p, c, near, still }. A lamp whose surroundings don't move is drawn again only now and then */
  function lamps(list, cam, all, draw) {
    begin(); const keep = list.slice(0, LAMPS), keys = new Set(keep.map(q => q.key)); for (let i = 0; i < LAMPS; i++) if (slots[i] && !keys.has(slots[i])) slots[i] = null; turn++; QP.fill(0); QC.fill(0); let n = 0;
    keep.forEach((q, r) => { let i = slots.indexOf(q.key), fresh = false; if (i < 0) { i = slots.indexOf(null); slots[i] = q.key; fresh = true; } QP.set([...q.p, q.near], i * 4); QC.set([...q.c, 0], i * 4); n = Math.max(n, i + 1); if (!(fresh || all || r < 4 || turn % 4 === i % 4)) return;
cube(q, i, draw); });
    end(); return n;
  }
  /* the searchlight at p, shining along d */
  function spot(p, d, draw) { begin(); const x = nz(cr(d, [0, 0, 1])), y = cr(x, d), N = 1, F = 500, t = 1 / Math.tan(.42), A = (F + N) / (F - N), B = -2 * F * N / (F - N), R = [x.map(v => v * t), y.map(v => v * t), d.map(v => v * A), d], M = []; for (let c = 0; c < 3; c++) for (let r = 0; r < 4; r++) M.push(R[r][c]); for (let r = 0; r < 4; r++) M.push(-dot(R[r], p) + (r === 2 ? B : 0)); SpM = new Float32Array(M); layer(bulb, (LAMPS + 3) * 6, BULB); draw(M, p, 500, 8); end(); }
  return { sun, lamps, spot, own, cas, bulb, CM, QP, QC, get SpM() { return SpM; } };
}
window.Shade = { GLSL, create, LAMPS, REACH };
})();
