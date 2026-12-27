/* chant.js: what's sung on the Chapel station: night prayer from Kirk Holm, by one old woman who used to be one of eleven.
   The tunes are plainchant, hundreds of years old: Ave maris stella in the first mode, Te lucis in the eighth, and the simple tone of the Salve Regina, from the notation at gregobase.net.
   The psalm is number 129 (130 in most Bibles) on the eighth psalm tone, with the Douay-Rheims words. The other words are put into English here.
   A tune is written with a letter for each note, c to k for do up to re, a space between syllables, and . or _ after a note that's held. A comma, semicolon or colon is a breath.
   Each note becomes [start, pitch, length, loudness, vowel], and says is [start, words] for the radio to show. */
(function () {
'use strict';
const STEP = { c: 0, d: 2, e: 4, f: 5, g: 7, h: 9, i: 11, j: 12, k: 14 }, DO = 57, BEAT = 0.44, REST = { ',': 0.5, ';': 0.9, ':': 1.7 };      // DO: the A below middle C
/* lines: [tune, vowels, words]. There's a longer breath after each */
function tune(lines) {
  const n = [], says = []; let t = 0.6;
  for (const [notes, vowels, words] of lines) {
    let s = 0; says.push([t, words]);
    for (const g of notes.split(' ')) { if (REST[g]) { t += REST[g]; continue; } const w = vowels[s++], m = g.match(/[c-k][._]?/g); m.forEach((q, i) => { const d = BEAT * (q[1] === '.' ? 2.2 : q[1] === '_' ? 1.5 : m.length > 1 ? 0.92 : 1); n.push([t, DO + STEP[q[0]], d * (i < m.length - 1 ? 1.06 : 0.97), i ? 0.62 : 0.72, w]); t += d; }); }
    t += 1.6;
  }
  return { n, says, len: t + 1 };
}
/* a verse on the eighth tone: up to the reciting note and along it, a lift on the last strong syllable, a breath, and home. a and b: [syllables, how many come after the last strong one] */
function verse(n, t, a, b, first) {
  const say = (count, after, half) => { const strong = count - 1 - after; for (let i = 0; i < count; i++) { const step = half ? i === strong - 2 ? 'i' : i === strong ? 'h' : i > strong ? 'g' : 'j' : i === strong ? 'k' : first && i < 2 ? 'gh'[i] : 'j', d = (i === count - 1 ? 0.95 : i === strong ? 0.46 : 0.31) + (i % 5 === 3 ? 0.04 : 0); if (n) n.push([t, DO + STEP[step], d * 0.95, i === strong ? 0.74 : 0.62, 'eoaiu'[(i * 3 + count) % 5]]); t += d; } };
  say(...a, 0); t += 1.3; say(...b, 1); return t + 1.1;
}
const NOBODY = ['She stops, for as long as the other side of the chapel would have taken.', 'Nobody sings the other half.', 'She waits for them to finish.', 'She waits.'];
const PSALM = [
  [[12, 2], [10, 1], 'Out of the depths I have cried to thee, O Lord: Lord, hear my voice.'], [[10, 1], [10, 1]],
  [[14, 2], [8, 1], 'If thou, O Lord, wilt mark iniquities: Lord, who shall stand it.'], [[10, 2], [14, 2]],
  [[14, 1], [12, 2], 'My soul hath relied on his word: my soul hath hoped in the Lord.'], [[13, 1], [9, 2]],
  [[13, 2], [13, 2], 'Because with the Lord there is mercy: and with him plentiful redemption.'], [[9, 1], [11, 1]],
  [[6, 1], [7, 2], 'Eternal rest give to them, O Lord.'], [[6, 2], [5, 1], 'And let perpetual light shine upon them. She sings that one herself.']
];
function psalm() {
  const n = [], says = [[0, 'Three strokes on the chapel bell.']]; for (const t of [0.4, 4.2, 8]) n.push([t, 60, 5, 0.5, '*']); let t = 13.5;
  PSALM.forEach(([a, b, words], i) => { says.push([t, words || NOBODY[i >> 1]]); t = verse(words ? n : null, t, a, b, i === 0); }); return { n, says, len: t + 1.5 };
}
const TE = ['g g e g h i j h ; g i h j g hi i i', 'h j k ih j i j hgf ; h hg j ij h g fg g.'], AVE = ['d hi g hi k jihgh. ; h h de g fe d.', 'f e g h h defedc_ ; e g e f e d.'];
const PIECES = {
  depths: { t: 'Out of the depths', by: 'Psalm 129, sung at Kirk Holm', ...psalm() },
  telucis: { t: 'Te lucis ante terminum', by: 'a hymn for the end of the day', ...tune([
    [TE[0], 'euiaeeiu' + 'eueaooiu', 'Before the light has gone, we ask you, maker of everything:'], [TE[1], 'uouaeeia' + 'ieueuoia', 'of your mercy, stand guard over us, and keep us.'],
    [TE[0], 'oueeaoia' + 'eoiuaaaa', 'Let dreams go a long way off, and the shapes that come at night.'], [TE[1], 'oeeouoie' + 'eouauooa', 'Press down whatever hates us, and leave no mark on us.'],
    [TE[0], 'eaaeiiie' + 'aieoauie', 'Do this, Father, and you, his only Son,'], [TE[1], 'uiiuaaio' + 'eaeoeeuu', 'and the Spirit with you, for as long as there is.']]) },
  ave: { t: 'Ave maris stella', by: 'a hymn older than any of the lighthouses', ...tune([
    [AVE[0], 'aeaiea' + 'eiaeaa', 'Hail, star of the sea, the mother who fed God,'], [AVE[1], 'aeeeio' + 'eieioa', 'a virgin always, and heaven’s open door.'],
    [AVE[0], 'oeiaei' + 'oeueei', 'Untie the guilty. Bring the blind a light.'], [AVE[1], 'aaoaee' + 'oauaoe', 'Send off what hurts us. Ask for all that’s good.'],
    [AVE[0], 'iaeaua' + 'ieaauu', 'Keep our lives clean, and make the way safe,'], [AVE[1], 'uieeeu' + 'eeoeeu', 'until we see him, and are glad together.']]) },
  salve: { t: 'Salve Regina', by: 'the last thing sung, before nobody speaks until morning', ...tune([
    ['c e g h g. , h j i h g h g g.', 'aeeia' + 'aeieioie', 'Hail, holy queen, mother of mercy.'], ['j g h ff d. , e f g e ed c.', 'iaueo' + 'eeoaae', 'Our life, our sweetness and our hope.'],
    ['g h i j g. , h i j i h g h g.', 'aeaau' + 'eueiiiee', 'To thee do we cry, poor banished children of Eve.'], ['j g h f d e_ , e g h j h g_ , h g f e d e d c.', 'aeuiau' + 'eeeeee' + 'iaaiauae', 'To thee do we send up our sighs, mourning and weeping in this valley of tears.'],
    ['g h i j_ , g h j i h g.', 'eaeo' + 'aoaaoa', 'Turn then, most gracious advocate,'], ['j g h f_ d e f g f h g g_ , f e d ed c.', 'iouoieioeouo' + 'aooee', 'thine eyes of mercy towards us.'],
    ['g hi jj , i g h g g h j i h g.', 'eeu' + 'eeiuuueiui', 'And show us, when this exile’s over,'], ['c g_ h j i h g e_ f ed c.', 'oiooeiiuoee', 'the blessed fruit of thy womb, Jesus.'],
    ['efg ee c. : ghiji hg g. : jjjghffd ef g_ , c f e dc c.', 'oee' + 'oia' + 'oui' + 'ioaia', 'O clement, O loving, O sweet Virgin Mary.']]) }
};
window.Chant = Object.fromEntries(Object.entries(PIECES).map(([id, p]) => [id, { t: p.t, by: p.by, st: 'chapel', len: p.len, k: 'chapel', notes: p.n, says: p.says }]));
})();
