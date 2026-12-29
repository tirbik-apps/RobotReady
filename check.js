// RobotReady: the rules. No page code here, so node can test it (test.js).
(function (root) {
  'use strict';
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  // Pins: ESP-IDF v6.1.1 GPIO pages; strapping pins: "Boot Configurations" in each chip's datasheet.
  // hidden: the chip has the pin, but the usual boards bring it out nowhere, so no wire can reach it.
  const BOARDS = {
    esp32: { tx: 240, reg: { ma: 800, hot: 550 }, name: 'ESP32 (WROOM, DevKit)', pins: [...range(0, 19), 21, 22, 23, 25, 26, 27, ...range(32, 39)], flash: range(6, 11), maybe: [16, 17], strap: [0, 2, 5, 12, 15], inOnly: range(34, 39), hidden: [37, 38], usb: [], uart: [1, 3], adc1: range(32, 39), adc2: [0, 2, 4, 12, 13, 14, 15, 25, 26, 27], good: [21, 22, 23, 19, 18, 25, 26, 27, 13, 14, 4, 32, 33], i2s: 2, pwm: 16 },
    s3: { tx: 355, reg: { ma: 800, hot: 550 }, name: 'ESP32-S3', pins: [...range(0, 21), ...range(26, 48)], flash: range(26, 32), maybe: range(33, 37), strap: [0, 3, 45, 46], inOnly: [], usb: [19, 20], uart: [43, 44], adc1: range(1, 10), adc2: range(11, 20), good: [8, 9, 4, 5, 6, 7, 15, 16, 17, 18, 10, 11, 12, 13, 14, 21, 39, 40, 41, 42, 47, 1, 2], rgb: [38, 48], hidden: [33, 34], i2s: 2, pwm: 8 },
    c3: { tx: 335, reg: { ma: 500, hot: 350 }, name: 'ESP32-C3', pins: range(0, 21), flash: range(12, 17), maybe: [], strap: [2, 8, 9], inOnly: [], usb: [18, 19], uart: [20, 21], feed: [11], hidden: [], adc1: range(0, 4), adc2: [5], good: [4, 5, 6, 7, 10, 3, 1, 0], i2s: 1, pwm: 6 },
  };
  // tx: the chip's peak while it sends Wi-Fi (Espressif data sheets: S3 module table, C3, ESP32).
  // reg: the board's 3.3 V regulator. ma = its rating (SGM2212 800 mA on Espressif's S3 board; AMS1117 and ME6211 types on
  // most others), hot = what it can give for long: heat = (5 - 3.3) V x current, about 0.9 W on an AMS1117 at 40 C, 0.6 W on
  // an ME6211. Cheap boards differ, so this is a careful value and not a promise.
  // mA from the 5 V side: [resting, usual, worst moment]. Starting values, not promises:
  // sellers' sheets disagree (an SG90 is listed from 360 to 750 mA stalled), so the higher one is used.
  // pins: o = output, i = input, a = analog input, c/d = the shared I2C wires.
  // v: which supply wire it needs ('5' = 5 V, '3' = 3.3 V); addr: its usual I2C address; pwm: PWM channels it uses.
  const PARTS = {
    sg90: { name: 'SG90 servo', v: '5', pwm: 1, ma: [10, 250, 750], pins: { signal: 'o' }, motor: 1 },
    mg996: { name: 'MG996R servo', v: '5', pwm: 1, ma: [10, 900, 2500], pins: { signal: 'o' }, motor: 1 },
    tt: { name: 'TT gear motor', v: 'm', ma: [0, 250, 1300], pins: {}, motor: 1, needsDriver: 1 },
    tb6612: { name: 'TB6612 motor driver (2 motors)', v: '3', pwm: 2, ma: [2, 5, 10], pins: { ain1: 'o', ain2: 'o', pwma: 'o', bin1: 'o', bin2: 'o', pwmb: 'o' }, driver: 2 },
    l298: { name: 'L298N motor driver (2 motors)', v: '5', pwm: 2, ma: [20, 70, 106], pins: { in1: 'o', in2: 'o', ena: 'o', in3: 'o', in4: 'o', enb: 'o' }, driver: 2, drop: 1 },
    oled: { name: 'OLED screen (I2C)', v: '3', addr: '0x3C', ma: [10, 25, 40], pins: { sda: 'd', scl: 'c' } },
    oled242: { name: 'OLED screen 2.42 inch (I2C)', v: '3', addr: '0x3C', ma: [10, 45, 60], pins: { sda: 'd', scl: 'c' } },
    mic: { name: 'INMP441 microphone (I2S)', v: '3', ma: [2, 2, 3], pins: { sck: 'o', ws: 'o', sd: 'i' }, i2s: 1 },
    amp: { name: 'MAX98357A speaker amp (I2S)', v: '5', ma: [3, 200, 800], pins: { bclk: 'o', lrc: 'o', din: 'o' }, i2s: 1 },
    sonar: { name: 'HC-SR04 distance sensor', v: '5', ma: [2, 15, 20], pins: { trig: 'o', echo: 'i' }, fiveVoltOut: 1 },
    line: { name: 'Line / IR sensor', v: '3', ma: [20, 20, 30], pins: { out: 'a' } },
    led: { name: 'WS2812 LED (each)', v: '5', ma: [1, 20, 60], pins: { data: 'o' }, chain: 1 },
    mpu: { name: 'MPU6050 tilt sensor (I2C)', v: '3', addr: '0x68', ma: [4, 4, 5], pins: { sda: 'd', scl: 'c' } },
    tof: { name: 'VL53L0X distance sensor (I2C)', v: '3', addr: '0x29', ma: [5, 19, 40], pins: { sda: 'd', scl: 'c' } },
    buzzer: { name: 'Small buzzer module', v: '3', pwm: 1, ma: [0, 15, 30], pins: { io: 'o' } },
    relay: { name: 'Relay module (5 V, 1 channel)', v: '5', ma: [5, 75, 90], pins: { in: 'o' }, relay: 1 },
    button: { name: 'Button', v: '', ma: [0, 0, 1], pins: { pin: 'i' } },
  };
  const MORE = typeof module !== 'undefined' ? require('./parts.js') : root.MORE; Object.assign(PARTS, MORE);
  // What the numbers rest on. m = the maker's data sheet, t = somebody measured it, s = a seller or a shop page, g = our careful guess.
  // From the shelf (make-currents.js): n = lights counted, k = the usual value of this chip, z = draws nothing itself, c = a guess for its kind.
  const SOURCES = {
    board: ['m', 'https://documentation.espressif.com/esp32-s3-wroom-1_wroom-1u_datasheet_en.pdf'],
    sg90: ['t', 'https://protosupplies.com/product/servo-motor-micro-sg90/'], mg996: ['s', 'https://www.electronicoscaldas.com/datasheet/MG996R_Tower-Pro.pdf'],
    tt: ['t', 'https://www.adafruit.com/product/3777'], tb6612: ['m', 'https://cdn.sparkfun.com/assets/0/1/b/b/3/TB6612FNG.pdf'], l298: ['m', 'https://www.st.com/resource/en/datasheet/l298.pdf'],
    oled: ['s', 'https://www.adafruit.com/product/326'], oled242: ['s', 'https://www.displaymodule.com/products/2-42-inch-oled-graphic-display-128x64-all-view-with-spi-i2c'],
    mic: ['s', 'https://www.digikey.com/en/products/detail/tdk-invensense/INMP441ACEZ-R7/2606606'], amp: ['m', 'https://learn.adafruit.com/adafruit-max98357-i2s-class-d-mono-amp/pinouts'], sonar: ['m', 'https://cdn.sparkfun.com/datasheets/Sensors/Proximity/HCSR04.pdf'],
    line: ['g', ''], led: ['s', 'https://learn.adafruit.com/adafruit-neopixel-uberguide/powering-neopixels'], mpu: ['g', ''], tof: ['m', 'https://www.st.com/resource/en/datasheet/vl53l0x.pdf'],
    buzzer: ['g', ''], relay: ['g', ''], button: ['g', ''],
  };
  // Where a safety note comes from. Notes without a line here are our own careful advice.
  const WHY = {
    lithium: 'https://learn.adafruit.com/li-ion-and-lipoly-batteries', start: 'https://www.espressif.com/sites/default/files/documentation/esp32-s3_datasheet_en.pdf',
    diode: 'https://learn.adafruit.com/adafruit-arduino-lesson-13-dc-motors/transistors', gas: 'https://www.pololu.com/file/0J309/MQ2.pdf',
  };
  for (const k in MORE) SOURCES[k] = MORE[k].from;
  // Copper, ohm for one metre, by wire size (AWG). A Dupont jumper is mostly 26 to 28.
  const WIRE = { 22: 0.053, 24: 0.0842, 26: 0.1339, 28: 0.2129 };
  // Volts lost in a wire pair (there and back), without the plugs, which add their own.
  const loss = (ma, awg, metres) => 2 * metres * WIRE[awg] * ma / 1000;
  // The board: resting, usual, worst. Worst with Wi-Fi is the chip's sending peak plus 65 mA for the memory, the lights and the
  // USB chip. (Espressif asks for a supply that can GIVE 500 mA; that is room to spare, not what the board takes.)
  const boardMa = d => d.wifi ? [80, 160, BOARDS[d.board].tx + 65] : [50, 80, 150];
  // ma: what it can give at 5 V. wh: energy inside a battery, null = from the wall.
  const POWER = {
    usb: { name: 'Computer USB port', ma: 500, wh: null },
    a1: { name: '5 V 1 A adapter or phone charger', ma: 1000, wh: null },
    a2: { name: '5 V 2 A adapter', ma: 2000, wh: null },
    a4: { name: '5 V 4 A adapter', ma: 4000, wh: null },
    li1: { name: '1 lithium cell + 5 V 2 A board', ma: 2000, wh: 9, li: 1 },
    li2: { name: '2 lithium cells in series + 5 V 3 A converter', ma: 3000, wh: 18, li: 1 },
    block: { name: '9 V block battery', ma: 100, wh: 4, block: 1 },
  };
  // A part from the shelf (shelf.json: size, pins and picture of real boards). It becomes a part like the others here.
  // Pins whose use the name does not tell stay in `ask`: the visitor says what they are, the page does not guess.
  const LABEL = /^[\x20-\x7e\u00b0-\u03ff]{1,14}$/;
  function addShelf(r) {
    if (Object.prototype.hasOwnProperty.call(PARTS, r.id)) return PARTS[r.id];
    const pins = {}, mark = {}, ask = [], at = {}, raw = r.k === 'raw', servo = r.k === 'servo';
    for (const [name, x, y, k] of r.p) {
      if (k === '=' || k === '-') continue;
      let role = k === 'd' ? 'sda' : k === 'c' ? 'scl' : k === 'g' ? 'gnd' : k === 'v' ? '+' : name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'pin';
      if (k === 'g') { if (x != null) (at.gnd = at.gnd || []).push([x, y]); mark.gnd = mark.gnd || name; continue; }
      if (role in at || role in pins || role === 'gnd') { let i = 2; while (role + i in at || role + i in pins) i++; role += i; }
      if (x != null) at[role] = [[x, y]]; mark[role] = name;
      if (k === 'v') continue; if (k === '?' || raw || servo) ask.push([role, name]); else pins[role] = k;
    }
    if (servo) { pins.signal = 'o'; ask.length = 0; } if (raw) ask.length = 0;
    const big = r.m[2] >= 800, v = raw ? 'm' : servo ? '5' : r.m[2] >= 2000 && r.q !== 'n' ? '' : r.v === '3' && big ? '5' : r.v;
    PARTS[r.id] = Object.assign({ name: r.n, shelf: 1, v, ma: r.m, grade: r.q || 'c', pins, mark, ask, at, size: [r.s[0], r.s[1], r.t], chips: r.c, url: r.u, group: null, gnd: !!at.gnd }, r.a ? { addr: r.a[0], addrs: r.a } : {}, raw ? { motor: 1, needsDriver: 1 } : {}, servo ? { motor: 1, pwm: 1, sim: 'servo' } : {}, v === '5' && !servo ? { fiveVoltOut: 1 } : {});
    SOURCES[r.id] = [r.q || 'c', r.q === 'm' ? r.w : r.q === 'n' ? SOURCES.led[1] : r.u]; return PARTS[r.id];
  }
  // A part from the list or the shelf, or one the visitor described ('own').
  const part = p => {
    if (p.id !== 'own') { const P = PARTS[p.id]; return P.shelf && (p.use || p.ma) ? Object.assign({}, P, p.ma ? { ma: p.ma } : {}, p.use ? { pins: Object.assign({}, P.pins, p.use) } : {}) : P; }
    const pins = {};
    for (let i = 1; i <= p.out; i++) pins['out' + i] = 'o';
    for (let i = 1; i <= p.in; i++) pins['in' + i] = 'i';
    return { name: p.name, ma: p.ma, pins, motor: p.motor ? 1 : 0, own: 1, v: '' };
  };
  // The word printed on the part itself.
  const PLUS = { mic: 'VDD', amp: 'VIN', tof: 'VIN', buzzer: '+', line: 'VCC' };
  const wires = d => {
    const out = [];
    d.parts.forEach((p, i) => {
      const P = part(p);
      const units = P.chain ? 1 : p.n;
      for (let u = 0; u < units; u++) for (const role of Object.keys(P.pins)) out.push({ key: i + '.' + u + '.' + role, part: p.id, name: P.name.replace(/ \(.*\)/, ''), unit: units > 1 ? u + 1 : 0, role, kind: P.pins[role] });
    });
    return out;
  };
  // Fills the empty wires with the calmest free pins; returns null for a wire that finds none.
  function choose(d) {
    const B = BOARDS[d.board], set = Object.assign({}, d.pins), used = new Set(Object.values(set).filter(v => v !== '' && v != null).map(Number));
    const bus = {};
    for (const w of wires(d)) if ((w.kind === 'c' || w.kind === 'd') && set[w.key] != null && set[w.key] !== '') bus[w.kind] = Number(set[w.key]);
    const order = wires(d).sort((a, b) => (b.kind === 'a') - (a.kind === 'a')); // analog wires have the fewest choices
    for (const w of order) {
      if (set[w.key] != null && set[w.key] !== '') continue;
      if (bus[w.kind] != null) { set[w.key] = bus[w.kind]; continue; }
      const free = B.good.concat(w.kind === 'i' || w.kind === 'a' ? B.inOnly.filter(p => !B.hidden.includes(p)) : []);
      const pick = (w.kind === 'a' ? free.filter(p => B.adc1.includes(p)) : free).find(p => !used.has(p));
      if (pick == null) { set[w.key] = null; continue; }
      set[w.key] = pick; used.add(pick);
      if (w.kind === 'c' || w.kind === 'd') bus[w.kind] = pick;
    }
    return set;
  }
  function check(d) {
    const B = BOARDS[d.board], S = POWER[d.power], notes = [];
    const say = (level, id, data) => notes.push(Object.assign({ level, id }, data));
    // power
    // rails: one supply for everything, or a second one only for the motors
    const two = d.motorsFrom === 'two', sum = (k, want) => d.parts.filter(want).reduce((t, p) => t + part(p).ma[k] * p.n, 0);
    const isMotor = p => !!part(p).motor, motors = d.parts.filter(isMotor);
    const rail = (id, power, need, hasMotor) => { const S = POWER[power]; return { id, power, need, have: S.ma, hours: S.wh && need[1] ? S.wh * 0.8 / (need[1] * 5 / 1000) : null, hasMotor }; };
    const split = two && motors.length > 0;
    const rails = [rail('main', d.power, [0, 1, 2].map(k => boardMa(d)[k] + sum(k, p => !split || !isMotor(p))), !split && motors.length > 0)];
    if (split) rails.push(rail('motor', d.power2, [0, 1, 2].map(k => sum(k, isMotor)), true));
    for (const R of rails) {
      const S = POWER[R.power], at = { need: R.need[1], have: S.ma, rail: R.id };
      if (S.block) say('stop', 'block', at);
      if (R.need[1] > S.ma) say('stop', 'weak', at);
      else if (R.need[2] > S.ma) say(R.hasMotor ? 'stop' : 'care', 'peak', Object.assign(at, { need: R.need[2] }));
      else if (R.need[1] > S.ma * 0.7) say('care', 'warm', at);
    }
    if (motors.length && d.motorsFrom === 'board') say('stop', 'boardpin');
    if (motors.length && d.motorsFrom !== 'board') say('care', 'ground');
    if (split) say('care', 'plus');
    if (rails.some(R => POWER[R.power].li)) say('care', 'lithium');
    if (rails.some(R => R.power === 'li2')) say('care', 'adjust');
    // A short on a strong supply heats a thin wire until something burns. The fuse must carry the usual need and stop below what the supply gives.
    for (const R of rails) if ((POWER[R.power].li || POWER[R.power].ma >= 3000) && R.need[1] < R.have) say('care', 'fuse', { need: R.need[1], have: R.have, rail: R.id });
    // Before the program has set its pins nobody tells a motor or a relay to stand still.
    if (d.parts.some(p => part(p).motor || part(p).relay)) say('care', 'start');
    if (d.parts.some(p => p.id === 'own' && part(p).motor)) say('care', 'diode');
    if (d.parts.some(p => p.id === 'gas')) say('care', 'gas');
    // Two supplies at once: Espressif calls USB, the 5V pin and the 3V3 pin mutually exclusive, and every upload needs USB.
    if (d.power !== 'usb') say('care', 'twopower');
    // Everything on the 3V3 pin goes through the board's small regulator, together with the chip itself.
    const low = k => sum(k, p => part(p).v === '3'), three = { need: [low(0) + boardMa(d)[0], low(1) + boardMa(d)[1], low(2) + (d.wifi ? B.tx : boardMa(d)[2])], have: B.reg.hot, most: B.reg.ma };
    if (three.need[1] > B.reg.hot) say('stop', 'reg', { need: three.need[1], have: B.reg.hot });
    else if (three.need[2] > B.reg.ma) say('care', 'regpeak', { need: three.need[2], have: B.reg.ma });
    // A sudden pull makes the voltage dip for a moment, and the board restarts.
    if (d.parts.some(p => part(p).motor || p.id === 'led' || p.id === 'amp')) say('care', 'cap');
    if (d.parts.some(p => p.id === 'amp')) say('care', 'speaker');
    if (d.parts.some(p => p.id === 'oled242')) say('care', 'spi');
    for (const R of rails) { const ma = R.need[2] - (R.id === 'main' ? boardMa(d)[2] : 0), lost = loss(ma, 28, 0.2); if (ma > 0 && lost > 0.25) say('care', 'thin', { need: ma, volt: lost.toFixed(1), thick: loss(ma, 22, 0.2).toFixed(1), rail: R.id }); }
    // Power-bank boards (IP5306 and its like) go to sleep when less than about 45 mA is used for 32 s.
    if (rails.some(R => R.power === 'li1' && R.need[0] < 60)) say('care', 'sleepy');
    // parts
    const tt = d.parts.filter(p => part(p).needsDriver).reduce((s, p) => s + p.n, 0);
    const room = d.parts.reduce((s, p) => s + (part(p).driver || 0) * p.n, 0);
    if (tt > room) say('stop', 'driver', { n: tt, have: room });
    if (d.parts.some(p => part(p).drop)) say('care', 'drop');
    if (d.parts.some(p => p.id === 'sonar')) say('care', 'echo');
    for (const p of d.parts) if (part(p).fiveVoltOut && p.id !== 'sonar') say('care', 'out5', { name: part(p).name });
    // A motor that is held fast takes its worst current; a small driver chip cannot carry that.
    const small = d.parts.map(part).filter(P => P.most), big = Math.max(0, ...d.parts.filter(p => part(p).needsDriver).map(p => part(p).ma[2]));
    for (const P of small) if (big > P.most) say('care', 'driverhot', { name: P.name.replace(/ \(.*\)/, ''), need: big, have: P.most });
    if (d.parts.some(p => part(p).fiveVoltBus)) say('care', 'bus5');
    if (d.parts.some(p => part(p).fiveVoltIn)) say('care', 'in5');
    const riders = d.parts.filter(p => part(p).v === 'p').reduce((s, p) => s + p.n, 0), seats = d.parts.filter(p => p.id === 'pca9685').reduce((s, p) => s + 16 * p.n, 0);
    if (riders > seats) say('stop', 'seats', { n: riders, have: seats });
    // Two different parts with one address on the shared wires: both answer at once, neither can be read.
    const homes = {}; for (const p of d.parts) { const a = part(p).addr; if (a) (homes[a] = homes[a] || []).push(part(p).name.replace(/ \(.*\)/, '')); }
    for (const a in homes) if (homes[a].length > 1) say(d.parts.some(p => part(p).addr === a && (part(p).addrs || []).length > 1) ? 'care' : 'stop', d.parts.some(p => part(p).addr === a && (part(p).addrs || []).length > 1) ? 'clashmay' : 'clash', { name: homes[a].slice(0, 2).join(' + '), addr: a });
    // Parts from the shelf: say what the page does not know, instead of guessing in silence.
    const shelf = d.parts.filter(p => part(p).shelf), names = l => l.slice(0, 3).map(p => part(p).name.replace(/ \(.*\)/, '')).join(', ') + (l.length > 3 ? ' …' : '');
    const ma = shelf.filter(p => !p.ma && part(p).grade === 'c'), usual = shelf.filter(p => !p.ma && part(p).grade === 'k' && part(p).ma[2] >= 100), behind = shelf.filter(p => /Charger|Boost|Regulator|Buck|Converter$/.test(part(p).name)), fed = shelf.filter(p => !part(p).v), bare = shelf.filter(p => part(p).ask.length && !Object.keys(part(p).pins).length), nomad = shelf.filter(p => part(p).pins.sda && !part(p).addr);
    if (bare.length) say('todo', 'nowire', { name: names(bare) });
    if (ma.length) say('care', 'guessma', { name: names(ma), link: part(ma[0]).url });
    if (usual.length) say('care', 'usualma', { name: names(usual), link: part(usual[0]).url });
    if (behind.length) say('care', 'behind', { name: names(behind) });
    if (fed.length) say('care', 'howpower', { name: names(fed), link: part(fed[0]).url });
    if (nomad.length && d.parts.filter(p => part(p).pins.sda).length > 1) say('care', 'noaddr', { name: names(nomad), link: part(nomad[0]).url });
    if (d.parts.some(p => p.id === 'led')) say('care', 'leddata');
    if (d.parts.some(p => part(p).relay)) say('care', 'relay');
    for (const p of d.parts) if (part(p).addr && p.n > 1) say('care', 'address', { name: part(p).name.replace(/ \(.*\)/, ''), addr: part(p).addr });
    const pwm = d.parts.reduce((t, p) => t + (part(p).pwm || 0) * p.n, 0);
    if (pwm > B.pwm) say('stop', 'pwm', { n: pwm, have: B.pwm });
    const i2s = d.parts.reduce((s, p) => s + (part(p).i2s || 0) * p.n, 0);
    if (i2s > B.i2s) say('care', 'i2s', { n: i2s, have: B.i2s });
    // pins
    const seen = {};
    for (const w of wires(d)) {
      const raw = d.pins[w.key];
      if (raw == null || raw === '') { say('todo', 'nopin', { wire: w }); continue; }
      const pin = Number(raw), at = { wire: w, pin };
      if (!B.pins.includes(pin)) { say('stop', 'nosuch', at); continue; }
      if (B.flash.includes(pin)) { say('stop', 'flash', at); continue; }
      const before = seen[pin];
      if (before && !(before.kind === w.kind && (w.kind === 'c' || w.kind === 'd'))) say('stop', 'twice', Object.assign({ other: before }, at));
      if (!before) seen[pin] = w; else continue;
      if (B.inOnly.includes(pin) && w.kind !== 'i' && w.kind !== 'a') say('stop', 'inonly', at);
      if (B.inOnly.includes(pin) && (w.part === 'button' || (PARTS[w.part] || {}).pull)) say('care', 'nopull', at);
      if (w.kind === 'a' && !B.adc1.includes(pin)) {
        if (!B.adc2.includes(pin)) say('stop', 'noadc', at);
        else if (d.wifi) say('stop', 'adc2', at);
      }
      if (B.strap.includes(pin)) say('care', 'strap', at);
      if (B.maybe.includes(pin)) say('care', 'psram', at);
      if (B.hidden.includes(pin)) say('care', 'hidden', at);
      if (B.usb.includes(pin)) say('care', 'usbpin', at);
      if (B.uart.includes(pin)) say('care', 'uart', at);
      if (B.rgb && B.rgb.includes(pin)) say('care', 'rgb', at);
      if (B.feed && B.feed.includes(pin)) say('stop', 'feed', at);
    }
    const rank = { stop: 0, todo: 1, care: 2 };
    notes.sort((a, b) => rank[a.level] - rank[b.level]);
    return { rails, three, notes };
  }
  // Every wire of the robot, power included: [part, its pin, where it goes, colour].
  function list(d) {
    const out = [], strong = d.motorsFrom === 'two' ? 'M+' : 'S+'; // motors never hang on the board's own 5V pin
    out.push({ who: 'BOARD', pin: '5V / VIN', to: 'S+', colour: 'plus' }, { who: 'BOARD', pin: 'GND', to: 'GND', colour: 'ground' });
    d.parts.forEach((p, i) => {
      const P = part(p), name = P.name.replace(/ \(.*\)/, '');
      const units = P.chain ? 1 : p.n;
      for (let u = 0; u < units; u++) {
        const who = units > 1 ? name + ' ' + (u + 1) : name, add = (pin, to, colour) => out.push({ who, pin, to, colour, i, u });
        if (P.v === 'm') { add('+ / −', 'DRV', 'signal'); continue; }
        if (P.own) { add('+', '?', 'plus'); add('GND', 'GND', 'ground'); }
        else if (p.id === 'tb6612') { add('VCC', '3V3', 'plus'); add('VM', strong, 'plus'); add('STBY', '3V3', 'plus'); add('GND', 'GND', 'ground'); }
        else if (p.id === 'l298') { add('12V', strong, 'plus'); add('5V', '5V', 'plus'); add('GND', 'GND', 'ground'); }
        else if (P.v === 'p') { add('+ / −', 'PCA', 'plus'); add('SIGNAL', 'PCA', 'signal'); continue; }
        else if (P.v === 's') { add((P.mark && P.mark['+']) || 'VM', strong, 'plus'); add('GND', 'GND', 'ground'); }
        else if (P.shelf && !P.v) { if (P.gnd) add('GND', 'GND', 'ground'); }
        else if (P.v) { add((P.mark && P.mark['+']) || PLUS[p.id] || (P.motor ? '+' : 'VCC'), P.v === '3' ? '3V3' : P.motor || p.id === 'led' || p.id === 'amp' || p.id === 'relay' || P.ma[2] > 90 ? (P.motor ? strong : 'S+') : '5V', 'plus'); add('GND', 'GND', 'ground'); }
        for (const [a, b, c] of P.tie || []) add(a, b, c);
        if (p.id === 'mic') add('L/R', 'GND', 'ground');
        if (p.id === 'amp') add('+ / −', 'SPK', 'signal');
        if (p.id === 'button') add('2', 'GND', 'ground');
        for (const role of Object.keys(P.pins)) { const v = d.pins[i + '.' + u + '.' + role]; out.push({ who, pin: p.id === 'button' ? '1' : (P.mark && P.mark[role]) || role.toUpperCase(), to: v == null || v === '' ? '?' : 'GPIO ' + v, colour: 'signal', i, u, wire: i + '.' + u + '.' + role, via: !!(P.fiveVoltOut && P.pins[role] !== 'o') }); }
      }
    });
    return out;
  }
  function clean(x, known) { // a robot from a link or a file: only what is known stays, every number inside its limits
    const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    if (!x || typeof x !== 'object') return null;
    const out = { board: has(BOARDS, x.board) ? x.board : 's3', power: has(POWER, x.power) ? x.power : 'usb', power2: has(POWER, x.power2) ? x.power2 : 'usb', motorsFrom: ['board', 'two'].includes(x.motorsFrom) ? x.motorsFrom : 'own', wifi: !!x.wifi, parts: [], pins: {} };
    const whole = (v, a, b) => Math.min(b, Math.max(a, Math.floor(+v) || 0));
    for (const p of Array.isArray(x.parts) ? x.parts.slice(0, 80) : []) if (p && p.id === 'own') { if (out.parts.filter(q => q.id === 'own').length < 4) { const m = Array.isArray(p.ma) ? p.ma : [], a = whole(m[0], 0, 9999), b = Math.max(a, whole(m[1], 0, 9999)); out.parts.push({ id: 'own', n: whole(p.n, 1, 8), name: (typeof p.name === 'string' ? p.name : '').slice(0, 30), ma: [a, b, Math.max(b, whole(m[2], 0, 9999))], out: whole(p.out, 0, 6), in: whole(p.in, 0, 6), motor: !!p.motor }); } } else if (p && known(p.id) && !out.parts.some(q => q.id === p.id)) {
      const q = { id: p.id, n: whole(p.n, 1, p.id === 'led' ? 60 : 8) }, P = PARTS[p.id];
      if (P.shelf) {
        if (p.use && typeof p.use === 'object') { const use = {}; for (const [role] of P.ask) if (has(p.use, role) && ['i', 'o', 'a'].includes(p.use[role])) use[role] = p.use[role]; if (Object.keys(use).length) q.use = use; }
        if (Array.isArray(p.ma)) { const a = whole(p.ma[0], 0, 9999), b = Math.max(a, whole(p.ma[1], 0, 9999)); q.ma = [a, b, Math.max(b, whole(p.ma[2], 0, 9999))]; }
      }
      out.parts.push(q);
    }
    for (const w of wires(out)) { const v = x.pins && x.pins[w.key]; if (Number.isInteger(v) && v >= 0 && v <= 99) out.pins[w.key] = v; }
    return out;
  }
  const api = { BOARDS, PARTS, POWER, SOURCES, WHY, WIRE, boardMa, loss, part, addShelf, LABEL, wires, choose, check, list, clean };
  if (typeof module !== 'undefined') module.exports = api; else root.RR = api;
})(this);
