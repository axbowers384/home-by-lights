/* Makes models/pack.bin and models/pack.json from what build.py leaves in its raw folder: lightens the shapes and puts them all in one file.
   node pack.mjs <raw folder> <meshoptimizer/index.js> <models folder>   Then pics.py for the pictures. */
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const [A, lib, OUT] = process.argv.slice(2), { MeshoptSimplifier: S, MeshoptEncoder: E } = await import(pathToFileURL(path.resolve(lib)).href); await S.ready;
/* small pictures that share one: which corner of the sheet each has */
const SHARE = { food_apple_01: ['food', 0, 0], yellow_onion: ['food', .5, 0], lemon: ['food', 0, .5], sweet_potato: ['food', .5, .5], rock_07: ['rocks', 0, 0], rock_09: ['rocks', .5, 0], namaqualand_stones_01: ['rocks', 0, .5], moon_rock_01: ['rocks', .5, .5] };
const layers = [], tex = {}, kinds = {}, out = []; let at = 0, tris = 0;
const layerOf = n => { let i = layers.indexOf(n); if (i < 0) { i = layers.length; layers.push(n); } return i; };
for (const f of fs.readdirSync(A).filter(f => f.endsWith('.json')).sort()) {
  const name = f.slice(0, -5), raw = JSON.parse(fs.readFileSync(`${A}/${f}`)), bin = fs.readFileSync(`${A}/${name}.bin`), parts = {}; Object.assign(tex, raw.tex);
  for (const q of raw.pieces) {
    const d = new Float32Array(bin.buffer.slice(bin.byteOffset + q.at, bin.byteOffset + q.at + q.v * 36)), I = new Uint32Array(bin.buffer.slice(bin.byteOffset + q.at + q.v * 36, bin.byteOffset + q.at + q.v * 36 + q.i * 4)), P = new Float32Array(q.v * 3), T = new Float32Array(q.v * 6);
    for (let i = 0; i < q.v; i++) { P.set(d.subarray(i * 9, i * 9 + 3), i * 3); T.set(d.subarray(i * 9 + 3, i * 9 + 9), i * 6); }
    const want = q.tris * 3, [ix] = I.length > want * 1.05 ? S.simplifyWithAttributes(I, P, 3, T, 6, [.4, .4, .4, 1, 1, .15], null, Math.floor(want / 3) * 3, .2, []) : [I];
    (parts[q.part] = parts[q.part] || []).push({ d, ix, q });
  }
  const all = Object.values(parts).flat().flatMap(({ d, ix }) => [...ix].map(i => d[i * 9 + 8])).sort((a, b) => a - b), top = Math.max(.3, all[Math.floor(all.length * .8)]);   // the open side of a thing counts as fully lit
  const list = []; for (const p in parts) {
    const V = [], J = []; let R = 0; for (const { d, ix, q } of parts[p]) {
      const map = new Map(), sh = SHARE[q.layer], m = q.m >= 0 ? q.m : 100 + layerOf(sh ? sh[0] : q.layer); if (sh) { let lo = 9, hi = -9; for (let i = 0; i < q.v; i++) for (const c of [6, 7]) { lo = Math.min(lo, d[i * 9 + c]); hi = Math.max(hi, d[i * 9 + c]); } if (lo < -.01 || hi > 1.01) console.log('! beyond its corner of the sheet:', name, q.layer, lo, hi); }
      let su = 0, sv = 0, n = 0; if (!sh) { let a = 1e9, b = 1e9; for (const i of ix) { a = Math.min(a, d[i * 9 + 6]); b = Math.min(b, d[i * 9 + 7]); } su = Math.floor(a); sv = Math.floor(b); }
      for (const i of ix) { if (!map.has(i)) { map.set(i, V.length); const o = i * 9, ao = .22 + .78 * Math.min(1, d[o + 8] / top); R = Math.max(R, Math.abs(d[o]), Math.abs(d[o + 1]), Math.abs(d[o + 2])); let u = d[o + 6] - su, v = d[o + 7] - sv; if (sh) { u = sh[1] + .5 * (.006 + .988 * Math.min(1, Math.max(0, u))); v = sh[2] + .5 * (.006 + .988 * Math.min(1, Math.max(0, v))); } V.push([d[o], d[o + 1], d[o + 2], d[o + 3], d[o + 4], d[o + 5], u, v, m, ...q.tint.map(t => Math.min(1, Math.sqrt(t * ao / 2)))]); } J.push(map.get(i)); }
    }
    if (V.length > 65535) throw new Error('too many corners in ' + name); let U = 0; for (const v of V) U = Math.max(U, Math.abs(v[6]), Math.abs(v[7])); U = Math.max(U, 1);
    const b = Buffer.alloc(V.length * 16 + Math.ceil(J.length / 2) * 4); V.forEach((v, n) => { const o = n * 16; for (let a = 0; a < 3; a++) { b.writeInt16LE(Math.round(v[a] / R * 32767), o + a * 2); b.writeInt8(Math.round(Math.max(-1, Math.min(1, v[3 + a])) * 127), o + 12 + a); } b.writeInt16LE(Math.round(v[6] / U * 32767), o + 6); b.writeInt16LE(Math.round(v[7] / U * 32767), o + 8); b.writeUInt16LE(Math.round(v[9] * 31) << 11 | Math.round(v[10] * 63) << 5 | Math.round(v[11] * 31), o + 10); b.writeUInt8(v[8], o + 15); }); J.forEach((v, n) => b.writeUInt16LE(v, V.length * 16 + n * 2));
    list.push({ part: p, at, v: V.length, i: J.length, r: +R.toFixed(5), u: +U.toFixed(4) }); at += b.length; out.push(b); tris += J.length / 3; console.log(name, p, 'triangles', J.length / 3, 'corners', V.length, 'uv', U.toFixed(1));
  }
  kinds[name] = list;
}
fs.writeFileSync(OUT + '/pack.bin', Buffer.concat(out)); fs.writeFileSync(OUT + '/pack.json', JSON.stringify({ layers, kinds })); fs.writeFileSync(A + '/../layers.txt', JSON.stringify({ layers, tex, share: SHARE })); console.log('KB', at / 1024 | 0, 'triangles', tris, 'pictures', layers.length, layers.join(' '));
