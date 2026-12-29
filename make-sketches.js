// node make-sketches.js <folder> : writes test programs for every board, so that CI can compile them for real.
const fs = require('fs'), path = require('path'), R = require('./check.js'), S = require('./sketch.js');
const out = process.argv[2] || 'sketches';
const SETS = { talk: ['oled', 'mic', 'button'], sound: ['amp', 'led', 'buzzer', 'line'], move: ['sg90', 'mg996', 'sonar', 'mpu'], drive: ['tb6612', 'tt', 'tof'], heavy: ['l298', 'tt', 'button'], own: ['relay', 'own'] };
for (const board of Object.keys(R.BOARDS)) for (const set of Object.keys(SETS)) {
  const d = { board, power: 'a4', power2: 'a4', motorsFrom: 'own', wifi: false, pins: {}, parts: SETS[set].map(id => id === 'own' ? { id, n: 1, name: 'Pump "A" */', ma: [0, 1, 2], out: 1, in: 1, motor: true } : { id, n: 1 }) };
  d.pins = R.choose(d);
  const x = S.build(d);
  if (!x) throw Error(board + ' ' + set + ': no free pin');
const name = board + '_' + set, dir = path.join(out, board, name); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, name + '.ino'), x.code); // every step is compiled, whichever STEP is chosen
}
