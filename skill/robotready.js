#!/usr/bin/env node
// RobotReady without the page: for people and AIs in a terminal. The rules are the same files the page uses (check.js and so on).
'use strict';
const fs = require('fs'), path = require('path'), here = f => [__dirname, path.join(__dirname, '..')].map(d => path.join(d, f)).find(p => fs.existsSync(p)) || path.join(__dirname, f);
const RR = require(here('check.js')), W = require(here('words.js')), args = process.argv.slice(2), bn = args.includes('--bn'), net = args.includes('--fetch') || args.includes('--real'), a = args.filter(x => !['--bn', '--fetch', '--real'].includes(x)), t = W[bn ? 'bn' : 'en'], PAGE = 'https://tirbik-apps.github.io/RobotReady/';
const shelf = new Map(JSON.parse(fs.readFileSync(here('shelf.json'), 'utf8')).map(r => [r.id, r])), known = id => typeof id === 'string' && (Object.prototype.hasOwnProperty.call(RR.PARTS, id) || (shelf.has(id) && !!RR.addShelf(shelf.get(id))));
const die = m => { console.error(m); process.exit(2); }, out = s => console.log(s);
const HELP = `RobotReady: checks an ESP32 robot on paper
  node robotready.js parts [words]            find parts: id, pins, current
  node robotready.js boards                   boards and supplies
  node robotready.js check robot.json         everything: chosen pins, faults, current, wire list, link
  node robotready.js pins robot.json          the same robot with every empty pin chosen (JSON)
  node robotready.js program robot.json       an Arduino program that tests one part after the other
  node robotready.js run robot.json my.ino [seconds] [more files]   runs the program on a pretend ESP32
      --fetch  gets the libraries it needs from downloads.arduino.cc and runs their real code; --real  takes the real ones even where the board has its own small version
  node robotready.js libraries <words>        looks in the list of about 10,800 Arduino libraries
  node robotready.js mood robot.json          the feeling kit: pulse (max30102), skin (gsr), voice (mic) against one's own calm
  node robotready.js ear robot.json           loudness, pitch and pace of a voice
Use - instead of robot.json to read it from the input. --bn: answers in Bangla.
Ends with 0: nothing wrong found, 1: something must be repaired, 2: it could not be read.
run ends with 0 when the program ran without a mistake of its own. Read its NOTE lines too: there program and wires disagree.`;

function robot(file) { // says what it left out instead of leaving it out silently
  if (!file) die('Which robot? Give a JSON file. Example: {"board":"s3","power":"a4","motorsFrom":"own","wifi":true,"parts":[{"id":"sg90","n":2},{"id":"oled","n":1}],"pins":{}}');
  let x; try { x = JSON.parse(fs.readFileSync(file === '-' ? 0 : file, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { die('This robot cannot be read: ' + e.message); }
  if (!x || typeof x !== 'object' || !Array.isArray(x.parts)) die('A robot needs "parts": a list like [{"id":"sg90","n":2}]');
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k), wrong = [];
  if (!has(RR.BOARDS, x.board)) wrong.push('board "' + x.board + '" is not known. Known: ' + Object.keys(RR.BOARDS).join(', ')); for (const k of ['power'].concat(x.motorsFrom === 'two' ? ['power2'] : [])) if (!has(RR.POWER, x[k])) wrong.push(k + ' "' + x[k] + '" is not known. Known: ' + Object.keys(RR.POWER).join(', '));
  if (x.motorsFrom != null && !['own', 'two', 'board'].includes(x.motorsFrom)) wrong.push('motorsFrom must be own, two or board'); const seen = new Set();
  for (const p of x.parts) { if (!p || (p.id !== 'own' && !known(p.id))) wrong.push('part "' + (p && p.id) + '" is not known. Look with: parts <words>'); else if (p.id !== 'own' && seen.has(p.id)) wrong.push('part "' + p.id + '" stands there twice: write it once with "n"'); if (p) { seen.add(p.id); if (p.n != null && !(Number.isInteger(p.n) && p.n >= 1 && p.n <= (p.id === 'led' ? 60 : 8))) wrong.push('part "' + p.id + '": n must be 1 to ' + (p.id === 'led' ? 60 : 8)); } }
  if (wrong.length) die('Not checked, because:\n- ' + wrong.join('\n- ')); const d = RR.clean(x, known), keys = new Set(RR.wires(d).map(w => w.key));
  for (const k in x.pins || {}) if (!keys.has(k) || (x.pins[k] != null && x.pins[k] !== '' && d.pins[k] !== x.pins[k])) wrong.push('pin "' + k + '": ' + JSON.stringify(x.pins[k]) + (keys.has(k) ? ' is not a pin number' : ' belongs to no wire. Wires: ' + [...keys].join(', '))); if (wrong.length) die('Not checked, because:\n- ' + wrong.join('\n- ')); return d;
}
const full = d => { d.pins = RR.choose(d); for (const k in d.pins) if (d.pins[k] == null) delete d.pins[k]; return d; }, link = d => PAGE + '#' + encodeURIComponent(JSON.stringify(d));
const wire = w => (w.name || t.ownName) + (w.unit ? ' ' + w.unit : '') + ' ' + w.role.toUpperCase(), fill = (s, n) => s.replace(/\{(\w+)\}/g, (_, k) => k === 'w' ? wire(n.wire) : k === 'o' ? wire(n.other) : n[k]);

// What stands on a screen: two rows of dots in one line of text, only the part that is lit
const screen = (b, U) => { const F = b.look(U); if (!F) return ''; if (F.on === false || U.on === false) return 'dark, never started'; const lit = [], at = (x, y) => F.rgb ? F.rgb[y * F.w + x] !== 0 : !!F.bits[y * F.w + x]; let x0 = F.w, x1 = -1, y0 = F.h, y1 = -1, n = 0; for (let y = 0; y < F.h; y++) for (let x = 0; x < F.w; x++) if (at(x, y)) { n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (!n) return 'on, but every dot is dark'; const say = n + ' of ' + F.w * F.h + ' dots lit, from ' + x0 + ',' + y0 + ' to ' + x1 + ',' + y1; if (x1 - x0 > 131) return say; y0 -= y0 & 1; for (let y = y0; y <= y1; y += 2) { let l = ''; for (let x = x0; x <= x1; x++) l += [' ', '▀', '▄', '█'][+at(x, y) + 2 * +(y + 1 < F.h && at(x, y + 1))]; lit.push(l.trimEnd()); } return say + '\n' + lit.join('\n'); };
const what = { parts() {
  const q = a.slice(1).join(' ').toLowerCase().split(/\s+/).filter(Boolean), fits = s => q.every(w => s.toLowerCase().includes(w)), ours = Object.keys(RR.PARTS).filter(k => fits(k + ' ' + RR.PARTS[k].name)), more = [...shelf.values()].filter(r => fits(r.n)), show = id => { const P = RR.PARTS[id], pins = Object.keys(P.pins); out(`${id}  ${P.name}  pins: ${pins.join(' ') || '-'}${P.ask && P.ask.length ? '  to choose with "use": ' + P.ask.map(x => x[0]).join(' ') : ''}  mA rest/usual/worst: ${P.ma.join('/')}${P.shelf ? ' (' + { c: 'guess for its kind', k: 'usual value of this chip, not looked up', n: 'lights counted', z: 'draws nothing itself', m: 'data sheet of the chip', s: 'shop page of the board' }[P.grade] + ')' : ''}${P.needsDriver ? '  needs a motor driver' : ''}`); };
  ours.forEach(show); if (q.length) { more.slice(0, 40).forEach(r => { RR.addShelf(r); show(r.id); }); if (more.length > 40) out('... ' + (more.length - 40) + ' more. Use more words.'); if (!ours.length && !more.length) out('Nothing found. Describe it yourself: {"id":"own","n":1,"name":"Pump","ma":[0,200,500],"out":1,"in":0,"motor":true}'); } else out('... and ' + more.length + ' more boards: parts <words>');
}, boards() { for (const k in RR.BOARDS) out('board ' + k + '  ' + RR.BOARDS[k].name); for (const k in RR.POWER) out('power ' + k + '  ' + RR.POWER[k].name + '  ' + RR.POWER[k].ma + ' mA'); out('motorsFrom own (same supply, straight), two (second supply "power2"), board (from a pin of the board: usually wrong)'); },
check() {
  const d = robot(a[1]), empty = RR.wires(d).filter(w => d.pins[w.key] == null).length; full(d); const r = RR.check(d), stop = r.notes.filter(n => n.level !== 'care');
  out(!d.parts.length ? t.none : stop.some(n => n.level === 'stop') ? t.s_stop : stop.length ? t.s_todo : r.notes.length ? t.s_care : t.s_ok); if (empty) out('(' + empty + ' empty pins were chosen here)');
  for (const R of r.rails) out(`\n${R.id === 'motor' ? t.power2 : t.power}: ${RR.POWER[R.power].name}\n  ${t.rest} ${R.need[0]} mA, ${t.usual} ${R.need[1]} mA, ${t.worst} ${R.need[2]} mA, ${t.gives} ${R.have} mA`); out('');
  for (const n of r.notes) out(`[${n.level.toUpperCase()}] ${fill(t.n[n.id][0], n)}\n    ${fill(t.n[n.id][1], n)}${RR.WHY[n.id] ? '\n    ' + RR.WHY[n.id] : ''}`);
  out('\n' + t.listTitle); for (const x of RR.list(d)) out(`  ${x.who === 'BOARD' ? t.to.BOARD : x.who || '?'} ${x.pin} -> ${t.to[x.to] || x.to}${x.via ? ' ' + t.via : ''}`); out('\n' + t.copy + ':\n' + link(d) + '\n\n' + t.foot); process.exitCode = stop.length ? 1 : 0;
}, pins() { out(JSON.stringify(full(robot(a[1])), null, 1)); },
program() { const p = require(here('sketch.js')).build(full(robot(a[1]))); if (!p) die('Some wires found no pin: see check'); out(p.code); },
mood() { const p = require(here('sketch.js')).mood(full(robot(a[1]))); if (!p) die('The feeling kit needs max30102 or gsr among the parts (and mic or ics43434 for the voice)'); out(p); },
ear() { const p = require(here('sketch.js')).ear(full(robot(a[1]))); if (!p) die('This needs mic or ics43434 among the parts'); out(p); },
libraries() { const q = a.slice(1).join(' '), l = require(here('libs.js')).index(fs.readFileSync(here('libraries.txt'), 'utf8')).search(q); if (!q) die('Which one? libraries <words>'); l.slice(0, 30).forEach(x => out(`${x.name}  ${x.version}  by ${x.own}  ${x.kb} KB  ${x.heads.slice(0, 6).join(' ')}${x.other ? '  (not made for ESP32)' : ''}`)); if (l.length > 30) out('... ' + (l.length - 30) + ' more. Use more words.'); if (!l.length) out('Nothing found.'); },
async run() {
  const d = full(robot(a[1])), f = a[2]; if (!f) die('Which program? run robot.json my.ino'); const sec = Math.min(600, Math.max(0.1, +a[3] || 5)), files = {}; for (const x of [f].concat(a.slice(isNaN(+a[3]) ? 3 : 4))) files[path.basename(x)] = fs.readFileSync(x, 'utf8').replace(/^\uFEFF/, '');
  const B = require(here('board.js')), T = require(here('cpp.js')).Trouble, tell = e => { out(`${e.kind === 'unsupported' ? 'The pretend board does not know this (the real one may)' : 'MISTAKE'} in ${e.file || path.basename(f)}, line ${e.line}: ${e.msg}`); process.exitCode = 1; }; const opt = {}, L = require(here('libs.js')), lacks = [...new Set(Object.values(files).flatMap(L.wants))].filter(h => !B.knows(h) && !files[h]);
  if (net) { const dir = path.join(require('os').tmpdir(), 'robotready-libraries'); fs.mkdirSync(dir, { recursive: true }); const get = async l => { const u = L.address(l), p = path.join(dir, u.split('/').pop()); if (fs.existsSync(p)) return fs.readFileSync(p); const r = await fetch(u); if (!r.ok) throw Error(l.name + ': ' + r.status); const z = Buffer.from(await r.arrayBuffer()); fs.writeFileSync(p, z); return z; }, all = args.includes('--real');
    let g; try { g = await L.gather(files, { list: L.index(fs.readFileSync(here('libraries.txt'), 'utf8')), have: h => B.knows(h), get, all }); } catch (e) { die('The libraries could not be fetched: ' + e.message); } opt.libs = g.libs; opt.prefer = all; if (g.asked.length) out('Real libraries: ' + g.asked.map(x => x.name + ' ' + x.version + ' by ' + x.own).join(', ') + '\n'); }
  else if (lacks.length) out('The board does not know ' + lacks.join(', ') + '. With --fetch the real libraries are fetched from downloads.arduino.cc.\n');
  let b; try { b = B.make(files, path.basename(f), d, opt); } catch (e) { if (!(e instanceof T)) throw e; return tell({ msg: e.message, line: e.line, file: e.file, kind: e.kind }); }
  for (let k = 0; k < sec * 20 && !b.error; k++) b.run(50); out('Serial monitor after ' + sec + ' pretend seconds:\n' + (b.text() || '(empty)')); for (const U of b.units) { const l = screen(b, U); if (l) out('\nScreen "' + U.name + '": ' + l); } for (const s of b.says) out('NOTE: ' + (t.run.says[s.id] || s.id).replace(/\{(\d)\}/g, (_, i) => (s.data || s.args || s.a || [])[i])); for (const w of b.warnings || []) out('WARNING line ' + w.line + ': ' + w.msg); if (b.error) tell(b.error); out('This was a careful imitation, not the chip.');
} };
if (!a[0] || !Object.prototype.hasOwnProperty.call(what, a[0])) { out(HELP); process.exit(a[0] && !['help', '--help', '-h'].includes(a[0]) ? 2 : 0); } Promise.resolve(what[a[0]]()).catch(e => { console.error(e); process.exit(2); });
