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
  // While default answers are unconfirmed, the confirm-and-copy button replaces the copy button.
  await page.click(await page.isVisible('#chkok') ? '#chkok' : '#copy');
  await page.waitForSelector('#toast:not([hidden])');
}

test('stays private: noindex, own files only, no script or policy errors', async () => {
  const {context, page, problems, hosts, response} = await open();
  assert.match(response.headers()['x-robots-tag'] || '', /noindex/);
  assert.match(response.headers()['content-security-policy'] || '', /connect-src 'none'/);
  assert.equal(await page.getAttribute('meta[name=robots]', 'content'), 'noindex,nofollow');
  for (const tab of ['dressing', 'library', 'note']) { await page.click(`nav a[href="#${tab}"]`); assert.ok(await page.isVisible('.beta'), tab); }
  assert.deepEqual([...hosts], [new URL(base).host]);
  assert.deepEqual(problems, []);
  await context.close();
});

test('uses the bundled fonts', async () => {
  const {context, page} = await open();
  const loaded = await page.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/["']/g, '')));
  for (const f of ['Red Hat Display', 'Red Hat Text', 'Noto Sans TC']) assert.ok(loaded.includes(f), f);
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

test('simple view copies only after every card is checked, and leaves normal findings out', async () => {
  const {context, page, problems} = await open();
  assert.ok(await page.isVisible('body.simple'));
  await page.evaluate(() => navigator.clipboard.writeText('nothing yet'));
  assert.equal(await page.locator('#bar [data-copy]').count(), 0);
  if (await page.isVisible('#chkok')) await page.click('#chkok');
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'nothing yet');
  await checkAll(page);
  await page.click('#bar [data-copy]');
  await page.waitForFunction(async () => (await navigator.clipboard.readText()).includes('CNS:'));
  const text = await note(page);
  assert.match(text, /CVS\/RESP: Nil issues noted\./);
  assert.match(text, /Conx 2/); assert.match(text, /D\+I/);
  assert.match(text, /Weekly weight on Thu on Service scale/);
  assert.doesNotMatch(text, /Nil SOB|Nil chest pain|Nil nausea|Nil urinary|Denied pain|Nil recent falls/);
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

test('an added section must be checked before copying', async () => {
  const {context, page} = await open();
  await page.click('#t-wound');
  for (const h of ['', 'CNS', 'CVS/RESP', 'GIT/RENAL', 'MED', 'MOB', 'SKIN', 'SOCIAL', 'PATH', 'PLAN']) await page.click(`${card(h)} .okb`);
  assert.equal(await page.isVisible('#copy'), false);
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
  await page.click('#t-wound');
  assert.equal(await page.getAttribute('html', 'translate'), 'no');
  assert.equal(await page.$eval('#out', e => e.spellcheck), false);
  assert.deepEqual(await page.$$eval('input:not([type=date]):not([type=time]), textarea', a => a.filter(e => e.autocomplete !== 'off' || e.spellcheck).map(e => e.id)), []);
  await context.close();
});
