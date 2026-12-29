// Turns an Arduino program (the everyday part of C++) into JavaScript, so that it can run in the page.
// Numbers behave as on the ESP32: 8 to 32 bit integers wrap, int / int drops the rest, float has 32 bits,
// char is unsigned. 64 bit integers are exact only up to 2^53. What is not supported is said with its line.
(function (root) {
  'use strict';
  class Trouble extends Error { constructor(msg, at, kind) { super(msg); this.line = at && at.line; this.file = at && at.file; this.kind = kind || 'code'; } }
  const not = (what, at) => { throw new Trouble(what, at, 'unsupported'); }, bad = (what, at) => { throw new Trouble(what, at); };

  // ---- words
  const OPS = ['<<=', '>>=', '...', '->*', '::', '->', '++', '--', '<<', '>>', '<=', '>=', '==', '!=', '&&', '||', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '##'];
  const utf8 = s => Array.from(new TextEncoder().encode(s));
  function lex(src, file) {
    const out = []; let i = 0, line = 1, fresh = true; src = src.replace(/\r\n?/g, '\n'); const N = src.length;
    const push = (t, v, more) => { out.push(Object.assign({ t, v, line, file, first: fresh }, more)); fresh = false; };
    const esc = () => { // after a backslash: one byte or more
      const c = src[i++]; if (c === 'n') return [10]; if (c === 't') return [9]; if (c === 'r') return [13]; if (c === 'a') return [7]; if (c === 'b') return [8]; if (c === 'f') return [12]; if (c === 'v') return [11]; if (c === 'e') return [27];
      if (c === 'x') { const m = /^[0-9a-fA-F]+/.exec(src.slice(i, i + 8)); if (!m) bad('\\x needs a hex number', { line, file }); i += m[0].length; return [parseInt(m[0], 16) & 255]; }
      if (/[0-7]/.test(c)) { const m = /^[0-7]{0,2}/.exec(src.slice(i, i + 2)); i += m[0].length; return [parseInt(c + m[0], 8) & 255]; }
      if (c === 'u') { const h = src.slice(i, i + 4); i += 4; return utf8(String.fromCharCode(parseInt(h, 16))); }
      return [c.charCodeAt(0)];
    };
    while (i < N) {
      const c = src[i];
      if (c === '\n') { line++; i++; fresh = true; continue; }
      if (c === '\\' && src[i + 1] === '\n') { i += 2; line++; continue; }
      if (/\s/.test(c)) { i++; continue; }
      if (c === '/' && src[i + 1] === '/') { while (i < N && src[i] !== '\n') i++; continue; }
      if (c === '/' && src[i + 1] === '*') { const at = { line, file }; i += 2; while (i < N && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') line++; i++; } if (i >= N) bad('this comment is never closed with */', at); i += 2; continue; }
      if (c === 'R' && src[i + 1] === '"') { const m = /^R"([^()\s\\]{0,16})\(/.exec(src.slice(i, i + 20)); if (m) { const end = src.indexOf(')' + m[1] + '"', i); if (end < 0) bad('this raw text is never closed', { line, file }); const s = src.slice(i + m[0].length, end); push('str', utf8(s)); line += s.split('\n').length - 1; i = end + m[1].length + 2; continue; } }
      if (/[A-Za-z_]/.test(c)) { const m = /^[A-Za-z_]\w*/.exec(src.slice(i, i + 200)); i += m[0].length; push('id', m[0]); continue; }
      if (/\d/.test(c) || (c === '.' && /\d/.test(src[i + 1] || ''))) {
        const m = /^(0[xX][0-9a-fA-F']+|0[bB][01']+|(?:\d[\d']*)?\.?\d*(?:[eE][+-]?\d+)?)([uUlLfF]*)/.exec(src.slice(i, i + 80)), s = m[1].replace(/'/g, ''), suf = m[2].toLowerCase(); i += m[0].length;
        if (/[A-Za-z_]/.test(src[i] || '')) { push('junk', '"' + m[0] + src[i] + '" is not a number'); let raw = m[0]; while (/[\w.]/.test(src[i] || '')) raw += src[i++]; out[out.length - 1].raw = raw; continue; }
        const real = !/^0[xXbB]/.test(s) && (/[.eE]/.test(s) || suf.includes('f')); let v = real ? parseFloat(s) : /^0\d/.test(s) ? parseInt(s, 8) : Number(s);
        push('num', suf.includes('f') ? Math.fround(v) : v, { ty: real ? (suf.includes('f') ? 'f32' : 'f64') : suf.includes('ll') ? (suf.includes('u') ? 'u64' : 'i64') : suf.includes('u') ? 'u32' : v > 4294967295 ? 'i64' : v > 2147483647 ? (/^0[xXbB]/.test(s) ? 'u32' : 'i64') : 'i32' }); continue;
      }
      if (c === '"' || c === "'") {
        const at = { line, file }, b = []; i++;
        while (src[i] !== c) { if (i >= N || src[i] === '\n') { b.junk = 'this ' + (c === '"' ? 'text' : 'letter') + ' is never closed with ' + c; break; } if (src[i] === '\\') { i++; if (src[i] === '\n') { i++; line++; continue; } b.push(...esc()); } else { const cp = src.codePointAt(i), ch = String.fromCodePoint(cp); b.push(...utf8(ch)); i += ch.length; } }
        if (b.junk) { push('junk', b.junk); continue; } i++; if (c === '"') push('str', b); else push('num', b.reduce((s, x) => s * 256 + x, 0), { ty: b.length > 1 ? 'i32' : 'char' }); continue;
      }
      const op = OPS.find(o => src.startsWith(o, i)) || c; if (!/[-+*/%=<>!&|^~?:;,.(){}[\]#]/.test(op[0])) { push('junk', 'this sign does not belong in a program: ' + c); i++; continue; }
      push('op', op); i += op.length;
    }
    return out;
  }

  // ---- lines that start with #
  function preprocess(files, main, sys) {
    const macros = new Map(), once = new Set(), used = [], out = [], libs = sys.libs || {}, touched = new Set(), done = new Set(), missing = []; const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), libOf = f => { const i = String(f || '').indexOf('/'); return i > 0 && own(libs, f.slice(0, i)) ? f.slice(0, i) : null; };
    // Where an #include leads: next to the file that asks, the board's own header, or a real library that was added
    const find = (s, from) => {
      const l = libOf(from), norm = p => { const r = []; for (const x of p.split('/')) if (x === '..') r.pop(); else if (x !== '.' && x) r.push(x); return r.join('/'); };
      if (l) { const p = norm(from.slice(0, from.lastIndexOf('/') + 1) + s); if (own(files, p)) return p; } const lib = () => { for (const n of l ? [l, ...Object.keys(libs)] : Object.keys(libs)) { const p = norm(n + '/' + libs[n].root + s); if (own(files, p)) return p; } return null; };
      if (own(files, s) && !(sys.prefer && own(sys.own || {}, s) && files[s] === sys.own[s] && lib())) return s; if (own(sys.headers, s) && !sys.prefer) return null; return lib();
    };
    const num = v => ({ t: 'num', v, ty: 'i32' }); for (const [k, v] of Object.entries(sys.macros || {})) macros.set(k, { body: [num(v)] });
    function expand(list, hide) {
      const res = [];
      for (let i = 0; i < list.length; i++) {
        const k = list[i], m = k.t === 'id' && !(hide && hide.has(k.v)) && macros.get(k.v); if (!m) {
          if (k.t === 'id' && k.v[0] === '_' && /^__(FILE|LINE|DATE|TIME|TIMESTAMP|func|FUNCTION|PRETTY_FUNCTION|COUNTER)__$|^__func__$/.test(k.v)) { res.push(k.v === '__LINE__' ? Object.assign({}, k, num(k.line)) : k.v === '__COUNTER__' ? Object.assign({}, k, num(run.count = (run.count || 0) + 1)) : Object.assign({}, k, { t: 'str', v: utf8({ __FILE__: String(k.file).split('/').pop(), __DATE__: 'Jan  1 2027', __TIME__: '12:00:00' }[k.v] || 'here') })); continue; } res.push(k); continue; }
        let body = m.body;
        if (m.args) {
          if (!list[i + 1] || list[i + 1].v !== '(' || list[i + 1].t !== 'op') { res.push(k); continue; }
          let depth = 0, j = i + 1; const args = [[]];
          for (; j < list.length; j++) { const x = list[j]; if (x.t === 'op' && /^[([{]$/.test(x.v)) { if (depth++) args[args.length - 1].push(x); } else if (x.t === 'op' && /^[)\]}]$/.test(x.v)) { if (!--depth) break; args[args.length - 1].push(x); } else if (x.t === 'op' && x.v === ',' && depth === 1 && !(m.more && args.length >= m.args.length)) args.push([]); else args[args.length - 1].push(x); }
          if (j >= list.length) bad('the brackets of ' + k.v + ' are never closed', k);
          i = j; body = []; const val = n => { const q = m.args.indexOf(n); return q < 0 ? null : args[q] || []; };
          for (let b = 0; b < m.body.length; b++) {
            const x = m.body[b], y = m.body[b + 1];
            if (x.t === 'op' && x.v === '#' && y && y.t === 'id' && val(y.v)) { body.push({ t: 'str', v: utf8(val(y.v).map(show).join(' ')) }); b++; } else if (y && y.t === 'op' && y.v === '##') { const z = m.body[b + 2], l = (x.t === 'id' && val(x.v)) || [x], r = (z.t === 'id' && val(z.v)) || [z]; let glued = l.map(show).join('') + r.map(show).join(''); b += 2; while (m.body[b + 1] && m.body[b + 1].t === 'op' && m.body[b + 1].v === '##' && m.body[b + 2]) { const q = m.body[b + 2]; glued += ((q.t === 'id' && val(q.v)) || [q]).map(show).join(''); b += 2; } body.push(...lex(glued, k.file)); } else { const v = x.t === 'id' && val(x.v); if (v) body.push(...expand(v, hide)); else body.push(x); }
          }
        }
        res.push(...expand(body.map(x => Object.assign({}, x, { line: k.line, file: k.file, first: false })), new Set([...(hide || []), k.v])));
      }
      return res;
    }
    const truth = (list, at) => { list = known(list, at); if (list.some((k, i) => k.t === 'id' && macros.get(k.v) && list[i + 1] && list[i + 1].v === '(' && list[i + 2] && list[i + 2].v === '<')) list = known(expand(list), at); return truth1(list, at); }, known = (list, at) => {
      const q = []; for (let i = 0; i < list.length; i++) if (list[i].t === 'id' && (list[i].v === 'defined' || list[i].v === '__has_include')) { const par = list[i + 1] && list[i + 1].v === '('; if (list[i].v === '__has_include') { let s = '', j = i + 2; while (list[j] && list[j].v !== ')') s += show(list[j++]); q.push(num(+(!!find(s.replace(/["<>]/g, ''), at.file) || !!sys.headers[s.replace(/["<>]/g, '')]))); i = j; continue; } const n = list[i + (par ? 2 : 1)]; if (!n) bad('defined needs a name', at); q.push(num(+macros.has(n.v))); i += par ? 3 : 1; } else q.push(list[i]); return q; }, truth1 = (q, at) => {
      const x = expand(q).map(k => k.t === 'id' ? num(k.v === 'true' ? 1 : 0) : k); if (!x.length) bad('#if needs a condition', at);
      return !!constant(new Parser(x.concat({ t: 'eof', v: 'end', line: at.line, file: at.file }), {}).expr(), {});
    };
    function run(name, from) {
      const text = Object.prototype.hasOwnProperty.call(files, name) ? files[name] : null; if (text == null) bad('there is no file ' + name + ' here. Add it with "Add a file"', from);
      if (once.has(name)) return; done.add(name); if (libOf(name)) touched.add(libOf(name)); if ((run.depth = (run.depth || 0) + 1) > 20) bad('files include each other without end', from);
      const all = lex(text, name), stack = []; let i = 0; const live = () => stack.every(s => s.on); let hold = [], pack = false;
      const flush = () => { if (hold.length) { const j = hold.find(k => k.t === 'junk'); if (j) bad(j.v, j); out.push(...expand(hold)); hold = []; } };
      while (i < all.length) {
        const k = all[i]; if (!(k.first && k.t === 'op' && k.v === '#')) { if (live()) hold.push(pack && k.t === 'id' && k.v === 'struct' ? Object.assign({}, k, { packed: true }) : k); i++; continue; }
        const l = []; i++; while (i < all.length && !all[i].first) l.push(all[i++]);
        const w = l.shift(); if (!w) continue; flush();
        if (w.v === 'if' || w.v === 'ifdef' || w.v === 'ifndef') { const on = live() && (w.v === 'if' ? truth(l, w) : macros.has(l[0] && l[0].v) === (w.v === 'ifdef')); stack.push({ on: live() ? on : false, done: on || !live(), at: w }); }
        else if (w.v === 'elif' || w.v === 'else') { const s = stack.pop(); if (!s) bad('#' + w.v + ' without #if', w); const on = !s.done && live() && (w.v === 'else' || truth(l, w)); stack.push({ on, done: s.done || on, at: s.at }); }
        else if (w.v === 'endif') { if (!stack.pop()) bad('#endif without #if', w); }
        else if (!live()) continue;
        else if (w.v === 'define') { const n = l.shift(); if (!n || n.t !== 'id') bad('#define needs a name', w); let args = null, more = false; if (l[0] && l[0].v === '(' && l[0].t === 'op' && new RegExp('#\\s*define\\s+' + n.v + '\\(').test(text)) { args = []; l.shift(); while (l.length && l[0].v !== ')') { const a = l.shift(); if (a.v === '...') { args.push('__VA_ARGS__'); more = true; } else if (a.t === 'id') args.push(a.v); } l.shift(); } macros.set(n.v, { args, more, body: l, own: !!name && !libOf(name) && name !== 'Arduino words' }); }
        else if (w.v === 'undef') macros.delete(l[0] && l[0].v);
        else if (w.v === 'include') { const s = l[0] && l[0].t === 'str' ? String.fromCharCode(...l[0].v) : l.slice(1, -1).map(k => k.raw || show(k)).join(''); const p = find(s, name); if (p) run(p, w); else if (own(sys.headers, s)) used.push(s); else if (/^(avr|util|sam|hardware|pico|stm32|nrf|variant)|^(Arduino|WProgram|pins_arduino|binary|inttypes|stdint|stdbool|stddef|stdlib|string|stdio|math|ctype|limits|float|assert|errno|cstdint|cstring|cmath|cstdlib|cstddef|cstdio|new|pgmspace|stdarg|cstdarg|cassert|sys\/\w+|cinttypes|climits|cfloat|cctype|initializer_list|type_traits|Esp|esp_attr|esp_system|esp_err|esp_log|core_version|esp_arduino_version|esp_idf_version|soc\/gpio_reg|soc\/gpio_struct|soc\/soc|driver\/gpio|rom\/gpio|esp32-hal[\w-]*|wiring_private|wiring_digital|algorithm|Printable|Print|Stream|HardwareSerial|IPAddress|Client|Server|Udp|WString|sdkconfig)(\.h)?$/i.test(s)) continue; else if (libOf(name)) { missing.push([s, libOf(name)]); } else if (l[0] && l[0].t === 'str' && /\.h(pp)?$/.test(s) && !/^(esp|driver\/|soc\/|rom\/|nvs|freertos|hal\/|lwip|mbedtls|BLE|Bluetooth|ESP|NimBLE|MD_|Blynk|Fire|Web|Async|Lora|LoRa|RF|Fast|SimpleT|Adafruit|Arduino|SD|SPIFFS|LittleFS|FS\.|Accel|Pub|IR|TFT|Tiny|One|Dallas|MPU|Stepper|Keypad)/.test(s)) bad('there is no file ' + s + ' here. Add it with "Add a file"', w); else not('the library ' + s, w); }
        else if (w.v === 'pragma') { if (l[0] && l[0].v === 'once') once.add(name); if (l[0] && l[0].v === 'pack') pack = l.some(x => x.t === 'num' && x.v === 1); }
        else if (w.v === 'error') { if (!libOf(name)) bad(l.map(show).join(' '), w); missing.push([l.map(show).join(' ').slice(0, 120), libOf(name)]); } else if (w.v === 'warning' || w.v === 'line' || libOf(name)) continue; else bad('unknown line: #' + w.v, w);
      }
      flush(); if (stack.length) bad('this #if has no #endif', stack[0].at); run.depth--;
    }
    for (const [re, f] of sys.prelude || []) if (files[f] != null && Object.entries(files).some(([n, t]) => !(sys.own || {})[n] && re.test(t))) run(f, null);
    if (sys.defs) { files = Object.assign({ 'Arduino words': sys.defs + (sys.libs ? sys.libDefs || '' : '') }, files); run('Arduino words', null); done.clear(); }
    run(main, null); const last = out[out.length - 1] || { line: 1, file: main };
    { // the .cpp files of every library that was used, as the real builder does. A file with a header of its own waits until somebody includes that header.
      const base = f => f.replace(/\.\w+$/, ''), heads = new Set(Object.keys(files).filter(f => libOf(f) && /\.(h|hpp|hh)$/i.test(f)).map(base)), seen = () => new Set([...done].map(base)), left = new Set(Object.keys(files).filter(f => libOf(f) && /\.(c|cpp|cc|cxx)$/i.test(f) && f.startsWith(libOf(f) + '/' + libs[libOf(f)].root)));
      for (let more = true; more;) { more = false; const s = seen(); for (const f of left) if (touched.has(libOf(f)) && !done.has(f) && (!heads.has(base(f)) || s.has(base(f)))) { left.delete(f); const keep = new Map(macros), d = run.depth; for (const [k, v] of keep) if (v.own) macros.delete(k); try { run(f, null); } catch (e) { if (!(e instanceof Trouble)) throw e; missing.push([e.message, libOf(f)]); run.depth = d; } for (const k of [...macros.keys()]) if (!keep.has(k)) macros.delete(k); for (const [k, v] of keep) macros.set(k, v); more = true; } }
    } out.push({ t: 'eof', v: 'the end of the program', line: last.line, file: last.file });
    return { tokens: out, used, missing, touched };
  }
  const show = k => k.t === 'str' ? '"' + String.fromCharCode(...k.v) + '"' : String(k.v);

  // ---- types: a word for numbers, an object for the rest
  const NUM = { bool: 1, char: 1, i8: 1, u8: 1, i16: 2, u16: 2, i32: 4, u32: 4, i64: 8, u64: 8, f32: 4, f64: 8 };
  const WORDS = { void: 'void', bool: 'bool', boolean: 'bool', char: 'char', byte: 'u8', word: 'u16', int8_t: 'i8', uint8_t: 'u8', int16_t: 'i16', uint16_t: 'u16', int32_t: 'i32', uint32_t: 'u32', int64_t: 'i64', uint64_t: 'u64', size_t: 'u32', ssize_t: 'i32', uint: 'u32', ulong: 'u32', ushort: 'u16', uchar: 'u8', float: 'f32', double: 'f64', time_t: 'i64', int_fast8_t: 'i32', uint_fast8_t: 'u32', int_fast16_t: 'i32', uint_fast16_t: 'u32', int_fast32_t: 'i32', uint_fast32_t: 'u32', int_least8_t: 'i8', uint_least8_t: 'u8', int_least16_t: 'i16', uint_least16_t: 'u16', int_least32_t: 'i32', uint_least32_t: 'u32', wchar_t: 'i32', uintptr_t: 'u32', intptr_t: 'i32', auto: 'auto',
    TickType_t: 'u32', BaseType_t: 'i32', UBaseType_t: 'u32', esp_err_t: 'i32', gpio_num_t: 'i32', wl_status_t: 'i32', i2s_port_t: 'i32' };
  const ptr = to => ({ k: 'ptr', to }), isPtr = t => t && t.k === 'ptr', isArr = t => t && t.k === 'arr', isCls = (t, n) => t && t.k === 'cls' && (!n || t.name === n), isNum = t => typeof t === 'string' && t in NUM, isInt = t => isNum(t) && t[0] !== 'f', isStr = t => isCls(t, 'String');
  const same = (a, b) => a === b || (a && b && a.k === b.k && a.k && (a.k === 'cls' ? a.name === b.name : a.k === 'fn' || same(a.to || a.of, b.to || b.of)));
  const NAMES = { i8: 'int8_t', u8: 'uint8_t', i16: 'int16_t', u16: 'uint16_t', i32: 'int', u32: 'unsigned int', i64: 'long long', u64: 'unsigned long long', f32: 'float', f64: 'double', null: 'nullptr' };
  const tn = t => typeof t === 'string' ? NAMES[t] || t : t.k === 'ptr' ? tn(t.to) + ' *' : t.k === 'arr' ? tn(t.of) + ' array' : t.k === 'ref' ? tn(t.to) : t.k === 'cls' ? t.show || (t.std ? 'std::string' : t.name) : t.k === 'tp' ? t.name : 'function';

  // template<...> ... : r[i] is the word template. Keeps it in `to` and gives the place behind it. home: the class it stands in
  function takeTemplate(r, i, to, home) {
    const op = (x, v) => !!x && x.t === 'op' && x.v === v, has = (o, k) => Object.prototype.hasOwnProperty.call(o, k), k = r[i], { cls, fns } = to;
    let j = i + 2, d = 1; const ps = [[]]; for (; r[j]; j++) { const x = r[j]; if (op(x, '<') || op(x, '(')) d++; if (op(x, ')')) d--; if (op(x, '>') && !--d) break; if (op(x, '>>') && (d -= 2) <= 0) break; if (op(x, ',') && d === 1) ps.push([]); else ps[ps.length - 1].push(x); }
    const whole = !ps[0].length, params = whole ? [] : ps.map(p => { const e = p.findIndex(x => op(x, '=')), h = e < 0 ? p : p.slice(0, e), pack = h.some(x => op(x, '...')), n = h.filter(x => x.t === 'id'); return { name: n.length > 1 || !/^(typename|class)$/.test(n[0].v) ? n[n.length - 1].v : '$none' + j + h.length, type: h[0].v === 'typename' || h[0].v === 'class', pack, def: e < 0 ? null : p.slice(e + 1) }; });
    let s = ++j; if (!r[s]) bad('this template is not finished', k); if (r[s].v === 'template') not('a template inside a template', k); while (r[s].t === 'id' && /^(inline|static|constexpr|IRAM_ATTR)$/.test(r[s].v) && /^(class|struct|union)$/.test((r[s + 1] || {}).v)) j = ++s;
    const group = j => { let d = 0; do { if (r[j].t === 'eof') bad('this template is never closed', k); if (r[j].t === 'op' && /^[({[]$/.test(r[j].v)) d++; if (r[j].t === 'op' && /^[)}\]]$/.test(r[j].v)) d--; j++; } while (d); return j; };
    if (r[s].v === 'using' || r[s].v === 'typedef') not('a template for a name', k);
    if (/^(class|struct|union)$/.test(r[s].v)) {
      const n = r[s + 1].v; let spec = null, from = s + 2; if (op(r[s + 2], '<')) { let q = s + 3, z = 1; for (; z > 0; q++) { if (r[q].t === 'eof') bad('this template is not finished', k); if (op(r[q], '<')) z++; if (op(r[q], '>')) z--; if (op(r[q], '>>')) z -= 2; } spec = r.slice(s + 2, q); from = q; }
      while (!op(r[j], '{') && !op(r[j], ';')) { if (r[j].t === 'eof') bad('this template is not finished', k); j++; }
      if (op(r[j], '{')) { j = group(j); const own = has(cls, n) ? cls[n] : (cls[n] = { out: [], specs: [] }); if (spec) (own.specs = own.specs || []).push({ params, spec, tokens: r.slice(s, s + 2).concat(r.slice(from, j)), out: [] }); else Object.assign(own, { params, tokens: r.slice(s, j) }); } return op(r[j], ';') ? j + 1 : j;
    }
    let a = 0, name = null, of = null, plain = null, cut = null; for (; !name; j++) {
      const x = r[j]; if (x.t === 'eof' || op(x, ';') || op(x, '{') || op(x, '=')) not('this kind of template', k); if (op(x, '<')) a++; if (op(x, '>')) a--; if (op(x, '>>')) a -= 2;
      let paren = j + 1; if (whole && !a && x.t === 'id' && op(r[j + 1], '<')) { let q = j + 2, z = 1; for (; z > 0 && r[q].t !== 'eof'; q++) { if (op(r[q], '<')) z++; if (op(r[q], '>')) z--; if (op(r[q], '>>')) z -= 2; } if (op(r[q], '(')) { cut = [j + 1, q]; paren = q; } }
      if (!a && x.t === 'id' && !/^(decltype|__attribute__|alignas|noexcept)$/.test(x.v) && (op(r[paren], '(') || x.v === 'operator')) { name = x.v; if (op(r[j - 1], '::') && (op(r[j - 2], '>') || op(r[j - 2], '>>'))) { let q = j - 2, z = 0; do { if (op(r[q], '>')) z++; if (op(r[q], '>>')) z += 2; if (op(r[q], '<')) z--; q--; } while (z > 0); of = [r[q].v, q + 1, j - 1]; } else if (op(r[j - 1], '::') && r[j - 2].t === 'id') plain = r[j - 2].v; if (cut) j = cut[1] - 1; }
    }
    if (name === 'operator' && r[j].t === 'op') { name += r[j].v; if (op(r[j], '(') || op(r[j], '[')) name += r[j + 1].v; }
    let colon = false, e = j; for (;;) { const x = r[e]; if (x.t === 'eof') bad('this template is not finished', k); if (op(x, ';')) { e++; break; } if (op(x, ':')) colon = true; if (op(x, '{')) { const init = colon && r[e - 1].t === 'id'; e = group(e); if (!init) break; continue; } if (op(x, '(')) { e = group(e); continue; } e++; }
    const body = !op(r[e - 1], ';'), at = home || plain, key = at ? at + '::' + (name === at ? '$new' : name) : name;
    if (whole) { if (body && !of) { const t = r.slice(s, e); if (cut) t.splice(cut[0] - s, cut[1] - cut[0]); (to.out || []).push(...t.map((x, q) => q ? x : Object.assign({}, x, { spec: 1 }))); } return e; }
    if (of) { if (body) (has(cls, of[0]) ? cls[of[0]] : (cls[of[0]] = { out: [], specs: [] })).out.push({ params, tokens: r.slice(s, of[1]).concat(r.slice(of[2], e)) }); } else if (body) (has(fns, key) ? fns[key] : (fns[key] = [])).push({ params, tokens: plain ? r.slice(s, e).filter((x, q, l) => !((x.v === plain && op(l[q + 1], '::')) || (op(x, '::') && q && l[q - 1].v === plain))) : r.slice(s, e), name: key, home: at, at: k });
    return e;
  }

  // ---- before the grammar: namespaces become flat, std::x becomes std_x where our own library has one, templates are taken
  // out and kept. They are written out for each set of types when they are used, as the real compiler does.
  function arrange(l, soft) {
    const op = (x, v) => !!x && x.t === 'op' && x.v === v, ns = new Set(['fs']), std = new Set(['std_string', 'std_function', 'std_move']), r = [], some = new Set(); let whole = false;
    l.forEach((k, i) => { if (k.t !== 'id') return; if (/^std_\w/.test(k.v)) std.add(k.v); if (k.v === 'namespace' && !(l[i - 1] && l[i - 1].v === 'using')) for (let j = i + 1; l[j] && !op(l[j], '{') && !op(l[j], ';') && !op(l[j], '='); j++) if (l[j].t === 'id') ns.add(l[j].v); });
    for (let i = 0; i < l.length; i++) {
      const k = l[i], n = l[i + 1], m = l[i + 2], b = r[r.length - 1]; if (k.t !== 'id') { r.push(k); continue; }
      if (k.v === '__attribute__') { let d = 0, p = false; do { i++; if (op(l[i], '(')) d++; if (op(l[i], ')')) d--; if (l[i].v === 'packed' || l[i].v === '__packed__') p = true; } while (d && l[i]); if (p) { let j = r.length - 1; if (op(r[j], '}')) { d = 0; do { if (op(r[j], '}')) d++; if (op(r[j], '{')) d--; j--; } while (d && j > 0); while (j > 0 && !/^(struct|union|class)$/.test(r[j].v)) j--; } if (r[j] && /^(struct|union|class)$/.test(r[j].v)) r[j].packed = true; } continue; }
      if (k.v === 'using' && n) { let j = i; while (l[j] && !op(l[j], ';')) j++; if (n.v === 'namespace') { if (m.v === 'std') whole = true; i = j; continue; } if (!op(m, '=')) { some.add(l[j - 1].v); i = j; continue; } }
      if (op(n, '::') && !op(b, '.') && !op(b, '->') && m && m.t === 'id') {
        if (k.v === 'std') { const same = { unordered_map: 'map', unordered_set: 'set', shared_ptr: 'unique_ptr', make_shared: 'make_unique', stable_sort: 'sort' }[m.v]; if (same) m.v = same; r.push(std.has('std_' + m.v) ? Object.assign({}, m, { v: 'std_' + m.v }) : Object.assign({}, m, { std: true })); i += 2; continue; }
        if (ns.has(k.v)) { i++; continue; }
      }
      r.push((whole || some.has(k.v)) && std.has('std_' + k.v) && !op(b, '.') && !op(b, '->') && (op(n, '<') || k.v === 'string' || (op(n, '(') && !['map', 'function', 'array'].includes(k.v))) ? Object.assign({}, k, { v: 'std_' + k.v }) : k);
    }
    const out = [], cls = {}, fns = {}, has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    { const o = (x, v) => !!x && x.t === 'op' && x.v === v, named = new Set(); for (let i = 1; i < r.length; i++) if (r[i].t === 'id' && r[i].v === 'byte' && r[i - 1].t === 'id' && /^(u?int(8|16|32)_t|int|char|uchar|long|short|unsigned|byte)$/.test(r[i - 1].v)) named.add(r[i].file);
      for (let i = 0; i < r.length; i++) { const k = r[i]; if (o(k, '[') && o(r[i + 1], '[')) { let j = i + 2; while (r[j] && r[j].t !== 'eof' && !(o(r[j], ']') && o(r[j + 1], ']'))) j++; r.splice(i, j + 2 - i); i--; continue; } if (k.t !== 'id') continue; const w = k.v === 'and' ? '&&' : k.v === 'or' ? '||' : k.v === 'not' ? '!' : null; if (w && !o(r[i - 1], '.')) { r[i] = Object.assign({}, k, { t: 'op', v: w }); continue; }
        if (k.v === 'byte' && named.has(k.file) && r[i + 1] && r[i + 1].t === 'op' && (!['*', '&', '::', '('].includes(r[i + 1].v) || (r[i + 1].v === '&' && r[i + 2] && r[i + 2].t === 'num')) && !(o(r[i - 1], '(') && o(r[i + 1], ')') && r[i + 2] && (r[i + 2].t !== 'op' || o(r[i + 2], '(')))) r[i] = Object.assign({}, k, { v: 'byte$' }); } }
    const inside = []; let deep = 0, next = null; // are we inside of a class? Then the class itself takes care of its templates
    for (let i = 0; i < r.length; i++) { // template<typename T> using A = B<T>; is only another name
      if (r[i].t !== 'id' || r[i].v !== 'template' || !r[i + 12] || r[i + 5].v !== 'using' || !op(r[i + 7], '=') || !op(r[i + 9], '<') || r[i + 10].v !== r[i + 3].v || !op(r[i + 11], '>') || !op(r[i + 12], ';')) continue;
      const a = r[i + 6].v, b = r[i + 8].v; r.splice(i, 13); for (let j = i; j < r.length; j++) if (r[j].t === 'id' && r[j].v === a) r[j] = Object.assign({}, r[j], { v: b }); i--;
    }
    for (let i = 0; i < r.length; i++) {
      const k = r[i];
      if (k.t === 'id' && /^(class|struct|union)$/.test(k.v) && !(r[i - 1] && r[i - 1].v === 'enum')) next = deep; if (op(k, ';') && next === deep) next = null; if (op(k, '(') && next === deep) next = null; if (op(k, '{')) { if (next === deep) { inside.push(deep); next = null; } deep++; } if (op(k, '}')) { deep--; if (inside[inside.length - 1] === deep) inside.pop(); }
      if (!(k.t === 'id' && k.v === 'template' && op(r[i + 1], '<')) || inside.length) { out.push(k); continue; }
      try { i = takeTemplate(r, i, { cls, fns, out }) - 1; } catch (e) { if (!(e instanceof Trouble) || !soft || !soft(k.file)) throw e; let d = 0; for (i++; r[i].t !== 'eof'; i++) { if (op(r[i], '{') || op(r[i], '(')) d++; if (op(r[i], '}') || op(r[i], ')')) { d--; if (!d && op(r[i], '}')) break; } if (!d && op(r[i], ';')) break; } if (r[i].t === 'eof') i--; }
    }
    return { tokens: out, tpl: { cls, fns }, made: { map: {}, classes: [], fns: [], n: 0 } };
  }
  const holds = t => !!t && typeof t === 'object' && (t.k === 'tp' || holds(t.to) || holds(t.of) || (t.k === 'fn' && (holds(t.ret) || t.args.some(holds))) || (t.targs || []).some(a => holds(a.ty)));
  const word = t => typeof t === 'string' ? t : t.k === 'fn' ? 'fn_' + word(t.ret) + (t.args || []).map(x => '_' + word(x)).join('') + (t.g ? '_g' + (t.g.id = t.g.id || ++word.n) : '') : t.k === 'ptr' ? 'p_' + word(t.to) : t.k === 'ref' ? 'r_' + word(t.to) : t.k === 'arr' ? 'a' + t.n + '_' + word(t.of) : t.name; word.n = 0;

  // ---- grammar
  const SKIP = new Set(['const', 'volatile', 'static', 'inline', 'extern', 'constexpr', 'register', 'mutable', 'virtual', 'explicit', 'IRAM_ATTR', 'DRAM_ATTR', 'PROGMEM', 'RTC_DATA_ATTR', 'ICACHE_RAM_ATTR', 'typename', 'friend', 'noexcept', 'override', 'final']);
  const PREC = { '||': 1, '&&': 2, '|': 3, '^': 4, '&': 5, '==': 6, '!=': 6, '<': 7, '>': 7, '<=': 7, '>=': 7, '<<': 8, '>>': 8, '+': 9, '-': 9, '*': 10, '/': 10, '%': 10 };
  const ASSIGN = new Set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=']);
  class Parser {
    constructor(k, types, tpl, made) { this.k = k; this.i = 0; this.types = types; this.tpl = tpl || { cls: {}, fns: {} }; this.made = made || { map: {}, classes: [], fns: [], n: 0 }; }
    get c() { return this.k[this.i]; } at(n) { return this.k[Math.min(this.i + n, this.k.length - 1)]; }
    is(v) { return this.c.t !== 'str' && this.c.t !== 'num' && this.c.v === v; } eat(v) { if (this.is(v)) { this.i++; return true; } return false; }
    want(v, why) { if (!this.eat(v)) { const p = this.k[Math.max(0, this.i - 1)]; bad('here a ' + v + ' is missing' + (why ? ' ' + why : '') + ', before "' + show(this.c) + '"', p); } }
    name() { if (this.c.t !== 'id') bad('here a name is needed, not "' + show(this.c) + '"', this.c); return this.k[this.i++].v; }
    inner(a, b) { const own = Object.prototype.hasOwnProperty.call(this.types, a) && this.types[a]; if (own && own.k === 'cls' && own.name !== a && Object.prototype.hasOwnProperty.call(this.types, own.name + '::' + b)) return this.types[own.name + '::' + b]; for (let q = a, k = 0; q && k < 9; q = (this.made.bases || {})[q], k++) if (Object.prototype.hasOwnProperty.call(this.types, q + '::' + b)) return this.types[q + '::' + b]; return null; }
    isType(n = 0) {
      const k = this.at(n); if (k.t === 'ty') return true; if (k.t !== 'id') return false; if (k.v in this.tpl.cls || k.v === 'std_function' || k.v === 'StaticJsonDocument') return this.at(n + 1).v === '<'; if (SKIP.has(k.v)) return true;
      if (['unsigned', 'signed', 'short', 'long', 'int', 'struct', 'enum', 'class', 'union'].includes(k.v)) return true;
      return Object.prototype.hasOwnProperty.call(WORDS, k.v) || Object.prototype.hasOwnProperty.call(this.types, k.v);
    }
    skips() { return SKIP.has(this.c.v) && !(this.c.v === 'final' && [';', '=', '[', ','].includes(this.at(1).v)); } // final may also be a name
    type() { // the word or words before the name
      const at = this.c, f = { static: false, const: false, rtc: false }, w = []; let t = null;
      for (;;) {
        const k = this.c; if (k.t === 'ty') { if (t || w.length) break; t = k.ty; this.i++; continue; } if (k.t !== 'id') break;
        if (this.skips()) { if (k.v === 'friend') f.friend = true; if (k.v === 'static') f.static = true; if (k.v === 'const' || k.v === 'constexpr') f.const = true; if (k.v === 'extern') f.extern = true; if (k.v === 'RTC_DATA_ATTR') f.rtc = true; this.i++; continue; }
        if (k.v === '__attribute__') { this.i++; this.skip(); continue; }
        if (['unsigned', 'signed', 'short', 'long', 'int'].includes(k.v)) { if (t) break; w.push(k.v); this.i++; continue; }
        if (t) break; if (w.length) { if (k.v === 'char' || k.v === 'double') { w.push(k.v); this.i++; continue; } break; }
        if (k.v === 'struct' || k.v === 'enum' || k.v === 'class' || k.v === 'union') { this.i++; continue; }
        if (this.at(1).v === '<' && this.at(1).t === 'op') {
          if (k.v === 'std_function') { this.i++; t = this.targs()[0].ty; if (!t || t.k !== 'fn') bad('std::function needs what it takes and gives, like std::function<void(int)>', k); continue; }
          if (k.v === 'StaticJsonDocument') { this.i++; this.targs(); t = this.types.JsonDocument || bad('JSON needs #include <ArduinoJson.h>', k); continue; }
          if (Object.prototype.hasOwnProperty.call(this.tpl.cls, k.v)) { this.i++; t = this.instance(k.v, this.targs(), k); while (this.is('::') && this.at(1).t === 'id') { const n = this.at(1).v, c = this.made.classes.find(x => x.name === t.name), d = c && c.fields.find(x => x.name === 'd'); if (this.types[t.name + '::' + n]) t = this.types[t.name + '::' + n]; else if (d && /iterator$/.test(n)) t = ptr(d.t.of); else if (d && n === 'value_type') t = d.t.of; else if (n === 'size_type') t = 'u32'; else break; this.i += 2; } continue; }
        }
        if (Object.prototype.hasOwnProperty.call(WORDS, k.v)) { t = WORDS[k.v]; this.i++; continue; }
        if (Object.prototype.hasOwnProperty.call(this.types, k.v)) { t = this.types[k.v]; this.i++; if (this.is('::') && this.at(1).t === 'id') { const z = this.inner(k.v, this.at(1).v); if (z) { t = z; this.i += 2; } } if (this.is('<')) not('templates like ' + k.v + '<...>', k); continue; }
        break;
      }
      if (w.length) { const u = w.includes('unsigned'), n = w.filter(x => x === 'long').length; t = w.includes('char') ? (u ? 'u8' : w.includes('signed') ? 'i8' : 'char') : w.includes('double') ? 'f64' : w.includes('short') ? (u ? 'u16' : 'i16') : n > 1 ? (u ? 'u64' : 'i64') : u ? 'u32' : 'i32'; }
      if (!t && this.c.std) bad('std::' + this.c.v + ' is not known here. Is the #include missing? Each std:: type needs its own, like #include <vector>', this.c); if (!t) bad('"' + show(this.c) + '" is not a known type or name', this.c); f.t = t; f.line = at.line; f.file = at.file; return f;
    }
    // < ... > after the name of a template: types and numbers
    targs() {
      this.want('<'); const a = []; for (;;) { if (this.is('>>')) this.k.splice(this.i, 1, Object.assign({}, this.c, { v: '>' }), Object.assign({}, this.c, { v: '>' })); if (this.eat('>')) break; if (this.isType()) { const f = this.type(); let t = this.marks(f.t); if (this.is('(')) t = { k: 'fn', ret: t, args: this.params().map(x => x.t) }; a.push({ ty: this.dims(t) }); } else { const from = this.i; this.bin(9); a.push({ v: this.k.slice(from, this.i) }); } this.eat(','); } return a;
    }
    // One template with its types filled in: the words are exchanged, then it is read like any other class or function
    fill(def, args, own) {
      const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k), m = {}; def.params.forEach((p, i) => { m[p.name] = args[i]; });
      const packs = def.params.filter(p => p.pack); if (packs.length) def = { params: def.params, tokens: this.unpack(def.tokens, def.params, args) };
      return def.tokens.flatMap((k, i, l) => { if (k.t !== 'id') return [Object.assign({}, k)]; const a = has(m, k.v) && !(l[i - 1] && l[i - 1].t === 'op' && /^(\.|->|::)$/.test(l[i - 1].v)) ? m[k.v] : null; if (a) return a.ty ? [Object.assign({}, k, { t: 'ty', ty: a.ty, v: tn(a.ty) })] : a.v.length === 1 ? [Object.assign({}, a.v[0], { line: k.line, file: k.file })] : [Object.assign({}, k, { t: 'op', v: '(' }), ...a.v.map(x => Object.assign({}, x, { line: k.line, file: k.file })), Object.assign({}, k, { t: 'op', v: ')' })]; if (own && k.v === own[0] && !(l[i + 1] && l[i + 1].t === 'op' && l[i + 1].v === '<')) return [Object.assign({}, k, { v: own[1] })]; return [Object.assign({}, k)]; }).concat({ t: 'eof', v: 'the end of the template', line: def.tokens[0].line, file: def.tokens[0].file });
    }
    unpack(l, params, args) { // Args... args  becomes  int args$0, float args$1
      const op = (x, v) => !!x && x.t === 'op' && x.v === v, types = {}, names = new Set(); params.forEach((p, i) => { if (p.pack) types[p.name] = args[i] && args[i].pack || []; }); const n = Math.max(...Object.values(types).map(x => x.length)); l = l.slice();
      for (let i = 0; i < l.length; i++) if (op(l[i], '...') && l[i + 1] && l[i + 1].t === 'id') { let j = i - 1; while (j >= 0 && !op(l[j], ',') && !op(l[j], '(') && !op(l[j], '<')) j--; if (l.slice(j + 1, i).some(x => x.t === 'id' && x.v in types)) names.add(l[i + 1].v); }
      for (let i = 0; i < l.length; i++) {
        if (!op(l[i], '...')) continue; if (l[i - 1] && l[i - 1].v === 'sizeof') { let j = i; while (!op(l[j], ')')) j++; l.splice(i - 1, j - i + 2, Object.assign({}, l[i], { t: 'num', v: n, ty: 'u32' })); continue; }
        let j = i - 1, d = 0; for (; j >= 0; j--) { const x = l[j]; if (op(x, ')') || op(x, '}') || op(x, ']')) d++; if (op(x, '(') || op(x, '{') || op(x, '[')) { if (!d) break; d--; } if (op(x, '>') && !d && !(l[j - 1] && l[j - 1].t === 'num')) { let z = 0, q = j; for (; q >= 0; q--) { if (op(l[q], '>')) z++; if (op(l[q], '<') && !--z) break; if (op(l[q], ';')) { q = -1; break; } } if (q > 0) { j = q; continue; } } if (!d && (op(x, ',') || op(x, '<') || op(x, ';') || op(x, '=') || x.v === 'return')) break; }
        const pat = l.slice(j + 1, i), name = l[i + 1] && l[i + 1].t === 'id' && names.has(l[i + 1].v) ? l[i + 1] : null, made = [];
        for (let k = 0; k < n; k++) { if (k) made.push(Object.assign({}, l[i], { t: 'op', v: ',' })); for (const x of pat) { if (x.t === 'id' && x.v in types) { const a = types[x.v][k]; made.push(...a.ty ? [Object.assign({}, x, { t: 'ty', ty: a.ty, v: tn(a.ty) })] : a.v); } else if (x.t === 'id' && names.has(x.v)) made.push(Object.assign({}, x, { v: x.v + '$' + k })); else made.push(Object.assign({}, x)); } if (name) made.push(Object.assign({}, name, { v: name.v + '$' + k })); }
        let a = j + 1, b = i + (name ? 2 : 1); if (!n) { if (op(l[a - 1], ',')) a--; else if (op(l[b], ',')) b++; } l.splice(a, b - a, ...made); i = a + made.length - 1;
      } return l;
    }
    sub(tokens) { const p = new Parser(tokens, this.types, this.tpl, this.made); p.soft = this.soft; p.lost = this.lost = this.lost || []; p.protos = this.protos = this.protos || []; return p; }
    instance(name, args, at) {
      let def = this.tpl.cls[name]; const all = def; if (def.params) { const i = def.params.findIndex(p => p.pack); if (i >= 0) args = args.slice(0, i).concat({ pack: args.slice(i), v: [] }); } if (!def.params) bad('the template ' + name + ' has no body', at); args = args.slice(); if (args.length > def.params.length) bad(name.replace(/^std_/, 'std::') + ' takes ' + def.params.length + ' things in < >', at);
      def.params.forEach((p, i) => { if (p.pack) return; if (args[i]) { if (!args[i].ty !== !p.type) bad('< > of ' + name.replace(/^std_/, 'std::') + ': "' + p.name + '" must be a ' + (p.type ? 'type' : 'number'), at); return; } if (!p.def) bad(name.replace(/^std_/, 'std::') + ' needs "' + p.name + '" in < >', at); const q = this.sub(this.fill({ params: def.params.slice(0, i), tokens: p.def }, args)); if (p.type) args[i] = { ty: q.marks(q.type().t) }; else args[i] = { v: q.k.slice(0, -1) }; });
      args = args.map(a => { if (a.ty || a.pack || a.v.length < 2) return a; let v = a.v; const x = constant(this.sub(v.concat({ t: 'eof', v: '' })).expr(), {}); if (x != null && Number.isInteger(x) && x >= 0) return { v: [{ t: 'num', v: x, ty: 'i32', line: v[0].line, file: v[0].file }] }; const o = (k, c) => k.t === 'op' && k.v === c; while (v.length > 2 && o(v[0], '(') && o(v[v.length - 1], ')') && v.slice(1, -1).every(k => !o(k, '(') && !o(k, ')'))) v = v.slice(1, -1); return { v }; });
      const key = name + '_' + args.flatMap(a => a.pack || [a]).map(a => a.ty ? word(a.ty) : a.v.map(show).join('')).join('_').replace(/\W/g, c => '$' + c.charCodeAt(0)), t = { k: 'cls', name: key, tpl: name, targs: args, show: name.replace(/^std_/, 'std::') + '<' + args.flatMap(a => a.pack || [a]).map(a => a.ty ? tn(a.ty) : a.v.map(show).join('')).join(', ') + '>' };
      if (args.some(a => holds(a.ty))) return t; if (this.made.map[key]) return this.made.map[key]; if (++this.made.n > 300) bad('templates that make each other without end', at); this.made.map[key] = this.types[key] = t;
      for (const s of all.specs || []) { // a version of its own for some types
        const p = this.sub(this.fill({ params: s.params, tokens: s.spec }, s.params.map(q => q.type ? { ty: { k: 'tp', name: q.name } } : { v: [{ t: 'id', v: q.name }] }))), m = {}; let w; try { w = p.targs(); } catch (e) { continue; }
        const eq = (t, y) => { if (!t || !y) return false; if (t.k === 'tp') { if (m[t.name] && m[t.name].ty) return same(m[t.name].ty, y); m[t.name] = { ty: y }; return true; } if (t.k && y.k === t.k && (t.k === 'ptr' || t.k === 'ref')) return eq(t.to, y.to); if (t.k === 'arr' && isArr(y)) return eq(t.of, y.of); return word(t) === word(y); };
        const num = v => { const x = constant(this.sub(v.concat({ t: 'eof', v: '' })).expr(), {}); return x == null ? v.map(show).join('') : x; };
        if (w.length === args.length && w.every((x, i) => x.ty ? eq(x.ty, args[i].ty) : !args[i].ty && (x.v.length === 1 && s.params.some(q => q.name === x.v[0].v) ? (m[x.v[0].v] = args[i], true) : num(x.v) === num(args[i].v)))) { def = { params: s.params, tokens: s.tokens, out: s.out }; args = s.params.map(q => m[q.name]); if (args.some(x => !x)) { def = all; continue; } break; }
      }
      if (!def.clean) { def.clean = 1; const o = (x, v) => !!x && x.t === 'op' && x.v === v, l = def.tokens; for (let i = 1; i < l.length; i++) if (l[i].t === 'id' && l[i].v === name && o(l[i + 1], '<') && (['{', '}', ';', ':', '~'].some(v => o(l[i - 1], v)) || l[i - 1].v === 'explicit')) { let j = i + 1, d = 0; do { if (o(l[j], '<')) d++; if (o(l[j], '>')) d--; j++; } while (d > 0 && l[j]); if (o(l[j], '(')) l.splice(i + 1, j - i - 1); } }
      const c = this.sub(this.fill(def, args, [name, key])).classDef(); c.name = key; c.show = t.show; this.made.classes.push(c);
      for (const o of def.out) { const got = { vars: [], fns: [], classes: [], enums: [] }; this.sub(this.fill({ params: o.params, tokens: o.tokens }, args, [name, key])).top(got); this.made.fns.push(...got.fns); }
      return t;
    }
    skip() { let d = 0; do { if (this.c.t === 'eof') bad('brackets are never closed', this.c); if (/^[({[]$/.test(this.c.v) && this.c.t === 'op') d++; else if (/^[)}\]]$/.test(this.c.v) && this.c.t === 'op') d--; this.i++; } while (d); }
    marks(t) { if (t && t.k === 'fn') while (this.is('*') && this.c.t === 'op') this.i++; while (this.c.t === 'op' && (this.is('*') || this.is('&') || this.is('&&')) || (this.c.t === 'id' && this.skips())) { if (this.eat('*')) t = ptr(t); else if (this.eat('&') || this.eat('&&')) t = { k: 'ref', to: t }; else this.i++; } return t; }
    dims(t) { const d = []; while (this.eat('[')) { d.push(this.is(']') ? null : this.expr()); this.want(']'); } for (const n of d.reverse()) t = { k: 'arr', of: t, n }; return t; }
    declarator(base) { // *name[3], or a pointer to a function
      let t = this.marks(base); const at = this.c;
      if (this.is('[') && (base === 'auto' || t === 'auto' || t.to === 'auto') && this.at(1).t === 'id') { this.i++; const binds = []; do binds.push(this.name()); while (this.eat(',')); this.want(']'); return { t, name: '$b' + (this.made.u = (this.made.u || 0) + 1), binds, at }; } // auto [a, b] = ...
      if (this.is('(') && (this.at(1).v === '*' || this.at(1).v === '&') && this.at(1).t === 'op') { const r = this.at(1).v === '&'; this.i += 2; let of = null, n = this.c.t === 'id' ? this.name() : ''; while (this.eat('::')) { of = n; n = this.name(); } if (of && this.is('[')) { this.i++; const k = this.is(']') ? null : this.cond(); this.want(']'); this.want(')'); const a = this.params(); return { t: { k: 'arr', n: k, of: { k: 'fn', ret: t, args: a.map(x => x.t) } }, name: n, at, of }; } if (of) { this.want(')'); const a = this.params(); return { t: { k: 'fn', ret: t, args: a.map(x => x.t) }, name: n, at, of }; } if (r && this.is(')') && this.at(1).v === '[') { this.i++; return { t: { k: 'ref', to: this.dims(t) }, name: n, at }; } if (this.is('[')) { this.i++; const k = this.is(']') ? null : this.cond(); this.want(']'); this.want(')'); const a = this.params(); return { t: { k: 'arr', n: k, of: { k: 'fn', ret: t, args: a.map(x => x.t) } }, name: n, at }; } this.want(')'); if (!r && this.is('[')) return { t: ptr(this.dims(t)), name: n, at }; const a = this.params(); return { t: { k: 'fn', ret: t, args: a.map(x => x.t) }, name: n, at }; }
      const name = this.c.t === 'id' ? this.name() : ''; const z = this.dims(t); while (this.c.t === 'id' && ['PROGMEM', 'DRAM_ATTR', 'RTC_DATA_ATTR'].includes(this.c.v)) this.i++; return { t: z, name, at };
    }
    params() { this.want('('); const out = []; if (this.is('void') && this.at(1).v === ')') this.i++; while (!this.is(')')) { if (this.eat('...')) { out.va = true; break; } const f = this.type(), d = this.declarator(f.t); if (isArr(d.t)) d.t = ptr(d.t.of); if (this.eat('=')) d.def = this.assign(); d.const = f.const; out.push(d); if (this.eat('...')) { out.va = true; break; } if (!this.eat(',')) break; } this.want(')', 'at the end of the list'); return out; }

    // expressions
    expr() { let a = this.assign(); while (this.is(',')) { const at = this.c; this.i++; a = { n: 'comma', a, b: this.assign(), at }; } return a; }
    assign() { const a = this.cond(), k = this.c; if (k.t === 'op' && ASSIGN.has(k.v)) { this.i++; return { n: 'set', op: k.v, a, b: this.is('{') ? this.list() : this.assign(), at: k }; } return a; }
    cond() { const a = this.bin(1); if (this.is('?')) { const at = this.c; this.i++; const b = this.assign(); this.want(':'); return { n: 'if', a, b, c: this.assign(), at }; } return a; }
    bin(p) { let a = this.unary(); for (;;) { const k = this.c, q = k.t === 'op' && PREC[k.v]; if (!q || q < p) return a; this.i++; a = { n: 'bin', op: k.v, a, b: this.bin(q + 1), at: k }; } }
    list() { const at = this.c; this.want('{'); const v = []; while (!this.is('}')) { if (this.is('.') && this.at(1).t === 'id') { this.i++; const f = this.name(); this.want('='); const x = this.is('{') ? this.list() : this.assign(); x.field = f; v.push(x); } else v.push(this.is('{') ? this.list() : this.assign()); if (!this.eat(',')) break; } this.want('}'); return { n: 'list', v, at }; }
    unary() {
      const k = this.c;
      if (k.t === 'op') {
        if (['+', '-', '!', '~', '*', '&', '++', '--'].includes(k.v)) { this.i++; return { n: k.v === '++' || k.v === '--' ? 'pre' : 'un', op: k.v, a: this.unary(), at: k }; }
        if (k.v === '(' && this.isType(1)) { const back = this.i; this.i++; let f = null; try { f = this.type(); f.t = this.declarator(f.t).t; } catch (e) { f = null; } if (f && this.is(')')) { this.i++; if (!(this.c.t === 'op' && [')', ';', ',', ']', '}', '?', ':', '==', '.'].includes(this.c.v))) return { n: 'cast', t: f.t, a: this.is('{') ? this.list() : this.unary(), at: k }; } this.i = back; }
      } else if (k.t === 'id') {
        if (k.v === 'sizeof') { this.i++; if (this.is('(') && this.isType(1)) { const back = this.i; this.i++; const f = this.type(), t = this.declarator(f.t).t; if (!this.is('::')) { this.want(')'); return { n: 'sizeof', t, at: k }; } this.i = back; } return { n: 'sizeof', a: this.unary(), at: k }; }
        if (k.v === 'new') { this.i++; const f = this.type(); let t = f.t; while (this.eat('*')) t = ptr(t); if (this.eat('[')) { const n = this.expr(); this.want(']'); if (this.eat('(')) this.want(')'); return { n: 'new', t, count: n, at: k }; } if (this.is('{')) return { n: 'new', t, list: this.list(), at: k }; return { n: 'new', t, args: this.is('(') ? this.args() : [], at: k }; }
        if (k.v === 'delete') { this.i++; if (this.eat('[')) this.want(']'); return { n: 'delete', a: this.unary(), at: k }; }
      }
      return this.post(this.prim());
    }
    args() { this.want('('); const a = []; while (!this.is(')')) { a.push(this.is('{') ? this.list() : this.assign()); if (!this.eat(',')) break; } this.want(')', 'after the values'); return a; }
    post(a) {
      for (;;) {
        const k = this.c; if (k.t !== 'op') return a;
        if (k.v === '(') a = { n: 'call', f: a, args: this.args(), at: a.at || k };
        else if (k.v === '[') { this.i++; const i = this.expr(); this.want(']'); a = { n: 'idx', a, i, at: k }; }
        else if (k.v === '.' || k.v === '->') { this.i++; a = { n: 'dot', a, f: this.name(), arrow: k.v === '->', at: k }; if (a.f === 'addLeds' && this.is('<')) { const s = this.i, g = this.targs(), pin = g[1] && g[1].v; if (!pin) bad('FastLED wants the chip and the pin: addLeds<WS2812B, 5, GRB>(leds, 8)', k); if (!this.is('(')) bad('here a ( is missing', this.c); this.i++; this.k.splice(s, this.i - s, Object.assign({}, k, { t: 'op', v: '(' }), ...pin, Object.assign({}, k, { t: 'op', v: ',' })); this.i = s; a.f = 'put'; } if (/^(as|to|is|add|get)$/.test(a.f) && this.is('<') && this.isType(1)) a.targs = this.targs(); }
        else if (k.v === '++' || k.v === '--') { this.i++; a = { n: 'post', op: k.v, a, at: k }; }
        else return a;
      }
    }
    prim() {
      const k = this.c; this.i++;
      if (k.t === 'num') return { n: 'num', v: k.v, t: k.ty, at: k };
      if (k.t === 'str') { let v = k.v; while (this.c.t === 'str') v = v.concat(this.k[this.i++].v); return { n: 'str', v, at: k }; }
      if (k.t === 'op' && k.v === '(') { const e = this.expr(); this.want(')'); return { n: 'par', a: e, at: k }; }
      if (k.t === 'op' && k.v === '[') { const cap = []; let d = 0; while (d || !this.is(']')) { if (this.c.t === 'eof') bad('[ is never closed', k); if (this.is('[') || this.is('(')) d++; if (this.is(']') || this.is(')')) d--; cap.push(this.c); this.i++; } this.i++; const ps = this.is('(') ? this.params() : []; while (this.c.t === 'id' && SKIP.has(this.c.v)) this.i++; let ret = null; if (this.eat('->')) { const f = this.type(); ret = this.marks(f.t); } return { n: 'lambda', ps, ret, body: this.block(), cap, at: k }; }
      if (k.t === 'ty' || (k.t === 'id' && k.v in this.tpl.cls && this.is('<'))) { this.i--; const t = this.type().t; if (this.is('::') && isCls(t)) { this.i++; return { n: 'scope', c: t.name, f: this.name(), at: k }; } if (this.is('{')) { const l = this.list(); return { n: 'make', t, args: l.v, list: l, at: k }; } return { n: 'make', t, args: this.args(), at: k }; }
      if (k.t === 'id') {
        if (this.is('<') && (k.v in this.tpl.fns || (this.isType(1) && Object.keys(this.tpl.fns).some(x => x.endsWith('::' + k.v))))) return { n: 'id', v: k.v, targs: this.targs(), at: k }; if (this.is('<') && (k.v === 'min' || k.v === 'max') && this.isType(1)) { const t = this.targs()[0].ty; return { n: 'id', v: k.v, as: t, at: k }; }
        if (k.v === 'true' || k.v === 'false') return { n: 'num', v: +(k.v === 'true'), t: 'bool', at: k };
        if (k.v === 'nullptr' || k.v === 'NULL') return { n: 'null', at: k }; if (k.v === 'this') return { n: 'this', at: k };
        if (/^(static|reinterpret|const|dynamic)_cast$/.test(k.v)) { this.want('<'); const f = this.type(), t = this.declarator(f.t).t; this.want('>'); this.want('('); const a = this.expr(); this.want(')'); return { n: 'cast', t, a, at: k }; }
        if (k.v === 'F' && this.is('(') && this.at(1).t === 'str') { const a = this.args(); return a[0]; }
        if (this.is('::') && this.at(1).t === 'id') { this.i++; let c = k.v, m = this.name(); while (this.is('::') && this.at(1).t === 'id') { this.i++; c = m; m = this.name(); } const t = Object.prototype.hasOwnProperty.call(this.types, c) && this.types[c]; if (t && t.k === 'cls') c = t.name; else for (let q = 0; q < 5 && this.made.also && Object.prototype.hasOwnProperty.call(this.made.also, c); q++) c = this.made.also[c]; return { n: 'scope', c, f: m, at: k }; }
        if (this.is('(') || this.is('{')) { this.i--; if (this.isType()) { const f = this.type(); if (this.is('{')) { const l = this.list(); return { n: 'make', t: f.t, args: l.v, list: l, at: k }; } return { n: 'make', t: f.t, args: this.args(), at: k }; } this.i++; }
        if (['template', 'try', 'throw', 'asm', '__asm__', 'operator'].includes(k.v)) not('"' + k.v + '"', k);
        return { n: 'id', v: k.v, at: k };
      }
      if (k.t === 'op' && k.v === '::') return this.prim();
      bad(k.t === 'eof' ? 'the program ends too early: is a } or ; missing?' : '"' + show(k) + '" cannot stand here', k);
    }

    // statements
    // goto to a place further down: everything from the first goto to the label becomes a box that can be left early
    boxes(v) { for (let i = 0; i < v.length; i++) if (v[i].n === 'label') { const seen = new Set(), has = x => !!x && typeof x === 'object' && !seen.has(x) && !!seen.add(x) && (Array.isArray(x) ? x.some(has) : (x.n === 'goto' && x.v === v[i].v) || Object.keys(x).some(k => k !== 'at' && k !== 't' && has(x[k]))), a = v.findIndex((x, j) => j < i && has(x)); seen.clear(); if (v.slice(i + 1).some(has)) not('goto back up', v[i].at); if (a >= 0) { v = v.slice(0, a).concat({ n: 'lab', name: v[i].v, v: v.slice(a, i), at: v[i].at }, v.slice(i + 1)); i = a; } else v = v.slice(0, i).concat(v.slice(i + 1)), i--; } return v; }
    block() { const at = this.c; this.want('{'); const v = [], keep = (this.undo || []).length; while (!this.is('}')) { if (this.c.t === 'eof') bad('this { is never closed with }', at); v.push(this.stmt()); } this.i++; while (this.undo && this.undo.length > keep) { const [n, t] = this.undo.pop(); this.types[n] = t; } return { n: 'block', v: v.some(x => x.n === 'label') ? this.boxes(v) : v, at }; }
    stmt() {
      const k = this.c;
      if (k.t === 'op' && k.v === '{') return this.block(); if (k.t === 'op' && k.v === ';') { this.i++; return { n: 'none', at: k }; }
      if (k.v === 'goto') { this.i++; const v = this.name(); this.want(';'); return { n: 'goto', v, at: k }; } if (k.t === 'id' && this.at(1).t === 'op' && this.at(1).v === ':' && !['default', 'case', 'public', 'private', 'protected'].includes(k.v)) { this.i += 2; return { n: 'label', v: k.v, at: k }; } 
      if (k.t === 'id' || k.t === 'ty') {
        const paren = () => { this.want('('); const e = this.isDecl() ? this.decl(false) : this.expr(); this.want(')'); return e; };
        if (k.v === 'static_assert') { while (!this.eat(';')) this.i++; return { n: 'none', at: k }; }
        if (k.v === 'if') { this.i++; this.eat('constexpr'); const a = paren(), b = this.stmt(); return { n: 'ifs', a, b, c: this.eat('else') ? this.stmt() : null, at: k }; }
        if (k.v === 'while') { this.i++; const a = paren(); return { n: 'while', a, b: this.stmt(), at: k }; }
        if (k.v === 'do') { this.i++; const b = this.stmt(); if (!this.eat('while')) bad('do needs a while at the end', this.c); const a = paren(); this.want(';'); return { n: 'do', a, b, at: k }; }
        if (k.v === 'for') {
          this.i++; this.want('('); let a = null; if (!this.is(';')) { if (this.isDecl()) { const back = this.i, f = this.type(), d = this.declarator(f.t); if (this.eat(':')) { const l = this.expr(); this.want(')'); return { n: 'each', d, l, b: this.stmt(), at: k }; } this.i = back; a = this.decl(false); } else a = { n: 'ex', e: this.expr(), at: k }; } this.want(';', 'inside for ( ; ; )');
          const c = this.is(';') ? null : this.expr(); this.want(';', 'inside for ( ; ; )'); const s = this.is(')') ? null : this.expr(); this.want(')'); return { n: 'for', a, c, s, b: this.stmt(), at: k };
        }
        if (k.v === 'return') { this.i++; const a = this.is(';') ? null : this.is('{') ? this.list() : this.expr(); this.want(';', 'after return'); return { n: 'ret', a, at: k }; }
        if (k.v === 'break' || k.v === 'continue') { this.i++; this.want(';'); return { n: k.v, at: k }; }
        if (k.v === 'switch') { this.i++; const a = paren(); this.want('{'); const cs = []; while (!this.eat('}')) { if (this.c.t === 'eof') bad('this switch is never closed with }', k); if (this.eat('case')) { const v = this.cond(), to = this.eat('...') ? this.cond() : null; this.want(':'); cs.push({ v, to, b: [] }); } else if (this.is('default') && this.at(1).v === ':') { this.i += 2; cs.push({ v: null, b: [] }); } else { if (!cs.length) bad('inside switch, case must come first', this.c); cs[cs.length - 1].b.push(this.stmt()); } } return { n: 'switch', a, cs, at: k }; }
        if (this.isDecl()) { if ((k.v === 'struct' || k.v === 'class' || k.v === 'union') && this.braced()) { const old = this.at(1).t === 'id' && this.at(1).v, L = this.made.local = this.made.local || new Set(); if (old && L.has(old)) { const nm = old + '_' + (this.made.u = (this.made.u || 0) + 1); let j = this.i + 1, d = 0; do { const x = this.k[j]; if (x.t === 'id' && x.v === old) this.k[j] = Object.assign({}, x, { v: nm }); if (x.t === 'op' && x.v === '{') d++; if (x.t === 'op' && x.v === '}' && !--d) break; j++; } while (this.k[j] && this.k[j].t !== 'eof'); (this.undo = this.undo || []).push([old, this.types[old]]); this.types[old] = { k: 'cls', name: nm }; } else if (old) L.add(old); const c = this.classDef(); this.made.classes.push(c); const v = []; if (!this.is(';')) do { const d = this.declarator({ k: 'cls', name: c.name }); this.start(d); v.push(d); } while (this.eat(',')); this.want(';', 'after the }'); return { n: 'decl', v, at: k }; } if (k.v === 'enum' && (this.at(2).v === '{' || this.at(1).v === '{' || this.at(2).v === ':' || this.at(3).v === '{' || this.at(3).v === ':')) { const e = this.enumDef(); this.want(';'); return e; } const d = this.decl(true); this.want(';'); return d; }
      }
      const e = this.expr(); this.want(';'); return { n: 'ex', e, at: k };
    }
    braced() { return this.at(1).v === '{' || (this.at(1).t === 'id' && (this.at(2).v === '{' || this.at(2).v === ':' || (this.at(2).v === 'final' && ['{', ':'].includes(this.at(3).v)))); }
    isDecl() { if (!this.isType()) return false; if (this.c.t === 'id' && this.c.v in this.tpl.cls) return true; const a = this.at(1), k = this.c; if (SKIP.has(k.v) || (/^(struct|class|union|enum)$/.test(k.v) && a.t === 'op' && a.v === '{')) return true; if (a.v === '(' && a.t === 'op') return this.at(2).v === '*' && this.at(2).t === 'op' && this.at(4).v === ')'; return !(a.t === 'op' && ['.', '::', '{', '[', ';', ',', ')', '='].includes(a.v)) || (a.v === '::' && !!this.inner(k.v, this.at(2).v)); }
    decl() { const f = this.type(), v = [], at = this.c; do { const d = this.declarator(f.t); if (!d.name) bad('a name is missing after the type', this.c); this.start(d); d.static = f.static; d.const = f.const; d.extern = f.extern; v.push(d); } while (this.eat(',')); return { n: 'decl', v, at }; }
    start(d) { if (this.eat('=')) d.init = this.is('{') ? this.list() : this.assign(); else if (this.is('{')) d.init = this.list(); else if (this.is('(')) d.ctor = this.args(); }
    enumDef() { const at = this.c; this.want('enum'); const scoped = this.eat('class') || this.eat('struct'); const name = this.c.t === 'id' ? this.name() : ''; if (this.eat(':')) this.type(); const v = []; if (this.eat('{')) { while (!this.is('}')) { const n = this.name(); v.push([n, this.eat('=') ? this.cond() : null]); if (!this.eat(',')) break; } this.want('}'); } return { n: 'enum', name, scoped, v, at }; }

    // the outermost level
    program() {
      const out = { vars: [], fns: [], classes: [], enums: [] };
      while (this.c.t !== 'eof') { const i = this.i; try { this.top(out); } catch (e) { this.pardon(e, i, false); } } return out;
    }
    // A real library may use things this reader does not know. Then only that piece is left out, and whoever calls it is told.
    pardon(e, i, inClass) {
      const at = this.k[i]; if (!(e instanceof Trouble) || !this.soft || !this.soft(at.file)) throw e; if (typeof process !== 'undefined' && process.env && process.env.LOST) console.log('  LOST', at.file + ':' + at.line, e.message, e.line); (this.lost = this.lost || []).push({ at, msg: e.message, name: (this.k.slice(i, i + 40).find((k, n, l) => k.t === 'id' && l[n + 1] && l[n + 1].v === '(') || {}).v || at.v });
      let d = 0; this.i = i; if (!inClass && at.v === '}') { this.i++; return; } for (;; this.i++) { const k = this.c; if (k.t === 'eof') { if (inClass) throw e; return; } if (k.t !== 'op') continue; if (/^[({[]$/.test(k.v)) d++; if (/^[)}\]]$/.test(k.v)) { if (!d && inClass && k.v === '}') return; d--; } if (d <= 0 && k.v === ';') { this.i++; return; } if (d <= 0 && k.v === '}') { this.i++; this.eat(';'); return; } }
    }
    top(out) {
      { let j = this.i; while (this.k[j].t === 'id' && SKIP.has(this.k[j].v)) j++; const z = this.k[j + 2]; if (this.k[j].t === 'id' && this.k[j + 1] && this.k[j + 1].v === '::' && z && z.t === 'id' && this.k[j + 3] && this.k[j + 3].v === '::' && isCls(this.types[this.k[j].v + '::' + z.v] || '')) this.k.splice(j, 2); }
      const k = this.c; if (this.eat(';')) return; if (k.v === 'template') not('this kind of template', k); if (k.v === 'inline' && this.at(1).v === 'namespace') this.i++; if (this.c.v === 'namespace') { while (!this.is('{') && !this.is(';')) this.i++; if (this.eat(';')) return; this.i++; while (!this.eat('}')) { if (this.c.t === 'eof') bad('this namespace is never closed with }', k); this.top(out); } return; } if (k.v === 'static_assert') { while (!this.eat(';')) this.i++; return; }
      if (k.t === 'id' && (k.v === 'static' || k.v === 'const' || k.v === 'volatile' || k.v === 'constexpr')) { let j = 1; while (this.at(j).t === 'id' && SKIP.has(this.at(j).v)) j++; if (this.at(j).t === 'id' && /^(enum|struct|union|class)$/.test(this.at(j).v)) { const w = [1, 2, 3, 4].map(n => this.at(j + n)), b = w.findIndex(x => x.t === 'op' && x.v === '{'); if (b >= 0 && w.slice(0, b).every(x => x.t === 'id' || x.v === ':')) { this.i += j; return this.top(out); } } }
      if ((k.v === 'typedef' && this.at(1).t === 'id' && this.at(2).t === 'id' && this.at(3).v === ';') || (k.v === 'using' && this.at(2).v === '=' && this.at(3).t === 'id' && this.at(4).v === ';')) (this.made.also = this.made.also || {})[this.at(k.v === 'using' ? 1 : 2).v] = this.at(k.v === 'using' ? 3 : 1).v;
      if (k.v === 'using') { this.i++; if (this.eat('namespace')) { this.name(); this.want(';'); return; } { const n = this.name(); this.want('='); const f = this.type(); this.types[n] = this.declarator(f.t).t; this.want(';'); } return; }
      if (k.v === 'extern' && this.at(1).t === 'str') { this.i += 2; if (this.eat('{')) { while (!this.eat('}')) this.top(out); } return; }
      if (k.v === 'typedef') { this.i++; if (['struct', 'class', 'enum', 'union'].includes(this.c.v)) { const e = this.c.v === 'enum'; if (this.at(1).v === '{' || this.at(2).v === '{') { if (e) out.enums.push(this.enumDef()); else out.classes.push(this.classDef()); if (this.c.t === 'id') { const n = this.name(); if (!e) { const c = out.classes[out.classes.length - 1]; if (/^unnamed\d/.test(c.name)) { delete this.types[c.name]; c.fns.forEach(g => { g.cls = n; }); c.name = n; this.types[n] = { k: 'cls', name: n }; } else c.alias = n; } } while (this.eat(',')) { const l = e ? null : out.classes[out.classes.length - 1], d = this.declarator(e ? 'i32' : { k: 'cls', name: l.name }); this.types[d.name] = d.t; } this.want(';'); return; } } const f = this.type(), d = this.declarator(f.t); if (this.is('(')) d.t = { k: 'fn', ret: d.t, args: this.params().map(x => x.t) }; this.types[d.name] = d.t; this.want(';'); return; }
      if (k.v === 'enum' && (this.at(1).v === '{' || this.at(2).v === '{' || this.at(3).v === '{' || this.at(2).v === ':' || this.at(3).v === ':')) { out.enums.push(this.enumDef()); if (!this.is(';')) { const l = out.enums[out.enums.length - 1]; do { const d = this.declarator(l.name && this.types[l.name] || 'i32'); this.start(d); out.vars.push(d); } while (this.eat(',')); } this.want(';', 'after the enum'); return; }
      if ((k.v === 'struct' || k.v === 'class' || k.v === 'union') && (this.braced() || (this.at(1).t === 'id' && this.at(2).v === ';'))) {
        if (this.at(2).v === ';') { this.i += 3; return; } const c = this.classDef(); out.classes.push(c); if (!this.is(';')) do { const d = this.declarator({ k: 'cls', name: c.name }); this.start(d); out.vars.push(d); } while (this.eat(',')); this.want(';', 'after the }'); return;
      }
      if (k.t === 'id' && this.at(1).v === '::' && this.at(2).v === '~') { while (!this.is('{')) this.i++; this.skip(); return; }
      if (k.t === 'id' && SKIP.has(k.v) && this.at(1).t === 'id' && this.at(2).v === '::' && this.at(3).v === this.at(1).v) { this.i++; return this.top(out); }
      if (k.t === 'id' && this.at(1).v === '::' && this.at(2).v === k.v) { this.i += 3; out.fns.push(this.fn({ t: 'void', name: k.v, cls: k.v, ctor: true, at: k })); return; }
      if (k.t === 'id' && ['concept', 'asm'].includes(k.v)) not(k.v, k); if (k.t === 'id' && this.at(1).v === '::' && this.at(2).v === 'operator') { this.i += 2; const c = this.convert(k.v); if (c) out.fns.push(c); return; } if (!this.isType()) { if (k.t === 'id' && this.at(1).v === '(') bad('"' + k.v + '(...)" stands outside of every function. It belongs inside setup() or loop()', k); bad(k.v === '}' ? 'there is one } too many' : '"' + show(k) + '" is not a known type' + (k.t === 'id' ? '. Is a library missing, or a letter wrong?' : ''), k); }
      const f = this.type(); let first = true;
      do {
        const t = this.marks(f.t); while (this.c.t === 'id' && this.at(1).v === '::' && this.at(2).t === 'id' && this.at(3).v === '::' && isCls(this.types[this.c.v + '::' + this.at(2).v] || '')) this.i += 2;
        if (first && this.c.t === 'id' && (this.c.v === 'operator' || (this.at(1).v === '::' && this.at(2).v === 'operator'))) { const at = this.c, cls = this.c.v === 'operator' ? null : this.name(); if (cls) this.i++; const g = this.fn({ t, name: this.opname(), cls, at }); if (g) out.fns.push(g); return; }
        if (first && this.c.t === 'id' && (this.at(1).v === '(' || (this.at(1).v === '::' && this.at(3).v === '('))) {
          const at = this.c; let name = this.name(), cls = null; if (this.eat('::')) { cls = name; name = this.name(); }
          { const c = cls && out.classes.concat(this.made.classes).find(c => c.name === cls), m = c && c.fields.find(q => q.name === name && q.static); if (m) { m.ctor = this.args(); first = false; continue; } }
          if (cls || this.looksFn()) { const g = this.fn({ t, name, cls, at }); if (g) out.fns.push(g); return; }
          const d = { t, name, at, ctor: this.args(), const: f.const }; out.vars.push(d); first = false; continue;
        }
        if (this.c.t === 'id' && this.at(1).v === '::') { // int Robot::count = 0; the one place where a static member of a class begins
          const at = this.c, cls = this.name(); this.i++; const d = this.declaratorFrom(t); this.start(d); const c = out.classes.concat(this.made.classes).find(c => c.name === cls), m = c && c.fields.find(q => q.name === d.name && q.static);
          if (!m) bad(c ? 'the class ' + cls + ' has no static ' + d.name : '"' + cls + '" is not a class of this program', at); if (!(d.t.k === 'arr' && d.t.n == null && m.t.k === 'arr' && m.t.n != null)) m.t = d.t; if (d.init) m.init = d.init; if (d.ctor) m.ctor = d.ctor; first = false; continue;
        }
        const x = this.declaratorFrom(t); this.start(x); if (x.of) { const c = out.classes.concat(this.made.classes).find(c => c.name === x.of), m = c && c.fields.find(q => q.name === x.name && q.static); if (!m) bad('the class ' + x.of + ' has no static ' + x.name, x.at); if (x.init) m.init = x.init; first = false; continue; } x.const = f.const; x.extern = f.extern; x.rtc = f.rtc; out.vars.push(x); first = false;
      } while (this.eat(',')); this.want(';');
    }
    declaratorFrom(t) { const d = this.declarator(t); if (!d.name) bad('a name is missing here', this.c); return d; }
    opname() { const at = this.c; this.i++; const k = this.c; if (k.t !== 'op') not('operator ' + show(k), at); this.i++; if (k.v === '(') { this.want(')'); return 'operator()'; } if (k.v === '[') { this.want(']'); return 'operator[]'; } return 'operator' + k.v; }
    convert(cls) { const at = this.c; this.i++; const f = this.type(), t = this.marks(f.t); return this.fn({ t, name: 'operator ' + word(t), cls, at, into: true }); } // operator bool()
    looksFn() { return this.at(1).v === ')' || (this.isType(1) && !(this.at(2).v === '::' && this.at(1).t === 'id' && !this.inner(this.at(1).v, this.at(3).v))) || this.at(1).v === '...'; }
    fn(g) { const r = this.fn1(g); if (!r && g.name && !g.never) (this.protos = this.protos || []).push(g); return r; }
    fn1(g) { g.ps = this.params(); if (g.ps.va) g.va = true; while (this.c.t === 'id' && SKIP.has(this.c.v)) this.i++; if (g.ctor && this.eat(':')) { g.inits = []; do { let n = this.name(); while (this.eat('::')) n = this.name(); g.inits.push([n, this.is('{') ? this.list().v : this.args()]); } while (this.eat(',')); } if (this.eat('=')) { const pure = this.is('0') || this.c.v === 0, plain = this.is('default') && g.ctor && !g.ps.length; this.i++; this.want(';'); if (plain) { g.body = { n: 'block', v: [], at: g.at }; return g; } if (!pure) { g.never = true; return null; } g.pure = true; g.body = { n: 'block', v: [], at: g.at }; return g; } if (this.eat(';') || this.is(',')) return null; if (this.defer && this.is('{')) { this.defer.push([g, this.i]); g.body = { n: 'block', v: [], at: g.at }; this.skip(); return g; } g.body = this.block(); return g; }
    classDef() {
      const c = { at: this.c, fields: [], fns: [], base: null, union: this.c.v === 'union', packed: !!this.c.packed }; this.i++; c.name = this.c.t === 'id' ? this.name() : 'unnamed' + (this.made.u = (this.made.u || 0) + 1); while (this.c.t === 'id' && SKIP.has(this.c.v)) this.i++; if (this.eat(':')) { while (['public', 'private', 'protected', 'virtual'].includes(this.c.v)) this.i++; c.base = this.name(); while (this.eat('::')) c.base = this.name(); if (this.is('<') && c.base in this.tpl.cls) { c.base = this.instance(c.base, this.targs(), this.c).name; while (this.eat('::')) c.base = this.name(); } if (this.is(',')) { if (!this.soft || !this.soft(c.at.file)) not('more than one base class', this.c); while (!this.is('{')) this.i++; } } this.want('{'); if (c.base) (this.made.bases = this.made.bases || {})[c.name] = c.base; if (!this.types[c.name]) this.types[c.name] = { k: 'cls', name: c.name };
      const first = !this.defer; if (first) this.defer = [];
      { let d = 0; for (let j = this.i; this.k[j] && this.k[j].t !== 'eof'; j++) { const x = this.k[j], y = this.k[j + 1] || {}, z = this.k[j + 2] || {}; if (x.t === 'op' && /^[({[]$/.test(x.v)) d++; if (x.t === 'op' && /^[)}\]]$/.test(x.v) && --d < 0) break; if (!d && x.t === 'id' && /^(struct|class|union)$/.test(x.v) && y.t === 'id' && /^[{:;]$/.test(z.v) && !this.types[y.v]) this.types[y.v] = { k: 'cls', name: y.v }; } }
      while (!this.eat('}')) { const i0 = this.i; try { this.member(c); } catch (e) { this.pardon(e, i0, true); } }
      if (first) { const back = this.i, l = this.defer, long = this.k.length; this.defer = null; for (const [g, i] of l) { this.i = i + this.k.length - long; /* >> became > > in an earlier body */ try { g.body = this.block(); } catch (e) { if (!(e instanceof Trouble) || !this.soft || !this.soft(g.at.file)) throw e; g.hollow = e.message; g.body = { n: 'block', v: [], at: g.at }; if (typeof process !== 'undefined' && process.env && process.env.LOST) console.log('  LOST', g.at.file + ':' + g.at.line, e.message, e.line); } } this.i = back + this.k.length - long; } return c;
    }
    member(c) {
        const k = this.c; if (k.t === 'eof') bad('this ' + c.name + ' is never closed with }', c.at); if (this.eat(';')) return; if (['public', 'private', 'protected'].includes(k.v)) { this.i++; this.want(':'); return; }
        while (this.c.t === 'id' && (this.c.v === 'virtual' || this.c.v === 'explicit' || this.c.v === 'inline' || (this.c.v === 'constexpr' && (this.at(1).v === c.name || this.at(1).v === 'explicit')))) this.i++;
        if (this.eat('~')) { while (!this.is('{') && !this.is(';')) this.i++; if (this.is('{')) { c.gone = this.at(1).v !== '}'; this.skip(); } return; } if (this.c.v === 'operator') { const g = this.convert(c.name); if (g) c.fns.push(g); return; } if (this.c.v === 'friend' && /^(class|struct)$/.test(this.at(1).v)) { while (!this.eat(';')) this.i++; return; } if (this.c.v === 'static_assert') { while (!this.eat(';')) this.i++; return; } if (this.c.v === 'template' && this.at(1).v === '<') { this.i = takeTemplate(this.k, this.i, this.tpl, c.name); return; }
        if (this.c.v === 'typedef' && /^(struct|class|union|enum)$/.test(this.at(1).v) && [2, 3, 4, 5].some(n => this.at(n).v === '{' && this.at(n).t === 'op' && ![2, 3, 4].slice(0, n - 2).some(q => this.at(q).v === ';'))) { this.i++; if (this.c.v === 'enum') { const e = this.enumDef(); (c.enums = c.enums || []).push(e); if (this.c.t === 'id') { const n = this.name(); this.types[c.name + '::' + n] = 'i32'; if (!this.types[n]) this.types[n] = 'i32'; } } else { const q = this.classDef(); q.outer = c.name; this.made.classes.push(q); if (this.c.t === 'id') { const n = this.name(); if (/^unnamed\d/.test(q.name)) { delete this.types[q.name]; const z = this.made.classes.some(x => x.name === n) ? c.name + '$' + n : n; q.fns.forEach(g => { g.cls = z; }); q.name = z; } const t = { k: 'cls', name: q.name }; this.types[c.name + '::' + n] = t; if (!this.types[n]) this.types[n] = t; } } while (!this.eat(';')) this.i++; return; }
        if (this.c.v === 'using' || this.c.v === 'typedef') { const u = this.c.v === 'using'; this.i++; let n, t; if (u) { n = this.name(); this.want('='); const f = this.type(); t = this.declarator(f.t).t; } else { const f = this.type(), d = this.declarator(f.t); n = d.name; t = d.t; if (this.is('(')) t = { k: 'fn', ret: t, args: this.params().map(x => x.t) }; } this.want(';'); this.types[c.name + '::' + n] = t; if (!this.types[n]) this.types[n] = t; return; }
        if (this.c.v === c.name && this.at(1).v === '(') { const at = this.c; this.i++; const g = this.fn({ t: 'void', name: c.name, cls: c.name, ctor: true, at }); if (g) c.fns.push(g); return; }
        if (this.c.v === 'enum' && [1, 2, 3, 4, 5].some(n => this.at(n).v === '{' && this.at(n).t === 'op' && ![1, 2, 3, 4].slice(0, n - 1).some(q => this.at(q).v === ';'))) { const e = this.enumDef(); (c.enums = c.enums || []).push(e); if (e.name) { this.types[c.name + '::' + e.name] = 'i32'; if (!this.types[e.name]) this.types[e.name] = 'i32'; } if (!this.is(';')) do { const d = this.declaratorFrom('i32'); this.start(d); c.fields.push(d); } while (this.eat(',')); this.want(';'); return; } if (/^(struct|class|union)$/.test(this.c.v) && this.braced()) { const q = this.classDef(); q.outer = c.name; this.made.classes.push(q); const t = { k: 'cls', name: q.name }; this.types[c.name + '::' + q.name] = t; if (this.is(';')) { if (/^unnamed/.test(q.name)) c.fields.push({ t, name: '$' + q.name, anon: true, at: q.at }); } else do { const d = this.declaratorFrom(t); this.start(d); c.fields.push(d); } while (this.eat(',')); this.want(';', 'after the }'); return; }
        const f = this.type(); do { const t = this.marks(f.t); if (this.c.v === 'operator') { const at = this.c, g = this.fn({ t, name: this.opname(), cls: f.friend ? null : c.name, at }); if (g) (f.friend ? this.made.fns : c.fns).push(g); f.done = true; break; } if (this.c.t === 'id' && this.at(1).v === '(') { const at = this.c, g = this.fn({ t, name: this.name(), cls: f.friend ? null : c.name, static: f.static, at }); if (g) (f.friend ? this.made.fns : c.fns).push(g); if (!g && this.is(',')) continue; f.done = true; break; } const d = this.declaratorFrom(t); if (this.eat(':')) this.cond(); this.start(d); d.static = f.static; d.const = f.const; c.fields.push(d); } while (this.eat(',')); if (!f.done) this.want(';');
    }
  }

  // A number known before the program runs (array sizes, #if, case)
  function constant(e, env) {
    const f = x => constant(x, env);
    switch (e.n) {
      case 'num': return e.v; case 'par': return f(e.a);
      case 'un': { const a = f(e.a); if (a == null) return null; return e.op === '-' ? -a : e.op === '!' ? +!a : e.op === '~' ? ~a : e.op === '+' ? a : null; }
      case 'if': { const a = f(e.a); return a == null ? null : a ? f(e.b) : f(e.c); }
      case 'cast': case 'make': return env.num ? env.num(e, f) : null;
      case 'bin': { const a = f(e.a), b = f(e.b); if (a == null || b == null) return null; switch (e.op) { case '+': return a + b; case '-': return a - b; case '*': return a * b; case '/': return b ? (Number.isInteger(a) && Number.isInteger(b) ? Math.trunc(a / b) : a / b) : null; case '%': return b ? a % b : null; case '<<': return a * 2 ** b; case '>>': return Math.floor(a / 2 ** b); case '&': return a & b; case '|': return a | b; case '^': return a ^ b; case '&&': return +(!!a && !!b); case '||': return +(!!a || !!b); case '==': return +(a === b); case '!=': return +(a !== b); case '<': return +(a < b); case '>': return +(a > b); case '<=': return +(a <= b); case '>=': return +(a >= b); } return null; }
      case 'id': case 'scope': return env.look ? env.look(e) : null; case 'sizeof': return env.size ? env.size(e) : null;
    } return null;
  }
  const api = { takeTemplate, Trouble, not, bad, lex, preprocess, arrange, holds, word, Parser, constant, NUM, WORDS, ptr, isPtr, isArr, isCls, isNum, isInt, isStr, same, tn, utf8 };
  if (typeof module !== 'undefined') module.exports = api; else root.CP = api;
})(this);
