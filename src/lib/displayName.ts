const MIN_LENGTH = 2;
const MAX_LENGTH = 20;

/** Ergebnis der Prüfung eines Anzeigenamens; `name` ist immer die bereinigte Fassung. */
export type DisplayNameCheck = { ok: boolean; name: string };

/**
 * Prüft einen Anzeigenamen (Issue #3, F4): Leerzeichen am Rand fallen weg, danach 2–20 Zeichen.
 * Gezählt wird, was man als ein Zeichen sieht, damit ein Emoji wie ⛷️ als eines zählt, obwohl es intern aus mehreren besteht.
 */
export function checkDisplayName(input: string): DisplayNameCheck {
  const name = input.trim();
  const length = [...new Intl.Segmenter('de', { granularity: 'grapheme' }).segment(name)].length;
  return { ok: length >= MIN_LENGTH && length <= MAX_LENGTH, name };
}
