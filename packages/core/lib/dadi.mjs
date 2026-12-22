// A session's d20 rolls (from scripts/foundry.mjs) summed up per character,
// and the awards the old n8n dice bot handed out. Only natural
// faces count, so modifiers don't matter.

const MIN_ROLLS = 10;
const MIN_ROLLS_FOR_AVERAGE = 5;
const LOW_FACE = 5;
const MIN_LOW_STREAK = 3;

/**
 * @param {{ chi: string, naturale: number }[]} rolls in the order they were rolled
 * @returns {{ chi: string, tiri: number, media: number, venti: number, uno: number, serieNera: number }[] | null}
 *   null when there are too few rolls to call it a session
 */
export function diceStats(rolls) {
  if (rolls.length < MIN_ROLLS) return null;
  const byCharacter = new Map();
  for (const { chi, naturale } of rolls) {
    const s = byCharacter.get(chi) ?? { chi, tiri: 0, somma: 0, venti: 0, uno: 0, serie: 0, serieNera: 0 };
    s.tiri += 1;
    s.somma += naturale;
    if (naturale === 20) s.venti += 1;
    if (naturale === 1) s.uno += 1;
    s.serie = naturale <= LOW_FACE ? s.serie + 1 : 0;
    s.serieNera = Math.max(s.serieNera, s.serie);
    byCharacter.set(chi, s);
  }
  return [...byCharacter.values()]
    .map(({ chi, tiri, somma, venti, uno, serieNera }) => ({ chi, tiri, media: Math.round((somma / tiri) * 10) / 10, venti, uno, serieNera }))
    .sort((a, b) => b.media - a.media);
}

/**
 * One character's rolls over every session that has them.
 * @param {{ dadi?: { personaggi: NonNullable<ReturnType<typeof diceStats>> } }[]} sessions
 * @param {(chi: string) => boolean} isCharacter
 */
export function campaignDice(sessions, isCharacter) {
  const rows = sessions.flatMap(({ dadi }) => dadi?.personaggi.filter(({ chi }) => isCharacter(chi)) ?? []);
  if (!rows.length) return null;
  const total = (value) => rows.reduce((sum, row) => sum + value(row), 0);
  const tiri = total((r) => r.tiri);
  return {
    serate: rows.length,
    tiri,
    media: Math.round((total((r) => r.media * r.tiri) / tiri) * 10) / 10,
    venti: total((r) => r.venti),
    uno: total((r) => r.uno),
    serieNera: Math.max(...rows.map((r) => r.serieNera)),
  };
}

// Ties share an award; one nobody earned (no nat 20s, no streak of 3) is null.
function award(candidates, value, { lowest = false, minimum = 1 } = {}) {
  if (!candidates.length) return null;
  const values = candidates.map(value);
  const best = lowest ? Math.min(...values) : Math.max(...values);
  if (!lowest && best < minimum) return null;
  return { chi: candidates.filter((c) => value(c) === best).map((c) => c.chi), valore: best };
}

/** @param {NonNullable<ReturnType<typeof diceStats>>} stats */
export function diceAwards(stats) {
  const regulars = stats.filter((s) => s.tiri >= MIN_ROLLS_FOR_AVERAGE);
  const averages = regulars.length >= 2;
  return {
    fortunato: averages ? award(regulars, (s) => s.media) : null,
    maledetto: averages ? award(regulars, (s) => s.media, { lowest: true }) : null,
    venti: award(stats, (s) => s.venti),
    uno: award(stats, (s) => s.uno),
    serieNera: award(stats, (s) => s.serieNera, { minimum: MIN_LOW_STREAK }),
  };
}

const decimal = (n) => String(n).replace('.', ',');

const AWARDS = [
  ['fortunato', 'Il più fortunato', (v) => `media ${decimal(v)}`],
  ['maledetto', 'Il più maledetto', (v) => `media ${decimal(v)}`],
  ['venti', 'Più 20 naturali', (v) => String(v)],
  ['uno', 'Più 1 naturali', (v) => String(v)],
  ['serieNera', 'La serie nera', (v) => `${v} tiri da 5 in giù di fila`],
];

/**
 * The awards as players read them, on the site and on Discord.
 * @param {NonNullable<ReturnType<typeof diceStats>>} stats
 * @returns {{ titolo: string, chi: string[], valore: string }[]}
 */
export function awardList(stats) {
  const awards = diceAwards(stats);
  return AWARDS.flatMap(([key, titolo, format]) => (awards[key] ? [{ titolo, chi: awards[key].chi, valore: format(awards[key].valore) }] : []));
}
