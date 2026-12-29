// Uses the page like a visitor. Needs Playwright: npm i playwright-core, and Chrome.
//   node browser-test.js
// On Windows a fresh Chrome profile makes one empty sign-in try, and ten of them lock the
// account; the note put into the profile below stops that.
const { chromium } = require(process.env.PW || 'playwright-core'), assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
(async () => {
  const types = { html: 'text/html', js: 'text/javascript', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' };
  const srv = http.createServer((q, r) => { const f = path.join(__dirname, path.basename(q.url.split('?')[0]) || 'index.html'); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': types[f.split('.').pop()] || 'text/plain' }); r.end(b); }); });
  await new Promise(d => srv.listen(0, '127.0.0.1', d));
  const U = 'http://127.0.0.1:' + srv.address().port + '/', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quiet-browser-'));
  fs.writeFileSync(path.join(dir, 'Local State'), '{"password_manager":{"os_password_blank":false,"os_password_last_changed":"15000000000000000"}}');
  const c = await chromium.launchPersistentContext(dir, { channel: process.env.CHANNEL || 'chrome', headless: true, acceptDownloads: true }), errs = [];
  c.setDefaultTimeout(15000);
  const open = async h => { const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('dialog', x => { errs.push('dialog'); x.dismiss(); }); await p.goto(U + (h ? '#' + h : '')); return p; };
  try {
    const p = await open(), v = () => p.locator('#verdict').getAttribute('class').then(x => x.split('v-')[1]);
    await p.setViewportSize({ width: 1200, height: 860 });
    if (await p.textContent('#lang') === 'English') await p.click('#lang');
    assert.equal(await v(), 'care');
    while (await p.locator('.note.care input:not(:checked)').count()) await p.locator('.note.care input:not(:checked)').first().click();
    assert.equal(await v(), 'ok');
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '-wide.png', fullPage: true });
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
    // broken and nasty links
    for (const h of ['%7Bbad', '%22x%22', '%', encodeURIComponent(JSON.stringify({ board: '__proto__', power: 'constructor', parts: [{ id: 'toString' }, { id: 'sg90', n: 1e9 }, { id: 'own', name: '<img src=x onerror=alert(1)>', ma: ['x', -5, 1e99], out: 1e9 }], pins: { '0.0.signal': '<b>', ['__proto__']: 3 } }))]) { const x = await open(h); assert.equal(await x.locator('#verdict').count(), 1); assert.equal(await x.locator('main img').count(), 0); await x.close(); }
    // like somebody who presses everything, on every width, in both languages
    const m = await open(); while (await m.locator('.part').count()) await m.locator('.part .row > button').first().click(); assert.equal(await m.locator('#pic>svg').count(), 0); await m.close();
    const k = await open(); await k.focus('#tab0'); for (const n of [1, 2, 3, 0]) { await k.keyboard.press('ArrowRight'); assert.equal(await k.evaluate(() => document.activeElement.id), 'tab' + n); assert.equal(await k.locator('[role=tabpanel]:visible').getAttribute('id'), 'page' + n); } await k.close();
    const ROUNDS = +process.env.ROUNDS || 40; let s = +process.env.SEED || 5; const rnd = n => (s = s * 48271 % 2147483647) % n;
    for (const W of [320, 390, 820, 1200]) for (const l of ['English', 'বাংলা']) {
      await p.setViewportSize({ width: W, height: 800 }); if (await p.textContent('#lang') !== l) await p.click('#lang');
      for (let i = 0; i < ROUNDS; i++) {
        const all = p.locator('#form select, #form button:not(:disabled), #form input, #out .tabs button, #out .note input:visible'), e = all.nth(rnd(await all.count())), tag = await e.evaluate(x => x.tagName + '.' + x.type);
        if (tag.startsWith('SELECT')) await e.selectOption({ index: rnd(await e.locator('option').count()) }); else if (tag === 'INPUT.number') { await e.fill(String(rnd(60))); await e.press('Tab'); } else if (tag === 'INPUT.text') { await e.fill('x'.repeat(rnd(31))); await e.press('Tab'); } else await e.click();
        await p.evaluate(() => new Promise(r => setTimeout(r, 5))); // the page draws again a moment after a field is left
        assert.equal(await p.locator('#verdict').count(), 1);
        // The drawing says the same as the fields: one wire for each chosen pin, every number at the board, no name outside its box.
        const g = await p.evaluate(() => { const v = [...document.querySelectorAll('.wire input')].map(e => e.value).filter(Boolean), svg = document.querySelector('#pic>svg'); if (!svg) return { v, none: !document.querySelector('.part') }; const S = svg.getBoundingClientRect();
          return { v, wires: svg.querySelectorAll('.fine,.faulty').length, shown: [...new Set([...svg.querySelectorAll('.gpio')].map(t => t.textContent.match(/\d+/)[0]))].sort().join(), faulty: svg.querySelectorAll('.faulty').length, red: document.querySelectorAll('.wire.stop').length,
            out: [...svg.querySelectorAll('text')].filter(t => { const b = t.getBoundingClientRect(); return b.left < S.left - 1 || b.right > S.right + 1 || b.bottom > S.bottom + 1; }).length, cut: [...svg.querySelectorAll('.pname')].filter(t => t.getBBox().width > +t.parentNode.getAttribute('width') - 10).map(t => t.textContent) }; });
        if (g.wires == null) assert(g.none, 'parts without a drawing'); else { assert.equal(g.wires, g.v.length); assert.equal(g.shown, [...new Set(g.v)].sort().join()); assert.equal(g.out, 0); assert.deepEqual(g.cut, []); assert.equal(g.faulty > 0, g.red > 0); }
      }
      const o = await p.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('button,select,input[type=number],input[type=text]')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 43).length, left: /\{\w+\}|undefined|NaN/.test(document.body.innerText) }));
      assert(o.wide <= 0, W + ' px: too wide by ' + o.wide); assert.equal(o.small, 0); assert(!o.left, 'an unfilled word');
      console.log('ok', W, l);
      if (process.env.SHOT && W === 390 && l === 'English') { const z = await open(); await z.setViewportSize({ width: 390, height: 800 }); if (await z.textContent('#lang') === 'বাংলা') await z.click('#lang'); await z.screenshot({ path: process.env.SHOT + '-phone.png', fullPage: true }); await z.close(); }
    }
    assert.deepEqual(errs, []);
    console.log('ALL BROWSER TESTS PASSED');
  } finally { await c.close(); srv.close(); try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch (e) {} }
})().catch(e => { console.error(e); process.exit(1); });
