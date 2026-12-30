// node make-sketches.js <folder> : writes test programs for every board, so that CI can compile them for real.
const fs = require('fs'), path = require('path'), R = require('./check.js'), S = require('./sketch.js');
const out = process.argv[2] || 'sketches';
const SETS = { talk: ['oled', 'mic', 'button'], sound: ['amp', 'led', 'buzzer', 'line'], move: ['sg90', 'mg996', 'sonar', 'mpu'], drive: ['tb6612', 'tt', 'tof'], heavy: ['l298', 'tt', 'button'], own: ['relay', 'own'], turn: ['stepper', 'fs90r', 'touch', 'dht22'], small: ['drv8833', 'n20', 'dht11', 'pir'], look: ['stick', 'pot', 'knob'], count: ['hx711', 'gps', 'limit'], shine: ['matrix', 'lamp', 'rgb'], hear: ['ics43434', 'max9814', 'ld2410'] };
for (const board of Object.keys(R.BOARDS)) for (const set of Object.keys(SETS)) {
  const d = { board, power: 'a4', power2: 'a4', motorsFrom: 'own', wifi: false, pins: {}, parts: SETS[set].map(id => id === 'own' ? { id, n: 1, name: 'Pump "A" */', ma: [0, 1, 2], out: 1, in: 1, motor: true } : { id, n: 1 }) };
  d.pins = R.choose(d);
  const x = S.build(d);
  if (!x) throw Error(board + ' ' + set + ': no free pin');
  const name = board + '_' + set, dir = path.join(out, board, name); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, name + '.ino'), x.code); // every step is compiled, whichever STEP is chosen
}
// The sizes the page (cc.js) reckons with, asked of the real compiler for each chip: it does not compile when one is wrong.
const SIZES = `struct Loose { uint8_t a; int b; uint8_t c; double d; }; struct Late { char a; int64_t b; char c; }; struct Small { uint8_t a; int16_t b; uint8_t c; }; struct Bool { bool a; float b; bool c; };
static_assert(sizeof(Loose) == 24 && sizeof(Late) == 24 && sizeof(Small) == 6 && sizeof(Bool) == 12, "struct");
static_assert(sizeof(int) == 4 && sizeof(long) == 4 && sizeof(size_t) == 4 && sizeof(void*) == 4 && sizeof(double) == 8 && sizeof(long long) == 8, "numbers");
static_assert((char)200 > 0, "char has no sign");
void setup() {}
void loop() {}
`;
for (const board of Object.keys(R.BOARDS)) { const name = board + '_sizes', dir = path.join(out, board, name); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, name + '.ino'), SIZES); }
// The page says it understands these programs like the real compiler does: so the real one must take them too (only those that need no extra library).
const P = require('./programs.js'), /* not ble: BLEDevice.h is gone since core 4 */ CORE = ['blink', 'irq', 'klass', 'strings', 'ticker', 'webserver', 'eeprom', 'tb', 'vec', 'task', 'sleep', 'misc', 'inherit', 'fsm', 'espnow', 'sscan', 'remote', 'menu', 'files', 'udp', 'bits', 'funcs', 'cam'].concat(process.argv[3] === 'libs' ? ['async', 'fast', 'mix', 'tft'] : []);
for (const k of CORE) {
  const d = { board: 's3', power: 'a4', power2: 'a4', motorsFrom: 'own', wifi: true, pins: {}, parts: P[k][0].map(x => typeof x === 'string' ? { id: x, n: 1 } : x) }; d.pins = R.choose(d);
  const code = P[k][1].replace(/@(\d?)(\w+)/g, (_, i, r) => d.pins[(i || 0) + '.0.' + r] ?? Object.entries(d.pins).find(([q]) => q.startsWith((i || 0) + '.0.'))[1]), name = 's3_prog_' + k, dir = path.join(out, 's3', name); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, name + '.ino'), code);
}
// The newer programs (web sockets, camera page, sound) and the example that listens to a voice
const LIVE = require('./live-programs.js'), PARTS = { fft: ['ics43434'], encoder: ['knob'], vox: ['vox'] };
for (const [k, code] of [['ear', S.ear], ['mood', S.mood]].concat(Object.entries(LIVE)).filter(([k]) => ['ear', 'mood', 'cam', 'plain'].includes(k) || process.argv[3] === 'libs' && k !== 'vox')) { // the voice module's library is not in the Arduino list
  const d = { board: 's3', power: 'a4', power2: 'a4', motorsFrom: 'own', wifi: true, pins: {}, parts: (k === 'mood' ? ['max30102', 'gsr', 'ics43434'] : k === 'ear' ? ['ics43434'] : PARTS[k] || []).map(id => ({ id, n: 1 })) }; d.pins = R.choose(d);
  let text = typeof code === 'function' ? code(d) : code; if (text.code) text = text.code; text = text.replace(/@(\w+)/g, (m, r) => d.pins['0.0.' + r] ?? m); if (/@(sck|ws|sd|clk|dt)\b/.test(text)) throw Error(k + ': a pin is missing');
  const name = 's3_live_' + k, dir = path.join(out, 's3', name); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, name + '.ino'), text);
}
