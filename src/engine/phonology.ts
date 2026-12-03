/**
 * Pronunciation-aware Shavian suffixes for words that are not in the dictionary.
 */

const SIBILANTS = new Set(['𐑕', '𐑟', '𐑖', '𐑠', '𐑗', '𐑡']);
const VOICELESS = new Set(['𐑐', '𐑑', '𐑒', '𐑓', '𐑔', '𐑕', '𐑖', '𐑗']);

function lastLetter(shavian: string): string {
  const letters = [...shavian];
  return letters[letters.length - 1] ?? '';
}

/** Plural, third person -s and possessive 's: cats 𐑕, dogs 𐑟, horses 𐑩𐑟. */
export function addSibilantSuffix(stem: string): string {
  const last = lastLetter(stem);
  if (SIBILANTS.has(last)) return `${stem}𐑩𐑟`;
  if (VOICELESS.has(last)) return `${stem}𐑕`;
  return `${stem}𐑟`;
}

/** Past tense -ed: walked 𐑑, loved 𐑛, wanted 𐑩𐑛. */
export function addPastSuffix(stem: string): string {
  const last = lastLetter(stem);
  if (last === '𐑑' || last === '𐑛') return `${stem}𐑩𐑛`;
  if (VOICELESS.has(last)) return `${stem}𐑑`;
  return `${stem}𐑛`;
}

export function addIngSuffix(stem: string): string {
  return `${stem}𐑦𐑙`;
}

/** Contractions attached to a word that is not itself listed (e.g. "Shaw'll"). */
export const CONTRACTION_SUFFIXES: Record<string, string> = {
  "n't": '𐑯𐑑',
  "'re": '𐑼',
  "'ve": '𐑝',
  "'ll": '𐑤',
  "'d": '𐑛',
  "'m": '𐑥',
};
