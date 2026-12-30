// Writes an Arduino program that tests the robot one part at a time. Only the ESP32 core
// (3.1 or newer) is needed, no other library. compile.yml compiles its output for real.
(function (root) {
  'use strict';
  const RR = typeof module !== 'undefined' ? require('./check.js') : root.RR;
  const plain = s => String(s).replace(/[^\x20-\x7e]/g, '?').replace(/["\\/*?]/g, ' ').trim().slice(0, 40) || 'part';
  function build(d, step = 1) {
    if (RR.wires(d).some(w => d.pins[w.key] == null || d.pins[w.key] === '')) return null;
    const steps = [], still = [], need = new Set();
    d.parts.forEach((p, i) => {
      const P = RR.part(p), units = P.chain ? 1 : p.n, base = plain(P.name.replace(/ \(.*\)/, ''));
      for (let u = 0; u < units; u++) {
        const g = role => d.pins[i + '.' + u + '.' + role], name = units > 1 ? base + ' ' + (u + 1) : base;
        const add = (say, setup, loop, motor) => steps.push({ key: i + '.' + u, name, say, setup, loop, motor: !!motor });
        if (p.id === 'sg90' || p.id === 'mg996' || P.sim === 'servo') add('The arm turns a little to both sides.', [`ledcAttach(${g('signal')}, 50, 14);`], [`servoTo(${g('signal')}, 75); delay(800);`, `servoTo(${g('signal')}, 105); delay(800);`], 1), need.add('servo');
        else if (P.sim === 'spin') add('It turns one way, stops, turns the other way, stops. Still creeping at the stop? Turn its small screw.', [`ledcAttach(${g('signal')}, 50, 14);`], [`servoTo(${g('signal')}, 130); delay(1000);`, `servoTo(${g('signal')}, 95); delay(1000);`, `servoTo(${g('signal')}, 60); delay(1000);`, `servoTo(${g('signal')}, 95); delay(1000);`], 1), need.add('servo');
        else if (P.sim === 'step4') { const q = Object.keys(P.pins).map(g); for (const v of q) still.push(v); add('The shaft turns a quarter one way, then back.', [], [`stepper(${q}, 1024); delay(500);`, `stepper(${q}, -1024); delay(500);`], 1); need.add('stepper'); }
        else if (P.sim === 'bridge2') { const q = Object.keys(P.pins).map(g); for (const v of q) still.push(v); add('Motor A forward and back, then motor B. Wheels off the table!', [], [`motor2(${q[0]}, ${q[1]});`, `motor2(${q[2]}, ${q[3]});`], 1); need.add('motor2'); }
        else if (P.sim === 'sense' || P.sim === 'press') { const k = Object.keys(P.pins)[0], only = RR.BOARDS[d.board].inOnly.includes(g(k)); add(P.say, [`pinMode(${g(k)}, ${P.pull && !only ? 'INPUT_PULLUP' : 'INPUT'});`], [`Serial.println(digitalRead(${g(k)}) == ${P.low || P.pull ? 'LOW' : 'HIGH'} ? "yes" : "-"); delay(200);`]); }
        else if ((P.sim === 'level' || P.sim === 'skin') && P.say) add(P.say, [], [`Serial.println(analogRead(${g(Object.keys(P.pins)[0])})); delay(200);`]);
        else if (P.sim === 'amic') add(P.say, [], [`ear(${g('out')});`]), need.add('ear');
        else if (P.sim === 'stick') add(P.say, [`pinMode(${g('sw')}, INPUT_PULLUP);`], [`Serial.printf("x %d  y %d  %s\\n", analogRead(${g('x')}), analogRead(${g('y')}), digitalRead(${g('sw')}) == LOW ? "pressed" : "-"); delay(200);`]);
        else if (P.sim === 'knob') add(P.say, ['clk', 'dt', 'sw'].map(r => `pinMode(${g(r)}, INPUT_PULLUP);`), ['static int last = HIGH, place = 0;', `int now = digitalRead(${g('clk')});`, `if (now != last && now == LOW) { place += digitalRead(${g('dt')}) == HIGH ? 1 : -1; Serial.printf("place %d\\n", place); }`, 'last = now;', `if (digitalRead(${g('sw')}) == LOW) { Serial.println("pressed"); delay(200); }`, 'delay(1);']);
        else if (P.sim === 'dht') add(P.say, [], [`dht(${g('data')}, ${P.dht}); delay(2500);`]), need.add('dht');
        else if (P.sim === 'scale') add(P.say, [`pinMode(${g('dt')}, INPUT);`, `pinMode(${g('sck')}, OUTPUT); digitalWrite(${g('sck')}, LOW);`], [`scale(${g('dt')}, ${g('sck')}); delay(300);`]), need.add('scale');
        else if (P.sim === 'gps') add(P.say, [`Serial1.begin(9600, SERIAL_8N1, ${g('tx')}, ${g('rx')});  // listen on the first pin, speak on the second`], ['while (Serial1.available()) Serial.write(Serial1.read());', 'delay(10);']);
        else if (P.sim === 'matrix') { const q = [g('din'), g('cs'), g('clk')]; add(P.say, [...q.map(v => `pinMode(${v}, OUTPUT);`), `digitalWrite(${q[1]}, HIGH);`, ...['15, 0', '9, 0', '10, 2', '11, 7', '12, 1'].map(v => `field(${q}, ${v});`)], [`for (int line = 0; line < 8; line++) {`, `  for (int row = 1; row <= 8; row++) field(${q}, row, 0x80 >> line);`, '  delay(150);', '}']); need.add('field'); }
        else if (P.sim === 'tft') { const q = ['sck', 'mosi', 'dc', 'cs'].map(g), [w] = P.px; add(P.say, [...['sck', 'mosi', 'dc', 'cs', 'rst'].map(r => `pinMode(${g(r)}, OUTPUT);`), `digitalWrite(${q[3]}, HIGH); digitalWrite(${q[0]}, LOW);`, `digitalWrite(${g('rst')}, LOW); delay(20); digitalWrite(${g('rst')}, HIGH); delay(150);`, `tell(${q}, 0x11, false); delay(120);`, `tell(${q}, 0x3A, false); tell(${q}, 0x55, true);`, ...(P.chip === 'st7789' ? [`tell(${q}, 0x21, false);`] : []), `tell(${q}, 0x29, false);`], ['0xF800', '0x07E0', '0x001F'].map(c => `paint(${q}, ${w}, 40, ${c}); delay(500);`)); need.add('tft'); }
        else if (P.sim === 'switch' && P.say) { const v = g(Object.keys(P.pins)[0]); add(P.say, [`pinMode(${v}, OUTPUT);`], [`digitalWrite(${v}, HIGH); delay(1000);`, `digitalWrite(${v}, LOW); delay(1000);`]); }
        else if (P.sim === 'rgb') add(P.say, [], ['r', 'g', 'b'].map(r => `analogWrite(${g(r)}, 80); delay(600); analogWrite(${g(r)}, 0);`));
        else if (p.id === 'tb6612' || p.id === 'l298') {
          const [a, b, x, c, e, y] = Object.keys(P.pins).map(g);
          const all = [a, b, x, c, e, y];
          for (const v of all) still.push(v);
          add('Motor A forward and back, then motor B. Wheels off the table!', [], [`motor(${a}, ${b}, ${x});`, `motor(${c}, ${e}, ${y});`], 1); need.add('motor');
        } else if (P.addr || P.pins.sda) { add(P.addr ? 'The list must show ' + P.addr + (P.addrs && P.addrs.length > 1 ? ' (or another of its addresses)' : '') + '.' : 'The list must show one address more than without it.', [`Wire.begin(${g('sda')}, ${g('scl')});`], ['scan(); delay(3000);']); need.add('i2c'); }
        else if (p.id === 'mic' || P.sim === 'mic') add('Speak: the number must jump.', [`sound.setPins(${g('sck')}, ${g('ws')}, -1, ${g('sd')});`, 'if (!sound.begin(I2S_MODE_STD, 16000, I2S_DATA_BIT_WIDTH_32BIT, I2S_SLOT_MODE_STEREO)) Serial.println("I2S did not start");'], ['listen();']), need.add('mic');
        else if (p.id === 'amp') add('A soft beep every second.', [`sound.setPins(${g('bclk')}, ${g('lrc')}, ${g('din')});`, 'if (!sound.begin(I2S_MODE_STD, 16000, I2S_DATA_BIT_WIDTH_16BIT, I2S_SLOT_MODE_STEREO)) Serial.println("I2S did not start");'], ['beep(); delay(1000);']), need.add('amp');
        else if (p.id === 'sonar') add('Move your hand: the number changes.', [`pinMode(${g('trig')}, OUTPUT);`, `pinMode(${g('echo')}, INPUT);`], [`digitalWrite(${g('trig')}, LOW); delayMicroseconds(2);`, `digitalWrite(${g('trig')}, HIGH); delayMicroseconds(10); digitalWrite(${g('trig')}, LOW);`, `unsigned long us = pulseIn(${g('echo')}, HIGH, 30000);`, 'if (us == 0) Serial.println("no echo"); else Serial.printf("%lu cm\\n", us / 58);', 'delay(300);']);
        else if (p.id === 'line') add('White and black must give different numbers.', [], [`Serial.println(analogRead(${g('out')})); delay(200);`]);
        else if (p.id === 'led') add('The first LED turns red, green, blue.', [], ['30, 0, 0', '0, 30, 0', '0, 0, 30'].map(c => `rgbLedWrite(${g('data')}, ${c}); delay(600);`));
        else if (p.id === 'buzzer') add('A short beep every second.', [], [`tone(${g('io')}, 1000, 150); delay(1000);`]);
        else if (p.id === 'relay') add('It clicks every two seconds. Connect nothing to its screws yet.', [`pinMode(${g('in')}, OUTPUT);`], [`digitalWrite(${g('in')}, HIGH); delay(2000);`, `digitalWrite(${g('in')}, LOW); delay(2000);`], 1);
        else if (p.id === 'button') { const only = RR.BOARDS[d.board].inOnly.includes(g('pin')); add('Press: it says pressed.', [`pinMode(${g('pin')}, ${only ? 'INPUT' : 'INPUT_PULLUP'});`], [`Serial.println(digitalRead(${g('pin')}) == LOW ? "pressed" : "-"); delay(200);`]); }
        else if ((P.own || (P.shelf && p.use)) && RR.wires({ parts: [p] }).length) add('Your own part: outputs blink, inputs are printed.', Object.keys(P.pins).map(k => `pinMode(${g(k)}, ${P.pins[k] === 'o' ? 'OUTPUT' : 'INPUT'});`), Object.keys(P.pins).map(k => P.pins[k] === 'o' ? `digitalWrite(${g(k)}, HIGH); delay(500); digitalWrite(${g(k)}, LOW); delay(500);` : `Serial.printf("${k.toUpperCase()}: %d\\n", digitalRead(${g(k)}));`).concat('delay(200);'), P.motor);
      }
    });
    steps.sort((a, b) => a.motor - b.motor); // whatever moves comes last
    const H = {
      ear: 'void ear(int pin) {  // how far the sound swings in a tenth of a second\n  int low = 4095, high = 0;\n  for (unsigned long t = millis(); millis() - t < 100;) { int v = analogRead(pin); low = min(low, v); high = max(high, v); }\n  Serial.println(high - low);\n}',
      motor2: 'void motor2(int in1, int in2) {  // half speed: forward, stop, back, stop\n  analogWrite(in1, 130); delay(1000); analogWrite(in1, 0); delay(700);\n  analogWrite(in2, 130); delay(1000); analogWrite(in2, 0); delay(700);\n}',
      stepper: 'void stepper(int a, int b, int c, int d, int steps) {  // 4096 half steps are one turn\n  static const uint8_t order[8] = {1, 3, 2, 6, 4, 12, 8, 9};\n  static int at = 0;\n  for (int i = 0; i < abs(steps); i++) {\n    at = (at + (steps > 0 ? 1 : 7)) % 8;\n    digitalWrite(a, order[at] & 1); digitalWrite(b, order[at] & 2 ? HIGH : LOW);\n    digitalWrite(c, order[at] & 4 ? HIGH : LOW); digitalWrite(d, order[at] & 8 ? HIGH : LOW);\n    delay(2);\n  }\n  digitalWrite(a, LOW); digitalWrite(b, LOW); digitalWrite(c, LOW); digitalWrite(d, LOW);  // rest, stay cool\n}',
      dht: 'void dht(int pin, int model) {  // 40 bits: a long pulse is a 1, a short one a 0\n  uint8_t b[5] = {0};\n  pinMode(pin, OUTPUT); digitalWrite(pin, LOW); delay(20);\n  pinMode(pin, INPUT_PULLUP); delayMicroseconds(10);\n  if (pulseIn(pin, HIGH, 2000) == 0) { Serial.println("no answer"); return; }\n  for (int i = 0; i < 40; i++) b[i / 8] = b[i / 8] * 2 + (pulseIn(pin, HIGH, 1000) > 45 ? 1 : 0);\n  if (((b[0] + b[1] + b[2] + b[3]) & 255) != b[4]) { Serial.println("broken answer, trying again"); return; }\n  if (model == 11) Serial.printf("%d C, %d %%\\n", b[2], b[0]);\n  else Serial.printf("%.1f C, %.1f %%\\n", (b[2] & 127) * 25.6 + b[3] / 10.0, b[0] * 25.6 + b[1] / 10.0);\n}',
      scale: 'void scale(int dt, int sck) {  // 24 bits, the highest first, and one more pulse\n  for (int i = 0; digitalRead(dt) == HIGH; i++) { if (i > 1000) { Serial.println("no answer"); return; } delay(1); }\n  uint32_t v = 0;\n  for (int i = 0; i < 25; i++) {\n    digitalWrite(sck, HIGH); delayMicroseconds(1);\n    if (i < 24) v = v << 1 | digitalRead(dt);\n    digitalWrite(sck, LOW); delayMicroseconds(1);\n  }\n  Serial.println((int32_t)(v << 8) >> 8);\n}',
      tft: 'void tell(int sck, int mosi, int dc, int cs, int what, bool isData) {\n  digitalWrite(dc, isData); digitalWrite(cs, LOW); shiftOut(mosi, sck, MSBFIRST, what); digitalWrite(cs, HIGH);\n}\nvoid paint(int sck, int mosi, int dc, int cs, int wide, int high, int colour) {\n  tell(sck, mosi, dc, cs, 0x2A, false); for (int i = 0; i < 4; i++) tell(sck, mosi, dc, cs, i == 3 ? wide - 1 : 0, true);\n  tell(sck, mosi, dc, cs, 0x2B, false); for (int i = 0; i < 4; i++) tell(sck, mosi, dc, cs, i == 3 ? high - 1 : 0, true);\n  tell(sck, mosi, dc, cs, 0x2C, false);\n  for (long i = 0; i < (long)wide * high; i++) { tell(sck, mosi, dc, cs, colour >> 8, true); tell(sck, mosi, dc, cs, colour & 255, true); }\n}',
      field: 'void field(int din, int cs, int clk, int where, int what) {\n  digitalWrite(cs, LOW); shiftOut(din, clk, MSBFIRST, where); shiftOut(din, clk, MSBFIRST, what); digitalWrite(cs, HIGH);\n}',
      servo: 'void servoTo(int pin, int angle) {  // 0 to 180 degrees = 0.5 to 2.4 ms of every 20 ms\n  ledcWrite(pin, (500 + angle * 1900L / 180) * 16384 / 20000);\n}',
      motor: 'void motor(int in1, int in2, int speedPin) {  // half speed: forward, stop, back, stop\n  for (int way = 0; way < 2; way++) {\n    digitalWrite(in1, way == 0); digitalWrite(in2, way == 1);\n    analogWrite(speedPin, 130); delay(1000);\n    analogWrite(speedPin, 0); delay(700);\n  }\n}',
      i2c: 'void scan() {\n  int found = 0;\n  for (int a = 8; a < 120; a++) {\n    Wire.beginTransmission(a);\n    if (Wire.endTransmission() == 0) { Serial.printf("found 0x%02X\\n", a); found++; }\n  }\n  if (!found) Serial.println("nothing found: look at SDA, SCL, power and ground");\n}',
      mic: 'void listen() {\n  static int32_t b[512];\n  size_t n = sound.readBytes((char *)b, sizeof(b)) / 4;\n  int32_t low = INT32_MAX, high = INT32_MIN;\n  for (size_t i = 0; i < n; i += 2) { int32_t v = b[i] >> 14; low = min(low, v); high = max(high, v); }\n  if (n) Serial.println(high - low); else Serial.println("no sound data");\n}',
      amp: 'void beep() {\n  static int16_t b[3200];  // 0.1 s, left and right\n  for (int i = 0; i < 1600; i++) b[2 * i] = b[2 * i + 1] = (i / 16) % 2 ? 1500 : -1500;\n  sound.write((uint8_t *)b, sizeof(b));\n}',
    };
    const L = ['// Made by RobotReady for ' + RR.BOARDS[d.board].name + '. Tests one part at a time.', '// Arduino IDE: choose your board, ESP32 core 3.1 or newer. Serial Monitor: 115200.', '// Before you plug in USB: take the supply\'s + wire off the board\'s 5V pin (one power source at a time).', '// Change STEP, upload, look. Go on only when the step works. Moving parts come last.', '//'];
    if (d.board !== 'esp32') L.splice(2, 0, '// Nothing in the Monitor? Tools > USB CDC On Boot > Enabled, then upload again.');
    steps.forEach((s, i) => L.push('//   ' + (i + 1) + '  ' + s.name + ': ' + s.say));
    L.push('', '#define STEP ' + step, '');
    if (need.has('i2c')) L.push('#include <Wire.h>');
    if (need.has('mic') || need.has('amp')) L.push('#include <ESP_I2S.h>', 'I2SClass sound;');
    L.push('');
    for (const k of Object.keys(H)) if (need.has(k)) L.push(H[k], '');
    L.push('void setup() {');
    if (still.length) L.push('  // first of all: motors stand still', ...still.map(v => `  pinMode(${v}, OUTPUT); digitalWrite(${v}, LOW);`));
    L.push('  Serial.begin(115200);', '  delay(1500);', '  Serial.println("RobotReady test, step " + String(STEP));');
    steps.forEach((s, i) => { if (s.setup.length) L.push('  if (STEP == ' + (i + 1) + ') {', ...s.setup.map(x => '    ' + x), '  }'); });
    L.push('}', '', 'void loop() {');
    steps.forEach((s, i) => L.push('  if (STEP == ' + (i + 1) + ') {  // ' + s.name, ...s.loop.map(x => '    ' + x), '  }'));
    L.push('}', '');
    return steps.length ? { code: L.join('\n'), steps: steps.map(s => s.name), says: Object.fromEntries(steps.map(s => [s.key, s.say])) } : null;
  }
  // An example for the ear: loudness, pitch and pace of a voice, and whether that is more or less than usual for this person. It does not know feelings.
  function ear(d) {
    const R = RR, k = (d.parts || []).findIndex(p => p.id === 'mic' || (R.PARTS[p.id] || {}).sim === 'mic'); if (k < 0) return ''; const g = n => d.pins[k + '.0.' + n]; if (['sck', 'ws', 'sd'].some(n => g(n) == null)) return '';
    return `// EAR: how does the voice sound? Loudness, pitch and pace of every sentence.
// It says only "more lively" or "quieter than usual for you". A microphone cannot read feelings.
#include <ESP_I2S.h>
I2SClass mic;
const int RATE = 16000, N = 1024, STEP = 512;
int32_t raw[STEP];
float s[N];
float hush = 1e9, usualLoud = 0, usualPitch = 0, usualPace = 0;
int heard = 0;
// one sentence
float sumDb = 0, sumHz = 0, sumHz2 = 0;
int frames = 0, voiced = 0, beats = 0, quiet = 0;
float low = 0, high = 0;
bool talking = false, up = false;

float pitch() {  // how alike is the sound to itself a little later? Between 80 and 400 Hz
  float e = 0;
  for (int i = 0; i < STEP; i++) e += s[i] * s[i];
  float best = 0;
  int at = 0;
  static float r[202];
  for (int lag = RATE / 400; lag <= RATE / 80; lag++) {
    float a = 0, b = 0;
    for (int i = 0; i < STEP; i += 2) { a += s[i] * s[i + lag]; b += s[i + lag] * s[i + lag]; }
    r[lag] = a * 2 / sqrtf(e * b * 2 + 1);
    if (r[lag] > best) { best = r[lag]; at = lag; }
  }
  if (best < 0.6) return 0;
  for (int lag = RATE / 400 + 1; lag < at; lag++)  // the first good hill, not a later one
    if (r[lag] > best * 0.9 && r[lag] >= r[lag - 1] && r[lag] >= r[lag + 1]) { at = lag; break; }
  return (float)RATE / at;
}

void sentence() {
  float sec = frames * (float)STEP / RATE;
  if (sec < 0.4 || voiced < 4) return;  // a knock, not a voice
  float db = sumDb / frames, hz = sumHz / voiced, swing = sqrtf(max(0.0f, sumHz2 / voiced - hz * hz)), pace = beats / sec;
  Serial.printf("%.1f s, %.0f dB, pitch %.0f Hz (+-%.0f), %.1f beats a second", sec, db, hz, swing, pace);
  if (heard >= 3) {
    float more = (db - usualLoud) / 4 + (hz / usualPitch - 1) * 6 + (pace / usualPace - 1) * 2;
    Serial.print(more > 1 ? " -> more lively than usual" : more < -1 ? " -> quieter than usual" : " -> as usual");
  } else Serial.print(" -> learning your voice");
  Serial.println();
  float w = heard < 3 ? 1.0 / (heard + 1) : 0.1;  // slowly learns what is usual
  usualLoud += (db - usualLoud) * w; usualPitch += (hz - usualPitch) * w; usualPace += (max(pace, 0.5f) - usualPace) * w;
  heard++;
}

void setup() {
  Serial.begin(115200);
  mic.setPins(${g('sck')}, ${g('ws')}, -1, ${g('sd')});
  if (!mic.begin(I2S_MODE_STD, RATE, I2S_DATA_BIT_WIDTH_32BIT, I2S_SLOT_MODE_MONO, I2S_STD_SLOT_LEFT)) Serial.println("no microphone");
  Serial.println("Talk to me.");
}

void loop() {
  if (mic.readBytes((char *)raw, sizeof(raw)) != sizeof(raw)) return;
  memmove(s, s + STEP, sizeof(float) * (N - STEP));
  float mean = 0, e = 0;
  for (int i = 0; i < STEP; i++) mean += (raw[i] >> 8) / (float)STEP;
  for (int i = 0; i < STEP; i++) { float v = (raw[i] >> 8) - mean; s[N - STEP + i] = v; e += v * v; }
  float loud = sqrtf(e / STEP) + 1;
  hush = loud < hush ? loud : hush * 1.0005;  // the quietest it has been, slowly forgotten
  bool on = loud > hush * 4;
  if (on && !talking) { talking = true; sumDb = sumHz = sumHz2 = 0; frames = voiced = beats = 0; low = high = loud; up = false; }
  if (!talking) return;
  quiet = on ? 0 : quiet + 1;
  if (on) {
    frames++; sumDb += 20 * log10f(loud);
    float hz = pitch();
    if (hz > 0) { voiced++; sumHz += hz; sumHz2 += hz * hz; }
  }
  // a beat: the loudness went well down and up again
  if (up) { high = max(high, loud); if (loud < high * 0.6) { up = false; low = loud; } }
  else { low = min(low, loud); if (loud > low * 1.6 && on) { up = true; high = loud; beats++; } }
  if (quiet * STEP > RATE * 6 / 10) { talking = false; quiet = 0; sentence(); }
}
`;
  }
  // The two voice numbers were fitted to 238 Bangla recordings of 20 speakers (SUBESCO, CC BY 4.0, zenodo.org/records/4526477), each against the speaker's own calm voice.
  const VOICE = { say: '0.45 + 1.9 * away(PITCH) + 1.45 * away(BRIGHT)', near: '3, 3, 1, 0.5, 0' };
  // The body numbers were fitted to the wrist watch records of 33 volunteers at rest and under stress (sums, arguing), PhysioNet wearable-device-dataset 1.0.1, ODC-BY 1.0, doi 10.13026/he0v-tf17.
  // The first calm minute turned out to be a bad measure (people are tense before it starts): the quietest time of the last ten minutes is a far better one. measure-body.js repeats it.
  const BODY = { both: '1.8 + 11.7 * (n - low) + 0.9 * wet', pulse: '-1 + 12.7 * (n - low)', skin: '2.4 + 0.7 * (around(1, 0, 6, 3) - lowest(1)) + 0.87 * wet' };
  // The feeling kit: pulse, skin and voice of one person against that person's own calm minute. It learns the words from the person, not from us.
  function mood(d) {
    const R = RR, where = f => (d.parts || []).findIndex(p => f((R.PARTS[p.id] || {}).sim, p.id)), g = (k, n) => d.pins[k + '.0.' + n], whole = (k, l) => k >= 0 && l.every(n => g(k, n) != null && g(k, n) !== '');
    const kp = where(s => s === 'pulse'), ks = where(s => s === 'skin'), km = where((s, id) => id === 'mic' || s === 'mic'), P = whole(kp, ['sda', 'scl']), S = whole(ks, ['sig']), V = whole(km, ['sck', 'ws', 'sd']); if (!P && !S) return '';
    const L = []; const put = (...x) => L.push(...x);
    put('// MOOD: how worked up are you, against your own quiet times? ' + [P && 'pulse', S && 'skin', V && 'voice'].filter(Boolean).join(', ') + '.',
      '// It cannot read a mind. A fast pulse can be joy, fear, anger or the stairs. So it asks YOU for the word:',
      '// type in the Serial monitor what you feel, for example  happy  and it remembers how your body looked just then.',
      '// calm = learn the calm again.  forget = forget all words.  Only for yourself or with a yes. Not a medical device.',
      ...(P ? ['#include <Wire.h>'] : []), ...(V ? ['#include <ESP_I2S.h>'] : []), '#include <Preferences.h>', 'Preferences store;', '',
      'enum { PULSE, SWING, SKIN, PITCH, TUNE, BRIGHT, PACE, LOUD, MANY };  // what is compared',
      'float now_[MANY], calm_[MANY];        // measured now, and in your calm minute',
      'bool fresh[MANY];                     // is there a value at the moment?',
      'struct Memory { char word[20]; float at[MANY]; bool had[MANY]; };', 'const int ROOM = 24;', 'Memory book[ROOM];', 'int pages = 0;', 'bool ready = false;', 'unsigned long begun = 0;', '',
      'float away(int k) { return fresh[k] ? now_[k] - calm_[k] : 0; }', '');
    if (P) put(`// ---- pulse: MAX30102. Two lamps, a hundred looks a second; the chip keeps the last 32`,
      'const int CHIP = 0x57;', 'float mid = 0, soft = 0, peak = 0, before = 0, before2 = 0;', 'float gaps[24];', 'int gapN = 0, odd = 0;', 'uint32_t looks = 0;', 'float lastBeat = 0;', 'bool above = false;', 'unsigned long beatAt = 0;',
      'void put(int where, int what) { Wire.beginTransmission(CHIP); Wire.write(where); Wire.write(what); Wire.endTransmission(); }',
      'int get(int where) { Wire.beginTransmission(CHIP); Wire.write(where); Wire.endTransmission(false); Wire.requestFrom(CHIP, 1); return Wire.read(); }',
      'void pulseBegin() {', '  put(0x09, 0x40); delay(20);          // start afresh', '  put(0x08, 0x10);                     // no averaging, the queue may turn over', '  put(0x0A, 0x27);                     // 100 a second, 18 bits', '  put(0x0C, 0x18); put(0x0D, 0x1F);    // the lamps: red and infrared, about 6 mA', '  put(0x04, 0); put(0x05, 0); put(0x06, 0);', '  put(0x09, 0x03);', '}',
      'void beat(float when) {', '  float gap = when - lastBeat; lastBeat = when;', '  if (gap < 0.3 || gap > 1.8) return;', '  if (gapN > 3) { float m = 0; for (int i = 1; i <= 3; i++) m += gaps[(gapN - i) % 24] / 3; if (fabsf(gap / m - 1) > 0.3) { if (++odd > 3) gapN = odd = 0; return; } odd = 0; }  // a finger that moved, or four times: a new pace', '  gaps[gapN++ % 24] = gap; beatAt = millis();', '}',
      'void look(uint32_t ir) {', '  looks++;', '  if (ir < 30000) { mid = 0; gapN = 0; return; }   // no finger', '  if (mid == 0) { mid = ir; soft = peak = 0; }', '  mid += (ir - mid) * 0.02;', '  soft += ((mid - ir) - soft) * 0.35;', '  peak *= 0.995;',
      '  if (above && before >= before2 && before > soft) {        // the top of a wave: where exactly between the looks?', '    float bend = before2 - 2 * before + soft, inside = bend < 0 ? 0.5 * (before2 - soft) / bend : 0;', '    beat((looks - 1 + inside) / 100.0); above = false;', '    peak += (before - peak) * 0.3;', '  }',
      '  if (!above && soft > peak * 0.6 + 40 && soft > before && looks / 100.0 - lastBeat > 0.3) above = true;', '  if (soft > peak * 1.5) peak = soft / 1.5;', '  before2 = before; before = soft;', '}',
      'void pulse() {', '  int waiting = (get(0x04) - get(0x06)) & 31;', '  while (waiting > 0) {', '    int n = min(waiting, 5); waiting -= n;', '    Wire.beginTransmission(CHIP); Wire.write(0x07); Wire.endTransmission(false); Wire.requestFrom(CHIP, n * 6);', '    for (int i = 0; i < n; i++) {', '      for (int k = 0; k < 3; k++) Wire.read();             // red, not needed here', '      uint32_t a = Wire.read(), b = Wire.read(), c = Wire.read(); look((a & 3) << 16 | b << 8 | c);', '    }', '  }',
      '  int n = min(gapN, 24); fresh[PULSE] = n >= 8 && millis() - beatAt < 4000; fresh[SWING] = fresh[PULSE] && n >= 16;', '  if (!fresh[PULSE]) return;', '  float sum = 0, turn = 0; for (int i = 0; i < n; i++) sum += gaps[i];', '  now_[PULSE] = logf(60 * n / sum);', '  for (int i = 1; i < n; i++) { float q = gaps[(gapN - i) % 24] - gaps[(gapN - i - 1 + 24) % 24]; turn += q * q; }', '  now_[SWING] = logf(sqrtf(turn / (n - 1)) * 1000 + 8);', '}', '');
    if (S) put('// ---- skin: sweat lets more current through. 2048 is the number without fingers: turn the little screw until it is near', `const int SKIN_PIN = ${g(ks, 'sig')}, OPEN = 2048;`, 'float damp = -1;', 'void skin() {', '  float x = 0; for (int i = 0; i < 16; i++) x += analogRead(SKIN_PIN) / 16.0;', '  float us = 100 * (OPEN - x) / (4096 + 2 * x);     // microsiemens', '  if (us < 0.3) { fresh[SKIN] = false; damp = -1; return; }', '  damp = damp < 0 ? us : damp + (us - damp) * 0.02;', '  now_[SKIN] = logf(damp); fresh[SKIN] = true;', '}', '');
    if (V) put('// ---- voice: the tune, the brightness and the pace of a sentence', 'I2SClass mic;', 'const int RATE = 16000, N = 1024, STEP = 512;', 'int32_t raw[STEP];', 'float s[N];', 'float hush = 1e9, sumDb, sumHz, sumHz2, sumTilt, low, high;', 'int frames, voiced, beats, quiet = 0, spoken = 0;', 'bool talking = false, up;', 'unsigned long saidAt = 0;', 'float voiceNow[MANY];', '',
      'float pitch() {  // how alike is the sound to itself a little later? Between 80 and 400 Hz', '  float e = 0;', '  for (int i = 0; i < STEP; i++) e += s[i] * s[i];', '  float best = 0;', '  int at = 0;', '  static float r[202];', '  for (int lag = RATE / 400; lag <= RATE / 80; lag++) {', '    float a = 0, b = 0;', '    for (int i = 0; i < STEP; i += 2) { a += s[i] * s[i + lag]; b += s[i + lag] * s[i + lag]; }', '    r[lag] = a * 2 / sqrtf(e * b * 2 + 1);', '    if (r[lag] > best) { best = r[lag]; at = lag; }', '  }', '  if (best < 0.6) return 0;', '  for (int lag = RATE / 400 + 1; lag < at; lag++)', '    if (r[lag] > best * 0.9 && r[lag] >= r[lag - 1] && r[lag] >= r[lag + 1]) { at = lag; break; }', '  return (float)RATE / at;', '}',
      'void sentence() {', '  float sec = frames * (float)STEP / RATE;', '  if (sec < 0.8 || voiced < 8) return;', '  float hz = sumHz / voiced;', '  now_[PITCH] = hz; now_[TUNE] = min(1.0f, sqrtf(max(0.0f, sumHz2 / voiced - hz * hz)));', '  now_[BRIGHT] = sumTilt / voiced; now_[PACE] = beats / sec; now_[LOUD] = sumDb / frames / 6;', '  for (int k = PITCH; k <= LOUD; k++) {', '    if (!ready || spoken < 1) calm_[k] = spoken ? calm_[k] + (now_[k] - calm_[k]) / (spoken + 1) : now_[k];  // the first sentences: your usual voice', '    fresh[k] = true;', '  }', '  spoken++; saidAt = millis();', '  Serial.printf("voice against your usual: pitch %+.2f, brightness %+.2f, pace %+.2f\\n", away(PITCH), away(BRIGHT), away(PACE));', '}',
      'void voice() {', '  if (mic.readBytes((char *)raw, sizeof(raw)) != sizeof(raw)) return;', '  memmove(s, s + STEP, sizeof(float) * (N - STEP));', '  float mean = 0, e = 0, step = 0;', '  for (int i = 0; i < STEP; i++) mean += (raw[i] >> 8) / (float)STEP;', '  for (int i = 0; i < STEP; i++) { float v = (raw[i] >> 8) - mean; s[N - STEP + i] = v; e += v * v; float q = v - s[N - STEP + i - 1]; step += q * q; }', '  float loud = sqrtf(e / STEP) + 1;', '  hush = loud < hush ? loud : hush * 1.0005;', '  bool on = loud > hush * 4 && loud > 3000;', '  if (on && !talking) { talking = true; sumDb = sumHz = sumHz2 = sumTilt = 0; frames = voiced = beats = 0; low = high = loud; up = false; }', '  if (fresh[PITCH] && millis() - saidAt > 20000) for (int k = PITCH; k <= LOUD; k++) fresh[k] = false;  // too long ago', '  if (!talking) return;', '  quiet = on ? 0 : quiet + 1;', '  if (on) {', '    frames++; sumDb += 20 * log10f(loud);', '    float hz = pitch();', '    if (hz > 0) { hz = log2f(hz); voiced++; sumHz += hz; sumHz2 += hz * hz; sumTilt += log2f(step / e + 0.0001); }', '  }', '  if (up) { high = max(high, loud); if (loud < high * 0.6) { up = false; low = loud; } }', '  else { low = min(low, loud); if (loud > low * 1.6 && on) { up = true; high = loud; beats++; } }', '  if (quiet * STEP > RATE * 6 / 10) { talking = false; quiet = 0; sentence(); }', '}', '');
    put('// ---- the last ten minutes: your own quietest time is the measure. One note every 5 seconds', 'const int NOTES = 120;', 'float past[2][NOTES], wet_[31];', 'int notes = 0, wets = 0;',
      'void note() {', '  static unsigned long t = 0, u = 0;', '  if (millis() - u >= 1000) { u = millis(); wet_[wets++ % 31] = fresh[SKIN] ? expf(now_[SKIN]) : NAN; }', '  if (millis() - t < 5000) return;', '  t = millis(); for (int k = 0; k < 2; k++) { int what = k ? SKIN : PULSE; past[k][notes % NOTES] = fresh[what] ? now_[what] : NAN; }', '  notes++;', '}',
      'float around(int k, int from, int to, int need) {  // the middle of some notes, counted back from now', '  float sum = 0; int n = 0;', '  for (int i = from; i < to && i < notes; i++) { float v = past[k][(notes - 1 - i) % NOTES]; if (!isnan(v)) { sum += v; n++; } }', '  return n >= need ? sum / n : NAN;', '}',
      'float lowest(int k) {  // your quiet times: 15 of 100 notes are lower', '  float v[NOTES]; int n = 0;', '  for (int i = 0; i < NOTES && i < notes; i++) { float x = past[k][i]; if (isnan(x)) continue; int j = n++; while (j > 0 && v[j - 1] > x) { v[j] = v[j - 1]; j--; } v[j] = x; }', '  return n >= 24 ? v[(int)(0.15 * (n - 1))] : NAN;  // two minutes at least', '}',
      ...(S ? ['float sweating() {  // how much the skin climbed in half a minute', '  float up = 0, sum = 0; int n = 0;', '  for (int i = 0; i < 31 && i < wets; i++) { float v = wet_[(wets - 1 - i) % 31]; if (isnan(v)) continue; sum += v; n++; if (i < 30 && i + 1 < wets) { float w = wet_[(wets - 2 - i) % 31]; if (v > w) up += v - w; } }', '  return n > 25 ? logf(up / (sum / n) + 0.003) : NAN;', '}'] : []),
      'float body() {  // more than 0: worked up. Fitted to 33 people at rest and under stress',
      ...(S ? ['  float wet = sweating();'] : []), ...(P ? ['  float n = around(0, 0, 6, 3), low = lowest(0);'] : []),
      ...(P && S ? ['  float z = ' + BODY.both + '; if (!isnan(z)) return z;'] : []), ...(P ? ['  float p = ' + BODY.pulse + '; if (!isnan(p)) return p;'] : []), ...(S ? ['  return ' + BODY.skin + ';'] : ['  return NAN;']), '}',
      '// ---- together', 'float excited(bool &some) {', '  float z = body(); some = !isnan(z); if (!some) z = 0;', ...(V ? ['  if (fresh[PITCH]) { some = true; z += -1 + @VOICE@; }  // measured on 20 people who were not in the lesson'] : []), '  return constrain(z, -3.0f, 3.0f);  // never quite sure', '}',
      'float apart(const Memory &m) {  // how different is now from that page of the book?', '  const float weight[MANY] = { 12, 0.7, 3, @KNN@ };', '  float sum = 0, all = 0;', '  for (int k = 0; k < MANY; k++) if (fresh[k] && m.had[k]) { float q = (away(k) - m.at[k]) * weight[k]; sum += q * q; all++; }', '  return all ? sqrtf(sum / all) : 99;', '}',
      'void tell() {', '  int have = 0; for (int k = 0; k < MANY; k++) have += fresh[k];', '  if (!have) { Serial.println("I feel nothing. Is the finger on?"); return; }', '  bool some; float p = 1 / (1 + expf(-excited(some)));',
      ...(P ? ['  if (fresh[PULSE]) Serial.printf("%.0f beats a minute, ", expf(now_[PULSE]));'] : []), ...(S ? ['  if (fresh[SKIN]) Serial.printf("skin %.1f uS, ", expf(now_[SKIN]));'] : []),
      '  if (!some) Serial.print("still watching, two minutes are needed");', '  else if (p > 0.65) Serial.printf("more worked up than in your quiet times (%.0f of 100)", p * 100);', '  else if (p < (isnan(body()) ? 0.35 : 0.25)) Serial.printf("calm (%.0f of 100)", 100 - p * 100);', '  else Serial.print("I cannot tell");',
      '  float best = 99, second = 99; int page = -1;', '  for (int i = 0; i < pages; i++) { float a = apart(book[i]); if (a < best) { if (page < 0 || strcmp(book[i].word, book[page].word)) second = best; best = a; page = i; } else if (a < second && strcmp(book[i].word, book[page].word)) second = a; }',
      '  Memory rest = {}; for (int k = 0; k < MANY; k++) rest.had[k] = true;      // your calm is a page of its own', '  if (page >= 0 && best < 1.2 && best < min(second, apart(rest)) * 0.7) Serial.printf(", like the time you said: %s", book[page].word);', '  Serial.println();', '}',
      'void keep() { store.putBytes("book", book, sizeof(Memory) * pages); store.putBytes("calm", calm_, sizeof(calm_)); store.putBool("ready", ready); }',
      'void learn(String w) {', '  w.trim(); if (!w.length()) return;', '  if (w == "forget") { pages = 0; store.remove("book"); Serial.println("All words forgotten."); return; }', '  if (w == "calm") { ready = false; begun = millis();' + (V ? ' spoken = 0;' : '') + ' Serial.println("Sit still for a minute' + (V ? ' and read a few sentences aloud' : '') + '."); return; }', '  if (!ready) { Serial.println("First the calm minute."); return; }', '  if (pages == ROOM) { for (int i = 1; i < ROOM; i++) book[i - 1] = book[i]; pages--; }  // the oldest page goes', '  Memory &m = book[pages++]; strlcpy(m.word, w.c_str(), sizeof(m.word));', '  for (int k = 0; k < MANY; k++) { m.at[k] = away(k); m.had[k] = fresh[k]; }', '  keep(); Serial.printf("Learned: %s (%d in the book)\\n", m.word, pages);', '}',
      'void calmMinute() {', '  static int n = 0; static unsigned long t = 0;', '  if (millis() - begun < 25000) { n = 0; return; }        // first settle down', '  if (millis() - t < 500) return;', '  t = millis(); n++;', '  for (int k = 0; k <= SKIN; k++) if (fresh[k]) calm_[k] = n == 1 ? now_[k] : calm_[k] + (now_[k] - calm_[k]) / min(n, 70);', '  if (millis() - begun > 60000) { ready = true; n = 0; keep(); Serial.println("I know your calm now. Type a word whenever you feel something."); }', '}', '',
      'void setup() {', '  Serial.begin(115200);', ...(P ? [`  Wire.begin(${g(kp, 'sda')}, ${g(kp, 'scl')}); Wire.setClock(400000);`, '  if (get(0xFF) != 0x15) Serial.println("no pulse sensor at 0x57");', '  pulseBegin();'] : []), ...(V ? [`  mic.setPins(${g(km, 'sck')}, ${g(km, 'ws')}, -1, ${g(km, 'sd')});`, '  if (!mic.begin(I2S_MODE_STD, RATE, I2S_DATA_BIT_WIDTH_32BIT, I2S_SLOT_MODE_MONO, I2S_STD_SLOT_LEFT)) Serial.println("no microphone");'] : []),
      '  store.begin("mood");', '  pages = store.getBytes("book", book, sizeof(book)) / sizeof(Memory);', '  ready = store.getBool("ready", false) && store.getBytes("calm", calm_, sizeof(calm_)) == sizeof(calm_);', ...(V ? ['  if (ready) spoken = 3;'] : []), '  begun = millis();', '  Serial.printf(ready ? "I remember your calm and %d words.\\n" : "Sit still for a minute' + (V ? ' and read a few sentences aloud' : '') + '.\\n", pages);', '}', '',
      'void loop() {', ...(P ? ['  pulse();'] : []), ...(S ? ['  skin();'] : []), ...(V ? ['  voice();'] : ['  delay(30);']), '  note();', '  if (!ready) calmMinute();', '  if (Serial.available()) learn(Serial.readStringUntil(\'\\n\'));', '  static unsigned long t = 0; if (ready && millis() - t > 5000) { t = millis(); tell(); }', '}', '');
    return L.join('\n').replace('@VOICE@', VOICE.say).replace('@KNN@', VOICE.near);
  }
  if (typeof module !== 'undefined') module.exports = { build, ear, mood, BODY }; else root.RS = { build, ear, mood };
})(this);
