// Two people, one robot. What one changes goes to the other through a public relay (MQTT over wss). It is locked in the
// browser first (AES-GCM); the key stands only in the invitation. The relay carries closed envelopes, and the two never see each other's address.
(function (root) {
  'use strict';
  const MOST = 600000, PIECE = 16000, HOSTS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://public:public@public.cloud.shiftr.io:443/mqtt'] /* the last one uses the ordinary web port, for strict networks; its public name and word stand in its guide */;
  const TE = new TextEncoder(), TD = new TextDecoder(), hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  const code = b => 'RR2.' + btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  function read(s) { try { const m = /RR2\.([\w-]{43})(?![\w-])/.exec(String(s).slice(0, 20000).replace(/\s+/g, ' ')); return m ? Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)) : null; } catch (e) { return null; } } // null unless it is a whole invitation

  // Programs are long texts and pack to a fifth. Unpacking stops at the limit, so a small letter cannot fill the memory
  const squeeze = async b => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  async function swell(b) { const r = new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), l = []; let n = 0; for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > MOST) { r.cancel().catch(() => {}); throw Error('too long'); } l.push(value); } const all = new Uint8Array(n); let o = 0; for (const x of l) { all.set(x, o); o += x.length; } return all; }

  // Every field carries a number that grows with each change. The higher one wins on both sides, so both end with the same robot.
  function merger(read, write, send, every = 0) {
    const gave = {}, note = o => { for (const k in o) gave[k] = { v: o[k][0].join(), at: Date.now(), n: gave[k] && gave[k].v === o[k][0].join() ? gave[k].n + 1 : 0, z: JSON.stringify(o[k][1] === undefined ? '' : o[k][1]).length }; send(o); }, onway = k => { const g = gave[k]; return g && g.v === v[k].join() && Date.now() - g.at < Math.min(60000, every * .9 * (1 + g.z / 15000) * 2 ** g.n); }; // a long program on a slow line is still on its way: do not send it again and again
    const v = {}, last = {}; let side = 0; const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), good = x => Array.isArray(x) && Number.isSafeInteger(x[0]) && x[0] >= 0 && [0, 1].includes(x[1]);
    const newer = (a, b) => a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);
    return {
      begin(first) { side = first ? 1 : 0; const s = read(), out = {}; for (const k in s) { last[k] = JSON.stringify(s[k]); v[k] = [first ? 1 : 0, side]; if (first) out[k] = [v[k], s[k]]; } if (first) note(out); },
      share() { const s = read(), out = {}; let any = false; for (const k in s) { const j = JSON.stringify(s[k]); if (j === last[k]) continue; last[k] = j; v[k] = [(v[k] ? v[k][0] : 0) + 1, side]; out[k] = [v[k], s[k]]; any = true; } if (any) note(out); },
      take(m) { if (!m || typeof m !== 'object') return; this.share(); const s = read(), got = {}; let any = false; for (const k in s) { const x = own(m, k) && m[k]; if (!Array.isArray(x) || !good(x[0])) continue; if (v[k] && !newer(x[0], v[k])) continue; v[k] = [x[0][0], x[0][1]]; got[k] = x[1]; any = true; } if (!any) return; write(got); const n = read(); for (const k in got) last[k] = JSON.stringify(n[k]); },
      marks() { this.share(); return Object.assign({}, v); }, // which change of each field is here
      lack(m) { if (!m || typeof m !== 'object') return; this.share(); const s = read(), out = {}; let any = false; for (const k in s) if (v[k] && (!own(m, k) || !good(m[k]) || newer(v[k], m[k])) && !onway(k)) { out[k] = [v[k], s[k]]; any = true; } if (any) note(out); }, // send what the other one missed
    };
  }

  // ---- MQTT, only what is needed here: come in, listen to one topic, send
  const len = n => { const b = []; do { let x = n & 127; n >>= 7; if (n) x |= 128; b.push(x); } while (n); return b; }, str = s => { const b = TE.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  const packet = (kind, ...parts) => { const n = parts.reduce((s, p) => s + p.length, 0), h = [kind, ...len(n)], b = new Uint8Array(h.length + n); b.set(h); let o = h.length; for (const p of parts) { b.set(p, o); o += p.length; } return b; };
  function relay(url, hear, on, WS, opt) { // stays there until stop(); comes back by itself
    const who = /^(wss?:\/\/)([^:@/]+):([^@/]+)@(.*)$/.exec(url); if (who) url = who[1] + who[4];
    let ws = null, up = false, dead = false, again = 0, tries = 0, beat = 0, owed = 0, buf = new Uint8Array(0);
    const put = b => { try { if (ws && ws.readyState === 1) ws.send(b); } catch (e) { /* onclose follows */ } };
    function got(b) {
      owed = 0;
      const all = new Uint8Array(buf.length + b.length); all.set(buf); all.set(b, buf.length); buf = all; if (buf.length > 3e6) return ws.close();
      for (;;) {
        let n = 0, m = 1, i = 1; for (;; i++) { if (i > 4) return ws.close(); if (i >= buf.length) return; n += (buf[i] & 127) * m; m *= 128; if (!(buf[i] & 128)) break; } if (buf.length < i + 1 + n) return;
        const kind = buf[0] >> 4, q = buf[0] >> 1 & 3, p = buf.slice(i + 1, i + 1 + n); buf = buf.slice(i + 1 + n);
        if (kind === 2) { if (p[1]) return ws.close(); put(packet(0x82, [0, 1], str(hear), [0])); } else if (kind === 9) { up = p[2] !== 128; tries = 0; on(up ? 'up' : 'down'); if (!up) ws.close(); } else if (kind === 3 && p.length > 2) { const t = (p[0] << 8 | p[1]) + 2 + (q ? 2 : 0); if (t <= p.length) on('msg', p.slice(t)); }
      }
    }
    function go() {
      if (dead) return; buf = new Uint8Array(0); let w; try { w = ws = new WS(url, 'mqtt'); } catch (e) { return later(); } w.binaryType = 'arraybuffer'; const slow = setTimeout(() => { if (!up) w.bye(); }, Math.min(45000, (opt.slow || 12000) * (1 + tries / 2))); owed = 0;
      w.onopen = () => put(packet(0x10, str('MQTT'), [4, who ? 0xc2 : 2, 0, 60], str('rr' + hex(crypto.getRandomValues(new Uint8Array(8)))), ...(who ? [str(who[2]), str(who[3])] : []))); w.onmessage = e => { if (w === ws && e.data instanceof ArrayBuffer) got(new Uint8Array(e.data)); }; w.onerror = () => {};
      w.bye = () => { try { w.close(); } catch (e) {} w.onclose(); }; // a line that went silent never says that it is closed
      w.onclose = () => { clearTimeout(slow); if (w !== ws) return; ws = null; if (up) { up = false; on('down'); } later(); };
    }
    const later = () => { if (!dead) again = setTimeout(go, Math.min(30000, (opt.again || 1000) * 2 ** tries++)); };
    beat = setInterval(() => { if (!up) return; if (owed > 1) return ws.bye(); owed++; put(new Uint8Array([0xc0, 0])); }, opt.beat || 30000); go();
    const net = () => { if (dead || up) return; tries = 0; clearTimeout(again); if (ws) ws.bye(); clearTimeout(again); tries = 0; go(); }; if (root.addEventListener) root.addEventListener('online', net); // the internet is back: do not wait
    return { url, up: () => up, send: (topic, b) => { if (up) put(packet(0x30, str(topic), b)); }, stop() { dead = true; if (root.removeEventListener) root.removeEventListener('online', net); clearTimeout(again); clearInterval(beat); if (ws) { put(new Uint8Array([0xe0, 0])); ws.close(); } } };
  }

  // ---- closed envelopes over all the relays that answer. A message is a small object; a lost one is made good by the merger
  async function post(secret, side, on, opt = {}) {
    const S = crypto.subtle, base = await S.importKey('raw', secret, 'HKDF', false, ['deriveKey', 'deriveBits']), way = n => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: TE.encode('RobotReady ' + n) });
    const key = await S.deriveKey(way('key'), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']), room = 'rr2/' + hex(new Uint8Array(await S.deriveBits(way('room'), base, 128))), other = side === 'h' ? 'g' : 'h', bag = new Map(), seen = [];
    let good = null, line = Promise.resolve(), gone = false;
    async function open(b, from) { // pieces first, then the whole letter
      if (gone || b.length < 7 || b.length > PIECE + 6) return; const id = hex(b.subarray(0, 4)), i = b[4], n = b[5]; if (!n || i >= n || n > 60 || seen.includes(id)) return; if (!bag.has(id)) { if (bag.size > 5) bag.delete(bag.keys().next().value); bag.set(id, { n, p: [], left: n }); } const g = bag.get(id); if (g.n !== n || g.p[i]) return; g.p[i] = b.slice(6); if (--g.left) return; bag.delete(id);
      const all = new Uint8Array(g.p.reduce((s, x) => s + x.length, 0)); let o = 0; for (const x of g.p) { all.set(x, o); o += x.length; } let m; try { m = JSON.parse(TD.decode(await swell(await S.decrypt({ name: 'AES-GCM', iv: all.subarray(0, 12), additionalData: TE.encode(other) }, key, all.subarray(12))))); } catch (e) { return; } // not from somebody with the invitation
      if (gone || seen.includes(id)) return; seen.push(id); if (seen.length > 200) seen.shift(); good = from; if (m && typeof m === 'object') on('msg', m);
    }
    const R = (opt.hosts || HOSTS).map(u => { const r = relay(u, room + '/' + side, (what, b) => { if (what === 'msg') open(b, r); else { if (what === 'down' && good === r) good = null; on('relays', R ? R.filter(x => x.up()).length : 0); } }, opt.WS || root.WebSocket, opt); return r; });
    return {
      send(m) { line = line.then(async () => { const t = TE.encode(JSON.stringify(m)); if (gone || t.length > MOST) return; const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv, additionalData: TE.encode(side) }, key, await squeeze(t))), all = new Uint8Array(12 + c.length); all.set(iv); all.set(c, 12); const id = crypto.getRandomValues(new Uint8Array(4)), n = Math.ceil(all.length / PIECE); for (let i = 0; i < n; i++) { const d = all.subarray(i * PIECE, (i + 1) * PIECE), b = new Uint8Array(6 + d.length); b.set(id); b[4] = i; b[5] = n; b.set(d, 6); for (const r of good && good.up() && t.length > 100000 ? [good] : R) r.send(room + '/' + other, b); } }).catch(() => {}); return line; },
      stop() { gone = true; R.forEach(r => r.stop()); }, up: () => R.filter(r => r.up()).length,
    };
  }

  // ---- one meeting: the inviting one (first) and one guest. Says "hi" every few seconds, with the numbers of its changes
  function meet(secret, first, P, on, opt = {}) { // on: 'relays' n, 'on', 'away', 'back', 'end', 'full'
    const me = hex(crypto.getRandomValues(new Uint8Array(6))), every = opt.every || 4000; let mate = null, M = null, box = null, ended = false, last = 0, away = false, answered = 0, lastHi = 0; const say = m => box && box.send(Object.assign({ id: me, to: mate }, m)), hi = () => { lastHi = Date.now(); return say(M ? { hi: 1, marks: M.marks() } : { hi: 1 }); };
    function begin(id) { mate = id; M = merger(P.read, P.write, f => say({ f }), every); on('on'); M.begin(first); if (!first) hi(); }
    function hear(m) {
      if (ended || typeof m.id !== 'string' || !/^[\da-f]{12}$/.test(m.id)) return;
      if (first) { if (m.id !== mate) { if (m.bye) return; if (mate && Date.now() - last < 6 * every) { if (m.hi) box.send({ id: me, to: m.id, full: 1 }); return; } if (!m.hi) return; begin(m.id); } }
      else { if (m.to && m.to !== me) return; if (m.full && m.to === me && !M) return finish('full'); if (!mate) { if (m.to !== me) return; begin(m.id); } else if (m.id !== mate) return; }
      last = Date.now(); if (away) { away = false; on('back'); } if (m.bye) return finish('end'); if (m.f) M.take(m.f); if (m.marks && Date.now() - answered > every / 4) { answered = Date.now(); M.lack(m.marks); } if (m.hi && Date.now() - lastHi > every) hi(); // a page in the background has slow clocks, but it can still answer
    }
    function finish(why) { if (ended) return; ended = true; clearInterval(t); if (box) { const b = box; b.send({ id: me, to: mate, bye: 1 }).then(() => setTimeout(() => b.stop(), 300)); } on(why); }
    const t = setInterval(() => { if (!box) return; hi(); if (mate && !away && Date.now() - last > 6 * every) { away = true; on('away'); } }, every);
    post(secret, first ? 'h' : 'g', (what, m) => { if (ended) return; if (what === 'msg') hear(m); else { on('relays', m); if (m) hi(); } }, opt).then(b => { box = b; if (ended) b.stop(); else hi(); }, () => finish('old'));
    return { share: () => { if (M && !ended) M.share(); }, end: () => finish('mine') };
  }

  function mount(host, P) { // P: el, T, read, write, link (address of this page), ready
    const { el } = P; let step = 'off', X = null, mine = '', note = '', soon = 0, slow = 0; const doc = root.document, $ = id => doc.getElementById(id), val = id => $(id) ? $(id).value : '';
    const show = (s, n) => { step = s; note = n || ''; draw(); };
    function end(n) { const x = X; X = null; clearTimeout(soon); clearTimeout(slow); if (x) x.end(); show('off', n); }
    async function start(secret, first) {
      if (!root.crypto || !crypto.subtle || !root.WebSocket || !root.CompressionStream) return show('off', 'old'); show(first ? 'invite' : 'wait'); if (P.ready) await P.ready(); if (step !== (first ? 'invite' : 'wait')) return; let relays = 0;
      const x = X = meet(secret, first, P, (what, n) => { if (x !== X) return; if (what === 'relays') { relays = n; if (n && note === 'no') { note = ''; tell(); } } else if (what === 'on') { clearTimeout(slow); show('on'); } else if (what === 'away') { note = 'away'; tell(); } else if (what === 'back') { note = ''; tell(); } else if (what === 'end' || what === 'full' || what === 'old') { X = null; show('off', what === 'end' ? 'lost' : what); } });
      slow = setTimeout(() => { if (x !== X || step === 'on') return; if (!relays) { note = 'no'; tell(); } else if (!first) { note = 'nobody'; tell(); } }, 15000);
    }
    const invite = () => { const s = crypto.getRandomValues(new Uint8Array(32)); mine = P.link() + '#join=' + code(s); start(s, true); }, enter = () => { const s = read(val('jin')); if (!s) return show('have', 'bad'); start(s, false); };
    const button = (id, text, f, main) => el('button', { type: 'button', id, className: main ? 'main' : '', on: { click: f } }, text);
    // without any relay: a file, by mail or memory stick
    const KIND = 'robotready-1'; function toFile() { const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify({ kind: KIND, robot: P.read() })], { type: 'application/json' })), download: 'my-robot.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
    async function fromFile(e) { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { if (f.size > MOST) throw 0; const o = JSON.parse(await f.text()), now = P.read(), got = {}; if (!o || o.kind !== KIND || !o.robot || typeof o.robot !== 'object') throw 0; for (const k in now) if (Object.prototype.hasOwnProperty.call(o.robot, k)) got[k] = o.robot[k]; P.write(got); note = 'filein'; } catch (x) { note = 'filebad'; } tell(); }
    const hand = t => el('details', { id: 'jhand' }, el('summary', {}, t.hand), el('p', { className: 'hint' }, t.handWhy), el('div', { className: 'btns' }, button('jsave', t.handSave, toFile), el('label', { className: 'pick' }, t.handOpen, el('input', { type: 'file', id: 'jfile', accept: '.json', on: { change: fromFile } }))));
    const tell = () => { const n = $('jnote'); n.textContent = note ? P.T().join[note] : ''; n.className = note && note !== 'filein' ? 'state bad' : 'state'; if (note === 'no') $('jhand').open = true; };
    function draw() {
      const t = P.T().join, typed = val('jin'), held = doc.activeElement && doc.activeElement.id, opened = $('jhand') && $('jhand').open, off = () => button('jend', t.end, () => end());
      host.replaceChildren(el('h2', {}, t.title), ...{
        off: () => [el('p', {}, t.why), el('div', { className: 'btns' }, button('jmake', t.make, invite, true), button('jhave', t.have, () => show('have'))), el('p', { className: 'hint' }, t.note)],
        invite: () => [el('label', { htmlFor: 'jout' }, t.code1), el('textarea', { id: 'jout', rows: 3, readOnly: true, value: mine, on: { focus: e => e.target.select() } }), el('div', { className: 'btns' }, button('jcopy', t.copy, async e => { const b = e.target; try { await navigator.clipboard.writeText(mine); b.textContent = t.copied; } catch (x) { $('jout').focus(); } }, true), off()), el('p', { className: 'hint' }, t.waits)],
        have: () => [el('p', {}, t.take), el('label', { htmlFor: 'jin' }, t.paste1), el('textarea', { id: 'jin', rows: 3, spellcheck: false, maxLength: 5000 }), el('div', { className: 'btns' }, button('jgo', t.go, enter, true), off())],
        wait: () => [el('p', {}, t.wait), el('div', { className: 'btns' }, off())],
        on: () => [el('p', { className: 'state go' }, t.on), el('div', { className: 'btns' }, off())],
      }[step](), hand(t), el('p', { id: 'jnote', role: 'status', className: note && note !== 'filein' ? 'state bad' : 'state' }, note ? t[note] : '')); if (opened || note === 'no') $('jhand').open = true;
      if ($('jin')) $('jin').value = typed; if (held && host.contains($(held))) $(held).focus({ preventScroll: true });
    }
    draw(); root.addEventListener('pagehide', () => { if (X) X.end(); });
    return { draw, end, got(s) { if (step === 'on') return; if (X) { const x = X; X = null; x.end(); } show('have'); $('jin').value = String(s).replace(/^#join=/, ''); host.scrollIntoView(); $('jgo').focus({ preventScroll: true }); }, share: () => { if (!X) return; clearTimeout(soon); soon = setTimeout(() => { if (X) X.share(); }, 250); }, on: () => step === 'on' };
  }
  const api = { mount, merger, meet, code, read, HOSTS }; if (typeof module !== 'undefined') module.exports = api; else root.RJ = api;
})(typeof window === 'undefined' ? globalThis : this);
