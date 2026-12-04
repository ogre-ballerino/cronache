import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { diceAwards, diceStats } from '../lib/dadi.mjs';

const rolls = (chi, faces) => faces.map((naturale) => ({ chi, naturale }));

describe('diceStats', () => {
  it('needs at least ten rolls', () => {
    assert.equal(diceStats(rolls('Erieth', [20, 1, 5])), null);
  });

  it('sums up each character, luckiest first', () => {
    const stats = diceStats([...rolls('Erieth', [20, 1, 2, 3, 15]), ...rolls('Tariq', [10, 12, 14, 20, 20])]);
    assert.deepEqual(stats, [
      { chi: 'Tariq', tiri: 5, media: 15.2, venti: 2, uno: 0, serieNera: 0 },
      { chi: 'Erieth', tiri: 5, media: 8.2, venti: 1, uno: 1, serieNera: 3 },
    ]);
  });
});

describe('diceAwards', () => {
  it('shares ties and leaves unearned awards empty', () => {
    const stats = [
      { chi: 'Tariq', tiri: 6, media: 12, venti: 1, uno: 0, serieNera: 2 },
      { chi: 'Erieth', tiri: 6, media: 9, venti: 1, uno: 2, serieNera: 2 },
      { chi: 'Artemis', tiri: 2, media: 3, venti: 0, uno: 1, serieNera: 2 },
    ];
    assert.deepEqual(diceAwards(stats), {
      fortunato: { chi: ['Tariq'], valore: 12 },
      maledetto: { chi: ['Erieth'], valore: 9 },
      venti: { chi: ['Tariq', 'Erieth'], valore: 1 },
      uno: { chi: ['Erieth'], valore: 2 },
      serieNera: null,
    });
  });
});
