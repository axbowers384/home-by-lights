/* quests.js: Challenges. Thirteen set trips, always the same, each with three stars to earn, and one more that changes every day. The first star is for getting there, and the autopilot can win that. The rest take some navigation.
   The stars are kept under their own name in the browser. The short ids are what's saved, so don't change them. */
(function () {
'use strict';
const P = window.Passages, { dist } = window.World, clock = P.clock, nm = id => P.place(id).name.replace(/^The /, 'the ');

/* ---------- the trips ----------
   x, y: where you start. leave, by: the time, in hours. mix: the weather, in the mixer's five steps. sky: which night. wrong: the lights that aren't as listed. tide: 1 north-east, -1 south-west, and how strong.
   stars: what the second and third are for. by: in time. own: no autopilot, and nobody telling you where you are. fix: you marked your position to within so many metres. sure: at least so many bearings, and every light identified correctly. clear: never touched the bottom */
const NOTE = (kind, id) => ({ kind, id, text: kind === 'odd' ? P.ODDLY[id] : P.OUT[id] });
const QUESTS = [
  { id: 'crossing', name: 'A clear night', to: 'far', x: 4.6, y: 5.6, leave: 18, by: 18.75, sky: 0, mix: { cloud: 0, sea: 0 }, tide: [1, 0.7], stars: ['by', 'own'],
    text: 'A short trip to Seal Rock under a full moon, with lights all round you.' },
  { id: 'leading', name: 'Two red lights', to: 'enough', x: 7, y: 3.6, leave: 19, by: 19.75, sky: 3, mix: {}, tide: [-1, 1], stars: ['own', ['fix', 200]],
    text: 'Port Merrin has two red lights behind it. When one is right above the other, the water’s deep all the way in.' },
  { id: 'channel', name: 'No moon', to: 'nearly', x: 5, y: 0.95, leave: 18.5, by: 19.5, sky: 1, mix: { cloud: 2 }, tide: [1, 1], stars: ['by', ['sure', 3]],
    text: 'A dark run along the bottom of the chart to Dunlin Bay. Two of the lights look alike, so count the seconds.' },
  { id: 'teeth', name: 'Past the Teeth', to: 'aunts', x: 7, y: 1, leave: 8.25, by: 9.25, sky: 3, mix: { haze: 1, wind: 2, sea: 2 }, tide: [1, 1.1], stars: ['own', 'clear'],
    text: 'The straight line to the Sisters goes over the Teeth, so don’t take it. The sun comes up on the way.' },
  { id: 'bank', name: 'Round Middle Bank', to: 'nearly', x: 5.9, y: 4.9, leave: 11, by: 12, sky: 4, mix: { wind: 2, sea: 2 }, tide: [-1, 1.2], stars: ['by', ['fix', 150]],
    text: 'Middle Bank lies between you and Dunlin Bay, and the tide is setting you onto it. Two buoys mark the edges. It’s broad daylight, for once.' },
  { id: 'altered', name: 'The list is wrong', to: 'thoughts', x: 4.4, y: 2.9, leave: 18.5, by: 19.5, sky: 4, mix: { cloud: 2 }, tide: [1, 1], wrong: [['odd', 'reconsider'], ['out', 'hours'], ['odd', 'aunts']], stars: [['sure', 3], 'own'],
    text: 'Three lights aren’t as printed tonight. Read the notice above the list of lights before you trust any of them.' },
  { id: 'snow', name: 'Snow over Stennay', to: 'interim', x: 7.4, y: 3, leave: 18, by: 19.25, sky: 2, mix: { cloud: 3, haze: 0, wet: 2, kind: 'snow', wind: 2, sea: 2 }, tide: [1, 1], stars: ['by', 'own'],
    text: 'It’s snowing, so you’ll only see the nearer lights. Work your way north from one to the next.' },
  { id: 'beacon', name: 'By ear', to: 'far', x: 7.7, y: 4.4, leave: 21, by: 21.75, sky: 2, mix: { cloud: 3, haze: 4, wind: 0, sea: 0 }, tide: [-1, 0.8], stars: ['own', ['fix', 300]],
    text: 'The haze is so thick that Seal Rock’s light won’t show until you’re close. Its foghorn and its radio beacon will.' },
  { id: 'gale', name: 'Gale to Gull Island', to: 'biscuit', x: 4.3, y: 3, leave: 19, by: 20, sky: 1, mix: { cloud: 3, haze: 1, wind: 4, sea: 4, wet: 1 }, tide: [-1, 1.2], stars: ['by', 'own'],
    text: 'A gale, a very rough sea and no moon. The green light on Gull Island only carries eight miles, and less tonight.' },
  { id: 'across', name: 'Right across the chart', to: 'enough', x: 0.8, y: 3.4, leave: 18, by: 19.75, sky: 2, mix: { cloud: 1, wind: 2, sea: 2, turn: 'building' }, tide: [-1, 1.25], stars: ['by', 'own', ['fix', 150]],
    text: 'From one side of the chart to the other, against the tide, with the weather getting worse behind you. This one has a fourth star.' },
  { id: 'race', name: 'Out by the Race', to: 'farrow', x: 11.7, y: 3.6, leave: 14.25, by: 15.25, sky: 0, mix: { cloud: 1, wind: 1, sea: 2 }, tide: [1, 1], stars: ['by', 'own'],
    text: 'Past the last light of the sound and on to Farrow, by the light on the Head and then the red one on the jetty, before the sun goes down.' },
  { id: 'chapel', name: 'The chapel, in haze', to: 'kirk', x: 16.2, y: 3.1, leave: 15.75, by: 16.75, sky: 3, mix: { haze: 2, wind: 1, sea: 1 }, tide: [-1, 1.1], stars: ['own', ['fix', 200]],
    text: 'Westward across the outer sound to Kirk Holm. The lights are a long way apart, and the haze puts half of them out. It gets dark as you go.' },
  { id: 'deep', name: 'Over the Deep', to: 'ward', x: 13.1, y: 3.5, leave: 20, by: 21, sky: 1, mix: { cloud: 2, wind: 3, sea: 3 }, tide: [-1, 1.2], stars: ['by', 'own', 'clear'],
    text: 'Straight across the deepest water on the chart, with no moon and a big swell. One light is all there is on the far side. This one has a fourth star.' }
];
/* ---------- tonight's trip ---------- picked by the date, so it's the same for everybody that day, and different tomorrow */
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; let made = null; const trips = {};
/* dealing one sets the tide and the faulty lights, so it's only done when a trip is being offered. Otherwise it's whichever one you last saw */
function today(fresh) {
  const day = dayKey(); if (made && (!fresh || made.day === day)) return made; let s = 7; for (const c of day) s = (Math.imul(s, 31) + c.charCodeAt(0)) | 0;
  const usual = Math.random, random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let trip; Math.random = random; try { trip = P.deal('any', 'any'); } finally { Math.random = usual; }
  return made = trips[day] = { id: 'today', name: 'Today’s trip', day, to: trip.to, leave: trip.hours, by: trip.by, stars: ['by', 'own', ['fix', 200]], trip, text: `Today’s trip is to ${nm(trip.to)}, setting out at ${clock(trip.hours)}. Everybody playing today gets this one, in this weather. There’s another tomorrow.` };
}
/* what you've won on each day's trip, by date. Kept apart from the other stars */
const NIGHTLY = 'enough.nightly'; let nightly = {};
try { const b = JSON.parse(localStorage.getItem(NIGHTLY)); if (b && typeof b === 'object') for (const k in b) if (/^\d{4}-\d\d-\d\d$/.test(k) && b[k] && Array.isArray(b[k].stars)) nightly[k] = b[k]; } catch (e) {}
/* how many days running, up to today, or up to yesterday if you haven't sailed yet today */
function running() { const d = new Date(); d.setHours(12); let n = 0; if (!nightly[dayKey(d)]) d.setDate(d.getDate() - 1); while (nightly[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); } return n; }
const kept = q => q.id === 'today' ? nightly[q.day] : book[q.id];
function keep(q, r) { if (q.id === 'today') nightly[q.day] = r; else book[q.id] = r; try { localStorage.setItem(q.id === 'today' ? NIGHTLY : KEY, JSON.stringify(q.id === 'today' ? nightly : book)); } catch (e) {} }
/* the challenge that a trip belongs to. Tonight's may have become yesterday's while you were out */
const of = G => G.quest === 'today' ? trips[G.day] || today() : quest(G.quest);
const quest = id => id === 'today' ? today() : QUESTS.find(q => q.id === id), kinds = q => ['there', ...q.stars].map(s => Array.isArray(s) ? s : [s]), TOTAL = QUESTS.reduce((n, q) => n + kinds(q).length, 0);
const STARS = {
  there: { ask: q => `Reach ${nm(q.to)}`, won: () => true },
  by: { ask: q => `Be there by ${clock(q.by)}`, won: (G, q) => G.hours <= q.by + 1e-6 },
  own: { ask: () => 'Don’t use the autopilot, or ask where you are', won: G => !G.helped },
  fix: { ask: (q, n) => `Cross two bearings and mark your position to within ${n} metres, without the autopilot`, won: (G, q, n) => !G.helped && G.fixes.some(f => !f.told && f.lines > 1 && dist(f.x, f.y, f.tx, f.ty) * 1852 <= n) },
  sure: { ask: (q, n) => `Take ${['', 'one bearing', 'two bearings', 'three bearings', 'four bearings'][n]}, and get every light right`, won: (G, q, n) => G.bearings >= n && !G.wrong.length },
  clear: { ask: () => 'Never touch the bottom, without the autopilot', won: G => !G.helped && !G.aground }
};
/* the things to do, and which of them you've done: ever, and on this trip if there's one to judge */
function goals(q, G) { const had = (kept(q) || {}).stars || []; return kinds(q).map(([k, n]) => ({ k, text: STARS[k].ask(q, n), had: had.includes(k), won: G ? !!STARS[k].won(G, q, n) : false })); }

/* ---------- what you've won ---------- { id: { stars: [kinds], best: the quickest trip, in minutes } } */
const KEY = 'enough.quests'; let book = {};
try { const b = JSON.parse(localStorage.getItem(KEY)); if (b && typeof b === 'object') for (const q of QUESTS) if (b[q.id] && Array.isArray(b[q.id].stars)) book[q.id] = b[q.id]; } catch (e) {}
const count = id => { const q = quest(id), had = (kept(q) || {}).stars || []; return kinds(q).filter(([k]) => had.includes(k)).length; }, won = () => QUESTS.reduce((n, q) => n + count(q.id), 0);
/* the trip's over: add what it won. Gives how many stars are new */
function settle(G) {
  const q = of(G), was = kept(q) || { stars: [] }, got = goals(q, G).filter(g => g.won), fresh = got.filter(g => !g.had).length, mins = Math.max(1, Math.round((G.hours - q.leave) * 60));
  keep(q, { stars: [...new Set([...was.stars, ...got.map(g => g.k)])], best: was.best ? Math.min(was.best, mins) : mins }); return { fresh, mins, was: was.best || 0 };
}
/* the next one that still has stars to win, after this one */
function after(id) { const i = QUESTS.findIndex(q => q.id === id), n = QUESTS.length; for (let k = 1; k < n; k++) { const q = QUESTS[(i + k) % n]; if (count(q.id) < kinds(q).length) return q.id; } return QUESTS[(i + 1) % n].id; }
/* a trip the boat can sail */
function deal(id) {
  if (id === 'today') { const q = today(true); return { ...q.trip, quest: id, day: q.day }; }
  const q = quest(id), notices = (q.wrong || []).map(w => NOTE(...w)), tide = { flow: q.tide[0], k: q.tide[1], top: q.leave };
  return { ...P.fixed({ to: q.to, night: 'own', sky: q.sky, look: { cover: 0.5, aurora: q.id === 'across' ? 0.8 : 0, frost: q.mix.kind === 'snow' ? 0.6 : 0.3, sea: 1 }, hours: q.leave, notices, tide }, q.mix, { x: q.x, y: q.y }), by: q.by, quest: id };
}
window.Quests = { today, of, running, QUESTS, TOTAL, quest, goals, count, won, settle, after, deal, stars: id => kinds(quest(id)).length, best: id => (kept(quest(id)) || {}).best || 0 };
})();
