/* squall.js: a squall. It gives a few seconds' warning, and comes from the south-west, where the wind is. Taken on the bow it does no harm. Taken on the side it comes aboard, and costs some time to pump out.
   The autopilot doesn't turn for it. */
(function () {
'use strict';
const { room } = window.World, roll = (a, b) => a + Math.random() * (b - a), ease = (t, a, b) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const HIT = 14, OVER = 31, DONE = 38, BOW = 40, LOST = 0.13;      // seconds: when it reaches you, when it eases, when it's gone; degrees off the bow that will do; hours lost if you're caught
const turn = (a, b) => ((b - a + 540) % 360) - 180;
/* how many miles into a trip, or 0 for not this time */
function plan(G, wx) {
  if (G.quest || G.pilot || G.story || wx.rough > 0.72 || wx.vis < 0.45) return 0; if (G.free) return G.run + roll(4, 9);
  if (G.round && G.round.night === 0) return 0; return Math.random() < 0.26 ? roll(0.8, 2.4) : 0;
}
function start(G) { return G.squall = { t: 0, from: (247 + roll(-22, 22)) % 360, said: 0, good: 0, all: 0, fell: 0 }; }
const off = G => Math.abs(turn(G.heading, G.squall.from));
/* deep water all the way, whichever way the squall has you pointing */
const clear = G => [225, 247, 269].every(a => [0.12, 0.24, 0.36, 0.48].every(d => room(G.x + Math.sin(a * Math.PI / 180) * d, G.y + Math.cos(a * Math.PI / 180) * d) > 130));
/* once a frame. busy: something else is going on. left: miles to go. Gives { warn }, { hit: taken on the bow or not } or { end } */
function watch(G, dt, wx, busy, left) {
  const q = G.squall;
  if (!q) { if (G.squallAt === undefined) G.squallAt = plan(G, wx); if (!G.squallAt || G.run < G.squallAt || busy || G.speed < 3) return null; if (left < 1.2 || room(G.x, G.y) < 420 || !clear(G)) { G.squallAt = G.run + 0.2; return null; } start(G); G.squallAt = G.free ? G.run + roll(6, 12) : 0; return { warn: 1 }; }
  q.t += dt; if (q.t > HIT && q.t < HIT + 9) { q.all += dt; if (off(G) <= BOW) q.good += dt; }
  if (!q.fell && q.t > HIT + 9) { q.fell = q.good > q.all * 0.6 ? 1 : 2; if (q.fell === 2) G.hours += LOST; else if (!G.auto) G.faced = 1; return { hit: q.fell === 1 }; }
  if (q.t > DONE) { G.squall = null; return { end: 1, good: q.fell === 1 }; } return null;
}
/* the weather with the squall in it. cover: how broken the cloud was. cold: it falls as snow */
function weather(G, wx, cover, cold) {
  const q = G.squall; if (!q) return wx; q.dull = wx.dull || 0; const k = ease(q.t, 9, HIT + 1) * (1 - ease(q.t, OVER, DONE)), dark = ease(q.t, 0, HIT) * (1 - ease(q.t, OVER, DONE)), o = { ...wx, vis: Math.max(0.24, wx.vis * (1 - 0.22 * dark - 0.42 * k)), rough: Math.min(1, wx.rough + 0.5 * k), cover: (wx.cover === undefined ? cover : wx.cover) * (1 - dark) + 0.06 * dark, dull: Math.max(wx.dull || 0, 0.65 * dark), thick: Math.max(wx.thick || 1, 1 + k), pelt: Math.max(wx.pelt || 1, 1 + 0.5 * k) };
  if (cold) o.snow = Math.max(wx.snow || 0, k); else o.rain = Math.max(wx.rain || 0, k); if (wx.swell !== undefined) o.swell = Math.min(3, wx.swell + 1.3 * k); if (wx.wind !== undefined) o.wind = Math.min(1.25, wx.wind + 0.75 * k); return o;
}
/* where it is, for the full detail picture: metres to its front edge, and from there to the back of it. It reaches you at HIT and has gone over by the time the wind drops. dull: how far the light has gone, which is not until it's nearly on you */
function wall(G) { const q = G.squall; return q ? { from: q.from, d: 2900 * (1 - q.t / HIT), deep: 3700, dull: Math.max(q.dull || 0, 0.65 * ease(q.t, HIT - 6, HIT + 1.5) * (1 - ease(q.t, OVER, DONE))) } : null; }
window.Squall = { wall, HIT, watch, weather, start, off, near: G => !!(G.squall && G.squall.t < HIT + 9) };
})();
