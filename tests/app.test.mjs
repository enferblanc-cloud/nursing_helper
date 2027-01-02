// Browser checks. First time only: npx playwright install chromium
// Tests a local copy by default. To test another address: set BASE_URL, for example the workers.dev address.
import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {chromium} from 'playwright';

const root = fileURLToPath(new URL('../public/', import.meta.url));
const types = {'.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain'};
let server, browser, base = process.env.BASE_URL;

before(async () => {
  if (!base) {
    const rules = (await readFile(path.join(root, '_headers'), 'utf8')).split(/\r?\n\r?\n/)[0].split(/\r?\n/).slice(1).map(l => l.trim().split(/:\s(.*)/s));
    server = http.createServer(async (req, res) => {
      const name = decodeURIComponent(new URL(req.url, 'http://x').pathname), file = path.join(root, name === '/' ? 'index.html' : name);
      try {
        const body = await readFile(file);
        for (const [k, v] of rules) res.setHeader(k, v);
        res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
        res.end(body);
      } catch { res.statusCode = 404; res.end(); }
    });
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${server.address().port}/`;
  }
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.close(); });

// The page starts in the simple view. full: true opens the full view, as a nurse who switched to it would see.
async function open(viewport = {width: 390, height: 844}, {full = false, draft} = {}) {
  const context = await browser.newContext({viewport, permissions: ['clipboard-read', 'clipboard-write']});
  if (full) await context.addInitScript(() => localStorage.setItem('cn-full', 'true'));
  if (draft) await context.addInitScript(d => { if (!sessionStorage.getItem('cn-draft')) sessionStorage.setItem('cn-draft', d); }, JSON.stringify(draft));
  context.setDefaultTimeout(8000);
  const page = await context.newPage(), problems = [], hosts = new Set();
  page.on('pageerror', e => problems.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
  page.on('request', r => { if (!r.url().startsWith('data:')) hosts.add(new URL(r.url()).host); });
  const response = await page.goto(base);
  await page.evaluate(() => document.fonts.ready);
  return {context, page, problems, hosts, response};
}
const note = page => page.$eval('#out', e => e.textContent);
const pick = (page, k, o) => page.click(`#dform [data-k="${k}"][data-o="${o}"]`);
async function copy(page) {
  await page.click('#copy');
  await page.waitForSelector('#toast:not([hidden])');
}

test('stays private: noindex, own files only, no script or policy errors', async () => {
  const {context, page, problems, hosts, response} = await open();
  assert.match(response.headers()['x-robots-tag'] || '', /noindex/);
  assert.match(response.headers()['content-security-policy'] || '', /connect-src 'none'/);
  assert.equal(await page.getAttribute('meta[name=robots]', 'content'), 'noindex,nofollow');
  // The bookmark and Home Screen names are English in both languages.
  assert.equal(await page.title(), 'Community Nurse Helper');
  assert.equal(await page.getAttribute('meta[name=apple-mobile-web-app-title]', 'content'), 'Nurse Helper');
  assert.equal(await page.innerText('h1'), '社區護理小幫手');
  for (const tab of ['dressing', 'library', 'note']) { await page.click(`nav a[href="#${tab}"]`); assert.ok(await page.isVisible('.beta'), tab); }
  assert.deepEqual([...hosts], [new URL(base).host]);
  assert.deepEqual(problems, []);
  await context.close();
});

test('uses the bundled fonts', async () => {
  const {context, page} = await open();
  const loaded = await page.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/["']/g, '')));
  for (const f of ['Nunito', 'Chiron GoRound TC']) assert.ok(loaded.includes(f), f);
  await context.close();
});

for (const full of [false, true]) for (const width of [340, 390, 1360]) test(`nothing sticks out sideways at ${width}px, ${full ? 'full' : 'simple'} view`, async () => {
  const {context, page} = await open({width, height: 850}, {full});
  for (const tab of ['dressing', 'library', 'note']) {
    await page.click(`nav a[href="#${tab}"]`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, tab);
  }
  await context.close();
});

test('copies formatted text and plain text', async () => {
  const {context, page} = await open(undefined, {full: true});
  await copy(page);
  const c = await page.evaluate(async () => {
    const [i] = await navigator.clipboard.read(), o = {};
    for (const t of i.types) o[t] = await (await i.getType(t)).text();
    return o;
  });
  assert.match(c['text/html'], /<(b|strong)[ >]/);
  assert.match(c['text/plain'], /CNS:/);
  assert.doesNotMatch(c['text/plain'], /<\w+/);
  await context.close();
});

test('writes the picked dressing into SKIN and keeps it after a reload', async () => {
  const {context, page} = await open();
  await page.click('nav a[href="#dressing"]');
  for (const [k, o] of [['type', 'Pressure injury'], ['tissue', 'Slough'], ['exudate', 'High'], ['infection', 'Local signs'], ['depth', 'Shallow']]) await pick(page, k, o);
  await page.click('#prim-flforte'); await page.click('#out-super'); await page.click('#use');
  const text = await note(page);
  assert.match(text, /Primary dressing: Flaminal Forte/);
  assert.match(text, /superabsorbent pad/);
  await page.reload();
  assert.equal(await note(page), text);
  await context.close();
});

test('keeps several wounds apart and carries iodine caution to the next one', async () => {
  const {context, page} = await open();
  const fill = async type => { for (const [k, o] of [['type', type], ['tissue', 'Granulating'], ['exudate', 'Low'], ['infection', 'Local signs'], ['depth', 'Shallow']]) await pick(page, k, o); };
  await page.click('nav a[href="#dressing"]');
  await fill('Pressure injury'); await pick(page, 'flags', 'Iodine caution');
  await page.click('#prim-silver'); await page.click('#use');
  await page.click('nav a[href="#dressing"]'); await page.click('#dwho [data-w="new"]');
  await fill('Abrasion');
  assert.equal(await page.locator('#prim-inadine').count(), 0);
  await page.click('#prim-flhydro'); await page.click('#use');
  assert.match(await note(page), /Wound 1: Pressure injury\..*Silver dressing.*\nWound 2: Abrasion\..*Flaminal Hydro/);
  await page.click('[data-delw="0"]');
  assert.match(await note(page), /Wound: Abrasion\./);
  assert.doesNotMatch(await note(page), /Pressure injury/);
  await context.close();
});

for (const width of [340, 390, 800, 1366]) test(`left bar leads to any question at ${width}px`, async () => {
  const {context, page, problems} = await open({width, height: 780}, {full: true});
  const top = k => page.$eval(`#form [data-f="${k}"]`, e => Math.round(e.getBoundingClientRect().top));
  await page.click('#jump .gh:has-text("RENAL")');
  await page.waitForSelector('#jump .cur [data-go=bow]');
  assert.deepEqual(await page.$$eval('#jump button', a => a.filter(b => b.offsetWidth && b.scrollWidth > b.clientWidth + 1).map(b => b.innerText)), []);
  await page.click('#jump [data-go=bow]');
  assert.ok(Math.abs(await top('bow')) < 40);
  if (width < 1000) await page.click('#nopen');
  await page.fill('#nq', '衛教'); await page.press('#nq', 'Enter');
  assert.ok(await page.isVisible('#dd-edu [data-f=edu] button'));
  if (width < 1000) await page.click('#nopen');
  await page.fill('#nq', 'catheter'); await page.click('#nmap [data-add=idc]');
  assert.ok(await page.isVisible('#form [data-n=idc]'));
  assert.equal(await page.evaluate(() => document.body.style.overflow), '');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  assert.deepEqual(problems, []);
  await context.close();
});

test('keeps a saved combination on this device', async () => {
  const {context, page} = await open(undefined, {full: true});
  await page.fill('#pname', 'Test'); await page.click('#psave');
  await page.reload();
  assert.match(await page.innerText('#presets'), /Test/);
  await context.close();
});

// Simple view: one card for each system, checked one by one.
const card = h => `#form .sec[data-n="base"][data-h="${h}"]`;
const change = async (page, h, k, o) => {
  if (!await page.isVisible(`${card(h)} [data-f="${k}"]`)) {
    if (!await page.isVisible(`${card(h)} [data-ch="${k}"]`)) await page.click(`${card(h)} [data-more]`);
    await page.click(`${card(h)} [data-ch="${k}"]`);
  }
  await page.click(`${card(h)} [data-f="${k}"] [data-o="${o}"]`);
};
async function checkAll(page) {
  for (let left = await page.locator('#form .okb:visible').count(); left; left--) await page.locator('#form .okb:visible').first().click();
}

test('simple view copies at any time, says what is unchecked, and leaves normal findings out', async () => {
  const {context, page, problems} = await open();
  assert.ok(await page.isVisible('body.simple'));
  await page.evaluate(() => navigator.clipboard.writeText('nothing yet'));
  await page.click('#bar [data-copy]');
  await page.waitForFunction(async () => (await navigator.clipboard.readText()).includes('CNS:'));
  assert.match(await page.innerText('#toast'), /10 段還沒檢查/);
  await checkAll(page);
  await page.click('#copy');
  assert.doesNotMatch(await page.innerText('#toast'), /還沒檢查/);
  const text = await note(page);
  assert.match(text, /CVS\/RESP: Nil issues noted\./);
  assert.match(text, /Sleeps well\. Denied pain\./); assert.match(text, /Conx 2/); assert.match(text, /D\+I/);
  assert.match(text, /Weekly weight on Thu on Service scale/);
  assert.doesNotMatch(text, /Nil SOB|Nil chest pain|Nil nausea|Nil urinary|Nil recent falls/);
  assert.deepEqual(problems, []);
  await context.close();
});

test('simple view writes a changed answer and drops defaults that no longer fit', async () => {
  const {context, page, problems} = await open();
  await change(page, 'CVS/RESP', 'sob', 'Mild SOBOE');
  assert.match(await note(page), /Mild SOBOE/);
  assert.doesNotMatch(await note(page), /Nil issues noted/);
  await change(page, 'MOB', 'aid', 'with hoist');
  assert.match(await note(page), /MOB: With hoist\./);
  await change(page, 'MOB', 'mob', 'Assist x 2');
  assert.doesNotMatch(await note(page), /Shower indep|Indep with meal prep/);
  await change(page, 'SOCIAL', 'dct', 'Discharge today');
  assert.match(await note(page), /Suggested pt to see GP in one week/);
  assert.doesNotMatch(await note(page), /Weekly weight/);
  assert.deepEqual(problems, []);
  await context.close();
});

test('a draft from the previous version keeps its answers', async () => {
  const base = {visit: ["RN HV completed at pt's home"], obs: 'BP 165/95', app: 'Reduced appetite'};
  const {context, page, problems} = await open(undefined, {draft: {ver: 17, mods: ['dm', 'wound'], v: {base, dm: {bgl: '7.2', when: 'Fasting'}, wound: {type: 'Skin tear', loc: 'L lower leg'}}, d: {depth: 'Shallow', perfusion: 'Not assessed'}, edit: null}});
  const text = await note(page);
  for (const x of [/BP 165\/95/, /Poor appetite/, /BGL 7\.2/, /Skin tear to L lower leg/]) assert.match(text, x);
  assert.deepEqual(problems, []);
  await context.close();
});

for (const width of [340, 390]) test(`simple view has buttons big enough to tap at ${width}px`, async () => {
  const {context, page} = await open({width, height: 780});
  const small = () => page.$$eval('#form button, #bar button, #mods button', a => a.filter(b => b.offsetWidth && b.offsetHeight < 44).map(b => b.innerText));
  assert.deepEqual(await small(), []);
  await page.click(`${card('GIT/RENAL')} [data-ch="app"]`);
  assert.deepEqual(await small(), []);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  await context.close();
});

test('changes that clash with an independent answer reopen its card', async () => {
  const {context, page, problems} = await open();
  for (const h of ['', 'CNS', 'CVS/RESP', 'GIT/RENAL', 'MED']) await page.click(`${card(h)} .okb`);
  await change(page, 'MOB', 'mob', 'Bed bound');
  assert.doesNotMatch(await note(page), /Indep with meal prep|Shower indep/);
  assert.ok(await page.isVisible(`${card('GIT/RENAL')} .okb`));
  await change(page, 'GIT/RENAL', 'meal', 'Indep with meal prep');
  await page.click(`${card('GIT/RENAL')} .okb`);
  assert.match(await note(page), /Indep with meal prep/);
  await page.click(`${card('CNS')} [data-re]`);
  await change(page, 'CNS', 'cns', 'Confused');
  assert.doesNotMatch(await note(page), /indep with med/i);
  assert.deepEqual(problems, []);
  await context.close();
});

test('an added section counts as unchecked until it is done, and clearing starts again', async () => {
  const {context, page} = await open();
  await page.click('#addons summary');
  await page.click('#t-wound');
  for (const h of ['', 'CNS', 'CVS/RESP', 'GIT/RENAL', 'MED', 'MOB', 'SKIN', 'SOCIAL', 'PATH', 'PLAN']) await page.click(`${card(h)} .okb`);
  assert.match(await page.innerText('#chkl'), /還有 1 段沒檢查/);
  assert.ok(await page.isVisible('#copy'));
  await page.click('#form [data-n="wound"] .okb');
  assert.ok(await page.isVisible('#bar [data-copy]'));
  await page.click('#bar [data-copy]');
  await page.click('#bar [data-clear]');
  assert.ok(await page.isVisible('#bar [data-next]'));
  await context.close();
});

test('warns about readings outside the usual range', async () => {
  const {context, page} = await open(undefined, {full: true});
  const alerts = () => page.innerText('#alerts');
  await page.fill('#n-base-spo2', '97'); await page.fill('#n-base-temp', '36.8'); await page.fill('#n-base-hr', '72');
  await page.fill('#n-base-bp-0', '130'); await page.fill('#n-base-bp-1', '80');
  assert.equal(await alerts(), '');
  await page.fill('#n-base-spo2', '78');
  assert.match(await alerts(), /SpO2 78%.*000/);
  await page.fill('#n-base-spo2', '97'); await page.fill('#n-base-temp', '39.8');
  assert.match(await alerts(), /T 39\.8/);
  await page.fill('#n-base-temp', '36.8'); await page.fill('#n-base-bp-0', '70');
  assert.match(await alerts(), /BP 上壓 70/); assert.match(await alerts(), /上壓要比下壓高/);
  await context.close();
});

test('selector asks depth and heel, flags a dressing that no longer fits and keeps typed text', async () => {
  const {context, page, problems} = await open();
  await page.click('nav a[href="#dressing"]');
  for (const [k, o] of [['type', 'Pressure injury'], ['tissue', 'Dry eschar'], ['exudate', 'None'], ['infection', 'No signs'], ['perfusion', 'Confirmed adequate']]) await pick(page, k, o);
  assert.match(await page.innerText('#dres'), /還需要選/);
  await pick(page, 'depth', 'Shallow'); assert.match(await page.innerText('#dres'), /足跟/);
  await pick(page, 'heel', 'Yes'); assert.ok(await page.isVisible('#prim-dry')); assert.equal(await page.locator('#prim-hydrogel').count(), 0);
  await pick(page, 'heel', 'No'); assert.ok(await page.isVisible('#prim-hydrogel'));
  await pick(page, 'tissue', 'Slough'); await pick(page, 'exudate', 'Low');
  assert.equal(await page.isVisible('#dform [data-f="heel"]'), false);
  await page.click('#prim-hydrocolloid'); await page.click('#use');
  assert.equal(await page.innerText('#alerts'), '');
  await page.click('nav a[href="#dressing"]'); await pick(page, 'infection', 'Local signs'); await page.click('#use');
  if (!await page.isVisible('#form [data-n="wound"] [data-ch="inf"]')) await page.click('#form [data-n="wound"] [data-more]');
  await page.click('#form [data-n="wound"] [data-ch="inf"]'); await page.click('#form [data-n="wound"] [data-o="Purulent discharge"]');
  assert.match(await page.innerText('#alerts'), /Hydrocolloid 可能不適合/);
  await page.click('#out'); await page.keyboard.press('Control+End'); await page.keyboard.type(' typed by hand');
  await page.click('nav a[href="#dressing"]'); await page.click('#prim-silver'); await page.click('#use');
  assert.match(await note(page), /typed by hand/);
  await page.click('#regen'); assert.match(await note(page), /Silver dressing/);
  assert.deepEqual(problems, []);
  await context.close();
});

test('asks the browser not to translate, spell-check online or remember what is typed', async () => {
  const {context, page} = await open(undefined, {full: true});
  await page.click('#addons summary');
  await page.click('#t-wound');
  assert.equal(await page.getAttribute('html', 'translate'), 'no');
  assert.equal(await page.$eval('#out', e => e.spellcheck), false);
  assert.deepEqual(await page.$$eval('input:not([type=date]):not([type=time]), textarea', a => a.filter(e => e.autocomplete !== 'off' || e.spellcheck).map(e => e.id)), []);
  await context.close();
});

test('sentences do not start with Pt unless it would be unclear', async () => {
  const {context, page, problems} = await open(undefined, {full: true, draft: {ver: 21, mods: ['falls'], v: {base: {cns: ['Engaged well in conversation'], who: 'Pt', took: 'Pt did not take med', mob: 'Indep', home: 'Home with family', appt: 'cardiology', nlang: 'Cantonese', ncom: ['Requires interpreter', 'Pt can communicate in simple English']}, falls: {h: 'Fall reported', up: 'Pt unable to get up'}}, d: {}, edit: null}});
  const text = await note(page);
  for (const x of [/CNS: Engaged well/, /MED: Indep with med\. Pt did not take med/, /MOB: Indep/, /SOCIAL: Home with family\. Has cardiology appt/, /Requires interpreter\. Can communicate/, /Unable to get up/]) assert.match(text, x);
  await page.click('#form [data-k="ncom"][data-o="Family assists in interpretation"]');
  assert.match(await note(page), /Pt can communicate in simple English/);
  assert.deepEqual(problems, []);
  await context.close();
});

// The page in English: nothing Chinese may be left on it, apart from the language button itself.
const chinese = page => page.evaluate(async () => {
  await 0; await 0;
  const han = /[\u3400-\u9fff]/, left = [], skip = '#lang,script,style';
  const walk = document.createTreeWalker(document.body, 4);
  for (let n; (n = walk.nextNode());) if (han.test(n.data) && !n.parentElement.closest(skip)) left.push(n.data.slice(0, 80));
  for (const e of document.body.querySelectorAll('*')) {
    if (e.closest(skip)) continue;
    for (const a of ['placeholder', 'aria-label', 'data-ph', 'title']) if (han.test(e.getAttribute(a) || '')) left.push(a + ': ' + e.getAttribute(a));
    for (const w of ['::before', '::after']) if (han.test(getComputedStyle(e, w).content)) left.push(e.className + w);
  }
  return left;
});

for (const full of [false, true]) test(`English: every question, alert, message and dressing result, ${full ? 'full' : 'simple'} view`, async () => {
  const {context, page, problems} = await open(undefined, {full});
  await page.click('#lang [lang=en]');
  assert.equal(await page.title(), 'Community Nurse Helper');
  assert.deepEqual(await chinese(page), []);
  await page.evaluate(() => { for (const id of [...document.querySelectorAll('#mods button')].map(b => b.id)) document.getElementById(id).click(); });
  assert.deepEqual(await chinese(page), []);
  // Choose every answer in turn; look at the alerts, messages and lists each time.
  const left = await page.evaluate(async () => {
    const han = /[\u3400-\u9fff]/, out = new Set();
    const look = async () => { await 0; await 0; for (const q of ['alerts', 'toast', 'miss', 'watch', 'skip', 'chk', 'progt']) { const t = document.getElementById(q).textContent; if (han.test(t)) out.add(t.slice(0, 200)); } };
    const type = async (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); await look(); };
    for (const [id, v] of [['n-base-hr', '150'], ['n-base-spo2', '80'], ['n-base-bgl', '3'], ['n-base-bgl', '20'], ['n-base-bp-0', '80'], ['n-base-bp-1', '90'], ['n-base-pbl-0', '210'], ['n-base-pbs-0', '80'], ['n-base-wt', '70'], ['n-base-wtp0', '75'], ['n-stoma-vol', '2500']]) await type(id, v);
    for (const id of [...document.querySelectorAll('#form fieldset button[data-o]')].map(b => b.id)) { const b = document.getElementById(id); if (b) { b.click(); await look(); } }
    return [...out];
  });
  assert.deepEqual(left, []);
  assert.deepEqual(await chinese(page), []);
  await page.evaluate(() => { location.hash = 'dressing'; });
  await page.waitForSelector('#p-dressing:not([hidden])');
  await page.evaluate(() => { for (const [k, o] of [['type', 'Skin tear'], ['tissue', 'Slough'], ['exudate', 'Moderate'], ['infection', 'Local signs'], ['depth', 'Shallow']]) { const b = document.querySelector(`#dform [data-k=${k}][data-o="${o}"]`); if (b.getAttribute('aria-pressed') !== 'true') b.click(); } });
  await page.click('#dres [data-prim]');
  assert.deepEqual(await chinese(page), []);
  await page.evaluate(() => { location.hash = 'library'; });
  await page.waitForSelector('#lib .card');
  assert.deepEqual(await chinese(page), []);
  await page.fill('#q', 'fragile skin');
  assert.ok(await page.locator('#lib .card').count() > 0);
  assert.deepEqual(problems, []);
  await context.close();
});

test('English: every text in the dressing rules has a translation', async () => {
  const read = f => readFile(new URL('../public/' + f, import.meta.url), 'utf8');
  const EN = new Function(await read('en.js') + ';return EN')();
  const texts = [...(await read('rules.js')).replace(/^\s*\/\/.*$/gm, '').matchAll(/'([^'\n]*[\u3400-\u9fff][^'\n]*)'/g)].map(m => m[1]);
  assert.ok(texts.length > 150);
  assert.deepEqual(texts.filter(t => !(t.trim() in EN)), []);
  assert.deepEqual(Object.values(EN).filter(t => /[\u3400-\u9fff]/.test(t)), []);
});

test('English: same note, choice remembered, fits a phone, and Chinese comes back as it was', async () => {
  const {context, page, problems} = await open(undefined, {full: false});
  const look = () => page.evaluate(() => { const c = document.body.cloneNode(true); c.querySelectorAll('#lang,script').forEach(e => e.remove()); return c.innerHTML.replace(/ (style|class|hidden)="[^"]*"/g, ''); });
  await page.evaluate(() => document.fonts.ready);
  const before = await look(), text = await note(page);
  await page.click('#lang [lang=en]');
  assert.equal(await note(page), text);
  assert.equal(await page.getAttribute('html', 'lang'), 'en');
  await page.click('#lang [lang=zh-Hant]');
  assert.equal(await look(), before);
  await page.click('#lang [lang=en]');
  for (const width of [340, 390, 1000]) {
    await page.setViewportSize({width, height: 800});
    for (const h of ['note', 'dressing', 'library']) {
      await page.evaluate(h => { location.hash = h; }, h);
      await page.waitForSelector('#p-' + h + ':not([hidden])');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), h + ' at ' + width);
    }
  }
  assert.ok(await page.$$eval('#lang button', l => l.every(b => b.offsetHeight >= 44)));
  await page.evaluate(() => { location.hash = 'note'; });
  await page.reload();
  assert.equal(await page.innerText('h1'), 'Community Nurse Helper');
  assert.equal(await note(page), text);
  await page.click('#lang [lang=zh-Hant]');
  assert.equal(await page.innerText('h1'), '社區護理小幫手');
  assert.equal(await note(page), text);
  assert.deepEqual(problems, []);
  await context.close();
});

for (const full of [false, true]) test(`discharge today leaves one line in PLAN and undoing it brings the plan back, ${full ? 'full' : 'simple'} view`, async () => {
  const {context, page, problems} = await open(undefined, {full});
  const tap = (k, o) => page.evaluate(([k, o]) => document.querySelector(`#form [data-n="base"] [data-k="${k}"][data-o="${o}"]`).click(), [k, o]);
  const plan = async () => (await note(page)).split('PLAN\n')[1];
  await tap('sw', 'SW to be ax');
  const before = await note(page);
  assert.match(await plan(), /SW to be ax[\s\S]*Weekly weight/);
  await tap('dct', 'Discharge today');
  assert.equal((await plan()).trim(), 'Discharge today.');
  assert.match(await note(page), /SOCIAL:.*Discharge today\. Suggested pt to see GP in one week\./);
  assert.match(await page.innerText('#skip'), /Weekly weight/);
  if (!full) assert.ok(await page.locator('#form [data-h="PLAN"].done').count());
  assert.doesNotMatch(await page.textContent('#chkl'), /Service scale/);
  await page.reload();
  assert.equal((await plan()).trim(), 'Discharge today.');
  await tap('dct', 'Discharge today');
  assert.equal(await note(page), before);
  if (!full) assert.equal(await page.locator('#form [data-h="PLAN"].done').count(), 0);
  assert.deepEqual(problems, []);
  await context.close();
});

test('discharge: a draft that named the service opens with the short line', async () => {
  const {context, page, problems} = await open(undefined, {full: true, draft: {ver: 21, mods: [], v: {base: {dct: 'Discharge today', dcf: 'rehab home program', wk: 'own scale', wday: 'Tue'}}, d: {}, edit: null}});
  assert.equal((await note(page)).split('PLAN\n')[1].trim(), 'Discharge today.');
  assert.deepEqual(problems, []);
  await context.close();
});

test('the left bar names every section in English capitals in the Chinese version', async () => {
  const {context, page, problems} = await open({width: 340, height: 780}, {full: false});
  await page.evaluate(() => { for (const id of [...document.querySelectorAll('#mods button')].map(b => b.id)) document.getElementById(id).click(); });
  await page.evaluate(() => document.getElementById('addwound').click());
  const names = await page.$$eval('#nmap .gh span:last-child', l => l.map(e => e.textContent));
  assert.equal(names[0], 'VISIT');
  assert.ok(names.includes('WOUND 1') && names.includes('WOUND 2') && names.includes('FALLS'));
  assert.deepEqual(names.filter(n => !/^[A-Z0-9/ ]+$/.test(n)), []);
  assert.equal(await page.$$eval('#nmap .gh', l => l.filter(e => e.scrollWidth > e.clientWidth).length), 0);
  assert.deepEqual(problems, []);
  await context.close();
});

for (const full of [false, true]) test(`blood taken has a typed drop-off, left out while empty, ${full ? 'full' : 'simple'} view`, async () => {
  const {context, page, problems} = await open({width: 340, height: 780}, {full});
  if (!full) await page.click('[data-h=PATH] [data-ch=bl]');
  assert.equal(await page.isVisible('#n-base-bld'), false);
  await page.click('#form [data-k=bl][data-o="Blood taken"]');
  assert.match(await note(page), /PATH: Blood taken\.(\n|$)/);
  await page.fill('#n-base-bld', '  ');
  assert.match(await note(page), /PATH: Blood taken\.(\n|$)/);
  await page.fill('#n-base-bld', 'pathology centre');
  assert.match(await note(page), /PATH: Blood taken and dropped at pathology centre\.(\n|$)/);
  await page.click('#form [data-k=bl][data-o="Unable to obtain blood"]');
  assert.doesNotMatch(await note(page), /dropped/);
  assert.deepEqual(problems, []);
  await context.close();
});

for (const full of [false, true]) test(`pain has one place and two scores, ${full ? 'full' : 'simple'} view`, async () => {
  const {context, page, problems} = await open({width: 340, height: 780}, {full});
  const show = async () => { if (!full && !await page.isVisible('#form [data-h=CNS] [data-k=pain]')) await page.click('#form [data-h=CNS] [data-ch=pain]'); };
  assert.match(await note(page), /Denied pain\./);
  await show();
  assert.equal(await page.isVisible('#form [data-f=pmsc]'), false);
  await page.click('#form [data-h=CNS] [data-k=pain][data-o="Reports pain"]');
  assert.deepEqual(await page.$$eval('#form [data-h=CNS] [data-f]', l => l.filter(e => e.offsetParent).map(e => e.dataset.f).filter(k => /^p/.test(k))), ['pain', 'plocd', 'pscore', 'pmsc']);
  await page.fill('#n-base-plocd', 'R knee');
  assert.match(await note(page), /Reports pain to R knee\.(\n|$)/);
  assert.doesNotMatch(await note(page), /Denied/);
  await page.click('#form [data-k=pmsc][data-o="7"]');
  assert.match(await note(page), /Reports pain to R knee - 7\/10 when mobilising\./);
  await page.click('#form [data-h=CNS] [data-k=pscore][data-o="2"]');
  assert.match(await note(page), /Reports pain to R knee - 2\/10 at rest, 7\/10 when mobilising\./);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 340);
  await show();
  await page.click('#form [data-h=CNS] [data-k=pain][data-o="Denied pain"]');
  assert.doesNotMatch(await note(page), /Reports|knee|mobilising|7\/10/);
  assert.match(await note(page), /Denied pain\./);
  assert.deepEqual(problems, []);
  await context.close();
});

test('drafts from before the pain question changed keep their words', async () => {
  for (const [ver, base, want] of [
    [22, {pain: 'Reports pain', pscore: '6', plocd: 'R knee', x_cns: 'Worse at night'}, 'CNS: Reports pain 6/10 to R knee. Worse at night.'],
    [22, {pain: 'Reports pain', plocd: 'R knee'}, 'CNS: Reports pain to R knee.'],
    [22, {pain: 'Denied pain', sleep: 'Poor sleep'}, 'CNS: Poor sleep. Denied pain.'],
    [23, {pain: 'Reports pain at rest', pscore: '2', plocd: 'R knee', pmob: 'Reports pain when mobilising', pmsc: '7', pmloc: 'R knee'}, 'CNS: Reports pain to R knee - 2/10 at rest, 7/10 when mobilising.'],
    [23, {pain: 'Denied pain at rest', pmob: 'Reports pain when mobilising', pmsc: '7', pmloc: 'L hip'}, 'CNS: Reports pain to L hip - 7/10 when mobilising.'],
    [23, {pain: 'Denied pain at rest', pmob: 'Denied pain when mobilising', sleep: 'Poor sleep'}, 'CNS: Poor sleep. Denied pain.'],
  ]) {
    const {context, page, problems} = await open(undefined, {full: true, draft: {ver, mods: [], v: {base}, d: {}, edit: null}});
    assert.equal((await note(page)).trim(), want);
    if (base.sleep) assert.equal(await page.getAttribute('#form [data-k=pain][data-o="Denied pain"]', 'aria-pressed'), 'true');
    assert.deepEqual(problems, []);
    await context.close();
  }
});

test('catheter findings are written the way the owner asked', async () => {
  const draft = idc => ({ver: 23, mods: ['idc'], v: {base: {}, idc}, d: {}, edit: null});
  for (const [idc, want] of [
    [{ct: 'Suprapubic', sk: ['Clean and intact'], ur: ['Clear yellow'], bagd: '2027-01-01'}, 'SPC in situ. Insertion site - clean and intact. Urine - clear and in yellow colour. Bag last changed on 01/01/2027.'],
    [{ct: 'Indwelling urethral', sk: ['Redness', 'Discharge'], ur: ['Cloudy', 'Sediment'], bagd: '2027-01-01', bagby: 'by family', bagn: '2027-01-08'}, 'IDC in situ. Insertion site - redness and discharge. Urine - cloudy and sediment. Bag last changed on 01/01/2027 by family. Next bag change due 08/01/2027.'],
  ]) {
    const {context, page, problems} = await open(undefined, {full: true, draft: draft(idc)});
    assert.ok((await note(page)).includes(want), await note(page));
    assert.deepEqual(problems, []);
    await context.close();
  }
});

for (const full of [false, true]) test(`adding a section sits at the top and opens on a tap, ${full ? 'full' : 'simple'} view`, async () => {
  const {context, page, problems} = await open({width: 340, height: 780}, {full});
  assert.equal(await page.isVisible('#mods'), false);
  const first = await page.evaluate(() => { const y = id => document.getElementById(id).getBoundingClientRect().top; return [...document.querySelector('.main').children].filter(e => e.offsetHeight).every(e => e.id === 'addons' || e.getBoundingClientRect().top > y('addons')); });
  assert.ok(first);
  assert.ok(await page.$eval('#addons summary', e => e.offsetHeight) >= 44);
  await page.click('#addons summary');
  assert.ok(await page.isVisible('#t-idc'));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 340);
  await page.click('#t-idc');
  assert.ok(await page.isVisible('#form [data-n=idc]'));
  assert.equal(await page.isVisible('#mods'), full);
  assert.match(await page.innerText('#addons .sel'), /導尿管|IDC/);
  assert.deepEqual(problems, []);
  await context.close();
});

const OLD = `CNS: Denied pain at rest, pain 5/10 on movement. Confused at times. Known schizophrenia. Denies suicidal thoughts.
MED: Daughter manages meds via Webster-pak.
MOB: Supervision with 4WF.
SKIN: Wound: Skin tear to R shin. 2 x 1 cm. Primary dressing: Silicone foam.
PLAN
Bloods to be taken next visit.`;
test('previous note: carries over, asks findings again and keeps the old text out of storage', async () => {
  const {context, page, problems} = await open();
  await page.click('#paste summary');
  await page.fill('#ptext', 'Mrs Sample Example. ' + OLD);
  assert.ok(await page.isDisabled('#pgo'));
  await page.click('#pdrop'); await page.click('#pgo');
  const text = await note(page);
  assert.match(text, /MED: Family manages med via Webster-pak/); assert.match(text, /MOB: Supervision with 4WF/); assert.match(text, /SKIN: Skin tear to R shin\./);
  assert.doesNotMatch(text, /pain|Bloods|2 x 1|Silicone|Shower|Home with|Engaged/i);
  assert.equal(await page.inputValue('#ptext'), '');
  assert.match(await page.textContent('#presult .do'), /Bloods to be taken next visit/);
  assert.match(await page.textContent('#plast'), /疼痛/);
  const kept = await page.evaluate(() => JSON.stringify([{...sessionStorage}, {...localStorage}]));
  assert.doesNotMatch(kept, /5\/10|Bloods|Silicone|Sample/);
  // Background is written only after a tap; how the patient was that day is never offered.
  assert.doesNotMatch(text, /schizophrenia|suicidal/);
  assert.match(await page.textContent('#presult .risk'), /Denies suicidal thoughts/);
  assert.equal(await page.locator('.ol.risk [data-keep]').count(), 0);
  await page.click('[data-h=CNS][data-n=base] .ol [data-keep]');
  assert.match(await note(page), /CNS: .*Known schizophrenia\./);
  assert.equal(await page.locator('[data-h=CNS][data-n=base] .ol [data-keep]').count(), 0);
  // Checking a card takes the mark away; a changed answer does too.
  assert.ok(await page.locator('[data-h=MOB][data-n=base] .last').count());
  await page.click('[data-h=MOB][data-n=base] .okb');
  await page.click('[data-h=MOB][data-n=base] .re');
  assert.equal(await page.locator('[data-h=MOB][data-n=base] .last').count(), 0);
  await page.click('#clear');
  assert.ok(await page.isHidden('#presult'));
  assert.match(await note(page), /Denied pain/);
  assert.deepEqual(problems, []);
  await context.close();
});

test('previous note: fits a phone in both views and is translated', async () => {
  for (const full of [false, true]) {
    const {context, page} = await open({width: 340, height: 800}, {full});
    await page.click('#paste summary'); await page.fill('#ptext', OLD); await page.click('#pgo');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    assert.ok(await page.locator('#form .was').count());
    await page.click('#lang [data-lang="1"]');
    assert.doesNotMatch(await page.innerText('#presult'), /[\u3400-\u9fff]/);
    assert.doesNotMatch(await page.innerText('#form'), /[\u3400-\u9fff]/);
    await context.close();
  }
});
