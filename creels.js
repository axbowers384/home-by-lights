/* creels.js: lobster pots, in Deliveries. You buy three, drop them where you like, and come back for them later that night or on another one.
   What's in one depends on the ground and on how long it's been down. Lobsters live among rocks, in shallow water; crabs a bit deeper; further out there's not much. Ground that's been fished lately has less on it.
   They're kept with the rest of the Deliveries game, on T: pots [{x, y, at: hours since the first night, s: a seed}], fished [[x, y, at]], catch: what's on board waiting to be sold, in pounds. */
(function () {
'use strict';
const { elevAt, room, dist, M } = window.World;
const MOST = 3, NEAR = 0.05, SHY = 0.12, HOUR = 1;            // miles: close enough to haul one, and too close to another; hours before it's worth lifting
const stamp = (T, h) => T.night * 24 + h, deep = (x, y) => -elevAt(x, y), pots = T => T.pots || (T.pots = []);
/* what sort of bottom it is */
function ground(x, y) { const d = deep(x, y), r = room(x, y); return d < 24 && r < 420 ? 'rock' : d < 34 && r < 900 ? 'sand' : 'mud'; }
const near = (G, T) => pots(T).reduce((a, p) => { const d = dist(G.x, G.y, p.x, p.y); return !a || d < a.d ? { p, d } : a; }, null);
/* what the button would do here: haul, drop, or nothing */
function can(G, T, port) {
  if (!T || !T.gear.creels) return ''; const n = near(G, T), now = stamp(T, G.hours); if (n && n.p.at > now) n.p.at = now;      // the page was reloaded, so the night's gone back to the last harbour
  if (n && n.d < NEAR) return now - n.p.at < 0.25 ? '' : 'haul';
  return pots(T).length < MOST && !(n && n.d < SHY) && port > 0.35 && room(G.x, G.y) > 25 && deep(G.x, G.y) > 4 ? 'drop' : '';
}
const LIE = { rock: 'There’s rock under it, and weed. That’s lobster ground.', sand: 'It’s gone down on sand. There’ll be crabs, if there’s anything.', mud: 'It’s a long way down, on to mud. You may not get much.' };
function drop(G, T) {
  pots(T).push({ x: G.x, y: G.y, at: stamp(T, G.hours), s: 1 + Math.floor(Math.random() * 1e6) }); G.hours += 0.05; const left = MOST - T.pots.length;
  return `It’s down, in ${Math.round(deep(G.x, G.y))} metres. ${LIE[ground(G.x, G.y)]} ${left ? `You’ve ${left === 1 ? 'one' : 'two'} left.` : 'That’s all three. Come back for them later, or another night.'}`;
}
const WORDS = ['no', 'a', 'two', 'three', 'four', 'five', 'six'], some = (n, w, s = 's') => `${WORDS[n]} ${n > 1 ? w + s : w}`, list = a => a.length < 2 ? a[0] || '' : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`, cap = s => s[0].toUpperCase() + s.slice(1);
/* now and then it isn't only shellfish */
const ODD = [
  { pay: 0, text: 'The rope’s been cut, a yard down, very clean. Whoever did it has tied the end off again so that it wouldn’t fray.' },
  { pay: 2, text: 'Somebody’s hauled it before you. They’ve taken what was in it, and left two pounds in a tobacco tin, and baited it again better than you had.' },
  { pay: 0, text: 'It’s full to the door with starfish, and they’re all holding on to each other. You tip them out. They go down in one piece.' },
  { pay: 0, text: 'There’s one lobster in it, dark blue, as long as your arm, with only the one claw. It must be older than you are. It looks at you as if you’d come in without knocking. You put it back.' },
  { pay: 0, text: 'It’s twice as heavy as it should be all the way up, and then, at the top, it isn’t. The door’s open. There’s nothing in it at all, and the bait hasn’t been touched.' },
  { pay: 5, text: 'There’s a wedding ring in the bait box, worn very thin. You ask about it for weeks. In the end the priest at Calder Haven takes it, and gives you five pounds for the lifeboat, and you don’t like to keep it, and you do.' }
];
/* pull it up. Gives what to call it, what to say about it and what it's worth */
function haul(G, T) {
  const n = near(G, T); if (!n) return null; const { p } = n, now = stamp(T, G.hours), soak = now - p.at; T.pots = pots(T).filter(q => q !== p); G.hours += 0.1; T.hauled = (T.hauled || 0) + 1;
  let seed = p.s; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647, g = ground(p.x, p.y); r(); r();
  const been = (T.fished || []).filter(([x, y, at]) => dist(x, y, p.x, p.y) < 0.25 && now - at < 60).length;
  if (soak < HOUR) return { name: 'Too soon', text: `It’s only been down for ${Math.max(5, Math.round(soak * 12) * 5)} minutes. There’s nothing in it yet except the bait, and something’s having a look at that.`, pay: 0 };
  T.fished = [...(T.fished || []), [p.x, p.y, now]].slice(-12);
  const odd = T.hauled > 3 && r() < 0.13 && ODD[(T.oddest || 0) % ODD.length]; if (odd) { T.oddest = (T.oddest || 0) + 1; T.catch = (T.catch || 0) + odd.pay; return { name: 'The creel', text: odd.text, pay: odd.pay }; }
  const k = Math.min(1, 0.45 + soak / 14) / (1 + been * 0.9), num = m => Math.min(6, Math.floor(m * k * (0.55 + 0.9 * r()) + 0.35)), L = num(g === 'rock' ? 2.6 : g === 'sand' ? 0.6 : 0), C = num(g === 'rock' ? 1.6 : g === 'sand' ? 4 : 1), W = num(g === 'mud' ? 4 : 1), pay = L * 5 + C * 2; T.catch = (T.catch || 0) + pay;
  const got = [L && some(L, 'lobster'), C && some(C, 'crab'), W && some(W, 'whelk')].filter(Boolean); const why = been ? ' You’ve had this ground already. It wants leaving alone for a night or two.' : g === 'mud' ? ' It’s too deep out here. Try close in, among the rocks.' : '';
  return { name: L > 1 ? 'A good one' : got.length ? 'The creel' : 'Nothing', text: (got.length ? `${cap(list(got))}.` : 'There’s nothing in it. The bait’s gone, so somebody’s had their supper.') + why, pay };
}
/* tied up: what they gave you for it. If you found your own way it's fresher, because you came straight in */
function sell(T, own) { const n = T.catch || 0; T.catch = 0; if (!n) return null; const pay = own ? Math.round(n * 1.5) : n; return { pay, t: 'Sold your catch on the dock.', sub: own ? 'You knew exactly where you’d been, and they paid you more for it.' : '' }; }
/* the clock goes slower near one, so that you don't go straight past */
const slow = (G, T) => { const n = T && T.gear.creels && !G.passing ? near(G, T) : null; return n ? Math.min(1, Math.max(0, (n.d - 0.06) / 0.25)) : 1; };
const rings = T => pots(T).map(p => ({ id: '', x: p.x, y: p.y, faint: 1, label: 'Creel' }));
/* a cork float with a stick through it, and a lamp in a jar. put(kind, part, matrix) draws a thing */
function scene(G, T, o, put, lamps) {
  for (const p of T.pots || []) { const d = dist(G.x, G.y, p.x, p.y); if (d > 1.2) continue; const k = o.calm ? 0 : 1, a = p.s % 7, m = o.sit(p.x * M, p.y * M, 0, 0.4, Math.sin(o.t * 1.1 + a) * 0.08 * k, Math.sin(o.t * 0.9 + a) * 0.14 * k, Math.sin(o.t * 1.2 + a) * 0.14 * k); if (d < 0.35) put('float', 0, m); lamps.push({ p: [m[8] * 0.86 + m[12], m[9] * 0.86 + m[13], m[10] * 0.86 + m[14]], c: [1, .72, .34], k: 0.34 + (o.calm ? 0 : 0.05 * Math.sin(o.t * 6 + a)), r: 0.7, soft: 40 }); }
}
window.Creels = { MOST, NEAR, pots, near, can, drop, haul, sell, slow, rings, scene, ground, deep };
})();
