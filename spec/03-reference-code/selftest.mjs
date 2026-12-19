// Quick self-test of the reference modules: `node selftest.mjs`
import assert from 'node:assert/strict';
import { generateSessionOrder, validateSessionOrder, parseSessionKey } from './session-order.js';
import { blankOut, isAnswerCorrect, toPlainText } from './markup.js';
import { paginateMascotText } from './mascot-paging.js';
import { evaluateRubricResult } from './gemini-grading.js';

const example = '1st_Unit01, 1st_Unit02, 1st_Unit03, 2nd_Unit01, 2nd_Unit02, 2nd_Unit03, 1st_Unit04, 1st_Unit05, 3rd_Unit01, 2nd_Unit04, 2nd_Unit05, 3rd_Unit02, 3rd_Unit03, 3rd_Unit04, 1st_Unit06, 3rd_Unit05, 1st_Unit07, 2nd_Unit06, 4th_Unit01, 2nd_Unit07, 1st_Unit08, 3rd_Unit06, 4th_Unit02, 2nd_Unit08, 3rd_Unit07, 4th_Unit03, 4th_Unit04, 4th_Unit05, 3rd_Unit08, 4th_Unit06, 4th_Unit07, 1st_Unit09, 1st_Unit10, 2nd_Unit09, 2nd_Unit10, 1st_Unit11, 4th_Unit08, 1st_Unit12, 2nd_Unit11, 2nd_Unit12, 3rd_Unit09, 3rd_Unit10, 3rd_Unit11, 3rd_Unit12, 1st_Unit13, 1st_Unit14, 1st_Unit15, 2nd_Unit13, 2nd_Unit14, 2nd_Unit15, 4th_Unit09, 3rd_Unit13, 3rd_Unit14, 3rd_Unit15, 4th_Unit10, 4th_Unit11, 4th_Unit12, 4th_Unit13, 4th_Unit14, 4th_Unit15'.split(', ').map(parseSessionKey);
assert.equal(validateSessionOrder(example, 15), true, 'product-owner example must be valid');
for (let s = 1; s <= 50; s++) {
  const r = generateSessionOrder(15, { seed: s });
  assert.ok(r && validateSessionOrder(r.order, 15), `seed ${s}`);
  assert.equal(r.order[0].key, '1st_Unit01');
}
const ex = 'I [[g|used to|use]] [[w|commute|commute]] by motorbike.';
assert.equal(toPlainText(ex), 'I used to commute by motorbike.');
assert.equal(blankOut(ex, 'w').prompt, 'I used to _____ by motorbike.');
assert.equal(isAnswerCorrect('  Wind DOWN! ', 'wind down'), true);
assert.equal(paginateMascotText({ text: 'Short.' }).length, 1);
assert.deepEqual(paginateMascotText({ text: 'x', pages: ['a', 'b'] }), ['a', 'b']);
const rubric = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }, { id: 'e' }];
assert.equal(evaluateRubricResult({ rubric: rubric.slice(0, 3).map(r => ({ id: r.id, passed: true })) }, rubric).good, true);
assert.equal(evaluateRubricResult({ rubric: rubric.slice(0, 2).map(r => ({ id: r.id, passed: true })) }, rubric).good, false);
console.log('All reference self-tests passed.');
