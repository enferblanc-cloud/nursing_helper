// The one-page preview (previews/inplace). All notes here are made up.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {B, C} from '../previews/inplace/notes.mjs';
import {score, BL} from '../previews/inplace/score.mjs';
const day = new Date(2027, 0, 2), build = t => BL.build(t, day);
const kept = t => build(t).sections.flatMap(s => s.lines.flat()).filter(x => !x.k).map(x => x.t).join('');
const blanks = t => build(t).sections.flatMap(s => s.lines.flat()).filter(x => x.k && !x.usual);

test('what may change is blanked, or at least underlined, in notes of different styles', () => {
  for (const [n, t] of [...B, ...C]) {
    const q = score(n, t);
    assert.deepEqual(q.missed.filter(m => !m.seen && !m.part).map(m => m.w), [], n);
    assert.ok(q.missed.length <= 2, n);
    assert.deepEqual(q.lost.filter(w => !/^(s|o|p|a|mobility|general|cardiac|elimination|medications?|home|follow|mental|state|skin|social|plan)$/.test(w)), [], n);
  }
});

test('one tap never repeats a measurement', () => {
  for (const t of ['BP 142/78. HR 76. SpO2 96%', 'Reports pain to R knee - 2/10 at rest', 'Wound 4 x 3 cm', 'Endone 5mg = 8 tabs left', 'BNO day 3', 'Next wound dx due on 05/01/2027'])
    for (const b of blanks(t)) assert.ok(!/\d/.test(b.same.replace(/\/10|5mg/g, '')), t + ' -> ' + b.same);
});

test('history, limits and allergies stay as written', () => {
  for (const t of ['Overdose in 2015', 'Previous episodes of self-harm', 'Had two episodes of self-harm as a teenager; paranoia', '1.5L FR', '1.2LFR', 'Call GP if SBP<95', 'Allergic to penicillin', 'Smokes 10-12 daily', 'Chronic reflux', 'Known AF'])
    assert.deepEqual(blanks(t).map(b => b.old), [], t);
  assert.equal(blanks('Denied suicidal thoughts now')[0].k, 'safe');
});

test('a note in the owner\'s format keeps its words and order', () => {
  const t = `RN HV completed at pt's home.\nCNS: NESB (Italian).\nCVS/RESP: PMHx COPD.\nGIT/RENAL: Conx 2.\nMED: Indep with med via Webster-pak.\nMOB: Indep with 4WF.\nSKIN: Shower indep.\nWound: Venous leg ulcer to L lower leg.\nSOCIAL: Home with wife.\nPLAN\nMonitor pain and wound\nWeekly weight on Thu on Service scale`;
  assert.equal(build(t).sections.map(s => (s.h === 'PLAN' ? 'PLAN\n' : s.h ? s.h + ': ' : '') + s.lines.map(l => l.map(x => x.t).join('')).join('\n')).join('\n'), t);
  assert.equal(blanks(t).length, 0);
});

test('missing headings get the usual sentence, marked as not from the old note', () => {
  const s = build('Nil falls').sections;
  assert.deepEqual(s.map(x => x.h), ['', 'CNS', 'CVS/RESP', 'GIT/RENAL', 'MED', 'MOB', 'SKIN', 'SOCIAL', 'PLAN']);
  for (const x of s) assert.equal(!!x.lines[0][0].usual, x.h !== 'MOB');
});
