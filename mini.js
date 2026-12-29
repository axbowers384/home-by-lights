/* mini.js: the small map in the corner of Wheelhouse and Boat only. It's a sketch to get your bearings by: the shape of the land, a few names, the main lighthouses,
   which way you're pointing and which way you're looking. It knows no more than the pencil on the chart does. The boat is drawn where you think you are,
   in a soft patch that spreads the further you go without checking, and until you've marked a position it isn't drawn at all. */
(function () {
'use strict';
const { W, H, D2R, LIGHTS } = window.World, MILES = 5.6;      // how much of the sea it shows from side to side, once you know where you are
/* name, where, and 1 if it's only written close up */
const NAMES = [['Calder', 1.2, 6.2], ['Stennay', 5.2, 7.02], ['Merrin', 9.85, 6.4], ['Dunlin', 8.75, 1.35], ['Farrow', 14.75, 6.3], ['The Sisters', 3.0, 1.16, 1], ['Gull I.', 1.0, 1.98, 1], ['The Teeth', 5.55, 1.28, 1], ['The Anvil', 4.62, 3.18, 1], ['Seal Rock', 6.72, 6.12, 1], ['Kirk Holm', 12.95, 1.86, 1], ['Ward Rock', 17.35, 4.36, 1]];
const MAIN = LIGHTS.filter(l => !l.buoy && !l.lead && !/pier|jetty/.test(l.id));
const WHITE = { sea: '#0e2029', land: '#8d8465', shore: '#c9bd92', name: '#f4eedb', halo: 'rgba(9,20,27,.8)', lamp: '#ffe9a8', boat: '#ffffff', look: '233,238,236', aim: '#f3dc92' };
const RED = { sea: '#160706', land: '#6b2219', shore: '#a13a2b', name: '#ff9a86', halo: 'rgba(22,7,6,.8)', lamp: '#ff8a70', boat: '#ffb5a4', look: '255,120,96', aim: '#ff9a86' };

/* how far out you might be, in miles: a bit for the pencil, and as far as an ordinary tide (1.7 knots) could have carried you since you last marked your position. game.js adds it up as G.vague.
   It goes by the time alone, so it never gives away how far out you really are */
const doubt = vague => Math.min(1.6, 0.12 + vague);

function create(canvas) {
  const g = canvas.getContext('2d'); let sheet = null, key = '';
  /* the part that doesn't change: land, names and lights, drawn once for each scale */
  function base(s, d, C, near) {
    const k = [s, d, C.sea].join(); if (k === key) return sheet; key = k; sheet = sheet || document.createElement('canvas'); sheet.width = Math.ceil(W * s * d); sheet.height = Math.ceil(H * s * d); const c = sheet.getContext('2d');
    c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = C.sea; c.fillRect(0, 0, W * s, H * s); c.save(); c.translate(0, H * s); c.scale(s, s); const land = window.Chart.coast(); c.fillStyle = C.land; c.fill(land, 'evenodd'); c.strokeStyle = C.shore; c.lineWidth = 1 / s; c.stroke(land); c.restore();
    c.fillStyle = C.lamp; for (const l of MAIN) { c.beginPath(); c.arc(l.x * s, (H - l.y) * s, near ? 2 : 1.6, 0, 7); c.fill(); }
    return sheet;
  }
  /* o: dr, where you think you are, or null; vague, how far the tide could have carried you since you marked it; heading; az, the way you're looking, and half, half of how much you can see; to, where you're bound; legs, the course; span, the stretch of the chart to show while you're lost; red */
  function draw(o) {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (w < 20 || h < 20) return; const d = Math.min(2, window.devicePixelRatio || 1), C = o.red ? RED : WHITE, near = !!o.dr;
    if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
    const s = near ? w / MILES : Math.min(w / (o.span[1] - o.span[0]), h / H), mid = (v, half, a, b) => b - a <= half * 2 ? (a + b) / 2 : Math.min(b - half, Math.max(a + half, v)), cx = near ? mid(o.dr[0], w / 2 / s, 0, W) : (o.span[0] + o.span[1]) / 2, cy = near ? mid(o.dr[1], h / 2 / s, 0, H) : H / 2;
    const X = x => (x - cx) * s + w / 2, Y = y => h / 2 - (y - cy) * s;
    g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = C.sea; g.fillRect(0, 0, w, h); g.drawImage(base(s, d, C, near), X(0), Y(H), W * s, H * s);
    if (o.legs.length && near) { g.strokeStyle = C.aim; g.globalAlpha = 0.75; g.lineWidth = 1.3; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(X(o.dr[0]), Y(o.dr[1])); for (const p of o.legs) g.lineTo(X(p[0]), Y(p[1])); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
    g.font = `${w < 170 ? 11 : 12.5}px "Sofia Sans Semi Condensed","Arial Narrow",Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = C.halo; g.fillStyle = C.name;
    for (const [t, x, y, small] of NAMES) if (near || !small) { const b = Y(y), m = g.measureText(t).width / 2, a = b < 32 && X(x) - m < w - 24 ? Math.min(X(x), w - 24 - m) : X(x); if (!near && b > h - (w < 170 ? 38 : 22)) continue; if (X(x) - a < 16 && a - m > 2 && a + m < w - 2 && b > 8 && b < h - 8) { g.strokeText(t, a, b); g.fillText(t, a, b); } }
    /* where you're bound: a ring, or an arrow at the edge if it's further off than this shows */
    if (o.to) { let a = X(o.to[0]), b = Y(o.to[1]); const e = 11, out = a < e || b < e || a > w - e || b > h - e; g.strokeStyle = g.fillStyle = C.aim; if (!out) { g.lineWidth = 1.8; g.beginPath(); g.arc(a, b, 6.5, 0, 7); g.stroke(); } else { const p = near ? [X(o.dr[0]), Y(o.dr[1])] : [w / 2, h / 2], ux = a - p[0], uy = b - p[1], f = Math.min(ux > 0 ? (w - e - p[0]) / ux : ux < 0 ? (e - p[0]) / ux : 9, uy > 0 ? (h - e - p[1]) / uy : uy < 0 ? (e - p[1]) / uy : 9), t = Math.atan2(uy, ux); a = Math.min(w - e, Math.max(e, p[0] + ux * f)); b = Math.min(h - e, Math.max(e, p[1] + uy * f)); g.save(); g.translate(a, b); g.rotate(t); g.beginPath(); g.moveTo(7, 0); g.lineTo(-4, -5.5); g.lineTo(-4, 5.5); g.fill(); g.restore(); } }
    /* you. If you don't know where you are, the arrow has a corner to itself and only shows the way you're facing */
    const x = near ? X(o.dr[0]) : 25, y = near ? Y(o.dr[1]) : h - 25, r = near ? Math.max(9, doubt(o.vague) * s) : 19;
    if (near) { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, `rgba(${C.look},.42)`); f.addColorStop(0.6, `rgba(${C.look},.26)`); f.addColorStop(1, `rgba(${C.look},0)`); g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    else { g.fillStyle = C.halo; g.strokeStyle = `rgba(${C.look},.5)`; g.lineWidth = 1; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); }
    { const l = near ? w * 0.27 : r - 1, a = (o.az - 90 - o.half) * D2R, b = (o.az - 90 + o.half) * D2R, f = g.createRadialGradient(x, y, 0, x, y, l); f.addColorStop(0, `rgba(${C.look},.5)`); f.addColorStop(1, `rgba(${C.look},${near ? 0 : 0.2})`); g.fillStyle = f; g.beginPath(); g.moveTo(x, y); g.arc(x, y, l, a, b); g.closePath(); g.fill(); }
    g.save(); g.translate(x, y); g.rotate(o.heading * D2R); g.beginPath(); g.moveTo(0, -8.5); g.lineTo(5, 6); g.lineTo(0, 3.2); g.lineTo(-5, 6); g.closePath(); g.lineWidth = 2.5; g.strokeStyle = C.halo; g.stroke(); g.fillStyle = C.boat; g.fill(); g.restore();
    /* north's at the top, as it is on the chart */
    g.fillStyle = C.name; g.strokeStyle = C.halo; g.lineWidth = 3; g.font = '600 12px "Sofia Sans Semi Condensed",Arial,sans-serif'; g.strokeText('N', w - 12, 20); g.fillText('N', w - 12, 20); g.beginPath(); g.moveTo(w - 12, 4); g.lineTo(w - 8, 11); g.lineTo(w - 16, 11); g.closePath(); g.fill();
  }
  return { draw };
}
window.Mini = { create, doubt };
})();
