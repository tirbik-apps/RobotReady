// The robot on a bench in 3D, in millimetres. Plain WebGL, no library, nothing is fetched.
// Board pins stand in the order of Espressif's own boards (header tables of the user guides:
// ESP32-DevKitC V4, ESP32-S3-DevKitC-1, ESP32-C3-DevKitM-1). Outer sizes of the boards are close, not exact.
(function (root) {
  'use strict';
  const HEAD = {
    esp32: { w: 28, l: 55, a: ['3V3', 'EN', 36, 39, 34, 35, 32, 33, 25, 26, 27, 14, 12, 'GND', 13, 9, 10, 11, '5V'], b: ['GND', 23, 22, 1, 3, 21, 'GND', 19, 18, 5, 17, 16, 4, 0, 2, 15, 8, 7, 6] },
    s3: { w: 25.5, l: 63, a: ['3V3', '3V3', 'RST', 4, 5, 6, 7, 15, 16, 17, 18, 8, 3, 46, 9, 10, 11, 12, 13, 14, '5V', 'GND'], b: ['GND', 43, 44, 1, 2, 42, 41, 40, 39, 38, 37, 36, 35, 0, 45, 48, 47, 21, 20, 19, 'GND', 'GND'] },
    c3: { w: 25.5, l: 43, a: ['GND', '3V3', '3V3', 2, 3, 'GND', 'RST', 'GND', 0, 1, 10, 'GND', '5V', '5V', 'GND'], b: ['GND', 21, 20, 'GND', 9, 8, 'GND', 7, 6, 5, 4, 'GND', 18, 19, 'GND'] },
  };
  // Size of each part: width, depth, height. x = from its data sheet or shop page, others are usual sizes.
  const SIZE = { sg90: [23, 12, 26, 'x'], mg996: [40.7, 19.7, 42.9, 'x'], tt: [70, 22, 19], tb6612: [20, 20, 4], l298: [43, 43, 27], oled: [27, 27, 4], oled242: [61.5, 39.5, 5, 'x'], mic: [14, 14, 3, 'x'], amp: [19.4, 17.8, 3, 'x'], sonar: [45, 20, 15, 'x'], line: [32, 14, 8], led: [10, 10, 3], mpu: [21, 16, 3], tof: [25, 13, 3], buzzer: [18, 15, 11], relay: [43, 17, 17], button: [12, 12, 8], own: [30, 22, 10] };
  const MORE = typeof module !== 'undefined' ? require('./parts.js') : root.MORE;
  const SHAPE = { mg90: 'sg90', fs90r: 'sg90', sg90x: 'sg90', sh1106: 'oled' }; for (const k in MORE) SIZE[k] = MORE[k].size;
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
  const PCB = '#1c4f8a', DARK = '#1a2226', METAL = '#c3ccd0', GOLD = '#d9b356';
  const LINE = ['#ffd23f', '#6cc5ff', '#ff9f5a', '#c9a7ff', '#7fe0a3', '#f4f1e8'];

  // ---- small solids: every corner is place, direction, colour (9 numbers)
  const tri = (v, a, b, c, n, k) => { for (const p of [a, b, c]) v.push(p[0], p[1], p[2], n[0], n[1], n[2], k[0], k[1], k[2]); };
  const quad = (v, a, b, c, d, n, k) => { tri(v, a, b, c, n, k); tri(v, a, c, d, n, k); };
  function box(v, x, y, z, w, d, h, colour) { // centre of the bottom, size
    const k = hex(colour), X = x - w / 2, Y = y - d / 2, A = x + w / 2, B = y + d / 2, C = z + h;
    quad(v, [X, Y, C], [A, Y, C], [A, B, C], [X, B, C], [0, 0, 1], k); quad(v, [X, Y, z], [X, B, z], [A, B, z], [A, Y, z], [0, 0, -1], k);
    quad(v, [X, Y, z], [A, Y, z], [A, Y, C], [X, Y, C], [0, -1, 0], k); quad(v, [X, B, z], [X, B, C], [A, B, C], [A, B, z], [0, 1, 0], k);
    quad(v, [X, Y, z], [X, Y, C], [X, B, C], [X, B, z], [-1, 0, 0], k); quad(v, [A, Y, z], [A, B, z], [A, B, C], [A, Y, C], [1, 0, 0], k);
  }
  function rod(v, x, y, z, r, h, colour, axis) { // round, along z, or along x or y
    const k = hex(colour), N = r < 2.2 ? 12 : 28, at = (c, s, t) => axis === 'y' ? [x + c, y + t, z + s] : axis === 'x' ? [x + t, y + c, z + s] : [x + c, y + s, z + t], dir = (c, s, t) => axis === 'y' ? [c, t, s] : axis === 'x' ? [t, c, s] : [c, s, t];
    for (let i = 0; i < N; i++) {
      const a = i / N * 2 * Math.PI, b = (i + 1) / N * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), e = Math.cos(b), f = Math.sin(b), P = [at(c * r, s * r, 0), at(e * r, f * r, 0), at(e * r, f * r, h), at(c * r, s * r, h)], n1 = dir(c, s, 0), n2 = dir(e, f, 0);
      for (const [q, n] of [[0, n1], [1, n2], [2, n2], [0, n1], [2, n2], [3, n1]]) v.push(...P[q], ...n, ...k); // round, so the light runs softly over it
      tri(v, at(0, 0, h), at(c * r, s * r, h), at(e * r, f * r, h), dir(0, 0, 1), k); tri(v, at(0, 0, 0), at(c * r, s * r, 0), at(e * r, f * r, 0), dir(0, 0, -1), k);
    }
  }
  function cable(v, a, b, colour, r, lift) { // a soft arc from a to b
    const k = hex(colour), N = 18, M = 6, up = lift, path = [];
    for (let i = 0; i <= N; i++) { const t = i / N, q = 1 - t, c = 3 * q * q * t, d = 3 * q * t * t, e = t * t * t, f = q * q * q; path.push([a[0] * (f + c) + b[0] * (d + e), a[1] * (f + c) + b[1] * (d + e), a[2] * f + (a[2] + up) * c + (b[2] + up) * d + b[2] * e]); }
    let before = null;
    path.forEach((p, i) => {
      const n = path[Math.min(N, i + 1)], o = path[Math.max(0, i - 1)], t = norm([n[0] - o[0], n[1] - o[1], n[2] - o[2]]), s = norm(cross(t, Math.abs(t[2]) > .95 ? [1, 0, 0] : [0, 0, 1])), u = cross(s, t), ring = [];
      for (let j = 0; j < M; j++) { const g = j / M * 2 * Math.PI, d = [0, 1, 2].map(q => s[q] * Math.cos(g) + u[q] * Math.sin(g)); ring.push([p.map((x, q) => x + d[q] * r), d]); }
      if (before) for (let j = 0; j < M; j++) { const h = (j + 1) % M; for (const [A, B, C] of [[before[j], before[h], ring[h]], [before[j], ring[h], ring[j]]]) for (const w of [A, B, C]) v.push(...w[0], ...w[1], ...k); }
      before = ring;
    });
  }
  const norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  // ---- one part, standing at x, y. side = where the board is (-1 left, 1 right). Moving things go to `moves`.
  function solid(v, name, x, y, side, n, moves, key) {
    const id = SHAPE[name] || name, S = (MORE[name] || {}).sim, [w, d, h] = SIZE[name], still = colour => box(v, x, y, 0, w, d, h, colour);
    const move = (kind, about, make, more) => { const q = []; make(q); moves.push(Object.assign({ kind, about, v: q, key }, more)); };
    if (id === 'sg90' || id === 'mg996') {
      const c = name === 'fs90r' ? '#2f8f5b' : id === 'sg90' ? '#2f6fb5' : '#24292c'; still(c); box(v, x, y, h * .7, w * 1.4, d, 2.5, c); rod(v, x - w * .22, y, h, d * .4, 4, c);
      move(name === 'fs90r' ? 'spin' : 'swing', [x - w * .22, y], q => { rod(q, x - w * .22, y, h + 4, 3.5, 2, '#f4f1e8'); box(q, x - w * .22 + w * .35, y, h + 4.5, w * .7, 4.5, 1.6, '#f4f1e8'); });
    } else if (id === 'tt') {
      box(v, x, y, 0, w, d, h, '#d9a300'); rod(v, x + w / 2, y, h / 2, 9, 8, METAL, 'x');
      rod(v, x - w * .3, y - d / 2 - 14, 11 + 0, 32 / 2 + 8, 10, '#1a2226', 'y'); // the wheel hangs beside the table edge in real life; here it stands lifted
      move('roll', [x - w * .3, 11], q => { for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * Math.PI; box(q, x - w * .3 + Math.cos(a) * 13, y - d / 2 - 14.6, 11 + Math.sin(a) * 13 - 2.5, 5, 1.4, 5, '#ffd23f'); } });
    } else if (id === 'tb6612') { still('#a3262a'); box(v, x, y, h, 8, 6, 1.5, DARK); }
    else if (id === 'l298') { box(v, x, y, 0, w, d, 2, '#a3262a'); box(v, x + 6, y, 2, 15, 25, 25, DARK); for (const s of [-1, 1]) box(v, x, y + s * 17, 2, 10, 7, 10, '#2f6fb5'); rod(v, x - 13, y + 5, 2, 5, 11, METAL); }
    else if (id === 'oled' || id === 'oled242') { box(v, x, y, 0, w, d, 1.6, PCB); box(v, x, y, 1.6, w * .94, d * .68, h - 1.6, '#0b0f11'); move('blink', [x, y], q => { for (const s of [-1, 1]) box(q, x + s * w * .19, y, h, w * .13, d * .3, .5, '#9fe8ff'); }, { face: [x, y, h + .2, w * .86, d * .6, '#9fe8ff'] }); }
    else if (S === 'tft') { box(v, x, y, 0, w, d, 1.6, '#1f4f8f'); const px = MORE[id].px, a = Math.min(w * .92, (d - 9) * px[0] / px[1]), b = a * px[1] / px[0]; box(v, x, y + d / 2 - b / 2 - 2.5, 1.6, a + 1.5, b + 2, h - 1.6, '#0b0f11'); move('blink', [x, y], q => { box(q, x, y + d / 2 - b / 2 - 2.5, h, a * .5, b * .1, .2, '#ff8a5c'); }, { face: [x, y + d / 2 - b / 2 - 2.5, h + .25, a, b, '#9fe8ff'] }); }
    else if (id === 'n20') { box(v, x - 4, y, 0, w - 8, d, h, METAL); rod(v, x + w / 2 - 8, y, h / 2, 1.5, 8, GOLD, 'x'); move('roll', [x + w / 2 - 2, h / 2], q => box(q, x + w / 2 - 2, y - 3, h / 2 - 3.5, 3, 1.4, 7, '#ffd23f')); }
    else if (S === 'step4') { box(v, x, y - d / 2 + 13, 0, w, 26, 1.6, '#2f8f5b'); box(v, x, y - d / 2 + 12, 1.6, 20, 7, 5, DARK); rod(v, x, y + d / 2 - 14.5, 0, 14, h, METAL); move('spin', [x, y + d / 2 - 14.5], q => { rod(q, x, y + d / 2 - 14.5, h, 2.5, 8, GOLD); box(q, x + 6, y + d / 2 - 14.5, h + 6, 12, 3, 1.6, '#f4f1e8'); }); }
    else if (S === 'lcd') { box(v, x, y, 0, w, d, h - 7, '#2f8f5b'); box(v, x, y, h - 7, w * .9, d * .66, 7, DARK); move('blink', [x, y], q => box(q, x, y, h, w * .8, d * .45, .3, '#2c62c9'), { face: [x, y, h + .6, w * .78, d * .42, '#f4f8ff'], keep: 1 }); }
    else if (S === 'matrix') { still('#1a1416'); move('blink', [x, y], q => box(q, x, y, h, w * .2, d * .2, .4, '#ff4a3d'), { face: [x, y, h + .3, w * .96, d * .96, '#ff4a3d'] }); }
    else if (id === 'pir') { box(v, x, y, 0, w, d, 1.6, '#2f8f5b'); rod(v, x, y, 1.6, 11.5, 11, '#f4f1e8'); rod(v, x, y, 12.6, 8, 8, '#e4e0d4'); }
    else if (S === 'stick' || S === 'knob' || id === 'pot') { box(v, x, y, 0, w, d, S === 'stick' ? 14 : 7, id === 'pot' ? METAL : DARK); move('press', [x, y], q => rod(q, x, y, S === 'stick' ? 14 : 7, S === 'stick' ? 9 : 3, h - (S === 'stick' ? 14 : 7), S === 'stick' ? '#30383c' : METAL)); }
    else if (id === 'gas') { box(v, x, y, 0, w, d, 1.6, PCB); rod(v, x, y, 1.6, 9, 18, METAL); }
    else if (S === 'dht') { still(name === 'dht11' ? '#3f8fc9' : '#f4f1e8'); for (let i = 0; i < 4; i++) box(v, x, y - d * .3 + i * d * .2, h, w * .7, .9, .5, DARK); }
    else if (id === 'lamp' || id === 'rgb') { if (id === 'rgb') box(v, x, y, 0, w, d, 1.6, PCB); rod(v, x, y, 0, 2.5, h, '#f4f1e8'); move('colour', [x, y], q => rod(q, x, y, h - 3, 2.8, 3.3, '#ffffff'), { nth: 0 }); }
    else if (id === 'limit') { still(DARK); move('press', [x, y], q => box(q, x, y, h + 2, w * .9, 3, .8, METAL)); }
    else if (S) { box(v, x, y, 0, w, d, 1.6, PCB); if (h > 4) box(v, x + w * .2, y, 1.6, w * .35, d * .7, h - 1.6, '#2f8f5b'); box(v, x - w * .12, y, 1.6, Math.min(6, w * .4), Math.min(6, d * .4), 1.2, DARK); }
    else if (id === 'mic') { rod(v, x, y, 0, w / 2, 1.6, '#5b3a94'); box(v, x, y, 1.6, 4.7, 3.8, 1, GOLD); move('pulse', [x, y], q => rod(q, x, y, 2.6, 1.2, .6, '#7fe0a3')); }
    else if (id === 'amp') { box(v, x, y, 0, w, d, 1.6, PCB); box(v, x, y, 1.6, 3, 3, 1, DARK); box(v, x, y + 5, 1.6, 8, 6, 8, '#2f8f5b'); rod(v, x, y + 34, 0, 20, 12, '#2a3236'); move('pulse', [x, y + 34], q => rod(q, x, y + 34, 12, 13, 2, '#4c5b60')); }
    else if (id === 'sonar') { box(v, x, y + 4, 0, w, 2, 20, PCB); for (const s of [-1, 1]) rod(v, x + s * 13, y - 9, 11, 8, 12, METAL, 'y'); move('wave', [x, y], q => { for (const s of [-1, 1]) rod(q, x + s * 13, y - 10.5, 11, 5.5, 1.4, '#ffd23f', 'y'); }); }
    else if (id === 'led') { const per = Math.min(n, 8); for (let i = 0; i < n; i++) { const X = x + (i % 8 - (per - 1) / 2) * 10, Y = y + Math.floor(i / 8) * 10; box(v, X, Y, 0, 9.6, 9.6, 1.4, '#f4f1e8'); move('colour', [X, Y], q => box(q, X, Y, 1.4, 5, 5, 1.6, '#ffffff'), { nth: i }); } }
    else if (id === 'button') { still(DARK); move('press', [x, y], q => rod(q, x, y, h, 3.6, 3.5, '#c5423a')); }
    else if (id === 'buzzer') { box(v, x, y, 0, w, d, 1.6, PCB); rod(v, x, y, 1.6, 6, 9, DARK); move('pulse', [x, y], q => rod(q, x, y, 10.6, 1.6, .8, GOLD)); }
    else if (id === 'relay') { box(v, x, y, 0, w, d, 1.6, PCB); box(v, x + 2, y, 1.6, 19, 15, 15, '#2f6fb5'); box(v, x - 16, y, 1.6, 8, 15, 10, '#2f8f5b'); }
    else if (id === 'own') still('#6d857c');
    else { box(v, x, y, 0, w, d, 1.6, PCB); box(v, x, y, 1.6, 4, 4, 1.4, DARK); if (id === 'line') { rod(v, x - 11, y - 2.5, 1.6, 2.4, 6, '#22282b'); rod(v, x - 11, y + 3.5, 1.6, 2.4, 6, '#dbe7ee'); } }
  }
  const HOLE = 2.54;

  const sizeOf = t => t.P.shelf ? t.P.size : SIZE[t.p.id];
  // A board from the shelf: its own picture, cut out along its real outline and as thick as the board, with the big chips
  // standing on it. The pins are where they are on the real board.
  function skin(P, x, y) {
    const [w, h, t] = P.size, v = [], X = x - w / 2, Y = y + h / 2, n = [0, 0, 1], at = (px, py, z, s) => [X + px, Y - py, z, 0, 0, 1, px / w, py / h, s], lie = (a, b, c, d, z, s) => v.push(...at(a, b, z, s), ...at(a, d, z, s), ...at(c, d, z, s), ...at(a, b, z, s), ...at(c, d, z, s), ...at(c, b, z, s));
    const foot = 3, steps = Math.max(5, Math.ceil(t / .28)); for (let i = 0; i < steps; i++) lie(0, 0, w, h, foot + t * i / steps, .42); lie(0, 0, w, h, foot + t, 1);
    const up = []; if (t < 2) for (const [a, b, c, d] of P.chips) { const q = foot + t + Math.min(2.6, .7 + Math.min(c, d) * .12), cx = X + a + c / 2, cy = Y - b - d / 2; box(up, cx, cy, foot + t, c, d, q - foot - t - .02, '#16191b'); lie(a, b, a + c, b + d, q, 1.08); }
    return { v, up, top: foot + t };
  }

  // Small things that make a part look like itself: printed names, screw holes, little chips.
  const print_ = (skins, key, text, x, y, z, w, h, fg, bg) => { const v = [], c = [[-1, 1, 0, 0], [-1, -1, 0, 1], [1, -1, 1, 1], [-1, 1, 0, 0], [1, -1, 1, 1], [1, 1, 1, 0]]; for (const [a, b, s, t] of c) v.push(x + a * w / 2, y + b * h / 2, z, 0, 0, 1, s, t, 1); skins.push({ id: ['text', fg, bg || '', Math.round(w / h * 64), text].join('|'), key, v }); };
  const HOLED = ['l298', 'amp', 'line', 'relay', 'oled', 'oled242', 'mpu', 'tof', 'pir', 'gas', 'buzzer'];
  function trim(v, skins, id, P, x, y, S, key) {
    const [w, d, h] = S, short = P.name.replace(/ .*/, '').slice(0, 12);
    if (P.motor && !P.needsDriver && P.pins.signal) { for (const s of [-1, 1]) { rod(v, x + s * w * .61, y, h * .7 + 2.5, 1.2, .12, '#0b0f11'); } print_(skins, key, short, x + w * .2, y, h + .06, w * .46, d * .5, '#f4f1e8', '#15304f'); return; }
    const flat = P.sim !== 'matrix' && (h <= 6 || HOLED.includes(id) || P.sim === 'lcd'); if (!flat || ['button', 'mic', 'tb6612', 'own', 'led', 'lamp', 'limit'].includes(id) || P.chain) { if (id === 'tb6612') print_(skins, key, 'TB6612', x, y, h + 1.55, 7, 2.6, '#cfd8dc'); return; }
    const z = P.sim === 'lcd' ? h - 7 : 1.6; if (w >= 14 && d >= 10) for (const a of [-1, 1]) for (const b of [-1, 1]) { rod(v, x + a * (w / 2 - 2.4), y + b * (d / 2 - 2.4), z, 1.7, .08, GOLD); rod(v, x + a * (w / 2 - 2.4), y + b * (d / 2 - 2.4), z + .08, 1.05, .05, '#0b0f11'); }
    let r = 7; for (const c of id) r = (r * 31 + c.charCodeAt(0)) % 9973; const next = () => (r = (r * 137 + 71) % 9973) / 9973;
    if (w >= 12 && P.sim !== 'lcd' && !/^oled|^sh1106/.test(id)) for (let i = 0; i < 6; i++) box(v, x + (next() - .5) * (w - 6), y + (next() - .5) * (d - 6), z, 1.6, .8, .6, i % 2 ? '#c9a56a' : '#2a2f33');
    if (w >= 14 && d >= 12 && !/^oled|^sh1106/.test(id)) print_(skins, key, short, x, y - d / 2 + 2, z + .07, Math.min(w - 9, short.length * 1.5), 2.2, '#f4f8fa');
  }

  // ---- the whole robot as solids: nothing here needs a browser, so node can test it
  function scene(d, bad) {
    const RR = root.RR || require('./check.js'), B = HEAD[d.board], fixed = [], moves = [], skins = [], items = [], cables = [], pins = {}, all = RR.wires(d), list = RR.list(d);
    box(fixed, 0, 0, 0, B.w, B.l, 1.6, DARK); box(fixed, 0, B.l / 2 - 11, 1.6, 18, 18, 3, METAL); box(fixed, 0, -B.l / 2 + 3, 1.6, 9, 8, 3.2, METAL);
    print_(skins, 'BOARD', { esp32: 'ESP32', s3: 'ESP32-S3', c3: 'ESP32-C3' }[d.board], 0, B.l / 2 - 11, 4.65, 15, 4, '#3b4549'); box(fixed, 0, B.l / 2 - 1, 1.6, 15, 1.6, .12, GOLD);
    for (const s of [-1, 1]) { box(fixed, s * B.w * .27, -B.l / 2 + 6, 1.6, 4, 3, 1.4, METAL); rod(fixed, s * B.w * .27, -B.l / 2 + 6, 3, .9, .5, '#2a2f33'); }
    box(fixed, 0, -B.l * .12, 1.6, 5, 5, .9, '#23292c'); box(fixed, -5, -B.l * .22, 1.6, 6, 3.4, 1.5, '#23292c'); box(fixed, 5.5, -B.l * .2, 1.6, 2, 2, .8, '#f4f1e8'); for (let i = 0; i < 6; i++) box(fixed, (i - 2.5) * 2.6, -B.l * .05 + (i % 2) * 1.6, 1.6, 1.5, .8, .6, i % 2 ? '#c9a56a' : '#2a2f33');
    [[B.a, -1], [B.b, 1]].forEach(([names, s]) => names.forEach((name, i) => { const at = [s * (B.w / 2 - 1.3), ((names.length - 1) / 2 - i) * HOLE, 4]; box(fixed, at[0], at[1], 1.6, 1.6, 1.6, 2.4, GOLD); (pins[name] = pins[name] || []).push({ at, side: s }); }));
    const units = []; d.parts.forEach((p, i) => { const P = RR.part(p), m = P.chain ? 1 : p.n; for (let u = 0; u < m; u++) units.push({ p, P, i, u, name: (P.shelf ? P.name.replace(/^(Adafruit|SparkFun) /, '').split(/ [-–] |, | \/ /)[0].split(' ').reduce((s, w) => s.length + w.length > 24 && s ? s : (s + ' ' + w).trim(), '') : P.name.replace(/ \(.*\)/, '')) || '?', tag: m > 1 ? u + 1 : 0, w: all.filter(w => w.key.startsWith(i + '.' + u + '.')) }); });
    const depth = [0, 0];
    for (const t of units) { // each part goes to the side where most of its pins are, unless that side is much longer already
      const S = sizeOf(t), want = t.w.reduce((s, w) => { const q = pins[d.pins[w.key]]; return s + (q ? q[0].side : 0); }, 0), rows = t.P.chain ? Math.ceil(t.p.n / 8) : 1;
      t.d = (t.p.id === 'amp' ? 56 : t.p.id === 'tt' ? 46 : S[1] + (rows - 1) * 10) + 20; t.half = (t.P.chain ? Math.min(t.p.n, 8) * 10 : S[0] * (t.P.motor && !t.P.needsDriver ? 1.4 : 1)) / 2;
      let k = want < 0 ? 0 : want > 0 ? 1 : depth[0] <= depth[1] ? 0 : 1; if (depth[k] > depth[1 - k] + 110) k = 1 - k; t.k = k; depth[k] += t.d;
    }
    for (const k of [0, 1]) { // many parts stand in several rows, not in one endless one
      const mine = units.filter(t => t.k === k), most = depth[k] > 330 ? depth[k] / Math.ceil(Math.sqrt(depth[k] / 200)) + 40 : 1e9, rows = [[]]; let y = 0; depth[k] = 0;
      for (const t of mine) { if (y && y + t.d > most) { rows.push([]); y = 0; } t.at = y; y += t.d; rows[rows.length - 1].push(t); }
      let out = 48; for (const r of rows) { const wide = Math.max(0, ...r.map(t => t.half)), sum = r.reduce((s, t) => s + t.d, 0); for (const t of r) { t.sum = sum; t.out = out + (rows.length > 1 ? wide : t.half); } out += wide * 2 + 34; depth[k] = Math.max(depth[k], sum); }
    }
    const need = r => r.k ? 1 : -1, power = [], supplyY = Math.max(B.l, depth[0], depth[1]) / 2 + 40;
    const supply = (x, name, colour) => { box(fixed, x, supplyY, 0, 46, 28, 22, colour); box(fixed, x - 8, supplyY - 16, 0, 9, 6, 8, '#2f8f5b'); box(fixed, x + 8, supplyY - 16, 0, 9, 6, 8, '#2f8f5b'); print_(skins, name, RR.POWER[name === 'M+' ? d.power2 : d.power].name.replace(/ (adapter|port|board|battery|converter)$/, '').slice(0, 22), x, supplyY + 3, 22.06, 40, 6, '#f4f1e8'); items.push({ key: name, supply: name, at: [x, supplyY, 24], r: 27 }); return { plus: [x - 8, supplyY - 16, 8], minus: [x + 8, supplyY - 16, 8] }; };
    const S1 = supply(0, 'S+', '#30383c'), twoRails = d.motorsFrom === 'two' && d.parts.some(p => RR.part(p).motor), S2 = twoRails ? supply(62, 'M+', '#4a3a2a') : S1;
    let c = 0; const outs = [], motors = [];
    for (const t of units) {
      const side = need(t), x = side * (B.w / 2 + t.out), y = t.sum / 2 - t.at - t.d / 2 - (t.p.id === 'amp' ? 14 : 0) + (t.p.id === 'tt' ? 6 : 0), S = sizeOf(t), key = t.i + '.' + t.u, mine = list.filter(q => q.i === t.i && q.u === t.u);
      let made = null; if (t.P.shelf) { made = skin(t.P, x, y); fixed.push(...made.up); skins.push({ id: t.p.id, key, v: made.v }); for (const l of Object.values(t.P.at)) for (const [px, py] of l) box(fixed, x - S[0] / 2 + px, y + S[1] / 2 - py, 0, .64, .64, 3, GOLD); }
      else { solid(fixed, t.p.id, x, y, -side, t.p.n, moves, key); trim(fixed, skins, t.p.id, t.P, x, y, S, key); }
      items.push({ key, i: t.i, u: t.u, name: t.name, tag: t.tag, n: t.P.chain ? t.p.n : 1, at: [x, y, S[2] + 4], r: Math.max(t.half, S[1] / 2) + 4, size: S });
      if (t.p.id === 'amp') for (const s of [-1, 1]) cables.push({ key, wire: '', from: [x + s * 2, y + 5, 9.5], to: [x + s * 9, y + 17, 10], colour: s < 0 ? '#d8453b' : '#f4f1e8', r: .7, lift: 6 });
      const edge = x - side * (t.half - 1.2), z = 3;
      if (t.P.driver) for (let m = 0; m < t.P.driver; m++) outs.push([0, 1].map(q => { const real = made && t.P.at['out' + (m * 2 + q + 1)], p = real ? [x - S[0] / 2 + real[0][0], y + S[1] / 2 - real[0][1], made.top] : [x + side * (t.half - 1.2), y + (m * 2 + q - t.P.driver + .5) * HOLE, z]; if (!real) box(fixed, p[0], p[1], 1.6, 1.6, 1.6, 2, GOLD); return p; }));
      if (t.P.needsDriver) motors.push([key, [-1, 1].map(q => [x + (made ? -side * (S[0] / 2 - 1) : t.p.id === 'tt' ? S[0] * .32 : -side * (S[0] / 2 - 1)), y + q * 3, made ? made.top : S[2] * .55])]);
      mine.forEach((q, j) => {
        const role = q.wire ? q.wire.split('.')[2] : q.colour === 'plus' ? '+' : 'gnd', real = made && t.P.at[role], spot = real && real[0], from = spot ? [x - S[0] / 2 + spot[0], y + S[1] / 2 - spot[1], made.top] : [edge, y + (t.P.sim === 'step4' ? 13 - S[1] / 2 : 0) + ((mine.length - 1) / 2 - j) * HOLE, z]; let to = null, colour = q.colour === 'plus' ? '#d8453b' : q.colour === 'ground' ? '#0c1113' : LINE[c++ % LINE.length], fault = false;
        if (q.to === 'SPK' || q.to === '?' || q.to === 'DRV') return;
        if (!made) box(fixed, from[0], from[1], 1.6, 1.6, 1.6, 2, GOLD);
        if (q.to === 'S+') to = S1.plus; else if (q.to === 'M+') to = S2.plus; else if (q.to === 'GND') to = near(pins.GND, from); else if (q.to === '3V3' || q.to === '5V') to = near(pins[q.to], from);
        else { const g = pins[+q.to.slice(5)]; if (!g) return; to = near(g, from); fault = q.wire && bad[q.wire] === 'stop'; }
        cables.push({ key, wire: q.wire || '', from, to, colour: fault ? '#ff4a3d' : colour, r: fault ? 1.1 : .7, lift: 16 + (j % 5) * 3 + Math.hypot(from[0] - to[0], from[1] - to[1]) * .1 });
      });
    }
    motors.forEach(([key, ends], m) => { if (outs[m]) ends.forEach((e, q) => cables.push({ key, wire: '', from: e, to: outs[m][q], colour: q ? '#3f7fd6' : '#f0a23a', r: .8, lift: 14 + Math.hypot(e[0] - outs[m][q][0], e[1] - outs[m][q][1]) * .12 })); });
    const five = near(pins['5V'], S1.plus), gnd = near(pins.GND, S1.minus);
    cables.push({ key: 'S+', wire: '', from: S1.plus, to: five, colour: '#d8453b', r: .9, lift: 26 }, { key: 'S+', wire: '', from: S1.minus, to: gnd, colour: '#0c1113', r: .9, lift: 30 });
    if (twoRails) cables.push({ key: 'M+', wire: '', from: S2.minus, to: S1.minus, colour: '#0c1113', r: .9, lift: 14 });
    items.push({ key: 'BOARD', board: 1, at: [0, B.l / 2 - 11, 8], r: 20 });
    const seen = new Map(); for (let i = 0; i < fixed.length; i += 9) { const p = fixed.slice(i, i + 3); seen.set(p.map(v => Math.round(v / 4)).join(), p); }
    for (const k of skins) for (let i = 0; i < k.v.length; i += 9) { const p = k.v.slice(i, i + 3); seen.set(p.map(v => Math.round(v / 4)).join(), p); }
    const points = [...seen.values(), ...cables.map(w => [(w.from[0] + w.to[0]) / 2, (w.from[1] + w.to[1]) / 2, Math.max(w.from[2], w.to[2]) + w.lift * .75])];
    return { fixed, moves, skins, items, cables, pins, points, span: Math.max(...points.map(p => Math.hypot(...p))) };
  }
  const near = (l, p) => l.map(q => q.at).reduce((a, b) => Math.hypot(a[0] - p[0], a[1] - p[1]) <= Math.hypot(b[0] - p[0], b[1] - p[1]) ? a : b);

  // ---- 4 by 4 tables, column after column
  const mul = (a, b) => { const o = []; for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o.push(a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]); return o; };
  const ONE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], shift = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  function look(eye, at, up) { const f = norm(eye.map((v, i) => v - at[i])), s = norm(cross(up, f)), u = cross(f, s), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; return [s[0], u[0], f[0], 0, s[1], u[1], f[1], 0, s[2], u[2], f[2], 0, -dot(s, eye), -dot(u, eye), -dot(f, eye), 1]; }
  const lens = (a, n, f) => { const t = 1 / Math.tan(.35); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; };
  // Where the eye must stand, seen from this side, so that the whole robot just fills the picture.
  function stand(sc, turn, tilt, a, zoom) {
    const st = Math.sin(turn), ct = Math.cos(turn), sv = Math.sin(tilt), cv = Math.cos(tilt), t = 1 / Math.tan(.35), s = [ct, st, 0], u = [-st * sv, ct * sv, cv], f = [st * cv, -ct * cv, sv], m = [-1e9, -1e9, -1e9, -1e9];
    for (const p of sc.points) { const x = p[0] * s[0] + p[1] * s[1], y = p[0] * u[0] + p[1] * u[1] + p[2] * u[2], z = p[0] * f[0] + p[1] * f[1] + p[2] * f[2]; [x * t / a + z, -x * t / a + z, y * t + z, -y * t + z].forEach((v, i) => { if (v > m[i]) m[i] = v; }); }
    const far = (Math.max(m[0] + m[1], m[2] + m[3]) / 2 * 1.08 + 12) / zoom, x = (m[0] - m[1]) / 2 * a / t, y = (m[2] - m[3]) / 2 / t, at = [0, 1, 2].map(i => s[i] * x + u[i] * y);
    return { far, at, eye: at.map((v, i) => v + f[i] * far) };
  }
  function pose(m, t) { // where a moving piece is after t seconds
    const [x, y] = m.about;
    if (m.kind === 'swing') { const a = Math.sin(t * 2) * .8, c = Math.cos(a), s = Math.sin(a); return mul(shift(x, y, 0), mul([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], shift(-x, -y, 0))); }
    if (m.kind === 'roll') { const a = t * 3, c = Math.cos(a), s = Math.sin(a), z = y; return mul(shift(x, 0, z), mul([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 0, 0, 0, 1], shift(-x, 0, -z))); }
    if (m.kind === 'spin') { const a = t * 3, c = Math.cos(a), s = Math.sin(a); return mul(shift(x, y, 0), mul([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], shift(-x, -y, 0))); }
    if (m.kind === 'press') return shift(0, 0, Math.sin(t * 3) > .3 ? -2 : 0);
    if (m.kind === 'pulse') return shift(0, 0, Math.sin(t * 22) * .7);
    if (m.kind === 'wave') return shift(0, -(t % 1) * 34, 0);
    return ONE;
  }
  const glow = (m, t) => m.kind === 'colour' ? [[1, .15, .15], [.2, 1, .3], [.3, .45, 1]][Math.floor(t * 1.2 + (m.about[0] + m.about[1]) / 20 & 3) % 3] : m.kind === 'blink' && t % 2.4 > 2.2 ? [.08, .1, .12] : null;

  // One light with real shadows: the scene is first drawn as the lamp sees it, and that picture says what lies in the shade.
  const VS = `attribute vec3 p,n,c;uniform mat4 V,M,L;varying vec3 k,w,d;varying vec3 l;
void main(){vec4 q=M*vec4(p,1.);w=q.xyz;d=mat3(M[0].xyz,M[1].xyz,M[2].xyz)*n;k=c;l=(L*q).xyz*.5+.5;gl_Position=V*q;}`;
  const FS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 k,w,d,l;uniform vec4 tint;uniform float flat_,fade,skin,casts;uniform vec3 bg,eye,mat_;uniform sampler2D pic,shade;
float near_(vec2 u){vec4 q=texture2D(shade,u);return q.r+q.g/255.+q.b/65025.;}
void main(){vec3 c=mix(k,tint.rgb,tint.a);if(skin>.5){vec4 t=texture2D(pic,k.xy);if(t.a<.5)discard;c=t.rgb/t.a*k.z;}
if(casts>.5){float z=clamp(gl_FragCoord.z,0.,.9999);vec3 e=fract(z*vec3(1.,255.,65025.));e.xy-=e.yz/255.;gl_FragColor=vec4(e,1.);return;}
vec3 N=normalize(d),S=normalize(vec3(-.5,-.42,.95)),E=normalize(eye-w),H=normalize(S+E);float up=dot(N,S),lit=0.;
vec2 o=vec2(1./1536.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){lit+=step(l.z-.0016-.003*(1.-max(up,0.)),near_(l.xy+vec2(float(i),float(j))*o*1.2));}lit/=9.;
if(l.x<0.||l.x>1.||l.y<0.||l.y>1.)lit=1.;
if(flat_>.5){vec2 g=abs(fract(w.xy/10.+.5)-.5)*10.;float a=1.-smoothstep(.1,.4,min(g.x,g.y));vec2 G=abs(fract(w.xy/50.+.5)-.5)*50.;a+=.9*(1.-smoothstep(.15,.5,min(G.x,G.y)));c=mat_+vec3(.05)*a;float r=smoothstep(1.,.25,length(w.xy)/flat_);c=mix(bg,c*(.62+.38*lit),r);gl_FragColor=vec4(c,1.);return;}
float shine=max(0.,1.-3.*distance(c,vec3(dot(c,vec3(.333)))))*smoothstep(.55,.85,c.g)+.18;
vec3 r=c*(vec3(.40,.42,.45)+vec3(.12,.13,.14)*N.z+vec3(.66,.63,.57)*max(up,0.)*lit)+vec3(1.,.97,.9)*pow(max(dot(N,H),0.),42.)*shine*.55*lit;
if(tint.a>.9)r=max(r,c*.95);gl_FragColor=vec4(mix(bg,r,fade),1.);}`;

  // ---- on the page: a box to draw in, labels as real buttons over it
  function mount(host, on) {
    const canvas = document.createElement('canvas'), tags = document.createElement('div'); canvas.className = 'bench'; tags.className = 'tags'; host.replaceChildren(canvas, tags);
    const gl = canvas.getContext('webgl', { antialias: true, alpha: false }); if (!gl) return null;
    const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }, prog = gl.createProgram();
    gl.attachShader(prog, make(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog); const at = n => gl.getUniformLocation(prog, n), uV = at('V'), uM = at('M'), uT = at('tint'), uF = at('flat_'), uD = at('fade'), uL = at('L'), uS = at('skin'), uC = at('casts'), uB = at('bg'), uE = at('eye'), uG = at('mat_');
    // the lamp's own picture
    const SH = 1536, lamp = gl.createFramebuffer(), dark = gl.createTexture(), depth = gl.createRenderbuffer(); gl.uniform1i(at('pic'), 0); gl.uniform1i(at('shade'), 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, dark); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SH, SH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, lamp); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, dark, 0); gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, SH, SH); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    // pictures of the boards, each fetched once
    const pics = {}; const none = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, none); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([38, 74, 92, 255]));
    const picture = id => { if (pics[id]) return pics[id].t || none; const o = pics[id] = {}; let im = new Image(); if (id.startsWith('text|')) { const [, fg, back, w, text] = id.split('|'); im = document.createElement('canvas'); im.width = Math.min(1024, +w); im.height = 64; const x = im.getContext('2d'); if (back) { x.fillStyle = back; x.fillRect(0, 0, im.width, 64); } x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; let px = 50; do { x.font = '600 ' + px + 'px Bahnschrift, "Segoe UI", sans-serif'; px -= 3; } while (px > 10 && x.measureText(text).width > im.width - 8); x.fillText(text, im.width / 2, 34); } const ready = () => { if (dead) return; const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); o.t = t; ask(); }; if (im.getContext) { ready(); return o.t; } im.onload = ready; im.src = 'shelf/' + id + '.webp'; return none; };
    const colour = n => { const v = getComputedStyle(host).getPropertyValue(n).trim(); return /^#[0-9a-f]{6}$/i.test(v) ? hex(v) : [.055, .227, .188]; }; let bg = colour('--mat'), ground = colour('--floor');
    ['p', 'n', 'c'].forEach(n => gl.enableVertexAttribArray(gl.getAttribLocation(prog, n)));
    const buf = v => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); return { b, n: v.length / 9 }; };
    const show = (o, M, tint, flat, fade) => { gl.bindBuffer(gl.ARRAY_BUFFER, o.b); ['p', 'n', 'c'].forEach((n, i) => gl.vertexAttribPointer(gl.getAttribLocation(prog, n), 3, gl.FLOAT, false, 36, i * 12)); gl.uniformMatrix4fv(uM, false, M); gl.uniform4fv(uT, tint || [0, 0, 0, 0]); gl.uniform1f(uF, flat || 0); gl.uniform1f(uD, fade == null ? 1 : fade); gl.drawArrays(gl.TRIANGLES, 0, o.n); };
    let sc = null, casting = false, skins = [], body, moving = [], wires = [], floor, turn = -.55, tilt = .85, zoom = 1, chosen = null, raf = 0, began = 0, V = ONE, alive = null, before = 0; const spun = {}, drawn = {}; const still = matchMedia('(prefers-reduced-motion:reduce)');
    const seen = [];
    function frame(now) {
      raf = 0; if (!sc || !canvas.isConnected) return; const W = canvas.clientWidth, H = canvas.clientHeight, D = Math.min(2, devicePixelRatio || 1); if (!W || !H) return;
      if (canvas.width !== Math.round(W * D) || canvas.height !== Math.round(H * D)) { canvas.width = Math.round(W * D); canvas.height = Math.round(H * D); }
      const a = W / H, { far, at: aim, eye } = stand(sc, turn, tilt, a, zoom), t = still.matches ? .6 : (now - began) / 1000, part = chosen && !/^[SMB]/.test(chosen), dt = Math.min(.1, (now - before) / 1000); before = now; const turned = new Set();
      V = mul(lens(a, Math.max(4, far / 40), far * 4), look(eye, aim, [0, 0, 1])); gl.enable(gl.DEPTH_TEST);
      const R = sc.span * 1.05, from = norm([-.5, -.42, .95]), LV = mul([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -1 / (1.3 * R), 0, 0, 0, -1.154, 1], look(from.map(v => v * R * 1.5), [0, 0, 0], [0, 1, 0])); gl.uniformMatrix4fv(uL, false, LV);
      gl.uniform3fv(uB, bg); gl.uniform3fv(uG, ground); gl.uniform3fv(uE, eye);
      for (const pass of [0, 1]) {
        casting = !pass; gl.uniform1f(uC, casting ? 1 : 0); gl.bindFramebuffer(gl.FRAMEBUFFER, casting ? lamp : null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, casting ? none : dark); gl.activeTexture(gl.TEXTURE0);
        gl.viewport(0, 0, casting ? SH : canvas.width, casting ? SH : canvas.height); if (casting) gl.clearColor(1, 1, 1, 1); else gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(uV, false, casting ? LV : V);
        if (!casting) show(floor, ONE, null, sc.span * 2.6); show(body, ONE);
        gl.uniform1f(uS, 1); for (const k of skins) { gl.bindTexture(gl.TEXTURE_2D, picture(k.id)); show(k.o, ONE); } gl.uniform1f(uS, 0);
      for (const m of moving) { // while a program runs, the parts do what it tells them
        const U = alive && alive(m.key); if (!U) continue; const c = Math.cos, s = Math.sin, about = (x, y, a) => mul(shift(x, y, 0), mul([c(a), s(a), 0, 0, -s(a), c(a), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], shift(-x, -y, 0))); let M = ONE, tint = null; const [x, y] = m.about;
        if (!pass && !turned.has(m.key)) { turned.add(m.key); spun[m.key] = (spun[m.key] || 0) + (typeof U.speed === 'number' ? U.speed * 6 * dt : 0); }
        if (m.kind === 'swing') M = about(x, y, (U.pos - 90) * Math.PI / 180); else if (m.kind === 'spin') M = about(x, y, U.steps != null ? U.steps / 4096 * 2 * Math.PI : spun[m.key]); else if (m.kind === 'roll') { const a = spun[m.key]; M = mul(shift(x, 0, y), mul([c(a), 0, s(a), 0, 0, 1, 0, 0, -s(a), 0, c(a), 0, 0, 0, 0, 1], shift(-x, 0, -y))); }
        else if (m.kind === 'press') M = shift(0, 0, U.in && U.in.on ? -2 : 0); else if (m.kind === 'pulse') M = shift(0, 0, U.loud || U.hz || (U.in && U.in.talk) ? s(now / 45) * .9 : 0); else if (m.kind === 'colour') { const q = U.lamps ? U.lamps[m.nth] : U.level != null ? [255 * U.level, 200 * U.level, 60 * U.level] : null; tint = q ? [...q.map(v => .07 + .93 * Math.sqrt(v / 255)), 1] : null; }
        else if (m.kind === 'blink' && m.face) { const F = U.look && U.look(); if (F && F.rgb) { if (casting) continue; let o = drawn[m.key]; if (!o || o.sc !== sc) { if (o) gl.deleteBuffer(o.b); const v = [], [X, Y, Z, W1, H1] = m.face; for (const [a, b, s1, t1] of [[-1, 1, 0, 0], [-1, -1, 0, 1], [1, -1, 1, 1], [-1, 1, 0, 0], [1, -1, 1, 1], [1, 1, 1, 0]]) v.push(X + a * W1 / 2, Y + b * H1 / 2, Z, 0, 0, 1, s1, t1, 1); o = drawn[m.key] = Object.assign(buf(v), { sc, t: gl.createTexture() }); gl.bindTexture(gl.TEXTURE_2D, o.t); for (const [k, q] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, q); } gl.bindTexture(gl.TEXTURE_2D, o.t); const now1 = U.frames + '/' + F.on; if (o.id !== now1) { o.id = now1; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, F.w, F.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(root.RBoard.rgba(F).buffer)); } gl.uniform1f(uS, 1); show(o, ONE); gl.uniform1f(uS, 0); continue; } if (F) { const id = [U.frames, U.on, U.flip, U.light, U.text].join(); let o = drawn[m.key]; if (!o || o.id !== id || o.sc !== sc) { if (o) gl.deleteBuffer(o.b); const v = [], [X, Y, Z, W1, H1, col] = m.face, k = hex(col), a = W1 / F.w, b = H1 / F.h; for (let j = 0; j < F.h; j++) for (let i = 0; i < F.w; i++) if (F.bits[j * F.w + i]) { let e = i; while (e + 1 < F.w && F.bits[j * F.w + e + 1]) e++; const l = X - W1 / 2 + i * a, r = X - W1 / 2 + (e + 1) * a, t1 = Y + H1 / 2 - j * b, u = t1 - b; quad(v, [l, u, Z], [r, u, Z], [r, t1, Z], [l, t1, Z], [0, 0, 1], k); i = e; } o = drawn[m.key] = Object.assign(buf(v), { id, sc }); } if (m.keep) show(m.o, ONE); if (o.n) show(o, ONE); continue; } }
        show(m.o, M, tint);
      }
      if (pass && alive && !document.hidden) ask();
      for (const m of moving) if (!alive || !alive(m.key)) show(m.o, chosen === m.key ? pose(m, t) : ONE, chosen === m.key && glow(m, t) ? [...glow(m, t), 1] : null);
      for (const w of wires) { const mine = !chosen || chosen === 'BOARD' || w.key === chosen; show(w.o, ONE, null, false, mine ? 1 : .22); }
      }
      const put = []; for (const [b, o] of seen) { const [x, y, z] = o.at, q = V[3] * x + V[7] * y + V[11] * z + V[15], X = (V[0] * x + V[4] * y + V[8] * z + V[12]) / q, Y = (V[1] * x + V[5] * y + V[9] * z + V[13]) / q; const px = Math.max(b.wide / 2 + 2, Math.min(W - b.wide / 2 - 2, (X + 1) / 2 * W)), py = Math.max(16, Math.min(H - 16, (1 - Y) / 2 * H - 16)); b.style.transform = 'translate(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px) translate(-50%,-50%)'; put.push([b, px, py, o.key === chosen ? -1 : q]); }
      // where names would cover each other, the further ones shrink to a dot until the robot is turned or they are pressed
      const taken = []; put.sort((x, y) => x[3] - y[3]); for (const [b, x, y] of put) { const w = (b.wide || 80) / 2 + 2, hit = put.length > 9 && b !== document.activeElement && !b.matches('[aria-pressed=true]') && taken.some(r => Math.abs(r[0] - x) < r[2] + w && Math.abs(r[1] - y) < 27); b.classList.toggle('dot', hit); if (!hit) taken.push([x, y, w]); }
      if (part && !still.matches && !document.hidden && sc.moves.some(m => m.key === chosen)) ask();
    }
    const ask = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const choose = key => { chosen = key === chosen ? null : key; began = performance.now(); for (const [b, o] of seen) b.setAttribute('aria-pressed', String(o.key === chosen)); ask(); on(chosen); };
    const free = l => l.forEach(x => gl.deleteBuffer(x.b));
    function set(d, bad, words) {
      if (sc) free([body, floor, ...skins.map(k => k.o), ...moving.map(m => m.o), ...wires.map(w => w.o)]);
      sc = scene(d, bad); body = buf(sc.fixed); skins = sc.skins.map(k => ({ id: k.id, key: k.key, o: buf(k.v) })); moving = sc.moves.map(m => Object.assign({}, m, { o: buf(m.v) })); wires = sc.cables.map(w => { const v = []; cable(v, w.from, w.to, w.colour, w.r, w.lift); return { key: w.key, o: buf(v) }; });
      const f = [], g = hex('#0e3a30'), R = sc.span * 4; quad(f, [-R, -R, -.2], [R, -R, -.2], [R, R, -.2], [-R, R, -.2], [0, 0, 1], g); floor = buf(f);
      if (!sc.items.some(o => o.key === chosen)) chosen = null;
      const held = document.activeElement && tags.contains(document.activeElement) ? document.activeElement.dataset.key : null; seen.length = 0;
      tags.replaceChildren(...sc.items.map(o => { const b = document.createElement('button'); b.type = 'button'; b.dataset.key = o.key; b.textContent = words(o); b.setAttribute('aria-pressed', String(o.key === chosen)); b.addEventListener('click', () => choose(o.key)); seen.push([b, o]); return b; }));
      for (const [b] of seen) b.wide = b.offsetWidth;
      if (held) { const b = [...tags.children].find(x => x.dataset.key === held); if (b) b.focus({ preventScroll: true }); }
      ask(); return chosen;
    }
    // One finger or the mouse turns it, two fingers change the size. Up and down with one finger still moves the page on a phone.
    // A finger may land on a name too: then it turns the robot as well, and only a still finger presses the name.
    const touch = new Map(); let gap = 0, went = 0;
    host.addEventListener('pointerdown', e => { if (!touch.size) went = 0; touch.set(e.pointerId, [e.clientX, e.clientY]); });
    host.addEventListener('pointermove', e => { const o = touch.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; went += Math.abs(dx) + Math.abs(dy); if (went > 6 && !host.hasPointerCapture(e.pointerId)) try { host.setPointerCapture(e.pointerId); } catch (x) {}
      touch.set(e.pointerId, [e.clientX, e.clientY]);
      if (touch.size === 1) { turn -= dx * .008; tilt = Math.max(.12, Math.min(1.5, tilt + dy * .006)); } else { const [p, q] = [...touch.values()], g = Math.hypot(p[0] - q[0], p[1] - q[1]); if (gap) zoom = Math.max(.5, Math.min(6, zoom * g / gap)); gap = g; } ask(); });
    for (const x of ['pointerup', 'pointercancel', 'pointerleave']) host.addEventListener(x, e => { if (x === 'pointerleave' && host.hasPointerCapture(e.pointerId)) return; touch.delete(e.pointerId); gap = 0; });
    host.addEventListener('click', e => { if (went > 6) { went = 0; e.stopPropagation(); e.preventDefault(); } }, true);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!dead) on('LOST'); });
    let dead = false; const eyes = new ResizeObserver(ask); eyes.observe(canvas); document.addEventListener('visibilitychange', ask);
    const end = () => { dead = true; eyes.disconnect(); document.removeEventListener('visibilitychange', ask); cancelAnimationFrame(raf); raf = 1; const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); };
    return { set, choose, end, theme: () => { bg = colour('--mat'); ground = colour('--floor'); ask(); },  by: (a, b, z) => { turn += a; tilt = Math.max(.12, Math.min(1.5, tilt + b)); zoom = Math.max(.5, Math.min(6, zoom * z)); ask(); }, live: f => { alive = f; for (const k in drawn) { gl.deleteBuffer(drawn[k].b); delete drawn[k]; } ask(); }, home: () => { turn = -.55; tilt = .85; zoom = 1; ask(); }, chosen: () => chosen, scene: () => sc };
  }
  const api = { HEAD, SIZE, scene, stand, look, mul, lens, mount };
  if (typeof module !== 'undefined') module.exports = api; else root.RB = api;
})(this);
