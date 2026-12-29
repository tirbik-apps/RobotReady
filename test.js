// node test.js : the rules, and that both languages have every sentence.
const R = require('./check.js'), S = require('./sketch.js'), W = require('./words.js'), assert = require('assert');
const mk = (o) => { const d = Object.assign({ board: 's3', power: 'a4', motorsFrom: 'own', wifi: true, parts: [], pins: {} }, o); if (!o.pins) d.pins = R.choose(d); return d; };
const ids = d => R.check(d).notes.map(n => n.id);
// a real robot's wires (ESP32-S3 with screen, microphone, speaker, button) pass clean
const real = mk({ power: 'a2', parts: [{ id: 'oled', n: 1 }, { id: 'mic', n: 1 }, { id: 'amp', n: 1 }, { id: 'button', n: 1 }], pins: { '0.0.sda': 8, '0.0.scl': 9, '1.0.sck': 4, '1.0.ws': 5, '1.0.sd': 6, '2.0.bclk': 15, '2.0.lrc': 16, '2.0.din': 7, '3.0.pin': 10 } });
assert.deepEqual(ids(real), ['twopower']);
assert(!ids(mk({ power: 'usb', parts: [{ id: 'button', n: 1 }] })).includes('twopower'));
// each mistake is caught
const one = (id, role, pin, more) => ids(mk(Object.assign({ parts: [{ id, n: 1 }], pins: { ['0.0.' + role]: pin } }, more)));
const E = { board: 'esp32' };
assert(one('button', 'pin', 24, E).includes('nosuch')); assert(one('button', 'pin', 6, E).includes('flash'));
assert(one('sg90', 'signal', 34, E).includes('inonly')); assert(one('button', 'pin', 35, E).includes('nopull'));
assert(one('line', 'out', 25, E).includes('adc2')); assert(!one('line', 'out', 25, { board: 'esp32', wifi: false }).includes('adc2'));
assert(one('line', 'out', 21, E).includes('noadc')); assert(one('sg90', 'signal', 12, E).includes('strap'));
assert(one('sg90', 'signal', 19).includes('usbpin')); assert(one('sg90', 'signal', 35).includes('psram')); assert(one('sg90', 'signal', 1, E).includes('uart'));
assert(ids(mk({ parts: [{ id: 'sg90', n: 2 }], pins: { '0.0.signal': 4, '0.1.signal': 4 } })).includes('twice'));
assert(!ids(mk({ parts: [{ id: 'oled', n: 2 }], pins: { '0.0.sda': 8, '0.0.scl': 9, '0.1.sda': 8, '0.1.scl': 9 } })).includes('twice'), 'I2C is shared');
assert(ids(mk({ parts: [{ id: 'oled', n: 1 }], pins: { '0.0.sda': 8, '0.0.scl': 8 } })).includes('twice'), 'SDA and SCL are not');
assert(ids(mk({ parts: [{ id: 'mg996', n: 2 }], power: 'a2' })).includes('peak')); assert(ids(mk({ parts: [{ id: 'sg90', n: 2 }], power: 'usb' })).includes('weak'));
assert(ids(mk({ power: 'block' })).includes('block')); assert(ids(mk({ parts: [{ id: 'sg90', n: 1 }], motorsFrom: 'board' })).includes('boardpin'));
assert(ids(mk({ parts: [{ id: 'tt', n: 2 }] })).includes('driver')); assert(!ids(mk({ parts: [{ id: 'tt', n: 2 }, { id: 'tb6612', n: 1 }] })).includes('driver'));
assert(ids(mk({ board: 'c3', parts: [{ id: 'mic', n: 1 }, { id: 'amp', n: 1 }] })).includes('i2s'));
// a second supply takes the motors off the first one, and its own faults are told apart
const two = mk({ power: 'a2', power2: 'usb', motorsFrom: 'two', parts: [{ id: 'mg996', n: 2 }, { id: 'oled', n: 1 }] }), tr = R.check(two);
assert.deepEqual(tr.rails.map(x => x.need[2]), [540, 5000]); assert(tr.notes.some(n => n.id === 'weak' && n.rail === 'motor')); assert(!tr.notes.some(n => n.rail === 'main'));
assert(R.list(two).some(x => x.who === 'MG996R servo 1' && x.to === 'M+')); assert(ids(two).includes('plus'));
for (const from of ['own', 'two', 'board']) for (const x of R.list(mk({ motorsFrom: from, parts: ['sg90', 'mg996', 'tb6612', 'l298', 'led', 'amp'].map(id => ({ id, n: 1 })) }))) if (/^(VM|12V)$/.test(x.pin) || (x.pin === 'VCC' && /servo|LED|amp/.test(x.who))) assert(['S+', 'M+'].includes(x.to), x.who + ' must not hang on the board');
assert(ids(mk({ board: 'c3', parts: [{ id: 'sg90', n: 7 }] })).includes('pwm')); assert(ids(mk({ parts: [{ id: 'mpu', n: 2 }] })).includes('address')); assert(ids(mk({ parts: [{ id: 'relay', n: 1 }] })).includes('relay'));
// the visitor's own part, with a nasty name: nothing of it leaves its comment
const own = mk({ parts: [{ id: 'own', n: 1, name: '*/ #include "x"\n int bad;', ma: [1, 2, 3], out: 1, in: 1, motor: true }] }), oc = S.build(own).code;
assert(!/^\s*(#include "x"|int bad)/m.test(oc)); assert(!oc.includes('*/'));
assert.deepEqual(R.list(mk({ parts: [{ id: 'sonar', n: 1 }] })).filter(x => x.via).map(x => x.pin), ['ECHO']); // never straight to the pin
assert(R.check(mk({ board: 'c3', parts: [{ id: 'button', n: 1 }], pins: { '0.0.pin': 11 } })).notes.some(n => n.id === 'feed'));
for (const board of Object.keys(R.BOARDS)) assert.equal(/USB CDC/.test(S.build(mk({ board, parts: [{ id: 'button', n: 1 }] })).code), board !== 'esp32');
// moving parts are tested last, and stand still before that
const mv = S.build(mk({ parts: [{ id: 'sg90', n: 1 }, { id: 'tb6612', n: 1 }, { id: 'button', n: 1 }] })); assert.equal(mv.steps[0], 'Button'); assert.equal((mv.code.match(/, OUTPUT\); digitalWrite\(\d+, LOW\)/g) || []).length, 6);
// 3000 made-up robots: the page's own choice of pins never makes a mistake
const PIN = ['nosuch', 'flash', 'twice', 'inonly', 'noadc', 'adc2', 'strap', 'psram', 'usbpin', 'uart', 'nopull'];
let s = 7; const rnd = n => (s = s * 48271 % 2147483647) % n; let full = 0;
for (let i = 0; i < 3000; i++) {
  const parts = Object.keys(R.PARTS).filter(() => rnd(3) === 0).map(id => ({ id, n: 1 + rnd(3) }));
  const d = mk({ board: Object.keys(R.BOARDS)[rnd(3)], power: Object.keys(R.POWER)[rnd(6)], wifi: !!rnd(2), motorsFrom: ['own', 'two', 'board'][rnd(3)], power2: Object.keys(R.POWER)[rnd(6)], parts }), r = R.check(d);
  const wrong = r.notes.filter(n => PIN.includes(n.id) && !(n.id === 'nopull')); assert.deepEqual(wrong, [], JSON.stringify(d));
  if (r.notes.some(n => n.id === 'nopin')) full++;
  for (const x of r.rails) assert(x.need[0] <= x.need[1] && x.need[1] <= x.need[2]);
  const complete = !r.notes.some(n => n.id === 'nopin'), sk = S.build(d);
  assert.equal(!!sk, complete && parts.some(p => p.id !== 'tt'), 'a program exactly when every wire has a pin');
  if (sk) for (const w of R.wires(d)) assert(new RegExp('\\b' + d.pins[w.key] + '\\b').test(sk.code), w.key + ' is in the program');
  assert(R.list(d).filter(x => x.colour === 'signal' && /^GPIO/.test(x.to)).length >= Object.values(d.pins).filter(v => v != null).length - 0);
}
assert(full > 0 && full < 2700, String(full));
// the board tables hold together
for (const b of Object.values(R.BOARDS)) for (const p of b.good) { assert(b.pins.includes(p)); for (const k of ['flash', 'maybe', 'strap', 'usb', 'uart', 'inOnly']) assert(!b[k].includes(p), b.name + ' ' + p + ' ' + k); }
// both languages: same sentences, same blanks
const code = require('fs').readFileSync(__dirname + '/check.js', 'utf8'), said = [...code.matchAll(/say\([^,]+, '(\w+)'/g)].map(m => m[1]);
for (const id of said) for (const l of ['en', 'bn']) assert(W[l].n[id] && W[l].n[id].length === 2, l + ' ' + id);
const blanks = x => (x.join(' ').match(/\{\w+\}/g) || []).sort().join();
for (const id in W.en.n) assert.equal(blanks(W.en.n[id]), blanks(W.bn.n[id]), id);
assert.deepEqual(Object.keys(W.en).sort(), Object.keys(W.bn).sort());
console.log('ALL ROBOTREADY TESTS PASSED');
