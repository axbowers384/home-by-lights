/* chart.js: the printed chart (contours, soundings, names, lights) and the pencil work on top of it. */
(function () {
'use strict';
const { W, H, INNER, STEP, NX, NY, D2R, E, LIGHTS, PIERS, HARBOUR, elevAt, hash, stream, TIDE, PLACES, M, way, dock } = window.World;
const INK = '#1d2326', SEAINK = '#2f5d78', MAG = '#a81866', LAND = '#ecd89c', PAPER = '#f7f6f0', PENCIL = '#33363b';
const SERIF = '"Old Standard TT","Century Schoolbook",Georgia,serif', SANS = '"Sofia Sans Semi Condensed","Arial Narrow",Arial,sans-serif', HAND = '"Kalam","Segoe Print",cursive';

/* ---------- contours by marching squares, joined into closed loops ---------- */
function contour(level, from = E) {
  const w = NX + 2, at = (i, j) => i < 1 || j < 1 || i > NX || j > NY ? -999 : from[(j - 1) * NX + i - 1];
  const next = new Map(), P = new Map();
  const cut = (i, j, k, l) => { // crossing on the edge between two neighbouring grid points
    const id = Math.min(j * w + i, l * w + k) * 2 + (j === l ? 0 : 1);
    if (!P.has(id)) { let a = at(i, j), b = at(k, l), t = (level - a) / (b - a); t = Math.min(1, Math.max(0, a < -900 || b < -900 ? (a < b ? 0.98 : 0.02) : t)); P.set(id, [(i + (k - i) * t - 1) * STEP, (j + (l - j) * t - 1) * STEP]); }
    return id;
  };
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    /* most of the sheet is all above or all below: look at the four corners directly, away from the edges */
    if (i > 0 && j > 0 && i < NX && j < NY) { const k = (j - 1) * NX + i - 1, o = from[k] > level; if (o === from[k + 1] > level && o === from[k + NX] > level && o === from[k + NX + 1] > level) continue; }
    const a = at(i, j) > level, b = at(i + 1, j) > level, c = at(i + 1, j + 1) > level, d = at(i, j + 1) > level, n = a | b << 1 | c << 2 | d << 3;
    if (!n || n === 15) continue;
    const S = () => cut(i, j, i + 1, j), Ea = () => cut(i + 1, j, i + 1, j + 1), N = () => cut(i, j + 1, i + 1, j + 1), We = () => cut(i, j, i, j + 1);
    const go = (p, q) => next.set(p, q);
    switch (n) { case 1: go(S(), We()); break; case 2: go(Ea(), S()); break; case 3: go(Ea(), We()); break; case 4: go(N(), Ea()); break; case 5: go(S(), Ea()); go(N(), We()); break; case 6: go(N(), S()); break; case 7: go(N(), We()); break; case 8: go(We(), N()); break; case 9: go(S(), N()); break; case 10: go(We(), S()); go(Ea(), N()); break; case 11: go(Ea(), N()); break; case 12: go(We(), Ea()); break; case 13: go(S(), Ea()); break; case 14: go(We(), S()); break; }
  }
  const path = new Path2D();
  while (next.size) {
    const start = next.keys().next().value; let k = start, n = 0; const loop = [];
    while (next.has(k)) { loop.push(P.get(k)); const q = next.get(k); next.delete(k); k = q; n++; }
    if (n < 5) continue; path.moveTo(loop[0][0], -loop[0][1]); for (let i = 1; i < loop.length; i++) path.lineTo(loop[i][0], -loop[i][1]); path.closePath();
  }
  return path;
}

/* ---------- names. s: size, kind w = water (italic), l = land ---------- */
const NAMES = [
  ['SOUND  OF  MERRIN', 4.35, 4.75, 21, 'w', 5], ['South Channel', 6.35, 2.52, 14, 'w', 1.5], ['Stennay Gut', 3.25, 6.75, 12, 'w', 1, -62], ['Outer Approaches', 4.35, 0.42, 14, 'w', 2],
  ['CALDER', 1.28, 6.35, 15, 'l', 4], ['Calder Head', 1.62, 3.72, 12, 'l', 0], ['STENNAY', 5.35, 6.96, 12, 'l', 2.2, 10], ['MERRIN', 9.6, 6.62, 16, 'l', 5], ['DUNLIN', 8.75, 1.42, 14, 'l', 3],
  ['Dunlin Head', 7.18, 1.6, 12, 'l', 0], ['Dunlin Bay', 8.98, 2.13, 11, 'l', 0], ['The Sisters', 3.12, 1.2, 13, 'l', 0], ['Gull I.', 0.98, 2.02, 12, 'l', 0], ['The Teeth', 5.55, 1.3, 12, 'l', 0], ['The Anvil', 4.62, 3.34, 12, 'l', 0],
  ['Middle Bank', 6.5, 3.98, 13, 'w', 0.5, 22], ['Seal Rock', 6.72, 6.0, 12, 'l', 0], ['PORT MERRIN', 9.46, 5.62, 12.5, 'l', 0.6], ['Merrin Point', 9.5, 3.62, 12, 'l', 0], ['Calder Haven', 1.72, 5.42, 11, 'l', 0],
  ['Ben Merrin', 9.95, 7.1, 10, 'l', 0], ['Ben Calder', 1.05, 6.02, 10, 'l', 0], ['Merrin Bay', 8.2, 4.88, 11, 'w', 0.4, 40]
];
NAMES.push(['OUTER  SOUND', 13.2, 3.95, 19, 'w', 5], ['The Deep', 15.5, 3.55, 15, 'w', 3], ['Merrin Race', 11.45, 3.2, 12, 'w', 1], ['FARROW', 14.75, 6.32, 15, 'l', 4], ['Farrow Head', 13.35, 5.22, 12, 'l', 0], ['Kirk Holm', 12.95, 1.98, 12, 'l', 0], ['Ward Rock', 17.4, 4.5, 12, 'l', 0], ['The Hounds', 15.45, 0.98, 12, 'l', 0]);
/* the two halves of the sheet: the sound, and the outer sound. The chart opens on whichever one you're in */
const SHEETS = [[0, INNER], [INNER - 0.6, W]], sheet = x => SHEETS[x > INNER + 0.2 ? 1 : 0];
const GHOST = { x: 9.95, y: 2.72, rx: 0.3, ry: 0.17 };

function create(canvas) {
  const g = canvas.getContext('2d'); let w = 10, h = 10, dpr = 1, dirty = true, print = null, printKey = '';
  const V = { cx: INNER / 2, cy: H / 2, s: 70, min: 40 }; let half = SHEETS[0];
  const lv = {}; for (const l of [-20, -10, -5, -2, 0, 25, 50, 100, 150]) lv[l] = l ? contour(l) : coast();
  let peak = [], best = 0; { const seen = []; for (let j = 2; j < NY - 2; j += 1) for (let i = 2; i < NX - 2; i += 1) { const e = E[j * NX + i]; if (e > 55) { let top = true; for (let b = -4; b <= 4 && top; b++) for (let a = -4; a <= 4; a++) if ((E[Math.min(NY - 1, Math.max(0, j + b)) * NX + Math.min(NX - 1, Math.max(0, i + a))]) > e) { top = false; break; } if (top) seen.push([i * STEP, j * STEP, e]); } } seen.sort((a, b) => b[2] - a[2]); for (const p of seen) if (peak.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.55)) peak.push(p); peak = peak.slice(0, 20); }
  const sound = []; for (let j = 0; j < 90; j++) for (let i = 0; i < W / 0.09; i++) { const x = (i + 0.15 + 0.7 * hash(i, j, 201)) * 0.09, y = (j + 0.15 + 0.7 * hash(i, j, 202)) * 0.09; if (x > 0.05 && y > 0.05 && x < W - 0.05 && y < H - 0.05) { const e = elevAt(x, y); if (e < -0.4) sound.push([x, y, -e, hash(i, j, 203) - (e > -8 ? 0.25 : 0)]); } } sound.sort((a, b) => a[3] - b[3]);

  const X = x => (x - V.cx) * V.s + w / 2, Y = y => h / 2 - (y - V.cy) * V.s;
  const inv = (px, py) => [(px - w / 2) / V.s + V.cx, V.cy - (py - h / 2) / V.s];
  const PAD = 0.32;
  function clamp() { const mx = Math.max(0, W / 2 + PAD - w / 2 / V.s), my = Math.max(0, H / 2 + PAD - h / 2 / V.s); V.cx = Math.min(W / 2 + mx, Math.max(W / 2 - mx, V.cx)); V.cy = Math.min(H / 2 + my, Math.max(H / 2 - my, V.cy)); V.s = Math.min(420, Math.max(V.min, V.s)); dirty = true; }
  function resize() { const r = { width: canvas.clientWidth, height: canvas.clientHeight }; if (r.width < 4 || r.height < 4) return; const ow = w; w = r.width; h = r.height; dpr = Math.min(2, window.devicePixelRatio || 1); canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); V.min = Math.min(w / (W + PAD * 2), h / (H + PAD * 2)); if (ow === 10) fit(); else clamp(); printKey = ''; }
  /* full: the whole of the half you're in, or of everything between x0 and x1 */
  function fit(full, x0, x1) { if (x0 !== undefined) half = sheet(x0) === sheet(x1) ? sheet(x0) : [0, W]; const wide = half[1] - half[0] + PAD * 2; V.s = full ? Math.min(w / wide, h / (H + PAD * 2)) : w / wide; V.cx = (half[0] + half[1]) / 2; V.cy = H / 2; clamp(); }
  function zoom(f, px = w / 2, py = h / 2) { const [a, b] = inv(px, py); V.s = Math.min(420, Math.max(V.min, V.s * f)); V.cx = a - (px - w / 2) / V.s; V.cy = b + (py - h / 2) / V.s; clamp(); }

  function text(c, s, x, y, size, font, colour, o = {}) {
    c.save(); c.translate(x, y); if (o.rot) c.rotate(-o.rot * D2R); c.font = `${o.style || ''} ${size}px ${font}`; c.textAlign = o.align || 'center'; c.textBaseline = 'middle'; if ('letterSpacing' in c) c.letterSpacing = (o.space || 0) + 'px';
    if (o.halo) { c.strokeStyle = o.halo; c.lineWidth = 3; c.lineJoin = 'round'; c.strokeText(s, 0, 0); } c.fillStyle = colour; c.fillText(s, 0, 0); const m = c.measureText(s).width; c.restore(); return m;
  }

  /* the printed sheet, redrawn only when the view changes */
  function printSheet(c) {
    const k = Math.min(1.75, Math.max(0.72, Math.pow(V.s / 78, 0.55))), s = V.s;
    c.fillStyle = '#e9e7de'; c.fillRect(0, 0, w, h);
    const x0 = X(0), x1 = X(W), y0 = Y(H), y1 = Y(0); c.fillStyle = PAPER; c.fillRect(X(-PAD), Y(H + PAD), (W + PAD * 2) * s, (H + PAD * 2) * s);
    c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip();
    c.save(); c.translate(X(0), Y(0)); c.scale(s, s); const line = (p, col, wd, dash) => { c.strokeStyle = col; c.lineWidth = wd / s; c.setLineDash((dash || []).map(v => v / s)); c.stroke(p); };
    c.fillStyle = '#e3f0f4'; c.fill(lv[-10], 'evenodd'); c.fillStyle = '#bcdde9'; c.fill(lv[-5], 'evenodd'); c.fillStyle = '#93c6d8'; c.fill(lv[-2], 'evenodd'); c.fillStyle = LAND; c.fill(lv[0], 'evenodd');
    line(lv[-20], 'rgba(47,93,120,.55)', 0.7, [7, 3]); line(lv[-10], 'rgba(47,93,120,.7)', 0.7, [10, 2, 2, 2]); line(lv[-5], 'rgba(47,93,120,.75)', 0.7);
    c.save(); c.clip(lv[0], 'evenodd'); for (const l of [25, 50, 100, 150]) line(lv[l], 'rgba(132,98,38,.55)', l === 100 ? 1 : 0.6); c.restore();
    line(lv[0], INK, 1.15); c.setLineDash([]); c.restore();

    const boxes = []; const keep = (x, y, a, b) => boxes.push([x - a, y - b, x + a, y + b]); const free = (x, y, a, b) => boxes.every(q => x + a < q[0] || x - a > q[2] || y + b < q[1] || y - b > q[3]);

    /* compass rose */
    { const rx = X(3.2), ry = Y(3.45), r = 0.66 * s; c.strokeStyle = c.fillStyle = MAG; c.lineWidth = 0.7; c.globalAlpha = 0.72; for (const q of [1, 0.965, 0.8]) { c.beginPath(); c.arc(rx, ry, r * q, 0, 7); c.stroke(); }
      for (let a = 0; a < 360; a += 5) { const l = a % 30 === 0 ? 0.87 : a % 10 === 0 ? 0.915 : 0.94, t = a * D2R; c.beginPath(); c.moveTo(rx + Math.sin(t) * r * l, ry - Math.cos(t) * r * l); c.lineTo(rx + Math.sin(t) * r * 0.965, ry - Math.cos(t) * r * 0.965); c.stroke(); if (a % 30 === 0 && r > 46) text(c, String(a).padStart(3, '0'), rx + Math.sin(t) * r * 0.755, ry - Math.cos(t) * r * 0.755, Math.min(11, r * 0.13), SANS, MAG, { rot: -a }); }
      c.beginPath(); c.moveTo(rx, ry - r * 0.62); c.lineTo(rx + r * 0.06, ry); c.lineTo(rx, ry + r * 0.62); c.lineTo(rx - r * 0.06, ry); c.closePath(); c.stroke(); c.beginPath(); c.moveTo(rx, ry - r * 0.62); c.lineTo(rx + r * 0.06, ry); c.lineTo(rx, ry); c.closePath(); c.fill(); c.beginPath(); c.moveTo(rx - r * 0.5, ry); c.lineTo(rx + r * 0.5, ry); c.stroke(); c.globalAlpha = 1; keep(rx, ry, r * 0.25, r * 0.7); }

    /* Small Hours: the red sector, bearings as seen from seaward */
    { const L = LIGHTS.find(l => l.id === 'hours'), r = 1.15 * s, a = X(L.cx), b = Y(L.cy); c.strokeStyle = MAG; c.lineWidth = 0.8; for (const q of L.sectors[0]) if (typeof q === 'number') { const t = (q + 180) * D2R; c.setLineDash([5, 3]); c.beginPath(); c.moveTo(a, b); c.lineTo(a + Math.sin(t) * r * 1.1, b - Math.cos(t) * r * 1.1); c.stroke(); } c.setLineDash([]);
      const [p, q] = [L.sectors[0][0] + 90, L.sectors[0][1] + 90].map(v => v * D2R); c.lineWidth = 1.6; c.beginPath(); c.arc(a, b, r, p, q); c.stroke(); text(c, 'R', a + Math.sin((272 + 180) * D2R) * r * 1.09, b - Math.cos((272 + 180) * D2R) * r * 1.09, 11 * k, SERIF, MAG, { style: 'italic' }); }

    /* leading line into Enough */
    { const F = LIGHTS.find(l => l.id === 'front'), t = 230 * D2R, p = d => [X(F.cx + Math.sin(t) * d), Y(F.cy + Math.cos(t) * d)]; c.strokeStyle = INK; c.lineWidth = 0.9; c.beginPath(); c.moveTo(...p(0)); c.lineTo(...p(1.75)); c.stroke(); c.setLineDash([4, 4]); c.beginPath(); c.moveTo(...p(1.75)); c.lineTo(...p(2.3)); c.stroke(); c.setLineDash([]); const m = p(1.02); text(c, '050°', m[0] - 5 * k, m[1] - 8 * k, 10.5 * k, SANS, INK, { rot: 40, halo: PAPER }); keep(m[0], m[1], 20, 14); }

    /* an island the survey reported and nobody has found since */
    { c.strokeStyle = SEAINK; c.lineWidth = 1; c.setLineDash([1.5, 3]); c.beginPath(); c.ellipse(X(GHOST.x), Y(GHOST.y), GHOST.rx * s, GHOST.ry * s, -0.2, 0, 7); c.stroke(); c.setLineDash([]); text(c, 'Thripp I.', X(GHOST.x), Y(GHOST.y) - 5 * k, 11 * k, SERIF, SEAINK, { style: 'italic' }); text(c, '(E.D.)', X(GHOST.x), Y(GHOST.y) + 7 * k, 10 * k, SERIF, SEAINK, { style: 'italic' }); keep(X(GHOST.x), Y(GHOST.y), GHOST.rx * s, GHOST.ry * s); }

    /* village, piers, road */
    { c.strokeStyle = INK; c.lineWidth = Math.max(2.4, 0.017 * s); c.lineCap = 'butt'; for (const [a, b] of PIERS) { c.beginPath(); c.moveTo(X(a[0]), Y(a[1])); c.lineTo(X(b[0]), Y(b[1])); c.stroke(); } c.fillStyle = '#3a3a36'; const q = Math.max(1.4, 0.014 * s); for (let i = 0; i < 40; i++) { const al = 0.27 + hash(i, 1, 5) * 0.3, ac = (hash(i, 2, 5) - 0.5) * (0.5 - al * 0.4), a = 50 * D2R, x = HARBOUR.x + al * Math.sin(a) + ac * Math.cos(a), y = HARBOUR.y + al * Math.cos(a) - ac * Math.sin(a); if (elevAt(x, y) > 2) c.fillRect(X(x) - q / 2, Y(y) - q / 2, q, q * 0.8); } }

    /* the way in to each harbour: the landing, the line of the channel, and the buoys on either side */
    for (const P of PLACES) {
      const W_ = way(P.id), Q = dock(P.id), at = p => [X(p[0]), Y(p[1])], [gx, gy] = at(W_.gate), a = W_.out * D2R, ux = Math.sin(a), uy = -Math.cos(a); c.strokeStyle = c.fillStyle = MAG; c.lineWidth = Math.min(2, 0.9 + s / 400); c.setLineDash([5, 3]); c.beginPath(); c.moveTo(gx, gy); for (const p of W_.pts.slice(1)) c.lineTo(...at(p)); c.stroke(); c.setLineDash([]); const z = 4.2 * Math.min(1.7, k); c.beginPath(); c.moveTo(gx - ux * z, gy - uy * z); c.lineTo(gx + ux * z - uy * z * 0.8, gy + uy * z + ux * z * 0.8); c.lineTo(gx + ux * z + uy * z * 0.8, gy + uy * z - ux * z * 0.8); c.fill();
      const e = at([Q.E[0] / M, Q.E[1] / M]), l = Math.max(9, Q.len / M * s); c.strokeStyle = INK; c.lineWidth = Math.max(3, 0.012 * s); c.beginPath(); c.moveTo(...e); c.lineTo(e[0] + Q.dx * l, e[1] - Q.dy * l); c.stroke(); keep(...e, 9, 9);
      if (s > 92) { const r = Math.max(1.7, 0.0125 * s); for (const q of W_.pairs) for (const [p, col] of [[q.l, '#c2281f'], [q.r, '#1b8a55']]) { c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 0.8; c.beginPath(); c.arc(...at(p), r, 0, 7); c.fill(); c.stroke(); } } keep(gx, gy, 12, 12);
      if (s > 130) { if (P.id !== 'enough') text(c, String(Math.round((W_.out + 180) % 360)).padStart(3, '0') + '°', (gx + e[0]) / 2 + Q.rx * 24 * k, (gy + e[1]) / 2 - Q.ry * 24 * k, 11 * k, SANS, MAG, { halo: PAPER }); text(c, 'Landing', e[0] + Q.rx * 26 * k, e[1] - Q.ry * 26 * k, 11 * k, SANS, MAG, { halo: 'rgba(247,246,240,.9)' }); }
    }

    /* names */
    for (const [t, x, y, z, kind, sp, rot] of NAMES) { const n = t, sz = z * k, m = text(c, n, X(x), Y(y), sz, SERIF, kind === 'w' ? SEAINK : INK, { style: kind === 'w' ? 'italic' : /^[A-Z ]+$/.test(t) ? 'bold' : '', space: (sp || 0) * k, rot, halo: kind === 'w' ? 'rgba(247,246,240,.8)' : elevAt(x, y) > 0 ? 'rgba(236,216,156,.85)' : 'rgba(247,246,240,.85)' }); rot ? keep(X(x), Y(y), m * 0.4, m * 0.32) : keep(X(x), Y(y), m / 2 + 4, sz * 0.65); }
    for (const [x, y, e] of peak) if (free(X(x), Y(y), 12, 7)) { c.fillStyle = '#6b4f1d'; c.beginPath(); c.arc(X(x), Y(y), 1.1, 0, 7); c.fill(); text(c, Math.round(e), X(x) + 4, Y(y) - 6 * k, 9.5 * k, SERIF, '#6b4f1d', { align: 'left' }); keep(X(x), Y(y), 14, 9); }

    /* tidal arrows */
    c.strokeStyle = SEAINK; for (const [x, y] of [[3.55, 5.35], [5.45, 4.2], [7.45, 2.95], [2.05, 2.5], [6.2, 6.45], [4.7, 1.9], [11.9, 4.3], [13.6, 3.4], [16.6, 2.7], [16.3, 5.9], [14.2, 1.6]]) { const [u, v] = stream(x, y, TIDE.top), sp = Math.hypot(u, v), a = X(x), b = Y(y), l = 26 * k, dx = u / sp, dy = -v / sp; if (!free(a, b, l * 0.7, l * 0.5)) continue; c.lineWidth = 0.9; c.beginPath(); c.moveTo(a - dx * l / 2, b - dy * l / 2); c.lineTo(a + dx * l / 2, b + dy * l / 2); c.moveTo(a + dx * l / 2 - dx * 6 - dy * 3, b + dy * l / 2 - dy * 6 + dx * 3); c.lineTo(a + dx * l / 2, b + dy * l / 2); c.lineTo(a + dx * l / 2 - dx * 6 + dy * 3, b + dy * l / 2 - dy * 6 - dx * 3); for (let i = 0; i < 3; i++) { const q = -l / 2 + 2 + i * 3.4; c.moveTo(a + dx * q, b + dy * q); c.lineTo(a + dx * (q - 3) - dy * 4, b + dy * (q - 3) + dx * 4); } c.stroke(); text(c, sp.toFixed(1) + ' kn', a + dy * 11 * k + 2, b - dx * 11 * k, 9 * k, SANS, SEAINK, { halo: 'rgba(247,246,240,.9)' }); keep(a, b, l * 0.7, l * 0.6); }

    /* title */
    { const tx = X(1.32), q = Math.min(1.9, s / 78); const ty = v => Y(0.98) + v * q; if (q > 0.35) { text(c, 'SOUND OF MERRIN', tx, ty(0), 15 * q, SERIF, INK, { style: 'bold', space: 1.6 * q }); text(c, 'with the approaches to', tx, ty(14), 9.5 * q, SERIF, INK, { style: 'italic' }); text(c, 'PORT MERRIN', tx, ty(28), 13 * q, SERIF, INK, { space: 3 * q }); c.strokeStyle = INK; c.lineWidth = 0.6; c.beginPath(); c.moveTo(tx - 26 * q, ty(38)); c.lineTo(tx + 26 * q, ty(38)); c.stroke(); text(c, 'Surveyed in the winter of 1851', tx, ty(47), 8.5 * q, SERIF, INK, { style: 'italic' }); text(c, 'by Cdr. E. Thripp, R.N.', tx, ty(57), 8.5 * q, SERIF, INK, { style: 'italic' }); text(c, 'Soundings in metres', tx, ty(68), 8 * q, SANS, MAG); keep(tx, ty(33), 98 * q, 44 * q);
      const t2 = X(17.35); text(c, 'OUTER SOUND', t2, ty(0), 13 * q, SERIF, INK, { style: 'bold', space: 1.6 * q }); text(c, 'Not surveyed since 1851.', t2, ty(14), 9 * q, SERIF, INK, { style: 'italic' }); text(c, 'Mariners are advised to turn back.', t2, ty(26), 9 * q, SERIF, INK, { style: 'italic' }); keep(t2, ty(13), 98 * q, 24 * q); } }

    /* lights: star, flare, characteristic */
    for (const L of LIGHTS) { const x = X(L.cx), y = Y(L.cy); keep(x, y, 9, 9); if (L.id === 'rear' && s < 120) continue; const fc = L.col === 'R' ? '#c2281f' : L.col === 'G' ? '#1b8a55' : MAG; c.save(); c.translate(x, y); c.rotate((L.lead ? -60 : 40) * D2R); c.fillStyle = fc; c.globalAlpha = 0.85; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-1 * k, 6 * k, -4.4 * k, 11 * k, 0, 17 * k); c.bezierCurveTo(4.4 * k, 11 * k, 1 * k, 6 * k, 0, 0); c.fill(); c.restore();
      c.fillStyle = INK; if (L.buoy) { c.strokeStyle = INK; c.lineWidth = 1.1; c.beginPath(); c.moveTo(x - 3 * k, y); c.lineTo(x - 2 * k, y - 7 * k); c.lineTo(x + 2 * k, y - 7 * k); c.lineTo(x + 3 * k, y); c.closePath(); c.fillStyle = L.buoy === 'A' ? '#c2281f' : '#e5b800'; c.fill(); c.stroke(); c.beginPath(); c.arc(x, y, 1.6, 0, 7); c.fillStyle = PAPER; c.fill(); c.stroke(); }
      else { c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * 36 * D2R, r = (i % 2 ? 1.7 : 4.3) * Math.min(1.3, k); c.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r); } c.closePath(); c.fill(); }
      const lab = L.ch.replace(/ W /, ' ').replace(/ W$/, '').replace(/^Al Fl/, 'AlFl') + (L.buoy || s < 56 || /pier|front|rear/.test(L.id) ? '' : ` ${L.h}m${L.r}M`), off = { front: [-8, -15, 'right'], rear: [10, -8, 'left'], npier: [-9, -4, 'right'], spier: [6, 18, 'left'], thoughts: [10, 3, 'left'], interim: [-2, 21, 'center'], reconsider: [11, 9, 'left'], nearly: [-4, -12, 'right'], far: [10, 6, 'left'], hours: [8, -11, 'left'], oughts: [9, 5, 'left'], biscuit: [10, 2, 'left'], jetty: [-9, -9, 'right'] }[L.id] || [9, -8, 'left'];
      if (/pier/.test(L.id) && s < 105) continue; const m = text(c, lab, x + off[0] * k, y + off[1] * k, 10.5 * k, SANS, INK, { align: off[2], halo: elevAt(L.cx + 0.1, L.cy) > 0 ? 'rgba(240,226,180,.75)' : 'rgba(247,246,240,.85)' }); keep(x + off[0] * k + (off[2] === 'left' ? m / 2 : off[2] === 'right' ? -m / 2 : 0), y + off[1] * k, m / 2 + 3, 7); }

    /* soundings, thinned to suit the scale */
    { const gap = 31 * k, cell = new Map(), key = (a, b) => a + ',' + b; const sz = 9.5 * k; for (const [x, y, d] of sound) { const a = X(x), b = Y(y); if (a < -20 || b < -20 || a > w + 20 || b > h + 20) continue; const ci = Math.floor(a / gap), cj = Math.floor(b / gap); let ok = true; for (let i = -1; i <= 1 && ok; i++) for (let j = -1; j <= 1; j++) { const q = cell.get(key(ci + i, cj + j)); if (q && Math.hypot(q[0] - a, q[1] - b) < gap) { ok = false; break; } } if (!ok || !free(a, b, 9 * k, 6 * k)) continue; cell.set(key(ci, cj), [a, b]); const n = d < 20 ? Math.floor(d) : Math.round(d), f = d < 20 ? Math.floor((d % 1) * 10) : 0; const m = text(c, n, a, b, sz, SANS, '#33474f'); if (f) text(c, f, a + m / 2 + 0.5, b + 3 * k, sz * 0.72, SANS, '#33474f', { align: 'left' }); } }
    c.restore();

    /* border: latitude and longitude */
    const bw = 0.11 * s; c.strokeStyle = INK; c.lineWidth = 1.2; c.strokeRect(x0, y0, x1 - x0, y1 - y0); c.lineWidth = 0.8; c.strokeRect(x0 - bw, y0 - bw, x1 - x0 + 2 * bw, y1 - y0 + 2 * bw); c.fillStyle = INK;
    for (let i = 0; i < H * 2; i++) if (i % 2) for (const x of [x0 - bw, x1]) c.fillRect(x + bw * 0.5 * (x === x1), Y((i + 1) / 2), bw * 0.5, 0.5 * s);
    const mn = 0.527; for (let i = 0; i < W / mn; i++) if (i % 2) for (const y of [y0 - bw, y1 + bw * 0.5]) c.fillRect(X(i * mn), y, (Math.min(W, (i + 1) * mn) - i * mn) * s, bw * 0.5);
    if (s > 58) { const f = Math.min(11, 0.135 * s); for (let i = 1; i < H; i++) for (const x of [X(-0.215), X(W + 0.215)]) text(c, (8 + i) + '′', x, Y(i), f, SANS, INK, { rot: 90 }); for (let i = 2; i < W / mn; i += 4) for (const y of [Y(-0.215), Y(H + 0.215)]) text(c, '6°' + (42 - i) + '′W', X(i * mn), y, f, SANS, INK); }
  }

  /* ---------- pencil ---------- */
  const wob = (a, b, n) => (hash(a, b, 301 + n) - 0.5) * 1.1;
  function pencil(c, x0, y0, x1, y1, alpha, wd = 1.35, seed = 1) { const l = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.ceil(l / 46)); c.strokeStyle = PENCIL; c.lineCap = 'round'; c.globalAlpha = alpha; c.lineWidth = wd; c.beginPath(); c.moveTo(x0, y0); for (let i = 1; i <= n; i++) { const f = i / n, nx = -(y1 - y0) / l, ny = (x1 - x0) / l, q = i === n ? 0 : wob(i, seed, 1); c.lineTo(x0 + (x1 - x0) * f + nx * q, y0 + (y1 - y0) * f + ny * q); } c.stroke(); c.globalAlpha = alpha * 0.35; c.lineWidth = wd * 1.9; c.stroke(); c.globalAlpha = 1; }
  function crossings(lines) { const out = []; for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) { const a = lines[i], b = lines[j]; if (a.used || b.used || a.fade < 0.35 || b.fade < 0.35) continue; const L = LIGHTS[a.i], K = LIGHTS[b.i], t = (a.b + 180) * D2R, u = (b.b + 180) * D2R, ux = Math.sin(t), uy = Math.cos(t), vx = Math.sin(u), vy = Math.cos(u), det = ux * vy - uy * vx; if (Math.abs(det) < 0.17) continue; const p = ((K.cx - L.cx) * vy - (K.cy - L.cy) * vx) / det, q = ((K.cx - L.cx) * uy - (K.cy - L.cy) * ux) / det; if (p > 0.05 && q > 0.05) { const x = L.cx + ux * p, y = L.cy + uy * p; if (x > 0 && y > 0 && x < W && y < H) out.push([x, y, 1]); } }
    /* three lines that nearly meet make a small triangle: offer its middle */
    for (let i = 0; i < out.length; i++) for (let j = out.length - 1; j > i; j--) { const a = out[i], b = out[j]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.16) { const n = a[2] + b[2]; out[i] = [(a[0] * a[2] + b[0] * b[2]) / n, (a[1] * a[2] + b[1] * b[2]) / n, n]; out.splice(j, 1); } }
    return out; }

  function draw(G, o) {
    const HOT = o.red ? INK : MAG;
    if (o.dirty) dirty = true; if (!dirty || w < 20) return; dirty = false;
    const key = [V.cx, V.cy, V.s, w, h, dpr, o.fonts, TIDE.flow, TIDE.k].join();
    if (key !== printKey) { if (!print) print = document.createElement('canvas'); print.width = canvas.width; print.height = canvas.height; const c = print.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); printSheet(c); printKey = key; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(print, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.save(); g.beginPath(); g.rect(X(0), Y(H), W * V.s, H * V.s); g.clip();
    if (o.entry) { const w_ = way(o.entry), a = w_.out * D2R, ux = Math.sin(a), uy = -Math.cos(a), x = X(w_.gate[0]) + ux * 9, y = Y(w_.gate[1]) + uy * 9, l = 34; g.strokeStyle = g.fillStyle = HOT; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + ux * l, y + uy * l); g.lineTo(x + ux * 5, y + uy * 5); g.stroke(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + ux * 11 - uy * 6, y + uy * 11 + ux * 6); g.lineTo(x + ux * 11 + uy * 6, y + uy * 11 - ux * 6); g.fill(); if (V.s > 100) text(g, 'way in', x + ux * (l + 16), y + uy * (l + 11), 15, HAND, HOT, { halo: 'rgba(247,246,240,.92)' }); }
    /* where you're bound tonight, ringed in pencil */
    if (o.rings) for (const [n, q] of o.rings.entries()) { if (q.first && o.entry && V.s > 150) continue; const a = X(q.x), b = Y(q.y), r = Math.max(19, 0.24 * V.s); g.strokeStyle = q.first ? MAG : PENCIL; g.lineWidth = q.first ? 2.6 : q.faint ? 1.2 : 1.7; g.globalAlpha = q.faint && !q.first ? 0.6 : 0.88; if (q.faint && !q.first) g.setLineDash([4, 4]); g.beginPath(); for (let i = 0; i <= 44; i++) { const t = -1.1 + n + i / 44 * 6.9, k = r * (1 + 0.05 * Math.sin(t * 2.3 + n) + i * 0.0016); g.lineTo(a + Math.cos(t) * k * 1.16, b + Math.sin(t) * k * 0.94); } g.stroke(); g.setLineDash([]); g.globalAlpha = q.faint ? 0.8 : 1; g.font = '15px ' + HAND; const half = g.measureText(q.label).width / 2 + 8, up = b + r + 16 > h - 4, edge = w - half - (b > h - 130 ? 52 : 0); if (a > -r && a < w + r && b > -r && b < h + r) text(g, q.label, Math.max(half, Math.min(edge, a)), up ? b - r * 0.94 - 13 : b + r * 0.94 + 13, 15, HAND, q.first ? MAG : PENCIL, { halo: 'rgba(247,246,240,.92)' }); g.globalAlpha = 1; }
    else if (o.bound) { const [x, y, name] = o.bound, a = X(x), b = Y(y), r = Math.max(19, 0.24 * V.s); g.strokeStyle = PENCIL; g.lineWidth = 1.7; g.globalAlpha = 0.85; g.beginPath(); for (let i = 0; i <= 44; i++) { const t = -1.1 + i / 44 * 6.9, q = r * (1 + 0.05 * Math.sin(t * 2.3) + i * 0.0016); g.lineTo(a + Math.cos(t) * q * 1.16, b + Math.sin(t) * q * 0.94); } g.stroke(); if (!G.done) text(g, 'bound here', a, b + r * 0.94 + 13, 15, HAND, PENCIL, { halo: 'rgba(247,246,240,.9)' }); g.globalAlpha = 1; }
    /* lines you've been told of, and what you've found, when you're exploring */
    if (o.rules) for (const l of o.rules) { const L = LIGHTS[l.i], t = (l.b + 180) * D2R, a = X(L.cx), b = Y(L.cy), len = 9 * V.s, m = Math.min(0.8, 60 / V.s + 0.25) * V.s; g.setLineDash([9, 5]); pencil(g, a, b, a + Math.sin(t) * len, b - Math.cos(t) * len, 0.8, 1.5, l.i + 50); g.setLineDash([]); let r = 90 - l.b; r = ((r + 90) % 180 + 180) % 180 - 90; text(g, `${String(l.b).padStart(3, '0')}°  ${l.name}`, a + Math.sin(t) * m - Math.sin(r * D2R) * 9, b - Math.cos(t) * m - Math.cos(r * D2R) * 9, 13, HAND, PENCIL, { rot: r, halo: 'rgba(247,246,240,.8)' }); }
    if (o.finds) for (const [x, y, name] of o.finds) { const a = X(x), b = Y(y); g.strokeStyle = HOT; g.lineWidth = 1.7; g.beginPath(); g.moveTo(a - 5, b); g.lineTo(a + 5, b); g.moveTo(a, b - 5); g.lineTo(a, b + 5); g.moveTo(a - 3.5, b - 3.5); g.lineTo(a + 3.5, b + 3.5); g.moveTo(a + 3.5, b - 3.5); g.lineTo(a - 3.5, b + 3.5); g.stroke(); text(g, name, Math.min(a, w - 60), b + 16, 14, HAND, HOT, { halo: 'rgba(247,246,240,.9)' }); }
    /* bearings */
    for (const l of G.lines) { const L = LIGHTS[l.i], t = (l.b + 180) * D2R, a = X(L.cx), b = Y(L.cy), len = 9 * V.s, al = 0.2 + 0.7 * l.fade; pencil(g, a, b, a + Math.sin(t) * len, b - Math.cos(t) * len, al, 1.3, l.n); const m = Math.min(1.5, 110 / V.s + 0.25) * V.s, tx = a + Math.sin(t) * m, ty = b - Math.cos(t) * m; let r = 90 - l.b; r = ((r + 90) % 180 + 180) % 180 - 90; g.globalAlpha = al; text(g, `${String(Math.round(l.b) % 360).padStart(3, '0')}°  ${l.at}`, tx - Math.sin(r * D2R) * 9, ty - Math.cos(r * D2R) * 9, 13, HAND, PENCIL, { rot: r }); g.globalAlpha = 1; }
    /* the account: courses run, as far as anyone aboard knows */
    if (G.account.length) { g.strokeStyle = PENCIL; g.lineWidth = 1.2; g.setLineDash([5, 4]); g.globalAlpha = 0.65; g.beginPath(); let pen = false; for (const p of G.account) { if (!p) { pen = false; continue; } pen ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])); pen = true; } if (G.dr && pen) g.lineTo(X(G.dr[0]), Y(G.dr[1])); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
    const legs = [...(G.course ? [G.course] : []), ...(G.way || [])];
    if (legs.length && G.dr && !G.done) { let p = G.dr; for (const q of legs) { pencil(g, X(p[0]), Y(p[1]), X(q[0]), Y(q[1]), 0.8, 1.6, 7); p = q; } const x = X(p[0]), y = Y(p[1]); g.strokeStyle = PENCIL; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - 5, y - 5); g.lineTo(x + 5, y + 5); g.moveTo(x + 5, y - 5); g.lineTo(x - 5, y + 5); g.stroke(); }
    for (const f of G.fixes) { const x = X(f.x), y = Y(f.y); g.strokeStyle = g.fillStyle = PENCIL; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, 7, 0, 7); g.stroke(); g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); text(g, f.at, x + 11, y + 11, 13, HAND, PENCIL, { align: 'left' }); }
    if (G.dr && !G.done) { const x = X(G.dr[0]), y = Y(G.dr[1]), t = G.heading * D2R; g.save(); g.translate(x, y); g.rotate(t); g.fillStyle = PENCIL; g.beginPath(); g.moveTo(0, -11); g.lineTo(5.5, 7); g.lineTo(0, 4); g.lineTo(-5.5, 7); g.closePath(); g.fill(); g.restore(); }
    if (!G.done && G.lines.length > 1) for (const [x, y] of crossings(G.lines)) { if (G.dr && Math.hypot(G.dr[0] - x, G.dr[1] - y) < 0.04) continue; g.strokeStyle = HOT; g.lineWidth = 1.8; g.beginPath(); g.arc(X(x), Y(y), 10 + 2.5 * Math.sin((o.t || 0) * 5), 0, 7); g.stroke(); text(g, 'you?', X(x) + 17, Y(y) - 13, 16, HAND, HOT, { align: 'left', halo: 'rgba(247,246,240,.9)' }); }
    if (o.aim) { const x = X(o.aim[0]), y = Y(o.aim[1]), r = 12 + 3 * Math.sin((o.t || 0) * 5); g.strokeStyle = HOT; g.lineWidth = 2.2; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.fillStyle = HOT; g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); text(g, 'steer here', x + 19, y - 14, 16, HAND, HOT, { align: 'left', halo: 'rgba(247,246,240,.9)' }); }
    if (o.mark) { const x = X(o.mark[0]), y = Y(o.mark[1]); g.strokeStyle = HOT; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 6, 0, 7); g.moveTo(x - 12, y); g.lineTo(x - 3, y); g.moveTo(x + 3, y); g.lineTo(x + 12, y); g.moveTo(x, y - 12); g.lineTo(x, y - 3); g.moveTo(x, y + 3); g.lineTo(x, y + 12); g.stroke(); }
    if (o.lit) for (const i of o.lit) { const L = LIGHTS[i]; g.strokeStyle = HOT; g.lineWidth = 2; g.beginPath(); g.arc(X(L.cx), Y(L.cy), 13, 0, 7); g.stroke(); }
    /* the truth, in ink, at the end */
    if (G.done && G.track.length > 1) { const n = Math.max(2, Math.floor(G.track.length * Math.min(1, o.reveal))); g.strokeStyle = HOT; g.lineWidth = 2.6; g.lineJoin = 'round'; g.beginPath(); G.track.slice(0, n).forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.stroke(); for (const f of G.fixes) if (o.reveal >= 1) { g.setLineDash([2, 3]); g.lineWidth = 1.3; g.beginPath(); g.moveTo(X(f.x), Y(f.y)); g.lineTo(X(f.tx), Y(f.ty)); g.stroke(); g.setLineDash([]); g.fillStyle = HOT; g.beginPath(); g.arc(X(f.tx), Y(f.ty), 3.2, 0, 7); g.fill(); } const s = G.track[0]; g.fillStyle = HOT; g.beginPath(); g.arc(X(s[0]), Y(s[1]), 4.5, 0, 7); g.fill(); }
    g.restore();
  }
  return { V, X, Y, inv, resize, fit, zoom, clamp, sheet, draw, crossings, touch: () => { dirty = true; }, pan: (dx, dy) => { V.cx -= dx / V.s; V.cy += dy / V.s; clamp(); }, look: (x, y, s) => { V.cx = x; V.cy = y; if (s) V.s = s; clamp(); }, size: () => [w, h] };
}
/* the shoreline, for the small map. Worked out once, and shared */
let shore = null; const coast = () => shore || (shore = contour(0));
window.Chart = { create, coast, GHOST };
})();
