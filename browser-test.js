// Uses the page like a visitor. Needs Playwright: npm i playwright-core, and Chrome.
//   node browser-test.js
// On Windows a fresh Chrome profile makes one empty sign-in try, and ten of them lock the
// account; the note put into the profile below stops that.
const { chromium } = require(process.env.PW || 'playwright-core'), assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
(async () => {
  const types = { html: 'text/html', js: 'text/javascript', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' };
  const srv = http.createServer((q, r) => { const f = path.join(__dirname, /^\/shelf\/\w+\.webp$/.test(q.url) ? q.url : path.basename(q.url.split('?')[0]) || 'index.html'); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': types[f.split('.').pop()] || 'text/plain' }); r.end(b); }); });
  await new Promise(d => srv.listen(0, '127.0.0.1', d));
  const U = 'http://127.0.0.1:' + srv.address().port + '/', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quiet-browser-'));
  fs.writeFileSync(path.join(dir, 'Local State'), '{"password_manager":{"os_password_blank":false,"os_password_last_changed":"15000000000000000"}}');
  const relay = await require('./tiny-broker.js')();
  const c = await chromium.launchPersistentContext(dir, { channel: process.env.CHANNEL || 'chrome', headless: true, acceptDownloads: true, hasTouch: true }), errs = [];
  await c.addInitScript(u => { const W = window.WebSocket; window.WebSocket = function (x, y) { return new W(u, y); }; }, relay.url); // the tests stay on this computer
  c.setDefaultTimeout(15000);
  const open = async h => { const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text() + ' @ ' + (m.location().url || '').slice(0, 90))); p.on('dialog', x => { errs.push('dialog'); x.dismiss(); }); await p.goto(U + (h ? '#' + h : '')); return p; };
  try {
    const p = await open(), v = () => p.locator('#verdict').getAttribute('class').then(x => x.split('v-')[1]);
    await p.setViewportSize({ width: 1200, height: 860 });
    if (await p.textContent('#lang') === 'English') await p.click('#lang');
    assert.equal(await v(), 'care');
    while (await p.locator('.note.care input:not(:checked)').count()) await p.locator('.note.care input:not(:checked)').first().click();
    assert.equal(await v(), 'ok');
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '-wide.png', fullPage: true });
    // the 3D bench: something is drawn, every part has its button, a press tells about it and moves it, dragging turns it
    const T3 = async () => { assert.equal(await p.locator('#pic canvas').count(), 1); await p.waitForTimeout(150); return p.locator('#pic canvas').screenshot(); }, names = () => p.locator('.tags button').allTextContents();
    const s1 = await T3(); assert(s1.length > 15000, 'an empty 3D picture'); assert.deepEqual(await names(), ['Supply', 'SG90 servo 1', 'SG90 servo 2', 'HC-SR04 distance sensor', 'OLED screen', 'Board']);
    await p.locator('.tags button').nth(1).click(); assert(/mA[\s\S]*GPIO \d+/.test(await p.textContent('#tell'))); assert.equal(await p.locator('.tags [aria-pressed=true]').count(), 1);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '-part.png' });
    const m1 = await T3(); await p.waitForTimeout(500); assert(!m1.equals(await T3()), 'the servo arm does not move'); await p.locator('.tags button').nth(1).click(); assert.equal(await p.textContent('#tell'), '');
    const b3 = await p.locator('#pic canvas').boundingBox(); await p.mouse.move(b3.x + 40, b3.y + b3.height - 30); await p.mouse.down(); await p.mouse.move(b3.x + 240, b3.y + b3.height - 60, { steps: 5 }); await p.mouse.up(); assert(!s1.equals(await T3()), 'dragging does not turn it');
    await p.click('#zh'); assert(s1.equals(await T3()), 'back is not the first view'); await p.focus('#tl'); await p.keyboard.press('Enter'); assert.equal(await p.evaluate(() => document.activeElement.id), 'tl'); assert(!s1.equals(await T3()));
    for (let i = 0; i < 24; i++) await p.click(i % 2 ? '#v3' : '#v2'); await T3(); // more often than a browser allows open 3D pictures
    await p.click('#v2'); assert.equal(await p.locator('#pic>svg').count(), 1); assert.equal(await p.locator('#pic canvas').count(), 0);
    // a computer without 3D gets the drawing
    const n3 = await c.newPage(); await n3.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return k === "webgl" ? null : g.call(this, k, o); }; }); await n3.goto(U); assert.equal(await n3.locator('#pic>svg').count(), 1); assert.equal(await n3.locator('#v3').count(), 0); await n3.close();
    const [dl] = await Promise.all([p.waitForEvent('download'), (await p.click('#tab2'), p.click('#save'))]); assert.equal(dl.suggestedFilename(), 'robot_test.ino');
    assert(/void loop\(\)/.test(fs.readFileSync(await dl.path(), 'utf8')));
    await p.selectOption('#mf', 'board'); assert.equal(await v(), 'stop');
    await p.selectOption('#mf', 'two'); await p.selectOption('#power2', 'usb'); assert.equal(await v(), 'stop'); assert.equal(await p.locator('.strip').count(), 2);
    await p.selectOption('#power2', 'a4'); assert.equal(await v(), 'care');
    // an own part
    await p.selectOption('#add', 'own'); await p.locator('.own input[type=text]').fill('<b>Pump</b>'); await p.locator('.own input[type=text]').press('Tab');
    assert.equal(await p.locator('.row b, .wire b').filter({ hasText: 'Pump' }).count(), 0); assert.equal(await v(), 'todo');
    assert.equal(await p.locator('#save').count(), 0); await p.click('#auto'); assert.equal(await p.locator('#save').count(), 1);
    // fast hands: type a pin and go straight on with Tab, another field or a button
    const ids = await p.evaluate(() => [...document.querySelectorAll('.wire input')].map(e => e.id)), box = s => p.locator(s).boundingBox().then(b => [b.x + b.width / 2, b.y + b.height / 2]), f = i => '[id="' + ids[i] + '"]', on = () => p.evaluate(() => document.activeElement.id), press = async s => { await p.locator(s).scrollIntoViewIfNeeded(); await p.mouse.click(...await box(s)); };
    await press(f(0)); await p.keyboard.type('4'); await p.keyboard.press('Tab'); await p.waitForTimeout(50); assert.equal(await on(), ids[1]);
    await p.keyboard.type('5'); await press(f(2)); await p.waitForTimeout(50); assert.equal(await on(), ids[2]); assert.equal(await p.inputValue(f(1)), '5');
    await press('#clear'); await press(f(0)); await p.keyboard.type('4'); await press('#auto'); await p.waitForTimeout(50); assert.equal(await p.locator('.wire input').evaluateAll(l => l.filter(e => !e.value).length), 0); assert.equal(await p.inputValue(f(0)), '4');
    await press('.own [id^=om]:nth-of-type(1) >> nth=0'); await p.keyboard.type('7'); await press('.own input[type=checkbox]'); await p.waitForTimeout(50); assert(await p.locator('.own input[type=checkbox]').isChecked()); await press('.own input[type=checkbox]'); await p.waitForTimeout(50);
    assert.equal(await p.textContent('#said'), await p.textContent('#verdict'));
    // the link carries everything
    const q = await open(new URL(p.url()).hash.slice(1)); assert.equal(await q.locator('.wire').count(), await p.locator('.wire').count()); assert.equal(await q.locator('.own input[type=text]').inputValue(), '<b>Pump</b>');
    // the program runs on the page: the screen, a slider, the serial monitor, a mistake with its line, a changed wire
    const r = await open(); if (await r.textContent('#lang') === 'English') await r.click('#lang'); const say = (s, re) => r.waitForFunction(([s, x]) => { const e = document.querySelector(s); return e && new RegExp(x).test(e.textContent); }, [s, re.source]);
    await r.click('#tab2'); await r.click('#run'); await say('#monitor', /40 cm/); await r.locator('.unit input[type=range]').fill('123'); await say('#monitor', /123 cm/); await say('#state', /Running/); assert(!/NaN|undefined|\{/.test(await r.textContent('#amps')));
    await r.selectOption('#step', '3'); await r.waitForFunction(() => { const v = [...document.querySelectorAll('.unit .val')].map(e => parseInt(e.textContent)); return v.some(x => x > 95 || x < 85); });
    await r.click('#tab0'); await r.click('#tab2'); await say('#state', /Running/); await r.click('#lang'); assert.equal(await r.locator('#stop').isEnabled(), true); await r.click('#lang'); await r.click('#stop'); await say('#state', /Stopped/);
    await r.click('#owncode'); const pins = await r.evaluate(() => JSON.parse(decodeURIComponent(location.hash.slice(1))).pins), wire = x => Object.entries(pins).find(([k]) => k.endsWith(x))[1];
    const own = '#include <Wire.h>\n#include <Adafruit_GFX.h>\n#include <Adafruit_SSD1306.h>\n#include "mine.h"\nAdafruit_SSD1306 s(128, 64, &Wire, -1);\nvoid setup() {\n  Serial.begin(115200);\n  Wire.begin(' + wire('.sda') + ', ' + wire('.scl') + ');\n  s.begin(SSD1306_SWITCHCAPVCC, 0x3C); s.setTextColor(1); s.setTextSize(2); s.print(HELLO); s.display();\n}\nvoid loop() { while (Serial.available()) Serial.write(Serial.read() + 1); delay(10); }\n';
    await r.fill('#main', own); await r.click('#run'); await say('#oops', /line 4[\s\S]*mine\.h/); await r.setInputFiles('#load', { name: 'mine.h', mimeType: 'text/plain', buffer: Buffer.from('#define HELLO "Hi!"') }); await r.waitForSelector('#file0'); await r.click('#run');
    await r.waitForFunction(() => { const c = document.querySelector('.shot'); if (!c || !c.width) return false; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 1] > 200) n++; return n > 200; }); await r.fill('#send', 'HAL'); await r.press('#send', 'Enter'); await say('#monitor', /IBM/);
    await r.click('#hear'); assert.equal(await r.getAttribute('#hear', 'aria-pressed'), 'true'); await r.click('#hear');
    await r.fill('#main', 'void setup() {}\nvoid loop() { while (true) {} }'); await r.click('#run'); await r.waitForTimeout(400); await r.click('#stop'); // a program that never rests must not freeze the page
    await r.fill('#main', '#include <WiFi.h>\n#include <WebServer.h>\nWebServer s(80);\nvoid home() { s.send(200, "text/html", "<style>h1{background:url(https://outside.example/a.png)}</style><h1>Hi</h1><img src=x onerror=alert(1)><a href=\\"/on\\">on</a>"); }\nvoid setup() { WiFi.begin("a", "b"); s.on("/", home); s.on("/on", []() { s.send(200, "text/plain", "light on"); }); s.begin(); }\nvoid loop() { s.handleClient(); delay(2); }'); await r.click('#run'); await r.waitForTimeout(3500); await r.press('#path', 'Enter'); await r.waitForSelector('#site iframe'); await r.frameLocator('#site iframe').locator('a').click(); await say('#site', /light on/);
    await r.click('#run'); await r.locator('.wire input').first().fill('3'); await r.keyboard.press('Tab'); await say('#state', /wiring changed/); await r.close();
    // the newer things: the page as phone of a BLE program, a camera picture, a colour screen in the panel and in 3D
    { const P9 = require('./programs.js'), RR = require('./check.js'), g = await open(); if (await g.textContent('#lang') === 'English') await g.click('#lang'); const has = (s, x) => g.waitForFunction(([s, x]) => { const e = document.querySelector(s); return e && new RegExp(x).test(e.textContent); }, [s, x]);
      await g.click('#tab2'); await g.click('#owncode'); await g.fill('#main', P9.ble[1]); await g.click('#run'); await has('#ble', 'sees “Toto”'); await g.click('#bleon'); await has('#monitor', 'in'); await g.waitForFunction(() => +document.querySelector('#blev0').textContent > 0); await g.fill('#blew0', 'hello'); await g.press('#blew0', 'Enter'); await has('#monitor', 'got hello'); if (process.env.SHOT) await g.locator('#ble').screenshot({ path: process.env.SHOT + '-ble.png' }); await g.click('#bleoff'); await has('#monitor', 'out');
      await g.fill('#main', P9.cam[1]); await g.click('#run'); await has('#monitor', '640x480'); await g.press('#path', 'Enter'); await g.waitForFunction(() => { const i = document.querySelector('#site img'); return i && i.naturalWidth === 640; }); await g.close();
      const d = { board: 's3', power: 'a4', power2: 'a4', motorsFrom: 'own', wifi: false, parts: [{ id: 'tft13', n: 1 }], pins: {} }; d.pins = RR.choose(d); const h = await open(encodeURIComponent(JSON.stringify(d))); await h.click('#tab2'); await h.click('#owncode'); await h.fill('#main', P9.tft[1].replace(/@(\w+)/g, (_, r) => d.pins['0.0.' + r])); await h.click('#run');
      await h.waitForFunction(() => { const c = document.querySelector('.shot'); if (!c || c.width < 240) return false; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] < 60) n++; return n > 500; }); await h.waitForTimeout(500); if (process.env.SHOT) await h.screenshot({ path: process.env.SHOT + '-tft.png', fullPage: true }); await h.close(); }
    // two people build together: one link, both ends the same, also when both press at once; leaving is noticed, a third one stays out
    const A = await open(), hash = x => x.evaluate(() => location.hash), en = async x => { if (await x.textContent('#lang') === 'English') await x.click('#lang'); }; await en(A);
    await A.selectOption('#board', 'c3'); await A.click('#auto'); await A.click('#jmake'); const inv = await A.inputValue('#jout'); assert(inv.startsWith(U + '#join=RR2.')); const Z = await open(); await en(Z);
    const same = async () => { let a, b; for (let i = 0; i < 100; i++) { [a, b] = [await hash(A), await hash(Z)]; if (a === b) return; await A.waitForTimeout(100); } assert.equal(a, b); };
    await Z.click('#jhave'); await Z.fill('#jin', inv.slice(0, -5)); await Z.click('#jgo'); assert(/not complete/.test(await Z.textContent('#jnote')));
    await Z.goto(inv); await Z.waitForSelector('#jgo'); assert(!(await hash(Z)).includes('join'), 'the key stays in the address'); assert((await Z.inputValue('#jin')).includes('RR2.')); await Z.click('#jgo');
    await A.waitForSelector('#join .go'); await Z.waitForSelector('#join .go'); await Z.waitForFunction(() => document.querySelector('#board').value === 'c3'); await same();
    await Promise.all([A.selectOption('#add', 'buzzer'), Z.selectOption('#power', 'usb')]); await A.waitForTimeout(600); await same(); assert.equal(await A.inputValue('#power'), 'usb'); assert.equal(await Z.locator('.part').count(), 4);
    await A.fill('#find', 'bmp280'); await A.locator('#hits button.card').first().click(); await A.waitForTimeout(500); await same(); assert.equal(await Z.locator('.part').count(), 5, 'a part of the big shelf did not arrive');
    const Y = await open(); await en(Y); await Y.click('#jhave'); await Y.fill('#jin', 'here: ' + inv); await Y.click('#jgo'); await Y.waitForFunction(() => /already/.test(document.querySelector('#jnote').textContent)); await Y.close();
    relay.cut(); await A.selectOption('#board', 's3'); await same(); await Z.waitForFunction(() => document.querySelector('#board').value === 's3');
    for (const x of [A, Z]) { await x.click('#tab2'); await x.click('#owncode'); } await A.fill('#main', 'void setup() {}'); await Z.waitForFunction(() => document.querySelector('#main').value === 'void setup() {}'); await Z.click('#jend'); await A.waitForFunction(() => /left/.test(document.querySelector('#jnote').textContent)); await A.close(); await Z.close(); assert(!relay.seen.some(([, b]) => b.includes('void setup')));
    // fingers on the 3D bench: real touches, on an empty place and on a name
    const g3 = await open(); await g3.setViewportSize({ width: 390, height: 800 }); await g3.evaluate(() => document.querySelector('#pic').scrollIntoView({ block: 'center' })); const canvasAt = async () => JSON.stringify(await g3.locator('#pic canvas').boundingBox()); for (let old = '', i = 0; i < 40; i++) { await g3.waitForTimeout(300); const now = await canvasAt(); if (now === old) break; old = now; } const cdp = await c.newCDPSession(g3), B = await g3.locator('#pic canvas').boundingBox(), spots = [[B.x + B.width / 2, B.y + B.height - 20]], tag = await g3.locator('.tags button').nth(4).boundingBox(); spots.push([tag.x + tag.width / 2, tag.y + 14]);
    const pos = () => g3.locator('.tags button').evaluateAll(l => l.map(e => e.style.transform.match(/-?[\d.]+px/g).slice(0, 2).map(parseFloat))), size = l => Math.hypot(l[0][0] - l[4][0], l[0][1] - l[4][1]), tt = async (type, l) => { await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([x, y], id) => ({ x, y, id })) }); await g3.waitForTimeout(16); }, home = async () => { await g3.evaluate(() => document.querySelector('#zh').click()); await g3.waitForTimeout(150); return pos(); };
    for (const [X, Y] of spots) { let a = await home(); await tt('touchStart', [[X - 20, Y]]); for (let i = 1; i <= 10; i++) await tt('touchMove', [[X - 20 + i * 9, Y]]); await tt('touchEnd', []); for (let i = 0; i < 20 && JSON.stringify(await pos()) === JSON.stringify(a); i++) await g3.waitForTimeout(150); assert.notDeepEqual(await pos(), a, `one finger at ${X},${Y} did not turn it; measured ${JSON.stringify(B)}, now ${await canvasAt()}`); for (const o of [1, -1]) { a = await home(); const w = o > 0 ? 15 : 55; await tt('touchStart', [[X - w, Y]]); await tt('touchStart', [[X - w, Y], [X + w, Y]]); for (let i = 1; i <= 10; i++) await tt('touchMove', [[X - w - o * i * 3, Y], [X + w + o * i * 3, Y]]); await tt('touchEnd', []); await g3.waitForTimeout(150); assert(o > 0 ? size(await pos()) > size(a) * 1.15 : size(await pos()) < size(a) * .8, 'two fingers'); } assert.equal(await g3.locator('.tags [aria-pressed=true]').count(), 0); }
    await home(); await g3.touchscreen.tap(...spots[1]); assert.equal(await g3.locator('.tags [aria-pressed=true]').count(), 1); await g3.close();
    // every part in the picker: finding, adding, 3D and drawing
    { const [z] = await Promise.all([p.waitForEvent('download'), p.locator('#skill a').click()]); assert.equal(z.suggestedFilename(), 'robotready-skill.zip'); assert(fs.readFileSync(await z.path()).equals(fs.readFileSync(path.join(__dirname, 'robotready-skill.zip')))); }
    const e9 = await open(); await en(e9); await e9.fill('#find', 'gps'); await e9.waitForSelector('#hits button.card'); await e9.fill('#find', 'zzzq'); await e9.waitForSelector('#hits .none');
    await e9.fill('#find', ''); await e9.click('#k-sense'); await e9.waitForSelector('#morehits'); const n0 = await e9.locator('#hits button.card').count(); await e9.click('#morehits'); assert(await e9.locator('#hits button.card').count() > n0); await e9.click('#k-sense'); assert.equal(await e9.locator('#hits button.card').count(), 0);
    await e9.fill('#find', 'bmp280'); await e9.waitForFunction(() => [...document.querySelectorAll('#hits img')].some(i => i.complete && i.naturalWidth > 20)); await e9.locator('#hits button.card').first().click(); await e9.click('#auto'); const link = await hash(e9), again9 = await open(link.slice(1)); await again9.waitForTimeout(1500); assert.equal(await hash(again9), link, 'a shelf part is lost in the link'); await again9.close(); await e9.fill('#find', '');
    for (const th of ['night', 'blueprint', 'workshop', 'toto', '']) { await e9.selectOption('#theme', th); assert.equal(await e9.evaluate(() => document.documentElement.dataset.theme || ''), th); if (th === 'toto') { await e9.reload(); assert.equal(await e9.inputValue('#theme'), 'toto', 'the look is forgotten'); } }
    for (const w of [390, 320]) { await e9.setViewportSize({ width: w, height: 800 }); await e9.click('#k-light'); await e9.waitForSelector('#hits button.card'); assert(await e9.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page is wider than a phone of ' + w); await e9.click('#k-light'); } await e9.setViewportSize({ width: 1200, height: 860 });
    while (await e9.locator('.part').count()) await e9.locator('.part button').filter({ hasText: '×' }).first().click();
    while (await e9.locator('#add option').count() > 2) await e9.selectOption('#add', { index: 1 }); assert.equal(await e9.locator('.part').count(), await e9.evaluate(() => Object.keys(RR.PARTS).filter(k => !RR.PARTS[k].shelf).length)); await e9.waitForTimeout(300); if (process.env.SHOT) await e9.locator('#pic').screenshot({ path: process.env.SHOT + '-all.png' }); await e9.close();
    // broken and nasty links
    for (const h of ['%7Bbad', '%22x%22', '%', encodeURIComponent(JSON.stringify({ board: '__proto__', power: 'constructor', parts: [{ id: 'toString' }, { id: 'sg90', n: 1e9 }, { id: 'own', name: '<img src=x onerror=alert(1)>', ma: ['x', -5, 1e99], out: 1e9 }], pins: { '0.0.signal': '<b>', ['__proto__']: 3 } }))]) { const x = await open(h); assert.equal(await x.locator('#verdict').count(), 1); assert.equal(await x.locator('main img').count(), 0); await x.close(); }
    // like somebody who presses everything, on every width, in both languages
    const m = await open(); while (await m.locator('.part').count()) await m.locator('.part .row > button').first().click(); assert.equal(await m.locator('#pic>*').count(), 0); await m.close();
    const k = await open(); await k.focus('#tab0'); for (const n of [1, 2, 3, 0]) { await k.keyboard.press('ArrowRight'); assert.equal(await k.evaluate(() => document.activeElement.id), 'tab' + n); assert.equal(await k.locator('[role=tabpanel]:visible').getAttribute('id'), 'page' + n); } await k.close();
    const ROUNDS = +process.env.ROUNDS || 40; let s = +process.env.SEED || 5; const rnd = n => (s = s * 48271 % 2147483647) % n;
    for (const W of [320, 390, 820, 1200]) for (const l of ['English', 'বাংলা']) {
      await p.setViewportSize({ width: W, height: 800 }); if (await p.textContent('#lang') !== l) await p.click('#lang');
      for (let i = 0; i < ROUNDS; i++) {
        const all = p.locator('#form select, #form button:not(:disabled), #form input, #out .tabs button, #out .note input:visible, #run:visible:not(:disabled), #stop:visible:not(:disabled), #step:visible, #testcode:visible, .hold:visible'), e = all.nth(rnd(await all.count())), tag = await e.evaluate(x => x.tagName + '.' + x.type);
        if (tag.startsWith('SELECT')) await e.selectOption({ index: rnd(await e.locator('option').count()) }); else if (tag === 'INPUT.number') { await e.fill(String(rnd(60))); await e.press('Tab'); } else if (tag === 'INPUT.text') { await e.fill('x'.repeat(rnd(31))); await e.press('Tab'); } else await e.click();
        await p.evaluate(() => new Promise(r => setTimeout(r, 5))); // the page draws again a moment after a field is left
        assert.equal(await p.locator('#verdict').count(), 1);
        // The drawing says the same as the fields: one wire for each chosen pin, every number at the board, no name outside its box.
        const g = await p.evaluate(() => { const v = [...document.querySelectorAll('.wire input:not([id^=sm])')].map(e => e.value).filter(Boolean), svg = document.querySelector('#pic>svg'); if (!svg) return { v, none: !document.querySelector('.part') }; const S = svg.getBoundingClientRect();
          return { v, wires: svg.querySelectorAll('.fine,.faulty').length, shown: [...new Set([...svg.querySelectorAll('.gpio')].map(t => t.textContent.match(/\d+/)[0]))].sort().join(), faulty: svg.querySelectorAll('.faulty').length, red: document.querySelectorAll('.wire.stop').length,
            out: [...svg.querySelectorAll('text')].filter(t => { const b = t.getBoundingClientRect(); return b.left < S.left - 1 || b.right > S.right + 1 || b.bottom > S.bottom + 1; }).length, cut: [...svg.querySelectorAll('.pname')].filter(t => t.getBBox().width > +t.parentNode.getAttribute('width') - 10).map(t => t.textContent) }; });
        if (g.wires == null) assert(g.none, 'parts without a drawing'); else { assert.equal(g.wires, g.v.length); assert.equal(g.shown, [...new Set(g.v)].sort().join()); assert.equal(g.out, 0); assert.deepEqual(g.cut, []); assert.equal(g.faulty > 0, g.red > 0); }
      }
      const o = await p.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('button,select,input[type=number],input[type=text]')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 43).length, left: /\{\w+\}|undefined|NaN/.test(document.body.innerText) }));
      assert(o.wide <= 0, W + ' px: too wide by ' + o.wide); assert.equal(o.small, 0); assert(!o.left, 'an unfilled word');
      console.log('ok', W, l);
      if (process.env.SHOT && W === 390 && l === 'English') { const z = await open(); await z.setViewportSize({ width: 390, height: 800 }); if (await z.textContent('#lang') === 'বাংলা') await z.click('#lang'); await z.screenshot({ path: process.env.SHOT + '-phone.png', fullPage: true }); await z.close(); }
    }
    { const x = errs.filter(e => /Content Security Policy/.test(e)); assert(x.length >= 1 && x.every(e => /outside\.example/.test(e)), 'the robot\'s own page may load nothing from outside: ' + x.join('\n')); }
    // the second one is our closed frame stopping the script the test put in
    { const x = errs.filter(e => !/Content Security Policy/.test(e) && !/^Blocked script execution in 'about:srcdoc'/.test(e)); assert.equal(x.join('\n'), ''); }
    console.log('ALL BROWSER TESTS PASSED');
  } finally { await c.close(); relay.close(); srv.close(); try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch (e) {} }
})().catch(e => { console.error(e); process.exit(1); });
