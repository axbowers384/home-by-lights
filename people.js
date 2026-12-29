/* people.js: the people in the full-detail picture. Their bodies and heads come from Blender Studio's free human models (CC0), dressed in cloth that was
   left to hang and fold by itself (tools/people). This puts one together from those pieces: a face of their own, hair, hat, colours. If the pieces
   can't be fetched, the people drawn in figures.js do instead. */
(() => {
'use strict';
const F = window.Figures, { lerp, clamp, step, unit, cross, dim, h3, noise, rnd, sow, scatter, sheet, hats, scarf, Blob, box, part, low } = F.kit, { Kit } = window.Models, { abs, min, max, sin, cos, exp, sqrt, floor, hypot, PI } = Math, TAU = PI * 2, plainPerson = F.person;
let P = null;   // the pieces
/* ---------- fetching and unpacking ---------- */
async function load(base) {
  if (P) return P; const get = f => fetch(new URL(f, base)).then(r => { if (!r.ok) throw new Error(r.status); return r; }), [J, raw] = await Promise.all([get('models/people.json').then(r => r.json()), get('models/people.bin').then(r => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())]);
  return P = { ...J, raw };
}
const got = new Map();
function piece(name) {
  if (got.has(name)) return got.get(name); const c = P.chunks[name]; if (!c) return null; let at = c.at; const n = c.v, k = 1 / P.scale;
  const short = (m, q) => { const a = new Int16Array(P.raw, at, m), o = new (q ? Float32Array : Int32Array)(m); at += m * 2; let s = 0; for (let i = 0; i < m; i++) { s += a[i]; o[i] = q ? s * q : s; } return o; }, byte = () => { const a = new Int8Array(P.raw, at, n), o = new Int8Array(n); at += n; let s = 0; for (let i = 0; i < n; i++) { s += a[i]; o[i] = s; } return o; };
  const x = [0, 1, 2].map(() => short(n, k)), d = c.d ? [0, 1, 2].map(() => short(n, k)) : null, uv = c.u ? [0, 1].map(() => short(n, 1 / 16000)) : null, f = short(c.i), a = byte(), b = byte(), ao = new Uint8Array(P.raw, at, n); at += n; const s = new Uint8Array(P.raw, at, n), N = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { let X = a[i] / 127, Y = b[i] / 127; const Z = 1 - abs(X) - abs(Y); if (Z < 0) { const t = X; X = (1 - abs(Y)) * (X < 0 ? -1 : 1); Y = (1 - abs(t)) * (Y < 0 ? -1 : 1); } const l = hypot(X, Y, Z); N[i * 3] = X / l; N[i * 3 + 1] = Y / l; N[i * 3 + 2] = Z / l; }
  const q = { n, x, d, uv, f, N, ao, s }; got.set(name, q); return q;
}
/* clothes, hands and boots, in this person's colours. look says what each sort of thing is: [colour, material] */
function put(k, name, look, dz = 0, fit = null) {
  const q = piece(name); if (!q) return false; const { x, N, f, ao, s, uv } = q, C = []; for (let i = 0; i < q.n; i++) { const [c, m] = look[s[i]] || look[0], a = .20 + .80 * (ao[i] / 255) ** 1.15; C.push([c[0] * a, c[1] * a, c[2] * a, m]); }
  const at = k.a.length;
  for (const i of f) k.a.push(x[0][i], x[1][i], x[2][i] + dz, N[i * 3], N[i * 3 + 1], N[i * 3 + 2], C[i][0], C[i][1], C[i][2], uv ? uv[0][i] : x[0][i] + x[1][i], uv ? uv[1][i] : x[2][i], C[i][3]);
  if (fit) for (let i = at, j = 0; i < k.a.length; i += 12, j++) fit(k.a, i, s[f[j]]); return true;
}
const SKIN = F.SKIN.map(c => [c[0] * .69, c[1] * .69, c[2] * .71]), WHITE = [.66, .66, .63], BLACK = [.022, .022, .026], BRASS = [.20, .135, .06];
/* cloth that's been out in the weather: never quite as bright as when it was new */
const worn = (c, k = .42, d = .50) => { const g = c[0] * .3 + c[1] * .55 + c[2] * .15; return c.map(v => lerp(v, g, k) * d); };

/* the photographed skins (materials.js), young to old: for light men and women, and dark. The colour is each picture's own average */
const FACES = [[0.845, 0.47, 0.296], [0.66, 0.38, 0.247], [0.703, 0.395, 0.248], [0.84, 0.448, 0.258], [0.609, 0.226, 0.104], [0.853, 0.527, 0.365], [0.729, 0.437, 0.295], [0.719, 0.433, 0.304], [0.143, 0.049, 0.022], [0.166, 0.044, 0.016], [0.144, 0.045, 0.023], [0.782, 0.386, 0.226]], FACE_FOR = { m: [[0, 1], [2, 2], [3, 4]], f: [[5, 5], [6, 6], [7, 11]], M: [[8, 8], [8, 8], [9, 9]], W: [[10, 10], [10, 10], [10, 10]] };

/* ---------- a head ---------- */
/* where things are on the two faces, the man's and then the woman's: the middle of the eye, the tip and foot of the nose, between the lips, the chin, the crown */
const AT = { ez: [1.654, 1.627], ex: [.0349, .0352], ey: [.1277, .1296], er: [.01262, .01275], tip: [1.623, 1.599], foot: [1.605, 1.581], lips: [1.5790, 1.5553], chin: [1.529, 1.506], top: [1.769, 1.741] };
function head(k, done, o, id, plain) {
  const q = piece('head'), fem = !!o.skirt || o.fem, n = q.n, R = i => h3(floor(id * 1000), i, 77) * 2 - 1, hair = o.hair || [.14, .085, .05], skin = SKIN[(o.skin || 0) % SKIN.length], old = hair[0] > .15 && hair[2] > .12 ? 1 : o.beard ? .55 : .12 + .15 * R(9), t = clamp((fem ? 1 : 0) + (fem ? -1 : 1) * (fem ? .02 + .07 * R(20) : .06 + .12 * R(20)), -.05, 1.06), L = {}; for (const w in AT) L[w] = lerp(AT[w][0], AT[w][1], t);
  const X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), bump = (a, w) => exp(-((a / w) ** 2));
  const wide = 1 + .022 * R(1), long_ = .045 * R(2) + .015 * old, noseW = .16 * R(3) + (fem ? -.05 : .06), noseL = .0035 * R(4) + .0015 * old, hump = .0022 * R(5) + (fem ? -.0008 : .0008), tipZ = -.0028 * R(6) - .0015 * old, jaw = .0040 * R(7) + (fem ? -.001 : .0012), chinY = .0038 * R(8), cheek = .0028 * R(10) - .0028 * old, brow = .0016 * R(11) + (fem ? -.0008 : .0010), lips = .16 * R(12) - .16 * old, earOut = .12 * R(13), crook = .0012 * R(14), eyeH = .0010 * R(15);
  for (let i = 0; i < n; i++) {
    let x = q.x[0][i] + q.d[0][i] * t, y = q.x[1][i] + q.d[1][i] * t, z = q.x[2][i] + q.d[2][i] * t; const s = x < 0 ? -1 : 1, a = abs(x), front = step(.07, .12, y), z0 = z;
    if (y > .13) { const w = bump(z - L.tip + .006, .015) * bump(a, .024); x += x * noseW * w + crook * w; y += noseL * bump(z - L.tip, .013) * bump(a, .013) + hump * bump(z - L.tip - .024, .011) * bump(a, .009); z += tipZ * bump(z - L.tip, .010) * bump(a, .014); }
    x += s * jaw * step(.028, .058, a) * step(L.lips + .035, L.lips - .008, z0) * step(L.chin - .035, L.chin - .005, z0) * step(-.01, .04, y);
    y += chinY * bump(z0 - L.chin - .014, .017) * bump(a, .024) * front + brow * bump(z0 - L.ez - .016, .008) * bump(a - .028, .024) * front;
    { const w = bump(a - .047, .017) * bump(z0 - L.lips - .026, .021) * step(.04, .08, y); x += s * cheek * w * .8; y += cheek * w * .7; }
    if (y > .13 && a < .032) z += (z0 - L.lips) * lips * bump(z0 - L.lips, .010) * bump(a, .022);
    if (y > L.ey - .002 && z0 > L.ez - .002 && z0 < L.ez + .016) { const u = (a - L.ex) / .0150; if (abs(u) < 1.2) z -= (.0031 + .0008 * R(18) + .0006 * old) * exp(-u * u * 1.6) * step(L.ez - .001, L.ez + .003, z0) * step(L.ez + .016, L.ez + .006, z0); }
    if (q.s[i]) x += s * max(0, a - .070) * earOut;
    if (z0 < L.ez) z -= (min(L.ez - z0, L.ez - L.chin)) * long_ * step(1.44, 1.50, z0); else if (y > .1) z += eyeH * bump(z0 - L.ez - .012, .006);
    x *= lerp(1, wide, step(1.46, 1.52, z0)); const tuck = step(1.548, 1.505, z0), r = hypot(x, y - .014), room = .058 + .030 * max(0, (y - .014) / r); if (tuck > 0 && r > room) { const f = lerp(1, room / r, tuck); x *= f; y = .014 + (y - .014) * f; }   // the shoulders, drawn in out of the way of the coat when the head turns
    X[i] = x; Y[i] = y; Z[i] = z;
  }
  const mouth = L.lips - (L.ez - L.lips) * long_, chin = L.chin - (L.ez - L.chin) * long_, foot = L.foot - (L.ez - L.foot) * long_ + tipZ * .4, tip = L.tip - (L.ez - L.tip) * long_ + tipZ, ez = L.ez, ex = L.ex * wide;
  /* skin's own unevenness, and lines where years have left them. h is how far out each spot stands */
  const N = new Float32Array(n * 3), norm = () => { N.fill(0); for (let i = 0; i < q.f.length; i += 3) { const a = q.f[i], b = q.f[i + 1], c = q.f[i + 2], e = X[b] - X[a], f = Y[b] - Y[a], g = Z[b] - Z[a], u = X[c] - X[a], v = Y[c] - Y[a], w = Z[c] - Z[a], A = f * w - g * v, B = g * u - e * w, C = e * v - f * u; for (const j of [a, b, c]) { N[j * 3] += A; N[j * 3 + 1] += B; N[j * 3 + 2] += C; } } for (let i = 0; i < n; i++) { const l = hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l; } }; norm();
  const fold = (a, z) => { const u = clamp((foot + .006 - z) / (foot + .006 - mouth + .008)), at = .0185 + .0155 * u; return step(0, .2, u) * step(1, .75, u) * bump(a - at, .0030); };
  for (let i = 0; i < n; i++) { const x = X[i], y = Y[i], z = Z[i], a = abs(x); let h = noise(x * 95, y * 95, z * 95) * .00022; if (y > .05) { h -= fold(a, z) * (.0004 + .0017 * old); if (old > .3) { if (z > ez + .030 && z < ez + .075) h -= old * .0007 * max(0, sin(z * 640 + x * x * 700 + noise(x * 30, 1, z * 30) * 1.7)) * step(.060, .03, a); const u = a - ex, v = z - ez; h -= old * .0010 * max(0, sin(Math.atan2(v, u) * 12)) * step(.0145, .019, u) * step(.036, .022, u) * step(.018, .006, abs(v)); h -= old * .0011 * bump(hypot(u * .75, v + .001) - .0158, .0016) * (v < -.004 ? 1 : 0); h -= old * .0008 * bump(a - .0065, .0016) * bump(z - ez - .018, .007); } } X[i] += N[i * 3] * h; Y[i] += N[i * 3 + 1] * h; Z[i] += N[i * 3 + 2] * h; } norm();
  /* the colour of it: blood in the cheeks, nose and ears, darker round the eyes, a shaven chin, the lips */
  const mix = (a, c, u) => [0, 1, 2].map(i => lerp(a[i], c[i], clamp(u))), rosy = [min(1, skin[0] * 1.10), skin[1] * .72, skin[2] * .68], shade = [skin[0] * .70, skin[1] * .60, skin[2] * .58], lip = [skin[0] * (fem ? .88 : .82), skin[1] * (fem ? .52 : .62), skin[2] * (fem ? .54 : .64)], out = .45 + .35 * abs(R(16));
  const lipAt = (x, z) => { const w = .0262 + .0010 * R(17), u = clamp(abs(x) / w), d = z - mouth - .0012 * u * u * 2, up = (.0072 + .0010 * R(12)) * (1 - u * u) ** .7 * (1 - .15 * bump(x, .0035)), dn = (.0088 + .0012 * R(12)) * (1 - u * u) ** .6; return u >= 1 ? 0 : d > 0 ? step(up * 1.10, up * .74, d) : step(dn * 1.12, dn * .72, -d); };
  /* the rim of each eye: how far the lids stand open in every direction from its middle */
  const er = L.er, ey = L.ey, NR = 48, rims = [-1, 1].map(s => { const r = new Float32Array(NR).fill(9), P = Array(NR).fill(null); for (let i = 0; i < n; i++) { const u = (X[i] - s * ex) * s, v = Z[i] - ez, d = hypot(u, v); if (d > .019 || d < .001 || Y[i] < ey - .001) continue; const j = floor((Math.atan2(v, u) + PI) / TAU * NR) % NR; if (d < r[j]) { r[j] = d; P[j] = i; } } for (let g = 0; g < 2; g++) for (let j = 0; j < NR; j++) if (r[j] === 9) { const a = r[(j + 1) % NR], b = r[(j + NR - 1) % NR]; r[j] = min(a, b); } return { r, P }; });
  const rimAt = (s, u, v) => { const j = (Math.atan2(v, u) + PI) / TAU * NR - .5, a = (floor(j) + NR) % NR, r = rims[s < 0 ? 0 : 1].r; return lerp(r[a], r[(a + 1) % NR], j - floor(j)); };
  const dark = (o.skin || 0) % SKIN.length === 3, layer = FACE_FOR[dark ? fem ? 'W' : 'M' : fem ? 'f' : 'm'][old > .9 ? 2 : old > .4 || R(21) > .1 ? 1 : 0][+(R(22) > 0)], mean = FACES[layer], M = 60 + layer, own = mean.map((v, i) => { const g = (skin[0] + skin[1] + skin[2]) / (mean[0] + mean[1] + mean[2]); return lerp(v * g, skin[i], .5) / v; });
  const U = q.x[0].map((x, i) => Math.atan2(x, q.x[1][i] - .03)).map(a => .5 + .5 * Math.sign(a) * (1 - max(0, 1 - abs(a) / PI) ** 1.7)), W = q.x[2].map(z => (z - 1.44) / .332);
  const C = []; for (let i = 0; i < n; i++) {
    const x = X[i], y = Y[i], z = Z[i], a = abs(x), blot = noise(x * 70, y * 70, z * 70), s = x < 0 ? -1 : 1; let c = skin;
    if (q.s[i]) c = mix(c, rosy, .30); else if (y > .04) {
      c = mix(skin, rosy, out * .42 * bump(a - .042, .018) * bump(z - lerp(foot, ez, .36), .016) + .32 * bump(a, .015) * bump(z - tip, .011) + .22 * bump(z - chin - .010, .010) * bump(a, .018) + .10 * blot); const u = a - ex, v = z - ez, d = hypot(u, v), r = rimAt(s, u * 1, v);
      c = mix(c, shade, .16 * bump(u, .018) * bump(v + .002, .012) + fold(a, z) * .06); if (d < .020 && y > ey) { c = mix(c, [skin[0] * .92, skin[1] * .52, skin[2] * .50], .55 * step(r + .0016, r + .0001, d)); if (v > 0) c = dim(c, 1 - (fem ? .62 : .38) * step(r + .0020, r + .0002, d)); }
      if (!fem && !o.beard) { const st = step(.070, .092, y) * step(foot + .002, foot - .006, z + a * .22) * step(chin - .022, chin - .006, z); c = mix(c, dim(mix(skin, hair, .45), .72), st * (.20 + .10 * blot)); }
      if (y > .12) c = mix(c, dim(lip, .94 + .10 * noise(x * 900, 1, z * 120)), .22 * lipAt(x, z));
    }
    c = dim(c, .16 + .84 * (q.ao[i] / 255) ** 1.05); C.push(c.map((v, j) => v / skin[j] * own[j]));
  }
  const V = [], T = []; for (let i = 0; i < n; i++) V.push({ p: [X[i], Y[i], Z[i]], n: [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]], c: C[i], m: M });
  for (let i = 0; i < q.f.length; i += 3) { const a = V[q.f[i]], b = V[q.f[i + 1]], c = V[q.f[i + 2]]; const us = [0, 1, 2].map(j => U[q.f[i + j]]), split = max(...us) - min(...us) > .5; [a, b, c].forEach((w, j) => k.v(w.p, w.n, w.c, split && us[j] < .5 ? us[j] + 1 : us[j], W[q.f[i + j]], M)); T.push([a, b, c]); }
  /* eyes: a ball behind the lids, material 28, whose u and v run across it from the middle of the iris */
  const iris = [[.10, .060, .030], [.075, .115, .150], [.085, .105, .055], [.050, .032, .020]][o.skin === 3 || o.skin === 1 ? 3 * (R(7) > -.4) : floor(h3(floor(id * 1000), 8, 77) * 3)];
  for (const s of [-1, 1]) {
    const m = 14, look = [-.0006, -.0004], G = (i, j) => { const u = (i / m * 2 - 1) * .0121, v = (j / m * 2 - 1) * .0092, d = sqrt(max(er * er - u * u - v * v, 1e-8)); return [[s * (ex + u), ey + d, ez + v], unit([s * u, d, v]), s * (u - look[0]) / .0069, (v - look[1]) / .0069]; };
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const g = G(i + a, j + b); k.v(g[0], g[1], iris, g[2], g[3], 28); }
    k.ball([s * (ex - .0118), ey + .0062, ez - .0012], .0019, [skin[0] * 1.0, skin[1] * .60, skin[2] * .56], 21, 6);
    /* lashes, from the edge of the lid */
    const lash = dim(old > .9 ? [.12, .11, .10] : hair, .22), nn = [0, .8, .6]; for (const up of [1, -1]) for (let i = 0; i < (up > 0 ? 40 : 20); i++) { const f = (i + .5) / (up > 0 ? 40 : 20), an = up > 0 ? lerp(2.75, .25, f) : -lerp(2.6, .35, f), r = rimAt(s, cos(an), sin(an)) + .0003, u = cos(an) * r, v = sin(an) * r, d = sqrt(max(1e-8, er * er - u * u - v * v)), p = [s * (ex + u), ey + d + .0011, ez + v], l = (up > 0 ? fem ? .0066 : .0042 : fem ? .0026 : .0018) * (.65 + .5 * f), e = [p[0] + s * (f - .35) * l * .8, p[1] + l * .85, p[2] + up * l * (up > 0 ? .42 : .5)]; k.v([p[0] - .00026, p[1], p[2]], nn, lash, 0, 0, 16); k.v([p[0] + .00026, p[1], p[2]], nn, lash, 0, 0, 16); k.v(e, nn, lash, 0, 0, 16); }
  }
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) k.v([a * .027, .113, mouth + b * .007], [0, 1, 0], [.018, .006, .005], 0, 0, 16);   // the dark between the lips
  /* the front of the face at (x, z), for whatever grows there */
  const cell = .004, bins = new Map(); T.forEach((w, i) => { if (w[0].p[1] < .05 || w[0].n[1] < -.2) return; const xs = w.map(e => e.p[0]), zs = w.map(e => e.p[2]); for (let a = floor(min(...xs) / cell); a <= floor(max(...xs) / cell); a++) for (let b = floor(min(...zs) / cell); b <= floor(max(...zs) / cell); b++) { const e = a * 4096 + b; if (!bins.has(e)) bins.set(e, []); bins.get(e).push(i); } });
  const face = (x, z) => { let best = null; for (const i of bins.get(floor(x / cell) * 4096 + floor(z / cell)) || []) { const [a, b, c] = T[i], e = (b.p[2] - c.p[2]) * (a.p[0] - c.p[0]) + (c.p[0] - b.p[0]) * (a.p[2] - c.p[2]); if (abs(e) < 1e-12) continue; const u = ((b.p[2] - c.p[2]) * (x - c.p[0]) + (c.p[0] - b.p[0]) * (z - c.p[2])) / e, v = ((c.p[2] - a.p[2]) * (x - c.p[0]) + (a.p[0] - c.p[0]) * (z - c.p[2])) / e, w = 1 - u - v; if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue; const y = u * a.p[1] + v * b.p[1] + w * c.p[1]; if (!best || y > best[0]) best = [y, [0, 1, 2].map(j => u * a.n[j] + v * b.n[j] + w * c.n[j])]; } return best; };
  sow(31 + floor(id * 100)); const some = plain ? .36 : 1, thick = plain ? 1.7 : 1, grey = dim(mix(hair, WHITE, old > .9 ? .15 : 0), old > .9 ? .72 : dark ? .30 : .72);
  const lock = (p, N, d, l, w, col, tuck = .10) => { const S = unit(cross(d, N)), t = .65 + .7 * rnd(), mid = [0, 1, 2].map(i => p[i] + d[i] * l * .55 + N[i] * l * .06), end = [0, 1, 2].map(i => p[i] + d[i] * l - N[i] * l * tuck), n2 = unit([0, 1, 2].map(i => N[i] + S[i] * (rnd() - .5) * .9)); w *= thick; const Q = (q, e, u) => k.v([0, 1, 2].map(i => q[i] + S[i] * e * w), n2, dim(col, t * (u ? 1.15 : .8)), u, e, 19); Q(p, -1, 0); Q(p, 1, 0); Q(mid, .8, .5); Q(p, -1, 0); Q(mid, .8, .5); Q(mid, -.8, .5); Q(mid, -.8, .5); Q(mid, .8, .5); Q(end, 0, 1); };
  /* brows */
  for (const e of [-1, 1]) for (let i = 0; i < (fem ? 150 : 280); i++) { const u = rnd(), x = e * (.0140 + u * .037), th = (fem ? .0020 : .0036) * (1 - u * .65), z = ez + .0195 + eyeH * 2 + sin(min(1, u * 1.15) * PI * .78) * .0052 - u * .0022 - .0034 * max(0, 1 - u / .35) + (rnd() - .5) * 2 * th, g = face(x, z); if (g) lock([x, g[0] - .0004, z], unit(g[1]), unit([e * (.55 + u * .7), .10 - u * .3, .75 - u * 1.05]), .0074 + rnd() * .003, .00036, mix(dim(grey, .9), skin, .22)); }
  /* the hair: a cap grown out from the scalp, then strand over strand on top of it. line says how high over the eyes it starts, going round from the front (0) to the nape (pi) */
  const wool = o.hat === 'wool', deep = .006 * R(23), edge = a => ez + .031 + .003 * R(25) + (sin(a) - 1) * (.022 + deep), under = p => wool ? step(-.007, .006, p[2] - edge(Math.atan2((p[1] - .0465) / .105, p[0] / .0835))) : 0;   // a knitted cap's edge, and what it covers
  const hatted = !!o.hat, cy = lerp(.045, .040, t), line = a => a < .55 ? lerp(.066, .060, a / .55) + (fem ? -.004 : .004 * sin(a / .55 * PI)) : a < 1.12 ? lerp(.060, .030, (a - .55) / .57) : a < 1.42 ? lerp(.030, fem ? -.012 : -.018, (a - 1.12) / .30) : a < 1.85 ? lerp(fem ? -.012 : -.018, .012, (a - 1.42) / .12 > 1 ? 1 : (a - 1.42) / .12) - (a > 1.62 ? (a - 1.62) * .10 : 0) : lerp(-.012, fem ? -.062 : -.058, (a - 1.85) / 1.29), over = p => p[2] - ez - line(abs(Math.atan2(p[0], p[1] - cy))) - .0025 * noise(p[0] * 160, p[1] * 160, 3), len = fem ? .013 : o.long ? .012 : .0085;
  const G = [], shell = V.map((w, i) => { if (q.s[i]) return null; const h = over(w.p); if (h < -.004) return null; const e = clamp((h + .004) / .020), a = Math.atan2(w.p[0], w.p[1] - cy), wave = noise(w.p[0] * 34, w.p[1] * 34, w.p[2] * 14) * .0022 + sin(a * 40 + noise(w.p[0] * 30, w.p[1] * 30, w.p[2] * 12) * 5) * .0009, l = (len * e ** .6 + wave * e) * (hatted && w.p[2] > ez + .055 ? .45 : 1) * (1 - .9 * under(w.p)); return { p: w.p.map((v, j) => v + w.n[j] * l), n: w.n, c: dim(grey, .50 + .30 * e), m: 22 }; });
  for (const [a, b, c] of (() => { const r = []; for (let i = 0; i < q.f.length; i += 3) { const A = shell[q.f[i]], B = shell[q.f[i + 1]], D = shell[q.f[i + 2]]; if (A && B && D) r.push([A, B, D]); } return r; })()) { const nn = unit(cross([0, 1, 2].map(i => b.p[i] - a.p[i]), [0, 1, 2].map(i => c.p[i] - a.p[i]))); for (const w of [a, b, c]) k.v(w.p, unit([0, 1, 2].map(i => w.n[i] * .6 + nn[i] * .4)), w.c, 0, 0, 22); G.push([a, b, c]); }
  let bun = null; if (o.bun) { bun = [0, cy - .118, ez - .010]; const b = new Blob().egg(bun, [.041, .034, .038], dim(grey, .7), 22, .012); b.push = (x, y, z) => sin(hypot(x, z - bun[2]) * 330 + Math.atan2(z - bun[2], x) * 2) * .0016; G.push(...b.skin(k, .0062)); }
  scatter(G, 7000 * some, (p, N) => {
    if (hatted && p[2] > ez + .062 || under(p) > .7) return; if (bun && p[1] < bun[1] + .02) { const e = unit(cross([0, -1, 0], N)); return lock(p, N, unit([e[0], e[1], e[2] + .1]), .026, .0010, grey); }
    const h = over(p), y = p[1] - cy, d = fem ? unit([-p[0] * 3, -1, p[2] > ez - .02 ? -.30 : .30]) : p[2] > ez + .072 ? unit([p[0] * 5 + .25, -.45, .20]) : unit([p[0] * .5, -.50 - max(0, y) * 4, -1]), l = fem ? .028 : h < .02 ? .010 : .021, a = d[0] * N[0] + d[1] * N[1] + d[2] * N[2]; lock(p, N, unit([0, 1, 2].map(i => d[i] - N[i] * (a - .03) + (rnd() - .5) * .16)), l * (.7 + .5 * rnd()), .00095, dim(grey, .85), fem ? .34 : .20);
  });
  if (o.beard) scatter(T, 19000 * some, (p, N) => { const z = p[2], a = abs(p[0]), y = p[1]; if (y < .045 || z > ez - .022 || z < chin - .010 || a > .074) return; const edge = mouth + .012 + max(0, a - .032) * 1.05, tash = z > mouth + .0075 && z < foot - .001 - a * .22 && a < .034 && y > .12, lipz = a < .025 && z > mouth - .0105 && z < mouth + .0080 && y > .12; if (lipz || !tash && z > edge) return; const d = tash ? unit([Math.sign(p[0]) * 1.1, .25, -.55]) : unit([p[0] * 5, .28, -1]), l = tash ? .013 : lerp(.013, .029, step(mouth + .015, chin + .004, z)); lock(p, N, unit([0, 1, 2].map(i => d[i] + N[i] * .28 + (rnd() - .5) * .55)), l, .00060, dim(mix(grey, WHITE, rnd() * .25), .62)); });
  /* hats were made for a rounder head, so they're let out a little and set on this one */
  const s0 = k.a.length, felt = worn(o.hatCol || o.coat, .45, .52);
  if (o.hat === 'wool') {   // a knitted cap, close to the skull, with the edge turned up
    const cyy = .0465, top = L.top + .017 + .007 * max(0, R(24)), at = (a, t) => { const e = edge(a), g = noise(cos(a) * 3 + 5, sin(a) * 3, t * 5 + id) * .0035; let r, z; if (t < .16) { r = 1.075 + .035 * sin(t / .16 * PI); z = e + t / .16 * .034; if (t < .02) r -= .03; } else { const u = (t - .16) / .84, v = u * PI / 2; r = (cos(v) ** .74) * 1.062; z = lerp(e + .032, top, sin(v) ** 1.05); if (u < .06) r += .02 * (1 - u / .06); } r += g * 8 * (t > .16 ? sin(min(1, t) * PI) : .3) + .010 * sin(a * 46) * (t < .16 ? 1 : .55 * (1 - t)); return [cos(a) * .0835 * r, cyy + sin(a) * .1050 * r - .010 * t * t, z]; };
    sheet(k, (a, t) => at(a, t), 184, 40, felt, 25, (a, t) => [a * .096, t * .19]);
  } else if (o.hat) { hats(k, o, o.hat, o.hat === 'veil' ? o.hatCol || o.coat : felt, 0); const veil = o.hat === 'veil', hy = veil ? cy + .003 : .0475, hz = L.top - 1.757 - .002, fx = veil ? 1.10 : .905, fy = veil ? 1.115 : 1.045; for (let i = s0; i < k.a.length; i += 12) { k.a[i] *= fx; k.a[i + 1] = (k.a[i + 1] + (veil ? .012 : .006)) * fy + hy; k.a[i + 2] += hz; if (o.hat === 'sou') k.a[i + 11] = 16; } }
  done();
}

/* ---------- the whole person: the same description as person() in props.js ---------- */
function person(o, sat) {
  if (!P || !P.chunks.head) return plainPerson(o, sat);
  const fem = !!o.skirt, x = fem ? 'f' : 'm', dz = sat ? -low : 0, S = P.joints[x], coat = worn(o.coat || [.035, .05, .10]), legs = worn(o.legs || BLACK), skin = SKIN[(o.skin || 0) % SKIN.length], id = o.face || ((o.coat || [.035])[0] * 91 + (o.skin || 0) * 7 + (o.tall || 1) * 31) % 10, H = o.tall || 1;
  const look = [[coat, 16], [legs, 16], o.glove ? [worn(o.glove), 16] : [skin, 21], [[[.30, .30, .30], [.16, .15, .15], [.42, .36, .30]][floor(id * 3) % 3], 52], [worn(o.skirt || coat), 16], [BRASS, 4]], has = n => !!P.chunks[n];
  const l = o.left === 'up' ? 'Up' : o.left === 'hold' ? 'Hold' : '', r = o.right === 'up' ? 'Up' : o.right === 'hold' ? 'Hold' : '';
  let trunk; if (sat) trunk = fem ? (l || r) === 'Hold' ? 'fSitHold' : 'fSitLap' : l === 'Up' ? 'mSitFid' : r === 'Up' ? 'mSitUp' : r === 'Hold' ? 'mSitHold' : 'mSitLap'; else if (fem) trunk = r === 'Up' ? 'fUp' : r === 'Hold' ? 'fHold' : 'fDown'; else trunk = l === 'Up' ? 'mLongFid' : r === 'Hold' ? 'mLongHold' : r === 'Up' ? o.short ? 'mShortUp' : 'mLongUp' : o.short ? 'mShortDown' : 'mLongDown';
  if (!has(trunk)) trunk = sat ? x + 'SitLap' : fem ? 'fHold' : 'mLongUp';
  const body = part('body', (k, done) => { put(k, trunk, look, dz, sat || fem ? null : (a, i, sort) => { if (sort === 1) { a[i] *= .86; a[i + 1] *= .84; } }); if (fem) put(k, sat ? 'fSitSkirt' : 'fSkirt', look, dz); if (sat) { if (!fem) put(k, 'mSitLegs', look, dz); put(k, x + 'SitBoots', look, dz); } if (o.scarf) { const a = k.a.length; scarf(k, worn(o.scarf, .40, .55), 0); for (let i = a; i < k.a.length; i += 12) { k.a[i] *= 1.13; k.a[i + 1] = k.a[i + 1] * 1.13 + .018; k.a[i + 2] += dz + (fem ? -.004 : .020); } } if (o.wear) o.wear(k); done(); }, [0, 0, 0]);
  const arm = (nm, s, p) => part(nm, k => { const e = s > 0 ? 'R' : 'L', w = p || (sat ? 'SitLap' : 'Down'), a = sat && p === 'Up' && has(x + 'SitUp' + e) ? 'SitUp' : w; put(k, has(x + a + e) ? x + a + e : x + (e === 'R' ? 'UpR' : 'DownL'), look, dz); }, [S[s > 0 ? 0 : 1][0], S[s > 0 ? 0 : 1][1], S[0][2] + dz]);
  /* the trousers are drawn in where the coat covers them, so that they stay inside it on the move */
  const slim = (hx, hem) => (a, i) => { const f = lerp(1, .76, step(hem - .01, hem + .07, a[i + 2])); a[i] = hx + (a[i] - hx) * f; a[i + 1] *= f; };
  const out = [body, arm('armL', -1, l), arm('armR', 1, r), part('head', (k, done) => { const a = k.a.length; head(k, done, o, id, o.plain); for (let i = a + 2; i < k.a.length; i += 12) k.a[i] += dz; }, [0, 0, 1.47 + dz])];
  if (!sat) for (const s of [-1, 1]) { const e = s < 0 ? 'L' : 'R', hx = s * .088; if (!fem) { out.push(part('thigh' + e, k => put(k, 'mthigh' + e, look, 0, slim(hx, o.short && trunk.startsWith('mShort') ? .80 : .52)), [hx, 0, S[2][2]])); out.push(part('shin' + e, k => put(k, 'mshin' + e, look), [hx, 0, S[4][2]])); } out.push(part('boot' + e, k => put(k, 'boot' + e, look), [hx, 0, .085])); }
  if (o.extra) { const k = new Kit(); o.extra(k); if (sat) for (let i = 2; i < k.a.length; i += 12) k.a[i] -= low; out.push({ name: 'extra', data: k.data, at: [0, 0, 0] }); }
  if (H !== 1) for (const q of out) { const w = .5 + H * .5; for (let i = 0; i < q.data.length; i += 12) { q.data[i] *= w; q.data[i + 1] *= w; q.data[i + 2] *= H; } q.at = [q.at[0] * w, q.at[1] * w, q.at[2] * H]; } return out;
}
F.person = person; F.load = load;
})();
