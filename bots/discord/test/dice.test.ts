import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { awards, nextMorning } from '../src/dice.ts';

const bot = {
  announcement: '🦇',
  readMore: 'Leggi il diario',
  color: 0x6b4f2a,
  dice: { title: '🔮 Madama Eva legge i dadi', footer: 'Madama Eva' },
  latest: {
    url: 'https://strahd.ogreballerino.com/diario/sessione-16/',
    title: 'I cavalieri del drago',
    label: 'Sessione XVI',
    date: '25 novembre 2026',
    excerpt: '',
    image: '',
    dice: {
      speech: 'Le carte non mentono.',
      awards: [{ title: 'Il più fortunato', who: ['Don Matteor'], value: 'media 11,5' }],
      players: [{ name: 'Don Matteor', rolls: 21, average: 11.5, nat20: 0, nat1: 0 }],
    },
  },
};

describe('nextMorning', () => {
  it('is 10:00 local time the next day, in summer and winter', () => {
    assert.equal(nextMorning(Date.UTC(2026, 11, 4, 22, 30), 'Europe/London'), Date.UTC(2026, 11, 5, 10, 0));
    assert.equal(nextMorning(Date.UTC(2026, 6, 1, 8, 0), 'Europe/London'), Date.UTC(2026, 6, 2, 9, 0));
  });
});

describe('awards', () => {
  it('lists the awards and every character, in the campaign voice', () => {
    const [embed] = awards(bot)!.embeds;
    assert.equal(embed.title, '🔮 Madama Eva legge i dadi');
    assert.equal(embed.description, 'Le carte non mentono.');
    assert.deepEqual(embed.fields[0], { name: 'Il più fortunato', value: 'Don Matteor (media 11,5)' });
    assert.equal(embed.fields[1].value, '**Don Matteor**: 21 tiri, media 11,5, 20 ×0, 1 ×0');
    assert.equal(embed.footer.text, 'Madama Eva · Sessione XVI');
  });

  it('posts nothing for a campaign or a session without dice', () => {
    assert.equal(awards({ ...bot, dice: undefined }), null);
    assert.equal(awards({ ...bot, latest: { ...bot.latest, dice: undefined } }), null);
  });
});
