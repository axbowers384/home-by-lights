/* materials.js: photographs of real wood, stone, slate and metal, laid over the shapes in fine.js, and the light in the wheelhouse,
   worked out ahead of time by tools/bake-house.js. Everything here arrives after the game has started: until it does, and if it never does,
   fine.js draws its own patterns instead. The photographs are from Poly Haven (polyhaven.com), CC0. */
(function () {
'use strict';
const HERE = document.currentScript && document.currentScript.src || document.baseURI, SIZE = matchMedia('(pointer: coarse)').matches ? 512 : 1024;   // phones get them at half size
/* the order matters: the shaders ask for these by number */
const NAMES = ['wood_table_worn', 'rough_wood', 'castle_wall_slates', 'worn_mossy_plasterwall', 'roof_slates_02', 'metal_plate_02', 'rock_face_03', 'green_metal_rust', 'aerial_grass_rock', 'low_tide_rocks', 'snow_02', 'cliff_side', 'wool'];
/* the average colour of each, in linear light: tools/pack-materials.py prints these */
const MEAN = [[0.0839, 0.0281, 0.0077], [0.1182, 0.1002, 0.0791], [0.1311, 0.11, 0.0742], [0.2376, 0.2168, 0.1782], [0.2118, 0.1833, 0.1419], [0.0858, 0.0643, 0.0458], [0.2114, 0.1337, 0.077], [0.0436, 0.0643, 0.0297], [0.0921, 0.0674, 0.0153], [0.1332, 0.1046, 0.0686], [0.2042, 0.2033, 0.2097], [0.2042, 0.0889, 0.0328], [0.194, 0.1816, 0.1669]];
/* faces: twelve photographed skins (models/faces, see tools/people), material 60 and up. The average colour of each one's cheeks and brow */
const FACES = [[0.845, 0.47, 0.296], [0.66, 0.38, 0.247], [0.703, 0.395, 0.248], [0.84, 0.448, 0.258], [0.609, 0.226, 0.104], [0.853, 0.527, 0.365], [0.729, 0.437, 0.295], [0.719, 0.433, 0.304], [0.143, 0.049, 0.022], [0.166, 0.044, 0.016], [0.144, 0.045, 0.023], [0.782, 0.386, 0.226]];
const ROOM = { lo: [-1.06, -3.26, 1.0], step: .04, n: [54, 53, 52] };
const url = f => new URL(f, HERE).href, get = f => fetch(url(f)).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r; });
const picture = f => get(f).then(r => r.blob()).then(b => createImageBitmap(b, { resizeWidth: SIZE, resizeHeight: SIZE, resizeQuality: 'high', imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));

/* fetches everything and hands it to the graphics card a picture at a time, so that nothing sticks. `state` says what's ready */
const THINGS = { crate: [['crate']], cans: [['jerrycan', -.16, 0, 0, .1], ['jerrycan', .18, .03, 0, -.25]], ring: [['ring']], pail: [['pail']], barrel: [['barrel']], longcrate: [['longcrate']], creelbasket: [['creelbasket']], docklamp: [['docklamp']], brasslamp: [['brasslamp']], glasses: [['glasses']], case: [['case']], notebook: [['notebook']] };   // which kind of thing (props.js) is made of which models: name, x, y, z, turned by
function load(gl, aniso) {
  const state = { colour: null, detail: null, room: null, ready: 0, lit: 0, skins: 0, faces: null, modelC: null, modelN: null, shapes: null }, A = gl.TEXTURE_2D_ARRAY, V = gl.TEXTURE_3D, wait = () => new Promise(r => setTimeout(r, 30));
  const sheet = (format, sharp) => { const t = gl.createTexture(); gl.bindTexture(A, t); gl.texStorage3D(A, Math.log2(SIZE) + 1, format, SIZE, SIZE, NAMES.length); const q = (k, v) => gl.texParameteri(A, k, v); q(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); q(gl.TEXTURE_MAG_FILTER, gl.LINEAR); q(gl.TEXTURE_WRAP_S, gl.REPEAT); q(gl.TEXTURE_WRAP_T, gl.REPEAT); if (aniso) gl.texParameterf(A, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(sharp, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); return t; };
  gl.activeTexture(gl.TEXTURE0 + 30); state.colour = sheet(gl.SRGB8_ALPHA8, 4); state.detail = sheet(gl.RGBA8, 2);
  { const t = state.room = gl.createTexture(), [a, b, c] = ROOM.n; gl.bindTexture(V, t); gl.texStorage3D(V, 1, gl.RGBA8, a, b, c); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(V, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(V, k, gl.CLAMP_TO_EDGE); }
  /* skins for the people's faces */
  const FW = SIZE, FH = SIZE * 3 / 4; { const t = state.faces = gl.createTexture(); gl.bindTexture(A, t); gl.texStorage3D(A, Math.log2(SIZE) + 1, gl.SRGB8_ALPHA8, FW, FH, FACES.length); gl.texParameteri(A, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(A, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(A, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (aniso) gl.texParameterf(A, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); }
  const faces = async () => { for (let i = 0; i < FACES.length; i++) { const img = await get(`models/faces/${i}.webp`).then(r => r.blob()).then(b => createImageBitmap(b, { resizeWidth: FW, resizeHeight: FH, resizeQuality: 'high', imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); gl.activeTexture(gl.TEXTURE0 + 30); gl.bindTexture(A, state.faces); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage3D(A, 0, 0, 0, i, FW, FH, 1, gl.RGBA, gl.UNSIGNED_BYTE, img); img.close(); await wait(); } gl.activeTexture(gl.TEXTURE0 + 30); gl.bindTexture(A, state.faces); gl.generateMipmap(A); state.skins = 1; };
  /* real models, each with its own small photographs. They replace the plain ones when they've all come */
  const MS = SIZE / 2, small = n => { const t = gl.createTexture(); gl.bindTexture(A, t); gl.texStorage3D(A, Math.log2(MS) + 1, n ? gl.RGBA8 : gl.SRGB8_ALPHA8, MS, MS, 16); gl.texParameteri(A, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(A, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t; }; state.modelC = small(0); state.modelN = small(1);
  const models = async () => {
    const [index, bin] = await Promise.all([get('models/pack.json').then(r => r.json()), get('models/pack.bin').then(r => r.arrayBuffer())]), names = Object.keys(index), shot = f => get(f).then(r => r.blob()).then(b => createImageBitmap(b, { resizeWidth: MS, resizeHeight: MS, resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
    for (const n of names) for (const [t, f] of [[state.modelC, ''], [state.modelN, '-n']]) { const img = await shot(`models/${n}${f}.webp`); gl.activeTexture(gl.TEXTURE0 + 30); gl.bindTexture(A, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage3D(A, 0, 0, 0, index[n].layer, MS, MS, 1, gl.RGBA, gl.UNSIGNED_BYTE, img); img.close(); await wait(); }
    for (const t of [state.modelC, state.modelN]) { gl.activeTexture(gl.TEXTURE0 + 30); gl.bindTexture(A, t); gl.generateMipmap(A); }
    const view = new DataView(bin), shapes = {}; for (const kind in THINGS) { let nv = 0, ni = 0; for (const [n] of THINGS[kind]) { nv += index[n].v; ni += index[n].i; } const vs = new Float32Array(nv * 12), ix = new Uint32Array(ni); let a = 0, b = 0; for (const [n, x = 0, y = 0, z = 0, turn = 0] of THINGS[kind]) { const q = index[n], c = Math.cos(turn), s = Math.sin(turn), k = q.r / 32767; for (let i = 0; i < q.v; i++) { const o = q.at + i * 16, g = j => view.getInt16(o + j * 2, true), h = j => view.getInt8(o + 12 + j) / 127; vs.set([x + k * (g(0) * c - g(1) * s), y + k * (g(0) * s + g(1) * c), z + k * g(2), h(0) * c - h(1) * s, h(0) * s + h(1) * c, h(2), 1, 1, 1, g(3) / 16383, g(4) / 16383, 40 + q.layer], (a + i) * 12); } for (let i = 0; i < q.i; i++) ix[b + i] = a + view.getUint16(q.at + q.v * 16 + i * 2, true); a += q.v; b += q.i; } shapes[kind] = { vs, ix }; } state.shapes = shapes;
  };
  (async () => {
    const put = (t, i, img) => { gl.activeTexture(gl.TEXTURE0 + 30); gl.bindTexture(A, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage3D(A, 0, 0, 0, i, SIZE, SIZE, 1, gl.RGBA, gl.UNSIGNED_BYTE, img); img.close && img.close(); };
    const jobs = NAMES.map(n => [picture(`materials/${n}.webp`), picture(`materials/${n}-n.webp`)]); for (const j of jobs.flat()) j.catch(() => {});
    for (let i = 0; i < NAMES.length; i++) { put(state.colour, i, await jobs[i][0]); await wait(); put(state.detail, i, await jobs[i][1]); await wait(); }
    for (const t of [state.colour, state.detail]) { gl.activeTexture(gl.TEXTURE0 + 30); gl.bindTexture(A, t); gl.generateMipmap(A); await wait(); } state.ready = 1; await models().catch(e => console.warn('Models not loaded, so the plain ones stay:', e.message)); await faces().catch(e => console.warn('Skins not loaded, so faces stay plain:', e.message));
  })().catch(e => { state.failed = 1; console.warn('Photographs not loaded, so the drawn patterns stay:', e.message); });
  get('light/house.bin').then(r => r.arrayBuffer()).then(b => { const [w, h, d] = ROOM.n, n = w * h * d, s = new Uint8Array(b); if (s.length !== n * 3) throw new Error('house.bin is the wrong size'); const o = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { o[i * 4] = s[i]; o[i * 4 + 1] = s[n + i]; o[i * 4 + 2] = s[2 * n + i]; o[i * 4 + 3] = 255; } gl.activeTexture(gl.TEXTURE0 + 30); gl.bindTexture(V, state.room); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage3D(V, 0, 0, 0, 0, w, h, d, gl.RGBA, gl.UNSIGNED_BYTE, o); state.lit = 1; }).catch(e => console.warn('Wheelhouse light not loaded:', e.message));
  return state;
}
const f3 = a => 'vec3(' + a.map(v => v.toFixed(4)).join() + ')';
/* the same few lines for every shader that uses them. shot() gives the colour beside its own average, so that a model keeps the colour it was given and takes only the grain */
const GLSL = `
const vec3 MEAN[${NAMES.length}]=vec3[](${MEAN.map(f3).join()});
uniform sampler2DArray uMatC, uMatN; uniform float uMats;
vec3 shot(float L,vec2 q,vec2 gx,vec2 gy){ return clamp(textureGrad(uMatC,vec3(q,L),gx,gy).rgb/MEAN[int(L)],0.,3.2); }
vec3 grey(vec3 c,float k){ return mix(vec3(dot(c,vec3(.3333))),c,k); }
/* lean the surface the way the photograph does, from how the pattern lies across the screen; gives back its roughness */
float lean(float L,vec2 q,vec2 gx,vec2 gy,vec3 px,vec3 py,float amt,inout vec3 n){ vec3 d=textureGrad(uMatN,vec3(q,L),gx,gy).rgb; vec2 s=(d.rg*2.-1.)*amt; vec3 a=cross(py,n), b=cross(n,px), T=a*gx.x+b*gy.x, B=a*gx.y+b*gy.y; float k=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20)); n=normalize(n+(T*s.x+B*s.y)*k); return d.b; }
/* the same, for a real model, from its own photograph */
uniform sampler2DArray uModC, uModN;
uniform sampler2DArray uFace; uniform float uSkins; const vec3 FACE[${FACES.length}]=vec3[](${FACES.map(f3).join()});
float leanM(float L,vec2 q,vec2 gx,vec2 gy,vec3 px,vec3 py,float amt,inout vec3 n){ vec3 d=textureGrad(uModN,vec3(q,L),gx,gy).rgb; vec2 s=(d.rg*2.-1.)*amt; vec3 a=cross(py,n), b=cross(n,px), T=a*gx.x+b*gy.x, B=a*gx.y+b*gy.y; float k=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20)); n=normalize(n+(T*s.x+B*s.y)*k); return d.b; }`;
const ROOM_GLSL = `
uniform mediump sampler3D uRoom; uniform float uLit3;
/* light in the wheelhouse: how much of the lamp, how much of the sky, how much comes back off the walls */
vec3 roomAt(vec3 p,vec3 n){ return texture(uRoom,(p+n*.034-${f3(ROOM.lo)})/(${f3(ROOM.n.map(v => v * ROOM.step))})).rgb; }`;
window.Materials = { load, GLSL, ROOM_GLSL, NAMES, FACES };
})();
