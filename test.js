// node test.js : the rules, and that both languages have every sentence.
const R = require('./check.js'), S = require('./sketch.js'), W = require('./words.js'), assert = require('assert');
const mk = (o) => { const d = Object.assign({ board: 's3', power: 'a4', motorsFrom: 'own', wifi: true, parts: [], pins: {} }, o); if (!o.pins) d.pins = R.choose(d); return d; };
const ids = d => R.check(d).notes.map(n => n.id);
// a real robot's wires (ESP32-S3 with screen, microphone, speaker, button) pass clean
const real = mk({ power: 'a2', parts: [{ id: 'oled', n: 1 }, { id: 'mic', n: 1 }, { id: 'amp', n: 1 }, { id: 'button', n: 1 }], pins: { '0.0.sda': 8, '0.0.scl': 9, '1.0.sck': 4, '1.0.ws': 5, '1.0.sd': 6, '2.0.bclk': 15, '2.0.lrc': 16, '2.0.din': 7, '3.0.pin': 10 } });
assert.deepEqual(ids(real), ['twopower', 'cap', 'speaker']); // only things to do by hand, no fault
assert.deepEqual(R.check(real).rails[0].need, [95, 387, 1264]);
assert.deepEqual(ids(mk({ power: 'usb', parts: [{ id: 'button', n: 1 }] })), []);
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
assert.deepEqual(tr.rails.map(x => x.need[2]), [460, 5000]); assert(tr.notes.some(n => n.id === 'weak' && n.rail === 'motor')); assert(!tr.notes.some(n => n.rail === 'main'));
assert(R.list(two).some(x => x.who === 'MG996R servo 1' && x.to === 'M+')); assert(ids(two).includes('plus'));
for (const from of ['own', 'two', 'board']) for (const x of R.list(mk({ motorsFrom: from, parts: ['sg90', 'mg996', 'tb6612', 'l298', 'led', 'amp'].map(id => ({ id, n: 1 })) }))) if (/^(VM|12V)$/.test(x.pin) || /servo|LED|amp/.test(x.who) && /^(VCC|VIN|\+)$/.test(x.pin)) assert(['S+', 'M+'].includes(x.to), x.who + ' must not hang on the board');
assert(ids(mk({ board: 'c3', parts: [{ id: 'sg90', n: 7 }] })).includes('pwm')); assert(ids(mk({ parts: [{ id: 'mpu', n: 2 }] })).includes('address')); assert(ids(mk({ parts: [{ id: 'relay', n: 1 }] })).includes('relay'));
// the visitor's own part, with a nasty name: nothing of it leaves its comment
const own = mk({ parts: [{ id: 'own', n: 1, name: '*/ #include "x"\n int bad;', ma: [1, 2, 3], out: 1, in: 1, motor: true }] }), oc = S.build(own).code;
assert(!/^\s*(#include "x"|int bad)/m.test(oc)); assert(!oc.includes('*/'));
assert.deepEqual(R.list(mk({ parts: [{ id: 'sonar', n: 1 }] })).filter(x => x.via).map(x => x.pin), ['ECHO']); // never straight to the pin
assert(R.check(mk({ board: 'c3', parts: [{ id: 'button', n: 1 }], pins: { '0.0.pin': 11 } })).notes.some(n => n.id === 'feed'));
for (const board of Object.keys(R.BOARDS)) assert.equal(/USB CDC/.test(S.build(mk({ board, parts: [{ id: 'button', n: 1 }] })).code), board !== 'esp32');
// moving parts are tested last, and stand still before that
const mv = S.build(mk({ parts: [{ id: 'sg90', n: 1 }, { id: 'tb6612', n: 1 }, { id: 'button', n: 1 }] })); assert.equal(mv.steps[0], 'Button'); assert.equal((mv.code.match(/, OUTPUT\); digitalWrite\(\d+, LOW\)/g) || []).length, 6);
// the board's own 3.3 V regulator, the wires, the battery board
assert(ids(mk({ board: 'c3', power: 'a4', parts: [{ id: 'oled242', n: 5 }] })).includes('reg')); assert(!ids(mk({ parts: [{ id: 'oled', n: 1 }] })).some(x => /^reg/.test(x)));
assert(ids(mk({ power: 'a4', parts: [{ id: 'mg996', n: 2 }] })).includes('thin')); assert(!ids(mk({ power: 'a4', parts: [{ id: 'sg90', n: 2 }] })).includes('thin'));
assert.equal(R.loss(1000, 28, 0.2).toFixed(4), '0.0852'); assert.equal(R.loss(3000, 22, 0.2).toFixed(4), '0.0636');
assert(ids(mk({ power: 'li1', wifi: false, parts: [{ id: 'button', n: 1 }] })).includes('sleepy')); assert(!ids(mk({ power: 'li2', wifi: false, parts: [{ id: 'button', n: 1 }] })).includes('sleepy'));
assert(one('button', 'pin', 37, E).includes('hidden')); assert(one('button', 'pin', 48).includes('rgb')); assert(!R.BOARDS.s3.good.some(p => R.BOARDS.s3.rgb.includes(p)));
assert(/one power source at a time/.test(S.build(real).code));
assert(ids(mk({ parts: [{ id: 'oled242', n: 1 }] })).includes('spi'));
// every part says where its numbers come from
for (const id of [...Object.keys(R.PARTS), 'board']) { const s = R.SOURCES[id]; assert(s && 'mtsg'.includes(s[0]) && (s[1].startsWith('https://') || (s[0] === 'g' && !s[1])), id); for (const l of ['en', 'bn']) assert(W[l].from[s[0]]); }
// the 3D bench: right number of pins, wires end exactly on the pin they name, parts do not stand in each other
const D3 = require('./bench3d.js');
const bench = d => {
  const x = D3.scene(d, {}), name = o => o.p; assert(x.fixed.length % 27 === 0 && x.fixed.every(Number.isFinite)); for (const m of x.moves) assert(m.v.length && m.v.every(Number.isFinite));
  const set = R.wires(d).filter(w => d.pins[w.key] != null), c = x.cables.filter(w => w.wire); assert.equal(c.length, set.length, 'one wire for each pin');
  for (const w of c) assert(x.pins[d.pins[w.wire]].some(q => q.at === w.to), w.wire + ' ends on its pin');
  const p = x.items.filter(o => o.size); for (let i = 0; i < p.length; i++) for (let j = 0; j < i; j++) assert(Math.sign(p[i].at[0]) !== Math.sign(p[j].at[0]) || Math.abs(p[i].at[1] - p[j].at[1]) >= (p[i].size[1] + p[j].size[1]) / 2 - .01 || Math.abs(p[i].at[0] - p[j].at[0]) >= (p[i].size[0] + p[j].size[0]) / 2 - .01, 'parts overlap');
  // from every side, on a phone and on a wide screen, nothing is cut off
  for (const a of [.8, 1.9]) for (const turn of [-.55, 1, 2.6, 4.4]) for (const tilt of [.12, .85, 1.5]) {
    const { far, at, eye } = D3.stand(x, turn, tilt, a, 1), V = D3.mul(D3.lens(a, 4, far * 4), D3.look(eye, at, [0, 0, 1]));
    for (let i = 0; i < x.fixed.length; i += 27 * 7) { const [p, q, r] = x.fixed.slice(i, i + 3), w = V[3] * p + V[7] * q + V[11] * r + V[15]; assert(w > 0 && Math.abs(V[0] * p + V[4] * q + V[8] * r + V[12]) < w && Math.abs(V[1] * p + V[5] * q + V[9] * r + V[13]) < w, 'cut off'); }
  }
  return x;
};
for (const b in R.BOARDS) { const H = D3.HEAD[b], gp = [...H.a, ...H.b].filter(Number.isInteger); assert.equal(new Set(gp).size, gp.length, b); for (const p of gp) assert(R.BOARDS[b].pins.includes(p), b + ' has no GPIO ' + p); for (const p of R.BOARDS[b].good) assert(gp.includes(p), b + ' GPIO ' + p + ' is not on the header'); }
for (const id in R.PARTS) assert(D3.SIZE[id], id); assert.equal(bench(real).items.filter(o => o.size).length, 4);
// 3000 made-up robots: the page's own choice of pins never makes a mistake
const PIN = ['nosuch', 'flash', 'twice', 'inonly', 'noadc', 'adc2', 'strap', 'psram', 'usbpin', 'uart', 'nopull', 'hidden', 'rgb'];
let s = 7; const rnd = n => (s = s * 48271 % 2147483647) % n; let full = 0;
for (let i = 0; i < 3000; i++) {
  const parts = Object.keys(R.PARTS).filter(() => rnd(i % 2 ? 9 : 25) === 0).map(id => ({ id, n: 1 + rnd(3) }));
  const d = mk({ board: Object.keys(R.BOARDS)[rnd(3)], power: Object.keys(R.POWER)[rnd(6)], wifi: !!rnd(2), motorsFrom: ['own', 'two', 'board'][rnd(3)], power2: Object.keys(R.POWER)[rnd(6)], parts }), r = R.check(d);
  const wrong = r.notes.filter(n => PIN.includes(n.id) && !(n.id === 'nopull')); assert.deepEqual(wrong, [], JSON.stringify(d));
  if (r.notes.some(n => n.id === 'nopin')) full++;
  for (const x of r.rails) assert(x.need[0] <= x.need[1] && x.need[1] <= x.need[2]);
  const complete = !r.notes.some(n => n.id === 'nopin'), sk = S.build(d);
  assert.equal(!!sk, complete && parts.some(p => !['tt', 'n20', 'sg90x'].includes(p.id)), 'a program exactly when every wire has a pin');
  if (i % 10 === 0) bench(d);
  if (sk) for (const w of R.wires(d)) assert(new RegExp('\\b' + d.pins[w.key] + '\\b').test(sk.code), w.key + ' is in the program');
  assert(R.list(d).filter(x => x.colour === 'signal' && /^GPIO/.test(x.to)).length >= Object.values(d.pins).filter(v => v != null).length - 0);
}
assert(full > 0 && full < 2700, String(full));
// the board tables hold together
for (const b of Object.values(R.BOARDS)) for (const p of b.good) { assert(b.pins.includes(p)); for (const k of ['flash', 'maybe', 'strap', 'usb', 'uart', 'inOnly']) assert(!b[k].includes(p), b.name + ' ' + p + ' ' + k); }
// safety notes: each one comes when it must, and stays away when it must not
{
  const has = (o, id) => ids(mk(o)).includes(id), one = (id, n = 1) => [{ id, n }];
  assert(has({ power: 'li1', parts: one('oled') }, 'fuse')); assert(has({ power: 'a4', parts: one('oled') }, 'fuse')); assert(!has({ power: 'usb', parts: one('oled') }, 'fuse')); assert(!has({ power: 'a2', parts: one('oled') }, 'fuse'));
  assert(has({ power: 'li2', parts: one('oled') }, 'adjust')); assert(!has({ power: 'li1', parts: one('oled') }, 'adjust'));
  assert(has({ power: 'a2', motorsFrom: 'two', power2: 'li2', parts: one('sg90') }, 'adjust'), 'the second supply counts too');
  for (const id of ['sg90', 'relay']) assert(has({ parts: one(id) }, 'start'), id); assert(!has({ parts: one('oled') }, 'start'));
  assert(ids(own).includes('diode')); assert(!has({ parts: one('sg90') }, 'diode'));
  assert(has({ parts: one('gas') }, 'gas')); assert(!has({ parts: one('oled') }, 'gas'));
  for (let i = 0; i < 500; i++) { const r = R.check(mk({ power: Object.keys(R.POWER)[rnd(6)], parts: one('mg996', 1 + rnd(6)) })); for (const n of r.notes) if (n.id === 'fuse') assert(n.need < n.have, 'a fuse that fits exists'); }
  for (const id in R.WHY) { assert(/^https:\/\//.test(R.WHY[id]), id); assert(W.en.n[id], id); }
  const c = S.build(mk({ parts: one('tb6612') })).code; assert(c.indexOf('digitalWrite(') < c.indexOf('Serial.begin'), 'motors stand still before anything else');
}
// both languages: same sentences, same blanks
const code = require('fs').readFileSync(__dirname + '/check.js', 'utf8'), said = [...code.matchAll(/say\([^,]+, '(\w+)'/g)].map(m => m[1]);
for (const id of said) for (const l of ['en', 'bn']) assert(W[l].n[id] && W[l].n[id].length === 2, l + ' ' + id);
const blanks = x => (x.join(' ').match(/\{\w+\}/g) || []).sort().join();
for (const id in W.en.n) assert.equal(blanks(W.en.n[id]), blanks(W.bn.n[id]), id);
assert.deepEqual(Object.keys(W.en).sort(), Object.keys(W.bn).sort());
const same = (a, b, at) => { assert.deepEqual(Object.keys(a).sort(), Object.keys(b).sort(), at); for (const k in a) if (typeof a[k] === 'string') assert.equal((a[k].match(/\{\w+\}/g) || []).sort().join(), (b[k].match(/\{\w+\}/g) || []).sort().join(), at + '.' + k); else same(a[k], b[k], at + '.' + k); };
same(W.en.run, W.bn.run, 'run'); same(W.en.join, W.bn.join, 'join'); same(W.en.to, W.bn.to, 'to');
for (const m of require('fs').readFileSync(__dirname + '/board.js', 'utf8').matchAll(/say\('(\w+)'/g)) assert(W.en.run.says[m[1]], 'no sentence for ' + m[1]);
// the shelf: every board loads, wears safe names, has its picture, and can be put into a robot without breaking the check
{
  const fs = require('fs'), shelf = JSON.parse(fs.readFileSync(__dirname + '/shelf.json', 'utf8')), RR = require('./check.js'), known = id => Object.prototype.hasOwnProperty.call(RR.PARTS, id), ids = new Set(), KINDS = Object.keys(W.en.shelf.k); assert(shelf.length > 1200);
  for (const r of shelf) { assert('mnkzcs'.includes(r.q), r.id); assert(r.m.length === 3 && r.m[0] >= 0 && r.m[0] <= r.m[1] && r.m[1] <= r.m[2] && r.m[2] <= 5000, r.n + r.m); assert((r.q === 'm') === !!r.w, r.n); if (r.q === 'z') assert(r.m[2] <= 1, r.n); }
  { const ma = n => shelf.find(r => r.n.includes(n)).m[2]; assert.equal(ma('24 NeoPixel Ring'), 1440); assert.equal(ma('SIM800L'), 2000); assert(ma('Super Flux LED') > 20); assert(ma('INA219') < 10); assert(ma('AirLift Breakout') >= 250); }
  for (const r of shelf) {
    assert(/^[af]\w{1,12}$/.test(r.id) && !ids.has(r.id), r.id); ids.add(r.id); assert(r.n.length > 1 && r.n.length < 90 && !/[<>{}]/.test(r.n), r.n); assert(KINDS.includes(r.g), r.id + r.g); assert(!r.u || /^https?:\/\/[^\s"'<>]+$/.test(r.u), r.u); assert(r.s.every(x => x > 1 && x < 400), r.id); assert(r.m.length === 3 && r.m[0] <= r.m[1] && r.m[1] <= r.m[2], r.id); assert(fs.statSync(__dirname + '/shelf/' + r.id + '.webp').size > 100);
    for (const a of r.a || []) assert(/^0x[\da-f]{2}$/i.test(a), r.id + a);
    const P = RR.addShelf(r); assert.equal(P, RR.PARTS[r.id]); for (const role of Object.keys(P.pins).concat(P.ask.map(x => x[0]))) assert(/^[a-z0-9]+$/.test(role), r.id + ' ' + role);
    const use = Object.fromEntries(P.ask.slice(0, 2).map((x, i) => [x[0], 'io'[i]])), d = RR.clean({ board: ['esp32', 's3', 'c3'][ids.size % 3], power: 'a4', motorsFrom: 'own', wifi: true, parts: [{ id: r.id, n: 1, use }], pins: {} }, known); d.pins = RR.choose(d); const c = RR.check(d);
    for (const n of c.notes) assert(W.en.n[n.id], n.id); assert(c.rails[0].need.every(Number.isFinite), r.id); assert(RR.list(d).length > 1); const again = RR.clean(JSON.parse(JSON.stringify(d)), known); assert.deepEqual(again.parts, d.parts, r.id);
  }
}
// the skill for AIs: the ZIP holds the very files of the page, and its program tells right from wrong
{
  const { files, unzip } = require('./make-skill.js'), { spawnSync } = require('child_process'), fs = require('fs'), in_ = unzip(fs.readFileSync(__dirname + '/robotready-skill.zip')); assert.deepEqual(in_, files().map(([n, t]) => ['robotready/' + n, t]), 'old ZIP: run node make-skill.js'); assert(!/@(POWER|PARTS)@/.test(in_[0][1]));
  const go = (a, input) => spawnSync(process.execPath, [__dirname + '/skill/robotready.js', ...a], { input: input && JSON.stringify(input), encoding: 'utf8' }), bot = { board: 's3', power: 'a4', motorsFrom: 'own', wifi: true, parts: [{ id: 'sg90', n: 2 }, { id: 'oled', n: 1 }], pins: { '0.1.signal': 9 } };
  let r = go(['check', '-'], bot); assert.equal(r.status, 0, r.stderr); assert(/GPIO 9/.test(r.stdout) && /no proof/.test(r.stdout)); const l = JSON.parse(decodeURIComponent(/RobotReady\/#(\S+)/.exec(r.stdout)[1])); assert.equal(l.pins['0.1.signal'], 9); assert.deepEqual(l.pins, JSON.parse(go(['pins', '-'], bot).stdout).pins);
  assert.equal(go(['check', '-'], { board: 'esp32', power: 'usb', motorsFrom: 'board', parts: [{ id: 'tt', n: 2 }] }).status, 1); assert(/void setup\(\)/.test(go(['program', '-'], bot).stdout)); assert(/bmp280/i.test(go(['parts', 'bmp280']).stdout));
  for (const b of [{ board: 'uno', power: 'a4', parts: [] }, { board: 's3', power: 'a4', parts: [{ id: 'nothing' }] }, { board: 's3', power: 'a4', parts: [{ id: 'sg90', n: 99 }] }, { board: 's3', power: 'a4', parts: [{ id: 'sg90', n: 1 }], pins: { '7.0.signal': 3 } }, { a: 1 }, 5]) { r = go(['check', '-'], b); assert.equal(r.status, 2, JSON.stringify(b)); assert(r.stderr.length > 10); }
}
{ const sw = require('fs').readFileSync(__dirname + '/sw.js', 'utf8'), page = require('fs').readFileSync(__dirname + '/index.html', 'utf8'); for (const m of page.matchAll(/<script src="([^"]+)"/g)) assert(sw.includes("'" + m[1] + "'"), m[1] + ' is not kept for use without internet'); }
console.log('ALL ROBOTREADY TESTS PASSED');
