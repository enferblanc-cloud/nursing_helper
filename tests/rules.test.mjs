// Goes through every combination of wound answers (about 5 million, 20-60 seconds) and checks that unsafe advice never appears.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source = readFileSync(new URL('../public/rules.js', import.meta.url), 'utf8');
const {D, SOL, OUT, recommend} = new Function(source + ';return {D, SOL, OUT, recommend}')();

const TYPES = ['Skin tear', 'Abrasion', 'Pressure injury', 'Venous leg ulcer', 'Arterial ulcer', 'Diabetic foot ulcer', 'Surgical wound', 'Burn', 'Malignant wound', 'Other wound'];
const TISSUE = ['Epithelialising', 'Granulating', 'Slough', 'Wet necrosis', 'Dry eschar', 'Hypergranulation', 'Closed incision'];
const EXUDATE = ['None', 'Low', 'Moderate', 'High'];
const INFECTION = ['No signs', 'Local signs', 'Spreading / systemic'];
const DEPTH = ['Shallow', 'Cavity', 'Base not visible'];
const PERFUSION = ['Not assessed', 'Confirmed adequate', 'Reduced'];
// Asked only for dry eschar. undefined = not answered yet.
const HEEL = ['Yes', 'No', undefined];
const FLAGS = ['Fragile skin', 'Minor bleeding', 'Heavy bleeding', 'Iodine caution', 'Silicone allergy', 'Silver allergy', 'Flaminal allergy', 'Bone / tendon exposed', 'PHMB allergy'];

function* wounds() {
  for (const type of TYPES) for (const tissue of TISSUE) for (const exudate of EXUDATE) for (const infection of INFECTION)
    for (const depth of DEPTH) for (const perfusion of PERFUSION) for (let m = 0; m < 1 << FLAGS.length; m++)
      for (const heel of tissue === 'Dry eschar' ? HEEL : [undefined]) yield {type, tissue, exudate, infection, depth, perfusion, heel, flags: FLAGS.filter((_, i) => m >> i & 1)};
}

// Each check returns true when the advice is wrong.
function problems(w, r) {
  const has = f => w.flags.includes(f), infected = w.infection !== 'No signs', wet = w.exudate === 'Moderate' || w.exudate === 'High';
  const fragile = has('Fragile skin') || w.type === 'Skin tear', joint = has('Bone / tendon exposed'), blind = w.depth === 'Base not visible';
  const p = r.pick.map(x => x.id), s = r.sol, hydro = p.includes('flhydro'), forte = p.includes('flforte'), flaminal = hydro || forte;
  const dryOnly = p.length === 1 && p[0] === 'dry', out = [];
  const no = (wrong, name) => { if (wrong) out.push(name); };
  no(p.includes('hydrocolloid') && (infected || fragile || w.type === 'Diabetic foot ulcer'), 'hydrocolloid on infected, fragile or diabetic foot wound');
  no(p.includes('cadex') && (has('Iodine caution') || w.type === 'Skin tear' || !infected), 'cadexomer iodine');
  no(p.includes('silver') && (has('Silver allergy') || !infected), 'silver');
  no(flaminal && (has('Flaminal allergy') || has('Heavy bleeding') || blind || w.exudate === 'None'), 'Flaminal');
  no(hydro && w.exudate === 'High', 'Flaminal Hydro on high exudate');
  no(forte && !wet, 'Flaminal Forte on low exudate');
  no(flaminal && infected && !r.tips.some(t => t.includes('醫師監督')), 'Flaminal on infection without the doctor reminder');
  no(p.includes('inadine') && (has('Iodine caution') || !infected || w.type === 'Skin tear' || w.depth !== 'Shallow' || joint || wet || /Slough|necrosis|eschar/.test(w.tissue)), 'Inadine');
  no((p.includes('inadine') || p.includes('cadex')) && !r.tips.some(t => t.includes('含碘敷料前')), 'iodine dressing without the iodine questions');
  no(p.includes('inadine') && w.type === 'Burn' && !r.tips.some(t => t.includes('燒燙傷用 Inadine')), 'Inadine on a burn without the doctor reminder');
  no(p.includes('tulle') && (infected || w.depth !== 'Shallow' || w.exudate === 'None' || w.exudate === 'High' || /Slough|necrosis|eschar/.test(w.tissue)), 'paraffin gauze');
  no(p.includes('zinc'), 'zinc paste bandage is never suggested as a wound dressing');
  no(has('Silicone allergy') && (p.includes('silfoam') || p.includes('silcontact') || r.pick.some(q => q.out.cover.includes('silfoam'))), 'silicone allergy');
  no(w.tissue === 'Dry eschar' && (w.perfusion !== 'Confirmed adequate' || w.type === 'Arterial ulcer' || w.type === 'Diabetic foot ulcer' || w.heel !== 'No') && !has('Heavy bleeding') && !dryOnly, 'dry eschar not kept dry');
  no(w.tissue === 'Hypergranulation' && r.pick.some(x => ['film', 'hydrocolloid', 'hydrogel'].includes(x.id) || x.out.cover.includes('film')), 'occlusive or hydrating dressing on hypergranulation');
  no((w.type === 'Arterial ulcer' || w.perfusion === 'Reduced') && (p.includes('film') || p.includes('hydrocolloid')), 'occlusive dressing on poor perfusion');
  no(w.type === 'Surgical wound' && w.depth !== 'Shallow' && !r.stop.some(t => t.includes('000')), 'open deep surgical wound without 000');
  no(w.type === 'Skin tear' && !r.tips.some(t => t.includes('黏合膠條')), 'skin tear without the adhesive strip reminder');
  no(w.type !== 'Skin tear' && w.type !== 'Malignant wound' && w.tissue !== 'Closed incision' && !r.tips.some(t => t.includes('4 週')), 'no reminder to refer a wound that does not heal');
  no(w.tissue === 'Dry eschar' && r.tips.some(t => t.includes('採傷口檢體')), 'advice to wash and swab dry eschar');
  no(w.infection === 'Spreading / systemic' && !r.stop.length, 'spreading infection without a warning');
  no(has('Heavy bleeding') && !r.stop.some(t => t.includes('000')), 'heavy bleeding without 000');
  no(!wet && (p.includes('fibre') || p.includes('alginate') && !has('Minor bleeding')), 'absorbent fibre on a dry wound');
  no(p.some(x => r.avoid.some(a => a[0] === x)), 'dressing both suggested and avoided');
  no(s.includes('prontosan') && (has('PHMB allergy') || joint || blind), 'Prontosan');
  no(s.includes('iodine') && (has('Iodine caution') || !infected || w.type === 'Skin tear' || joint), 'povidone-iodine');
  no(s.includes('microdacyn') && infected, 'Microdacyn');
  no(s.includes('octenilin') && (w.depth !== 'Shallow' || joint), 'Octenilin');
  no(s.includes('water') && (infected || w.depth !== 'Shallow' || joint || w.type === 'Diabetic foot ulcer'), 'potable water');
  no(s.length && (has('Heavy bleeding') || dryOnly), 'washing a wound that must not be washed');
  no(!s.length && !has('Heavy bleeding') && !dryOnly, 'no solution');
  no(s.some(x => r.avoidSol.some(a => a[0] === x)), 'solution both suggested and avoided');
  for (const {id, out: o} of r.pick) {
    const a = [...o.cover, ...o.fix];
    no(!o.cover.length, 'no outer dressing');
    no(!o.self && !o.fix.length, 'nothing to hold the dressing');
    no(a.includes(id), 'same dressing inside and outside');
    no(fragile && (a.includes('tape') || a.includes('foam')), 'adhesive on fragile skin');
    no(a.includes('sheet') && (infected || fragile), 'retention sheet on infected or fragile skin');
    no(a.includes('film') && (infected || fragile || wet), 'film as outer dressing');
    no(a.includes('crepe') && (w.perfusion === 'Reduced' || w.type === 'Arterial ulcer'), 'crepe on poor perfusion');
    no(id === 'hydrogel' && /eschar|necrosis/.test(w.tissue) && (a.includes('foam') || a.includes('silfoam')), 'foam over hydrogel on necrotic tissue');
    no(o.fix[0] === 'crepe' && o.fix.includes('tubular'), 'crepe before tubular bandage');
    no(!wet && a.includes('super'), 'superabsorbent on a dry wound');
    no(wet && a.includes('lowadh'), 'low-adherent pad on a wet wound');
  }
  return out;
}

test('no unsafe advice in any combination', () => {
  const found = {}; let n = 0;
  for (const w of wounds()) {
    n++;
    for (const name of problems(w, recommend(w))) { found[name] ??= {count: 0, first: w}; found[name].count++; }
  }
  assert.equal(n, 4976640);
  assert.deepEqual(found, {});
});

test('every dressing and solution is fully described', () => {
  for (const [id, d] of Object.entries(D)) for (const k of ['n', 'z', 'ex', 'use', 'no', 'wear']) assert.ok(d[k], `${id}.${k}`);
  for (const [id, d] of [...Object.entries(SOL), ...Object.entries(OUT)]) for (const k of ['n', 'z', 'use', 'how', 'no']) assert.ok(d[k], `${id}.${k}`);
});

test('cautions on dressings and bandages', () => {
  assert.match(D.silver.no, /不要用生理食鹽水.*MRI/);
  assert.match(D.super.no, /不可剪開/);
  assert.match(OUT.tubular.no, /Tubigrip/);
  assert.match(OUT.crepe.no, /不要例行使用/);
  const gel = recommend({type: 'Venous leg ulcer', tissue: 'Slough', exudate: 'Low', infection: 'No signs', depth: 'Shallow', perfusion: 'Confirmed adequate'}).pick.find(p => p.id === 'hydrogel');
  assert.ok(gel.out.cover.includes('foam'));
});
