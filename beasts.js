/* beasts.js: the wild animals that come close enough to be looked at, for the full-detail picture. They're made the same way as the animals in figures.js, and they stand in for the plainer ones in wild.js,
   with the same names, sizes and parts. +y is the way they face. */
(function () {
'use strict';
const { Kit } = window.Models, F = window.Figures, { lerp, clamp, step, unit, cross, dim, h3, noise, rnd, sow, scatter, sheet, fur, feather, Blob, part } = F.kit, { sin, cos, abs, max, min, floor, hypot, sqrt, PI } = Math, TAU = PI * 2;
const mix = (a, b, t) => [0, 1, 2].map(i => lerp(a[i], b[i], clamp(t))), INK = [.012, .011, .011];
/* a round eye looking along f: a coloured ring, a wide pupil, and a dark rim */
function eye(k, c, f, r, iris, pupil = .55) {
  const u = unit(cross([0, 0, 1], f)), w = cross(f, u), at = (a, q, lift) => { const X = cos(a) * sin(q) * r, Y = sin(a) * sin(q) * r, d = cos(q) * r + lift; return [0, 1, 2].map(i => c[i] + f[i] * d + u[i] * X + w[i] * Y); };
  sheet(k, (a, t) => at(a, t * 1.45, 0), 24, 8, (a, t) => t < pupil ? INK : t > .86 ? INK : dim(iris, .8 + .4 * h3(floor(a * 9), 3, 3)), 24);
}
const hair = (k, a, b, r, c) => k.rod(a, b, r, c, 0, 3, r * .3);

const K = F.KINDS;
/* a short-eared owl: buff, streaked down the breast, barred over the back, with a pale face and black round the eyes */
K.wowl = () => {
  const BUFF = [.30, .205, .105], PALE = [.46, .385, .27], DK = [.060, .038, .020], MID = [.155, .096, .048];
  return [part('body', (k, done) => {
    const b = new Blob(); b.egg([0, -.010, .140], [.074, .070, .108], BUFF, 20, .03, -.12).egg([0, .000, .215], [.066, .062, .066], BUFF, 20, .05).limb([0, -.055, .075], [0, -.095, -.005], .040, .016, MID, 20, .03);
    for (const s of [-1, 1]) b.limb([s * .030, .010, .060], [s * .033, .022, .012], .024, .015, PALE, 20, .02);
    const T = b.skin(k, .0085); done(); sow(61);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = (i < 3 ? (i - 1) * .55 : PI) + s * .12, c = [s * .033, .024, .008], m = [c[0] + sin(a) * .020, c[1] + cos(a) * .020, .012], e = [c[0] + sin(a) * .034, c[1] + cos(a) * .034, -.006]; k.rod(c, m, .0068, PALE, 20, 6, .0055); k.rod(m, e, .0042, INK, 24, 6, .0008); }
    scatter(T, 2300, (p, n) => { if (p[2] < .025) return; const front = step(-.01, .035, p[1] + .1 * (p[2] - .14)), col = mix(mix(MID, BUFF, .3 + .6 * rnd()), PALE, front * (.55 + .4 * rnd())), L = lerp(.030, .021, front) * (.8 + .4 * rnd()), d = [p[0] * .3, front > .5 ? -.12 : -.75, -1], w = lerp(.0098, .0082, front);
      feather(k, p, n, d, L, w, col, .10); if (rnd() < (front > .5 ? .62 * step(.05, .17, p[2]) : .8)) feather(k, p.map((v, i) => v + n[i] * .0016), n, d, L * (front > .5 ? 1.02 : .72), w * (front > .5 ? .30 : .52), dim(DK, .8 + .7 * rnd()), .12); });
    /* the folded wings, in rows, with the long flight feathers barred and crossed over the tail */
    for (const s of [-1, 1]) for (let r = 0; r < 6; r++) for (let i = 0; i < 12; i++) {
      const t = i / 11, z = .238 - r * .021 - t * .060 + rnd() * .004, y = .040 - t * .092 - r * .003, x = s * (.060 + .020 * sin(clamp(t * .9 + .18) * PI) + .0035 + r * .0012) * (1 - .30 * t * t), n = unit([s * (1 - t * .55), .22 - t * 1.0, .20]), L = .040 + r * .0135, w = .0118 + r * .0006, d = [-s * (.10 + .25 * t), -.42, -1], c = mix(MID, BUFF, .10 + .5 * rnd());
      feather(k, [x, y, z], n, d, L, w, c, .05); const up = n.map(v => v * .0042), a = d[0] * n[0] + d[1] * n[1] + d[2] * n[2], D = unit([0, 1, 2].map(j => d[j] - n[j] * a)); for (let q = 1; q < (r > 2 ? 4 : 2); q++) feather(k, [0, 1, 2].map(j => [x, y, z][j] + up[j] + D[j] * L * (q * .24)), n, d, L * .13, w * .80, dim(DK, .9 + .5 * rnd()), .05);
      if (r < 4 && rnd() < .4) feather(k, [0, 1, 2].map(j => [x, y, z][j] + up[j] * 1.3 + D[j] * L * .62), n, d, L * .22, w * .42, PALE, .05);
    }
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const c = mix(MID, DK, .35 + .1 * i), p = [s * (.056 - i * .006), -.052 - i * .004, .098 - i * .004]; feather(k, p, unit([s * .7, -1, .15]), [-s * (.32 + i * .03), -.38, -1], .128 - i * .005, .0125, c, .04); }
    for (let i = -3; i <= 3; i++) for (let q = 0; q < 4; q++) feather(k, [i * .0085, -.092 - q * .006, .030 - q * .019], unit([i * .08, -1, .35]), [i * .10, -.40, -1], q ? .017 : .080, q ? .0085 : .0125, q ? DK : BUFF, .03);
  }, [0, 0, 0]), part('head', (k, done) => {
    const b = new Blob(), ez = .322, E = [-1, 1].map(s => [s * .0235, .0455, ez]);
    b.egg([0, -.002, .318], [.066, .058, .056], BUFF, 20, .02).egg([0, .000, .268], [.060, .056, .034], BUFF, 20, .03); for (const s of [-1, 1]) b.cut([s * .030, .074, ez], [.030, .020, .034], .012); b.limb([0, .040, ez + .012], [0, .058, ez - .010], .0085, .0065, PALE, 20, .012);
    const T = b.skin(k, .0062); for (const [i, s] of [[0, -1], [1, 1]]) eye(k, [E[i][0], E[i][1], ez], unit([s * .24, 1, .02]), .0135, [.80, .50, .035], .50);
    k.path([[0, .060, ez - .004], [0, .070, ez - .012], [0, .0705, ez - .022], [0, .0655, ez - .030]].map((p, i) => p), .0056, INK, 24, 7); done(); sow(67);
    scatter(T, 3000, (p, n) => {
      const s = p[0] < 0 ? -1 : 1, X = p[0] - s * .0235, Z = p[2] - ez, d = hypot(X, Z), disc = p[1] > .012 && hypot((abs(p[0]) - .024) * .92, Z * .88) < .037;
      if (p[1] > .02 && d < .0125) return; if (!disc) { const back = step(.02, -.03, p[1]), L = .017 * (.8 + .4 * rnd()), D = p[2] < .285 ? [p[0], -.1, -1] : [p[0] * 6, -1, -.35]; feather(k, p, n, D, L, .0055, mix(mix(MID, BUFF, .2 + .8 * rnd()), PALE, (1 - back) * .3), .14); if (rnd() < .6) feather(k, p.map((v, i) => v + n[i] * .0014), n, D, L * .9, .0021, DK, .16); return; }
      const c = d < .021 ? mix(INK, DK, rnd() * .8) : mix(PALE, BUFF, .15 + .5 * rnd()), inner = abs(p[0]) < .012; feather(k, p, n, inner ? [p[0] * 9, .3, Z > 0 ? 1 : -1] : [X, 0, Z], (.0135) * (.7 + .5 * rnd()), .0023, inner && d > .017 ? PALE : c, .20);
    });
    /* the ruff round the face, and the two small tufts that give it its name */
    for (const s of [-1, 1]) { for (let i = 0; i < 70; i++) { const a = -1.75 + i / 69 * 3.5, p = [s * (.024 + cos(a) * .0385), .030 - .012 * abs(cos(a)), ez + sin(a) * .0410]; feather(k, p, unit([s * cos(a) * .5, 1, sin(a) * .5]), [s * cos(a), -.55, sin(a)], .0105, .0028, i % 3 ? mix(PALE, BUFF, rnd()) : DK, .22); } for (let i = 0; i < 5; i++) feather(k, [s * (.014 + i * .0022), .028 - i * .002, ez + .050], unit([0, 1, .4]), [s * .22, -.18, 1], .019 - abs(i - 2) * .003, .0028, i % 2 ? DK : BUFF, .10); }
  }, [0, 0, .29])];
};

/* an otter on its back foot in the water: long, flat-headed, and wet through */
K.wotter = () => {
  const B = [.040, .025, .016], P = [.16, .115, .075], N = [.020, .015, .014];
  return [part('body', (k, done) => {
    const b = new Blob(); b.limb([0, -.02, -.012], [0, -.22, -.022], .082, .078, B, 19, .05).limb([0, -.02, -.012], [0, .17, .008], .080, .060, B, 19, .05).limb([0, .16, .004], [0, .27, .052], .058, .050, B, 19, .05).limb([0, -.24, -.024], [0, -.46, -.012], .056, .030, B, 19, .05).limb([0, -.46, -.012], [0, -.74, .004], .030, .009, B, 19, .03);
    b.egg([0, .292, .060], [.056, .062, .041], B, 19, .03).egg([0, .345, .048], [.034, .036, .024], B, 19, .02); for (const s of [-1, 1]) { b.egg([s * .016, .358, .043], [.019, .020, .015], P, 19, .010).egg([s * .050, .262, .081], [.010, .006, .010], B, 19, .006).limb([s * .055, .12, -.010], [s * .110, .175, -.045], .026, .017, B, 19, .03).egg([s * .118, .195, -.050], [.020, .028, .010], B, 19, .012); }
    b.egg([0, .381, .053], [.0115, .007, .0085], N, 21, .004); b.push = (x, y, z) => .0016 * sin(y * 70 + noise(x * 40, y * 20, z * 40) * 5);
    b.paint = (x, y, z, n, c, m) => m === 21 ? null : [mix(B, P, step(.030, -.012, z - max(0, y - .2) * .22) * step(.02, .20, y)), 19]; const T = b.skin(k, .0080);
    for (const s of [-1, 1]) eye(k, [s * .0275, .334, .068], unit([s * .55, .75, .45]), .0078, INK, 1); done(); sow(71);
    /* wet fur hangs together in points */
    fur(k, T, 15000, .0011, p => p[1] > .374 || hypot(abs(p[0]) - .0275, p[1] - .338, p[2] - .070) < .011 ? [[0, -1, 0], .002] : [[p[0] * 1.5, -1, -.35], p[1] > .30 ? .006 : p[1] < -.45 ? .011 : .017]);
    for (const s of [-1, 1]) for (let i = 0; i < 13; i++) { const a = [s * (.022 + .006 * rnd()), .362 + .010 * rnd(), .038 + .012 * rnd()]; hair(k, a, [s * (.070 + .045 * rnd()), .372 - .05 * rnd(), .012 + .055 * rnd()], .00055, [.62, .58, .50]); }
  }, [0, 0, 0])];
};

/* a grey seal, up to the shoulders */
K.wseal = () => {
  const D = [.090, .090, .088], L = [.255, .245, .225], S = [.030, .030, .031];
  return [part('body', (k, done) => {
    const b = new Blob(); b.limb([0, -.44, -.20], [0, -.22, -.07], .155, .160, D, 19, .06).limb([0, -.22, -.06], [0, .02, .095], .155, .108, D, 19, .06).egg([0, .085, .128], [.094, .105, .083], D, 19, .06).limb([0, .16, .108], [0, .235, .094], .056, .040, D, 19, .05);
    for (const s of [-1, 1]) { b.egg([s * .026, .243, .082], [.030, .032, .025], D, 19, .016).cut([s * .0105, .277, .101], [.0036, .0090, .0068], .003, .3).cut([s * .046, .163, .150], [.0175, .017, .0155], .012).cut([s * .083, .070, .130], [.004, .006, .004], .003); }
    b.egg([0, .262, .101], [.020, .017, .012], S, 21, .008).cut([0, .262, .066], [.034, .028, .0026], .004); b.push = (x, y, z) => { const neck = step(.10, -.05, y) * step(-.35, -.10, y); return .0035 * neck * sin((y * .8 - z) * 95 + noise(x * 9, y * 9, z * 9) * 3); };
    b.paint = (x, y, z, n, c, m) => { if (m === 21) return null; const base = mix(D, L, step(.25, -.55, n[2]) * .9 + step(.17, .25, y) * .25), q = noise(x * 17, y * 17, z * 17) + .5 * noise(x * 38 + 5, y * 38, z * 38), spot = step(.42, .62, q); return [mix(base, S, spot * step(.20, .10, y) * .85), 19]; };
    const T = b.skin(k, .0092); for (const s of [-1, 1]) eye(k, [s * .0435, .153, .1475], unit([s * .62, .72, .32]), .0165, INK, 1); done(); sow(73);
    fur(k, T, 9000, .0011, p => hypot(abs(p[0]) - .047, p[1] - .166, p[2] - .152) < .019 ? [[0, -1, 0], 0] : [[p[0], -1, -.6], p[1] > .2 ? .004 : .009]);
    for (const s of [-1, 1]) { for (let i = 0; i < 20; i++) { const r = i % 4, a = [s * (.030 + r * .0055), .262 - r * .008, .088 - floor(i / 4) * .0055]; hair(k, a, [a[0] + s * (.045 + .03 * rnd()), a[1] + .012 - .03 * rnd(), a[2] - .022 - .02 * rnd()], .0007, [.60, .58, .52]); } for (let i = 0; i < 4; i++) hair(k, [s * (.030 + i * .003), .150, .176], [s * (.036 + i * .008), .168, .200], .0005, [.55, .53, .48]); }
  }, [0, 0, 0])];
};
})();
