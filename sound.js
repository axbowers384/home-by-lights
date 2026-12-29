/* sound.js: the recordings in sounds/ (all CC0, from Freesound; see README) arrive after the first click and take over from sounds made here, which play until then and stay if the recordings can't be had. Made here: sea, wind, rain, the hull going through the water, a one-cylinder diesel, other ships, one foghorn and the harbour bells. All the music comes from the radio (radio.js). */
(function () {
'use strict';
let A = null;
const HERE = document.currentScript && document.currentScript.src || document.baseURI;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function start() {
  if (A) { A.ctx.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return; A = build(new C()); fade(true); if (typeof fetch === 'function') setTimeout(() => record(A), 1200);
}
/* how loud everything is, then the sea and weather, then the engine (settings.js). 1 is how it was made */
const LOUD = [1, 1, 1]; function level(...v) { [LOUD[0], LOUD[1], LOUD[2]] = v; if (A) [A.all, A.out, A.boat].forEach((g, i) => g.gain.setTargetAtTime(v[i], A.ctx.currentTime, 0.05)); }
function build(ctx) {
  const sr = ctx.sampleRate, all = ctx.createGain(), master = ctx.createGain(), out = ctx.createGain(), boat = ctx.createGain(); all.connect(master); master.gain.value = 0; master.connect(ctx.destination); all.gain.value = LOUD[0]; out.gain.value = LOUD[1]; boat.gain.value = LOUD[2]; out.connect(all); boat.connect(all);      // out: everything but the engine and the radio
  const buf = (s, f) => { const b = ctx.createBuffer(1, Math.round(sr * s), sr), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = f(i / sr, i, d); return b; };
  const white = buf(5, () => Math.random() * 2 - 1);
  const chain = (...n) => { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[0]; };
  const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; }, filt = (t, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = q; return b; };
  const loop = (b, r = 1) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = r; s.start(0, Math.random()); return s; };
  const lfo = (f, amt, to) => { const o = ctx.createOscillator(), g = gain(amt); o.frequency.value = f; o.connect(g); g.connect(to); o.start(); };
  /* outside comes through the windows when you're in the wheelhouse */
  const wall = filt('lowpass', 16000, 0.4), outside = gain(1); chain(outside, wall, out);
  /* the sea: a low roar, a higher wash, both swelling slowly */
  const roar = gain(0), wash = gain(0); { const g = gain(1), h = gain(1); chain(loop(white, 0.6), filt('lowpass', 420), g, roar, outside); lfo(0.11, 0.34, g.gain); chain(loop(white, 0.9), filt('bandpass', 1500, 0.5), h, wash, outside); lfo(0.17, 0.6, h.gain); lfo(0.061, 0.3, h.gain); }
  /* wind: two notes of it, and a whistle in the rigging when it's strong */
  const wf = filt('bandpass', 460, 5), wind = gain(0), wv = filt('bandpass', 1150, 16), rig = gain(0); chain(loop(white, 0.7), wf, wind, outside); lfo(0.05, 140, wf.frequency); chain(loop(white, 1), wv, rig, outside); lfo(0.083, 190, wv.frequency); lfo(0.031, 120, wv.frequency);
  /* water along the planks: louder with speed, and with the bow going down */
  const along = gain(0), hiss = gain(0), af = filt('bandpass', 640, 0.7); chain(loop(white, 0.8), af, along, outside); chain(loop(white, 1.1), filt('highpass', 2600), hiss, outside);
  /* rain: thousands of separate drops, on water and on wood */
  const patter = buf(4, () => 0); { const d = patter.getChannelData(0); for (let n = 0; n < 1500; n++) { const at = Math.random() * (d.length - 2400) | 0, v = 0.15 + 0.85 * Math.random() ** 3, k = 0.0012 + 0.0045 * Math.random(); for (let i = 0; i < k * 6 * sr; i++) d[at + i] += (Math.random() * 2 - 1) * v * Math.exp(-i / sr / k); } }
  const rainAir = gain(0), rainWood = gain(0), rf = filt('lowpass', 1300, 1.1); chain(loop(white, 1), filt('highpass', 3000), rainAir, outside); chain(loop(patter, 1), rf, rainWood, out); chain(loop(patter, 0.63), rf);
  /* the engine */
  const tonk = buf(0.2, t => (Math.sin(2 * Math.PI * (58 * t + 1.1 * (1 - Math.exp(-t * 38)))) * Math.exp(-t * 21) + (Math.random() * 2 - 1) * 0.16 * Math.exp(-t * 55)) * 0.9);
  const eng = loop(tonk, 1), eg = gain(0), ef = filt('lowpass', 340); chain(eng, ef, eg, boat);
  /* a big ship's engines, somewhere near */
  const thrum = gain(0), tp = ctx.createStereoPanner(); { const a = gain(1); lfo(3.1, 0.35, a.gain); for (const [f, v] of [[36, 0.6], [72.6, 0.35], [109, 0.12]]) { const o = ctx.createOscillator(), g = gain(v); o.type = 'triangle'; o.frequency.value = f; o.connect(g); g.connect(a); o.start(); } chain(a, thrum, tp, outside); }
  const hp = ctx.createStereoPanner(), hg = gain(0), hornIn = chain(filt('lowpass', 320), hg, hp, outside);
  /* the bell at the nearest harbour: thin and dull a long way off, clear close to */
  const bp = ctx.createStereoPanner(), bg = gain(0), bf = filt('lowpass', 900, 0.4); chain(bf, bg, bp, outside);
  return { ctx, all, master, boat, out, outside, bf, bg, bp, bell: 0, wall, roar, wash, wind, rig, along, af, hiss, rainAir, rainWood, rf, eng, eg, ef, thrum, tp, hornIn, hg, hp, white, on: true, horn: 0, lap: 0, creak: 0, real: {}, load: 0, roll: 0, gain, filt };
}
/* real recordings. Loops run all the time at no volume until tick() turns them up; the others are played by play(). have(n) goes from 0 to 1 as one takes over from the made-up version */
const LOOPS = { engine: 5.29136, sea: 50, hull: 32, wind: 22, rainroof: 32, rain: 30, howl: 30 }, ONCE = ['steps', 'creak1', 'creak2', 'creak3', 'creak4', 'creak5', 'gull1', 'gull2', 'gull3', 'gullb1', 'gullb2', 'geese1', 'seal1', 'seal2', 'seal3', 'seal4', 'seal5'];
async function record(a, names = [...Object.keys(LOOPS), ...ONCE]) {
  for (const n of names) try {
    const q = await fetch(new URL(`sounds/${n}.mp3`, HERE).href); if (!q.ok) throw new Error(n + ' ' + q.status); const b = await a.ctx.decodeAudioData(await q.arrayBuffer()), r = a.real[n] = { b, at: a.ctx.currentTime }; if (!LOOPS[n]) continue;
    const s = r.s = a.ctx.createBufferSource(), g = r.g = a.gain(0), f = r.f = a.filt('lowpass', 16000, 0.3); s.buffer = b; s.loop = true; s.loopStart = 0.06; s.loopEnd = 0.06 + LOOPS[n]; s.connect(f); f.connect(g); g.connect(n === 'engine' ? a.boat : n === 'rainroof' ? a.out : a.outside); s.start(0, 0.06 + Math.random() * LOOPS[n] * 0.9);
  } catch (e) { console.warn('A recording didn’t load, so the made-up sound stays:', e.message); }
}
const have = n => { const r = A.real[n]; return r ? clamp((A.ctx.currentTime - r.at) / 2.5, 0, 1) : 0; };
/* one of the short ones. o: pan, rate, from and long (seconds of it), into */
function play(n, v, o = {}) { const r = A && A.real[n]; if (!r) return false; if (!A.on) return true; const t = A.ctx.currentTime + (o.at || 0), s = A.ctx.createBufferSource(), g = A.gain(v), p = A.ctx.createStereoPanner(), f = A.filt('lowpass', o.dull || 16000, 0.3); s.buffer = r.b; s.playbackRate.value = o.rate || 1; p.pan.value = clamp(o.pan || 0, -1, 1); s.connect(f); f.connect(g); g.connect(p); p.connect(o.into || A.out); if (o.long) { s.start(t, o.from || 0, o.long); } else s.start(t); return true; }
const one = a => a[Math.random() * a.length | 0];
/* a boot on planks or stone. v: how near, 0 to 1 */
function step(v, pan) { if (A && A.on) play('steps', 0.2 * v, { from: (Math.random() * 8 | 0) * 0.5, long: 0.48, rate: 0.9 + Math.random() * 0.2, pan, into: A.outside }); }
function fade(on) { if (!A) return; A.on = on; A.master.gain.setTargetAtTime(on ? 1.15 : 0, A.ctx.currentTime, 0.4); }
/* called every frame.
   speed 0..1; rough, rain, snow 0..1; wind: the same, if it isn't what the sea would suggest; pit, roll: how the boat's lying, in radians; slap: the bow has just come down, how hard; house: you're indoors; quiet: tied up; title: the title screen, with no engine to talk over
   horn, hornPan: the foghorn; ship: { d: miles, pan, big, toot }; bell: the nearest harbour's, { d: miles, pan, note: Hz, rest: how much longer than usual between rings } */
function tick(s) {
  if (!A) return; const t = A.ctx.currentTime, blow = s.wind === undefined ? s.rough || 0 : s.wind, set = (p, v, c = 0.25) => p.setTargetAtTime(v, t, c), r = s.rough || 0, still = s.quiet ? 0.55 : 1, down = clamp(-(s.pit || 0) * 9, -0.5, 1);
  set(A.wall.frequency, s.house ? 1500 : 16000, 0.2); set(A.outside.gain, s.title ? 1.6 : 1, 0.8);
  const lay = (n, v, c = 0.8, rate) => { const q = A.real[n]; if (!q) return 1; const m = have(n); set(q.g.gain, v * m * GAIN[n], c); if (rate) set(q.s.playbackRate, rate, 0.15); return 1 - m; };   // plays the recording at v, and says how much of the made-up one is still wanted
  { const k = lay('sea', (0.42 + 0.42 * r) * still); set(A.roar.gain, (0.13 + 0.20 * r) * still * (0.22 + 0.78 * k), 0.8); set(A.wash.gain, (0.012 + 0.040 * r) * still * k, 0.8); }
  { const v = 0.10 + 0.9 * blow * blow + 0.25 * (s.snow || 0), k = lay('wind', v, 0.9, 0.92 + 0.16 * blow); set(A.wind.gain, (0.014 + 0.085 * blow * blow + 0.03 * (s.snow || 0)) * k, 0.9); }
  { const v = Math.max(0, blow - 0.42) * 1.5 + 0.10 * (s.snow || 0), k = lay('howl', v, 0.9); set(A.rig.gain, (Math.max(0, blow - 0.5) * 0.10 + 0.012 * (s.snow || 0)) * k, 0.9); }
  const kh = lay('hull', s.speed * (0.75 + 0.5 * down) * (s.house ? 1.4 : 1), 0.12, 0.84 + 0.28 * s.speed); set(A.along.gain, s.speed * (0.105 + 0.07 * down) * (s.house ? 1.5 : 1) * kh, 0.12); set(A.af.frequency, 520 + 260 * s.speed + 260 * down, 0.15); set(A.hiss.gain, s.speed * (0.012 + 0.022 * Math.max(0, down)) * (0.25 + 0.75 * kh), 0.1);
  { const w = s.rain || 0, a = lay('rain', w * (s.house ? 0.5 : 1), 0.6), b = lay('rainroof', w * (s.house ? 1 : 0.12), 0.6); set(A.rainAir.gain, 0.038 * w * a, 0.6); set(A.rainWood.gain, (s.house ? 0.85 : 0.30) * w * b, 0.6); } set(A.rf.frequency, s.house ? 1050 : 2600, 0.3);
  /* the engine labours as the bow climbs, and races a little as it drops */
  A.load += (clamp((s.pit || 0) * 7, -0.6, 1) * (0.3 + 0.7 * s.speed) - A.load) * 0.10; const ev = s.engine ? (0.14 + 0.13 * s.speed) * (1 + 0.45 * Math.max(0, A.load)) * (s.house ? 0.85 : 1) : 0, ke = lay('engine', ev / 0.27, 0.25, (0.62 + 0.42 * s.speed) * (1 - 0.13 * A.load)); if (A.real.engine) set(A.real.engine.f.frequency, (s.house ? 900 : 3200) + 900 * Math.max(0, A.load), 0.15); set(A.eg.gain, ev * ke); set(A.eng.playbackRate, (0.72 + 0.62 * s.speed) * (1 - 0.13 * A.load), 0.12); set(A.ef.frequency, 340 + 160 * Math.max(0, A.load), 0.15);
  if (s.slap > 0) slap(s.slap); if (t > A.lap) { A.lap = t + 0.35 + Math.random() * (s.speed > 0.3 ? 1.1 : 1.9) / (0.6 + r); if (t > 0.5) lap((0.35 + 0.65 * r + 0.2 * s.speed) * (1 - 0.7 * have('sea'))); }
  /* timbers, when she leans over */
  { const d = (s.roll || 0) - A.roll; A.roll = s.roll || 0; if (Math.abs(d) > 0.0009 && Math.abs(A.roll) > 0.02 && t > A.creak && Math.random() < 0.06 + 0.2 * r) { A.creak = t + 2.4 + Math.random() * 6; creak(0.4 + r); } }
  const b = s.ship; set(A.thrum.gain, b && b.big ? 0.30 * Math.max(0, 1 - b.d / 0.75) ** 2 : 0, 0.5); if (b) { set(A.tp.pan, b.pan, 0.3); if (b.toot) toot(b); }
  set(A.hg.gain, 0.5 * s.horn, 0.3); set(A.hp.pan, s.hornPan, 0.2);
  if (s.horn > 0.01 && t > A.horn) { A.horn = t + 30; blast([[92, .5], [92.7, .4], [184.6, .22], [277, .1]], 2.6, A.hornIn, 1); }
  /* the swell rings it, so it never keeps time. Tied up, it's only now and then */
  const h = s.bell, close = h ? clamp(1 - h.d / 1.5, 0, 1) : 0; set(A.bg.gain, BELL * close ** 1.5 * (s.quiet ? 0.4 : 1), 0.3);
  if (close) { set(A.bp.pan, h.pan, 0.2); set(A.bf.frequency, 900 + 5600 * close * close, 0.3); if (t > A.bell) { A.bell = t + (s.quiet ? 9 + Math.random() * 11 : (2.4 + Math.random() * 3) * (h.rest || 1) / (0.8 + 0.5 * r)); ring(h.note); } }
}
/* one swing of the clapper, and often a softer one as it comes back. Each partial: how high above the note, how loud, how many seconds it lasts */
/* what makes each loop about as loud as the made-up sound it replaces */
const GAIN = { sea: 0.28, hull: 0.18, wind: 0.14, howl: 0.11, rain: 0.30, rainroof: 0.52, engine: 0.125 };
const BELL = 0.42, PARTIALS = [[0.5, .22, 5], [1, .5, 3.6], [1.19, .3, 2.6], [1.5, .16, 1.9], [2, .4, 1.7], [2.51, .14, 1], [3.01, .16, 0.7], [4.17, .09, 0.4]];
function ring(note) {
  if (!A.on) return; const swing = (at, v) => { const t = A.ctx.currentTime + at; for (const [m, a, d] of PARTIALS) { const o = A.ctx.createOscillator(), g = A.gain(0); o.frequency.value = note * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0004, t + d); o.connect(g); g.connect(A.bf); o.start(t); o.stop(t + d + 0.05); } };
  swing(0, 0.65 + 0.35 * Math.random()); if (Math.random() < 0.6) swing(0.7 + Math.random() * 0.6, 0.3 + 0.25 * Math.random());
}
function blast(notes, long, to, k) { const t = A.ctx.currentTime; for (const [f, v] of notes) { const o = A.ctx.createOscillator(), g = A.ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.97, t); o.frequency.linearRampToValueAtTime(f, t + 0.3); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * k, t + 0.35); g.gain.setValueAtTime(v * k, t + long); g.gain.linearRampToValueAtTime(0, t + long + 0.7); o.connect(g); g.connect(to); o.start(t); o.stop(t + long + 0.8); } }
/* a passing ship lets you know she's seen you */
function toot(b) { if (!A.on) return; const p = A.ctx.createStereoPanner(), f = A.filt('lowpass', b.big ? 420 : 900); p.pan.value = b.pan; f.connect(p); p.connect(A.outside); const k = 0.16 * clamp(1.1 - b.d * 1.6, 0.25, 1); blast(b.big ? [[110, .5], [138.6, .35], [165, .25]] : [[233, .35], [294, .25]], b.big ? 1.9 : 0.7, f, k); }
function noise(d, f, q, v, shape, o = {}) { if (!A || !A.on) return; const t = A.ctx.currentTime + (o.at || 0), s = A.ctx.createBufferSource(), b = A.filt(o.type || 'bandpass', f, q), g = A.gain(0); s.buffer = A.white; s.playbackRate.value = o.rate || 1; if (o.to) { b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(o.to, t + d); } s.connect(b); b.connect(g); if (o.pan !== undefined) { const p = A.ctx.createStereoPanner(); p.pan.value = o.pan; g.connect(p); p.connect(o.into || A.out); } else g.connect(o.into || A.out); shape(g.gain, t, v, d); s.start(t, Math.random() * 3); s.stop(t + d + 0.1); }
const hit = rise => (g, t, v, d) => { g.setValueAtTime(0.0001, t); g.linearRampToValueAtTime(v, t + rise); g.exponentialRampToValueAtTime(0.0008, t + d); };
/* a breath from a whale, or a seal singing. v: how loud, 0 to 1 */
function call(kind, pan, v) {
  if (!A || !A.on) return; const t = A.ctx.currentTime;
  if (kind === 'whale') { noise(1.5, 1500, 0.5, 0.55 * v, hit(0.07), { type: 'lowpass', to: 380, pan, into: A.outside }); noise(1.0, 2600, 0.6, 0.12 * v, hit(0.05), { pan, into: A.outside }); noise(0.9, 300, 0.8, 0.30 * v, hit(0.3), { at: 1.5, to: 620, pan, into: A.outside }); return; }
  /* a flare: a pop a long way off, and a hiss */
  if (kind === 'flare') { noise(0.35, 700, 0.6, 0.55 * v, hit(0.006), { type: 'lowpass', to: 160, pan, into: A.outside }); noise(2.6, 3200, 0.8, 0.05 * v, hit(0.5), { at: 0.2, to: 1800, pan, into: A.outside }); return; }
  /* your own horn, and one a very long way off */
  if (kind === 'honk' || kind === 'farhorn') { const p = A.ctx.createStereoPanner(), f = A.filt('lowpass', kind === 'honk' ? 1100 : 210); p.pan.value = pan; f.connect(p); p.connect(kind === 'honk' ? A.out : A.outside); blast(kind === 'honk' ? [[196, .5], [247, .35]] : [[73, .6], [92.5, .4]], kind === 'honk' ? 1.1 : 4.5, f, 0.2 * v); return; }
  /* something moving a long way down; three knocks on the hull; a boom from the sky; sparks; a great many wings */
  if (kind === 'rumble') { for (const [f, k] of [[31, .5], [43, .34], [58, .16]]) { const o = A.ctx.createOscillator(), g = A.gain(0); o.type = 'triangle'; o.frequency.setValueAtTime(f * 1.12, t); o.frequency.linearRampToValueAtTime(f * 0.86, t + 8); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(k * v, t + 3.4); g.gain.linearRampToValueAtTime(0, t + 8.4); o.connect(g); g.connect(A.out); o.start(t); o.stop(t + 8.5); } noise(7.5, 90, 0.7, 0.5 * v, hit(3), { type: 'lowpass' }); return; }
  if (kind === 'knock') { for (let i = 0; i < 3; i++) { noise(0.16, 210, 2.2, 1.1 * v, hit(0.004), { type: 'lowpass', at: i * 0.62, pan }); noise(0.05, 760, 3, 0.22 * v, hit(0.002), { at: i * 0.62, pan }); } return; }
  /* old ice giving way */
  if (kind === 'crack') { noise(0.07, 2100, 1.2, 0.8 * v, hit(0.002), { pan, into: A.outside }); noise(0.9, 520, 1.6, 0.35 * v, hit(0.004), { at: 0.03, to: 160, pan, into: A.outside }); for (let i = 0; i < 16; i++) noise(0.04, 2600 + Math.random() * 2600, 3, 0.09 * v * Math.random(), hit(0.004), { at: 0.2 + Math.random() * 2.4, pan, into: A.outside }); return; }
  if (kind === 'boom') { noise(3.8, 130, 0.6, 1.2 * v, hit(0.05), { type: 'lowpass', to: 45, pan, into: A.outside }); noise(2.6, 90, 0.6, 0.6 * v, hit(0.3), { type: 'lowpass', at: 0.7, to: 40, pan: -pan, into: A.outside }); return; }
  if (kind === 'crackle') { for (let i = 0; i < 26; i++) noise(0.03, 3600 + Math.random() * 3600, 2, 0.10 * v * Math.random(), hit(0.002), { at: Math.random() * 3.2, pan: pan + Math.random() * 0.4 - 0.2 }); return; }
  if (kind === 'wings') { for (let i = 0; i < 46; i++) { const at = Math.random() * 6.5, p = clamp(pan + Math.random() * 0.8 - 0.4, -1, 1), n = 0.06 * v * (0.3 + 0.7 * Math.random()); for (let j = 0; j < 4; j++) noise(0.09, 700 + Math.random() * 900, 1.1, n, hit(0.03), { at: at + j * 0.115, pan: p, into: A.outside }); } return; }
  /* a gull, laughing; geese talking on the wing; something breathing out; something going into the water */
  if (kind === 'geese' && play('geese1', 0.13 * v, { pan, into: A.outside, rate: 0.96 + Math.random() * 0.08 })) return; if (kind === 'gull' && play(one(['gull1', 'gull2', 'gull3', 'gullb1', 'gullb2']), 0.075 * v, { pan, into: A.outside, rate: 0.94 + Math.random() * 0.12, dull: 2500 + 9000 * v })) return;
  if (kind === 'gull' || kind === 'geese') {
    const gull = kind === 'gull', p = A.ctx.createStereoPanner(), f = A.filt('bandpass', gull ? 1900 : 900, 1.1); p.pan.value = clamp(pan, -1, 1); f.connect(p); p.connect(A.outside); const n = gull ? 3 + (Math.random() * 5 | 0) : 9; let at = t;
    for (let i = 0; i < n; i++) { const d = gull ? (i ? 0.17 : 0.42) * (0.85 + 0.3 * Math.random()) : 0.10 + 0.10 * Math.random(), o = A.ctx.createOscillator(), g = A.gain(0), q = gull ? 880 + 90 * Math.random() : (Math.random() < 0.5 ? 470 : 610) * (0.93 + 0.14 * Math.random()), loud = v * (gull ? 0.055 : 0.045) * (0.6 + 0.4 * Math.random()); o.type = 'sawtooth'; o.frequency.setValueAtTime(q * 0.8, at); o.frequency.linearRampToValueAtTime(q * (gull ? 1.32 : 1.12), at + d * 0.35); o.frequency.linearRampToValueAtTime(q * 0.86, at + d); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + d * 0.2); g.gain.linearRampToValueAtTime(loud * 0.7, at + d * 0.7); g.gain.linearRampToValueAtTime(0, at + d); o.connect(g); g.connect(f); o.start(at); o.stop(at + d + 0.02); at += d + (gull ? 0.07 : 0.05 + 0.28 * Math.random()); } return;
  }
  if (kind === 'puff') { noise(0.34, 1500, 0.6, 0.35 * v, hit(0.03), { type: 'lowpass', to: 500, pan: clamp(pan, -1, 1), into: A.outside }); return; }
  if (kind === 'splash') { noise(0.55, 1300, 0.5, 0.9 * v, hit(0.01), { type: 'lowpass', to: 420, pan: clamp(pan, -1, 1), into: A.outside }); return; }
  if (kind === 'whistle') { const p = A.ctx.createStereoPanner(); p.pan.value = pan; p.connect(A.outside); for (let i = 0; i < 3; i++) { const o = A.ctx.createOscillator(), l = A.ctx.createOscillator(), a = A.gain(90), g = A.gain(0), u = t + i * 0.55; o.frequency.value = 2350; l.frequency.value = 31; l.connect(a); a.connect(o.frequency); g.gain.setValueAtTime(0, u); g.gain.linearRampToValueAtTime(0.05 * v, u + 0.03); g.gain.setValueAtTime(0.05 * v, u + 0.3); g.gain.linearRampToValueAtTime(0, u + 0.38); o.connect(g); g.connect(p); for (const x of [o, l]) { x.start(u); x.stop(u + 0.4); } } return; }
  if (play('seal' + (1 + (Math.random() * 5 | 0)), 0.2 * v, { pan, into: A.outside, rate: 0.9 + Math.random() * 0.15, dull: 1800 + 8000 * v })) return;
  const o = A.ctx.createOscillator(), f = A.filt('bandpass', 620, 1.4), g = A.gain(0), p = A.ctx.createStereoPanner(), d = 1.1 + Math.random() * 1.2, n = 250 + Math.random() * 150; o.type = 'sawtooth'; o.frequency.setValueAtTime(n * 0.8, t); o.frequency.linearRampToValueAtTime(n * (1.25 + Math.random() * 0.4), t + d * 0.4); o.frequency.linearRampToValueAtTime(n * 0.7, t + d); f.frequency.setValueAtTime(420, t); f.frequency.linearRampToValueAtTime(900, t + d * 0.45); f.frequency.linearRampToValueAtTime(380, t + d); p.pan.value = pan;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16 * v, t + d * 0.25); g.gain.linearRampToValueAtTime(0.13 * v, t + d * 0.7); g.gain.linearRampToValueAtTime(0, t + d); o.connect(f); f.connect(g); g.connect(p); p.connect(A.outside); o.start(t); o.stop(t + d + 0.05);
}
/* a bell a long way behind you, one stroke. v: how loud, 0 to 1 */
function toll(note, v) {
  if (!A || !A.on) return; const t = A.ctx.currentTime, f = A.filt('lowpass', 700 + 2200 * v, 0.4); f.connect(A.outside);
  for (const [r, k, d] of [[0.5, .5, 5], [1, 1, 3.6], [1.2, .35, 2.6], [2.01, .4, 1.8], [2.74, .16, 1]]) { const o = A.ctx.createOscillator(), g = A.gain(0); o.frequency.value = note * r; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.17 * v * k, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0002, t + d); o.connect(g); g.connect(f); o.start(t); o.stop(t + d + 0.1); }
}
/* the bow coming down: a thump through the boat, a crash of water, and the spray falling */
function slap(k) {
  if (!A || !A.on) return; const t = A.ctx.currentTime, o = A.ctx.createOscillator(), g = A.gain(0); o.frequency.setValueAtTime(92, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.28); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.75 * k, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.42); o.connect(g); g.connect(A.out); o.start(t); o.stop(t + 0.5);
  noise(0.75, 1150, 0.5, 0.42 * k, hit(0.025), { type: 'lowpass', to: 320, into: A.outside }); noise(1.5, 2700, 0.4, 0.13 * k, hit(0.16), { at: 0.10, to: 5200, into: A.outside }); if (k > 0.45) for (let i = 0; i < 9; i++) noise(0.05, 900 + Math.random() * 1500, 2, 0.10 * k * Math.random(), hit(0.004), { at: 0.55 + Math.random() * 0.8, pan: Math.random() * 1.4 - 0.7 });
}
/* small water against the side */
function lap(k) { const p = Math.random() * 1.6 - 0.8, n = 1 + (Math.random() * 2.4 | 0); for (let i = 0; i < n; i++) noise(0.10 + Math.random() * 0.20, 340 + Math.random() * 520, 2.6, (0.10 + 0.17 * Math.random()) * k, hit(0.02 + Math.random() * 0.03), { at: i * (0.09 + Math.random() * 0.13), to: 260 + Math.random() * 700, pan: p, into: A.outside }); }
function creak(k) { if (!A || !A.on) return; if (play('creak' + (1 + (Math.random() * 5 | 0)), 0.11 * k, { rate: 0.8 + Math.random() * 0.35, pan: Math.random() * 1.2 - 0.6 })) return; const t = A.ctx.currentTime, o = A.ctx.createOscillator(), f = A.filt('bandpass', 430 + Math.random() * 380, 7), g = A.gain(0), d = 0.5 + Math.random() * 0.7, a = 46 + Math.random() * 40; o.type = 'sawtooth'; o.frequency.setValueAtTime(a, t); o.frequency.linearRampToValueAtTime(a * (0.7 + Math.random() * 0.7), t + d); g.gain.setValueAtTime(0, t); for (let i = 1; i <= 6; i++) g.gain.linearRampToValueAtTime(0.055 * k * (0.3 + Math.random() * 0.7), t + d * i / 7); g.gain.linearRampToValueAtTime(0, t + d); o.connect(f); f.connect(g); g.connect(A.out); o.start(t); o.stop(t + d + 0.05); }
const pencil = () => noise(0.42, 3400, 1.1, 0.10, (g, t, v, d) => { g.setValueAtTime(0, t); for (let i = 0; i <= 10; i++) g.linearRampToValueAtTime(v * (0.5 + Math.random() * 0.6), t + 0.02 + i * d / 11); g.linearRampToValueAtTime(0, t + d); });
const gravel = () => { for (let i = 0; i < 5; i++) setTimeout(() => noise(0.5, 180 + Math.random() * 500, 0.8, 0.9, (g, t, v, d) => { g.setValueAtTime(v * Math.random(), t); g.exponentialRampToValueAtTime(0.001, t + d); }), i * 190); };
/* alongside: the fender takes it, and things are put down on the planks */
const bumpUp = () => { noise(0.22, 210, 1.2, 0.5, hit(0.01), { type: 'lowpass' }); noise(0.30, 480, 3, 0.10, hit(0.05), { at: 0.12 }); }, putDown = () => { noise(0.12, 260, 1.4, 0.35, hit(0.006), { type: 'lowpass', pan: 0.35 }); noise(0.05, 1300, 2, 0.05, hit(0.004), { pan: 0.35 }); };
window.Sound = { step, record: () => record(A), play, level, call, toll, toot: b => A && toot(b), start, fade, tick, pencil, gravel, bumpUp, putDown, ready: () => !!A, node: () => A && { ctx: A.ctx, out: A.all }, build: c => (A = build(c)) };
})();
