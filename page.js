(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const START = { board: 's3', power: 'a4', power2: 'a4', motorsFrom: 'own', wifi: true, parts: [{ id: 'sg90', n: 2 }, { id: 'sonar', n: 1 }, { id: 'oled', n: 1 }], pins: {} };
  let d, lang = /^bn/.test(navigator.language || '') ? 'bn' : 'en', ticked = {};
  // The shelf: more than a thousand real boards. It is fetched only when somebody looks for a part or a link needs one.
  let shelf = null, wait = null; const byId = new Map();
  const loadShelf = () => wait || (wait = fetch('shelf.json').then(r => { if (!r.ok) throw Error('shelf'); return r.json(); }).then(l => { for (const r of l) byId.set(r.id, r); shelf = l; }).catch(e => { wait = null; throw e; }));
  const known = id => typeof id === 'string' && (Object.prototype.hasOwnProperty.call(RR.PARTS, id) || (byId.has(id) && !!RR.addShelf(byId.get(id))));
  const wants = x => !shelf && !!x && Array.isArray(x.parts) && x.parts.some(p => p && typeof p.id === 'string' && /^[af]x?\d+$/.test(p.id));
  // Whatever comes from a link is read strictly: only known names and small whole numbers.
  const clean = x => RR.clean(x, known);
  let called = /^#join=/.test(location.hash) ? location.hash : ''; // came with an invitation
  const raw = () => { try { return JSON.parse(decodeURIComponent(location.hash.slice(1))); } catch (e) { return null; } }, read = () => clean(raw()); let late = wants(raw());
  d = read();
  if (!d) { d = clean(START); d.pins = RR.choose(d); }
  const save = () => { if (!late) try { history.replaceState(null, '', '#' + encodeURIComponent(JSON.stringify(d))); } catch (e) {} };
  const el = (tag, props, ...kids) => { const n = document.createElement(tag); for (const k in props || {}) k === 'on' ? Object.keys(props.on).forEach(e => n.addEventListener(e, props.on[e])) : k in n ? n[k] = props[k] : n.setAttribute(k, props[k]); n.append(...kids.filter(k => k != null)); return n; };
  const T = () => RW[lang];
  const num = v => lang === 'bn' ? String(v).replace(/\d/g, c => '০১২৩৪৫৬৭৮৯'[c]) : String(v);
  const mark = w => ((RR.PARTS[w.part] || {}).mark || {})[w.role] || w.role.toUpperCase();
  const wireName = w => (w.name || '?') + (w.unit ? ' ' + w.unit : '') + ' ' + mark(w);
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
  // A board from the shelf: the visitor says which pins are wired, and types the real current when it is known.
  const opened = new Set();
  function shelfForm(p, i, t) {
    const P = RR.part(p), base = RR.PARTS[p.id], S = t.shelf, use = p.use || {}, own = p.ma || P.ma;
    return el('details', { className: 'pinbox', open: opened.has(p.id), on: { toggle: e => { if (e.target.open) opened.add(p.id); else opened.delete(p.id); } } }, el('summary', { id: 'sb' + i }, S.pins),
      el('div', { className: 'about' }, el('img', { src: 'shelf/' + p.id + '.webp', alt: '', loading: 'lazy' }), base.url ? el('a', { href: base.url, target: '_blank', rel: 'noopener' }, S.page) : null),
      base.ask.length ? el('p', { className: 'hint' }, S.askPins) : null,
      el('div', { className: 'pins' }, ...base.ask.map(([role, label]) => el('div', { className: 'wire' }, el('label', { htmlFor: 'u' + i + role }, label), el('select', { id: 'u' + i + role, 'aria-label': base.name + ' ' + label, on: { change: e => { const u = Object.assign({}, p.use); if (e.target.value) u[role] = e.target.value; else { delete u[role]; for (const k in d.pins) if (k.startsWith(i + '.') && k.endsWith('.' + role)) delete d.pins[k]; } p.use = u; draw('u' + i + role); } } }, ...['', 'o', 'i', 'a'].map(v => el('option', { value: v, selected: (use[role] || '') === v }, S.use[v || 'x'])))))),
      el('p', { className: 'hint' }, p.ma ? S.maOwn : S.maGuess),
      el('div', { className: 'pins' }, ...own.map((m, k) => el('div', { className: 'wire' }, el('label', { htmlFor: 'sm' + i + k }, S.ma[k]), el('input', { type: 'number', id: 'sm' + i + k, min: 0, max: 9999, step: 1, inputMode: 'numeric', value: m, on: { change: e => { const l = own.slice(); l[k] = Math.max(0, Math.min(9999, Math.floor(+e.target.value) || 0)); for (let q = k + 1; q < 3; q++) l[q] = Math.max(l[q], l[q - 1]); for (let q = k - 1; q >= 0; q--) l[q] = Math.min(l[q], l[q + 1]); p.ma = l; soon(); } } })))));
  }
  // Looking for a part: by name, or by kind. Our own parts first: they also run in the program.
  let kind = '', many = 24, asked = '';
  function hits(t, add) {
    const S = t.shelf, q = asked.trim().toLowerCase().split(/\s+/).filter(Boolean), box = $('hits'); if (!box) return; if (!q.length && !kind) { box.replaceChildren(); return; }
    const in_ = id => d.parts.some(p => p.id === id), fits = n => q.every(w => n.toLowerCase().includes(w));
    const ours = kind ? [] : Object.keys(RR.PARTS).filter(id => !RR.PARTS[id].shelf && !in_(id) && fits(RR.PARTS[id].name)), rest = (shelf || []).filter(r => (!kind || r.g === kind) && !in_(r.id) && fits(r.n));
    const card = (id, name, note, pic) => el('button', { type: 'button', className: 'card', on: { click: () => { asked = ''; add(id); } } }, pic ? el('img', { src: 'shelf/' + id + '.webp', alt: '', loading: 'lazy' }) : null, el('span', {}, name, el('small', {}, note)));
    box.replaceChildren(...ours.slice(0, 12).map(id => card(id, RR.PARTS[id].name, S.runs)), ...rest.slice(0, many).map(r => card(r.id, r.n, num(r.s[0]) + ' × ' + num(r.s[1]) + ' mm', 1)),
      ...(!shelf ? [el('span', { className: 'none' }, S.loading)] : !ours.length && !rest.length ? [el('span', { className: 'none' }, t.nofind)] : []), ...(rest.length > many ? [el('button', { type: 'button', id: 'morehits', on: { click: () => { many += 48; hits(t, add); } } }, S.more.replace('{n}', num(rest.length - many)))] : []));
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
  // The program tab is one lasting box: a running robot must not stop because a field elsewhere was touched.
  let alive = null; const lab = RL.mount({ kit: () => { for (const id of ['max30102', 'gsr', 'ics43434']) if (!d.parts.some(p => p.id === id || (id === 'ics43434' && p.id === 'mic'))) d.parts.push({ id, n: 1 }); d.pins = Object.assign({}, d.pins, RR.choose(d)); for (const k in d.pins) if (d.pins[k] == null) delete d.pins[k]; draw(); }, el, num, T, design: () => d, changed: () => mates.share(), redraw: () => {}, live: (f, B) => { alive = f && (key => { const U = f(key); if (!U) return null; if (U.kind === 'none') { const i = +key.split('.')[0]; if (!RR.part(d.parts[i]).needsDriver) return null; let n = +key.split('.')[1]; d.parts.slice(0, i).forEach(p => { if (RR.part(p).needsDriver) n += p.n; }); const v = B.units.filter(x => /^bridge/.test(x.kind)).flatMap(x => x.speed || [0, 0]); return { speed: v[n] || 0 }; } U.look = U.look || (() => B.look(U)); return U; }); if (bench) bench.live(alive); } }); const FIELDS = ['board', 'power', 'wifi', 'motorsFrom', 'power2']; const mates = RJ.mount($('join'), { el, T, link: () => location.href.split('#')[0],
    ready: () => loadShelf().catch(() => {}), read: () => Object.assign(Object.fromEntries(FIELDS.map(k => [k, d[k]])), { robot: { parts: d.parts, pins: d.pins }, main: lab.get().main, files: lab.get().files }),
    write: x => { const n = Object.assign({}, d); let any = false; for (const k of FIELDS) if (k in x) { n[k] = x[k]; any = true; } if (x.robot && typeof x.robot === 'object') { n.parts = x.robot.parts; n.pins = x.robot.pins; any = true; } if ('main' in x || 'files' in x) lab.set({ main: 'main' in x ? x.main : lab.get().main, files: 'files' in x ? x.files : lab.get().files }); if (any) { d = clean(n); draw(); } } });
  function program(t) { lab.design(); return [el('h2', {}, t.run.title), lab.box]; }
  const GROUPS = [['sg90', 'mg996', 'tt', 'tb6612', 'l298', 'relay'], ['sonar', 'tof', 'mpu', 'line', 'mic', 'button'], ['oled', 'oled242', 'led', 'amp', 'buzzer']]; for (const k in RR.PARTS) if (RR.PARTS[k].group != null) GROUPS[RR.PARTS[k].group].push(k);
  let tab = 0;
  function faults(r) { const bad = {}; for (const n of r.notes) if (n.wire && n.level !== 'todo') { if (bad[n.wire.key] !== 'stop') bad[n.wire.key] = n.level; if (n.other && n.level === 'stop') bad[n.other.key] = 'stop'; } return bad; }
  function pinField(w, bad) {
    return el('div', { className: 'wire ' + (bad[w.key] || '') }, el('label', { htmlFor: 'w' + w.key }, (w.unit ? num(w.unit) + ' ' : '') + mark(w)),
      el('input', { type: 'number', id: 'w' + w.key, 'aria-label': wireName(w), min: 0, max: 48, step: 1, inputMode: 'numeric', placeholder: 'GPIO', value: d.pins[w.key] == null ? '' : d.pins[w.key], on: { change: e => { const v = e.target.value.trim(), n = Number(v); if (v === '' || !Number.isInteger(n) || n < 0 || n > 99) delete d.pins[w.key]; else d.pins[w.key] = n; soon(); } } }));
  }
  function form(r) {
    const t = T(), bad = faults(r), all = RR.wires(d), moves = d.parts.some(p => RR.part(p).motor), supply = Object.entries(RR.POWER).map(([k, v]) => [k, v.name]);
    const add = v => { if (!v || (v !== 'own' && !known(v))) return; if (v !== 'own' && RR.PARTS[v].shelf) { opened.add(v); const next = clean(Object.assign({}, d, { parts: d.parts.concat({ id: v, n: 1 }) })), was = d.pins; d = next; d.pins = Object.assign({}, was, RR.choose(Object.assign({}, d, { pins: was }))); for (const k in d.pins) if (d.pins[k] == null) delete d.pins[k]; draw('find'); return; } d.parts.push(v === 'own' ? { id: 'own', n: 1, name: '', ma: [0, 50, 100], out: 1, in: 0, motor: false } : { id: v, n: 1 }); draw(v === 'own' ? 'on' + (d.parts.length - 1) : 'add'); };
    $('form').replaceChildren(
      el('h2', {}, t.robot),
      ...pick('board', t.board, Object.entries(RR.BOARDS).map(([k, v]) => [k, v.name]), d.board, v => { d.board = v; }),
      el('label', { className: 'in' }, el('input', { type: 'checkbox', id: 'wifi', checked: d.wifi, on: { change: e => { d.wifi = e.target.checked; draw('wifi'); } } }), t.wifi),
      ...pick('power', t.power, supply, d.power, v => { d.power = v; }),
      ...(moves ? pick('mf', t.motorsFrom, [['own', t.own], ['two', t.two], ['board', t.frompin]], d.motorsFrom, v => { d.motorsFrom = v; }) : []),
      ...(moves && d.motorsFrom === 'two' ? pick('power2', t.power2, supply, d.power2, v => { d.power2 = v; }) : []),
      el('h2', {}, t.parts),
      el('input', { type: 'text', id: 'find', maxLength: 30, value: asked, placeholder: t.find + '…', 'aria-label': t.find, autocomplete: 'off', on: { focus: () => { loadShelf().then(() => hits(t, add), () => {}); }, input: e => { asked = e.target.value; many = 24; hits(t, add); loadShelf().then(() => hits(t, add), () => {}); } } }),
      el('div', { className: 'kinds', role: 'group', 'aria-label': t.shelf.kinds }, ...Object.keys(t.shelf.k).map(k => el('button', { type: 'button', id: 'k-' + k, 'aria-pressed': String(kind === k), on: { click: e => { kind = kind === k ? '' : k; many = 24; for (const b of e.target.parentNode.children) b.setAttribute('aria-pressed', String(b.id === 'k-' + kind)); hits(t, add); loadShelf().then(() => hits(t, add), () => { $('hits').textContent = t.shelf.offline; }); } } }, t.shelf.k[k]))),
      el('div', { id: 'hits', className: 'cards' }),
      el('select', { id: 'add', 'aria-label': t.add, on: { change: e => add(e.target.value) } }, el('option', { value: '' }, t.add + '…'),
        ...GROUPS.map((g, k) => { const left = g.filter(id => !d.parts.some(p => p.id === id)); return left.length ? el('optgroup', { label: t.groups[k] }, ...left.map(id => el('option', { value: id }, RR.PARTS[id].name))) : null; }),
        d.parts.filter(p => p.id === 'own').length < 4 ? el('option', { value: 'own' }, t.ownPart) : null),
      el('div', { className: 'btns' }, el('button', { type: 'button', id: 'auto', className: 'main', on: { click: () => { d.pins = RR.choose(d); for (const k in d.pins) if (d.pins[k] == null) delete d.pins[k]; draw('auto'); } } }, t.auto), el('button', { type: 'button', id: 'clear', on: { click: () => { d.pins = {}; draw('clear'); } } }, t.clear)),
      ...(d.parts.length ? d.parts.map((p, i) => { const name = RR.part(p).name || t.ownPart, mine = all.filter(w => w.key.startsWith(i + '.')); return el('div', { className: 'part' },
        el('div', { className: 'row' }, el('span', {}, name),
          el('span', { className: 'count' }, el('button', { type: 'button', id: 'm' + i, 'aria-label': name + ': ' + t.less, disabled: p.n < 2, on: { click: () => { p.n--; draw('m' + i); } } }, '−'), el('b', {}, num(p.n)), el('button', { type: 'button', id: 'p' + i, 'aria-label': name + ': ' + t.more, disabled: p.n >= (p.id === 'led' ? 60 : 8), on: { click: () => { p.n++; draw('p' + i); } } }, '+')),
          el('button', { type: 'button', 'aria-label': name + ': ' + t.take, on: { click: () => { remove(i); draw('add'); } } }, '×')),
        p.id === 'own' ? ownForm(p, i, t) : RR.PARTS[p.id].shelf ? shelfForm(p, i, t) : null, mine.length ? el('div', { className: 'pins' }, ...mine.map(w => pinField(w, bad))) : null); }) : [el('p', { className: 'none' }, t.none)]));
    if (kind || asked) hits(t, add);
  }
  const SIGN = { stop: 'M12 4h10l7 7v10l-7 7H12l-7-7V11zM17 11v7M17 22v.5', care: 'M17 5l13 23H4zM17 13v7M17 24v.5', todo: 'M17 5l13 23H4zM17 13v7M17 24v.5', ok: 'M17 4a13 13 0 1 0 .1 0M11 17l4.5 4.5L24 13', none: 'M6 9h22v16H6zM12 25v4M22 25v4' };
  const sign = v => { const N = 'http://www.w3.org/2000/svg', x = document.createElementNS(N, 'svg'), q = document.createElementNS(N, 'path'); x.setAttribute('viewBox', '0 0 34 34'); x.setAttribute('aria-hidden', 'true'); for (const [k, a] of [['d', SIGN[v]], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', '2.5'], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round']]) q.setAttribute(k, a); x.append(q); return x; };
  // Two ways to see the robot: 3D, and the flat drawing (also for printing and where 3D cannot run).
  let view = 3, able = true, bench = null;
  const drop = () => { if (bench) bench.end(); bench = null; };
  const flat = () => { able = false; view = 2; drop(); picture(RR.check(d)); };
  function tools(t) {
    const held = document.activeElement && document.activeElement.id, b = (id, text, f, more) => el('button', Object.assign({ type: 'button', id, on: { click: f } }, more), text), see = n => () => { view = n; drop(); picture(RR.check(d)); };
    $('views').hidden = !d.parts.length; $('views').setAttribute('role', 'group'); $('views').setAttribute('aria-label', t.views);
    $('views').replaceChildren(...(able ? [b('v3', t.v3, see(3), { 'aria-pressed': String(view === 3) }), b('v2', t.v2, see(2), { 'aria-pressed': String(view === 2) })] : []), el('span'),
      ...(view === 3 ? [['tl', '↺', t.turnL, -.35, 0, 1], ['tr', '↻', t.turnR, .35, 0, 1], ['zo', '−', t.smaller, 0, 0, .8], ['zi', '+', t.bigger, 0, 0, 1.25]].map(([id, x, name, p, q, z]) => b(id, x, () => bench && bench.by(p, q, z), { 'aria-label': name, title: name })).concat(b('zh', t.back, () => bench && bench.home())) : []));
    if (/^(v[23]|t[lr]|z[oih])$/.test(held || '') && $(held)) $(held).focus({ preventScroll: true });
  }
  const source = (id, t) => { const s = RR.SOURCES[id]; return s ? s[1] ? el('a', { href: s[1], target: '_blank', rel: 'noopener' }, t.from[s[0]]) : t.from[s[0]] : ''; };
  // What the chosen part is, what it needs, and what it should do in the test program.
  function tell(key) {
    const t = T(), o = key && bench ? bench.scene().items.find(x => x.key === key) : null; if (!o) { $('tell').replaceChildren(); return; }
    if (o.board) { const B = RR.BOARDS[d.board], three = RR.check(d).three; $('tell').replaceChildren(el('b', {}, B.name), el('p', {}, t.askBoard), el('p', {}, t.low3 + ': ' + t.uses.replace('{a}', num(three.need[1])).replace('{b}', num(three.need[2])))); return; }
    if (o.supply) { const S = RR.POWER[o.supply === 'M+' ? d.power2 : d.power]; $('tell').replaceChildren(el('b', {}, S.name), el('p', {}, t.gives + ' ' + num(S.ma) + ' mA')); return; }
    const p = d.parts[o.i], P = RR.part(p), k = P.chain ? p.n : 1, made = RS.build(d), said = made && made.says[key], [w, dd, h] = o.size;
    $('tell').replaceChildren(el('b', {}, (P.name || t.ownPart) + (o.tag ? ' ' + num(o.tag) : '')),
      el('p', {}, t.uses.replace('{a}', num(P.ma[1] * k)).replace('{b}', num(P.ma[2] * k)) + ' ', p.id === 'own' ? '' : '(', source(p.id, t), p.id === 'own' ? '' : ')'),
      p.id === 'own' ? null : el('p', {}, t.sizeOf.replace('{w}', num(w)).replace('{d}', num(dd)).replace('{h}', num(h))),
      said ? el('p', {}, t.should + ' ' + said) : null,
      el('p', {}, RR.list(d).filter(x => x.i === o.i && x.u === o.u).map(x => x.pin + ' → ' + (t.to[x.to] || x.to)).join(', ')));
  }
  function picture(r) {
    const t = T(), box = $('pic'), b3 = view === 3; $('cap').textContent = b3 ? t.cap3 : t.cap; $('cap').hidden = box.hidden = !d.parts.length;
    tools(t); box.className = b3 && d.parts.length ? 'three' : '';
    if (b3 && d.parts.length) {
      if (!bench || !box.contains(bench.host)) { drop(); const host = document.createElement('div'); host.style.height = '100%'; host.setAttribute('role', 'group'); box.replaceChildren(host); const made = RB.mount(host, key => key === 'LOST' ? flat() : tell(key)); if (!made) { flat(); return; } bench = Object.assign(made, { host }); if (alive) bench.live(alive); }
      bench.host.setAttribute('aria-label', t.pic3); const key = bench.set(d, faults(r), o => o.board ? t.to.BOARD : o.supply ? (o.supply === 'M+' ? t.motorSupply : t.supplyName) : o.name + (o.tag ? ' ' + num(o.tag) : o.n > 1 ? ' ×' + num(o.n) : '')); tell(key); return;
    }
    tell(null);
    drop(); if (!d.parts.length) box.replaceChildren(); else box.replaceChildren(RD.draw(d, Math.max(240, Math.floor(box.clientWidth)), faults(r), t.picture.replace('{n}', num(RR.wires(d).filter(w => d.pins[w.key] != null).length))));
  }
  function out(r) {
    const t = T(), key = n => n.id + (n.rail || '') + (n.name || '') + (n.wire ? n.wire.key + n.pin : '');
    const open = r.notes.filter(n => !(n.level === 'care' && ticked[key(n)])), v = !d.parts.length ? 'none' : open.length ? open[0].level : 'ok';
    $('top').replaceChildren(el('p', { className: 'verdict v-' + v, id: 'verdict' }, sign(v), v === 'none' ? t.none : t['s_' + v]),
      el('div', { className: 'btns' }, el('button', { type: 'button', id: 'copy', on: { click: async e => { const b = e.target; try { await navigator.clipboard.writeText(location.href); b.textContent = t.copied; } catch (x) { prompt(t.copy, location.href); } } } }, t.copy), el('button', { type: 'button', id: 'print', on: { click: () => print() } }, t.print)));
    const pages = [
      [...(v === 'ok' ? [el('p', {}, t.s_ok2)] : []), ...r.rails.flatMap(R => strip(R, t, R.id === 'motor' ? t.motorRail : t.mainRail)),
        ...r.notes.map(n => { const k = key(n); return el('div', { className: 'note ' + n.level + (n.level === 'care' && ticked[k] ? ' ticked' : ''), 'data-id': n.id }, el('b', {}, (n.rail === 'motor' ? t.power2 + ': ' : '') + fill(t.n[n.id][0], n)), el('p', {}, fill(t.n[n.id][1], n), RR.WHY[n.id] || n.link ? ' ' : null, RR.WHY[n.id] || n.link ? el('a', { href: RR.WHY[n.id] || n.link, target: '_blank', rel: 'noopener' }, t.why) : null),
          n.level === 'care' ? el('label', { className: 'in', style: 'margin:0' }, el('input', { type: 'checkbox', id: 'tick-' + k, checked: !!ticked[k], on: { change: e => { ticked[k] = e.target.checked; draw('tick-' + k); } } }), t.done) : null); }),
        ...(d.parts.length ? [el('h2', {}, t.soFar), el('ul', { className: 'src' }, ...['board', ...d.parts.filter(p => p.id !== 'own').map(p => p.id)].map(id => el('li', {}, (id === 'board' ? RR.BOARDS[d.board].name : RR.PARTS[id].name) + ': ', source(id, t))))] : [])],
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
    looks(); $('sub').textContent = T().sub; $('credit').textContent = T().shelf.credit; $('skill').replaceChildren(el('a', { href: 'robotready-skill.zip', download: 'robotready-skill.zip' }, T().skill[0]), ' ' + T().skill[1]); $('foot').textContent = T().foot; $('lang').textContent = lang === 'en' ? 'বাংলা' : 'English';
    const keep = focus || (document.activeElement && document.activeElement.id); const r = RR.check(d); form(r); out(r); picture(r); mates.share();
    if (keep && $(keep)) { const k = $(keep); k.focus({ preventScroll: true }); if (/^(number|text)$/.test(k.type)) k.select(); }
    if ($('said').textContent !== $('verdict').textContent) $('said').textContent = $('verdict').textContent; // for screen readers
  }
  // The look: the page remembers it on this computer only.
  const LOOKS = ['', 'night', 'blueprint', 'workshop', 'toto']; let skin = ''; try { skin = localStorage.getItem('robotready-theme') || ''; } catch (e) {} if (!LOOKS.includes(skin)) skin = '';
  const wear = () => { if (skin) document.documentElement.dataset.theme = skin; else delete document.documentElement.dataset.theme; if (bench) bench.theme(); };
  const looks = () => { $('theme').setAttribute('aria-label', T().theme); $('theme').replaceChildren(...LOOKS.map((k, i) => el('option', { value: k, selected: k === skin }, T().themes[i]))); };
  $('theme').addEventListener('change', e => { skin = LOOKS.includes(e.target.value) ? e.target.value : ''; try { localStorage.setItem('robotready-theme', skin); } catch (x) {} wear(); }); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', wear);
  $('lang').addEventListener('click', () => { lang = lang === 'en' ? 'bn' : 'en'; lab.draw(); mates.draw(); draw('lang'); });
  const again = () => { const x = read(); if (x) { d = x; ticked = {}; draw(); } }, fetchFirst = () => { late = true; loadShelf().catch(() => {}).then(() => { late = false; again(); }); };
  addEventListener('hashchange', () => { if (/^#join=/.test(location.hash)) { const h = location.hash; save(); mates.got(h); } else if (wants(raw())) fetchFirst(); else again(); }); if (late) fetchFirst();
  let wide = 0; addEventListener('resize', () => { if (view === 2 && $('pic').clientWidth !== wide) { wide = $('pic').clientWidth; picture(RR.check(d)); } });
  // On paper the flat drawing is clearer, and a 3D picture often prints empty.
  let was = 0; addEventListener('beforeprint', () => { if (view === 3) { was = 3; view = 2; drop(); picture(RR.check(d)); } }); addEventListener('afterprint', () => { if (was) { was = 0; view = 3; picture(RR.check(d)); } });
  wear(); draw(); if (called) { const h = called; called = ''; mates.got(h); }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
