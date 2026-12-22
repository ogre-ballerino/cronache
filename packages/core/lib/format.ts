const numerals: [number, string][] = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'],
  [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
  [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
];

export function toRoman(n: number): string {
  let out = '';
  for (const [value, symbol] of numerals) {
    while (n >= value) {
      out += symbol;
      n -= value;
    }
  }
  return out;
}

/** "VI–XV", or just "VI" when it's a single number. */
export function romanSpan(from: number, to: number): string {
  return from === to ? toRoman(from) : `${toRoman(from)}–${toRoman(to)}`;
}

export function longDate(d: Date): string {
  return d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function seasonTitle(
  stagione: number,
  config: { labels: { season: string }; seasons: Record<number, string> }
): string {
  return config.seasons[stagione] ?? `${config.labels.season} ${toRoman(stagione)}`;
}
