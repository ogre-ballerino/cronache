import type { Bot } from './bot.ts';
import { toInstant, wallClock } from './dates.ts';

// The awards go out at 10:00 the day after the session's journal is published.
export function nextMorning(now: number, timezone: string): number {
  const today = wallClock(now, timezone);
  const tomorrow = new Date(Date.UTC(today.y, today.m - 1, today.d + 1));
  return toInstant({ y: tomorrow.getUTCFullYear(), m: tomorrow.getUTCMonth() + 1, d: tomorrow.getUTCDate() }, { h: 10, mi: 0 }, timezone);
}

const decimal = (n: number) => String(n).replace('.', ',');

// The latest session's dice awards, in the campaign's voice. Null when the campaign or the session has none.
export function awards(bot: Bot) {
  const latest = bot.latest;
  if (!bot.dice || !latest?.dice) return null;
  const { speech, awards, players } = latest.dice;
  const table = players.map((p) => `**${p.name}**: ${p.rolls} tiri, media ${decimal(p.average)}, 20 ×${p.nat20}, 1 ×${p.nat1}`).join('\n');
  return {
    embeds: [
      {
        title: bot.dice.title,
        url: latest.url,
        ...(speech ? { description: speech } : {}),
        color: bot.color,
        fields: [...awards.map((a) => ({ name: a.title, value: `${a.who.join(', ')} (${a.value})` })), { name: 'Tutti i tiri', value: table }],
        footer: { text: `${bot.dice.footer} · ${latest.label}` },
      },
    ],
  };
}
