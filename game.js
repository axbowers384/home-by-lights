/* game.js: the boat, the sight, the strip, the pencil and the way home. */
{
'use strict';
const { W, H, D2R, LIGHTS, PLACES, elevAt, bearing, dist, norm360, shine, reach, stream, tonight, through, pier, HARBOUR, M, dock, way, room } = window.World, P = window.Passages, R = window.Round, Q = window.Quests, { Life, Air, Finds, Talk, Squall, Calls, Omens, Story, Post, Keep } = window, { HOUSE } = window.Props;
const $ = id => document.getElementById(id), ship = $('ship');
const SPEED = [0, 4, 8], EYE = 2.5, RUSH = 20, PXS = 15;         // knots; metres; how fast the clock runs under way; strip pixels a second
const Prefs = window.Prefs; let calm = Prefs.still();          // calm: nothing sways or drifts. It can change while you play, so tick asks each frame
const TAP = matchMedia('(pointer: fine)').matches ? 'Click' : 'Tap';
const pad = (n, k = 3) => String(Math.round(n)).padStart(k, '0'), deg = b => pad(Math.round(b) % 360) + '°';
const clock = P.clock;
const turn = (a, b) => ((b - a + 540) % 360) - 180;              // shortest way round from a to b
const nm = id => P.place(id).name.replace(/^The /, 'the ');       // a place, in the middle of a sentence
const reading = () => $('help').open || $('logbook').open || $('ports').open || $('settings').open || $('record').open;
const metres = d => { const step = d > 120 ? 50 : 10; return `${Math.max(10, Math.round(d / step) * step)} metres`; };      // a round number, so a warning isn't a string of figures
const far = d => d < 0.095 ? `${Math.max(10, Math.round(d * 185.2) * 10)} metres` : `${d.toFixed(1)} miles`;

/* ---------- state. G is plain data, so it can be put away and taken out again ---------- */
const fresh = () => ({ phase: 'title', ...P.FIRST, x: 5.93, y: 5.2, heading: 57, want: 57, speed: 0, throttle: 0, dr: null, lines: [], fixes: [], account: [], track: [], course: null, legTo: 0, run: 0, bearings: 0, wrong: [], asked: 0, aground: 0, ghost: 0, done: false, named: {}, legs: 0, pilot: null, turned: 0, round: null, from: '', left: true, way: [], plotted: 0, auto: 0, helped: 0, vague: 0 });
let G = fresh();
let az = 55, pitch = 3, lock = null, glass = false, fov = 62, lamp = 'white', adapt = 1, pending = null, seen = '', sightI = null, offX = 0, offY = 0, note = null, reveal = 0, marked = null, litRow = -1, tab = 'chart', arrivedAt = 0, mode = 'single', stirred = 0, dim = 1, swing = false, wasHead = 0;      // swing: the view's coming round to look ahead
let flashes = 0, wasOn = false, guide = null;                  // flashes counted from the light in the sight; what the pilot is pointing at
let bound = P.place('enough'), sky = window.Sky.nights[0], wx = { vis: 1, snow: 0, f: 0 };   // tonight's harbour, sky and weather
const samples = []; const K = LIGHTS.map(() => ({ k: 0, d: 99 }));
let blown = [0, 0, 0, 1], over = Math.random() * 40000;                              // how far the wind has carried the rain, how long it's been falling and how fast; the same for the clouds, in seconds of an ordinary wind
let baked = null, wetness = 0, shelter = 1, glide = null, metShip = '', metAt = -99;      // the waves, once they're worked out; how wet the windows are; how sheltered it is; coming alongside; the last ship to sound her horn
let danger = null, turnFirst = null, touchedAt = -99, held = 0;      // land ahead; turn before going on; when you last touched something; a steering button or key held down
let sea = null, chart = null, pace = 0, last = 0, now = 0, frame = 0, quality = 1, slow = 0;

/* ---------- canvases ---------- */
const hud = $('hud'), hc = hud.getContext('2d'), tape = $('tape'), tc = tape.getContext('2d');
let vw = 1, vh = 1, tw = 1, th = 1; const DPR = () => Math.min(2, devicePixelRatio || 1);
function sizeView() { const r = $('view').getBoundingClientRect(); vw = Math.max(2, r.width); vh = Math.max(2, r.height); const d = DPR(); hud.width = vw * d; hud.height = vh * d; const q = Math.min(sea && sea.fine ? 1.5 : 1.75, d) * quality; $('sea').width = Math.max(2, Math.round(vw * q)); $('sea').height = Math.max(2, Math.round(vh * q)); }
function sizeTape() { const r = $('strip').getBoundingClientRect(); tw = Math.max(2, r.width); th = Math.max(2, r.height); const d = DPR(); tape.width = tw * d; tape.height = th * d; }
const seen1 = new ResizeObserver(sizeView), seen2 = new ResizeObserver(sizeTape), seen3 = new ResizeObserver(() => chart && chart.resize());

/* two ways to draw it: the full picture (fine.js) and a light one (sea.js) for slower machines */
let lightSea = null, fineSea = null, detail = 'full', swapping = false; try { detail = localStorage.getItem('enough.detail') || 'full'; } catch (e) {}
function useSea(kind, said) { const to = kind === 'full' ? fineSea : lightSea; if (!to || to === sea) return; swapping = true; const c = $('sea'); c.style.opacity = 0; setTimeout(() => { sea = to; quality = 1; slow = 0.016; limit = 0.023; before = 0; tick.hold = 0; sea.rebuild(); sizeView(); c.style.opacity = 1; swapping = false; if (said) say(said, 9); }, calm ? 0 : 420); }
function wantDetail(d, said) { detail = d; try { localStorage.setItem('enough.detail', d); } catch (e) {} $('bDetail').textContent = d === 'full' ? 'Detail: full' : 'Detail: light'; if (d === 'full' && !fineSea) raiseFine(); else useSea(d, said); }
let raising = false; async function raiseFine() {
  if (raising || fineSea) return; raising = true; $('bDetail').disabled = true;
  try { const w = baked = await window.Water.get(); const c = $('sea'); c.style.opacity = 0; await new Promise(r => setTimeout(r, calm ? 0 : 420)); fineSea = window.Fine.create(c, window.Sky, w); c.style.opacity = 1; } catch (e) { console.error(e); $('sea').style.opacity = 1; }
  raising = false; $('bDetail').disabled = false; if (fineSea) { if (detail === 'full') useSea('full'); } else { $('bDetail').disabled = true; $('bDetail').textContent = 'Detail: light'; if (sea) sea.rebuild(); }
}

/* view geometry: matches sea.js and fine.js */
const spread = () => { const a = vw / vh, t = Math.tan(fov * D2R / 2); return { h: t * Math.sqrt(a), v: t / Math.sqrt(a) }; };
const perPx = () => 2 * Math.atan(spread().h) / D2R / vw;        // degrees of bearing to a pixel, near the middle

/* ---------- the list ---------- */
const INKS = { W: '#f4efdf', R: '#ff4a36', G: '#35d98d' };
function rhythm(cv, L) { const d = DPR(), w = 300, h = 13; cv.width = w * d; cv.height = h * d; const c = cv.getContext('2d'); c.scale(d, d); c.fillStyle = '#0a1216'; c.fillRect(0, 0, w, h); for (let p = 0; p < 20; p += L.T) for (const [s, du, col] of L.seq) { c.fillStyle = INKS[col || L.col]; const x = (p + s + 0.35) * PXS; if (x < w) c.fillRect(x, 0, Math.max(3, du * PXS), h - 3); } c.fillStyle = '#5d6f77'; for (let s = 0; s <= 20; s++) c.fillRect(s * PXS, h - (s % 5 ? 2 : 3), 1, 3); }
$('list').innerHTML = LIGHTS.map((L, i) => `<li><button data-i="${i}"><i>${L.ch}</i><b>${L.no}. ${L.name}</b><canvas></canvas><s></s><em>${L.d} ${L.h} m, seen ${L.r} miles. <q>${L.n}</q></em><u></u></button></li>`).join('');
const rows = [...$('list').querySelectorAll('button')]; rows.forEach((b, i) => { rhythm(b.querySelector('canvas'), LIGHTS[i]); b.addEventListener('click', () => pending ? nameIt(i) : openRow(i === litRow ? -1 : i)); });
/* scroll the list so a row sits just under its heading */
function bringUp(b) { const box = $('book'), gap = (b.getBoundingClientRect().top - box.getBoundingClientRect().top) / (box.getBoundingClientRect().height / box.offsetHeight || 1) - $('bookHead').offsetHeight; box.scrollTo({ top: box.scrollTop + gap - Math.max(8, (box.clientHeight - $('bookHead').offsetHeight) * 0.25), behavior: calm ? 'auto' : 'smooth' }); }
function openRow(i, scroll) { litRow = i; rows.forEach((b, j) => b.classList.toggle('open', j === i)); if (scroll && i >= 0) { bringUp(rows[i]); } chart && chart.touch(); }
function showTab(t) { tab = t; ship.dataset.tab = t; for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.tab === t); if (t === 'chart' && chart) requestAnimationFrame(() => chart.resize()); }
for (const b of $('tabs').children) b.addEventListener('click', () => showTab(b.dataset.tab));

/* ---------- saying things ---------- */
/* by day, nobody ought to say tonight */
const daily = t => P.daylit(G.hours) && !G.story ? t.replace(/\bTonight\b/g, 'Today').replace(/\btonight\b/g, 'today') : t;
function say(t, secs = 7) { note = { t: daily(t), until: now + secs }; hintNow(); }
let hintText = '';
function hintNow() { const t = note && now < note.until ? note.t : advice(); if (t !== hintText) { hintText = t; $('hint').textContent = t; } }
function advice() {
  if (guide) return guide.text;
  if (pending && pending.clue) return `Choose the light that ${pending.first ? 'flashes four times every 20 seconds' : 'flashes once every five seconds'} from the list. It bears ${deg(pending.b)} from the bell.`;
  if (pending) return `Now find the light with the same pattern in the list and choose it. Your bearing was ${deg(pending.b)}.`;
  const live = G.lines.filter(l => !l.used && l.fade > 0.35), front = K[13].k > 0.1 && K[14].k > 0.1, to = nm(bound.id), tap = TAP.toLowerCase();
  if (G.astray && !G.course && !danger && !live.length && !entry()) return `There shouldn’t have been land there, so you’re not where you thought. Take bearings on two lights, then plot again.${G.astray > 1 ? ' If you’re stuck, open Help and press Show me where I am.' : ''}`;
  if (helping() && !danger) return G.auto ? `The autopilot is taking you to ${G.story ? where() : 'whoever’s out there'}.` : G.dr && !G.course && dist(G.x, G.y, G.call.x, G.call.y) > 0.4 ? `Press Plot course to sail to ${where()}, or steer for the marker yourself.` : 'Steer for the marker. Slow down when you’re close.';
  if (G.squall && !danger) { const q = G.squall, on = Squall.off(G) <= 40; return q.t < Squall.HIT ? on ? 'Your bow’s towards it. Hold on.' : `The squall’s coming from the south-west, ${whereabouts(q.from)}. Turn the bow into it.` : q.fell ? 'It’s passing over you.' : on ? 'You’re taking it on the bow. Hold her there.' : 'The sea’s coming aboard. Turn the bow into it.'; }
  if (G.auto) return `The autopilot is taking you to ${where()}. ${eta()}`;
  { const p = haven(); if (p && (danger || !G.plotted)) return G.story ? `This is ${p.name}, but the story’s taking you to ${to}, so you can’t tie up here.` : `This is ${p.name}. Your trip’s to ${to}, but you can stop here on the way: press Tie up here.`; }
  const e = entry(); if (danger && arriving()) return danger.stopped ? `The boat has stopped, because there’s land ${metres(danger.d)} ahead. Press Steer for the way in, and she’ll go round it to ${to}.` : `There’s land ${metres(danger.d)} ahead. ${Math.abs(turn(G.heading, e.b)) > 12 ? `The way ${e.round ? 'round to' : 'in to'} ${to} is ${whereabouts(e.b)}. ` : ''}Press Steer for the way in.`;
  if (turnFirst && !G.throttle && !danger) return 'The boat’s turning first. It’ll go on when it’s round.';
  if (danger) return danger.stopped ? `The boat has stopped, because there’s land ${metres(danger.d)} ahead. Press Turn away from land.` : `There’s land ${metres(danger.d)} ahead. Turn ${danger.side < 0 ? 'left' : 'right'}.`;
  if (e) {
    if (G.inn) return e.i ? `The boat’s steering itself up the channel to ${to}. It’ll tie up when it reaches the landing.` : `The boat’s steering itself to the way in at ${to}. ${P.WORDS[bound.id].near}`;
    if (e.last) return `The landing at ${to} is ${whereabouts(e.b)}. Steer for the marker and you’ll tie up by yourself when you get there.${e.inside ? ' Keep red lights on your left and green on your right.' : ''}`;
    if (e.round) return `There’s land between you and ${to}. The marker shows the way round it, ${whereabouts(e.b)}. Steer for that first, or press Steer for the way in.`;
    return `The way in to ${to} is ${whereabouts(e.b)}, between the red and green lights. ${P.WORDS[bound.id].near} Press Steer for the way in.`;
  }
  if (live.length >= 2 && chart.crossings(live).length) return `Your two lines cross at the ring on the chart, so that’s where you are. ${TAP} the ring, then press I’m here.`;
  if (live.length >= 2) return 'Those lines don’t cross, so one light may have been matched wrongly. Take another bearing.';
  if (live.length === 1 && (!G.dr || !G.throttle || G.astray)) return 'You’re somewhere along that line. Take a bearing on a second light to find out exactly where.';
  if (G.course) return `Sailing to ${G.plotted ? where() : 'your mark'}. ${carried()}`;
  if (G.free && G.dr && sightI === null && !oddNow && Post.now() && !G.ringing) return `${carrying()} Press Plot course to take it there, or go anywhere you like: ${tap} the chart, or press Landings.${Finds.count() ? '' : ' A small light low on the water is worth a look.'}`;
  if (G.free && G.dr && sightI === null && !oddNow) return Finds.count() ? `Go where you like. ${TAP} the chart to steer for a place, or press Landings to be taken to one. The logbook has what you’ve heard.` : `Go where you like. There are ${Finds.FINDS.length} things to find out here, and a small light low on the water is a good place to start.`;
  if (G.dr && !G.throttle && !G.free) return `Press Plot course to sail to ${to} yourself, or Autopilot to be taken there.`;
  if (sightI !== null && seen) return 'Watch the black strip until the pattern repeats, then press Take bearing.';
  if (sightI !== null) return 'Hold it there. The black strip below is recording the light’s flashes.';
  return G.dr ? `To check your position, press Stop, then ${tap} a flashing light.` : `First, find out where you are. Drag the view to look round, and ${tap} any flashing light. Or press Autopilot to be taken there.`;
}

/* when the autopilot will have you there, to the nearest five minutes, so the line isn't always changing */
function eta() {
  const t = G.hours + window.Route.length(G.x, G.y, G.way) / SPEED[2]; if (t - G.hours < 0.09 || (G.eta && G.eta - G.hours < 0.09 && t - G.eta < 0.09 && G.eta > G.hours - 0.05)) return 'You’re nearly there.';
  if (!G.eta || Math.abs(t - G.eta) > 0.07) G.eta = Math.round(t * 12) / 12; return `You’ll arrive at about ${clock(G.eta)}.`;
}
/* how far the tide could have taken you off your course since you last marked your position, and whether it's time to check: only when it's a lot, or there's land about.
   If you marked the wrong place, it doesn't say so */
function carried() {
  const f = G.fixes[G.fixes.length - 1], m = G.dr ? Math.hypot(G.dr[0] - G.x - (f ? f.x - f.tx : 0), G.dr[1] - G.y - (f ? f.y - f.ty : 0)) * M : 0, way = G.tide.flow > 0 ? 'north-east' : 'south-west';
  if (m < 120) return `The tide is pushing you ${way}, but it can’t have taken you far yet.`;
  if (m < 330) return `The tide is pushing you ${way}. It could have moved you a couple of hundred metres.`;
  if (m < 650 && room(G.x, G.y) > m * 2.2) return `The tide could have pushed you a quarter of a mile to the ${way}, but there’s plenty of water round you.`;
  return `The tide could have pushed you ${m < 650 ? 'a quarter of a mile' : m < 1150 ? 'half a mile' : m < 1700 ? 'three quarters of a mile' : 'a mile or more'} to the ${way} by now. Press Stop, then take two bearings.`;
}

/* ---------- the pilot: talks a newcomer through one whole passage ---------- */
const PILOT = [
  { light: 4, need: 2, seen: 'One flash, then five seconds of dark.', tell: 1,
    turn: 'There’s a lighthouse in the ring.', name: 'Now match it in the list of lights. Number 5, the Anvil, has the same pattern as your strip: one flash every five seconds. Choose it.' },
  { light: 5, need: 2, seen: 'Lit nearly all the time, with a short gap every six seconds.',
    turn: 'You’re somewhere on that pencil line. A second light will say where.', name: 'Which light in the list has long bars and short gaps? Choose it.' },
  { mark: 'Two lines, and they cross in one place. That’s where you are.' },
  { aim: [7.35, 4.4], say: 'Now you know where you are. Home is Port Merrin, on the right of the chart.' },
  { leg: ['The boat is steering itself to your mark. The clock runs fast until it stops.', 'The dashed line is the track you planned. The tide will push you off it.', 'Try the binoculars on the lighthouse to the north-east, the one with the beams.', `${TAP} any light on the chart to read about it.`, 'Nearly there. When the boat stops, you’ll check where you really are.'] },
  { light: 11, need: 2, seen: 'White, then red, then white again.',
    turn: 'The tide has been pushing you sideways, so check where you are.', name: 'Choose the one that goes white, red, white, red.' },
  { light: 10, need: 4, seen: 'Four quick flashes, then a long wait.', turn: 'One more, to cross it.', name: 'Which light has four flashes close together? Choose it.' },
  { mark: 'The arrow is where you thought you were. The ring is where you are. The gap is the tide.' },
  { aim: [7.82, 4.59], near: 0.14, say: 'Now get on the line that leads into the harbour.' },
  { leg: ['Just a short hop, to get on the line.'] },
  { light: 13, or: 14, need: 1, leads: 1, turn: 'Find two red lights, one above the other. They mark the way in.' },
  { steer: 'While the upper light stands directly over the lower one, the water’s deep. Head straight for them.' },
  { home: ['If the lower light slides to one side, steer that way.', 'Nearly there.'] }
];
const onScreen = L => Math.abs(turn(az, bearing(G.x, G.y, L.x, L.y))) < Math.atan(spread().h) / D2R - perPx() * 26;
const PAGE = { t: 0 };
function toStep(n) { const P = G.pilot; P.s = n; P.n0 = G.bearings; P.f0 = G.fixes.length; P.g0 = G.legs; P.miss = 0; PAGE.t = now; const st = PILOT[n]; if (chart && G.dr && st.aim) { showTab('chart'); showBoth(G.dr, st.aim); } if (chart && st.mark) reveal2(); return pilotNow(); }
function pilotNow() {
  const P = G.pilot, st = PILOT[P.s], age = now - PAGE.t;
  if (st.light !== undefined) {
    const L = LIGHTS[st.light], mine = i => i === st.light || (st.or && i === st.or);
    if (!st.leads && G.lines.some(l => l.i === st.light && l.n > P.n0)) return toStep(P.s + 1);
    if (st.leads && mine(sightI) && flashes >= 1) return toStep(P.s + 1);
    if (pending) return pending.real !== st.light ? { text: 'That’s a different light. Press Cancel, and take the one in the ring.', point: 'bBear', light: st.light } : { text: st.name, row: st.tell || P.miss || now - pending.t > 16 ? st.light : -1 };
    if (K[st.light].k < 0.03 && !(st.or && K[st.or].k >= 0.03)) return age > 4 && st.leads ? toStep(5) : { text: age > 4 ? 'That light can’t be seen from here. Press Skip the lesson, and use any two lights you can see.' : st.turn };
    if (!mine(sightI)) { const d = turn(az, bearing(G.x, G.y, L.x, L.y)); return { text: st.turn + ' ' + (onScreen(L) ? `${TAP} the ${st.turn.includes('ring') ? 'ring' : 'ringed light'} to bring it to the middle.` : `It’s to your ${d < 0 ? 'left' : 'right'}. Drag the view until you see ${'a ring'}.`), light: st.light }; }
    if (flashes < st.need) return { text: 'Good. Now watch the black strip below. It draws the light as it flashes, so you can see its pattern.', light: st.light, strip: 1 };
    return { text: st.seen + ' Press Take bearing.', point: 'bBear', light: st.light };
  }
  if (st.mark) { if (G.fixes.length > P.f0) return toStep(P.s + 1); return popAt ? { text: 'That’s the place. Press I’m here.', point: 'pHere' } : { text: `${st.mark} ${TAP} the ring on the chart.` }; }
  if (st.aim) { if (G.course) return toStep(P.s + 1); if (st.near && G.dr && dist(...G.dr, ...st.aim) < st.near) return toStep(P.s + 2); return popAt ? { text: 'Press Steer for here.', point: 'pSteer', aim: st.aim } : { text: `${st.say} ${TAP} the spot I’ve marked on the chart.`, aim: st.aim }; }
  if (st.leg) { if (G.legs > P.g0) return toStep(P.s + 1); if (!G.course) return toStep(P.s - 1); if (!G.throttle) return { text: 'You’ve stopped. Press Full to carry on.', engine: 1 }; return { text: st.leg[Math.min(st.leg.length - 1, Math.floor(age / 11))] }; }
  if (st.steer) { if (G.throttle) return toStep(P.s + 1); return sightI === 13 || sightI === 14 ? { text: st.steer + ' Press Steer this way.', point: 'bSteer' } : { text: `${TAP} the two red lights again, to bring them to the middle.`, light: 13 }; }
  if (!G.throttle) return toStep(P.s - 1); return { text: st.home[Math.min(1, Math.floor(age / 12))] };
}
/* show what he's pointing at */
let pointed = null;
function pointAt(o) { const el = !o ? null : o.point ? $(o.point) : o.engine ? $('engine').lastElementChild : o.row >= 0 ? rows[o.row] : null; if (el === pointed) return; pointed && pointed.classList.remove('point'); pointed = el; if (el) { el.classList.add('point'); if (o.row >= 0) { bringUp(el); } } }
function runPilot() { const was = guide && guide.aim; guide = G.pilot && G.phase === 'sail' ? pilotNow() : null; $('strip').classList.toggle('point', !!(guide && guide.strip)); pointAt(guide); if ((guide && guide.aim) || was) chart.touch(); }
function ashore() { G.pilot = null; ship.classList.remove('piloted'); applyView(); runPilot(); chart.touch(); note = null; hintNow(); requestAnimationFrame(() => chart.resize()); }
$('bAshore').addEventListener('click', () => { ashore(); say('You’ve left the lesson. Take bearings on two lights to find where you are, then press Plot course.'); });
/* move the chart so that what matters can be seen */
function showBoth(a, b) { const [w, h] = chart.size(), s = Math.min(chart.V.s, (w - 120) / Math.max(0.5, Math.abs(a[0] - b[0])), (h - 120) / Math.max(0.5, Math.abs(a[1] - b[1]))); chart.look((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, s); }
function reveal2() { const c = chart.crossings(G.lines.filter(l => l.fade > 0.35)); if (!c.length) return; const [x, y] = c.reduce((p, q) => q[2] > p[2] ? q : p), [w, h] = chart.size(), a = chart.X(x), b = chart.Y(y); if (G.dr) showBoth(G.dr, [x, y]); else if (a < 50 || b < 50 || a > w - 70 || b > h - 50) chart.look(x, y); }

/* ---------- the sight ---------- */
function nearestLight(within) { let best = null, bd = within; for (const L of LIGHTS) { if (K[L.i].k < 0.03) continue; const d = Math.abs(turn(az, bearing(G.x, G.y, L.x, L.y))); if (d < bd) { bd = d; best = L.i; } } return best; }
function tryLock(tol = 0.05) { lock = pitch < 14 ? nearestLight(perPx() * vw * tol) : null; }
function starName() { const m = window.Sea.eqMatrix(G.hours, sky), a = az * D2R, p = pitch * D2R, f = [Math.sin(a) * Math.cos(p), Math.cos(a) * Math.cos(p), Math.sin(p)]; let best = null, bd = Math.cos(perPx() * 26 * D2R); const s = window.Sky; const test = (v, n) => { const c = v[0] * f[0] + v[1] * f[1] + v[2] * f[2]; if (c > bd) { bd = c; best = n; } }; for (const [i, n] of s.names) test(window.Sea.mul(m, window.Sea.unit(s.stars[i][0], s.stars[i][1])), n); sky.planets.forEach((p, i) => test(window.Sea.mul(m, window.Sea.unit(p[0], p[1])), s.planetNames[i])); test(window.Sea.moonDir(G.hours, sky), 'The moon'); return best; }

function takeBearing() {
  if (G.phase !== 'sail') return; if (pending) { cancelNaming(); return; }
  if (sightI === null && window.Radio.beacon()) return beaconBearing();
  if (sightI === null && oddNow) return say(`That light isn’t in the list or on the chart, so there’s nowhere to rule a line from. It bears ${deg(oddNow.b)}.`, 9);
  if (sightI === null) return say(Life.inSight(G.x, G.y, az, 2.5, wx.vis) ? 'That’s a ship, and ships move, so a bearing on it won’t help. Find a lighthouse.' : 'There’s no light in the middle of the view. Drag until one is, or click on it.');
  if (!seen) return say('Wait until it flashes.', 4);
  const L = LIGHTS[sightI], g = (Math.random() + Math.random() + Math.random() - 1.5) * 0.7;
  pending = { b: norm360(bearing(G.x, G.y, L.x, L.y) + g), at: clock(G.hours), real: L.i, run: G.run, t: now }; pickLight('Choose the light with the same pattern as your strip.');
}
/* open the list, to choose a light from it */
function pickLight(how) {
  ship.classList.add('naming'); $('bBear').textContent = 'Cancel'; $('bookSub').textContent = how; note = null; house ? setDesk(1) : setWide(false); $('book').scrollTop = 0; showTab('book'); closePop(); chart.touch(); hintNow();
}
/* the beacon at Seal Rock: turn until it goes quiet, and that's where it is */
const beaconOff = () => turn(az, bearing(G.x, G.y, LIGHTS[10].x, LIGHTS[10].y));
function beaconBearing() {
  if (Math.abs(beaconOff()) > 14) return say('The beacon’s tone is still too loud. Turn the view until it fades out, then take the bearing.');
  pending = { b: norm360(az + (Math.random() - 0.5) * 0.8), at: clock(G.hours), real: 10, run: G.run, t: now }; nameIt(10); say(`You have a bearing on Seal Rock, ${deg(G.lines[G.lines.length - 1].b)}. It’s drawn on the chart.`, 8);
}
const SUB = $('bookSub').textContent;
function cancelNaming() { pending = null; ship.classList.remove('naming'); $('bBear').textContent = 'Take bearing'; $('bookSub').textContent = SUB; hintNow(); }
function nameIt(i) {
  if (pending.clue) { if (pending.real !== i) return say(`Not ${LIGHTS[i].name.replace(/^The /, 'the ')}. Compare the patterns in the list again.`, 6); cancelNaming(); Finds.rule(); window.Sound.pencil(); chart.touch(); if (!ruleNext()) { showTab('chart'); const c = ruled().find(q => q.for === 'steeple'); if (c) requestAnimationFrame(() => chart.look(c[0], c[1])); say('Both lines are on your chart. Where they cross is where the bell should be.', 12); } return; }
  if (G.pilot && pending.real !== i) { G.pilot.miss = 1; return say(`It isn’t ${LIGHTS[i].name}. Compare the strip with the patterns in the list. The right one is marked.`, 6); }
  const p = pending; cancelNaming(); G.bearings++; if (p.real !== i) G.wrong.push([p.real, i]);
  G.lines = G.lines.filter(l => l.i !== i || G.run - l.run > 0.25); G.lines.push({ i, id: G.bearings, n: G.bearings, b: p.b, at: p.at, run: p.run, fade: 1 });
  G.named[i] = `${deg(p.b)}  ${p.at}`; rows[i].querySelector('u').textContent = 'Bearing ' + G.named[i]; openRow(-1); showTab('chart'); window.Sound.pencil(); chart.touch(); hintNow(); requestAnimationFrame(reveal2);
}

/* ---------- chart: marks and courses ---------- */
function mark(x, y) {
  const live = G.lines.filter(l => l.fade > 0.35); G.astray = G.vague = 0; G.dr = [x, y]; G.fixes.push({ x, y, tx: G.x, ty: G.y, at: clock(G.hours), lines: G.bearings }); G.account.push(null, [x, y]); if (G.course && !G.plotted) { G.want = bearing(x, y, ...G.course); G.legTo = G.run + dist(x, y, ...G.course); }
  live.forEach(l => { l.used = 1; }); window.Sound.pencil(); chart.touch(); note = null; if (G.course && G.plotted) plot(); hintNow();
}
function setLeg(p) { G.course = p; G.want = bearing(...G.dr, ...p); G.legTo = G.run + dist(...G.dr, ...p); }
function steerFor(x, y) { const n = through(...G.dr, x, y); if (n >= 0) return say(`That course goes through the ${NAMED[n]}. ${wayPast(...G.dr)} between the red light and the green. Go there first, or press Plot course.`, 10); autopilot(false); G.way = []; G.plotted = 0; G.inn = 0; G.spot = null; G.pick = ''; setLeg([x, y]); if (!G.throttle) engine(2); chart.touch(); window.Sound.pencil(); note = null; hintNow(); }
/* exploring, the autopilot and Plot course go to the place you picked on the chart, or the landing you picked (G.pick), or else to the nearest harbour */
const helping = () => !!((G.help || G.story) && G.call && G.call.state === 'seen');      // on your way to somebody in trouble
const target = () => helping() ? G.call.at : G.free && G.spot ? G.spot : bound.id, where = () => helping() ? G.story ? Story.leg(G.story).seek.label.replace(/^./, c => c.toLowerCase()) : 'the light you saw' : G.free && G.spot ? Post.now() && G.spot.join() === Post.SEA.join() ? 'Middle Bank' : 'the place you picked' : nm(bound.id);
/* with nothing else picked, you take the letter where it's going (post.js) */
const carrying = () => { const l = Post.now(); return l.to === 'sea' ? 'You’ve a letter to put over the side at Middle Bank.' : `You’ve a letter for ${l.who}, at ${nm(l.to)}.`; };
function mail() { const l = Post.now(); if (!G.free || helping() || G.spot || G.pick || !l || (l.to === G.from && !G.left)) return; if (l.to === 'sea') G.spot = [...Post.SEA]; else { G.pick = l.to; G.left = true; } }
const nowhere = () => mail() || G.free && !helping() && !G.spot && !G.pick && !G.left && (say(`${TAP} a place on the chart to steer for, or press Landings to be taken to one.`, 8), true);
/* if you stop on the way to a landing you picked, that's still where you're going when you start again, even if another is nearer */
const resume = () => { if (G.free && G.pick && !G.spot && bound.id !== G.pick) { bound = P.place(G.pick); G.to = G.pick; G.near = null; } };
function goPort(id) { bound = P.place(id); G.to = G.pick = id; G.near = null; G.spot = null; G.left = true; if (!G.auto) return autopilot(true); G.way = []; autoSteer(true); chart.touch(); note = null; hintNow(); goalNow(); }
function goTo(p) {
  /* on a landing, or on the land right by one: go in to that harbour */
  const ok = window.Route.reaches(G.x, G.y, p), off = q => dist(...p, ...way(q.id).end), port = PLACES.reduce((a, b) => off(b) < off(a) ? b : a);
  if (off(port) < (ok ? 0.078 : 0.2)) return goPort(port.id);
  if (!ok) return say('The boat can’t get there. It’s land, or too close to it.', 7);
  G.spot = p; G.pick = ''; if (!G.auto) return autopilot(true); G.way = []; autoSteer(true); chart.touch(); note = null; hintNow(); goalNow();
}
/* a course round the land to the next stop, from where you think you are. It makes no allowance for the tide */
function plot() { if (G.phase !== 'sail' || G.pilot) return; G.inn = 0; if (!G.dr) return say(`You need to know where you are first. Take bearings on two lights, or press Autopilot.`, 8); if (nowhere()) return; autopilot(false); resume(); G.way = window.Route.wide(...G.dr, target()); G.plotted = 1; setLeg(G.way.shift()); swing = lock === null && !pending && !glass; if (!G.throttle) engine(2); chart.touch(); window.Sound.pencil(); note = null; hintNow(); }
/* the autopilot knows exactly where it is, allows for the tide, and takes you all the way in */
function autopilot(v) {
  if (!v === !G.auto || G.phase !== 'sail' || (v && nowhere())) return; if (v) resume(); G.auto = v ? 1 : 0; if (v) { G.inn = 0; danger = null; } G.way = []; G.plotted = 0; G.course = null; $('bAuto').setAttribute('aria-pressed', !!v); $('bAuto').textContent = v ? 'Autopilot on' : 'Autopilot'; $('bPlot').hidden = !!v; setSwift(swiftPref === null ? !!v : swiftPref === '1');
  if (v) { if (G.pilot) ashore(); if (pending) cancelNaming(); closePop(); G.helped = G.led = G.flown = 1; G.dr = [G.x, G.y]; G.account.push(null, [G.x, G.y]); G.lines.forEach(l => { l.used = 1; }); G.astray = 0; lock = null; stirred = now - 5; autoSteer(true); engine(2); } note = null; chart && chart.touch(); hintNow();
}
function autoSteer(fresh) {
  if (fresh || frame % 12 === 0 || !G.way.length) G.way = window.Route.path(G.x, G.y, target()); let p = G.way[0]; for (let i = 1; i < Math.min(4, G.way.length) && dist(G.x, G.y, ...p) < 0.05 && (dist(G.x, G.y, ...p) < 0.006 || window.Route.open(G.x, G.y, ...G.way[i], 15)); i++) p = G.way[i];
  const b = bearing(G.x, G.y, ...p) * D2R, [u, v] = drift(), side = u * Math.cos(b) - v * Math.sin(b); G.want = norm360(b / D2R - Math.asin(Math.max(-0.9, Math.min(0.9, side / Math.max(3, G.speed)))) / D2R); const t = Math.abs(turn(G.heading, G.want)) > (G.throttle ? 65 : 25) && room(G.x, G.y) < 170 ? 0 : 2; if (G.throttle !== t) engine(t);      // turn on the spot if there isn't much room
}
function engine(t) { if (G.phase !== 'sail') return; turnFirst = null; G.throttle = t; for (const b of $('engine').children) b.setAttribute('aria-pressed', +b.dataset.t === t); }
/* turn the wheel a little, and look where you're turning */
function turnBy(d) { if (G.phase !== 'sail') return; if (lock === null && Math.abs(turn(G.heading, az)) < 80) az = norm360(az + d); helm(G.want + d); }
/* ---------- coming in: what to steer for, and how far off it is. Null if you're not near enough yet. ----------
   The mark is the furthest point up the channel with clear water all the way to it, which is nearly always the landing. It only ever moves on towards the landing, so it can't
   jump back behind you. It goes back to the outer buoys only if you sail off again. G.near remembers it */
/* how much room to ask for: most of what there is in the channel itself, since some are narrower than others */
const channelRoom = w => w.channelRoom || (w.channelRoom = Math.min(30, 0.7 * Math.min(...w.pts.slice(1).flatMap((p, k) => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => room(w.pts[k][0] + (p[0] - w.pts[k][0]) * i / 10, w.pts[k][1] + (p[1] - w.pts[k][1]) * i / 10))))));
function entry() {
  if (G.phase !== 'sail' || !G.left) return null; const w = way(bound.id), n = w.pts.length, left = dist(G.x, G.y, ...w.end), outer = dist(...w.gate, ...w.end), was = G.near && G.near.id === bound.id ? G.near : null;
  if (left > (G.free ? outer + 0.35 : bound.id === 'enough' ? 2 : 1.5) + (was ? 0.1 : 0)) { G.near = null; return null; }
  const m = was || (G.near = { id: bound.id, i: 0, shut: 0 }), clear = (k, m = 11) => window.Route.open(G.x, G.y, ...w.pts[k], m);      // asks for more room before it moves on than it needs to stay put, so it doesn't dither
  if (m.i && left > outer + 0.45) m.i = 0;
  if (left < outer || (left < outer + 0.3 && Math.abs(turn(w.out, bearing(...w.gate, G.x, G.y))) < (bound.id === 'enough' ? 30 : 50))) for (let k = n - 1; k > m.i; k--) if (clear(k, channelRoom(w))) { m.i = k; break; }
  if (clear(m.i)) m.shut = 0; else if (!m.shut) m.shut = now;
  let inside = false; for (let k = n - 2; k >= 0 && !inside; k--) { const [a, b] = w.pts[k], [c, d] = w.pts[k + 1], l = Math.hypot(c - a, d - b), u = (c - a) / l, v = (d - b) / l, t = (G.x - a) * u + (G.y - b) * v, off = Math.abs((G.x - a) * v - (G.y - b) * u); inside = t > -0.012 && t < l + 0.05 && off < 0.08; }
  /* if there's land between you and that point (for a couple of seconds, not just a moment as you swing past something), mark a corner to go round first, and keep to it until you're there */
  if (!m.shut || (m.i && !m.via && now - m.shut < 2)) m.via = null; else if (!m.via || dist(G.x, G.y, ...m.via) < 0.07 || (now - m.set > 2 && !window.Route.open(G.x, G.y, ...m.via, 11))) { const p = window.Route.path(G.x, G.y, bound.id); let q = p[0]; for (let k = 1; k < p.length && (dist(G.x, G.y, ...q) < 0.02 || window.Route.open(G.x, G.y, ...p[k], 15)); k++) q = p[k]; m.via = q; m.set = now; }
  if (G.free && left > outer && (m.via || Math.abs(turn(G.heading, bearing(G.x, G.y, ...w.pts[m.i]))) > 60)) return null;      // exploring, and not heading in: you're only passing
  const at = m.via || w.pts[m.i]; return { i: m.i, at, round: !!m.via, last: m.i === n - 1 && !m.via, inside, left, d: dist(G.x, G.y, ...at), b: bearing(G.x, G.y, ...at) };
}
/* which way something lies from the bow, in words */
const whereabouts = b => { const a = turn(G.heading, b), k = Math.abs(a), s = a < 0 ? 'left' : 'right'; return k < 8 ? 'straight ahead' : k < 30 ? `a little to your ${s}` : k > 150 ? 'behind you' : `to your ${s}`; };
/* the one thing to press when you're close in: turn away from land, or steer up the channel */
const arriving = () => !G.auto && !G.inn && !G.pilot && !helping() && entry();      // near enough to your harbour to be steered in
function nudge() {
  if (danger && !arriving()) { const b = danger.safe; autopilot(false); G.course = null; G.way = []; G.plotted = 0; G.inn = 0; G.want = b; az = b; lock = null; danger = null; engine(0); turnFirst = { t: 1 }; note = null; return hintNow(); }
  if (!entry()) return; danger = turnFirst = null; autopilot(false); G.course = null; G.plotted = 0; G.inn = 1; G.spot = null; G.pick = ''; G.way = []; lock = null; stirred = now; autoSteer(true); az = G.want; note = null; hintNow(); goalNow(); chart.touch();
}
$('bNudge').addEventListener('click', nudge); $('bTie').addEventListener('click', () => putIn());
function helm(b) { autopilot(false); G.inn = 0; G.spot = null; G.pick = ''; G.want = norm360(b); G.course = null; G.way = []; G.plotted = 0; chart.touch(); hintNow(); }

let popAt = null; const pop = $('pop');
function closePop() { pop.hidden = true; popAt = null; if (marked) { marked = null; chart && chart.touch(); } }
function openPop(px, py) {
  let [x, y] = chart.inv(px, py); if (x < 0 || y < 0 || x > W || y > H) return closePop();
  for (const [a, b] of [...chart.crossings(G.lines), ...ruled()]) if (Math.hypot(chart.X(a) - px, chart.Y(b) - py) < 26) { x = a; y = b; }
  if (guide && guide.aim && Math.hypot(chart.X(guide.aim[0]) - px, chart.Y(guide.aim[1]) - py) < 34) [x, y] = guide.aim;
  popAt = [x, y]; marked = popAt; const [w, h] = chart.size();
  $('popText').textContent = G.dr ? `${far(dist(...G.dr, x, y)).replace(/^./, c => c.toUpperCase())} away, heading ${deg(bearing(...G.dr, x, y))}.` : 'Is this where you are?';
  $('pSteer').hidden = !G.dr; $('pAuto').hidden = !G.free; pop.hidden = false; const sx = chart.X(x), sy = chart.Y(y), ph = pop.offsetHeight; pop.style.left = Math.max(8, Math.min(w - 244, sx - 118)) + 'px'; pop.style.top = (sy + 20 + ph > h - 6 ? Math.max(6, sy - ph - 18) : sy + 20) + 'px'; chart.touch();
}
$('pHere').addEventListener('click', () => {
  const p = popAt; if (!p) return;
  if (G.pilot) { const st = PILOT[G.pilot.s]; if (!st.mark) { closePop(); return say(st.aim ? 'That’s where you’re going, so press Steer for here.' : 'Not yet. Follow the step above first.', 5); } if (!chart.crossings(G.lines).some(c => dist(...p, c[0], c[1]) < 0.12)) { closePop(); return say('That isn’t where the lines cross. Try the ring itself.', 5); } }
  closePop(); mark(...p);
}); $('pSteer').addEventListener('click', () => { const p = popAt; closePop(); if (p) steerFor(...p); }); $('pAuto').addEventListener('click', () => { const p = popAt; closePop(); if (p) goTo([...p]); });
{
  const cv = $('chart'), P = new Map(); let moved = 0, gap = 0;
  const at = e => { if (house) { const p = unpin(e.clientX, e.clientY), b = $('chartbox'); return [p[0] - b.offsetLeft, p[1] - b.offsetTop]; } const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); P.set(e.pointerId, at(e)); if (P.size === 1) moved = 0; else { const [a, b] = [...P.values()]; gap = Math.hypot(a[0] - b[0], a[1] - b[1]); moved = 99; } });
  cv.addEventListener('pointermove', e => { const o = P.get(e.pointerId); if (!o) return; const q = at(e); if (P.size === 1) { moved += Math.hypot(q[0] - o[0], q[1] - o[1]); if (moved > 7) { chart.pan(q[0] - o[0], q[1] - o[1]); if (popAt) closePop(); } } P.set(e.pointerId, q); if (P.size === 2) { const [a, b] = [...P.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap > 0) chart.zoom(g / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = g; closePop(); } });
  const up = e => { if (!P.has(e.pointerId)) return; P.delete(e.pointerId); if (e.type === 'pointerup' && moved <= 7) tapChart(...at(e)); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = at(e); chart.zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.004), x, y); closePop(); }, { passive: false });
  $('bIn').addEventListener('click', () => { chart.zoom(1.5); closePop(); }); $('bFar').addEventListener('click', () => { chart.zoom(1 / 1.5); closePop(); });
}
function tapChart(px, py) {
  let best = -1, bd = 20; for (const L of LIGHTS) { const d = Math.hypot(chart.X(L.x) - px, chart.Y(L.y) - py); if (d < bd) { bd = d; best = L.i; } }
  if (pending) { if (best >= 0) nameIt(best); else say('Tap the light itself, or choose it from the list.', 4); return; }
  if (G.phase !== 'sail') return;
  if (guide && guide.aim && Math.hypot(chart.X(guide.aim[0]) - px, chart.Y(guide.aim[1]) - py) < 34) return openPop(px, py);
  if (best >= 0 && bd < 13 && !chart.crossings(G.lines).some(c => Math.hypot(chart.X(c[0]) - px, chart.Y(c[1]) - py) < 20)) { closePop(); openRow(best, true); if (getComputedStyle($('tabs')).display !== 'none') say(`${LIGHTS[best].name}: ${LIGHTS[best].ch}. ${LIGHTS[best].n}`, 8); return; }
  popAt && Math.hypot(chart.X(popAt[0]) - px, chart.Y(popAt[1]) - py) > 40 && !G.dr ? closePop() : openPop(px, py);
}

/* ---------- looking round ---------- */
{
  let drag = null;
  hud.addEventListener('pointerdown', e => { if (G.phase === 'title') return; if (desk) return setDesk(0); hud.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, m: 0 }; });
  hud.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.m += Math.abs(dx) + Math.abs(dy); if (drag.m > 5 && !moored()) { swing = false; lock = null; const k = perPx() * 1.15 * Prefs.look(); az = norm360(az - dx * k); pitch = Math.max(house ? -12 : -8, Math.min(80, pitch + dy * k)); } });
  const up = e => { if (!drag) return; const d = drag; drag = null; if (moored()) return; if (d.m <= 5) { const r = hud.getBoundingClientRect(), set = house && sea.project && sea.project([0.54, -1.46, 2.15]); if (set && Math.hypot(e.clientX - r.left - set[0] * vw, (e.clientY - r.top - set[1] * vh) * 1.3) < vw * 0.055) return window.Radio.show(!window.Radio.open); if (marker && Math.hypot(e.clientX - r.left - marker[0], e.clientY - r.top - marker[1]) < 46) return helping() ? helm(bearing(G.x, G.y, G.call.x, G.call.y)) : haven() ? putIn() : nudge(); az = norm360(az + Math.atan((e.clientX - r.left - vw / 2) / vw * 2 * spread().h) / D2R); tryLock(0.05); } else if (Prefs.v.settle) tryLock(0.03); hintNow(); };
  hud.addEventListener('pointerup', up); hud.addEventListener('pointercancel', () => { drag = null; });
  hud.addEventListener('wheel', e => { e.preventDefault(); if ((e.deltaY < 0) !== glass && Math.abs(e.deltaY) > 3) setGlass(e.deltaY < 0); }, { passive: false });
}
/* the arrow keys look round, and Q and E steer. A keyboard only sends a key a few times a second while it's held, so note what's down and move a little every frame instead: easing in, and easing to a stop.
   However quick the tap, it counts as LEAST seconds, which is enough to get off a light that's in the sight */
const KEYS = { arrowleft: ['x', -1], arrowright: ['x', 1], arrowup: ['y', 1], arrowdown: ['y', -1], q: ['w', -1], e: ['w', 1] }, LEAST = 0.1, EASE = 0.07;
const press = new Map(), going = { x: 0, y: 0, w: 0 }; let settle = false, steered = null, pressedIn = '';      // what's down, and for how long; how fast each is going; look for a light once it stops; the course the keys last set
function pressKey(k) { k = k.toLowerCase(); const p = press.get(k); if (p) p.up = false; else press.set(k, { t: 0, up: false }); }
function liftKey(k) { const p = press.get(k.toLowerCase()); if (p) p.up = true; }
function stopKeys() { press.clear(); going.x = going.y = going.w = 0; settle = false; steered = null; }
function moveByKeys(dt) {
  if (pressedIn !== G.phase || reading()) { pressedIn = G.phase; held = 0; stopKeys(); return; }
  const go = { x: 0, y: 0, w: held }, ease = 1 - Math.exp(-dt / EASE);
  for (const [k, p] of press) { const [way, s] = KEYS[k], d = p.up ? Math.min(dt, Math.max(0, LEAST - p.t)) : dt; go[way] += s * (dt > 0 ? d / dt : 0) * (way === 'w' ? 1 : p.t < 0.35 ? 0.3 : 0.55); p.t += dt; if (p.up && p.t >= LEAST) press.delete(k); }
  for (const k in going) { going[k] += (Math.max(-1, Math.min(1, go[k])) - going[k]) * ease; if (!go[k] && Math.abs(going[k]) < 0.004) going[k] = 0; }
  /* looking: so much of the width of the view a second, so it's finer through the binoculars */
  if (going.x || going.y) {
    const across = perPx() * vw * dt * Prefs.look(), dx = going.x * across, dy = going.y * across * 0.6; stirred = now;
    if (G.phase === 'title') gazeBy(dx, dy); else { if (dx) { swing = false; lock = null; settle = true; az = norm360(az + dx); } if (dy) pitch = Math.max(house ? -12 : -8, Math.min(80, pitch + dy)); }
  } else if (settle) { settle = false; if (Prefs.v.settle) tryLock(0.02); }
  /* steering. If something else sets the course while the wheel is easing to a stop, that wins */
  if (going.w && G.phase === 'sail') { if (go.w || (steered === G.want && !G.auto && !G.inn)) { turnBy(going.w * 34 * dt); steered = G.want; } else going.w = 0; }
}
/* on the title screen you can drag from anywhere, the words included. Once it's a drag, letting go over a button doesn't press it, and the view stays where you leave it */
const HOMEWARD = 55; let gaze = 0, tilt = 0, swayed = 0, gazing = false;      // degrees round from where it starts; degrees up; the slow drift, which waits while you drag
const level = () => vw < vh * 0.8 ? -13 : 3;
function gazeBy(dx, dy) { const p = level(); gaze = norm360(gaze + dx); tilt = Math.max(Math.min(-8, p), Math.min(80, p + tilt + dy)) - p; $('peek').classList.add('done'); }
{
  const box = $('view'); let d = null, ended = -1e9;
  box.addEventListener('pointerdown', e => { if (G.phase !== 'title' || !e.isPrimary || e.button || e.target.closest('#tools, #wireless, #mixer')) return; d = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  box.addEventListener('pointermove', e => {
    if (!d || e.pointerId !== d.id) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!gazing) { if (Math.hypot(dx, dy) <= 7) return; gazing = true; box.setPointerCapture(d.id); box.classList.add('gazing'); }
    d.x = e.clientX; d.y = e.clientY; const k = perPx() * 1.15; gazeBy(-dx * k, dy * k);
  });
  const end = e => { if (!d || e.pointerId !== d.id || (e.type === 'lostpointercapture' && e.target !== box)) return; if (gazing) ended = e.timeStamp; d = null; gazing = false; box.classList.remove('gazing'); };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) box.addEventListener(n, end);
  box.addEventListener('click', e => { if (e.detail && e.timeStamp - ended < 300) { e.preventDefault(); e.stopPropagation(); } }, true);
}
function setGlass(v) { glass = v; $('bGlass').setAttribute('aria-pressed', v); }
function setLamp(v) { lamp = v; ship.dataset.lamp = v; chart && chart.touch(); $('bLamp').setAttribute('aria-pressed', v === 'red'); }
$('bGlass').addEventListener('click', () => setGlass(!glass)); $('bLamp').addEventListener('click', () => setLamp(lamp === 'red' ? 'white' : 'red'));
let soundOn = true; const audible = () => { const n = window.Sound.node(); return soundOn && !!n && n.ctx.state === 'running'; };
function flipSound() { soundOn = !audible(); window.Sound.start(); window.Sound.fade(soundOn); $('bSound').textContent = soundOn ? 'Mute all sound' : 'Turn sound back on'; }
$('bSound').addEventListener('click', flipSound); $('bHear').addEventListener('click', flipSound);
/* browsers keep a page silent until you click or press a key, so on the title screen the first one of either brings up the sea. The sound button and M speak for themselves */
for (const n of ['pointerdown', 'pointerup', 'keydown']) addEventListener(n, e => { if (G.phase !== 'title' || !soundOn || audible() || /^m$/i.test(e.key || '') || (e.target.closest && e.target.closest('#bHear'))) return; window.Sound.start(); }, { capture: true, passive: true });
/* a title screen left open behind other things keeps quiet */
document.addEventListener('visibilitychange', () => { if (G.phase === 'title') window.Sound.fade(soundOn && !document.hidden); });
/* three ways to see it: from the wheelhouse, from the open boat with nothing in the way, or with the chart and the list in panels. The lesson always uses panels */
const roomy = matchMedia('(min-width: 861px) and (min-height: 560px)'); let view = roomy.matches ? 'house' : 'panels', wide = false, house = false, desk = 0, downT = 0, down = 0;
try { view = localStorage.getItem('enough.view') || (!roomy.matches && localStorage.getItem('enough.wide') === '1' ? 'wide' : view); } catch (e) {}
function applyView() {
  const v = G.pilot ? 'panels' : view === 'house' && !roomy.matches ? 'wide' : view, was = house; wide = v === 'wide'; house = v === 'house'; document.body.classList.toggle('wide', wide); document.body.classList.toggle('house', house); for (const b of $('views').children) b.setAttribute('aria-pressed', b.dataset.v === v); if (!house) { setDesk(0); downT = down = 0; }
  stirred = now; unpinTable(); if (was !== house && G.phase === 'sail') dip(); requestAnimationFrame(() => { sizeTape(); if (house) sizeDesk(); chart && chart.resize(); });
}
function setView(v, keep) { view = v; if (keep) try { localStorage.setItem('enough.view', v); } catch (e) {} applyView(); }
function setWide(v, keep) { if (v === wide && !keep) return; if (!v && !wide) return; setView(v ? 'wide' : 'panels', keep); }
for (const b of $('views').children) b.addEventListener('click', () => setView(b.dataset.v, true)); roomy.addEventListener('change', () => applyView());
/* a blink between one place and another */
function dip() { if (calm) return; const c = $('sea'); c.style.transition = 'none'; c.style.opacity = 0.05; clearTimeout(dip.t); dip.t = setTimeout(() => { c.style.transition = ''; c.style.opacity = 1; }, 50); }
/* looking down at the chart on its table: only by its button or C, never by looking round */
function setDesk(v) { v = v && house && G.phase === 'sail' ? 1 : 0; if (v === desk) return; desk = v; document.body.classList.toggle('desk', !!v); $('bDesk').textContent = v ? 'Look up' : 'Look at chart'; stirred = now; if (v) { lock = null; setGlass(false); if (pitch < 0) pitch = 0; sizeDesk(); if (chart) chart.touch(); } else { closePop(); if (pending) cancelNaming(); if (pitch < 0) pitch = 2; if (document.activeElement && $('table').contains(document.activeElement)) hud.focus({ preventScroll: true }); } }
$('bDesk').addEventListener('click', () => setDesk(!desk));
/* the chart and the list are laid on the table in the picture: work out where its corners are on the screen and pin the page to them */
const DESK = HOUSE.desk, CORNERS = [[-DESK.x, DESK.y0, DESK.z0], [DESK.x, DESK.y0, DESK.z0], [DESK.x, DESK.y1, DESK.z1], [-DESK.x, DESK.y1, DESK.z1]]; let deskW = 1100, deskH = 541, lay = null, pinned = null;      // while you're looking straight at it, it stays put
const deskFov = () => { const a = vw / vh; return 2 * Math.atan(Math.max(0.965 / Math.sqrt(a), 0.60 * Math.sqrt(a))) / D2R; };
function sizeDesk() { const t = Math.tan(deskFov() * D2R / 2) * Math.sqrt(vw / vh); deskW = Math.round(vw * DESK.x / 0.762 / t); deskH = Math.round(deskW * 0.4857); const s = $('table').style; s.width = deskW + 'px'; s.height = deskH + 'px'; }
function unpinTable() { const s = $('table').style; lay = null; for (const k of ['width', 'height', 'transform', 'visibility']) s[k] = ''; if (house) { s.visibility = 'hidden'; sizeDesk(); } }
function pinTable() {
  const s = $('table').style; if (down < 0.03 || G.phase !== 'sail') { if (s.visibility !== 'hidden') s.visibility = 'hidden'; lay = null; return; } const q = CORNERS.map(c => sea.project(c)); if (q.some(p => !p)) { s.visibility = 'hidden'; return; } if (lay && down === 1 && s.visibility === 'visible' && pinned && q.every((p, i) => Math.abs(p[0] - pinned[i][0]) * vw < 0.9 && Math.abs(p[1] - pinned[i][1]) * vh < 0.9)) return; pinned = q; const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q.map(p => [p[0] * vw, p[1] * vh]);
  const dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3, k = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / k, h = (dx1 * sy - sx * dy1) / k, w = deskW, t = deskH; lay = [(x1 - x0 + g * x1) / w, (x3 - x0 + h * x3) / t, x0, (y1 - y0 + g * y1) / w, (y3 - y0 + h * y3) / t, y0, g / w, h / t, 1];
  const [a, b, c, d, e, f, u, v] = lay; s.transform = `matrix3d(${a},${d},0,${u},${b},${e},0,${v},0,0,1,0,${c},${f},0,1)`; s.visibility = 'visible';
}
/* a point on the screen, back to where it is on the table */
function unpin(X, Y) { if (!lay) return [0, 0]; const [a, b, c, d, e, f, g, h] = lay, A = a - X * g, B = b - X * h, C = d - Y * g, D = e - Y * h, k = A * D - B * C; return [(D * (X - c) - B * (Y - f)) / k, (A * (Y - f) - C * (X - c)) / k]; }
function setList(v) { document.body.classList.toggle('nolist', !v); try { localStorage.setItem('enough.nolist', v ? '' : '1'); } catch (e) {} requestAnimationFrame(() => chart && chart.resize()); }
$('bHideList').addEventListener('click', () => { setList(false); $('bShowList').focus(); }); $('bShowList').addEventListener('click', () => { setList(true); $('bHideList').focus(); }); try { if (localStorage.getItem('enough.nolist')) document.body.classList.add('nolist'); } catch (e) {}
for (const k of ['pointermove', 'pointerdown', 'keydown', 'wheel']) addEventListener(k, () => { stirred = now; }, { capture: true, passive: true });
const help = () => { $('help').showModal(); $('help').scrollTop = 0; }; $('bHelp').addEventListener('click', help); $('bDetail').addEventListener('click', () => wantDetail(detail === 'full' ? 'light' : 'full')); $('bClose').addEventListener('click', () => $('help').close());
$('bAsk').addEventListener('click', () => { $('help').close(); if (G.phase !== 'sail') return; house ? setDesk(1) : setWide(false); G.helped = G.led = 1; G.asked++; const [x, y] = [G.x, G.y]; mark(x, y); G.fixes[G.fixes.length - 1].told = 1; chart.look(x, y); showTab('chart'); say('You’re at the new mark on the chart.'); });
$('bBear').addEventListener('click', takeBearing); for (const b of $('engine').children) b.addEventListener('click', () => { if (+b.dataset.t < 2) autopilot(false); engine(+b.dataset.t); hintNow(); });
$('bAuto').addEventListener('click', () => { if (G.auto) { autopilot(false); engine(0); } else if (G.free && !G.spot && !G.left) showPorts(); else autopilot(true); }); $('bPlot').addEventListener('click', plot);
$('bSwap').addEventListener('click', () => { const ids = R.stops(G.round, G).map(o => o.id).sort(); G.round.next = ids[(ids.indexOf(bound.id) + 1) % ids.length]; chose(); });
for (const [id, k] of [['bPort', -1], ['bStar', 1]]) { const b = $(id); let wait = 0, long = false; b.addEventListener('pointerdown', () => { long = false; wait = setTimeout(() => { held = k; long = true; }, 260); }); for (const n of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(n, () => { clearTimeout(wait); held = 0; }); b.addEventListener('click', () => { if (!long) turnBy(5 * k); long = false; }); } $('bSteer').addEventListener('click', () => { helm(az); if (!G.throttle) engine(G.pilot ? 2 : 1); });
addEventListener('keydown', e => {
  if ((e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey && !e.altKey && !reading()) { e.preventDefault(); window.Radio.show(!window.Radio.open); return; }
  if (G.phase === 'sail' && !reading() && !e.metaKey && !e.ctrlKey && !e.altKey && /^[qe]$/i.test(e.key)) { if (!e.repeat) pressKey(e.key); e.preventDefault(); return; }
  if (G.phase === 'watch' && !reading() && !e.metaKey && !e.ctrlKey && !e.altKey && watchKey(e)) { e.preventDefault(); return; }
  if (G.phase !== 'sail' && /^m$/i.test(e.key) && !e.repeat && !reading() && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); return flipSound(); }
  /* on the title, the arrows look round, except where they already choose a harbour or scroll the words */
  if (G.phase === 'title' && /^Arrow/.test(e.key) && !reading() && !e.metaKey && !e.ctrlKey && !e.altKey && !e.target.closest('input')) { const x = { ArrowLeft: -1, ArrowRight: 1 }[e.key] || 0; if (!x && e.target.closest('#intro')) return; e.preventDefault(); if (!e.repeat) pressKey(e.key); return; }
  if (G.phase !== 'sail' || reading() || e.metaKey || e.ctrlKey || e.altKey) return; const t = e.target, btn = t.closest && t.closest('button'), k = e.key; if ((k === ' ' || k === 'Enter') && btn) return;
  let used = true;
  if (k === 'ArrowUp' && desk && !btn) setDesk(0); else if (/^Arrow(Left|Right)$/.test(k) || (/^Arrow(Up|Down)$/.test(k) && !btn)) { if (!e.repeat) pressKey(k); }
  else if (k === ' ') takeBearing(); else if (k === 'g' || k === 'G') setGlass(!glass); else if (k === 'l' || k === 'L') setLamp(lamp === 'red' ? 'white' : 'red'); else if (k === 's' || k === 'S') { autopilot(false); engine(0); } else if (k === 'f' || k === 'F') engine(2); else if (k === 'b' || k === 'B') setView(wide ? (roomy.matches ? 'house' : 'panels') : 'wide', true); else if ((k === 'v' || k === 'V') && !G.pilot) { const o = roomy.matches ? ['house', 'wide', 'panels'] : ['wide', 'panels']; setView(o[(o.indexOf(house ? 'house' : wide ? 'wide' : 'panels') + 1) % o.length], true); } else if ((k === 'c' || k === 'C') && house) setDesk(!desk); else if (k === 'o' || k === 'O') shooting = true; else if (k === 'n' || k === 'N') Prefs.set('mini', Prefs.v.mini ? 0 : 1); else if (k === 'k' || k === 'K') creel(); else if (k === 'a' || k === 'A') $('bAuto').click(); else if (k === 'p' || k === 'P') plot(); else if ((k === 'h' || k === 'H') && gear().horn) hoot(); else if ((k === 't' || k === 'T') && !G.pilot) $('bSwift').click(); else if (k === 'm' || k === 'M') $('bSound').click(); else if (k === '?') help(); else if (k === 'Escape') { if (desk) setDesk(0); else if (wide) setWide(false, true); closePop(); if (pending) cancelNaming(); } else used = false;
  if (used) e.preventDefault();
});
addEventListener('blur', () => { held = 0; stopKeys(); });
/* a Mac doesn't say when a key comes up if Command is down, so Command lets go of everything */
for (const n of ['keydown', 'keyup']) addEventListener(n, e => { if (e.key === 'Meta') stopKeys(); else if (n === 'keyup') liftKey(e.key); });

/* a photo: what's just been drawn, before the browser clears it, with the date and time in the corner */
let shooting = false; $('bPhoto').addEventListener('click', () => { shooting = true; });
function photo() {
  const from = $('sea'), c = document.createElement('canvas'), g = c.getContext('2d'), w = c.width = from.width, h = c.height = from.height, s = Math.max(13, h * 0.022); g.filter = from.style.filter || 'none'; g.drawImage(from, 0, 0); g.filter = 'none';
  g.font = `italic ${s}px "Old Standard TT", Georgia, serif`; g.textAlign = 'right'; g.fillStyle = 'rgba(240, 240, 232, .8)'; g.shadowColor = '#000'; g.shadowBlur = s / 2; const day = G.round ? R.dated(G.round.night) : G.story ? '' : G.watch ? Keep.night(G.watch.id).date : P.DAYS[G.sky]; g.fillText(`${Prefs.v.name && !G.watch ? Prefs.v.name + ', ' : ''}${day ? day + ', ' : ''}${clock(G.hours)}`, w - s, h - s);
  c.toBlob(b => { if (!b) return; const a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = `home-by-the-lights-${clock(G.hours).replace(':', '')}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); say('Photo saved. It’s with your downloads.', 5); }, 'image/jpeg', 0.92);
}

/* ---------- the start and the end ---------- */
let next = null;                                                 // the passage on offer
const KEY = 'enough.log'; let log = {}; try { log = JSON.parse(localStorage.getItem(KEY)) || {}; if (!log.enough && localStorage.getItem('enough.home')) log.enough = 1; } catch (e) { log = {}; }
let built = '';
const LAMP = { spot: 1 }, gear = () => (G.round && G.round.gear) || (G.free ? LAMP : {});
/* what your money and your deliveries have changed: a faster engine, and Stennay's new lamp */
function improve(T) { const n = LIGHTS.findIndex(l => l.id === 'interim'), L = LIGHTS[n]; SPEED[2] = T && T.gear && T.gear.engine ? 10 : 8; L.r = T && T.done.lamp ? 19 : 11; rows[n].querySelector('em').firstChild.textContent = `${L.d} ${L.h} m, seen ${L.r} miles. `; }
function setNight(o) { bound = P.place(o.to); sky = window.Sky.nights[o.sky]; wx = P.weather(o.wx, o.run || 0); tonight(o.notices, o.tide); improve(o.round); const key = o.round ? JSON.stringify([o.sky, o.notices]) : ''; if (sea && (!key || key !== built)) sea.rebuild(); built = key; chart && chart.touch(); showNotices(o.notices); }
function showNotices(list) {
  $('notices').hidden = !list.length; $('noticeList').innerHTML = ''; for (const n of list) { const li = document.createElement('li'); li.textContent = n.text; $('noticeList').append(li); }
  rows.forEach((b, i) => { b.querySelector('s').textContent = list.some(n => n.id === LIGHTS[i].id) ? 'Changed tonight: see the top of the list' : ''; });
}
function begin(led) {
  if (!led && mode === 'tale') return openTale(next.story); if (!led && mode === 'keep') return openWatch(next.keep);
  if (!led && mode === 'free') { G = Object.assign(fresh(), next, { run: 0, ghost: 1, landed: 0 }); G.track = []; return putOut(); }
  const p = led ? P.FIRST : next, mid = p.x > World.INNER ? [15, 4] : [5.5, 3.8]; G = Object.assign(fresh(), p, { phase: 'sail', heading: led ? 95 : p.quest ? bearing(p.x, p.y, ...mid) : Math.random() * 360, run: 0 }); G.want = G.heading; G.track = [[G.x, G.y]]; setNight(G); if (sea && sea.fine) sea.warm(G.to);
  az = led ? 122 : norm360(bearing(G.x, G.y, ...mid) + (Math.random() - 0.5) * 50); pitch = 3; lock = null; setGlass(false); pending = null; samples.length = 0; flashes = 0; danger = turnFirst = null; ship.className = led ? 'piloted' : ''; R.manifest(null); note = null; resetHelm(); if (led) { view = 'panels'; G.pilot = { s: 0 }; toStep(0); } applyView();
  shutTale(); hush(); $('quay').hidden = $('keep').hidden = true;
  $('home').hidden = $('log').hidden = true; $('book').hidden = false; rows.forEach(b => { b.querySelector('u').textContent = ''; }); $('book').scrollTop = 0; openRow(-1); engine(0); look(true); showTab('chart'); goalNow();
  window.Sound.start(); window.Sound.fade(soundOn); requestAnimationFrame(() => { sizeTape(); chart.resize(); chart.fit(false, G.x, bound.x); { const [a, b] = chart.sheet(bound.x); chart.look((a + b) / 2, 4 + (bound.y - 4) * 0.8); } hintNow(); });
}
/* back to the title, with something new on offer */
const chosen = n => document.querySelector(`[name=${n}]:checked`).value;
function offer() { ship.classList.toggle('roaming', mode === 'free'); ship.classList.toggle('setting', mode === 'set'); ship.classList.toggle('telling', mode === 'tale'); ship.classList.toggle('keeping', mode === 'keep'); next = mode === 'keep' ? watchOf(chosen('watch')) : mode === 'tale' ? Story.deal(chosen('tale')) : mode === 'set' ? Q.deal(chosen('quest')) : (mode === 'free' ? P.roam : P.deal)(chosen('where'), chosen('night'), ownMix(), chosen('when')); showOffer(); }
/* mixing your own weather for a single trip. The sea behind changes as you do, and the last mix you made is kept */
const MIXED = 'enough.mix', mixNow = () => ({ ...next.wx.from });
function ownMix() {
  let m = null; try { m = JSON.parse(localStorage.getItem(MIXED)); } catch (e) {}
  const ok = m && Object.keys(P.DIALS).every(k => Number.isInteger(m[k]) && m[k] >= 0 && m[k] <= 4) && P.KINDS[m.kind] && P.TURNS[m.turn] && P.MOON[m.moon]; return ok ? m : next && next.wx.from ? mixNow() : { cloud: 2, haze: 1, wind: 2, sea: 2, wet: 0, kind: 'rain', turn: 'steady', moon: 'full' };
}
function setMixer(open) { if (open === !$('mixer').hidden) return; $('mixer').hidden = !open; ship.classList.toggle('mixing', open); $('intro').scrollTop = 0; }
function showMix() {
  const m = next.wx.from; if (!m) return; for (const k in P.DIALS) { const r = $('d-' + k), word = P.DIALS[k].steps[m[k]], said = k === 'wet' && m.wet ? `${word} ${m.kind}` : word; r.value = m[k]; r.setAttribute('aria-valuetext', said); $('o-' + k).textContent = said; }
  for (const k of ['moon', 'kind', 'turn']) $(`${k}-${m[k]}`).checked = true;
}
function stir(e) {
  const m = mixNow(), t = e.target; if (t.type === 'range') m[t.name] = +t.value; else m[t.name] = t.value;
  if (t.name === 'cloud' && m.cloud < 2) m.wet = 0; else if (m.wet && m.cloud < 2) m.cloud = 2;                /* rain needs a cloud */
  mixTo(m);
}
function mixTo(m) {
  try { localStorage.setItem(MIXED, JSON.stringify(m)); } catch (e) {} $('n-own').checked = true; const was = next.sky; next = P.remix(next, m);
  sayOffer(); Object.assign(G, { sky: next.sky, wx: next.wx, look: next.look, by: next.by, fallen: next.fallen }); if (next.sky !== was) setNight(G); wx = P.weather(G.wx, 0); look(true);
}
/* what you're doing now, in one line */
const resetHelm = () => { $('bAuto').setAttribute('aria-pressed', false); $('bAuto').textContent = 'Autopilot'; $('bPlot').hidden = false; setSwift(swiftPref === '1'); };
function goalNow() {
  if (G.phase !== 'sail') return; if (G.free) return goalFree(); const n = G.round ? R.ahead(G.round, G) : null, by = G.round ? (n.drop.length ? n.by : 0) : G.by, m = Math.round((by - G.hours) * 60), span = k => k > 90 ? `${Math.floor(k / 60)} h ${k % 60} min` : `${k} min`;
  const off = helping() && G.story ? [G.call.x, G.call.y] : way(bound.id).end;
  put('goalWhat', G.round ? R.goal(n) : `Sail to ${G.story ? where() : nm(bound.id)}`); put('goalHow', `${by ? `By ${clock(by)}, ${m >= 0 ? `${span(m)} left` : `${span(-m)} late`}` : n && n.drop.some(j => j.late) ? 'Late' : G.story ? Story.job(G) : 'No deadline'}${G.dr ? `, ${dist(...G.dr, ...off).toFixed(1)} miles away` : ''}`);
  wayIn(); $('bEbb').hidden = $('bPorts').hidden = true; $('bSwap').hidden = !G.round || R.stops(G.round, G).length < 2; $('bPlot').disabled = !G.dr;
}
/* somebody in trouble (calls.js): go to them, tow them in, or carry on */
function helpThem() {
  if (G.phase !== 'sail' || !G.call || G.call.state !== 'seen') return; if (G.story) return; if (helping()) { G.help = 0; if (G.auto) { if (nowhere()) { autopilot(false); engine(0); } else { G.way = []; autoSteer(true); } } note = null; hintNow(); return goalNow(); }
  const b = bearing(G.x, G.y, G.call.x, G.call.y); if (G.auto) { G.help = 1; G.way = []; autoSteer(true); } else { helm(b); G.help = 1; az = b; lock = null; if (!G.throttle) engine(2); } stirred = now; note = null; hintNow(); goalNow();
}
$('bCall').addEventListener('click', helpThem);
/* things nobody can explain (omens.js) */
const rough = () => wx.rough === undefined ? 0 : wx.rough;
/* a squall (squall.js). Turning into it by the button puts you back on the course you had when it's gone by */
function squalls(dt) {
  if (!Prefs.v.squalls && !G.squall) return;
  const n = Squall.watch(G, dt, wx, !!(G.ringing || G.wild || G.call || G.omen || danger || G.near || G.inn || pending || oddNow || (G.free && Finds.near.d < 0.7)), G.free ? 9 : dist(G.x, G.y, ...way(bound.id).end)); wx = Squall.weather(G, wx, G.look.cover, (G.fallen || 0) > 0.3 || G.look.frost > 0.6); if (!n) return; stirred = now;
  if (n.warn) { hideFound(); setGlass(false); window.Sound.call('rumble', Math.sin(turn(az, G.squall.from) * D2R) * 0.8, 0.8); const sun = P.daylit(G.hours); say(Squall.off(G) < 25 ? `${sun ? 'The sky’s going black' : 'The stars are going out'} ahead of you. It’s a squall. Your bow’s towards it already, so hold on.` : `${sun ? 'The sky’s going black' : 'The stars are going out'} in the south-west, ${whereabouts(G.squall.from)}. It’s a squall. Turn the bow into it.`, Squall.HIT); }
  if (n.hit === false) say('It’s caught you on the side, and the sea’s come aboard.', 10);
  if (n.end) {
    const b = G.back; G.back = null; say(n.good ? `It’s gone by. The ${P.daylit(G.hours) ? 'islands' : 'lights'} are coming back, one at a time.` : 'It’s gone by. It took eight minutes to pump the water out.', 9);
    if (b && !G.auto) { if (b.auto) autopilot(true); else if (b.plotted && G.dr) plot(); else { G.want = b.want; engine(b.throttle || 2); } }
  }
  goalNow(); hintNow();
}
function faceIt() { const q = G.squall; if (!q || G.phase !== 'sail') return; if (!G.back) G.back = { auto: G.auto, plotted: G.plotted, want: G.want, throttle: G.throttle }; helm(q.from); az = q.from; pitch = 3; lock = null; engine(1); stirred = now; note = null; say('You’re turning into it.', 6); goalNow(); }
$('bFace').addEventListener('click', faceIt);
function omens(dt) {
  if (!Prefs.v.odd && !G.story && !G.omen) return;
  const n = Omens.watch(G, { dt, day: P.daylit(G.hours), vis: wx.vis, rough: rough(), cloud: 1 - (wx.cover === undefined ? G.look.cover : wx.cover), lights: K.reduce((a, q) => a + (q.k > 0.2), 0), busy: !!G.ringing || !!G.wild || !!G.squall || !!G.call || !!danger || !!G.near || foundUntil > 0 || !!pending || oddNow || (G.free && Finds.near.d < 0.7), left: G.free ? 9 : dist(G.x, G.y, ...way(bound.id).end), where: whereabouts }); if (!n) return;
  if (n.say) { stirred = now; say(n.say, n.secs); } if (n.end && n.fresh && !G.story) card(n.end.name, n.end.text, `It’s in your logbook, with ${Omens.count() === 1 ? 'nothing else like it yet' : `${Omens.count() - 1} other${Omens.count() > 2 ? 's' : ''} like it`}.`);
}
/* animals, and other people out on the water (wild.js) */
function wildlife(dt) {
  const h = G.hours % 24, n = Wild.watch(G, { dt, day: P.daylit(h), dim: (h > 7.8 && h < 9.2) || (h > 15 && h < 17), vis: wx.vis, rough: rough(), wet: (wx.rain || 0) + (wx.snow || 0) > 0.2, cloud: 1 - (wx.cover === undefined ? G.look.cover : wx.cover), busy: !!G.ringing || !!G.squall || !!G.call || !!G.omen || !!danger || !!G.near || foundUntil > 0 || !!pending || oddNow || (note && now < note.until) || (G.free && Finds.near.d < 0.6), left: G.free ? 9 : dist(G.x, G.y, ...way(bound.id).end), where: whereabouts }); if (!n) return;
  if (n.say) { stirred = now; say(n.say, n.secs); } if (n.end && n.fresh) card(n.end.name, n.end.text, `It’s in your logbook, under “Seen from the boat”. That’s ${Wild.count()} of ${Wild.MEET.length}.`);
}
function callers() {
  if ((G.squall || G.ringing || !Prefs.v.help) && !G.story && !G.call) return;
  const n = Calls.watch(G, G.free ? null : way(bound.id).end, helping()); if (!n) return; stirred = now;
  if (n.seen) say(n.seen.hail.replace('{where}', whereabouts(bearing(G.x, G.y, G.call.x, G.call.y))), 16); if (n.gone) { G.help = 0; say(R.funded(G.round) ? 'The lifeboat’s reached them. They’ll be all right.' : 'Another boat has reached them. They’ll be all right.', 9); }
  if (n.met) {
    G.help = 0; const jobs = G.round ? [...G.round.aboard, ...G.round.waiting].filter(j => j.by) : []; for (const j of jobs) j.by += 0.5; if (G.by) G.by += 0.5; if (G.round) heads(); G.dr = G.auto ? [G.x, G.y] : G.dr;
    card(n.met.name, n.met.met, n.met.foot || `${n.met.crew.length > 0 ? 'They’re in tow. Take them' : 'It’s in tow. Take it'} to any harbour.${jobs.length || (G.by && !G.round) ? ' You’ve half an hour longer to get there.' : ''}`); if (G.auto && !(G.free && !G.spot && !G.pick)) { G.way = []; autoSteer(true); } else { autopilot(false); engine(0); G.course = null; G.way = []; G.plotted = 0; }
  }
  goalNow(); hintNow(); chart.touch();
}
/* the button for a creel: what it would do here, and doing it */
function potNow() { return G.phase === 'sail' && G.round && !danger && !G.call && !G.omen && !G.squall && !G.inn && !helping() ? Creels.can(G, G.round, dist(G.x, G.y, ...way(bound.id).end)) : ''; }
function creel() {
  const T = G.round, can = potNow(); if (!can) return; stirred = now; window.Sound.gravel();
  if (can === 'drop') { say(Creels.drop(G, T), 9); G.passing = G.potSaid = 1; } else { const h = Creels.haul(G, T); card(h.name, h.text, h.pay ? `Worth about £${h.pay} on the dock.` : 'Better luck with the next one.'); }
  R.save(T); heads(); wayIn();
}
$('bPot').addEventListener('click', creel);
function wayIn() { { const can = potNow(); $('bPot').hidden = !can; if (can) put('bPot', can === 'haul' ? 'Haul the creel' : 'Drop a creel'); $('bPot').classList.toggle('solid', can === 'haul'); if (G.round && can !== 'haul') { const n = G.phase === 'sail' && Creels.near(G, G.round); if (n && n.d < 0.35 && !G.potSaid && !G.call && !G.omen && !danger && !(note && now < note.until) && G.run > 0.2) { G.potSaid = 1; say(`That’s the lamp on your creel, ${whereabouts(bearing(G.x, G.y, n.p.x, n.p.y))}.`, 8); } } }  $('bFace').hidden = !(G.phase === 'sail' && Squall.near(G) && Squall.off(G) > 12 && Math.abs(turn(G.want, G.squall.from)) > 12); const c = G.call && G.call.state === 'seen' && !danger; $('bCall').hidden = !c || !!G.story; if (c) put('bCall', helping() ? 'Carry on without them' : 'Go to them'); const e = arriving(); $('bTie').hidden = !haven() || !!G.story; $('bNudge').hidden = !danger && !e; put('bNudge', !e ? 'Turn away from land' : e.last && !danger ? 'Steer for the landing' : 'Steer for the way in'); }
function sayOffer() { { const sun = P.daylit(next.hours); $('n-moon').nextElementSibling.textContent = sun ? 'Fair' : 'Moonlight'; $('n-dark').parentElement.hidden = sun && !$('n-dark').checked; } const q = next.quest && Q.of(next); aims('aims', q && Q.goals(q)); $('brief').textContent = next.keep ? Keep.night(next.keep).name : q ? q.text : next.story ? Story.leg(next.story).name : P.brief(next); $('outlook').textContent = next.keep ? Keep.night(next.keep).tease : next.story ? Story.leg(next.story).tease : P.outlook(next); showMix(); }
function showOffer() { sayOffer(); G = Object.assign(fresh(), { to: next.to, sky: next.sky, wx: next.wx, look: next.look, hours: next.hours, by: next.by, tide: next.tide, fallen: next.fallen || 0 }); setNight(G); look(true); }
/* what there is to win on a challenge, and what you've won: ticked if it's yours already, or if you did it just now */
function aims(id, list) { const u = $(id); u.hidden = !list; u.innerHTML = ''; for (const g of list || []) { const li = document.createElement('li'), s = document.createElement('span'); li.className = g.won ? 'won' : g.had ? 'had' : ''; s.className = 'sr'; s.textContent = g.won ? 'Won: ' : g.had ? 'Won before: ' : 'To win: '; li.append(s, g.text); u.append(li); } }
function showQuests() { for (const q of [Q.today(), ...Q.QUESTS]) { const n = Q.count(q.id), all = Q.stars(q.id), s = $('q-' + q.id).nextElementSibling.lastElementChild; s.textContent = '★'.repeat(n) + '☆'.repeat(all - n); s.setAttribute('aria-label', `, ${n} of ${all} stars`); } $('questsHead').textContent = `Choose a challenge. You’ve won ${Q.won()} of ${Q.TOTAL} stars.${Q.running() > 1 ? ` You’ve sailed the nightly trip ${Q.running()} days running.` : ''}`; }
function toTitle() { G.phase = 'title'; shutTale(); $('keep').hidden = true; showWatches(); hush(); Voice.stop(); setMixer(false); gaze = tilt = swayed = 0; glide = null; setDesk(0); unpinTable(); ship.className = 'title'; $('found').hidden = true; $('home').hidden = $('log').hidden = true; $('book').hidden = false; lock = null; setGlass(false); setLamp('white'); marks(); R.manifest(null); $('quay').hidden = true; showTales(); mode === 'round' ? showRound() : offer(); }
function marks() { let n = 0; for (const r of document.querySelectorAll('[name=where]')) { const got = !!log[r.value]; n += got; r.nextElementSibling.classList.toggle('got', got); } $('reached').textContent = mode === 'free' ? 'Start from' : n ? `Where to? You’ve reached ${n === P.PLACES.length ? `all ${n} harbours` : `${n} of ${P.PLACES.length} harbours`}.` : 'Where to?'; ship.classList.toggle('fresh', !n); }

/* ---------- the winter round: from quay to quay (round.js knows what's wanted where) ---------- */
function setMode(m) { mode = m; setMixer(false); try { localStorage.setItem('enough.mode', m); } catch (e) {} ship.classList.toggle('rounding', m === 'round'); ship.classList.toggle('roaming', m === 'free'); ship.classList.toggle('setting', m === 'set'); ship.classList.toggle('telling', m === 'tale'); ship.classList.toggle('keeping', m === 'keep'); showQuests(); showTales(); showWatches(); $('m-' + m).checked = true; marks(); $('bLogbook').textContent = `Logbook, ${Finds.count()} of ${Finds.FINDS.length} found`; if (G.phase === 'title') m === 'round' ? showRound() : offer(); }
let kept = null;
function showRound() {
  kept = R.load(); aims('aims'); ship.classList.add('rounding'); $('brief').textContent = kept ? R.where(kept) : 'Carry goods and passengers between seven harbours.'; $('outlook').textContent = kept ? `${kept.count === 1 ? 'One delivery' : `${kept.count} deliveries`} so far, ${kept.good} on time.` : 'Choose jobs at each harbour and deliver them on time. You have five nights to earn as much as you can.';
  $('bGo').textContent = kept ? 'Continue' : 'Start'; $('bOther').textContent = 'Start over'; $('bOther').hidden = !kept; const T = kept || R.start(), o = R.leg(JSON.parse(JSON.stringify(T))); G = Object.assign(fresh(), { to: 'enough', sky: o.sky, wx: o.wx, look: o.look, hours: T.hours, by: 0, tide: o.tide }); setNight(G); look(true);
}
/* come alongside the landing. It's always on your right */
const BERTH = 5.2;
function berth(p, snap) { const Q = dock(p.id), b = [Q.x / M, Q.y / M]; setDesk(0); if (snap || calm) { glide = null; G.x = b[0]; G.y = b[1]; G.heading = G.want = Q.az; return; } glide = { t: now, a: [G.x, G.y], b, h: G.heading, Q, d: dist(G.x, G.y, ...b), v: Math.max(3, G.speed) }; }
function comeIn(dt) {
  const g = glide, f = Math.min(1, (now - g.t) / BERTH), e = 1 - (1 - f) ** 2.1, u = [Math.sin(g.h * D2R), Math.cos(g.h * D2R)], q = g.Q, l = Math.min(g.d * 0.55, 0.09), P0 = g.a, side = (g.a[0] - g.b[0]) * q.rx + (g.a[1] - g.b[1]) * q.ry, P1 = side > 0.003 ? [g.b[0] - q.dx * g.d * 0.9 + q.rx * side * 0.6, g.b[1] - q.dy * g.d * 0.9 + q.ry * side * 0.6] : [g.a[0] + u[0] * g.d * 0.3, g.a[1] + u[1] * g.d * 0.3], P2 = [g.b[0] - q.dx * l - q.rx * l * 0.3, g.b[1] - q.dy * l - q.ry * l * 0.3], P3 = g.b;
  const at = t => { const s = 1 - t; return [0, 1].map(i => s * s * s * P0[i] + 3 * s * s * t * P1[i] + 3 * s * t * t * P2[i] + t * t * t * P3[i]); }, a = at(e), b = at(Math.min(1, e + 0.02)); [G.x, G.y] = a; const to = f > 0.72 || dist(...a, ...b) < 1e-6 ? q.az : bearing(...a, ...b); G.heading = norm360(G.heading + turn(G.heading, to) * Math.min(1, dt * 2.6)); G.speed = g.v * (1 - f) ** 1.2; offX += G.speed * 0.9 * dt * Math.sin(G.heading * D2R); offY += G.speed * 0.9 * dt * Math.cos(G.heading * D2R);
  if (f >= 1) { glide = null; G.heading = q.az; G.speed = 0; window.Sound.bumpUp(); }
}
/* stand at a quay. n: how long to look at the view before the talking starts */
function atQuay(T, n = 0) {
  const p = P.place(T.at), was = G; G = Object.assign(fresh(), R.leg(T), { phase: 'quay', done: true, round: T, x: dock(p.id).x / M, y: dock(p.id).y / M, heading: p.az, want: p.az, fallen: T.fallen }); if (was.phase === 'sail') Object.assign(G, { x: was.x, y: was.y, heading: was.heading, speed: was.speed, track: was.track, fixes: was.fixes, account: was.account, run: was.run, bearings: was.bearings, wrong: was.wrong, asked: was.asked, aground: was.aground, ghost: was.ghost, to: T.at }); else { az = p.az; G.track = [[G.x, G.y]]; }
  G.to = T.at; berth(p, was.phase !== 'sail'); unpinTable(); setNight(G); bound = p; wx = { ...P.weather({ ...G.wx, at: 99, over: 1, back: 0 }, 0), rain: was.phase === 'sail' ? wx.rain : 0, snow: was.phase === 'sail' ? wx.snow : 0 }; look(true); pitch = 2.5; lock = null; setGlass(false); setLamp('white'); closePop(); if (pending) cancelNaming(); ship.className = 'homeward atquay'; $('home').hidden = $('log').hidden = true; $('book').hidden = false; R.quay(T); R.manifest(T); R.save(T); const show = () => { if (G.phase === 'quay' && G.round === T) { $('quay').hidden = false; $('quay').scrollTop = 0; $('quayHead').focus({ preventScroll: true }); } }; n && !calm ? setTimeout(show, n) : show(); window.Sound.start(); window.Sound.fade(soundOn);
}
/* everything as it should be when you leave a harbour, looking the way you're going */
function clearDeck(out) { glide = null; danger = turnFirst = null; dip(); az = out; pitch = 3; lock = null; pending = null; samples.length = 0; flashes = 0; note = null; ship.className = ''; resetHelm(); $('quay').hidden = true; rows.forEach(b => { b.querySelector('u').textContent = ''; }); $('book').scrollTop = 0; openRow(-1); engine(0); look(true); showTab('chart'); }
function castOff(auto) {
  const T = G.round, p = P.place(T.at), out = way(p.id).out, fallen = G.fallen; R.depart(T); const o = R.leg(T);
  { const w = way(p.id); [o.x, o.y] = w.gate; o.hours += dist(...w.gate, ...w.end) / 8; }   // clear of the channel already
  G = Object.assign(fresh(), o, { phase: 'sail', round: T, from: T.at, left: false, heading: out, want: out, dr: [o.x, o.y], fallen }); G.track = [[G.x, G.y]]; G.account = [null, [G.x, G.y]]; setNight(G); if (sea && sea.fine) sea.warm(G.to);
  clearDeck(out); heads(); if (auto === true) { autopilot(true); az = G.want; }
  requestAnimationFrame(() => { sizeTape(); chart.resize(); const q = P.place(G.to); chart.fit(false, G.x, q.x); chart.look((G.x + q.x) / 2, (G.y + q.y) / 2); hintNow(); });
}
function tieUp(p) {
  const T = G.round; engine(0); G.course = null; G.track.push([G.x, G.y]); arrivedAt = now; log[p.id] = (log[p.id] || 0) + 1; try { localStorage.setItem(KEY, JSON.stringify(log)); } catch (e) {} pending && cancelNaming();
  R.land(T, p.id, G.hours, { miles: G.run, touched: G.aground, vis: wx.vis, fallen: G.fallen || 0, own: !G.helped && G.run > 1, faced: G.faced, saved: Calls.home(G) }); hideFound(); const G0 = G, wx0 = wx; atQuay(T, BERTH * 1000 + 100);
  const got = Record.news(Record.arrive(G0, wx0, R.funded(T))); if (got) { const n = document.createElement('p'); n.textContent = got; $('quayNews').append(n); }
}
/* ---------- exploring: no job, no deadline, and things to find (finds.js knows what and where) ---------- */
let oddNow = null, foundUntil = 0;                              // the light that isn't in the list, if it's in the sight; when to put the card away
function putOut() {
  const w = way(G.from), [x, y] = w.gate; if (G.track.length) G.hours += dist(...w.gate, ...w.end) / 8;
  Object.assign(G, { phase: 'sail', done: false, to: G.from, left: false, near: null, close: '', seen: '', x, y, heading: w.out, want: w.out, speed: 0, auto: 0, inn: 0, spot: null, pick: '', led: 0, course: null, way: [], plotted: 0, lines: [], dr: [x, y], vague: 0 }); G.track.push([x, y]); G.account.push(null, [x, y]); Finds.setOut(G); Finds.watch(G, 1);
  setNight(G); if (sea && sea.fine) sea.warm(G.to); R.manifest(null); clearDeck(w.out); $('home').hidden = $('log').hidden = true; $('book').hidden = false; applyView(); goalNow();
  window.Sound.start(); window.Sound.fade(soundOn); requestAnimationFrame(() => { sizeTape(); chart.resize(); chart.fit(false, G.x, G.x); chart.look(G.x, G.y); hintNow(); });
}
/* once a frame, under way */
function roaming(dt) {
  if (Finds.turn(G)) tonight(G.notices, G.tide);
  { const h = G.hours % 24, part = h >= 7.3 && h < 8.6 ? 'dawn' : h >= 9 && h < 10 ? 'up' : h >= 15.6 && h < 16.6 ? 'down' : h >= 17.3 && h < 18.3 ? 'dark' : ''; if (part && G.part !== part && !(note && now < note.until)) { if (G.part !== undefined || G.run > 0.6) { stirred = now; say({ dawn: 'It’s getting light in the south-east.', up: 'The sun’s up. The lights are still lit, but they’re pale by day, so look for the land as well.', down: 'The sun’s going down, in the south-west.', dark: 'It’s dark again, and all the lights are out there waiting for you.' }[part], 9); } G.part = part; } }
  /* you set out from the outer buoys. Once you're well clear of them, or have turned back in past them, the harbour you came from is somewhere you can land, like any other */
  if (!G.left) { const w = way(G.from), off = dist(G.x, G.y, ...w.end), out = dist(...w.gate, ...w.end); if (off > out + 0.4 || off < out - 0.05) G.left = true; }
  /* the harbour that matters is the nearest one, unless you're on your way into one */
  if (frame % 20 === 0 && !G.inn && (G.spot || (!G.auto && !G.plotted))) { const off = p => dist(G.x, G.y, ...way(p.id).end), p = PLACES.reduce((a, b) => off(b) < off(a) ? b : a); if (p.id !== bound.id && off(p) < off(bound) - 0.15) { bound = p; G.to = p.id; G.near = null; } }
  if (G.spot && G.auto && dist(G.x, G.y, ...G.spot) < 0.03) { G.spot = null; autopilot(false); engine(0); say('You’re at the place you picked.', 7); }
  letters(dt);
  const n = Finds.watch(G, wx.vis); if (n && n.found) { showFound(n.found); goalNow(); chart.touch(); } else if (n) { stirred = now; say(n.b === undefined ? n.hail : `${n.hail}${/’s$/.test(n.hail) ? ' ' : ', '}${whereabouts(n.b)}.`, 10); }
  const port = !(G.spot && G.auto) && portHere(); if (port) { bound = port; G.to = port.id; arrive(); }
}
/* a page of the old pilot book (pilot.js), on a quiet stretch */
function pilotBook(dt) {
  if (G.pilot || G.story || !Prefs.v.pages) return; const knows = G.auto || G.free || !!(G.dr && dist(...G.dr, G.x, G.y) < 0.3);
  const p = window.Pilot.watch(G, dt, knows, !!(G.ringing || G.squall || G.call || G.omen || danger || G.near || G.inn || pending || oddNow || desk || foundUntil > 0 || (G.free && Finds.near.d < 0.6) || (note && now < note.until))); if (!p) return;
  card(p.name, p.text, 'From the pilot book. Every page you’ve had is under Record.'); $('found').classList.add('page'); foundUntil = now + 20;
}
function card(name, text, foot) { $('found').classList.remove('page'); $('foundName').textContent = name; $('foundText').textContent = daily(text); $('foundCount').textContent = foot; $('found').hidden = false; foundUntil = now + 30; stirred = now; window.Sound.pencil(); }
function showFound(f) { const n = Finds.count(), all = Finds.FINDS.length; card(f.name, Finds.fill(f.text, f.id), n === all ? `That’s all ${all}. There’s nothing left on the water that you haven’t seen.` : `${n} of ${all} found. It’s in your logbook.`); }
function hideFound() { foundUntil = 0; $('found').hidden = true; } $('bFound').addEventListener('click', hideFound);
const tideNow = () => Finds.bare(G) ? 'The tide’s low now' : `Low water’s at ${clock(Finds.nextLow(G))}`;
function goalFree() {
  const bent = G.auto || G.plotted, to = G.spot || way(bound.id).end;
  put('goalWhat', bent ? `Sail to ${where()}` : 'Explore'); put('goalHow', `${bent && G.dr ? `${far(dist(...G.dr, ...to))} away. ` : ''}${bent && G.dr ? '' : Post.now() ? `Post for ${Post.now().who}. ` : `${Finds.count()} of ${Finds.FINDS.length} found. `}${tideNow()}`);
  wayIn(); $('bEbb').hidden = !(Finds.near.low && Finds.near.d < 0.25 && !Finds.bare(G)); $('bSwap').hidden = true; $('bPorts').hidden = false; $('bPlot').disabled = !G.dr;
}
/* the last letter goes over the side, and everybody rings */
function letters(dt) {
  const r = Post.watch(G, dt, !(G.squall || G.call || G.omen || G.inn || pending || foundUntil > 0)); if (!r) return; stirred = now; if (r.begin) { autopilot(false); engine(0); G.course = null; G.spot = null; G.way = []; G.plotted = 0; goalNow(); }
  if (r.say) say(r.say, 14); for (const [id, v] of r.bells || []) window.Sound.toll(id ? P.place(id).bell : 123, v); if (r.end) { card(r.end.name, r.end.text, 'That was the last of the post. The letters are in your logbook.'); Record.check(); goalNow(); }
}
/* landing: they tell you something, and you can wait for the tide */
function ashoreFree() {
  hideFound(); G.ringing = null; G.own = !G.led && G.run - G.landed > 0.5; G.news = G.run - G.landed > 0.8; if (G.news) G.landed = G.run; G.from = G.to; ashoreText(`It’s ${clock(G.hours)}. ${tideNow()}.`);
}
function ashoreText(s) { $('bTalk').hidden = !Talk.there(G.to); if (!Talk.there(G.to)) { $('homeHead').textContent = `You’ve landed at ${nm(G.to)}`; $('homeText').textContent = `${s} There’s nobody on the dock. The light turns over your head.`; return; } const who = Talk.name(G.to); $('homeHead').textContent = `You’ve landed at ${nm(G.to)}`; $('homeText').textContent = `${s} ${who[0].toUpperCase()}${who.slice(1)} is ${Talk.met(G.to) ? 'on the dock' : 'looking at you'}.${Post.here(G.to) ? ' You’ve a letter to hand over.' : ''}`; $('bTalk').textContent = `Talk to ${who.replace(/ on the dock$/, '')}`; }
/* talking to whoever's on the dock. The view turns to them, and what you can say is a list of buttons */
let talking = '';
function talk() {
  if (!G.free || G.phase !== 'home') return; talking = G.to; $('home').hidden = true; $('talk').hidden = false; const a = Talk.greet(talking); $('talkName').textContent = Talk.name(talking); $('talkJob').textContent = Talk.job(talking); answer('', a);
}
/* which way to look: the panel's on the left of a wide window and at the bottom of a narrow one, so they go in what's left */
const facing = () => { const [x, y] = dock(talking || G.to).at(4.9, 0.55); return norm360(bearing(G.x, G.y, x / M, y / M) - (vw > 860 ? 13 : 0)); };
/* put up what you said, what they answered, and what you can say next */
function answer(q, a, next = [], heard = false, rest = []) {
  const el = (tag, text, to) => { const e = document.createElement(tag); e.textContent = text; to.append(e); return e; }, T = $('talkText'), A = $('talkAsks'), id = talking; T.innerHTML = A.innerHTML = ''; if (q) el('i', q, T); for (const p of a) el('p', p, T); Voice.say(id, a); $('talkNote').hidden = !heard;
  const say_ = (n, q) => { const before = Finds.heard().length, r = Talk.ask(id, n, nm(id), rest); answer(q, r.a, r.then, Finds.heard().length > before, r.rest); }, add = (q, f, old) => { const b = el('button', q, A); b.className = old ? 'old' : ''; b.addEventListener('click', f); };
  const l = !next.length && Post.here(id, G.own); if (l) add(l.q, () => { const r = l.give(); answer(l.q, r.a, [{ q: r.ask, f: () => answer(r.ask, r.on) }]); goalNow(); });
  if (next.length) { for (const o of next) add(o.q, o.f || (() => say_(o.n, o.q)), o.old); add('Ask about something else', () => answer('', ['What else?'])); }
  else {
    const all = Talk.asks(id); for (const o of all.filter(o => !o.old)) add(o.q, () => say_(o.n, o.q)); if (G.news) add(Talk.news(id), () => { G.news = false; const before = Finds.heard().length, r = Talk.tell(id, nm(id)); answer(Talk.news(id), r, [], Finds.heard().length > before); });
    for (const o of all.filter(o => o.old)) add(o.q, () => say_(o.n, o.q), true); add(Talk.leave(id), hush);
  }
  $('talk').scrollTop = 0; A.firstChild.focus({ preventScroll: true });
}
function hush() { if (!talking) return; const id = talking; talking = ''; $('talk').hidden = true; if (G.phase !== 'home') return; ashoreText(''); $('homeText').textContent = `“${Talk.bye(id)}”`; Voice.say(id, [Talk.bye(id)]); $('home').hidden = false; $('bOut').focus({ preventScroll: true }); }
$('bTalk').addEventListener('click', talk); $('talk').addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); hush(); } });
function waitTide() { if (Finds.waitLow(G)) tonight(G.notices, G.tide); dip(); look(true); G.lines = []; return `It’s ${clock(G.hours)}, and the tide’s low.`; }
$('bOut').addEventListener('click', () => G.halt ? goOn() : putOut()); $('bRoam').addEventListener('click', roamOn); $('bEnd').addEventListener('click', () => toTitle()); $('bTide').addEventListener('click', () => { ashoreText(waitTide()); }); $('bEbb').addEventListener('click', () => { autopilot(false); engine(0); say(waitTide(), 8); goalNow(); });
/* where the lines you've been told of cross */
const ruled = () => G.free ? ['wreck', 'steeple', 'stones'].flatMap(id => chart.crossings(Finds.lines().filter(l => l.for === id).map(l => ({ ...l, fade: 1 }))).map(c => Object.assign(c, { for: id }))) : [];
/* the tapping on the radio doesn't name its lights: pick each one out of the list by its pattern */
function ruleNext() { const n = Finds.unruled(); if (!n || !G.free || G.phase !== 'sail') return false; if (pending) cancelNaming(); pending = { ...n, clue: 1, at: '', run: G.run, t: now }; pickLight(`Which light ${n.first ? 'flashes four times every 20 seconds' : 'flashes once every five seconds'}?`); return true; }
/* the logbook */
function showBook() {
  const on = G.free && G.phase === 'sail', el = (tag, text, to) => { const e = document.createElement(tag); e.textContent = text; to.append(e); return e; }, n = Finds.count(), all = Finds.FINDS.length, news = Finds.heard(), F = $('bookFound'), N = $('bookNews'); F.innerHTML = N.innerHTML = '';
  $('bookCount').textContent = n === all ? `You’ve found all ${all}.` : n ? `You’ve found ${n} of ${all} things.` : `There are ${all} things to find. You haven’t found any yet.`;
  for (const f of Finds.FINDS) { const g = Finds.book.found[f.id]; if (!g) continue; const li = el('li', '', F); el('b', f.name, li); el('i', `${P.DAYS[g.sky]}, ${clock(g.at)}`, li); el('p', Finds.fill(f.text, f.id), li); }
  { const U = $('bookWild'), seen = Wild.MEET.filter(q => Wild.book[q.id]); U.innerHTML = ''; $('wildHead').hidden = !seen.length; for (const q of seen) { const g = Wild.book[q.id], li = el('li', '', U); el('b', q.name, li); el('i', `${P.DAYS[g.sky] || ''}, ${clock(g.at)}`, li); el('p', q.text, li); } }
  { const U = $('bookOdd'), seen = Omens.OMENS.filter(q => Omens.book[q.id]); U.innerHTML = ''; $('oddHead').hidden = !seen.length; for (const q of seen) { const g = Omens.book[q.id], li = el('li', '', U); el('b', q.name, li); el('i', `${P.DAYS[g.sky] || ''}, ${clock(g.at)}`, li); el('p', q.text, li); } }
  for (const h of news) { const li = el('li', '', N); el('p', h.text, li); if (h.left) { if (on) el('button', h.left === 2 ? 'Find the two lights' : 'Find the other light', li).addEventListener('click', () => { $('logbook').close(); ruleNext(); }); else el('i', 'Once you’ve set out, open the logbook again to rule these on the chart.', li); } }
  for (const [i, u, h] of [[0, 'bookLeaves', 'leafHead'], [1, 'bookLeaves2', 'leafHead2'], [2, 'bookLeaves3', 'leafHead3']]) { const U = $(u), got = Story.legsOf(Story.BOOKS[i]).map(q => q.id).filter(id => Story.book.pages.includes(id)); U.innerHTML = ''; $(h).hidden = !got.length; for (const id of got) for (const s of Story.leg(id).leaf) el('p', s, el('li', '', U)); }
  { const U = $('bookPost'), l = Post.now(), got = Post.book.read; U.innerHTML = ''; $('postHead').hidden = !Post.count() && !got.length; $('postNow').textContent = l ? carrying() : 'You’ve delivered all of it.'; $('postNow').hidden = $('postHead').hidden; for (const k of Post.LETTERS) if (got.includes(k.id)) { const li = el('li', '', U); el('i', `To ${k.who}, from ${k.from}`, li); el('p', k.says, li); } $('bPost').hidden = !Post.done(); }
  { const U = $('bookKeep'), got = Keep.read(); U.innerHTML = ''; $('keepHead').hidden = !got.length; for (const k of got) el('p', k.log, el('li', '', U)); }
  $('newsHead').hidden = !news.length; $('bookTip').textContent = n === all ? '' : 'The people on the docks hear things, so land and talk to them. Some things are drawn on the chart once you’ve found them.'; const b = $('bForget'); b.hidden = !!G.free && G.phase !== 'title' || (!n && !news.length); b.textContent = 'Start a new logbook'; delete b.dataset.sure; $('logbook').showModal(); $('logbook').scrollTop = 0;
}
for (const id of ['bBook', 'bBook2', 'bLogbook']) $(id).addEventListener('click', showBook); $('bShutBook').addEventListener('click', () => $('logbook').close());
$('bPost').addEventListener('click', () => { Post.again(); $('logbook').close(); if (G.phase === 'sail') goalNow(); });
$('bForget').addEventListener('click', e => { const b = e.target; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Erase everything in it?'; return; } Finds.forget(); $('logbook').close(); setMode(mode); });
/* every landing, nearest first by water, for the autopilot to take you to. Distances are from where you think you are */
function showPorts() {
  if (!G.free || G.phase !== 'sail') return; const from = G.dr || [G.x, G.y], L = $('portList'); L.innerHTML = '';
  for (const o of PLACES.map(p => ({ p, d: window.Route.length(...from, window.Route.path(...from, p.id)) })).sort((a, b) => a.d - b.d)) {
    const b = document.createElement('button'), at = G.hours + o.d / SPEED[2], on = G.auto && !G.spot && bound.id === o.p.id; for (const [tag, text] of [['b', o.p.name], ['span', on ? 'You’re on your way there' : Post.now() && Post.now().to === o.p.id ? `${far(o.d)}. You’ve a letter for here` : `${far(o.d)}, ${`about ${clock(at)}`}`]]) { const e = document.createElement(tag); e.textContent = text; b.append(e); }
    if (on) b.setAttribute('aria-current', 'true'); b.addEventListener('click', () => { $('ports').close(); if (G.phase === 'sail') goPort(o.p.id); }); const li = document.createElement('li'); li.append(b); L.append(li);
  }
  closePop(); $('ports').showModal(); $('ports').scrollTop = 0;
}
$('bPorts').addEventListener('click', showPorts); $('bShutPorts').addEventListener('click', () => $('ports').close());
/* where to next: the stop the player picked, or the most pressing */
let ringsNow = [];
function heads() { if (!G.round) return; const n = R.ahead(G.round, G); if (n.id !== bound.id) { bound = P.place(n.id); G.to = n.id; if (G.plotted) { G.course = null; G.way = []; G.plotted = 0; engine(0); } } ringsNow = [...R.rings(G.round, G), ...Creels.rings(G.round)]; R.manifest(G.round, G); goalNow(); chart && chart.touch(); }
function chose() { heads(); hintNow(); if (G.auto) autoSteer(true); }
/* close enough to a landing to come alongside */
const berthed = p => dist(G.x, G.y, ...way(p.id).end) < 0.078;
const portHere = () => PLACES.find(p => berthed(p) && (p.id !== G.from || G.left)) || null;
R.wire({ outlook: T => `Weather: ${P.forecast(R.leg(T)).replace(/^./, c => c.toLowerCase())}`, changed: () => R.save(G.round), fitted: () => { improve(G.round); window.Sound.putDown(); }, tracked: () => G.track.length > 2, chose });
$('bPick').addEventListener('click', () => { const T = G.round, n = R.choose(T); R.quay(T); R.save(T); $('quayHold').textContent = n ? `Chosen for you: ${n === 1 ? 'one job' : `${n} jobs`}, going to ${nm(T.next)} first. Change anything you like, or set off.` : 'You’ve enough to do already. Set off with what’s on board.'; });
/* the horn. A ship within a mile or so answers it. Now and then, a long way out, something else does */
let hooted = -99;
function hoot() {
  if (G.phase !== 'sail' || !gear().horn || now - hooted < 3) return; hooted = now; stirred = now; window.Sound.call('honk', 0, 1); const s = Life.ships.reduce((a, b) => !a || b.d < a.d ? b : a, null), T = G.round;
  if (s && s.d < 1.4) return setTimeout(() => { if (G.phase === 'sail') window.Sound.toot({ d: s.d, pan: Math.sin(turn(az, bearing(G.x, G.y, s.x, s.y)) * D2R) * 0.8, big: s.kind !== 'fisher' }); }, 2300);
  if (T && !T.answered && T.night > 0 && room(G.x, G.y) > 700 && Math.random() < 0.25) { T.answered = 1; setTimeout(() => { if (G.phase === 'sail') { window.Sound.call('farhorn', 0.3, 1); say('Something’s answered, very low, and a long way down the wind. There’s no ship out there.', 12); } }, 6500); }
}
$('bHorn').addEventListener('click', hoot);
$('bCast').addEventListener('click', () => castOff(false)); $('bCastAuto').addEventListener('click', () => castOff(true));
$('bTurn').addEventListener('click', () => { const T = G.round; if ($('quay').dataset.page === 'dusk') { R.dawn(T); G.phase = 'title'; atQuay(T); } else { T.over = 1; R.dusk(T); } $('quay').scrollTop = 0; $('quayHead').focus({ preventScroll: true }); });
$('bVows').addEventListener('click', () => { R.marry(G.round); R.save(G.round); R.quay(G.round); $('quay').scrollTop = 0; $('quayHead').focus({ preventScroll: true }); });
$('bWas').addEventListener('click', () => { $('quay').hidden = true; truth(); }); $('bLeave').addEventListener('click', () => { R.save(G.round); toTitle(); });
function arrive() {
  const led = !!G.pilot, free = !!G.free, told = G.story && Story.settle(G); G.pilot = null; runPilot(); ship.classList.remove('piloted'); if (!free) log[G.to] = (log[G.to] || 0) + 1; try { localStorage.setItem(KEY, JSON.stringify(log)); localStorage.setItem('enough.home', '1'); } catch (e) {}
  $('ports').close(); berth(bound); unpinTable(); G.phase = 'home'; G.done = true; G.throttle = 0; G.course = null; G.track.push([G.x, G.y]); arrivedAt = now; setLamp('white'); lock = null; setGlass(false); closePop(); if (pending) cancelNaming(); ship.classList.add('homeward');
  $('bTruth').hidden = false; $('bRoam').hidden = true; $('homeHead').textContent = `You’ve reached ${nm(G.to)}`; $('homeText').textContent = `It’s ${clock(G.hours)}. ${P.verdict(G)}${G.why ? ` ${G.why[1]}` : ''}${led ? ' That’s the end of the lesson. You know how to find your way now.' : ''}`;
  const saved = Calls.home(G); hideFound(); if (free) ashoreFree(); if (saved) $('homeText').textContent += ` ${saved.text}`; judge(led); { const got = Record.news(Record.arrive(Object.assign(G, { pilot: led || null }), wx)); G.pilot = null; if (got) $('homeText').textContent += ` ${got}`; } for (const id of ['bTalk', 'bOut', 'bTide', 'bBook2', 'bEnd']) $(id).hidden = !free; $('bTruth').classList.toggle('solid', !free && !G.quest);
  const here = G; if (told) { G.stage = 'after'; G.told = told; } setTimeout(() => { if (G.phase === 'home' && G === here) { if (told) showTale(Story.after(G.story, G, told.fresh), 0); else $('home').hidden = false; } }, calm ? 0 : BERTH * 1000 + 100);
}
/* ---------- stopping on the way ---------- on a single trip or a challenge, another harbour you've come right up to: one that isn't where you're bound, with clear water to its landing */
const haven = () => G.phase !== 'sail' || G.free || G.round || G.pilot || G.auto || G.inn || helping() ? null : PLACES.find(p => p.id !== bound.id && dist(G.x, G.y, ...way(p.id).end) < 0.11 && window.Route.open(G.x, G.y, ...way(p.id).end, 9)) || null;
/* tie up there. The trip isn't over: G.halt is where you're still bound, and the clock goes on */
function putIn() {
  const p = haven(); if (!p || G.story) return; const to = bound, far_ = window.Route.length(...way(p.id).gate, window.Route.path(...way(p.id).gate, to.id)); engine(0); danger = turnFirst = null; G.halt = to.id; G.to = p.id; bound = p; note = null;
  berth(p); unpinTable(); G.phase = 'home'; G.done = true; G.course = null; G.way = []; G.plotted = 0; G.track.push([G.x, G.y]); arrivedAt = now; setLamp('white'); lock = null; setGlass(false); closePop(); if (pending) cancelNaming(); ship.classList.add('homeward');
  const saved = G.call && G.call.state === 'tow' ? Calls.home(G) : null; hideFound(); aims('homeAims'); $('homeHead').textContent = `You’ve tied up at ${p.name}`; $('homeText').textContent = `It’s ${clock(G.hours)}. ${saved ? `${saved.text} ` : ''}Your trip’s to ${to.name}${G.by ? ` by ${clock(G.by)}` : ''}, and that’s ${far(far_)} from here. Set off again to carry on, or stop the trip and explore from here instead.`;
  for (const id of ['bNextSet', 'bRetry', 'bTalk', 'bTide', 'bBook2', 'bEnd', 'bTruth']) $(id).hidden = true; $('bOut').hidden = $('bRoam').hidden = false; $('bOut').classList.add('solid'); const here = G; setTimeout(() => { if (G === here && G.phase === 'home' && G.halt) $('home').hidden = false; }, calm ? 0 : BERTH * 1000 + 100);
}
/* carry on to where you were going, from the outer buoys. You know where you are, having just been there */
function goOn() {
  const w = way(G.to), [x, y] = w.gate; G.hours += dist(...w.gate, ...w.end) / 8; $('bOut').classList.remove('solid'); Object.assign(G, { phase: 'sail', done: false, to: G.halt, halt: '', near: null, close: '', seen: '', x, y, heading: w.out, want: w.out, speed: 0, inn: 0, lines: [], dr: [x, y], vague: 0 }); G.track.push([x, y]); G.account.push(null, [x, y]);
  setNight(G); if (sea && sea.fine) sea.warm(G.to); R.manifest(null); clearDeck(w.out); $('home').hidden = $('log').hidden = true; $('book').hidden = false; applyView(); goalNow();
  window.Sound.start(); window.Sound.fade(soundOn); requestAnimationFrame(() => { sizeTape(); chart.resize(); chart.fit(false, G.x, bound.x); chart.look((G.x + bound.x) / 2, (G.y + bound.y) / 2); hintNow(); });
}
/* give up the trip, and explore from the harbour you're in. Every light is as printed again, since the things to find depend on them */
function roamOn() {
  if (!G.halt) return; Object.assign(G, { free: 1, halt: '', from: G.to, by: 0, why: 0, notices: [], low: G.hours + 1.2 + Math.random() * 2.3, landed: 0, ghost: 1, logged: 0 }); delete G.quest; delete G.callAt; setNight(G); setMode('free'); ship.className = 'homeward'; look(true);
  ashoreFree(); $('bRoam').hidden = true; $('bOut').classList.remove('solid'); for (const id of ['bOut', 'bTide', 'bBook2', 'bEnd', 'bTruth']) $(id).hidden = false; $('bTruth').classList.remove('solid'); $('bOut').focus({ preventScroll: true });
}
/* ---------- the story (story.js has the words) ---------- a trip is a few pages on the dock, the trip itself, and a few more pages when you arrive */
let telling = false, upward = false;      // reading a page; looking up at the light over the dock
function shutTale() { telling = upward = false; Story.now = ''; $('tale').hidden = true; }
/* on the title screen: how far you've got, and a way back to the trips you've finished */
function showTales() {
  const got = Story.reached().map(q => q.id), now = (document.querySelector('[name=tale]:checked') || {}).value; if (!got.includes(now) || G.story) $('t-' + Story.next()).checked = true;
  const tome = Story.bookOf((document.querySelector('[name=tale]:checked') || {}).value), other = Story.other(tome), done = Math.min(tome.n, Story.book.leg - tome.first); for (const q of Story.LEGS) { const r = $('t-' + q.id); r.parentElement.hidden = !got.includes(q.id) || Story.bookOf(q.id) !== tome; r.nextElementSibling.classList.toggle('got', Story.book.pages.includes(q.id)); }
  ship.classList.toggle('further', Story.book.leg > 0); $('talesHead').textContent = `${tome.name}, ${done >= tome.n ? 'finished' : `trip ${done + 1} of ${tome.n}`}. ${Story.pagesOf(tome)} of ${tome.n} pages of ${tome.pages}.`; $('bTome').hidden = other === tome; $('bTome').textContent = `Go to ${other.name}`;
}
/* stand on the dock you'll be leaving. If you'd stopped before hearing the end of the last trip, that comes first */
function openTale(id) {
  const q = Story.leg(id), p = P.place(q.from), last = Story.book.unread, first = last && Story.leg(last).to === q.from && Story.at(id) === Story.at(last) + 1; if (last && !first) Story.read();
  const o = Story.deal(id), D = dock(p.id); G = Object.assign(fresh(), o, { phase: 'home', stage: 'before', done: true, to: p.id, x: D.x / M, y: D.y / M, heading: p.az, want: p.az, track: [] }); Story.now = id; berth(p, true); setNight(G); az = p.az; pitch = 2.5; lock = null; setGlass(false); setLamp('white'); closePop(); look(true);
  ship.className = 'homeward'; $('home').hidden = $('log').hidden = true; $('book').hidden = false; R.manifest(null); applyView(); window.Sound.start(); window.Sound.fade(soundOn); if (sea && sea.fine) sea.warm(G.to);
  if (first) { const g = { ...G, story: last, stage: 'after' }; G = g; Story.now = last; setNight(Object.assign(G, { notices: Story.deal(last).notices, to: p.id })); showTale(Story.after(last, G, false), 0); } else showTale(Story.before(id), 0);
}
/* one page at a time, with one button to go on, or a choice of things to say */
function showTale(pages, n, said) {
  const p = pages[n], q = Story.leg(G.story), el = (tag, text, to) => { const e = document.createElement(tag); e.textContent = text; to.append(e); return e; }, T = $('taleText'), A = $('taleGo'), end = n === pages.length - 1, add = (text, f, c = '') => { const b = el('button', text, A); b.className = c; b.addEventListener('click', f); return b; };
  const tome = Story.bookOf(q.id).pages; if (p.ring && said === undefined) window.Sound.toll(P.place(G.to).bell, 1);
  if (p.dawn && G.hours < p.dawn) { G.hours = p.dawn; dip(); look(true); } telling = true; upward = !!p.up; $('tale').hidden = false; $('tale').classList.toggle('leaf', !!p.leaf); $('taleName').textContent = p.leaf ? `From ${tome}` : q.name; $('taleWhen').textContent = p.leaf ? 'You found your own way tonight, and you’re too wide awake to sleep. You read a page.' : `${P.place(G.to).name}, ${G.hours > 30 ? 'the next morning' : q.date || P.DAYS[G.sky]}, ${clock(G.hours)}`;
  T.innerHTML = A.innerHTML = ''; if (n === 0 && p.stage === 'before' && said === undefined) el('p', `${Story.at(q.id) ? 'So far: ' : ''}${q.sofar}`, T).className = 'sofar'; if (said === undefined) for (const s of p.t) el('p', s, T); else { el('i', p.say[said][0], T); for (const s of p.say[said][1]) el('p', s, T); }
  const go = () => showTale(pages, n + 1), leaving = end && p.stage === 'before', asks = p.say && said === undefined; if (leaving && !asks) el('p', `${q.job}.`, T).className = 'todo'; const note = leaving ? Story.at(q.id) ? `Find your own way there, without the autopilot, and you’ll read a page of ${tome} tonight.` : 'You can find your own way by the lights, or let the autopilot take you.' : end && p.stage === 'after' && !p.leaf && !p.end && G.told && !G.told.own ? `${G.flown ? 'You used the autopilot tonight.' : 'You asked to be shown where you were tonight.'} There’s a page of ${tome} here if you come back and find your own way.` : '';
  $('taleNote').hidden = !note || asks; $('taleNote').textContent = note;
  if (asks) p.say.forEach(([line], i) => add(line, () => showTale(pages, n, i)));
  else if (p.act === 'lamp') add(p.go, () => { G.notices = G.notices.filter(o => o.id !== 'ward'); setNight(G); look(true); window.Sound.call('crackle', 0, 0.7); go(); }, 'solid');
  else if (leaving) { add('Set off', () => sailTale(false), 'solid'); add('Set off on autopilot', () => sailTale(true)); }
  else if (!end) add('Go on', go, 'solid');
  else { Story.read(); if (p.end) { add('Finish', toTitle, 'solid'); const k = Story.LEGS[Story.at(q.id) + 1]; if (k) add(`Start “${Story.bookOf(k.id).name}”`, () => { dip(); openTale(k.id); }); else { add('Keep a lighthouse for a night', () => { toTitle(); $('m-keep').click(); }); add('Go exploring, with a letter to deliver', () => { toTitle(); $('m-free').click(); }); } } else { const k = Story.LEGS[Story.at(q.id) + 1]; k ? add(`Go on to “${k.name}”`, () => { dip(); openTale(k.id); }, 'solid') : add('Go on', toTitle, 'solid'); } }
  if (n === 0 && said === undefined && p.stage === 'after' && G.track.length > 2) add('Compare my track', () => truth(), 'slight'); if (!asks && !p.end && (end || n === 0)) add('Save and quit', toTitle, 'slight');
  $('tale').scrollTop = 0; $('taleName').focus({ preventScroll: true });
}
function sailTale(auto) {
  const q = Story.leg(G.story), o = Story.deal(q.id), w = way(q.from), at = q.seek && q.seek.at; shutTale(); Story.now = q.id; o.hours += dist(...w.gate, ...w.end) / 8;
  G = Object.assign(fresh(), o, { phase: 'sail', heading: w.out, want: w.out, dr: [o.x, o.y], beat: 0 }); G.track = [[G.x, G.y]]; G.account = [null, [G.x, G.y]]; if (at) { Calls.start(G, Calls.who(q.seek.id), at); G.help = 1; } setNight(G); if (sea && sea.fine) sea.warm(G.to);
  clearDeck(w.out); $('home').hidden = $('log').hidden = true; $('book').hidden = false; R.manifest(null); applyView(); goalNow(); if (auto) { autopilot(true); az = G.want; }
  requestAnimationFrame(() => { sizeTape(); chart.resize(); chart.fit(false, Math.min(G.x, at ? at[0] : G.x), Math.max(bound.x, G.x)); chart.look((G.x + bound.x) / 2, ((at ? at[1] : G.y) + bound.y) / 2); hintNow(); });
}
/* on the way: what's said, and when something strange happens */
function tales() {
  const n = Story.watch(G, { now, busy: !!danger || !!pending || foundUntil > now, left: dist(G.x, G.y, ...way(bound.id).end), where: whereabouts }); if (!n) return; stirred = now;
  if (n.squall) G.squallAt = G.run; else if (n.omen) Omens.start(G, n.omen, n.lines); else { say(n.say, n.secs); if (n.bell) window.Sound.toll(P.place(Story.leg(G.story).from).bell, n.bell); }
}
/* ---------- keeping the light (keep.js) ---------- */
$('watches').insertAdjacentHTML('beforeend', Keep.NIGHTS.map(n => `<label><input type="radio" autocomplete="off" name="watch" id="k-${n.id}" value="${n.id}"><span>${n.name}<i></i></span></label>`).join('')); $('watches').addEventListener('change', offer);
function showWatches() {
  const got = Keep.open().map(n => n.id), now = (document.querySelector('[name=watch]:checked') || {}).value; if (!got.includes(now) || G.watch) $('k-' + Keep.next()).checked = true;
  for (const n of Keep.NIGHTS) { const r = $('k-' + n.id), b = Keep.book.nights[n.id], c = b ? b.won.reduce((x, y) => x + y, 0) : 0; r.parentElement.hidden = !got.includes(n.id); const s = r.nextElementSibling.lastElementChild; s.textContent = b ? '★'.repeat(c) + '☆'.repeat(3 - c) : ''; s.setAttribute('aria-label', b ? `, ${c} of 3 stars` : ''); }
  $('watchesHead').textContent = `Choose a night. It’s a different winter from the stories. You’ve won ${Keep.stars()} of ${Keep.STARS} stars.`;
}
function watchOf(id) { const n = Keep.night(id), [x, y] = way('ward').gate; return { ...P.fixed({ to: 'ward', night: 'own', sky: n.sky, look: { cover: 0.5, aurora: id === 'fleet' ? 0.6 : 0, frost: 0.4, sea: 1 }, hours: 20, notices: [], tide: { flow: 1, k: 0.5, top: 20 } }, n.mix, { x, y }), by: 0, keep: id }; }
const LEAN = 3.4 / M, lampLit = () => !!(G.watch && G.watch.lamp);
/* where you're standing: right outside the lantern, on whichever side you're looking from */
const gallery = a => { const h = Keep.WARD.lampZ - 5.6, s = Math.sin(a * D2R), c = Math.cos(a * D2R), v = G.watch.lamp && Keep.beam(G.watch, a), d = v ? v.d * M : 3000; return { lift: h, ray: G.watch.lamp ? { from: [G.x * M + c * 1.5 + s * 0.6, G.y * M - s * 1.5 + c * 0.6, h + 1.3], az: v ? bearing(G.x, G.y, v.x, v.y) : a, dip: h / d } : null }; };
const vessel = v => ({ id: v.id, kind: v.kind, name: Keep.KINDS[v.kind].name, x: v.x, y: v.y, d: dist(v.x, v.y, G.x, G.y), hd: v.hd, moving: v.state !== 'aground' });
/* what's lit: not your own boat, but whoever you've got the lamp on, whoever's answering, and whatever's out to the east */
function onGallery(Z) {
  const w = G.watch; Z.aboard = []; Z.lights = Z.lights.filter(l => !l.boat); for (const v of w.boats) { if (v.glow > 0.02) Z.lights.push({ p: [v.x * M, v.y * M, 5], c: [1, .95, .82], k: 0.75 * v.glow, r: 3.5, soft: 200 }); if (v.answer > 0 && (v.answer % 0.8) > 0.4) Z.lights.push({ p: [v.x * M, v.y * M, 12], c: [1, 1, 1], k: 1.5, r: 5, soft: 200 }); if (v.state === 'aground') Z.lights.push({ p: [v.x * M, v.y * M, 40 + 60 * Math.sin(Math.min(1, (14 - v.gone) / 12) * Math.PI)], c: [1, .16, .1], k: 1.4, r: 6, soft: 300 }); }
  for (const l of Keep.lights(w, now)) Z.lights.push({ p: [l.x * M, l.y * M, l.z], c: l.c, k: l.k, r: l.far ? 9 : 5, soft: 200 }); return Z;
}
let watchSaid = 0;
function tellWatch(text, secs = 9) { put('keepSays', text); watchSaid = now + secs; }
/* what to do next, when nobody's said anything lately. Once you've kept a night, it only speaks up about a ship in danger or the clockwork */
function watchAdvice(w, v) {
  if (w.auto || w.over || w.odd) return ''; const at = q => whereabouts(bearing(...Keep.HERE, q.x, q.y)), bad = w.boats.find(q => q.bad && q.late && q.state === 'going' && Keep.near(w, q));
  if (bad) return w.lamp && Keep.beam(w, az) === bad ? 'Hold the lamp on her until she turns.' : `Look ${at(bad)}, and shine the lamp on her until she turns.`;
  if (Keep.out(w)) return 'The light’s out. Press Wind the light.'; if (w.wound < 22) return 'Press Wind the light, before it stops.';
  if (Keep.kept()) return ''; if (v && !v.log) return 'Press Write her down while you’re looking at her.'; const q = w.boats.find(q => !q.log && q.state !== 'aground' && Keep.near(w, q)); return q ? `There’s a light ${at(q)}, and it isn’t in the log yet. Look at it.` : '';
}
/* a page, on the same card the stories use */
function watchPage(head, when, text, buttons) {
  const T = $('taleText'), A = $('taleGo'); telling = true; T.innerHTML = A.innerHTML = ''; $('tale').classList.remove('leaf'); $('taleNote').hidden = true; $('taleName').textContent = head; $('taleWhen').textContent = when; for (const s of text) { const e = document.createElement('p'); e.textContent = s; T.append(e); }
  for (const [t, f, c] of buttons) { const b = document.createElement('button'); b.textContent = t; b.className = c || ''; b.addEventListener('click', f); A.append(b); } $('tale').hidden = false; $('tale').scrollTop = 0; $('taleName').focus({ preventScroll: true });
}
function openWatch(id) {
  const n = Keep.night(id), o = watchOf(id); G = Object.assign(fresh(), o, { phase: 'watch', watch: Keep.start(id), x: Keep.HERE[0], y: Keep.HERE[1], heading: 270, want: 270, track: [] }); setNight(G); az = 275; pitch = -3; lock = null; setGlass(false); setLamp('white'); closePop(); look(true); ship.className = 'homeward watching';
  $('home').hidden = $('log').hidden = true; $('book').hidden = false; $('keep').hidden = true; R.manifest(null); applyView(); standBy(); window.Sound.start(); window.Sound.fade(soundOn); if (sea && sea.fine) sea.warm('ward');
  const teach = Keep.kept() ? [] : ['Look round for lights on the water. A red light means that she’s going left, and a green one that she’s going right. If you can see both, she’s coming straight at you. Two white lights are something long, and one is a fishing boat.'];
  $('bSelf').setAttribute('aria-pressed', false); watchPage(n.name, `Ward Rock, ${n.date}, 20:00`, [...n.before, ...teach], [['Start the watch', () => { shutTale(); $('keep').hidden = false; $('bBlow').hidden = !n.horn; $('keepAsk').hidden = true; tellWatch('Drag the view to look round. The lamp shines wherever you’re looking.', 12); showWatch(); }, 'solid'], ['Not tonight', toTitle, 'slight']]);
}
function standBy() { const a = az * D2R; G.x = Keep.HERE[0] + Math.sin(a) * LEAN; G.y = Keep.HERE[1] + Math.cos(a) * LEAN; G.heading = az; }
function keeping(dt) {
  const w = G.watch; lock = null; settle = false; standBy(); if (telling || w.over) return; if (w.auto) mind(dt);
  for (const e of Keep.watch(w, dt, az)) {
    const v = e.at, where = v ? whereabouts(bearing(...Keep.HERE, v.x, v.y)) : ''; if (e.say && !(e.soft && now < watchSaid - 5)) tellWatch(e.say.replace('{where}', where), e.soft ? 6 : 11);
    if (e.sound === 'farhorn0') window.Sound.call('honk', 0, 1); else if (e.sound) window.Sound.call(e.sound, v ? Math.sin(turn(az, bearing(...Keep.HERE, v.x, v.y)) * D2R) * 0.8 : e.sound === 'farhorn' ? Math.sin(turn(az, 90) * D2R) * 0.8 : 0, 0.8); if (e.over) return dawn();
  }
  G.hours = Keep.hours(w); Keep.WARD.out = Keep.out(w) ? 1 : 0; if (frame % 5 === 0) showWatch();
}
function showWatch() {
  const w = G.watch, T = w.tally, v = Keep.sight(w, az, perPx() * vw * 0.03), n = T.right + T.wrong; put('keepClock', clock(G.hours)); put('keepHow', v ? v.log ? `${Keep.KINDS[v.kind].name[0].toUpperCase()}${Keep.KINDS[v.kind].name.slice(1)}, ${v.d.toFixed(1)} miles. She’s in the log.` : `A light, ${v.d.toFixed(1)} miles. She isn’t in the log yet.` : n ? `${n} in the log.` : 'Nothing in the log yet.');
  $('bWrite').disabled = !v || !!v.log; $('bWind').firstElementChild.style.transform = `scaleX(${(w.wound / Keep.WIND).toFixed(3)})`; $('bWind').classList.toggle('low', w.wound < 22); $('bBlow').disabled = w.horn > 0; $('bShine').setAttribute('aria-pressed', w.lamp); if (now > watchSaid && $('keepAsk').hidden) put('keepSays', watchAdvice(w, v));
}
function shine_(on) { const w = G.watch; if (!w || w.over || telling) return; w.lamp = on; stirred = now; window.Sound.pencil(); showWatch(); }
function windUp() { const w = G.watch; if (!w || w.over || telling) return; const was = Keep.out(w); Keep.wind(w); window.Sound.call('crackle', 0, 0.5); tellWatch(was ? 'It takes a minute to get going again. There. It’s lit.' : 'You wind the weight up to the top.', 5); showWatch(); }
function blow() { const w = G.watch; if (!w || w.over || telling || $('bBlow').hidden) return; const ev = Keep.horn(w); if (!ev) return; window.Sound.call('honk', 0, 1); if (!ev.length) tellWatch('Nobody seems to have needed it.', 5); for (const e of ev) tellWatch(e.say.replace('{where}', whereabouts(bearing(...Keep.HERE, e.at.x, e.at.y))), 9); showWatch(); }
/* writing her down. What's right is what you could see when you pressed the button */
function writeDown() {
  const w = G.watch, v = w && !w.over && !telling && Keep.sight(w, az, perPx() * vw * 0.03), A = $('keepAsk'); if (!v || v.log) return; A.innerHTML = ''; A.hidden = false; tellWatch('What is she, and which way’s she going?', 60);
  for (const c of Keep.choices(v)) { const b = document.createElement('button'); b.textContent = c.text; b.addEventListener('click', () => { A.hidden = true; if (v.log) return; const what = Keep.write(w, v, !!c.right); window.Sound.pencil(); tellWatch(c.right ? `That’s her. ${what}, at ${clock(G.hours)}.` : `No. You look again, and cross it out. ${what}, at ${clock(G.hours)}.`, 7); showWatch(); $('bWrite').focus({ preventScroll: true }); }); A.append(b); } A.firstChild.focus({ preventScroll: true });
}
/* doing it for you: looks at whoever needs it most, lights the lamp, and writes them down */
function mind(dt) {
  const w = G.watch, by = w.boats.filter(v => v.state !== 'aground' && v.d < w.reach), v = by.filter(v => v.bad).sort((a, b) => a.d - b.d)[0] || by.filter(v => !v.log && Keep.near(w, v))[0]; w.lamp = !!(v && v.bad); if (w.horn <= 0 && !$('bBlow').hidden && w.boats.some(b => b.bad && b.d < 1.7)) blow();
  if (v) { const b = bearing(...Keep.HERE, v.x, v.y); az = norm360(az + turn(az, b) * Math.min(1, dt * 1.4)); pitch += (-3 - pitch) * Math.min(1, dt); if (!v.log && Math.abs(turn(az, b)) < 2) { Keep.write(w, v, true); showWatch(); } } else if (w.odd) az = norm360(az + turn(az, 90) * Math.min(1, dt * 0.4));
}
function watchKey(e) { const k = e.key.toLowerCase(); if (telling) return false; if (/^arrow/.test(k)) { if (e.target.closest && e.target.closest('#keepAsk')) return false; if (!e.repeat) pressKey(e.key); return true; } if (e.repeat) return false; if (k === ' ') { if (e.target.closest && e.target.closest('button')) return false; shine_(!G.watch.lamp); } else if (k === 'n') writeDown(); else if (k === 'w') windUp(); else if (k === 'h') blow(); else if (k === 'g') setGlass(!glass); else return false; return true; }
function dawn() {
  const w = G.watch, T = w.tally, r = Keep.settle(w), n = Keep.night(w.id), text = []; Keep.WARD.out = 0; w.lamp = false; $('keep').hidden = true; setGlass(false); showWatches();
  G.hours = 32.35; az = 122; pitch = 4; lock = null; look(true);
  text.push('It’s gone eight o’clock, and it’s getting light. The keeper comes up with two mugs, and reads what you’ve written before he says anything.');
  text.push(`${['No ships', 'One ship', 'Two ships', 'Three ships', 'Four ships', 'Five ships', 'Six ships', 'Seven ships', 'Eight ships', 'Nine ships', 'Ten ships'][T.ships] || `${T.ships} ships`} came by. ${T.hit ? `${['', 'One ship', 'Two ships', 'Three ships', 'Four ships', 'Five ships'][T.hit] || `${T.hit} ships`} touched the rocks.` : 'Nobody touched the rocks.'} ${w.dark ? `The light was out for ${Math.max(1, Math.round(w.dark * 600 / w.long))} minutes.` : 'The light never stopped.'} ${T.right === T.ships && !T.wrong ? 'Every one of them’s in the log, and put down right.' : T.right ? `You put ${T.right} of them down right.` : T.wrong ? 'You didn’t put any of them down right.' : 'You didn’t write any of them down.'}`);
  text.push(r.own ? `★ ${Keep.GOALS.filter((_, i) => r.won[i]).join('. ★ ')}`.replace(/^★ $/, 'No stars tonight. There’ll be other nights.') : 'You had it done for you tonight, so there are no stars. Keep the watch yourself, and he’ll show you what the old logbook says for the same date.');
  if (r.own) text.push(`He turns the old logbook round, so you can read it. “${n.log}”`); const got = Record.news(Record.check()); if (got) text.push(got);
  const i = Keep.NIGHTS.indexOf(n), k = Keep.NIGHTS[i + 1]; watchPage(T.hit ? 'Morning' : 'Morning, and all’s well', `Ward Rock, ${clock(G.hours)}`, text, [...(k ? [[`Go on to “${k.name}”`, () => { dip(); openWatch(k.id); }, 'solid']] : []), ['Keep this night again', () => { dip(); openWatch(n.id); }], ['Finish', toTitle, k ? 'slight' : 'solid']]);
}
$('bShine').addEventListener('click', () => shine_(!G.watch.lamp)); $('bWrite').addEventListener('click', writeDown); $('bWind').addEventListener('click', windUp); $('bBlow').addEventListener('click', blow); $('bDone').addEventListener('click', () => toTitle());
$('bSelf').addEventListener('click', () => { const w = G.watch; w.auto = !w.auto; if (w.auto) w.helped = true; else w.lamp = false; $('bSelf').setAttribute('aria-pressed', w.auto); tellWatch(w.auto ? 'You can just watch. There won’t be any stars for tonight.' : 'It’s yours again.', 7); });
/* the end of a challenge: which stars you won, and what to do next */
function judge(led) {
  const q = !led && G.quest && Q.of(G); $('bNextSet').hidden = $('bRetry').hidden = !q; if (!q) return aims('homeAims');
  const list = Q.goals(q, G), r = Q.settle(G), all = list.every(g => g.won || g.had); aims('homeAims', list); showQuests(); $('homeHead').textContent = q.name; $('bNextSet').classList.toggle('solid', all); $('bRetry').classList.toggle('solid', !all);
  $('homeText').textContent = `You’ve reached ${nm(G.to)}. It took ${r.mins} minutes${!r.was ? '' : r.mins < r.was ? `, your quickest yet` : `, and your quickest so far is ${r.was}`}. ${all && r.fresh ? 'That’s every star on this one.' : r.fresh ? `You’ve won ${some(r.fresh, 'new star')}.` : all ? 'You already had every star.' : 'There are still stars to win here.'}`;
}
$('bRetry').addEventListener('click', () => { offer(); begin(false); }); $('bNextSet').addEventListener('click', () => { $('q-' + Q.after(G.quest)).checked = true; toTitle(); });
const some = (n, w) => n === 0 ? `no ${w}s` : n === 1 ? `one ${w}` : `${n} ${w}s`;
function tell() {
  const own = G.fixes.filter(f => !f.told), err = own.map(f => dist(f.x, f.y, f.tx, f.ty)), out = [`You reached ${nm(bound.id)} at ${clock(G.hours)} after ${G.run.toFixed(1)} miles, with ${some(G.bearings, 'bearing')}.`];
  if (G.flown || (G.helped && !G.asked)) out.push('You used the autopilot.'); if (G.asked) out.push('You asked to be shown where you were.');
  if (own.length === 1) out.push(`When you marked your position, you were ${far(err[0])} out.`); else if (own.length) out.push(`Your best position was ${far(Math.min(...err))} out, and your worst was ${far(Math.max(...err))}.`);
  const said = new Set(); for (const [r, i] of G.wrong) { const s = `You mistook ${LIGHTS[r].name} for ${LIGHTS[i].name}.`; if (!said.has(s)) { said.add(s); out.push(s); } }
  if (!G.wrong.length && G.bearings > 1) out.push('You identified every light correctly.'); if (G.aground) out.push(`You ran aground ${G.aground === 1 ? 'once' : `${G.aground} times`}.`);
  $('logText').innerHTML = ''; for (const t of out) { const p = document.createElement('p'); p.textContent = t; $('logText').append(p); }
}
$('bTruth').addEventListener('click', () => truth());
function truth() { tell(); unpinTable(); $('table').style.visibility = ''; $('bAgain').textContent = G.round || G.free || G.story ? 'Back to the harbour' : 'New trip'; G.phase = 'truth'; $('tale').hidden = true; reveal = calm ? 1 : 0; ship.className = 'truth'; showTab('chart'); $('home').hidden = true; $('book').hidden = true; $('log').hidden = false; requestAnimationFrame(() => { chart.resize(); { const xs = G.track.map(p => p[0]); chart.fit(true, Math.min(...xs), Math.max(...xs)); } }); }
$('bAgain').addEventListener('click', () => { if (G.story) { G.phase = 'home'; ship.className = 'homeward'; $('log').hidden = true; $('book').hidden = false; $('tale').hidden = false; return; } if (G.free) { G.phase = 'home'; ship.className = 'homeward'; $('log').hidden = true; $('book').hidden = false; $('home').hidden = false; $('bTruth').focus(); return; } if (!G.round) return toTitle(); G.phase = 'quay'; ship.className = 'homeward atquay'; $('log').hidden = true; $('book').hidden = false; $('quay').hidden = false; $('bWas').focus(); });
$('bGo').addEventListener('click', () => { if (mode !== 'round') return begin(false); kept = kept || R.start(); atQuay(kept); if (!kept.legs) R.save(kept); }); $('bLed').addEventListener('click', () => begin(true));
$('bOther').addEventListener('click', () => { if (mode !== 'round') return offer(); if ($('bOther').dataset.sure) { delete $('bOther').dataset.sure; R.forget(); showRound(); } else { $('bOther').dataset.sure = 1; $('bOther').textContent = 'Erase this round?'; } });
$('bQuit').addEventListener('click', () => { $('help').close(); if (G.phase !== 'title') { G.pilot = null; runPilot(); engine(0); if (pending) cancelNaming(); closePop(); toTitle(); } });

/* ---------- one step of the world ---------- */
let kNext = 0;
function look(all) { const v = wx.vis; for (let n = 0; n < (all ? LIGHTS.length : 3); n++) { const L = LIGHTS[kNext++ % LIGHTS.length], q = K[L.i]; q.d = dist(G.x, G.y, L.x, L.y); q.t = reach(L, G.x, G.y, EYE, v); if (all) q.k = q.t; } }
/* the tide where you are. It slackens close to the shore, so it won't carry you onto it */
const drift = () => { const f = Math.min(1, Math.max(0, (room(G.x, G.y) - 26) / 150)) * (G.pilot ? 0.6 : 1); return stream(G.x, G.y, G.hours).map(k => k * f); };
/* when you let time pass, the clock runs faster still, but only with sea room all round you, nobody near and nothing waiting to be dealt with */
const BRISK = 35, ramp = (v, lo, hi) => { const f = Math.min(1, Math.max(0, (v - lo) / (hi - lo))); return f * f * (3 - 2 * f); };
const easy = () => G.pilot || G.ringing || (G.call && !(G.story && G.call.state === 'tow')) || G.omen || danger || (G.beatEnd && now < G.beatEnd) ? 0 : Math.min(ramp(room(G.x, G.y), 450, 1100), ramp(window.Life.nearest(), 0.35, 0.8), ramp(dist(G.x, G.y, ...way(bound.id).gate), 0.4, 1.2), G.free ? Finds.slow() : 1);
let swift = false, swiftPref = null; try { swiftPref = localStorage.getItem('enough.swift'); } catch (e) {}
/* on autopilot time passes quickly unless you've asked it not to. Steering for yourself, it's the other way about */
function setSwift(v, by) { if (by) { swiftPref = v ? '1' : '0'; try { localStorage.setItem('enough.swift', swiftPref); } catch (e) {} } swift = v; $('bSwift').setAttribute('aria-pressed', v); $('bSwift').textContent = v ? 'Time: fast' : 'Time: normal'; }
/* once, on a long stretch, if you've never touched the Time button */
let nagged = false; function nag() { if (nagged || swift || swiftPref !== null || G.phase !== 'sail' || !G.plotted || !G.course || G.pilot || G.run < 0.3 || danger || G.call || G.omen || G.squall || pending || foundUntil > now || (note && now < note.until) || dist(G.x, G.y, ...way(bound.id).end) < 1.2) return; nagged = true; say('It’s open water for a while. Press Time to pass it faster. It slows down by itself when something needs you.', 9); }
$('bSwift').addEventListener('click', () => { stirred = now; setSwift(!swift, true); });
/* the clock runs fast in open water, and slows as you get near anything, so there's time to steer. It slows for the last mile to the harbour you're bound for, too */
const hurry = () => { const f = Math.min(1, Math.max(0, (room(G.x, G.y) - 70) / 580)); const near = G.free ? Math.min(Finds.slow(), G.auto || !G.left ? 1 : Math.min(1, Math.max(0, (dist(G.x, G.y, ...way(bound.id).end) - 0.3) / 0.6))) : G.auto || G.pilot || !G.left ? 1 : Math.min(1, Math.max(0, (dist(G.x, G.y, ...way(bound.id).end) - 0.55) / 0.8)); return 5 + (RUSH - 5) * Math.min(near, Calls.slow(G), Creels.slow(G, G.round), G.omen ? G.omen.id === 'ship' ? 0 : 0.25 : 1, G.squall || (G.story && Story.waiting(G)) ? 0 : 1, f * f * (3 - 2 * f)) + (swift && !G.squall && !(G.story && Story.waiting(G)) ? BRISK * easy() : 0); };
/* how far you could go in a direction before running out of water, in metres */
function clearFor(b, max) { const s = Math.sin(b * D2R) / M, c = Math.cos(b * D2R) / M, need = Math.min(17, room(G.x, G.y) * 0.9); for (let d = 8; d < max; d += 8) if (room(G.x + s * d, G.y + c * d) < need) return d; return Infinity; }
/* keep a look-out ahead. Warn in good time, and stop short of the shore rather than run into it */
function lookout() {
  if (turnFirst && Math.abs(turn(G.heading, G.want)) < 16) { const t = turnFirst.t; engine(t); }
  { const e = !G.auto && !G.inn && entry(); if (e && e.last && !G.near.shut && Math.abs(turn(G.heading, e.b)) < 10 && Math.abs(turn(G.want, e.b)) < 10) { danger = null; if (G.throttle) return; } }      // lined up on the landing, with clear water to it: that's not land to be warned about
  if (G.auto || G.inn || (!G.throttle && !(danger && danger.stopped))) { if (danger && !danger.stopped) danger = null; return; }
  const [u, v] = drift(), k = Math.max(G.speed, 3), h = G.heading * D2R, over = norm360(Math.atan2(Math.sin(h) * k + u, Math.cos(h) * k + v) / D2R), mps = k * 0.5144 * hurry(), d = clearFor(over, Math.max(190, mps * 9)), stop = 34 + mps * k / 6.4, off = turn(G.heading, G.want), round = Math.abs(off) > 12 && clearFor(G.want, 420) === Infinity;
  if (d === Infinity || (round && d > stop)) { danger = null; return; }
  let safe = norm360(G.heading + 180), side = 1; const lean = off || turn(G.heading, bearing(G.x, G.y, ...way(bound.id).gate)); const wants = room(G.x, G.y) + 90; let got = 0; out: for (const roomy_ of [1, 0]) for (let a = 15; a <= 180; a += 15) for (const q of lean < 0 ? [-1, 1] : [1, -1]) { const b = norm360(G.heading + q * a), k = b * D2R; if (clearFor(b, 420) === Infinity && (!roomy_ || room(G.x + Math.sin(k) * 200 / M, G.y + Math.cos(k) * 200 / M) > wants)) { safe = b; side = q; got = 1; break out; } } if (!got) side = lean < 0 ? -1 : 1;
  if (d < stop && G.throttle) { const t = G.throttle; if (round) { engine(0); turnFirst = { t }; danger = null; return; } engine(0); if (G.plotted && G.dr && dist(...G.dr, G.x, G.y) > 0.1) G.astray = (G.astray || 0) + 1; G.course = null; G.way = []; G.plotted = 0; danger = { d, safe, side, stopped: 1 }; stirred = now; chart.touch(); note = null; hintNow(); goalNow(); return; }
  if (danger && danger.stopped) { if (Math.abs(off) > 3 && round) danger = null; else danger.d = Math.min(d, danger.d); return; }
  if (!danger) { stirred = now; note = null; } danger = { d, safe, side };
}
/* touching the bottom, or a pier: the boat stops and slides off into deeper water */
function shove(dt, x, y) {
  let best = -1, bx = 0, by = 0; for (let a = 0; a < 16; a++) { const s = Math.sin(a * Math.PI / 8), c = Math.cos(a * Math.PI / 8), r = room(G.x + s * 0.012, G.y + c * 0.012); if (r > best && through(G.x, G.y, G.x + s * 0.012, G.y + c * 0.012) < 0) { best = r; bx = s; by = c; } } const step = Math.min(0.006, 14 * dt / M);
  if (now - touchedAt > 9 && !G.auto) { G.aground++; G.hours += 0.1; window.Sound.gravel(); const n = pier(x, y); autopilot(false); note = null; say(n >= 0 ? `You’ve touched the ${NAMED[n]} at Port Merrin. ${wayPast(G.x, G.y)} between the red light and the green.` : 'You’ve touched the bottom. You’re sliding back into deeper water. It cost you six minutes.', 9); }
  touchedAt = now; if (!G.auto) { engine(0); G.course = null; G.way = []; G.plotted = 0; G.inn = 0; } G.speed = Math.min(G.speed, 1); return [G.x + bx * step, G.y + by * step];
}
function sail(dt) {
  G.speed += Math.max(-3.2 * dt, Math.min(2.6 * dt, SPEED[G.throttle] * Calls.drag(G) - G.speed)); const way_ = Math.min(1, G.speed / 3), rate = 1 + (hurry() - 1) * way_, dh = dt * rate / 3600;
  if (G.auto || G.inn) autoSteer(); if (frame % 3 === 0) lookout();
  /* with tide tables, a plotted course leans into the tide, and so does your reckoning of where you've got to */
  const tables = G.plotted && G.course && G.dr && gear().tables ? 0.85 : 0; if (tables) { const b = bearing(...G.dr, ...G.course) * D2R, [u, v] = drift().map(k => k * tables), k = Math.max(3, G.speed), a = Math.asin(Math.max(-0.9, Math.min(0.9, (u * Math.cos(b) - v * Math.sin(b)) / k))), d = dist(...G.dr, ...G.course); if (d > 0.03) G.want = norm360((b - a) / D2R); G.legTo = G.run + d * k / Math.max(1, k * Math.cos(a) + u * Math.sin(b) + v * Math.cos(b)); }
  const off = turn(G.heading, G.want), r = (17 + 13 * way_) * dt; G.heading = norm360(G.heading + Math.max(-r, Math.min(r, G.auto || G.inn ? off : off * Math.min(1, dt * 5)))); G.hours += dh;
  const s = Math.sin(G.heading * D2R), c = Math.cos(G.heading * D2R), run = G.speed * dh, [u, v] = drift();
  offX += G.speed * 0.9 * dt * s; offY += G.speed * 0.9 * dt * c; G.run += run; let nx = G.x + s * run + u * dh, ny = G.y + c * run + v * dh, slid = null;
  if (nx < 0.06 || ny < 0.06 || nx > W - 0.06 || ny > H - 0.06) { nx = Math.min(W - 0.06, Math.max(0.06, nx)); ny = Math.min(H - 0.06, Math.max(0.06, ny)); if (G.throttle) { engine(0); G.speed = 0; G.course = null; say('That’s the edge of the chart. There’s nothing drawn past here. Turn round.', 9); } }
  callers(); wx = P.weather(G.wx, G.run); squalls(dt); omens(dt); wildlife(dt); pilotBook(dt); if (!G.turned && wx.f > 0.25) { G.turned = 1; if (G.wx.turn) say(G.wx.turn, 10); }
  if (wx.rain > 0.2) G.fallen = Math.max(0, (G.fallen || 0) - dt * 0.03);
  if (wx.snow > 0.1) G.fallen = Math.min(0.9, (G.fallen || 0) + dt * 0.02 * wx.snow);
  if ((room(nx, ny) < 9 && room(nx, ny) <= room(G.x, G.y)) || through(G.x, G.y, nx, ny) >= 0) { const q = shove(dt, nx, ny); slid = [q[0] - G.x, q[1] - G.y];[nx, ny] = q; }
  if (G.free) { const q = Finds.fend(G, nx, ny); if (q) { slid = [q[0] - G.x, q[1] - G.y]; [nx, ny] = q; G.speed = Math.min(G.speed, 1); if (G.throttle) { autopilot(false); engine(0); G.course = null; G.way = []; G.plotted = 0; window.Sound.bumpUp(); say('That’s as close as you can get. Turn away before you go on.', 6); } } }
  G.x = nx; G.y = ny; G.vague = G.auto ? 0 : (G.vague || 0) + 1.7 * (1 - tables) * dh; if (G.dr) { G.dr = G.auto ? [nx, ny] : slid ? [G.dr[0] + slid[0], G.dr[1] + slid[1]] : [G.dr[0] + s * run + u * dh * tables, G.dr[1] + c * run + v * dh * tables]; const a = G.account[G.account.length - 1]; if (a && dist(...a, ...G.dr) > 0.06) G.account.push([...G.dr]); }
  const p = G.track[G.track.length - 1]; if (dist(...p, G.x, G.y) > 0.03) G.track.push([G.x, G.y]);
  for (const l of G.lines) l.fade = Math.max(0, 1 - (G.run - l.run) / 1.5) * (l.used ? 0.5 : 1); G.lines = G.lines.filter(l => l.fade > 0.03);
  if (G.course && G.run >= G.legTo) { if (G.way.length) setLeg(G.way.shift()); else { const plotted = G.plotted; G.course = null; G.plotted = 0; G.legs = (G.legs || 0) + 1; engine(0); if (!G.pilot) say(plotted ? `You should be at ${where()} by now, but the tide has pushed you off course. Take bearings on two lights to see where you are, then plot again.` : 'You should be at your mark by now. Take bearings on two lights to check.', 14); } }
  const g = window.Chart.GHOST; if (!G.ghost && Math.hypot((G.x - g.x) / g.rx, (G.y - g.y) / g.ry) < 0.7) { G.ghost = 1; say('The chart shows an island here, but there isn’t one. “E.D.” means “existence doubtful”.', 10); }
  if (G.speed > 0) chart.touch();
  if (frame % 10 === 0) { const e = entry(); if (e && e.inside && G.seen !== bound.id) { G.seen = bound.id; G.vague = 0; G.dr = [G.x, G.y]; G.account.push(null, [G.x, G.y]); G.course = null; G.way = []; G.plotted = 0; chart.touch(); } const near = e && (e.left < 0.5 ? 2 : e.left < 1.1 ? 1 : 0); if (near && !G.auto && !G.pilot && G.close !== bound.id + near) { G.close = bound.id + near; const w = way(bound.id), [cw, ch] = chart.size(), a = G.dr && dist(...G.dr, ...w.end) < 1.6 ? G.dr : w.gate, q = [w.gate, w.end, a], x0 = Math.min(...q.map(p => p[0])), x1 = Math.max(...q.map(p => p[0])), y0 = Math.min(...q.map(p => p[1])), y1 = Math.max(...q.map(p => p[1])); chart.look((x0 + x1) / 2, (y0 + y1) / 2, Math.min(330, (cw - 150) / (x1 - x0 + 0.01), (ch - 100) / (y1 - y0 + 0.01))); chart.touch(); } }
  if (G.free) return roaming(dt);
  if (G.story) tales(); if (!G.round) { if (berthed(bound) && !(G.story && helping())) arrive(); return; }
  if (!G.left) { if (dist(G.x, G.y, ...way(G.from).end) > 0.2) G.left = true; }
  const port = portHere(); if (port) return tieUp(port);
}
/* the piers at Port Merrin */
const wayPast = (x, y) => through(x, y, HARBOUR.x, HARBOUR.y) >= 0 ? 'The way in is' : 'The way out is', NAMED = ['north pier', 'south pier'];
/* ---------- drawing on the glass ---------- */
function drawHud(q) {
  const d = DPR(), c = hc; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, vw, vh); marker = null; if (G.phase === 'watch' && !telling) return instruments(c); if (G.phase !== 'sail') return; if (dim * (1 - down) >= 0.03) instruments(c); if (down < 0.5) waymarks(c);
}
/* where the buttons along the top leave room for the compass. On a very shallow view it goes along the bottom */
let gapL = 325, gapR = 0; const gaps = () => { const v = $('view').getBoundingClientRect(), a = $('views').getBoundingClientRect(), b = $('bGlass').getBoundingClientRect(); gapL = a.width ? a.right - v.left + 24 : 24; gapR = b.width ? b.left - v.left - 24 : vw - 330; };
const shallow = () => vh < (vw < 780 ? 205 : 150), crowded = () => vw < 780 || gapR < vw / 2 + 34;
function instruments(c) {
  if (!gapR || frame % 30 === 0) gaps();
  const s = spread(), X = a => vw / 2 + Math.tan(a * D2R) / s.h * vw / 2, hf = Math.atan(s.h) / D2R, low = shallow(), under = low || crowded(), top = low ? vh - 32 : under ? 58 : 14;
  if (fov < 40) { const r = Math.min(vh * 0.62, vw * 0.42), o = Math.min(r * 0.6, vw / 2 - r * 0.9); c.globalAlpha = Math.min(1, (40 - fov) / 20); c.fillStyle = 'rgba(2,5,8,.93)'; c.fillRect(0, 0, vw, vh); c.globalAlpha = 1; c.globalCompositeOperation = 'destination-out'; for (const k of [-1, 1]) { const e = c.createRadialGradient(vw / 2 + k * o, vh / 2, r * 0.93, vw / 2 + k * o, vh / 2, r); e.addColorStop(0, '#000'); e.addColorStop(1, 'transparent'); c.fillStyle = e; c.beginPath(); c.arc(vw / 2 + k * o, vh / 2, r, 0, 7); c.fill(); } c.globalCompositeOperation = 'source-over'; }
  /* compass card along the top */
  c.fillStyle = c.strokeStyle = '#e9eeec'; c.textAlign = 'center'; c.textBaseline = 'top'; const st = glass ? 1 : 5, big = glass ? 5 : 30;
  for (let a = Math.ceil((az - hf) / st) * st; a < az + hf; a += st) { const x = X(a - az), f = 1 - Math.abs(x / vw * 2 - 1) ** 3; if (Math.abs(x - vw / 2) < 52 && a % big === 0) continue; const m = a % big === 0, t = a % (glass ? 5 : 10) === 0; c.globalAlpha = f * (m ? 0.95 : 0.5); c.fillRect(x - 0.5, top, 1, m ? 11 : t ? 8 : 5); if (m) { const b = norm360(a); c.font = '15px "Sofia Sans Semi Condensed",sans-serif'; if (under || (x < gapR && x > gapL)) c.fillText({ 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[b] || pad(b), x, top + 14); } }
  c.globalAlpha = 1; { const x = X(Math.max(-88, Math.min(88, turn(az, G.heading)))); if (x > 0 && x < vw && Math.abs(turn(az, G.heading)) < 88) { c.beginPath(); c.moveTo(x, top + 1); c.lineTo(x - 5, top - 8); c.lineTo(x + 5, top - 8); c.closePath(); c.fill(); } }
  c.font = `${low ? 20 : 27}px "Old Standard TT",serif`; c.shadowColor = '#04090c'; c.shadowBlur = 8; c.fillText(deg(az), vw / 2 + 4, top + 11); c.shadowBlur = 0; c.fillRect(vw / 2 - 0.5, top - 4, 1, 14);
  /* the pilot's ring, or a nudge towards it */
  if (guide && guide.light !== undefined && pitch < 30) {
    const L = LIGHTS[guide.light], a = turn(az, bearing(G.x, G.y, L.x, L.y)), y0 = Math.min(vh - 30, Math.max(low ? 24 : top + 60, vh / 2 + Math.tan(pitch * D2R) / s.v * vh / 2 - 6)), beat = calm ? 0.5 : 0.5 + 0.5 * Math.sin(now * 5); c.strokeStyle = c.fillStyle = '#f3dc92'; c.lineWidth = 2.4;
    if (onScreen(L)) { if (sightI !== guide.light) { c.beginPath(); c.arc(X(a), y0, 21 + 5 * beat, 0, 7); c.stroke(); } }
    else { const k = a < 0 ? -1 : 1, x = vw / 2 + k * (vw / 2 - 26 - 6 * beat); c.lineWidth = 4; for (const q of [0, 13]) { c.beginPath(); c.moveTo(x - k * (12 + q), y0 - 15); c.lineTo(x - k * q, y0); c.lineTo(x - k * (12 + q), y0 + 15); c.stroke(); } }
    c.fillStyle = c.strokeStyle = '#e9eeec';
  }
  /* the sight */
  const hy = vh / 2 + Math.tan(pitch * D2R) / s.v * vh / 2, y = pitch > 14 ? vh / 2 : Math.min(vh - 20, hy - 3), g = lock !== null ? 15 : 24; c.globalAlpha = lock !== null ? 0.95 : 0.55; c.lineWidth = 1.4; c.strokeStyle = '#e9eeec'; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(vw / 2 + k * (g - 6), y - 13); c.lineTo(vw / 2 + k * g, y - 13); c.lineTo(vw / 2 + k * g, y + 13); c.lineTo(vw / 2 + k * (g - 6), y + 13); c.stroke(); } c.globalAlpha = 1;
  if (dim * (1 - down) < 0.99) { c.globalCompositeOperation = 'destination-in'; c.fillStyle = `rgba(0,0,0,${dim * (1 - down)})`; c.fillRect(0, 0, vw, vh); c.globalCompositeOperation = 'source-over'; }
}
/* the small map (mini.js), for the two views without a chart in them. It shows where you're bound only if the chart does too */
const small = window.Mini.create($('mini').querySelector('canvas'));
const boundFor = () => helping() ? G.story ? [G.call.x, G.call.y] : null : G.free ? G.spot || (G.pick || G.auto || G.plotted ? way(bound.id).end : null) : [bound.x, bound.y];
function drawMini() {
  const on = !!Prefs.v.mini && G.phase === 'sail' && (wide || house) && !desk && !glass && !G.pilot, m = $('mini'); if (m.hidden === on) { m.hidden = !on; drawMini.at = 0; } if (!on || (drawMini.at && frame % 3)) return;
  if (!drawMini.at || frame % 30 === 0) { gaps(); const v = $('view').getBoundingClientRect(), t = $('tools').getBoundingClientRect(); m.style.top = Math.round(Math.max(t.bottom - v.top + 10, crowded() && !shallow() ? 104 : 0)) + 'px'; } drawMini.at = 1;
  const from = (G.track[0] || [G.x])[0], a = chart.sheet(from), b = chart.sheet(bound.x); $('miniSays').hidden = !!G.dr;
  small.draw({ dr: G.dr, vague: G.vague || 0, heading: G.heading, az, half: Math.atan(spread().h) / D2R, to: boundFor(), legs: [...(G.course ? [G.course] : []), ...G.way], span: a === b || G.free ? a : [0, W], red: lamp === 'red' });
}
$('mini').addEventListener('click', () => house ? setDesk(1) : setWide(false));
/* on the view itself: where the way in is, and which way to turn from land. These don't fade with the rest */
let marker = null, mk = null;
function waymarks(c) {
  const s = spread(), hf = Math.atan(s.h) / D2R, hy = vh / 2 + Math.tan(pitch * D2R) / s.v * vh / 2, X = a => vw / 2 + Math.tan(a * D2R) / s.h * vw / 2, F = '"Sofia Sans Semi Condensed",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.shadowColor = '#04090c'; c.shadowBlur = 7; c.lineJoin = c.lineCap = 'round';
  const arrow = (x, y, k, z) => { c.beginPath(); c.moveTo(x - k * z * 0.55, y - z); c.lineTo(x + k * z * 0.55, y); c.lineTo(x - k * z * 0.55, y + z); c.stroke(); };
  if (danger) { c.fillStyle = c.strokeStyle = '#ffb14a'; c.lineWidth = 5; const y = vh < 300 ? vh - 34 : Math.max(120, Math.min(vh * 0.40, hy - 70)), k = danger.side; c.font = '600 21px ' + F; c.fillText(`Land ahead, ${metres(danger.d)}`, vw / 2, y - 30); for (let i = 0; i < 3; i++) { c.globalAlpha = calm ? 0.9 : 0.35 + 0.65 * Math.max(0, Math.sin(now * 6 - i * 1.1)); arrow(vw / 2 + k * (i - 1) * 24, y, k, 13); } c.globalAlpha = 1; }
  const near = haven(), h = helping() && !G.auto && G.call, e = h ? { at: h.at, b: bearing(G.x, G.y, h.x, h.y), d: dist(G.x, G.y, h.x, h.y), name: 'Go here', id: 'call' } : near && !G.story ? { at: way(near.id).end, b: bearing(G.x, G.y, ...way(near.id).end), d: dist(G.x, G.y, ...way(near.id).end), name: near.name, id: near.id } : !G.auto && !G.pilot && entry(); if (!e) { mk = null; return void (c.shadowBlur = 0); }
  /* when the mark moves on up the channel, slide across to it rather than jump */
  if (!mk || mk.id !== (e.id || bound.id)) mk = { id: e.id || bound.id, at: e.at, b: e.b, slip: 0, t: now, edge: 0 }; if (mk.at !== e.at) { mk.slip = calm ? 0 : turn(e.b, mk.b + mk.slip); mk.at = e.at; } mk.slip *= Math.exp(-Math.min(0.2, now - mk.t) * 3.5); mk.b = e.b; mk.t = now;
  const a = turn(az, e.b + mk.slip), k = Math.abs(a) > 150 && mk.edge ? mk.edge : a < 0 ? -1 : 1, edge = Math.abs(a) > hf - (mk.edge ? 5 : 2); mk.edge = edge ? k : 0;      // it keeps to one side when it's behind you
  if (!(danger && Math.abs(a) < 14)) {
    const name = e.name || (e.last ? 'Landing' : e.round ? 'Way round' : 'Way in'), d = far(e.d); c.fillStyle = c.strokeStyle = '#f3dc92'; c.lineWidth = 3;
    if (!edge && vh < 300) { const x = X(a), y = Math.min(vh - 70, hy) + 18; c.beginPath(); c.moveTo(x - 10, y + 11); c.lineTo(x, y); c.lineTo(x + 10, y + 11); c.stroke(); c.font = '600 17px ' + F; c.fillText(`${name}, ${d}`, Math.max(80, Math.min(vw - 80, x)), y + 30); marker = [x, y + 14]; }
    else if (!edge) { const x = X(a), y = Math.max(104, Math.min(vh - 60, hy) - 36), tx = Math.max(52, Math.min(vw - 52, x)); c.beginPath(); c.moveTo(x - 10, y); c.lineTo(x, y + 11); c.lineTo(x + 10, y); c.stroke(); c.font = '600 18px ' + F; c.fillText(name, tx, y - 28); c.font = '16px ' + F; c.fillText(d, tx, y - 10); marker = [x, y]; }
    else { const x = vw / 2 + k * (vw / 2 - 26), y = Math.max(110, Math.min(vh - 90, hy - 36)); c.lineWidth = 4; arrow(x, y, k, 13); c.textAlign = k < 0 ? 'left' : 'right'; c.font = '600 18px ' + F; c.fillText(name, x - k * 20, y - 3); c.font = '16px ' + F; c.fillText(d, x - k * 20, y + 15); marker = [x - k * 30, y]; }
  }
  c.shadowBlur = 0; c.globalAlpha = 1;
}
const GLOW = { W: '255,240,205', R: '255,70,48', G: '60,230,150' };
function drawTape() {
  const d = DPR(), c = tc, h = th; c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = '#020507'; c.fillRect(0, 0, tw, h); const x = t => tw - 14 - (now - t) * PXS;
  c.fillStyle = '#33464f'; for (let s = Math.floor(now); x(s) > 0; s--) c.fillRect(x(s), h - (s % 5 ? 4 : 8), 1, 8);
  for (let i = samples.length - 1; i > 0; i--) { const a = samples[i - 1], b = samples[i], x1 = x(b.t); if (x1 < 0) break; if (a.id !== b.id) { c.fillStyle = 'rgba(233,238,236,.28)'; c.fillRect(x1, 3, 1, h - 6); continue; } if (b.on < 0.03) continue; const x0 = x(a.t), w = Math.max(0.6, x1 - x0 + 0.4); c.fillStyle = `rgba(${GLOW[b.c]},${(b.on * 0.16).toFixed(3)})`; c.fillRect(x0 - 3, 0, w + 6, h); c.fillStyle = `rgba(${GLOW[b.c]},${Math.min(1, b.on * 1.15).toFixed(3)})`; c.fillRect(x0, 6, w, h - 17); }
  c.fillStyle = '#e9eeec'; c.fillRect(tw - 14, 0, 1, h);
}

/* ---------- the loop ---------- */
let shown = '', outs = {};
/* how many pixels to draw next, from 0.45 to 1, given how long a picture is taking: fewer above 23 thousandths of a second, more when there's time to spare.
   If it's no quicker with hardly any pixels, they weren't the trouble. (Some browsers only show 30 pictures a second, to save the battery.) So go back to the sharp picture, and don't try again unless it gets slower still */
let limit = 0.023, before = 0; function sharpness(q, slow, spare) {
  if (q > 0.95) before = slow; else if (q <= 0.5 && before && slow > before * 0.93 && slow < 0.045) { limit = slow * 1.12; before = 0; return 1; }
  if (slow > limit) return Math.max(0.45, q * Math.max(slow < 0.036 ? 0.8 : 0.6, Math.min(0.9, limit * 0.83 / slow))); return slow < 0.0175 && spare ? Math.min(1, q * 1.12) : q;
}
const put = (id, v) => { if (outs[id] !== v) { outs[id] = v; $(id).textContent = v; } };
function tick(ms) { calm = Prefs.still();
  requestAnimationFrame(tick); const raw = (ms - last) / 1000; last = ms; const dt = Math.min(0.1, Math.max(0, raw)); now += dt; frame++; step(dt);
  if (document.hidden || swapping || raising || !sea) return;
  /* keep it smooth: draw fewer pixels if this machine is struggling, more if it isn't, and fall back to the light picture if that's not enough */
  slow += (Math.min(raw, 0.25) - slow) * 0.06; pace += Math.min(raw, 0.25);
  if (pace > 1.6) {
    pace = 0; if (sea.fine && slow > 0.11) return wantDetail('light', 'The full-detail picture was running slowly, so this is a simpler one. You can change it in Help.');
    const q = sharpness(quality, slow, now > tick.hold);
    if (Math.abs(q - quality) > 0.02) { if (q < quality) tick.hold = now + 30; quality = q; sizeView(); }
    else if (sea.fine && quality <= 0.5 && slow > 0.040) wantDetail('light', 'The full-detail picture was running slowly, so this is a simpler one. You can change it in Help.');
    if (G.phase === 'title' && sea.fine) sea.warm();
  }
}
tick.hold = 0;
const moored = () => G.phase === 'home' || G.phase === 'quay';
function step(dt, draw = true) {
  moveByKeys(dt);
  if (G.phase === 'sail') { sail(dt); nag(); } else if (G.phase === 'watch') keeping(dt); else if (G.phase === 'title') { if (!calm && !gazing) swayed += dt; pitch = level() + tilt; az = norm360(HOMEWARD + gaze + 4 * Math.sin(swayed * 0.05)); put('bHear', audible() ? 'Mute sound' : 'Turn on sound'); } else if (moored()) { const to = talking || (telling && Talk.there(G.to)) ? facing() : upward ? (L => norm360(bearing(G.x, G.y, L.x, L.y) - (vw > 860 ? 12 : 0)))(LIGHTS.find(l => l.id === bound.light)) : null; az = norm360(az + turn(az, to === null ? bound.az + (vw > 860 ? 3 : 14) : to) * Math.min(1, dt * (to === null ? 0.9 : 2))); pitch += ((upward ? vw <= 860 ? 6 : 13 : to !== null && vw <= 860 ? -7 : 0.5) - pitch) * Math.min(1, dt); if (glide) comeIn(dt); }
  if (frame % 2 === 0) look(); const t = now; if (frame % 6 === 0) { const off = !G.free || G.phase !== 'sail'; if ($('bBook').hidden !== off) $('bBook').hidden = off; const quiet = !(G.phase === 'sail' && gear().horn); if ($('bHorn').hidden !== quiet) $('bHorn').hidden = quiet; }
  downT = Math.max(0, Math.min(1, downT + (desk ? 1 : -1) * dt / (calm ? 0.01 : 0.75))); down = downT * downT * (3 - 2 * downT);
  { const busy = !(wide || house) || desk || G.phase !== 'sail' || G.run < 0.02 || now - stirred < 3.5 || glass || guide || window.Radio.open || (note && now < note.until) || $('band').contains(document.activeElement) && document.activeElement.matches(':focus-visible'); document.body.classList.toggle('idle', !busy); dim += ((busy ? 1 : 0) - dim) * Math.min(1, dt * 5); if ((G.auto && now - stirred > 4 || G.inn && now - stirred > 1.2) && G.phase === 'sail' && lock === null) { az = norm360(az + turn(az, G.heading) * Math.min(1, dt * 0.5)); pitch += (3 - pitch) * Math.min(1, dt * 0.5); } }
  /* on a course you've plotted, the view turns with the boat, so that you don't end up looking out of the back. If you're looking at a light, or through the binoculars, it stays where it is */
  { const by = turn(wasHead, G.heading); wasHead = G.heading; if (G.phase !== 'sail' || !G.plotted || lock !== null || glass || pending) swing = false; else { if (swing) { const off = turn(az, G.heading); az = norm360(az + off * Math.min(1, dt * 1.1)); if (Math.abs(off) < 1 && Math.abs(turn(G.heading, G.want)) < 1) swing = false; } else if (Math.abs(by) < 20) az = norm360(az + by); } }
  /* the sea's state, and how the boat's riding it. It's calmer close in */
  shelter += ((moored() ? 0.36 : Math.min(1, 0.45 + dist(G.x, G.y, ...way(bound.id).end) * 1.2)) - shelter) * Math.min(1, dt * (dt > 0.5 ? 9 : 0.7)); const swell = (wx.swell === undefined ? (G.look.sea || 1) * (0.55 + 2.0 * Math.pow(wx.rough, 1.35)) : wx.swell) * shelter * Omens.sea(G), blow = (wx.wind === undefined ? wx.rough : wx.wind) * Omens.sea(G), wind = [6 * (0.25 + blow), 2.6 * (0.25 + blow)], pelt = wx.pelt || 1;
  blown = [blown[0] + wind[0] * dt, blown[1] + wind[1] * dt, blown[2] + pelt * dt, pelt]; over += dt * (wx.wind === undefined ? 1 : 0.5 + 2 * blow);
  Air.move({ t, dt, offX, offY, heading: G.heading, sea: swell * 0.6, speed: G.speed, still: calm, water: baked }); const rainy = (wx.rain || 0) * (calm ? 0.5 : 1); wetness = calm ? 0 : Air.spray({ dt, h: G.heading * D2R, speed: G.speed, wind, rain: wx.rain || 0 });
  if (G.watch) Life.cast(G.watch.boats.map(vessel)); else Life.traffic(G.sky * 24 + G.hours, G.x, G.y);
  fov += ((glass ? 13 : talking ? 46 : telling && moored() && Talk.there(G.to) ? 52 : 62) - fov) * Math.min(1, dt * (talking || telling ? 2 : 9)); if (lock !== null) { const L = LIGHTS[lock]; if (K[lock].k < 0.02) lock = null; else { az = norm360(az + turn(az, bearing(G.x, G.y, L.x, L.y)) * Math.min(1, dt * 9)); if (pitch > 10) pitch += (6 - pitch) * dt * 3; } }
  adapt += ((G.phase !== 'sail' ? 1 : lamp === 'red' ? 1 : 0.74) - adapt) * Math.min(1, dt * (lamp === 'red' ? 0.45 : 2.2));
  if (frame % 10 === 0 || G.phase === 'title') ship.classList.toggle('bright', P.daylit(G.hours) || (G.hours % 24 > 7.9 && G.hours % 24 < 17));
  const lit_ = Omens.dim(G), lights = LIGHTS.map(L => { const q = K[L.i], s = shine(L, t, G.x, G.y); q.k += ((q.t || 0) - q.k) * Math.min(1, dt * 5); q.on = s.on * lit_ * (L.id === 'far' && Post.dark(G) ? 0 : 1); q.c = s.c; return { L, on: q.on, c: s.c, k: q.k, d: q.d }; });
  /* what's in the sight goes on the strip */
  if (G.phase === 'sail') {
    const id = pitch > 14 ? null : lock !== null ? lock : nearestLight(perPx() * vw * 0.022); if (id !== sightI) { const pair = id !== null && sightI !== null && LIGHTS[id].lead && LIGHTS[sightI].lead; sightI = id; seen = ''; if (!pair) flashes = 0; wasOn = false; }
    const odd = G.free && id === null && pitch < 14 ? Finds.stray(G, t, wx.vis) : null; oddNow = odd && Math.abs(turn(az, odd.b)) < perPx() * vw * 0.03 ? odd : null;
    const q = id === null ? null : K[id], on = q ? q.on * Math.min(1, q.k * 2) : oddNow ? oddNow.on : 0; if (on > 0.5 && !wasOn) { flashes++; wasOn = true; } else if (on < 0.2) wasOn = false; samples.push({ t: now, on, c: q ? q.c : 'W', id: oddNow ? 'odd' : id }); if (samples.length > 9000) samples.splice(0, 3000);
    if (q && on > 0.5 && !seen.includes(q.c)) seen += q.c; const NAME = { W: 'White', R: 'Red', G: 'Green' }; let txt = id === null ? 'No light in the sight' : seen ? [...seen].map((k, i) => i ? NAME[k].toLowerCase() : NAME[k]).join(' and ') + ' light' : 'Waiting for it';
    if (id === null && frame % 6 === 0) { const s = pitch > 6 && starName(); shown = s || (pitch < 14 && Calls.inSight(G, az, perPx() * vw * 0.022, wx.vis)) || (pitch < 14 ? (Life.inSight(G.x, G.y, az, perPx() * vw * 0.022, wx.vis) || {}).text : '') || (G.free && pitch < 14 ? Finds.inSight(G, az, perPx() * vw * 0.022, wx.vis) : '') || ''; if (window.Radio.beacon() && pitch < 30) { const b = Math.abs(beaconOff()); shown = b < 3 ? 'Beacon silent: you’re facing it' : b < 13 ? 'Beacon faint' : b < 32 ? 'Beacon fading' : 'Beacon loud'; } } if (id === null && shown) txt = shown; if (oddNow) txt = 'A white light. It isn’t in the list'; put('inSight', txt);
    put('oHead', deg(G.want)); put('oClock', clock(G.hours)); put('oDepth', Math.max(0, Math.round(Omens.depth(G, -elevAt(G.x, G.y)))) + ' m'); if (foundUntil && now > foundUntil) hideFound(); if (frame % 6 === 0) { runPilot(); hintNow(); goalNow(); }
  }
  /* sound */
  { const F = LIGHTS[10], hd = dist(G.x, G.y, F.x, F.y), pan = Math.sin(turn(az, bearing(G.x, G.y, F.x, F.y)) * D2R) * 0.8; window.Radio.tick({ empty: !!G.story && [...(Story.leg(G.story).away || []), ...(Story.leg(G.story).out || [])].includes('kirk'), sky: G.sky, vis: wx.vis, snow: Math.max(wx.snow, wx.rain || 0), off: beaconOff(), aerial: gear().aerial, hold: G.phase === 'title' && !window.Radio.asked, tapping: !!G.free && G.phase === 'sail' && !Finds.got('steeple') }, dt);
    if (window.Radio.tapped() && Finds.hear('steeple')) say('You’ve written the tapping down. Press Logbook to read it and put it on the chart.', 14);
    const near = Life.ships.reduce((a, b) => !a || b.d < a.d ? b : a, null), side = near ? Math.sin(turn(az, bearing(G.x, G.y, near.x, near.y)) * D2R) : 0, hail = near && near.d < 0.2 && G.phase === 'sail' && (metShip !== near.id || now - metAt > 60); if (near && near.d < 0.3) { if (hail) metShip = near.id; metAt = hail || metShip === near.id ? now : metAt; }
    const port = PLACES.map(p => { const [x, y] = way(p.id).end; return { d: dist(G.x, G.y, x, y), note: p.bell, x, y }; }).reduce((a, b) => b.d < a.d ? b : a), bell = { d: port.d, note: port.note, rest: G.phase === 'title' ? 2.5 : 1, pan: Math.sin(turn(az, bearing(G.x, G.y, port.x, port.y)) * D2R) * 0.8 * Math.min(1, port.d / 0.05) };
    if (G.free) { const [x, y] = Finds.FINDS.find(f => f.id === 'steeple').at(), d = dist(G.x, G.y, x, y) * 1.6; if (d < bell.d) Object.assign(bell, { d, note: 247, rest: 1.5, pan: Math.sin(turn(az, bearing(G.x, G.y, x, y)) * D2R) * 0.8 }); }
    window.Sound.tick({ bell, rough: wx.rough * shelter * Omens.sea(G), wind: wx.wind === undefined && !G.omen ? undefined : blow, rain: wx.rain || 0, snow: wx.snow, pit: Air.ride.pit, roll: Air.ride.rol, slap: Air.ride.slap, house: house && G.phase === 'sail', quiet: (moored() && !glide) || !!G.watch, title: G.phase === 'title', ship: near && { d: near.d, pan: side * 0.8, big: near.kind !== 'fisher', toot: hail }, engine: G.phase === 'sail' || !!glide, speed: G.speed / 8, horn: (G.phase === 'sail' || G.phase === 'title') && wx.vis < 0.9 ? Math.max(0.05, 1 / (1 + hd * hd * 0.5)) * (G.phase === 'title' ? 0.45 : 1) : 0, hornPan: pan }); }
  if (!draw) return;
  const inside = house && G.phase === 'sail', cAz = norm360(az + turn(az, G.heading) * down), cP = pitch + (-60.5 - pitch) * down, cF = fov + (deskFov() - fov) * down, lit = lamp === 'red' ? [.75, .07, .03] : [.95, .72, .45], glow = inside ? 0.10 + 0.50 * down : 1, g = gear(), lamps = G.phase === 'sail' ? lit.map(v => v * glow) : [0, 0, 0], under = G.phase === 'sail';
  const beamOn = g.spot && lamp !== 'red' && (under ? dist(G.x, G.y, ...way(bound.id).end) < 0.8 || (G.free && Finds.near.d < 0.3) : glide) && !down, showBoat = !G.watch && !glass && fov > 30 && (G.phase !== 'title' || !!(sea && sea.fine)), Rd = window.Radio.set;
  sea && sea.render({ ...(G.watch ? gallery(cAz) : null), t, dt, x: G.x, y: G.y, heading: G.heading, az: cAz, pitch: cP, fov: cF, raw: cP, speed: G.speed, still: calm, ms: quality > 0.75 ? 4 : quality > 0.55 ? 2 : 1, cover: wx.cover === undefined ? G.look.cover - 0.10 * (wx.rain || 0) : wx.cover, dull: G.watch ? Math.max(wx.dull || 0, 1 - Keep.hush(G.watch)) : wx.dull || 0, wall: Squall.wall(G), over, blown, aurora: G.look.aurora * Math.max(0, wx.vis * 1.6 - 0.6) * (1 - (wx.dull || 0)), frost: Math.max(G.look.frost, G.fallen || 0), sea: swell, gleam: G.free ? Finds.gleam(G) : 0, hours: G.hours, night: G.sky, vis: wx.vis, adapt: adapt * (1 + 1.6 * Omens.flash(G)), offX, offY, lights, showBoat, lamp: lamps,
    scene: motion => (G.watch ? onGallery : z => z)(Life.scene({ G, T: G.round, gear: g, t, dt, motion, house: inside, day: P.daylit(G.hours), vis: wx.vis, az: cAz, calm, dockIn: glide ? BERTH - (now - glide.t) : 0 })), house: inside, steady: down, dial: [Rd.at / 100, Rd.on ? 1 : 0, 0], paint: G.round ? R.paint(G.round) : Prefs.hull(), named: Prefs.v.name, spot: beamOn ? { at: inside ? [0, -0.95, 3.24] : [0, 3.85, 1.68], az: G.heading + Math.max(-75, Math.min(75, turn(G.heading, cAz))) } : null, rain: rainy * (wx.thick || 1), snow: wx.snow * (wx.thick || 1), wind, wet: wetness, wipe: wx.rain > 0.05 || wetness > 0.3 ? t : -1 });
  if (shooting && sea) { shooting = false; photo(); }
  if (house && sea) pinTable();
  drawHud(); drawMini(); if (G.phase === 'sail') drawTape();
  if (chart && (G.phase === 'sail' || G.phase === 'truth')) { if (G.phase === 'truth' && reveal < 1) { reveal = Math.min(1, reveal + dt / 3.4); chart.touch(); } if ((G.lines.length > 1 || (guide && guide.aim)) && G.phase === 'sail' && frame % 3 === 0) chart.touch(); chart.draw(G, { t: now, mark: marked || (G.phase === 'sail' && G.spot) || null, rules: G.free && G.phase === 'sail' ? Finds.lines().map(l => ({ ...l, name: LIGHTS[l.i].name })) : null, finds: G.free ? Finds.drawn() : null, lit: litRow >= 0 ? [litRow] : null, red: lamp === 'red' && G.phase === 'sail', aim: guide && guide.aim, bound: G.free ? null : [bound.x, bound.y], entry: G.phase === 'sail' && (!G.free || G.near) ? bound.id : '', rings: G.phase === 'sail' && !G.free ? G.round ? ringsNow : G.story ? [...(helping() ? [{ x: G.call.x, y: G.call.y, first: true, label: Story.leg(G.story).seek.label }] : []), { x: bound.x, y: bound.y, first: !helping(), label: bound.name }] : [{ x: bound.x, y: bound.y, first: true, label: `Arrive by ${clock(G.by)}` }] : null, reveal, fonts: fontsIn }); }
}

$('wheres').insertAdjacentHTML('beforeend', [...P.PLACES, { id: 'any', name: 'Anywhere' }].map(p => `<label><input type="radio" autocomplete="off" name="where" id="w-${p.id}" value="${p.id}"><span>${p.name}</span></label>`).join(''));
$('whens').insertAdjacentHTML('beforeend', Object.entries(P.WHENS).map(([k, n]) => `<label><input type="radio" autocomplete="off" name="when" id="h-${k}" value="${k}"><span>${n.name}</span></label>`).join(''));
$('nights').insertAdjacentHTML('beforeend', Object.entries(P.NIGHTS).map(([k, n]) => `<label><input type="radio" autocomplete="off" name="night" id="n-${k}" value="${k}"><span>${n.name}</span></label>`).join(''));
{
  const pips = (n, o, title) => `<fieldset class="chips pips"><legend>${title}</legend>${Object.entries(o).map(([k, v]) => `<label><input type="radio" autocomplete="off" name="${n}" id="${n}-${k}" value="${k}"><span>${v.name || v}</span></label>`).join('')}</fieldset>`;
  $('mixer').innerHTML = pips('moon', P.MOON, 'Moon') + Object.entries(P.DIALS).map(([k, d]) => `<div class="dial"><label for="d-${k}">${d.name}</label><input type="range" autocomplete="off" id="d-${k}" name="${k}" min="0" max="4" step="1"><output id="o-${k}" for="d-${k}"></output></div>`).join('') + pips('kind', P.KINDS, 'Falling as') + pips('turn', P.TURNS, 'On the way');
  $('mixer').addEventListener('input', stir); $('n-own').addEventListener('click', () => setMixer(true)); $('bChance').addEventListener('click', () => mixTo(P.chance())); $('bMixed').addEventListener('click', () => { setMixer(false); $('n-own').focus(); });
}
marks(); { const first = ship.classList.contains('fresh'); $(first ? 'w-enough' : 'w-any').checked = $(first ? 'n-moon' : 'n-any').checked = $(first ? 'h-night' : 'h-any').checked = true; }
$('quests').insertAdjacentHTML('beforeend', [Q.today(), ...Q.QUESTS].map(q => `<label><input type="radio" autocomplete="off" name="quest" id="q-${q.id}" value="${q.id}"><span>${q.name}<i></i></span></label>`).join(''));
$('q-' + (Q.count(Q.QUESTS[0].id) < Q.stars(Q.QUESTS[0].id) ? Q.QUESTS[0].id : Q.after(Q.QUESTS[0].id))).checked = true; showQuests();
for (const r of document.querySelectorAll('[name=where],[name=night],[name=when],[name=quest]')) r.addEventListener('change', offer);
for (const r of document.querySelectorAll('[name=mode]')) r.addEventListener('change', () => { $('bGo').textContent = 'Start'; $('bOther').textContent = 'Different trip'; $('bOther').hidden = false; delete $('bOther').dataset.sure; setMode(r.value); });
$('tales').insertAdjacentHTML('beforeend', Story.LEGS.map((q, i) => `<label><input type="radio" autocomplete="off" name="tale" id="t-${q.id}" value="${q.id}"><span>${i - Story.bookOf(q.id).first + 1}. ${q.name}</span></label>`).join('')); $('tales').addEventListener('change', offer); $('tales').append($('bTome')); $('bTome').addEventListener('click', () => { const b = Story.other(Story.bookOf(chosen('tale'))), l = Story.legsOf(b), n = Story.at(Story.next()) - b.first; $('t-' + l[Math.max(0, Math.min(l.length - 1, n))].id).checked = true; showTales(); offer(); }); $('t-' + Story.next()).checked = true; showTales();
$('bPilot').addEventListener('click', () => { $('help').close(); begin(true); });

/* ---------- setting out ---------- */
let fontsIn = 0;
function boot(kept) {
  sizeView(); chart = window.Chart.create($('chart')); seen1.observe($('view')); seen2.observe($('strip')); seen3.observe($('chartbox'));
  try { sea = window.Sea.create($('sea'), window.Sky); } catch (e) { console.error(e); }
  if (!sea) { $('intro').insertAdjacentHTML('beforeend', '<p style="margin-top:14px">This browser can’t run the game, because it needs WebGL 2. Try a different one.</p>'); $('bGo').textContent = 'Can’t start'; return; }
  lightSea = sea; $('sea').addEventListener('webglcontextlost', e => { e.preventDefault(); sea = lightSea = fineSea = null; }); $('sea').addEventListener('webglcontextrestored', () => { sea = lightSea = window.Sea.create($('sea'), window.Sky); if (detail === 'full') raiseFine(); });
  if (ship.classList.contains('fresh')) { next = { ...P.deal('enough', 'moon', null, 'night'), sky: 0, hours: 17.75, by: 19, notices: [] }; next.wx.from.moon = 'full'; tonight([], next.tide); showOffer(); setMode('tale'); } else { let m = R.load() ? 'round' : 'tale'; try { m = localStorage.getItem('enough.mode') || m; } catch (e) {} setMode(m === 'single' || m === 'free' || m === 'set' || m === 'tale' || m === 'keep' ? m : 'round'); }
  look(true); $('bGo').disabled = $('bLed').disabled = false; applyView();
  if (kept && kept.G && kept.G.phase === 'quay' && kept.G.round) atQuay(kept.G.round); else if (kept && kept.G && kept.G.phase === 'sail') { G = Object.assign(fresh(), kept.G); az = kept.az; setNight(G); G.auto = 0; G.way = []; G.plotted = 0; G.course = null; R.manifest(G.round); heads(); goalNow(); ship.className = G.pilot ? 'piloted' : ''; if (G.pilot) PAGE.t = now; applyView(); engine(0); for (const i in G.named) rows[i].querySelector('u').textContent = 'Bearing ' + G.named[i]; look(true); hintNow(); }
  Promise.all(['16px "Old Standard TT"', 'italic 16px "Old Standard TT"', 'bold 16px "Old Standard TT"', '16px "Sofia Sans Semi Condensed"', '16px Kalam'].map(f => document.fonts.load(f))).then(() => { fontsIn = 1; chart.touch(); }).catch(() => {});
  $('bDetail').textContent = detail === 'full' ? 'Detail: full' : 'Detail: light'; requestAnimationFrame(t => { last = t; tick(t); }); if (detail === 'full') setTimeout(raiseFine, 60);
}
window.claude?.hot?.snapshot?.(() => ({ G, az }));
window.Home = { sharpness, openWatch, writeDown, windUp, blow, shine: shine_, openTale, sailTale, helpThem, callers, talk, hush, get talking() { return talking; }, roaming, putOut, goTo, goPort, showPorts, showBook, ruleNext, get odd() { return oddNow; }, nudge, haven, putIn, goOn, roamOn, entry, turnBy, room: () => room(G.x, G.y), get danger() { return danger; }, set held(v) { held = v; }, get marker() { return marker; }, setView, setDesk, unpin, get viewing() { return view; }, get house() { return house; }, get desk() { return desk; }, get down() { return down; }, get glide() { return glide; }, set down(v) { down = downT = v; }, set baked(w) { baked = w; }, get baked() { return baked; }, plot, autopilot, setWide, chose, goalNow, get wide() { return wide; }, get dim() { return dim; }, atQuay, castOff, tieUp, setMode, toTitle, heads, get bound() { return bound; }, get rings() { return ringsNow; }, full: () => { quality = 1; sizeView(); if (chart) chart.resize(); step(0.016, true); step(0.016, true); }, get G() { return G; }, get chart() { return chart; }, get az() { return az; }, get fov() { return fov; }, get K() { return K; }, set: o => { Object.assign(G, o); if (o.to || o.sky !== undefined || o.wx || o.notices) setNight(G); wx = P.weather(G.wx, G.run); look(true); chart.touch(); }, view: (a, p) => { az = a; if (p !== undefined) pitch = p; tryLock(); }, step: (dt, n = 1, draw = false) => { for (let i = 0; i < n; i++) { now += dt; frame++; step(dt, draw && i === n - 1); } }, takeBearing, nameIt, mark, steerFor, engine, helm, arrive, setGlass, setLamp, begin, offer, get next() { return next; }, load: p => { next = p; showOffer(); }, get wx() { return wx; }, get sea() { return sea; }, get slow() { return slow; }, get quality() { return quality; }, seenNow: () => seen, guide: () => guide, sight: () => sightI };
/* let the first words paint before the islands are raised */
requestAnimationFrame(() => setTimeout(() => window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data), 30));
}
