// RobotReady: the rules. No page code here, so node can test it (test.js).
(function (root) {
  'use strict';
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  // Pins: ESP-IDF v6.1.1 GPIO pages; strapping pins: "Boot Configurations" in each chip's datasheet.
  const BOARDS = {
    esp32: { name: 'ESP32 (WROOM, DevKit)', pins: [...range(0, 19), 21, 22, 23, 25, 26, 27, ...range(32, 39)], flash: range(6, 11), maybe: [16, 17], strap: [0, 2, 5, 12, 15], inOnly: range(34, 39), usb: [], uart: [1, 3], adc1: range(32, 39), adc2: [0, 2, 4, 12, 13, 14, 15, 25, 26, 27], good: [21, 22, 23, 19, 18, 25, 26, 27, 13, 14, 4, 32, 33], i2s: 2, pwm: 16 },
    s3: { name: 'ESP32-S3', pins: [...range(0, 21), ...range(26, 48)], flash: range(26, 32), maybe: range(33, 37), strap: [0, 3, 45, 46], inOnly: [], usb: [19, 20], uart: [43, 44], adc1: range(1, 10), adc2: range(11, 20), good: [8, 9, 4, 5, 6, 7, 15, 16, 17, 18, 10, 11, 12, 13, 14, 21, 38, 39, 40, 41, 42, 47, 48, 1, 2], i2s: 2, pwm: 8 },
    c3: { name: 'ESP32-C3', pins: range(0, 21), flash: range(12, 17), maybe: [], strap: [2, 8, 9], inOnly: [], usb: [18, 19], uart: [20, 21], feed: [11], adc1: range(0, 4), adc2: [5], good: [4, 5, 6, 7, 10, 3, 1, 0], i2s: 1, pwm: 6 },
  };
  // mA from the 5 V side: [resting, usual, worst moment]. Starting values, not promises:
  // sellers' sheets disagree (an SG90 is listed from 360 to 750 mA stalled), so the higher one is used.
  // pins: o = output, i = input, a = analog input, c/d = the shared I2C wires.
  // v: which supply wire it needs ('5' = 5 V, '3' = 3.3 V); addr: its usual I2C address; pwm: PWM channels it uses.
  const PARTS = {
    sg90: { name: 'SG90 servo', v: '5', pwm: 1, ma: [10, 250, 750], pins: { signal: 'o' }, motor: 1 },
    mg996: { name: 'MG996R servo', v: '5', pwm: 1, ma: [10, 500, 2500], pins: { signal: 'o' }, motor: 1 },
    tt: { name: 'TT gear motor', v: 'm', ma: [0, 250, 1200], pins: {}, motor: 1, needsDriver: 1 },
    tb6612: { name: 'TB6612 motor driver (2 motors)', v: '3', pwm: 2, ma: [2, 5, 10], pins: { ain1: 'o', ain2: 'o', pwma: 'o', bin1: 'o', bin2: 'o', pwmb: 'o' }, driver: 2 },
    l298: { name: 'L298N motor driver (2 motors)', v: '5', pwm: 2, ma: [20, 40, 70], pins: { in1: 'o', in2: 'o', ena: 'o', in3: 'o', in4: 'o', enb: 'o' }, driver: 2, drop: 1 },
    oled: { name: 'OLED screen (I2C)', v: '3', addr: '0x3C', ma: [10, 25, 40], pins: { sda: 'd', scl: 'c' } },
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
  const BOARD_MA = [80, 160, 500];
  // ma: what it can give at 5 V. wh: energy inside a battery, null = from the wall.
  const POWER = {
    usb: { name: 'Computer USB port', ma: 500, wh: null },
    a2: { name: '5 V 2 A adapter', ma: 2000, wh: null },
    a4: { name: '5 V 4 A adapter', ma: 4000, wh: null },
    li1: { name: '1 lithium cell + 5 V 2 A board', ma: 2000, wh: 9, li: 1 },
    li2: { name: '2 lithium cells in series + 5 V 3 A converter', ma: 3000, wh: 18, li: 1 },
    block: { name: '9 V block battery', ma: 100, wh: 4, block: 1 },
  };
  // A part from the list, or one the visitor described ('own').
  const part = p => {
    if (p.id !== 'own') return PARTS[p.id];
    const pins = {};
    for (let i = 1; i <= p.out; i++) pins['out' + i] = 'o';
    for (let i = 1; i <= p.in; i++) pins['in' + i] = 'i';
    return { name: p.name, ma: p.ma, pins, motor: p.motor ? 1 : 0, own: 1, v: '' };
  };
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
      const free = B.good.concat(w.kind === 'i' || w.kind === 'a' ? B.inOnly : []);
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
    const rails = [rail('main', d.power, [0, 1, 2].map(k => BOARD_MA[k] + sum(k, p => !split || !isMotor(p))), !split && motors.length > 0)];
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
    // Two supplies at once: Espressif calls USB, the 5V pin and the 3V3 pin mutually exclusive, and every upload needs USB.
    if (d.power !== 'usb') say('care', 'twopower');
    // parts
    const tt = d.parts.filter(p => part(p).needsDriver).reduce((s, p) => s + p.n, 0);
    const room = d.parts.reduce((s, p) => s + (part(p).driver || 0) * p.n, 0);
    if (tt > room) say('stop', 'driver', { n: tt, have: room });
    if (d.parts.some(p => part(p).drop)) say('care', 'drop');
    if (d.parts.some(p => part(p).fiveVoltOut)) say('care', 'echo');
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
      if (B.inOnly.includes(pin) && w.part === 'button') say('care', 'nopull', at);
      if (w.kind === 'a' && !B.adc1.includes(pin)) {
        if (!B.adc2.includes(pin)) say('stop', 'noadc', at);
        else if (d.wifi) say('stop', 'adc2', at);
      }
      if (B.strap.includes(pin)) say('care', 'strap', at);
      if (B.maybe.includes(pin)) say('care', 'psram', at);
      if (B.usb.includes(pin)) say('care', 'usbpin', at);
      if (B.uart.includes(pin)) say('care', 'uart', at);
      if (B.feed && B.feed.includes(pin)) say('stop', 'feed', at);
    }
    const rank = { stop: 0, todo: 1, care: 2 };
    notes.sort((a, b) => rank[a.level] - rank[b.level]);
    return { rails, notes };
  }
  // Every wire of the robot, power included: [part, its pin, where it goes, colour].
  function list(d) {
    const out = [], strong = d.motorsFrom === 'two' ? 'M+' : 'S+'; // motors never hang on the board's own 5V pin
    out.push({ who: 'BOARD', pin: '5V / VIN', to: 'S+', colour: 'plus' }, { who: 'BOARD', pin: 'GND', to: 'GND', colour: 'ground' });
    d.parts.forEach((p, i) => {
      const P = part(p), name = P.name.replace(/ \(.*\)/, '');
      const units = P.chain ? 1 : p.n;
      for (let u = 0; u < units; u++) {
        const who = units > 1 ? name + ' ' + (u + 1) : name, add = (pin, to, colour) => out.push({ who, pin, to, colour });
        if (P.v === 'm') { add('+ / −', 'DRV', 'signal'); continue; }
        if (P.own) { add('+', '?', 'plus'); add('GND', 'GND', 'ground'); }
        else if (p.id === 'tb6612') { add('VCC', '3V3', 'plus'); add('VM', strong, 'plus'); add('STBY', '3V3', 'plus'); add('GND', 'GND', 'ground'); }
        else if (p.id === 'l298') { add('12V', strong, 'plus'); add('5V', '5V', 'plus'); add('GND', 'GND', 'ground'); }
        else if (P.v) { add('VCC', P.v === '3' ? '3V3' : P.motor || p.id === 'led' || p.id === 'amp' || p.id === 'relay' ? (P.motor ? strong : 'S+') : '5V', 'plus'); add('GND', 'GND', 'ground'); }
        if (p.id === 'mic') add('L/R', 'GND', 'ground');
        if (p.id === 'button') add('2', 'GND', 'ground');
        for (const role of Object.keys(P.pins)) { const v = d.pins[i + '.' + u + '.' + role]; out.push({ who, pin: p.id === 'button' ? '1' : role.toUpperCase(), to: v == null || v === '' ? '?' : 'GPIO ' + v, colour: 'signal', via: !!(P.fiveVoltOut && P.pins[role] === 'i') }); }
      }
    });
    return out;
  }
  const api = { BOARDS, PARTS, POWER, BOARD_MA, part, wires, choose, check, list };
  if (typeof module !== 'undefined') module.exports = api; else root.RR = api;
})(this);
