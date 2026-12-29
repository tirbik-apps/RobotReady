(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const START = { board: 's3', power: 'a4', power2: 'a4', motorsFrom: 'own', wifi: true, parts: [{ id: 'sg90', n: 2 }, { id: 'sonar', n: 1 }, { id: 'oled', n: 1 }], pins: {} };
  let d, lang = /^bn/.test(navigator.language || '') ? 'bn' : 'en', ticked = {};
  // Whatever comes from a link is read strictly: only known names and small whole numbers.
  function clean(x) {
    const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    if (!x || typeof x !== 'object') return null;
    const out = { board: has(RR.BOARDS, x.board) ? x.board : 's3', power: has(RR.POWER, x.power) ? x.power : 'a2', power2: has(RR.POWER, x.power2) ? x.power2 : 'a2', motorsFrom: ['board', 'two'].includes(x.motorsFrom) ? x.motorsFrom : 'own', wifi: !!x.wifi, parts: [], pins: {} };
    const whole = (v, a, b) => Math.min(b, Math.max(a, Math.floor(+v) || 0));
    for (const p of Array.isArray(x.parts) ? x.parts.slice(0, 24) : []) if (p && p.id === 'own') { if (out.parts.filter(q => q.id === 'own').length < 4) { const m = Array.isArray(p.ma) ? p.ma : [], a = whole(m[0], 0, 9999), b = Math.max(a, whole(m[1], 0, 9999)); out.parts.push({ id: 'own', n: whole(p.n, 1, 8), name: (typeof p.name === 'string' ? p.name : '').slice(0, 30), ma: [a, b, Math.max(b, whole(m[2], 0, 9999))], out: whole(p.out, 0, 6), in: whole(p.in, 0, 6), motor: !!p.motor }); } } else if (p && has(RR.PARTS, p.id) && !out.parts.some(q => q.id === p.id)) out.parts.push({ id: p.id, n: whole(p.n, 1, p.id === 'led' ? 60 : 8) });
    for (const w of RR.wires(out)) { const v = x.pins && x.pins[w.key]; if (Number.isInteger(v) && v >= 0 && v <= 99) out.pins[w.key] = v; }
    return out;
  }
  function read() { try { return clean(JSON.parse(decodeURIComponent(location.hash.slice(1)))); } catch (e) { return null; } }
  d = read();
  if (!d) { d = clean(START); d.pins = RR.choose(d); }
  const save = () => { try { history.replaceState(null, '', '#' + encodeURIComponent(JSON.stringify(d))); } catch (e) {} };
  const el = (tag, props, ...kids) => { const n = document.createElement(tag); for (const k in props || {}) k === 'on' ? Object.keys(props.on).forEach(e => n.addEventListener(e, props.on[e])) : k in n ? n[k] = props[k] : n.setAttribute(k, props[k]); n.append(...kids.filter(k => k != null)); return n; };
  const T = () => RW[lang];
  const num = v => lang === 'bn' ? String(v).replace(/\d/g, c => '০১২৩৪৫৬৭৮৯'[c]) : String(v);
  const wireName = w => (w.name || '?') + (w.unit ? ' ' + w.unit : '') + ' ' + w.role.toUpperCase();
  const fill = (s, n) => s.replace(/\{(\w+)\}/g, (_, k) => k === 'w' ? wireName(n.wire) : k === 'o' ? wireName(n.other) : k === 'pin' ? n.pin : typeof n[k] === 'string' ? n[k] : num(n[k]));
  const pick = (id, label, list, value, set) => [el('label', { htmlFor: id }, label), el('select', { id, on: { change: e => { set(e.target.value); draw(id); } } }, ...list.map(([v, t]) => el('option', { value: v, selected: v === value }, t)))];
  // Part numbers move when a part is taken out: the pins move with them.
  function remove(i) {
    const old = d.pins, kept = d.parts.filter((_, k) => k !== i); d.pins = {};
    for (const k in old) { const [p, u, r] = k.split('.'); if (+p !== i) d.pins[(+p > i ? p - 1 : p) + '.' + u + '.' + r] = old[k]; }
    d.parts = kept;
  }
  function ownForm(p, i, t) {
    const field = (id, label, value, set, more) => el('div', {}, el('label', { htmlFor: id }, label), el('input', Object.assign({ id, value, on: { change: e => { set(e.target.value); soon(); } } }, more)));
    const n = (id, label, value, set, max) => field(id, label, value, set, { type: 'number', min: 0, max, step: 1, inputMode: 'numeric' });
    return el('div', { className: 'own' }, field('on' + i, t.ownName, p.name, v => { p.name = v; }, { type: 'text', maxLength: 30 }),
      ...p.ma.map((m, k) => n('om' + i + k, t.ownMa[k], m, v => { p.ma[k] = v; }, 9999)), n('oo' + i, t.ownOut, p.out, v => { p.out = v; }, 6), n('oi' + i, t.ownIn, p.in, v => { p.in = v; }, 6),
      el('label', { className: 'in' }, el('input', { type: 'checkbox', id: 'ob' + i, checked: p.motor, on: { change: e => { p.motor = e.target.checked; draw('ob' + i); } } }), t.ownMotor));
  }
  function strip(R, t, title) {
    const top = Math.max(R.need[2], R.have) * 1.05, pc = v => (v / top * 100).toFixed(2) + '%';
    const li = (c, name, ma) => el('li', {}, el('span', { style: 'background:' + c }), name + ' ' + num(ma) + ' mA');
    return [el('h2', {}, title), el('div', { className: 'strip', role: 'img', 'aria-label': t.usual + ' ' + R.need[1] + ' mA, ' + t.worst + ' ' + R.need[2] + ' mA, ' + t.gives + ' ' + R.have + ' mA' }, el('i', { className: 'w', style: 'width:' + pc(R.need[2]) }), el('i', { className: 'u', style: 'width:' + pc(R.need[1]) }), el('i', { className: 'r', style: 'width:' + pc(R.need[0]) }), el('i', { className: 's', style: 'left:' + pc(R.have) })),
      el('ul', { className: 'nums' }, li('#7e211b', t.rest, R.need[0]), li('#c5423a', t.usual, R.need[1]), li('#d99a94', t.worst, R.need[2]), li('var(--mark)', t.gives, R.have)),
      R.hours ? el('p', {}, t.hours.replace('{h}', num(R.hours < 10 ? R.hours.toFixed(1) : Math.round(R.hours)))) : null].filter(Boolean);
  }
  function wiring(t) {
    const say = x => t.to[x] || x;
    return [el('h2', {}, t.listTitle), el('table', {}, el('thead', {}, el('tr', {}, ...t.th.map(h => el('th', { scope: 'col' }, h)))), el('tbody', {}, ...RR.list(d).map(x => el('tr', {}, el('td', {}, x.who === 'BOARD' ? t.to.BOARD : x.who || '?'), el('td', {}, x.pin), el('td', {}, el('span', { className: 'dot ' + x.colour }), say(x.to) + (x.via ? ' ' + t.via : ''))))))];
  }
  function program(t) {
    const x = d.parts.length ? RS.build(d) : null;
    return [el('h2', {}, t.code), ...(x ? [el('p', {}, t.codeWhy), el('div', { className: 'btns' }, el('button', { type: 'button', id: 'save', className: 'main', on: { click: () => { const a = el('a', { href: URL.createObjectURL(new Blob([x.code], { type: 'text/plain' })), download: 'robot_test.ino' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } } }, t.codeSave)), el('pre', { tabIndex: 0, role: 'region', 'aria-label': t.code }, x.code)] : [el('p', { className: 'none' }, t.codeNot)])];
  }
  const GROUPS = [['sg90', 'mg996', 'tt', 'tb6612', 'l298', 'relay'], ['sonar', 'tof', 'mpu', 'line', 'mic', 'button'], ['oled', 'led', 'amp', 'buzzer']];
  let tab = 0;
  function faults(r) { const bad = {}; for (const n of r.notes) if (n.wire && n.level !== 'todo') { if (bad[n.wire.key] !== 'stop') bad[n.wire.key] = n.level; if (n.other && n.level === 'stop') bad[n.other.key] = 'stop'; } return bad; }
  function pinField(w, bad) {
    return el('div', { className: 'wire ' + (bad[w.key] || '') }, el('label', { htmlFor: 'w' + w.key }, (w.unit ? num(w.unit) + ' ' : '') + w.role.toUpperCase()),
      el('input', { type: 'number', id: 'w' + w.key, 'aria-label': wireName(w), min: 0, max: 48, step: 1, inputMode: 'numeric', placeholder: 'GPIO', value: d.pins[w.key] == null ? '' : d.pins[w.key], on: { change: e => { const v = e.target.value.trim(), n = Number(v); if (v === '' || !Number.isInteger(n) || n < 0 || n > 99) delete d.pins[w.key]; else d.pins[w.key] = n; soon(); } } }));
  }
  function form(r) {
    const t = T(), bad = faults(r), all = RR.wires(d), moves = d.parts.some(p => RR.part(p).motor), supply = Object.entries(RR.POWER).map(([k, v]) => [k, v.name]);
    const add = v => { if (!v) return; d.parts.push(v === 'own' ? { id: 'own', n: 1, name: '', ma: [0, 50, 100], out: 1, in: 0, motor: false } : { id: v, n: 1 }); draw(v === 'own' ? 'on' + (d.parts.length - 1) : 'add'); };
    $('form').replaceChildren(
      el('h2', {}, t.robot),
      ...pick('board', t.board, Object.entries(RR.BOARDS).map(([k, v]) => [k, v.name]), d.board, v => { d.board = v; }),
      el('label', { className: 'in' }, el('input', { type: 'checkbox', id: 'wifi', checked: d.wifi, on: { change: e => { d.wifi = e.target.checked; draw('wifi'); } } }), t.wifi),
      ...pick('power', t.power, supply, d.power, v => { d.power = v; }),
      ...(moves ? pick('mf', t.motorsFrom, [['own', t.own], ['two', t.two], ['board', t.frompin]], d.motorsFrom, v => { d.motorsFrom = v; }) : []),
      ...(moves && d.motorsFrom === 'two' ? pick('power2', t.power2, supply, d.power2, v => { d.power2 = v; }) : []),
      el('h2', {}, t.parts),
      el('select', { id: 'add', 'aria-label': t.add, on: { change: e => add(e.target.value) } }, el('option', { value: '' }, t.add + '…'),
        ...GROUPS.map((g, k) => { const left = g.filter(id => !d.parts.some(p => p.id === id)); return left.length ? el('optgroup', { label: t.groups[k] }, ...left.map(id => el('option', { value: id }, RR.PARTS[id].name))) : null; }),
        d.parts.filter(p => p.id === 'own').length < 4 ? el('option', { value: 'own' }, t.ownPart) : null),
      el('div', { className: 'btns' }, el('button', { type: 'button', id: 'auto', className: 'main', on: { click: () => { d.pins = RR.choose(d); for (const k in d.pins) if (d.pins[k] == null) delete d.pins[k]; draw('auto'); } } }, t.auto), el('button', { type: 'button', id: 'clear', on: { click: () => { d.pins = {}; draw('clear'); } } }, t.clear)),
      ...(d.parts.length ? d.parts.map((p, i) => { const name = RR.part(p).name || t.ownPart, mine = all.filter(w => w.key.startsWith(i + '.')); return el('div', { className: 'part' },
        el('div', { className: 'row' }, el('span', {}, name),
          el('span', { className: 'count' }, el('button', { type: 'button', id: 'm' + i, 'aria-label': name + ': ' + t.less, disabled: p.n < 2, on: { click: () => { p.n--; draw('m' + i); } } }, '−'), el('b', {}, num(p.n)), el('button', { type: 'button', id: 'p' + i, 'aria-label': name + ': ' + t.more, disabled: p.n >= (p.id === 'led' ? 60 : 8), on: { click: () => { p.n++; draw('p' + i); } } }, '+')),
          el('button', { type: 'button', 'aria-label': name + ': ' + t.take, on: { click: () => { remove(i); draw('add'); } } }, '×')),
        p.id === 'own' ? ownForm(p, i, t) : null, mine.length ? el('div', { className: 'pins' }, ...mine.map(w => pinField(w, bad))) : null); }) : [el('p', { className: 'none' }, t.none)]));
  }
  const SIGN = { stop: 'M12 4h10l7 7v10l-7 7H12l-7-7V11zM17 11v7M17 22v.5', care: 'M17 5l13 23H4zM17 13v7M17 24v.5', todo: 'M17 5l13 23H4zM17 13v7M17 24v.5', ok: 'M17 4a13 13 0 1 0 .1 0M11 17l4.5 4.5L24 13', none: 'M6 9h22v16H6zM12 25v4M22 25v4' };
  const sign = v => { const N = 'http://www.w3.org/2000/svg', x = document.createElementNS(N, 'svg'), q = document.createElementNS(N, 'path'); x.setAttribute('viewBox', '0 0 34 34'); x.setAttribute('aria-hidden', 'true'); for (const [k, a] of [['d', SIGN[v]], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', '2.5'], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round']]) q.setAttribute(k, a); x.append(q); return x; };
  function picture(r) {
    const t = T(), box = $('pic'); $('cap').textContent = t.cap; $('cap').hidden = box.hidden = !d.parts.length;
    box.replaceChildren(...(d.parts.length ? [RD.draw(d, Math.max(240, Math.floor(box.clientWidth)), faults(r), t.picture.replace('{n}', num(RR.wires(d).filter(w => d.pins[w.key] != null).length)))] : []));
  }
  function out(r) {
    const t = T(), key = n => n.id + (n.rail || '') + (n.name || '') + (n.wire ? n.wire.key + n.pin : '');
    const open = r.notes.filter(n => !(n.level === 'care' && ticked[key(n)])), v = !d.parts.length ? 'none' : open.length ? open[0].level : 'ok';
    $('top').replaceChildren(el('p', { className: 'verdict v-' + v, id: 'verdict' }, sign(v), v === 'none' ? t.none : t['s_' + v]),
      el('div', { className: 'btns' }, el('button', { type: 'button', id: 'copy', on: { click: async e => { const b = e.target; try { await navigator.clipboard.writeText(location.href); b.textContent = t.copied; } catch (x) { prompt(t.copy, location.href); } } } }, t.copy), el('button', { type: 'button', id: 'print', on: { click: () => print() } }, t.print)));
    const pages = [
      [...(v === 'ok' ? [el('p', {}, t.s_ok2)] : []), ...r.rails.flatMap(R => strip(R, t, R.id === 'motor' ? t.motorRail : t.mainRail)),
        ...r.notes.map(n => { const k = key(n); return el('div', { className: 'note ' + n.level + (n.level === 'care' && ticked[k] ? ' ticked' : ''), 'data-id': n.id }, el('b', {}, (n.rail === 'motor' ? t.power2 + ': ' : '') + fill(t.n[n.id][0], n)), el('p', {}, fill(t.n[n.id][1], n)),
          n.level === 'care' ? el('label', { className: 'in', style: 'margin:0' }, el('input', { type: 'checkbox', id: 'tick-' + k, checked: !!ticked[k], on: { change: e => { ticked[k] = e.target.checked; draw('tick-' + k); } } }), t.done) : null); })],
      d.parts.length ? wiring(t) : [el('p', { className: 'none' }, t.none)],
      program(t),
      [el('h2', {}, t.first), el('ol', {}, ...t.steps.map(s => el('li', {}, s)))],
    ];
    const go = (k, f) => { tab = k; draw(f ? 'tab' + k : null); };
    $('out').replaceChildren(el('div', { className: 'tabs', role: 'tablist', 'aria-label': t.first }, ...t.tabs.map((x, k) => el('button', { type: 'button', id: 'tab' + k, role: 'tab', 'aria-selected': String(k === tab), 'aria-controls': 'page' + k, tabIndex: k === tab ? 0 : -1, on: { click: () => go(k, 1), keydown: e => { const s = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (s) { e.preventDefault(); go((k + s + 4) % 4, 1); } } } }, x, k === 0 && open.length && d.parts.length ? el('b', { className: open[0].level === 'stop' ? '' : 'care' }, num(open.length)) : null))),
      ...pages.map((kids, k) => el('div', { id: 'page' + k, role: 'tabpanel', 'aria-labelledby': 'tab' + k, hidden: k !== tab }, ...kids)));
  }
  // A field reports its change just before the next thing gets the cursor or the click.
  // Drawing at that moment would take that thing away, so it waits until the finger is up.
  let down = false, waiting = false;
  const later = () => { if (waiting && !down) setTimeout(() => { if (waiting) draw(); }); };
  const soon = () => { waiting = true; later(); };
  addEventListener('pointerdown', () => { down = true; }, true);
  for (const x of ['pointerup', 'pointercancel', 'blur']) addEventListener(x, () => { down = false; later(); }, true);
  function draw(focus) {
    waiting = false; d = clean(d); save(); document.documentElement.lang = lang;
    $('sub').textContent = T().sub; $('foot').textContent = T().foot; $('lang').textContent = lang === 'en' ? 'বাংলা' : 'English';
    const keep = focus || (document.activeElement && document.activeElement.id); const r = RR.check(d); form(r); out(r); picture(r);
    if (keep && $(keep)) { const k = $(keep); k.focus({ preventScroll: true }); if (/^(number|text)$/.test(k.type)) k.select(); }
    if ($('said').textContent !== $('verdict').textContent) $('said').textContent = $('verdict').textContent; // for screen readers
  }
  $('lang').addEventListener('click', () => { lang = lang === 'en' ? 'bn' : 'en'; draw('lang'); });
  addEventListener('hashchange', () => { const x = read(); if (x) { d = x; ticked = {}; draw(); } });
  let wide = 0; addEventListener('resize', () => { if ($('pic').clientWidth !== wide) { wide = $('pic').clientWidth; picture(RR.check(d)); } });
  draw();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
