/* voice.js: the dock people speaking their lines aloud. Every line has a recording in voices/, named after who says it and what they say, so if you change the words, run tools/voices/ again:
   until then that line's only written. They're fetched one at a time, as they're needed. */
(function () {
'use strict';
/* the same words always give the same name */
function name(who, text) { let a = 0xdeadbeef, b = 0x41c6ce57; for (const c of who + '|' + text) { const n = c.codePointAt(0); a = Math.imul(a ^ n, 2654435761); b = Math.imul(b ^ n, 1597334677); } a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909); return (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0').slice(0, 4); }
let list = null, turn = 0, playing = null; const kept = new Map();
const have = async n => { if (!list) list = fetch('voices/list.json').then(r => r.ok ? r.json() : []).then(l => new Set(l)).catch(() => new Set()); return (await list).has(n); };
const load = (ctx, n) => { if (!kept.has(n)) { kept.set(n, fetch(`voices/${n}.mp3`).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).catch(() => { kept.delete(n); return null; })); if (kept.size > 40) kept.delete(kept.keys().next().value); } return kept.get(n); };
function stop() { turn++; if (playing) { const { s, g, ctx } = playing; playing = null; g.gain.setTargetAtTime(0, ctx.currentTime, 0.03); try { s.stop(ctx.currentTime + 0.15); } catch (e) {} } }
/* say these, one after another, unless something else is said first */
async function say(who, lines) {
  stop(); const me = turn, N = window.Sound.node(); if (!N || !window.Prefs.v.speak) return; const { ctx, out } = N, names = lines.map(t => name(who, t));
  for (const n of names) if (await have(n)) load(ctx, n);
  for (const n of names) {
    if (me !== turn) return; const b = await have(n) ? await load(ctx, n) : null; if (me !== turn) return; if (!b) continue;
    /* out of doors, a few feet away: no boom, and the softest slap back off the water */
    const s = ctx.createBufferSource(), g = ctx.createGain(), hp = ctx.createBiquadFilter(), d = ctx.createDelay(0.2), w = ctx.createGain(), lp = ctx.createBiquadFilter(); s.buffer = b; hp.type = 'highpass'; hp.frequency.value = 130; lp.type = 'lowpass'; lp.frequency.value = 1800; d.delayTime.value = 0.085; w.gain.value = 0.07; g.gain.value = 0.9;
    s.connect(hp); hp.connect(g); hp.connect(d); d.connect(lp); lp.connect(w); w.connect(g); g.connect(out); playing = { s, g, ctx }; const over = new Promise(r => { s.onended = r; }); s.start(ctx.currentTime + 0.12); await over; if (me !== turn) return; await new Promise(r => setTimeout(r, 380));
  }
  if (me === turn) playing = null;
}
window.Voice = { name, say, stop, get speaking() { return !!playing; } };
})();
