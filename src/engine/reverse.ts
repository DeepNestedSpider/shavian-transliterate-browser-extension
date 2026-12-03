/**
 * Shavian → English (Latin alphabet) transliteration.
 *
 * Shavian spells by sound, so homophones cannot be told apart; the most frequent English word
 * with that spelling is used.
 */
import type { ShavianDictionary } from './dictionary';
import { NAMER_DOT } from './shavian';
import { SpellingIndex } from './spelling';
import { applyReplacements, tokenize, type Replacement } from './tokenizer';
import type { TransliterationEngine } from './types';

const SHAVIAN_WORD = /[·⸰]?[\u{10450}-\u{1047F}]+(?:-[\u{10450}-\u{1047F}]+)*/gu;
const SENTENCE_END = /[.!?…]['"”’»›)\]]*\s+$|\n\s*$/;
const QUOTES: Record<string, string> = { '‹': '“', '›': '”' };

/** Initials are written with the letter for their usual sound: "·𐑜. 𐑒." is "G. K." */
const INITIALS: Record<string, string> = {
  '𐑚': 'B',
  '𐑛': 'D',
  '𐑧': 'E',
  '𐑓': 'F',
  '𐑜': 'G',
  '𐑣': 'H',
  '𐑡': 'J',
  '𐑒': 'K',
  '𐑤': 'L',
  '𐑥': 'M',
  '𐑯': 'N',
  '𐑪': 'O',
  '𐑐': 'P',
  '𐑮': 'R',
  '𐑕': 'S',
  '𐑑': 'T',
  '𐑳': 'U',
  '𐑝': 'V',
  '𐑢': 'W',
  '𐑘': 'Y',
  '𐑟': 'Z',
};

export class ReverseEngine implements TransliterationEngine {
  private spellingIndex: SpellingIndex | null = null;

  constructor(private readonly dict: ShavianDictionary) {}

  transliterate(text: string): string {
    return this.transliterateSegments([text])[0]!;
  }

  transliterateSegments(segments: readonly string[]): string[] {
    const passage = segments.join('');
    const tokens = tokenize(segments, SHAVIAN_WORD);
    const replacements: Replacement[] = [];

    let inName = false;
    tokens.forEach((token, i) => {
      const gap = i > 0 ? passage.slice(tokens[i - 1]!.end, token.start) : '';
      const dotted = token.text.startsWith(NAMER_DOT);
      const shavian = token.text.replace(/^[·⸰]/, '');
      // Only the first word of a name is dotted: ·𐑚𐑻𐑯𐑼𐑛 𐑖𐑷 is "Bernard Shaw".
      const afterName = inName && /^\.?[ \t\u00a0]+$/.test(gap);

      const initial = (dotted || afterName) && passage[token.end] === '.' && INITIALS[shavian];
      const nameWord = !dotted && afterName ? this.lookupNameContinuation(shavian) : undefined;
      const english = initial || nameWord || this.lookup(shavian, dotted);
      inName = dotted || !!initial || nameWord !== undefined;
      if (!english) return;

      const sentenceStart =
        i === 0 ? /^\s*['"“‘‹(]*$/.test(passage.slice(0, token.start)) : SENTENCE_END.test(gap);
      const text = inName || sentenceStart || english === 'i' ? capitalize(english) : english;
      replacements.push({ start: token.start, end: token.end, text });
    });

    // Shavian angle quotes back to English quotation marks.
    for (const match of passage.matchAll(/[‹›]/g)) {
      replacements.push({ start: match.index!, end: match.index! + 1, text: QUOTES[match[0]]! });
    }

    return applyReplacements(segments, replacements);
  }

  /** `isName`: the word carries a namer dot, so a final 𐑟/𐑕 is a possessive. */
  private lookup(shavian: string, isName = false): string | undefined {
    const exact = (spelling: string) => this.dict.lookupReverse(spelling);
    const loose = (spelling: string) => this.spellings().find(spelling);
    return (
      exact(shavian) ??
      this.lookupCompound(shavian) ??
      withEnding(shavian, exact, isName) ??
      loose(shavian) ??
      withEnding(shavian, loose, isName)
    );
  }

  /**
   * A word after a dotted name, if it continues the name: it must be listed only as a name
   * (𐑖𐑷 "Shaw", 𐑖𐑷𐑟 "Shaw's"). Common words end the name, so "·𐑡𐑪𐑯 𐑮𐑧𐑛" is "John read".
   */
  private lookupNameContinuation(shavian: string): string | undefined {
    const isListedName = (english: string | undefined) => !!english && /^\p{Lu}/u.test(english);
    const exact = this.dict.lookupReverse(shavian);
    if (isListedName(exact)) return exact;
    const base = shavian.replace(/[𐑟𐑕]$/u, '');
    const baseName = base !== shavian ? this.dict.lookupReverse(base) : undefined;
    return isListedName(baseName) ? `${baseName}'s` : undefined;
  }

  private lookupCompound(shavian: string): string | undefined {
    if (!shavian.includes('-')) return undefined;
    const parts = shavian.split('-');
    const converted = parts.map(part => this.lookup(part));
    return converted.some(Boolean) ? converted.map((c, i) => c ?? parts[i]).join('-') : undefined;
  }

  private spellings(): SpellingIndex {
    this.spellingIndex ??= new SpellingIndex(this.dict.reverseEntries());
    return this.spellingIndex;
  }
}

/** Shavian endings and how they are spelled in English. */
const ENDINGS: Array<[shavian: RegExp, english: (base: string, isName: boolean) => string]> = [
  [/(?:𐑩𐑟|𐑦𐑟|𐑟|𐑕)$/u, sibilantEnding],
  [/(?:𐑩𐑛|𐑦𐑛|𐑛|𐑑)$/u, base => (/e$/.test(base) ? `${base}d` : `${yToI(base)}ed`)],
  [/𐑦𐑙$/u, base => `${/[^e]e$/.test(base) ? base.slice(0, -1) : base}ing`],
  [/𐑤𐑦$/u, base => `${base}ly`],
];

/** Tries the word without a regular ending (possessive, plural, -ed, -ing, -ly). */
function withEnding(
  shavian: string,
  find: (spelling: string) => string | undefined,
  isName: boolean
): string | undefined {
  for (const [ending, spell] of ENDINGS) {
    const base = shavian.replace(ending, '');
    if (base === shavian || [...base].length < 2) continue;
    const english = find(base);
    if (english && /^\p{L}+$/u.test(english)) return spell(english, isName);
  }
  return undefined;
}

/** Names take a possessive ("Shaw's"); other words a plural or third-person -s. */
function sibilantEnding(base: string, isName: boolean): string {
  if (isName || /^\p{Lu}/u.test(base)) return `${base}'s`;
  if (/(?:s|x|z|ch|sh)$/.test(base)) return `${base}es`;
  return /[^aeiou]y$/.test(base) ? `${base.slice(0, -1)}ies` : `${base}s`;
}

function yToI(word: string): string {
  return /[^aeiou]y$/.test(word) ? `${word.slice(0, -1)}i` : word;
}

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}
