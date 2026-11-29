import { WIKILINK_RE } from './wikilinks.mjs';

export const TIPI_FILI = ['mistero', 'minaccia', 'debito', 'promessa', 'incarico'];

/**
 * The latest session a thread's body links to, or the one that opened it.
 * @param {string} body
 * @param {number} opened
 * @param {(target: string) => number | undefined} sessionNumber
 */
export function lastChapter(body, opened, sessionNumber) {
  const linked = [...body.matchAll(WIKILINK_RE)].map((m) => sessionNumber(m[1]) ?? 0);
  return Math.max(opened, ...linked);
}

/** "Capitolo III–IX", or just "Capitolo III" when it never moved on. */
export function chapterSpan(label, from, to, roman) {
  return from === to ? `${label} ${roman(from)}` : `${label} ${roman(from)}–${roman(to)}`;
}
