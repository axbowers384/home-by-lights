/* pilot.js: the pilot book. An old book of sailing directions, with a page for each place you pass. A page is shown once, on a quiet stretch, and kept under Record.
   A page would give away where you are, so it only turns up when you know that already: on the autopilot, when you're exploring, or when your mark on the chart is close to the truth.
   Which pages you've had is kept under its own name in the browser. The short ids are what's saved, so don't change them. */
(function () {
'use strict';
const { dist } = window.World;
/* x, y: where. r: how near you have to come, in miles */
const PAGES = [
  { id: 'sound', name: 'The Sound of Merrin', x: 5.0, y: 4.6, r: 0.8, text: 'The Sound is seven miles across, and seldom still. Strangers are advised to enter it by daylight. The people who live here go about on it at all hours, and are not to be taken as a guide.' },
  { id: 'anvil', name: 'The Anvil', x: 4.62, y: 3.62, r: 0.7, text: 'One flat rock, steep on every side. The sea strikes it with a sound like a smithy. Before there was a light, it was the custom to stop, and hold the breath, and listen for it.' },
  { id: 'teeth', name: 'The Teeth', x: 5.55, y: 1.72, r: 0.8, text: 'Five rocks, of which three can be seen. No passage between them is recommended. One is known to exist, because a boat came through in the gale of 1839. The man who steered her would never say how.' },
  { id: 'bank', name: 'Middle Bank', x: 6.3, y: 3.6, r: 0.7, text: 'Sand, and very little water over it. The old people say that it was dry land once, and they can tell you whose.' },
  { id: 'calder', name: 'Calder Head', x: 1.95, y: 3.95, r: 0.8, text: 'High, dark, and a good mark in any weather. The tide runs hard round the foot of it. Give it half a mile, and do not talk to whoever has the wheel.' },
  { id: 'ben', name: 'Ben Calder', x: 2.75, y: 5.6, r: 0.6, text: 'When the top can be seen, it is going to rain. When it cannot be seen, it is raining.' },
  { id: 'gut', name: 'Stennay Gut', x: 3.3, y: 6.6, r: 0.6, text: 'Narrow, but deep. Cattle used to be swum across it at slack water. One in ten was lost. That was thought to be a fair price, though it was never settled who had asked for it.' },
  { id: 'stennay', name: 'Stennay', x: 4.8, y: 6.1, r: 0.5, text: 'Low, green and wet. The people are generous, and will not hear of being paid. They will, however, remember it.' },
  { id: 'sisters', name: 'The Sisters', x: 3.1, y: 2.25, r: 0.6, text: 'Three steep islets, so much alike that it is best to count them. If there are four, the nearest is a ship.' },
  { id: 'gull', name: 'Gull Island', x: 1.6, y: 2.6, r: 0.6, text: 'Of no interest, except to birds. A landing can be made, and regretted.' },
  { id: 'outside', name: 'The Outer Approaches', x: 4.3, y: 0.8, r: 0.7, text: 'From here there is nothing to the south but weather.' },
  { id: 'channel', name: 'The South Channel', x: 6.4, y: 2.5, r: 0.55, text: 'The usual way in for large vessels. They have the right to it, and they do not look down.' },
  { id: 'fires', name: 'Dunlin Head', x: 7.3, y: 2.0, r: 0.6, text: 'The lighthouse stands where the signal fires used to be. Some of those fires were lit to bring ships home, and others to bring them ashore. It is said that the same family kept both.' },
  { id: 'mud', name: 'Dunlin Bay', x: 8.3, y: 2.45, r: 0.45, text: 'Good holding, in mud. An anchor let go here in 1802 has not come up yet.' },
  { id: 'seal', name: 'Seal Rock', x: 6.72, y: 5.25, r: 0.6, text: 'Always occupied. The seals give way to nobody, and nobody has found the right words to ask them.' },
  { id: 'fairway', name: 'Merrin Fairway', x: 7.6, y: 4.45, r: 0.45, text: 'Once this buoy is behind you the danger is past. More vessels have been lost after it than before it.' },
  { id: 'point', name: 'Merrin Point', x: 9.4, y: 3.5, r: 0.55, text: 'The last of the land. Local boats used to lower a sail to it on the way out. The reason they give is good manners.' },
  { id: 'doubt', name: 'Thripp Island, E.D.', x: 9.4, y: 2.6, r: 0.45, text: 'Existence doubtful. It has been looked for on eleven occasions. It stays on the chart because nobody will sign the letter to have it taken off.' },
  { id: 'nets', name: 'Off Calder Head', x: 3.1, y: 4.3, r: 0.6, text: 'Deep water, and a soft bottom. Herring in the season. Now and then a net comes up with a hole in it, very neat, and larger than anything that is known to live here.' },
  { id: 'tides', name: 'On the tides', x: 5.4, y: 5.4, r: 0.6, text: 'The times given in the tables are correct for the harbour. Elsewhere, the sea has not been consulted.' },
  { id: 'night', name: 'On sailing at night', x: 7.6, y: 3.4, r: 0.6, text: 'Keep one light ahead of you and one behind. If you can only have one of them, let it be the one behind. A person can go forward in the dark for a long time, if they know where they came from.' },
  { id: 'prayer', name: 'Forms of prayer', x: 4.1, y: 5.2, r: 0.6, text: 'Forms of prayer for use at sea are printed at the back. The mate should know where they are. The master should not need to be told.' },
  { id: 'race', name: 'Merrin Race', x: 11.35, y: 2.95, r: 0.7, text: 'Two tides meet here, and do not agree. In settled weather it may be crossed with care. In a south-easterly gale it should be crossed by somebody else.' },
  { id: 'outer', name: 'The outer sound', x: 12.4, y: 4.2, r: 0.7, text: 'Surveyed in 1851, and in some haste. A line over a depth means that no bottom was found. There are a great many lines.' },
  { id: 'deep', name: 'The Deep', x: 15.3, y: 3.9, r: 0.7, text: 'It has not been usual to stop here.' },
  { id: 'echo', name: 'Farrow Head', x: 13.4, y: 5.0, r: 0.55, text: 'A bold headland. There is an echo from it, which comes back a little late. Several masters have remarked that it is in a different voice.' },
  { id: 'farrow', name: 'Farrow', x: 14.6, y: 4.85, r: 0.45, text: 'Water, peat, and a church. All three are hard.' },
  { id: 'kirk', name: 'Kirk Holm', x: 13.1, y: 2.95, r: 0.5, text: 'The sisters will ring for you in thick weather. They ring in clear weather too, and they should not be asked to stop.' },
  { id: 'ward', name: 'Ward Rock', x: 16.8, y: 4.6, r: 0.55, text: 'A landing can be made on some thirty days of the year. It is not known beforehand which.' },
  { id: 'edge', name: 'The edge of the chart', x: 17.5, y: 3.4, r: 0.8, text: 'East of this there is no chart. The survey was ended here, at the wish of the crew.' },
  { id: 'hounds', name: 'The Hounds', x: 15.4, y: 1.95, r: 0.6, text: 'They are heard before they are seen. A vessel that can hear them on both sides should let go her anchor, and see that everybody on board is on good terms.' }
];
const KEY = 'enough.pilot'; let read = [];
try { const b = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(b)) read = b.filter(id => PAGES.some(p => p.id === id)); } catch (e) {}
const APART = 1, WAIT = 30;                      // miles and seconds between one page and the next
/* called every frame under way. knows: you know where you are. busy: something else has your attention. Gives a page, once */
let quiet = 0;
function watch(G, dt, knows, busy) {
  if (G.pageAt === undefined) G.pageAt = G.run + 0.3; quiet = busy ? 0 : quiet + dt; if (!knows || quiet < 4 || G.run < G.pageAt || (G.pageT || 0) > 0) { if (G.pageT > 0) G.pageT -= dt; return null; }
  const p = PAGES.find(p => !read.includes(p.id) && dist(G.x, G.y, p.x, p.y) < p.r); if (!p) return null;
  read.push(p.id); try { localStorage.setItem(KEY, JSON.stringify(read)); } catch (e) {} G.pageAt = G.run + APART; G.pageT = WAIT; return p;
}
window.Pilot = { PAGES, watch, count: () => read.length, pages: () => PAGES.filter(p => read.includes(p.id)) };
})();
