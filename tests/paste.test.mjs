// Reading a previous note. All notes here are made up.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const load = n => readFileSync(new URL('../public/' + n, import.meta.url), 'utf8');
const PASTE = new Function(load('paste.js') + ';return PASTE')();
const read = t => { const r = PASTE.readNote(t), s = {}; for (const x of r.set) s[x.ns + '.' + x.k] = x.v; return {...r, s}; };

test('carries over what seldom changes', () => {
  const {s, un} = read(`CNS: NESB (Italian). Family assists in interpretation.
MED: Indep with med via dosette box packed by family.
MOB: Indep with 4WF.
SKIN: Shower with assistance of Agency PCA x2/7 until 14/1/2027.
Wound: Venous leg ulcer to L lower leg.
CATHETER: IDC in situ. Bag last changed on 30/12/2026.
SOCIAL: Home with wife. No official services.
PLAN
Weekly weight on Tue on own scale.
Next catheter change due 06/03/2027.`);
  assert.deepEqual(un, []);
  assert.deepEqual(s, {'base.nlang': 'Italian', 'base.ncom': ['Family assists in interpretation'], 'base.who': 'Pt', 'base.via': 'dosette box', 'base.pack': 'family', 'base.aid': 'with 4WF', 'base.mob': 'Indep',
    'base.sh': 'Shower with assistance', 'base.shby': 'Agency PCA', 'base.shd': 'x2/7', 'base.omu': '2027-01-14', 'wound.type': 'Venous leg ulcer', 'wound.loc': 'L lower leg', 'idc.ct': 'Indwelling urethral', 'idc.bagd': '2026-12-30',
    'base.home': 'Home with wife', 'base.serv': 'No official services', 'base.wk': 'own scale', 'base.wday': 'Tue', 'idc.nxtc': '2027-03-06'});
});

test('never carries over findings', () => {
  const {s, ref} = read(`Reports pain to R knee - 2/10 at rest, 7/10 when mobilising. BP 142/78. HR 76. SpO2 96% on RA. BGL 7.2. Wt 68.4 kg. BNO day 3. Poor appetite.
Skin tear R forearm 2x1cm, wound bed sloughy, moderate exudate, dressed with silicone foam. Endone 5mg=5tabs left. Recent fall reported.`);
  assert.deepEqual(Object.keys(s), ['wound.type', 'wound.loc']);
  for (const k of ['base.pain', 'base.bp', 'base.hr', 'base.spo2', 'base.bgl', 'base.wt', 'base.bow', 'base.app', 'wound.size', 'wound.tissue', 'wound.exudate', 'wound.prim', 'med.opi', 'base.fall']) assert.ok(ref[k], k);
  assert.match(ref['base.pain'][0], /2\/10 at rest, 7\/10 when mobilising/);
});

test('does not carry over what is over, doubtful or about someone else', () => {
  for (const t of ['IDC removed last week', 'IDC in situ until last week, now removed', 'Previously used 4WF', 'Husband uses 4WF', 'No IDC', 'Not using wheelchair', 'Skin tear to L shin healed', 'Not incontinent of urine', 'Declined hoist']) {
    const r = read(t);
    assert.deepEqual(r.s, {}, t);
    assert.equal(r.un.length, 1, t);
  }
  const r = read('Uses 4WF indoors and wheelchair outdoors');
  assert.deepEqual(r.s, {});
  assert.ok(r.ref['base.aid']);
  assert.deepEqual(read('IDC changed on 31/02/2027').s, {'idc.ct': 'Indwelling urethral'});
});

test('keeps denied symptoms apart from reported ones', () => {
  assert.deepEqual(read('Denies pain. Nil SOB or chest pain. Nil falls. Nil nausea or vomiting. No signs of infection.').ref, {});
  assert.ok(read('Denied pain at rest, pain 5/10 on movement').ref['base.pain']);
  assert.ok(read('Pain 6/10, GP to review please').ref['base.pain']);
});

test('loses nothing: every sentence shows up somewhere', () => {
  const r = read('Cat is unwell. Uses 4WF and sings loudly. Bloods to be taken next visit. Discussed with GP. PLAN: call CNC');
  assert.deepEqual(r.un.map(u => u.left), [['Cat is unwell'], ['and sings loudly']]);
  assert.deepEqual(r.todo, ['Bloods to be taken next visit', 'call CNC']);
  assert.deepEqual(r.skip, ['Discussed with GP']);
});

test('keeps numbered wounds apart', () => {
  const r = read('Wound 1: Skin tear to R shin. Low exudate.\nWound 2: Pressure injury to sacrum. Nil exudate.');
  assert.equal(r.wounds, 2);
  assert.equal(r.s['wound.loc'], 'R shin');
  assert.equal(r.s['wound2.loc'], 'sacrum');
  assert.deepEqual(r.ref, {'wound.exudate': ['Low exudate'], 'wound2.exudate': ['Nil exudate']});
});

test('finds and removes personal details, and leaves clinical words alone', () => {
  const t = 'Mrs Sample Example, DOB 01/02/1940, ph 0400 000 000, 1 Example Street. Wife Jane present. UR 1234567. a@example.com';
  assert.deepEqual(PASTE.findPII(t).map(x => x.kind), ['name', 'dob', 'phone', 'address', 'name', 'id', 'email']);
  const d = PASTE.dropPII(t);
  assert.deepEqual(PASTE.findPII(d), []);
  assert.match(d, /Wife present/);
  for (const ok of ["RN HV completed at pt's home. Wife was present.", 'Pt Denied pain. BP 142/78. HR 76. IDC changed on 12/12/2026. Wt 68.4 kg', 'Pain 6/10 to L knee. Skin tear 2 x 1 cm. Endone 5mg=5tabs left', 'Pt A+O x3. Family assists with meals. Daughter manages meds.']) assert.deepEqual(PASTE.findPII(ok), [], ok);
});

test('every carried answer is an option the form has', () => {
  const app = load('app.js'), src = load('paste.js');
  for (const o of ['with Sara Stedy', 'with hoist', 'with wheelchair', 'with 4WF', 'with 2WF', 'with crutches', 'with SPS', 'with walking stick', 'without aid', 'Bed bound', 'Assist x 2', 'Assist x 1', 'Supervision', 'HCP PCA', 'S@H PCA', 'Agency PCA', 'Skin tear', 'Abrasion', 'Pressure injury', 'Venous leg ulcer', 'Arterial ulcer', 'Diabetic foot ulcer', 'Surgical wound', 'Malignant wound', 'Incontinent of urine', 'Incontinent of faeces', 'Incontinent x 2', 'Conx 2', 'Services in place', 'No official services', 'SW already involved', 'Indep with meal prep', 'Family assists in meal prep', 'Changes pads indep']) assert.ok(app.includes(`'${o} `) && src.includes(o), o);
});
