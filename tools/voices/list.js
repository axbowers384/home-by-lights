// node tools/voices/list.js : writes tools/voices/lines.json, every line the dock people can say: [who, the words, the name of its recording]
const fs = require('fs'), vm = require('vm'), path = require('path'), root = path.join(__dirname, '../..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const s = { console, Math, localStorage: { getItem: () => null, setItem() {} }, Finds: { book: { said: {}, heard: {} }, got: () => false } }; s.window = s; vm.createContext(s);
for (const f of ['world.js', 'talk.js', 'post.js', 'voice.js']) vm.runInContext(read(f), s, { filename: f });
const nice = a => a === undefined ? [] : Array.isArray(a) ? a : [a], out = new Map(), add = (who, t) => out.set(s.Voice.name(who, t), [who, t, s.Voice.name(who, t)]), walk = (who, l) => { for (const n of l || []) { nice(n.a).forEach(t => add(who, t)); walk(who, n.then); } };
for (const [id, p] of Object.entries(s.Talk.PEOPLE)) { for (const k of ['hello', 'again', 'after', 'lead', 'none', 'bye']) nice(p[k]).forEach(t => add(id, t)); add(id, 'What else?'); for (const t of Object.values(p.tells)) add(id, t); for (const [k, t] of Object.entries(s.Talk.NEWS)) if (!p.tells[k] && !(p.not || []).includes(k)) add(id, t); walk(id, p.asks); }
for (const l of s.Post.LETTERS) if (s.Talk.PEOPLE[l.to]) { add(l.to, 'It says this.'); add(l.to, `“${l.says}”`); for (const t of [...l.own, ...l.led, ...l.on]) add(l.to, t); }
fs.writeFileSync(path.join(__dirname, 'lines.json'), JSON.stringify([...out.values()], null, 0).replace(/\],\[/g, '],\n[')); console.log(out.size, 'lines', [...out.values()].reduce((a, l) => a + l[1].length, 0), 'letters');
fs.writeFileSync(path.join(root, 'voices/list.json'), JSON.stringify([...out.keys()]));
