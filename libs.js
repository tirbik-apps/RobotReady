// Libraries of the Arduino library manager for the pretend board: which one brings a header, fetching its ZIP from downloads.arduino.cc,
// unpacking it, and what it needs itself. Used by the page (fetch, a button first) and by the terminal program.
(function (root) {
  'use strict';
  const HOST = 'https://downloads.arduino.cc/libraries/', SOURCE = /\.(h|hpp|hh|hxx|c|cpp|cc|cxx|inl|ipp|tpp)$/i, plain = s => s.toLowerCase().replace(/^arduino[ _-]?|[ _-]?(arduino|library|lib)$|\.(h|hpp|hh)$/g, '').replace(/[^a-z0-9]/g, '');
  const address = l => HOST + (/^(gitlab|bitbucket)\.|\.\w+\//.test(l.own) ? l.own : 'github.com/' + l.own) + '/' + (l.zip || l.name.replace(/[^A-Za-z0-9_]/g, '_') + '-' + l.version + '.zip');
  // the list: text -> [{name, own, version, kb, heads, other}] with a way from header to libraries
  function index(text) {
    const all = [], by = new Map(), names = new Map();
    for (const row of text.split(/\r?\n/)) { if (!row) continue; const [name, own, version, kb, h = '', other = '', zip = ''] = row.split('\t'), l = { name, own, version, kb: +kb, heads: h === '*' ? [name + '.h'] : h ? h.split(',') : [], other: !!other, zip }; all.push(l); names.set(name.toLowerCase(), l); for (const x of l.heads) { const k = x.toLowerCase(); if (!by.has(k)) by.set(k, []); by.get(k).push(l); } }
    // Several bring the same header: the one made for the ESP32 whose name fits best, then the well known makers, then the shorter name
    const rank = (l, head) => (l.other ? 0 : 8) + (plain(l.name) === plain(head) ? 6 : 0) + (/^(arduino-libraries|adafruit|sparkfun|bblanchon|madhephaestus|knolleary)$/i.test(l.own) ? 3 : 0) - l.name.length / 100;
    return { all, named: n => names.get(String(n).toLowerCase()), find: head => (by.get(head.toLowerCase()) || []).slice().sort((a, b) => rank(b, head) - rank(a, head)),
      search: q => { const w = q.toLowerCase().split(/\s+/).filter(Boolean); if (!w.length) return []; const hit = l => w.every(x => l.name.toLowerCase().includes(x) || l.heads.some(h => h.toLowerCase().includes(x)) || l.own.toLowerCase() === x); return all.filter(hit).sort((a, b) => (b.name.toLowerCase().startsWith(w[0]) - a.name.toLowerCase().startsWith(w[0])) || (a.other - b.other) || a.name.length - b.name.length); } };
  }
  const wants = text => [...text.matchAll(/^[ \t]*#[ \t]*include[ \t]*[<"]([^>"\n]+)[>"]/gm)].map(m => m[1].trim());

  // ---- a ZIP: [[path, bytes]] of the files that matter. Limits, because a ZIP can be a trap.
  async function unzip(buf) {
    const b = new Uint8Array(buf), v = new DataView(b.buffer, b.byteOffset, b.byteLength), out = []; let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) { e--; if (b.length - e > 70000) e = -1; } if (e < 0) throw Error('not a ZIP file');
    let o = v.getUint32(e + 16, true), sum = 0; const td = new TextDecoder();
    for (let n = v.getUint16(e + 10, true); n > 0 && o + 46 <= b.length && v.getUint32(o, true) === 0x02014b50; n--) {
      const how = v.getUint16(o + 10, true), z = v.getUint32(o + 20, true), full = v.getUint32(o + 24, true), l = v.getUint16(o + 28, true), at = v.getUint32(o + 42, true), name = td.decode(b.subarray(o + 46, o + 46 + l)).replace(/\\/g, '/'); o += 46 + l + v.getUint16(o + 30, true) + v.getUint16(o + 32, true);
      if (name.endsWith('/') || /(^|\/)(\.\.|__proto__)(\/|$)/.test(name) || !(SOURCE.test(name) || /\.(ino|pde)$/i.test(name) || /(^|\/)library\.properties$/.test(name)) || full > 3e6) continue; if ((sum += full) > 40e6 || out.length > 4000) throw Error('this library is too big for the page');
      const from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = b.subarray(from, from + z); let d = raw; if (how === 8) d = await inflate(raw, full); else if (how) throw Error('this ZIP is packed in an unknown way'); out.push([name, td.decode(d)]);
    }
    return out;
  }
  async function inflate(raw, full) { const r = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), out = new Uint8Array(full); let n = 0; for (;;) { const { done, value } = await r.read(); if (done) return out.subarray(0, n); if (n + value.length > full) throw Error('this ZIP is broken'); out.set(value, n); n += value.length; } }
  // the files of a library as the pretend board wants them, and its examples
  function shape(name, list) {
    const top = list.length && list.every(([f]) => f.includes('/') && f.split('/')[0] === list[0][0].split('/')[0]) ? list[0][0].split('/')[0].length + 1 : 0, l = list.map(([f, t]) => [f.slice(top), t.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')]), prop = Object.fromEntries((l.find(([f]) => f === 'library.properties') || ['', ''])[1].split('\n').map(x => x.split('=')).filter(x => x.length > 1).map(([k, ...v]) => [k.trim(), v.join('=').trim()]));
    const base = l.some(([f]) => /^src\/.*\.(h|hpp|hh|hxx)$/i.test(f)) ? 'src/' : '', files = {}, examples = [];
    for (const [f, t] of l) { if (/^examples?\//i.test(f)) { if (/\.(ino|pde)$/i.test(f)) examples.push(f); continue; } if (SOURCE.test(f) && f.startsWith(base) && !/^(tests?|extras?|docs?)\//i.test(f) && (base || !f.includes('/') || /^utility\//.test(f) || !/\.(c|cpp|cc|cxx)$/i.test(f))) files[f] = t; }
    const beside = e => { const dir = e.slice(0, e.lastIndexOf('/') + 1), own = e.slice(dir.length), F = {}; for (const [f, t] of l) if (f.startsWith(dir) && !f.slice(dir.length).includes('/') && f !== e) { if (SOURCE.test(f)) F[f.slice(dir.length)] = t; else if (/\.(ino|pde)$/i.test(f)) F.more = (F.more || '') + '\n' + t; } const more = F.more || ''; delete F.more; return { name: own, main: l.find(([f]) => f === e)[1] + more, files: F }; };
    return { name: prop.name || name, version: prop.version || '', needs: (prop.depends || '').split(',').map(s => s.replace(/\(.*\)/, '').trim()).filter(Boolean), root: base, files, examples, example: beside, heads: Object.keys(files).filter(f => /\.(h|hpp|hh|hxx)$/i.test(f) && !f.slice(base.length).includes('/')).map(f => f.slice(base.length)) };
  }
  // ---- everything a program needs. have(header): the pretend board knows it itself. get(l): the ZIP as bytes. mine: libraries added by hand
  async function gather(files, { list, have, get, mine = [], shelf = {}, all = false, first = [] }) {
    const libs = {}, asked = [], none = new Set(), seen = new Set(); let left = 40; const inside = new Set(Object.keys(files));
    const add = async (l, why) => { if (libs[l.name]) return; if (!left--) throw Error('this program needs more than 40 libraries'); let s = mine.find(m => m.name === l.name) || shelf[l.name]; if (!s) { s = shape(l.name, await unzip(await get(l))); shelf[l.name] = s; } libs[l.name] = { root: s.root, files: s.files }; asked.push({ name: l.name, version: l.version || s.version, own: l.own || '', other: !!l.other, why }); for (const t of Object.values(s.files)) await look(t, s, l.name); };
    const look = async (text, from, who) => { for (const h of wants(text)) { const key = h.toLowerCase(); if (from && (from.heads.some(x => x.toLowerCase() === key) || Object.keys(from.files).some(f => ('/' + f.toLowerCase()).endsWith('/' + key)))) continue; if (seen.has(key)) continue; seen.add(key); if (inside.has(h)) continue; const own = mine.find(m => m.heads.some(x => x.toLowerCase() === key)); if (own) { await add(own, h); continue; } if (!all && have(h)) continue; const c = list ? list.find(h) : [], best = from && c.find(l => from.needs.includes(l.name)) || c.find(l => libs[l.name]) || c[0]; if (best && (!from || !have(h))) await add(best, h); else if (!have(h) && !best && !from) none.add(h); } };
    for (const l of first) await add(l, ''); for (const t of Object.values(files)) await look(t); return { libs, asked, none: [...none] };
  }
  const what = { index, address, unzip, shape, gather, wants, HOST }; if (typeof module !== 'undefined') module.exports = what; else root.RLibs = what;
})(this);
