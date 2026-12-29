// Writes an Arduino program that tests the robot one part at a time. Only the ESP32 core
// (3.1 or newer) is needed, no other library. compile.yml compiles its output for real.
(function (root) {
  'use strict';
  const RR = typeof module !== 'undefined' ? require('./check.js') : root.RR;
  const plain = s => String(s).replace(/[^\x20-\x7e]/g, '?').replace(/["\\/*?]/g, ' ').trim().slice(0, 40) || 'part';
  function build(d) {
    if (RR.wires(d).some(w => d.pins[w.key] == null || d.pins[w.key] === '')) return null;
    const steps = [], still = [], need = new Set();
    d.parts.forEach((p, i) => {
      const P = RR.part(p), units = P.chain ? 1 : p.n, base = plain(P.name.replace(/ \(.*\)/, ''));
      for (let u = 0; u < units; u++) {
        const g = role => d.pins[i + '.' + u + '.' + role], name = units > 1 ? base + ' ' + (u + 1) : base;
        const add = (say, setup, loop, motor) => steps.push({ name, say, setup, loop, motor: !!motor });
        if (p.id === 'sg90' || p.id === 'mg996') add('The arm turns a little to both sides.', [`ledcAttach(${g('signal')}, 50, 14);`], [`servoTo(${g('signal')}, 75); delay(800);`, `servoTo(${g('signal')}, 105); delay(800);`], 1), need.add('servo');
        else if (p.id === 'tb6612' || p.id === 'l298') {
          const [a, b, x, c, e, y] = Object.keys(P.pins).map(g);
          const all = [a, b, x, c, e, y];
          for (const v of all) still.push(v);
          add('Motor A forward and back, then motor B. Wheels off the table!', [], [`motor(${a}, ${b}, ${x});`, `motor(${c}, ${e}, ${y});`], 1); need.add('motor');
        } else if (P.addr) { add('The list must show ' + P.addr + '.', [`Wire.begin(${g('sda')}, ${g('scl')});`], ['scan(); delay(3000);']); need.add('i2c'); }
        else if (p.id === 'mic') add('Speak: the number must jump.', [`sound.setPins(${g('sck')}, ${g('ws')}, -1, ${g('sd')});`, 'if (!sound.begin(I2S_MODE_STD, 16000, I2S_DATA_BIT_WIDTH_32BIT, I2S_SLOT_MODE_STEREO)) Serial.println("I2S did not start");'], ['listen();']), need.add('mic');
        else if (p.id === 'amp') add('A soft beep every second.', [`sound.setPins(${g('bclk')}, ${g('lrc')}, ${g('din')});`, 'if (!sound.begin(I2S_MODE_STD, 16000, I2S_DATA_BIT_WIDTH_16BIT, I2S_SLOT_MODE_STEREO)) Serial.println("I2S did not start");'], ['beep(); delay(1000);']), need.add('amp');
        else if (p.id === 'sonar') add('Move your hand: the number changes.', [`pinMode(${g('trig')}, OUTPUT);`, `pinMode(${g('echo')}, INPUT);`], [`digitalWrite(${g('trig')}, LOW); delayMicroseconds(2);`, `digitalWrite(${g('trig')}, HIGH); delayMicroseconds(10); digitalWrite(${g('trig')}, LOW);`, `unsigned long us = pulseIn(${g('echo')}, HIGH, 30000);`, 'if (us == 0) Serial.println("no echo"); else Serial.printf("%lu cm\\n", us / 58);', 'delay(300);']);
        else if (p.id === 'line') add('White and black must give different numbers.', [], [`Serial.println(analogRead(${g('out')})); delay(200);`]);
        else if (p.id === 'led') add('The first LED turns red, green, blue.', [], ['30, 0, 0', '0, 30, 0', '0, 0, 30'].map(c => `rgbLedWrite(${g('data')}, ${c}); delay(600);`));
        else if (p.id === 'buzzer') add('A short beep every second.', [], [`tone(${g('io')}, 1000, 150); delay(1000);`]);
        else if (p.id === 'relay') add('It clicks every two seconds. Connect nothing to its screws yet.', [`pinMode(${g('in')}, OUTPUT);`], [`digitalWrite(${g('in')}, HIGH); delay(2000);`, `digitalWrite(${g('in')}, LOW); delay(2000);`], 1);
        else if (p.id === 'button') { const only = RR.BOARDS[d.board].inOnly.includes(g('pin')); add('Press: it says pressed.', [`pinMode(${g('pin')}, ${only ? 'INPUT' : 'INPUT_PULLUP'});`], [`Serial.println(digitalRead(${g('pin')}) == LOW ? "pressed" : "-"); delay(200);`]); }
        else if (P.own && RR.wires({ parts: [p] }).length) add('Your own part: outputs blink, inputs are printed.', Object.keys(P.pins).map(k => `pinMode(${g(k)}, ${P.pins[k] === 'o' ? 'OUTPUT' : 'INPUT'});`), Object.keys(P.pins).map(k => P.pins[k] === 'o' ? `digitalWrite(${g(k)}, HIGH); delay(500); digitalWrite(${g(k)}, LOW); delay(500);` : `Serial.printf("${k.toUpperCase()}: %d\\n", digitalRead(${g(k)}));`).concat('delay(200);'), P.motor);
      }
    });
    steps.sort((a, b) => a.motor - b.motor); // whatever moves comes last
    const H = {
      servo: 'void servoTo(int pin, int angle) {  // 0 to 180 degrees = 0.5 to 2.4 ms of every 20 ms\n  ledcWrite(pin, (500 + angle * 1900L / 180) * 16384 / 20000);\n}',
      motor: 'void motor(int in1, int in2, int speedPin) {  // half speed: forward, stop, back, stop\n  for (int way = 0; way < 2; way++) {\n    digitalWrite(in1, way == 0); digitalWrite(in2, way == 1);\n    analogWrite(speedPin, 130); delay(1000);\n    analogWrite(speedPin, 0); delay(700);\n  }\n}',
      i2c: 'void scan() {\n  int found = 0;\n  for (int a = 8; a < 120; a++) {\n    Wire.beginTransmission(a);\n    if (Wire.endTransmission() == 0) { Serial.printf("found 0x%02X\\n", a); found++; }\n  }\n  if (!found) Serial.println("nothing found: look at SDA, SCL, power and ground");\n}',
      mic: 'void listen() {\n  static int32_t b[512];\n  size_t n = sound.readBytes((char *)b, sizeof(b)) / 4;\n  int32_t low = INT32_MAX, high = INT32_MIN;\n  for (size_t i = 0; i < n; i += 2) { int32_t v = b[i] >> 14; low = min(low, v); high = max(high, v); }\n  if (n) Serial.println(high - low); else Serial.println("no sound data");\n}',
      amp: 'void beep() {\n  static int16_t b[3200];  // 0.1 s, left and right\n  for (int i = 0; i < 1600; i++) b[2 * i] = b[2 * i + 1] = (i / 16) % 2 ? 1500 : -1500;\n  sound.write((uint8_t *)b, sizeof(b));\n}',
    };
    const L = ['// Made by RobotReady for ' + RR.BOARDS[d.board].name + '. Tests one part at a time.', '// Arduino IDE: choose your board, ESP32 core 3.1 or newer. Serial Monitor: 115200.', '// Before you plug in USB: take the supply\'s + wire off the board\'s 5V pin (one power source at a time).', '// Change STEP, upload, look. Go on only when the step works. Moving parts come last.', '//'];
    if (d.board !== 'esp32') L.splice(2, 0, '// Nothing in the Monitor? Tools > USB CDC On Boot > Enabled, then upload again.');
    steps.forEach((s, i) => L.push('//   ' + (i + 1) + '  ' + s.name + ': ' + s.say));
    L.push('', '#define STEP 1', '');
    if (need.has('i2c')) L.push('#include <Wire.h>');
    if (need.has('mic') || need.has('amp')) L.push('#include <ESP_I2S.h>', 'I2SClass sound;');
    L.push('');
    for (const k of Object.keys(H)) if (need.has(k)) L.push(H[k], '');
    L.push('void setup() {', '  Serial.begin(115200);', '  delay(1500);', '  Serial.println("RobotReady test, step " + String(STEP));');
    if (still.length) L.push('  // motors stand still in every other step', ...still.map(v => `  pinMode(${v}, OUTPUT); digitalWrite(${v}, LOW);`));
    steps.forEach((s, i) => { if (s.setup.length) L.push('  if (STEP == ' + (i + 1) + ') {', ...s.setup.map(x => '    ' + x), '  }'); });
    L.push('}', '', 'void loop() {');
    steps.forEach((s, i) => L.push('  if (STEP == ' + (i + 1) + ') {  // ' + s.name, ...s.loop.map(x => '    ' + x), '  }'));
    L.push('}', '');
    return steps.length ? { code: L.join('\n'), steps: steps.map(s => s.name) } : null;
  }
  if (typeof module !== 'undefined') module.exports = { build }; else root.RS = { build };
})(this);
