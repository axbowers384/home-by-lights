/* radio.js: the radio. Five stations and a navigation beacon, all made on the spot: struck strings, bowed ones and a small brass band
   built out of sums of sines, put through a cheap loudspeaker, with static that gets worse with the weather.
   The tunes are in songs.js, and the ones for the chapel in chant.js. The programmes run whether or not you're listening, so you may come in halfway through. */
(function () {
'use strict';
const $ = id => document.getElementById(id), hz = n => 440 * Math.pow(2, (n - 69) / 12), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const STATIONS = [
  { id: 'night', at: 10, name: 'Piano', line: 'Quiet piano music.' },
  { id: 'palm', at: 29, name: 'Ragtime', line: 'Scott Joplin.' },
  { id: 'local', at: 48, name: 'Fiddle', line: 'Old dance tunes.' },
  { id: 'chapel', at: 57.5, name: 'Chapel', line: 'Night prayer, from Kirk Holm.' },
  { id: 'carols', at: 67, name: 'Carols', line: 'Christmas carols.' },
  { id: 'beacon', at: 90, name: 'Beacon', line: 'The navigation beacon at Seal Rock.' }
];
/* somebody tapping, very faint, between two of the stations. Only when you're exploring, and it isn't on the buttons */
const FAINT = { id: 'faint', at: 78.5, name: 'Tapping' }; let tapping = false, heardFor = 0;
const GAP = 5, AB = Array.from({ length: 92 }, (_, i) => String.fromCharCode(35 + i)).filter(c => c !== '\\' && c !== '`'), AT = Object.fromEntries(AB.map((c, i) => [c, i]));
let empty = false, R = null, set = { on: true, at: 10, vol: 0.55 }, goal = null, open = false, sky = 0, sig = 1, lists = {}, told = '', aired = '', airUntil = 0, held = false, asked = false;      // held: kept quiet on the title screen; asked: you've opened it since the page loaded
const playable = () => set.on && !held;
/* the dial was laid out differently before carols had a station: keep the volume, and whether it was on */
try { const s = JSON.parse(localStorage.getItem('enough.dial')), old = JSON.parse(localStorage.getItem('enough.radio')); if (s) set = Object.assign(set, s); else if (old) { set.on = !!old.on; set.vol = old.vol || set.vol; } } catch (e) {}
const keep = () => { try { localStorage.setItem('enough.dial', JSON.stringify(set)); } catch (e) {} };

/* ---------- the programmes ---------- */
let shelf = null; const tunes = () => shelf || (window.Songs ? shelf = { ...window.Songs, ...window.Chant } : null);      // songs.js arrives late
const notes = new Map();
function unpack(s) { const o = []; let t = 0; for (let i = 0; i < s.length; i += 6) { t += (AT[s[i]] * AB.length + AT[s[i + 1]]) / 100; o.push([t, AT[s[i + 2]] + 21, (AT[s[i + 3]] * AB.length + AT[s[i + 4]]) / 50, AT[s[i + 5]] / 9]); } return o; }
function piece(id) { if (!notes.has(id)) { const s = tunes()[id]; notes.set(id, s.notes ? [s.notes] : [unpack(s.n), s.b ? unpack(s.b) : []]); } return notes.get(id); }
function programme(st) {
  if (!tunes()) return null; const k = st + sky; if (lists[k]) return lists[k];
  let ids = Object.keys(tunes()).filter(i => tunes()[i].st === st);
  const n = sky * (st === 'local' ? 5 : 2) % ids.length; ids = [...ids.slice(n), ...ids.slice(0, n)];
  let t = 1.2; const items = ids.map(id => { const o = { id, from: t, to: t + tunes()[id].len }; t = o.to + GAP; return o; }); return lists[k] = { items, total: t };
}

/* ---------- the instruments ---------- */
function build(ctx, out) {
  const sr = 16000, gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; }, filt = (t, f, q, a) => { const b = ctx.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = q || 0.7; if (a) b.gain.value = a; return b; }, chain = (...n) => { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[0]; };
  /* one struck string for every four keys: a dozen or so partials, the high ones dying first */
  const strings = []; for (let m = 24; m <= 104; m += 4) {
    const f = hz(m), secs = clamp(4.2 - (m - 24) * 0.036, 1.1, 4.2), N = Math.round(sr * secs), b = ctx.createBuffer(1, N, sr), d = b.getChannelData(0), B = 0.00035 * Math.pow(2, (m - 60) / 14), slow = 0.55 * Math.pow(2, (m - 60) / 20);
    let sum = 0; for (let n = 1; n <= 18 && f * n < 6400; n++) {
      const w = 2 * Math.PI * f * n * Math.sqrt(1 + B * n * n) / sr, a = Math.abs(Math.sin(n * Math.PI / 7.6)) / Math.pow(n, 0.95) * Math.exp(-f * n / 4200), c = Math.cos(w), s = Math.sin(w), k1 = Math.exp(-(slow * 3 + n * 0.8) / sr), k2 = Math.exp(-(slow + n * 0.16) / sr); let x = 0, y = 1, e1 = a * 0.72, e2 = a * 0.28; sum += a;
      for (let i = 0; i < N; i++) { d[i] += x * (e1 + e2); const q = x * c + y * s; y = y * c - x * s; x = q; e1 *= k1; e2 *= k2; }
    }
    for (let i = 0; i < N; i++) { d[i] = d[i] / sum * Math.min(1, i / 24) * Math.min(1, (N - i) / 1600); if (i < 260) d[i] += (Math.random() * 2 - 1) * 0.035 * (1 - i / 260); } strings.push([m, b]);
  }
  const wave = h => ctx.createPeriodicWave(new Float32Array(h.length + 1), new Float32Array([0, ...h]));
  const bow = wave([1, .82, .74, .42, .5, .3, .2, .22, .12, .09, .07, .05]), brass = wave([.9, 1, .78, .5, .34, .2, .12, .07, .04]);
  /* the hall, the loudspeaker, and the air in between */
  const hall = ctx.createConvolver(), ir = ctx.createBuffer(1, Math.round(ctx.sampleRate * 1.3), ctx.sampleRate); { const d = ir.getChannelData(0); let z = 0; for (let i = 0; i < d.length; i++) { z += ((Math.random() * 2 - 1) - z) * 0.35; d[i] = z * Math.exp(-i / ctx.sampleRate * 4.6) * 0.09; } } hall.buffer = ir;
  const music = gain(1), wet = gain(0.55), cone = ctx.createWaveShaper(); { const c = new Float32Array(513); for (let i = 0; i < 513; i++) { const x = i / 256 - 1; c[i] = Math.tanh(1.5 * x) / Math.tanh(1.5); } cone.curve = c; }
  const fade = gain(0), set = gain(0), pan = ctx.createStereoPanner(); pan.pan.value = 0.18;
  music.connect(fade); chain(music, hall, wet, fade); const low = filt('highpass', 170), top = filt('lowpass', 3500); chain(fade, low, filt('peaking', 1250, 0.8, 4), top, filt('lowpass', 4200), cone, set, pan, out);
  /* static: a hiss, and crackles thrown about in a long loop */
  const nb = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate); { const d = nb.getChannelData(0); let c = 0; for (let i = 0; i < d.length; i++) { if (Math.random() < 0.00016) c = (Math.random() * 2 - 1) * 7; c *= 0.93; d[i] = (Math.random() * 2 - 1) * 0.55 + c; } }
  const ns = ctx.createBufferSource(); ns.buffer = nb; ns.loop = true; ns.start(); const hiss = gain(0); chain(ns, filt('bandpass', 1500, 0.45), hiss, low);
  const wo = ctx.createOscillator(), whistle = gain(0); wo.frequency.value = 900; wo.start(); chain(wo, whistle, low);
  const bo = ctx.createOscillator(), key = gain(0), loop = gain(0); bo.frequency.value = 620; bo.start(); chain(bo, key, loop, low);
  const throat = wave(Array.from({ length: 28 }, (_, i) => 1 / Math.pow(i + 1, 0.85)));
  return { ctx, strings, bow, brass, throat, music, fade, set, hiss, wo, whistle, key, loop, gain, bus: null, base: ctx.currentTime, st: null, item: null, i: [0, 0], beat: 0, drift: 1, aim: 1 };
}
function strike(m, t, d, v, damp, off = 0) { const { ctx } = R; let best = R.strings[0]; for (const s of R.strings) if (Math.abs(s[0] - m) < Math.abs(best[0] - m)) best = s; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = best[1]; s.playbackRate.value = Math.pow(2, (m - best[0] + off) / 12); g.gain.setValueAtTime(v, t); g.gain.setTargetAtTime(0, t + d, damp); s.connect(g); g.connect(R.bus); s.start(t); s.stop(t + d + damp * 6); }
function sing(wave, m, t, d, v, rise, cents, shake) { const { ctx } = R, o = ctx.createOscillator(), g = ctx.createGain(); o.setPeriodicWave(wave); o.frequency.value = hz(m); o.detune.value = cents; if (shake && d > 0.28) { const l = ctx.createOscillator(), a = ctx.createGain(); l.frequency.value = 5.4 + Math.random() * 0.5; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(shake, t + Math.min(d, 0.45)); l.connect(a); a.connect(o.detune); l.start(t); l.stop(t + d + 0.2); } const u = Math.min(rise, d * 0.4); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + u); g.gain.setTargetAtTime(v * 0.72, t + u, 0.18); g.gain.setTargetAtTime(0, t + d - 0.02, 0.022); o.connect(g); g.connect(R.bus); o.start(t); o.stop(t + d + 0.16); }
/* one old voice, a long way from the microphone. Each vowel is the same buzz through three narrow bands, as a mouth does it. It slides a little into each note, and it isn't quite steady */
const MOUTH = { a: [[720, 1], [1150, .5], [2700, .16]], e: [[480, 1], [1850, .34], [2550, .16]], i: [[330, 1], [2150, .26], [2900, .14]], o: [[490, 1], [860, .55], [2550, .09]], u: [[350, 1], [760, .4], [2450, .06]] };
function chant(m, t, d, v, w) {
  if (w === '*') return knell(t, v); const { ctx } = R, o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createOscillator(), a = ctx.createGain(), off = Math.random() * 14 - 7; o.setPeriodicWave(R.throat); o.frequency.value = hz(m); o.detune.setValueAtTime(off - 45, t); o.detune.setTargetAtTime(off, t, 0.045);
  l.frequency.value = 4.5 + Math.random() * 0.7; a.gain.setValueAtTime(4, t); a.gain.linearRampToValueAtTime(d > 0.6 ? 26 : 12, t + Math.min(d, 0.7)); l.connect(a); a.connect(o.detune);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.06); g.gain.setTargetAtTime(v * 0.78, t + 0.1, 0.25); g.gain.setTargetAtTime(0, t + d - 0.03, 0.05);
  for (const [f, k] of MOUTH[w] || MOUTH.a) { const b = ctx.createBiquadFilter(), q = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 3.2 + f / 500; q.gain.value = k; o.connect(b); b.connect(q); q.connect(g); }
  g.connect(R.bus); o.start(t); l.start(t); o.stop(t + d + 0.35); l.stop(t + d + 0.35);
}
function knell(t, v) { const { ctx } = R; for (const [r, k, s] of [[0.5, .5, 2.4], [1, .8, 1.7], [1.19, .5, 1.2], [1.5, .3, .9], [2, .55, .8], [2.66, .22, .5], [4.1, .1, .3]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 262 * r; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * k * 0.3, t + 0.004); g.gain.setTargetAtTime(0, t + 0.004, s); o.connect(g); g.connect(R.bus); o.start(t); o.stop(t + s * 5); } }
const PLAY = {
  chapel: [chant],
  piano: [(m, t, d, v) => strike(m, t, d + 0.05, v * v * 0.95, 0.34)],
  rag: [(m, t, d, v) => { strike(m, t, d, v * v * 0.5, 0.07, 0.05); strike(m, t + 0.004, d, v * v * 0.5, 0.07, -0.05); }],
  band: [(m, t, d, v) => { sing(R.brass, m, t, d * 0.96, v * 0.13, 0.055, 3, 7); sing(R.brass, m, t + 0.012, d * 0.95, v * 0.09, 0.07, -5, 0); }],
  fiddle: [(m, t, d, v) => { sing(R.bow, m, t, d, v * 0.15, 0.022, 5, 16); sing(R.bow, m, t + 0.011, d, v * 0.10, 0.026, -6, 0); }, (m, t, d, v) => strike(m, t, d, v * 0.62, 0.05)]
};
function hush() { if (R.bus) { const b = R.bus, t = R.ctx.currentTime; b.gain.setTargetAtTime(0, t, 0.05); setTimeout(() => b.disconnect(), 500); } R.bus = R.gain(1); R.bus.connect(R.music); R.item = null; }
/* what's on this station at this moment, and the next second of it */
function perform(st, t) {
  const p = programme(st); if (!p) return; const lap = Math.floor((t - R.base) / p.total), start = R.base + lap * p.total, pos = t - start, it = p.items.find(o => pos < o.to + 0.4); if (!it) return;
  if (R.st !== st || R.item !== it || R.lap !== lap) { if (R.st !== st) hush(); R.st = st; R.item = it; R.lap = lap; R.i = [0, 0]; }
  const s = tunes()[it.id], parts = piece(it.id), how = PLAY[s.k]; parts.forEach((list, k) => { const from = start + it.from; while (R.i[k] < list.length) { const [a, m, d, v, w] = list[R.i[k]], u = from + a; if (u > t + 0.9) break; if (u >= t - 0.02) how[k](m, Math.max(t, u), d, v, w); R.i[k]++; } });
}
/* S and R, twice, and a long note, every eighteen seconds */
const DIT = 0.11, MORSE = (() => { const o = []; let t = 0; for (const c of ['...', '.-.', '...', '.-.']) { for (const x of c) { const d = x === '.' ? DIT : DIT * 3; o.push([t, d]); t += d + DIT; } t += DIT * 2.2; } o.push([t + 0.5, 9.5]); return o; })();
/* B, E, L, L, slowly */
const TAPS = (() => { const o = []; let t = 0; for (const c of ['-...', '.', '.-..', '.-..']) { for (const x of c) { const d = x === '.' ? DIT * 1.3 : DIT * 3.9; o.push([t, d]); t += d + DIT * 1.3; } t += DIT * 4; } return o; })();
function send(t, what = MORSE, every = 18) { if (R.beat > t + 30) R.beat = 0; if (R.beat < t - every) R.beat = t + 0.2; while (R.beat < t + 1) { for (const [a, d] of what) { const g = R.key.gain, u = R.beat + a; g.setValueAtTime(0, u); g.linearRampToValueAtTime(1, u + 0.008); g.setValueAtTime(1, u + d); g.linearRampToValueAtTime(0, u + d + 0.01); } R.beat += every; } }

/* ---------- called every frame ----------
   hold: stay silent, whatever the switch says; empty: there's nobody singing in the chapel; sky: which night; vis, snow: the weather; off: degrees between where you're looking and the beacon; d: miles from it */
const near = () => (tapping ? [...STATIONS, FAINT] : STATIONS).reduce((a, b) => Math.abs(b.at - set.at) < Math.abs(a.at - set.at) ? b : a), clean = s => clamp(1.25 - Math.abs(set.at - s.at) / 4, 0, 1);
const loudness = off => 1 - Math.exp(-((off / 17) ** 2));
function tick(o, dt) {
  if (!!o.hold !== held) { held = !!o.hold; face(); } const on = playable();
  if (goal !== null) { const k = Math.sign(goal - set.at), step = Math.max(12, Math.abs(goal - set.at) * 2.4) * dt; if (Math.abs(goal - set.at) <= step) { set.at = goal; goal = null; keep(); } else set.at += k * step; face(); }
  if (o.sky !== sky) { sky = o.sky; if (R) { R.st = null; R.base = R.ctx.currentTime; } }
  tapping = !!o.tapping; empty = !!o.empty; const n = near(), q = clean(n), faint = n === FAINT; heardFor = faint && on && q > 0.4 ? heardFor + dt : 0; sig = faint ? on * q * 0.25 : on ? q * (n.id === 'beacon' ? loudness(o.off) : 0.55 + 0.45 * o.vis) * (R ? R.drift : 1) : 0;
  const S = window.Sound.node && window.Sound.node();
  if (S && (on || R)) {
    if (!R || R.ctx !== S.ctx) R = build(S.ctx, S.out); const t = R.ctx.currentTime, ramp = (p, v, c = 0.12) => p.setTargetAtTime(v, t, c);
    if (Math.random() < dt * 0.35) R.aim = o.aerial ? 0.94 + 0.06 * Math.random() : 0.62 + 0.38 * Math.random(); R.drift += (R.aim - R.drift) * Math.min(1, dt * 0.7);
    ramp(R.set.gain, on ? 1.15 * set.vol * set.vol : 0, 0.25); const talk = n.id === 'beacon' || faint;
    ramp(R.fade.gain, talk ? 0 : q * R.drift); ramp(R.loop.gain, talk ? q * (faint ? 0.11 : 0.30 * loudness(o.off)) : 0, 0.09); ramp(R.hiss.gain, (0.010 + 0.05 * (1 - o.vis) + 0.05 * o.snow + 0.015 * (1 - R.drift)) * (o.aerial ? 0.25 : 1) + 0.20 * (1 - q), 0.06);
    const gap = Math.abs(set.at - n.at); ramp(R.wo.frequency, 90 + gap * 330, 0.04); ramp(R.whistle.gain, gap > 0.4 && gap < 8 ? 0.05 * Math.sin(Math.PI * gap / 8) : 0, 0.06);
    if (on && q > 0) { if (talk) { if (R.st !== n.id) { hush(); R.st = n.id; R.beat = 0; } faint ? send(t, TAPS, 7) : send(t); } else if (empty && n.id === 'chapel') { if (R.st !== 'none') { hush(); R.st = 'none'; } } else perform(n.id, t); } else if (R.st) { hush(); R.st = null; }
  }
  tell(n, q);
}
/* who and what */
function playing() { if (!playable()) return null; const n = near(); if (clean(n) <= 0 || n.id === 'beacon' || n === FAINT || !R || !R.item || empty && n.id === 'chapel') return null; const t = (R.ctx.currentTime - R.base) % (programme(n.id) || { total: 1 }).total; return t >= R.item.from - 0.1 && t <= R.item.to ? tunes()[R.item.id] : null; }
/* the words of what's being sung just now, if it has any */
function words(s) { if (!s || !s.says) return ''; const t = (R.ctx.currentTime - R.base) % programme('chapel').total - R.item.from; let w = ''; for (const [a, x] of s.says) if (a <= t) w = x; return w; }
function tell(n, q) {
  const s = playing(), line = words(s), a = !set.on ? 'Switched off' : q <= 0 ? 'Between stations' : n.id === 'beacon' ? 'Seal Rock radio beacon' : s ? s.t : n.name, b = !set.on ? 'Choose a station to switch it on.' : q <= 0 ? 'Turn the dial, or choose a station.' : n === FAINT ? 'Somebody’s tapping, over and over. Stay on it and listen.' : n.id === 'beacon' ? 'This is for navigation, not music. Turn the view until the tone fades out. You’re now facing Seal Rock, so press Take bearing. It works in any weather.' : line || (s ? s.by[0].toUpperCase() + s.by.slice(1) + '.' : empty && n.id === 'chapel' ? 'There’s only the static. Nobody’s singing.' : n.line);
  if (a + b !== told) { told = a + b; $('airWhat').textContent = a; $('airWho').textContent = b; if (s && set.on && a !== aired) { aired = a; airUntil = performance.now() + 7000; $('air').textContent = `Radio: ${s.t}`; } else if (line && set.on) { airUntil = performance.now() + 9000; $('air').textContent = line; } }
  $('air').hidden = open || performance.now() > airUntil || !playable(); if (open) $('meter').style.transform = `scaleX(${clamp(sig, 0.02, 1).toFixed(2)})`;
}

/* ---------- the front panel ---------- */
function face() { $('needle').style.left = set.at + '%'; if (document.activeElement !== $('dial') || goal !== null) $('dial').value = set.at; const n = near(), on = set.on && Math.abs(n.at - (goal === null ? set.at : goal)) < 0.6; for (const b of $('presets').children) b.setAttribute('aria-pressed', on && b.dataset.s === n.id); $('dial').setAttribute('aria-valuetext', on ? n.name : 'Between stations'); $('bAir').setAttribute('aria-pressed', playable()); $('bOff').textContent = set.on ? 'Switch off' : 'Switch on'; }
function tune(id) { const s = STATIONS.find(x => x.id === id); if (!s) return; window.Sound.start(); if (!set.on) { set.on = true; set.at = clamp(s.at - 9, 0, 100); } goal = s.at; keep(); face(); }
function show(v) { open = v; if (v) asked = true; $('wireless').hidden = !v; $('bAir').setAttribute('aria-expanded', v); if (v) { face(); told = ''; } }
$('stops').innerHTML = STATIONS.map(s => `<i style="left:${s.at}%"></i>`).join('') + Array.from({ length: 41 }, (_, i) => `<s style="left:${i * 2.5}%"></s>`).join('');
$('presets').innerHTML = STATIONS.map(s => `<button data-s="${s.id}">${s.name}</button>`).join('');
$('presets').addEventListener('click', e => { const b = e.target.closest('button'); if (b) tune(b.dataset.s); });
$('dial').addEventListener('input', e => { window.Sound.start(); goal = null; set.on = true; set.at = +e.target.value; keep(); face(); });
$('vol').addEventListener('input', e => { set.vol = +e.target.value / 100; keep(); }); $('vol').value = set.vol * 100;
$('bOff').addEventListener('click', () => { set.on = !set.on; if (set.on) window.Sound.start(); keep(); face(); });
$('bAir').addEventListener('click', () => show(!open)); $('bShut').addEventListener('click', () => { show(false); $('bAir').focus(); });
$('wireless').addEventListener('keydown', e => { if (e.key === 'Escape') { show(false); $('bAir').focus(); } e.stopPropagation(); });
face();
window.Radio = { tapped: () => heardFor > 5, STATIONS, tick, tune, show, playing, programme, get open() { return open; }, get on() { return set.on; }, get asked() { return asked; }, beacon: () => set.on && near().id === 'beacon' && clean(near()) > 0.5 && goal === null, get set() { return set; }, get R() { return R; } };
})();
