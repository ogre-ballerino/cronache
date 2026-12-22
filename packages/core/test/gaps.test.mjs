import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { withGaps } from '../lib/gaps.ts';

const sessions = (...numbers) => numbers.map((numero) => ({ data: { numero } }));
const rows = (list) => withGaps(list).map((row) => ('gap' in row ? row.gap.join('–') : row.session.data.numero));

describe('withGaps', () => {
  it('puts one row where numbers are skipped, newest first', () => {
    assert.deepEqual(rows(sessions(17, 16, 5, 4, 2)), [17, 16, '6–15', 5, 4, '3–3', 2]);
  });

  it('leaves an unbroken list alone, wherever it starts', () => {
    assert.deepEqual(rows(sessions(10, 9, 8)), [10, 9, 8]);
    assert.deepEqual(rows([]), []);
  });
});
