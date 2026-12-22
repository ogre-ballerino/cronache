import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { campaignDice, diceAwards, diceStats } from '../lib/dadi.mjs';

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

describe('campaignDice', () => {
  const row = (chi, tiri, media, venti, uno, serieNera) => ({ chi, tiri, media, venti, uno, serieNera });
  const sessions = [
    { dadi: { personaggi: [row('Tariq', 10, 12, 2, 0, 1), row('Erieth', 5, 9, 0, 1, 3)] } },
    {},
    { dadi: { personaggi: [row('tariq', 30, 10, 1, 1, 2)] } },
  ];

  it('weighs the average by the number of rolls and keeps the longest streak', () => {
    assert.deepEqual(campaignDice(sessions, (chi) => chi.toLowerCase() === 'tariq'), {
      serate: 2, tiri: 40, media: 10.5, venti: 3, uno: 1, serieNera: 2,
    });
  });

  it('is null for a character without rolls', () => {
    assert.equal(campaignDice(sessions, (chi) => chi === 'Artemis'), null);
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
