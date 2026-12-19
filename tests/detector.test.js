// Test rapide de la détection (sans navigateur) : node tests/detector.test.js
require('../src/lib/defaults.js');
const { HlarDetector } = require('../src/content/detector.js');
const assert = require('node:assert');

const settings = globalThis.hlarMergeSettings({});
const moments = [];
const gifts = [];
const d = new HlarDetector(settings, { onMoment: (m) => moments.push(m), onGift: (g) => gifts.push(g) });

let t = 1_700_000_000_000;
// 60 s de chat calme : 1 message par seconde
for (let s = 0; s < 60; s++) {
  d.addMessage({ user: 'a', text: 'salut tout le monde', emotes: [] }, t);
  t += 1000;
  if (s % 2 === 0) d.tick(t);
}
assert.strictEqual(moments.length, 0, 'pas de moment pendant le calme');

// Pic : 6 messages par seconde avec "OMG" pendant 8 s
for (let s = 0; s < 8; s++) {
  for (let k = 0; k < 6; k++) d.addMessage({ user: 'u' + k, text: k % 2 ? 'OMG' : 'mdr clip ça', emotes: [] }, t + k * 150);
  t += 1000;
  d.tick(t);
}
assert.ok(moments.some((m) => m.kind === 'spike' || m.kind === 'reaction'), 'pic détecté');
const spike = moments.find((m) => m.kind === 'spike' || m.kind === 'reaction');
assert.ok(spike.detectedAt - spike.t === settings.preRollSec * 1000, 'moment daté 20 s avant');

// Mot-clé perso
d.addMessage({ user: 'z', text: 'GIVEAWAY à 22h !', emotes: [] }, t);
assert.ok(moments.some((m) => m.kind === 'keyword'), 'mot-clé détecté');

// Cadeau
d.addMessage({ user: 'Spectateur 1', text: 'Galaxy', emotes: [], gift: { amount: 10000, unit: 'Coins', label: 'Interstellar' } }, t);
assert.strictEqual(gifts.length, 1);
assert.strictEqual(gifts[0].user, 'Spectateur 1');

// Montants
console.log('OK —', moments.length, 'moments :', moments.map((m) => m.reason).join(' | '));

// Lecture des montants (Super Chat, pièces…)
require('../src/content/adapters/common.js');
const U = globalThis.HLAR_ADAPTER_UTILS;
assert.strictEqual(U.parseAmount('€5,00'), 5);
assert.strictEqual(U.parseAmount('$1,234.56'), 1234.56);
assert.strictEqual(U.parseAmount('1 234,50 €'), 1234.5);
assert.strictEqual(U.parseAmount('10 000'), 10000);
assert.strictEqual(U.parseAmount('10.000'), 10000);
assert.strictEqual(U.parseAmount('CA$20.00'), 20);
console.log('OK — montants');
