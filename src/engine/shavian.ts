/**
 * English → Shavian transliteration based on the Read Lexicon.
 */
import type { ShavianDictionary } from './dictionary';
import { addIngSuffix, addPastSuffix, addSibilantSuffix, CONTRACTION_SUFFIXES } from './phonology';
import {
  clawsCandidates,
  compromiseTagger,
  isProperNounTerm,
  type TagMap,
  type Tagger,
} from './posTagger';
import {
  applyReplacements,
  isAllCaps,
  isCapitalized,
  normalizeWord,
  tokenize,
  type Replacement,
  type WordToken,
} from './tokenizer';
import type { TransliterationEngine } from './types';

/** The namer dot that marks proper names in Shavian. */
export const NAMER_DOT = '·';

/** Capitalised words that are not given a namer dot. */
const NOT_NAMES = new Set([
  'i',
  // nationalities and languages
  'american',
  'african',
  'asian',
  'australian',
  'british',
  'canadian',
  'chinese',
  'dutch',
  'english',
  'european',
  'french',
  'german',
  'greek',
  'indian',
  'irish',
  'italian',
  'japanese',
  'latin',
  'polish',
  'russian',
  'scottish',
  'spanish',
  'welsh',
  // religions
  'buddhist',
  'catholic',
  'christian',
  'hindu',
  'jewish',
  'muslim',
  'protestant',
  // days and months
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
]);

/** Weak forms used before "to": "have to" → 𐑣𐑨𐑓 𐑑. */
const BEFORE_TO: Record<string, string> = {
  have: '𐑣𐑨𐑓',
  has: '𐑣𐑨𐑕',
  used: '𐑿𐑕𐑑',
  supposed: '𐑕𐑩𐑐𐑴𐑕𐑑',
};

/** Initials are written with the letter for their usual sound: "G. K." → "𐑜. 𐑒." */
const INITIALS: Record<string, string> = {
  B: '𐑚',
  C: '𐑒',
  D: '𐑛',
  E: '𐑧',
  F: '𐑓',
  G: '𐑜',
  H: '𐑣',
  J: '𐑡',
  K: '𐑒',
  L: '𐑤',
  M: '𐑥',
  N: '𐑯',
  O: '𐑪',
  P: '𐑐',
  Q: '𐑒',
  R: '𐑮',
  S: '𐑕',
  T: '𐑑',
  U: '𐑳',
  V: '𐑝',
  W: '𐑢',
  X: '𐑟',
  Y: '𐑘',
  Z: '𐑟',
};

/** Forms of "have" and "be" that make the next verb a past participle ("has read", "was read"). */
const AUXILIARIES = new Set([
  'have',
  'has',
  'had',
  'having',
  'be',
  'been',
  'being',
  'is',
  'are',
  'was',
  'were',
  'am',
]);
const SKIPPABLE_ADVERBS = new Set(['not', 'never', 'just', 'already', 'also', 'ever', 'always']);

const SENTENCE_END = /[.!?…]['"”’»)\]]*\s+$|\n\s*$/;
const HAS_LATIN_LETTER = /\p{Script=Latin}/u;

interface TokenInfo {
  token: WordToken;
  word: string; // normalised (lower case, straight apostrophes)
  sentenceStart: boolean;
}

export class ShavianEngine implements TransliterationEngine {
  constructor(
    private readonly dict: ShavianDictionary,
    private readonly tagger: Tagger = compromiseTagger
  ) {}

  transliterate(text: string): string {
    return this.transliterateSegments([text])[0]!;
  }

  transliterateSegments(segments: readonly string[]): string[] {
    const passage = segments.join('');
    const tokens = tokenize(segments).filter(t => HAS_LATIN_LETTER.test(t.text));
    if (tokens.length === 0) return [...segments];

    const infos: TokenInfo[] = tokens.map((token, i) => ({
      token,
      word: normalizeWord(token.text),
      sentenceStart: i === 0 || SENTENCE_END.test(passage.slice(tokens[i - 1]!.end, token.start)),
    }));

    const tags = this.needsTagging(infos) ? this.tagger(passage) : new Map();
    const titleCase = looksLikeTitle(infos);
    const replacements: Replacement[] = [];
    let previousWasName = false;

    for (let i = 0; i < infos.length; i++) {
      const info = infos[i]!;
      const { token, word } = info;
      const next = infos[i + 1];
      const gapBefore = i > 0 ? passage.slice(infos[i - 1]!.token.end, token.start) : '';
      const continuesName = previousWasName && /^\.?[ \t\u00a0]+$/.test(gapBefore);

      // Abbreviations written with a dot: "Mr." → "𐑥𐑼."
      const nextChar = passage[token.end];
      const abbreviation = nextChar === '.' ? this.dict.getAbbreviation(`${word}.`) : undefined;
      if (abbreviation && this.sameSegment(segments, token, token.end)) {
        replacements.push({ start: token.start, end: token.end + 1, text: abbreviation });
        previousWasName = false;
        if (next) next.sentenceStart = false;
        continue;
      }

      // Initials: "G K Chesterton", "J. F. Magrath"
      const initial = INITIALS[token.text];
      if (initial && next && isCapitalized(next.token.text)) {
        const gap = passage.slice(token.end, next.token.start);
        if (/^\.?[ \t\u00a0]+$/.test(gap)) {
          const dot = continuesName ? '' : NAMER_DOT;
          replacements.push({
            start: token.start,
            end: token.end,
            text: dot + initial + (gap.startsWith('.') ? '' : '.'),
          });
          previousWasName = true;
          next.sentenceStart = false;
          continue;
        }
      }

      // Acronyms are only used for words written in capitals: "US" vs "us", "WHO" vs "who".
      if (token.text.length > 1 && isAllCaps(token.text)) {
        const acronym = this.dict.getAcronym(word);
        const output = acronym ?? this.lookup(word, clawsCandidates(tags.get(token.start), word));
        if (output) replacements.push({ start: token.start, end: token.end, text: output });
        previousWasName = false;
        continue;
      }

      const term = tags.get(token.start);
      const isName = this.isName(info, term, titleCase);
      const candidates = clawsCandidates(term, word, followsAuxiliary(infos, i));

      let output: string | undefined;
      if (this.isBeforeTo(infos, i, passage, tags)) {
        output = BEFORE_TO[word];
      } else {
        // Names prefer the proper-noun reading: "Reading" (the town) → 𐑮𐑧𐑛𐑦𐑙.
        output = this.lookup(word, isName ? ['NP0', ...candidates] : candidates);
      }

      if (output) {
        const dot = isName && !continuesName ? NAMER_DOT : '';
        replacements.push({ start: token.start, end: token.end, text: dot + output });
      }
      // Unknown capitalised words are usually names too: keep the run going.
      previousWasName = isName || (isCapitalized(token.text) && !output && !info.sentenceStart);
    }

    return applyReplacements(segments, replacements);
  }

  /** Looks up a word, falling back to contractions, compounds and regular inflections. */
  lookup(word: string, tags: readonly string[] = []): string | undefined {
    const direct = this.dict.getForTags(word, tags);
    if (direct) return direct;

    const possessive = word.match(/^(.+)'s$/);
    if (possessive) {
      const base = this.lookup(possessive[1]!);
      return base && addSibilantSuffix(base);
    }
    for (const [suffix, shavian] of Object.entries(CONTRACTION_SUFFIXES)) {
      if (word.endsWith(suffix) && word.length > suffix.length) {
        const base = this.lookup(word.slice(0, -suffix.length));
        if (base) return base + shavian;
      }
    }

    if (word.includes('-')) {
      const parts = word.split('-');
      const converted = parts.map(part => this.lookup(part));
      if (converted.some(Boolean)) {
        return converted.map((c, i) => c ?? parts[i]).join('-');
      }
      return undefined;
    }

    return this.lookupInflection(word);
  }

  private lookupInflection(word: string): string | undefined {
    if (!/^[a-z]+$/.test(word) || word.length < 4) return undefined;
    const find = (stems: string[], tags: readonly string[]) => {
      for (const stem of stems) {
        const found = this.dict.getForTags(stem, tags);
        if (found) return found;
      }
      return undefined;
    };
    const doubled = (stem: string) =>
      stem.length > 2 && stem.at(-1) === stem.at(-2) ? [stem.slice(0, -1)] : [];

    if (word.endsWith('s') && !word.endsWith('ss')) {
      const stems = word.endsWith('ies')
        ? [`${word.slice(0, -3)}y`]
        : /(?:s|x|z|ch|sh)es$/.test(word)
          ? [word.slice(0, -2), word.slice(0, -1)]
          : [word.slice(0, -1)];
      const stem = find(stems, ['NN1', 'VVB', 'VVI']);
      if (stem) return addSibilantSuffix(stem);
    }
    if (word.endsWith('ed')) {
      const base = word.slice(0, -2);
      const stems = word.endsWith('ied')
        ? [`${word.slice(0, -3)}y`]
        : [word.slice(0, -1), base, ...doubled(base)];
      const stem = find(stems, ['VVI', 'VVB']);
      if (stem) return addPastSuffix(stem);
    }
    if (word.endsWith('ing')) {
      const base = word.slice(0, -3);
      const stem = find([base, `${base}e`, ...doubled(base)], ['VVI', 'VVB']);
      if (stem) return addIngSuffix(stem);
    }
    return undefined;
  }

  private isName(info: TokenInfo, term: ReturnType<TagMap['get']>, titleCase: boolean): boolean {
    const { token, word } = info;
    if (!isCapitalized(token.text)) return false;
    const key = nameKey(word);
    if (NOT_NAMES.has(key)) return false;
    if (titleCase) return this.dict.isOnlyName(key);
    if (info.sentenceStart) {
      return this.dict.isOnlyName(key) || (this.dict.isAlsoName(key) && isProperNounTerm(term));
    }
    return true;
  }

  /**
   * "have to", "used to": the weak form applies unless "used" is passive and followed by a verb
   * ("it was used to carry", 𐑿𐑟𐑛) rather than meaning "accustomed" ("she was used to it", 𐑿𐑕𐑑).
   */
  private isBeforeTo(
    infos: readonly TokenInfo[],
    i: number,
    passage: string,
    tags: TagMap
  ): boolean {
    const { token, word } = infos[i]!;
    const next = infos[i + 1];
    if (!BEFORE_TO[word] || next?.word !== 'to') return false;
    if (!/^[ \t\u00a0]+$/.test(passage.slice(token.end, next.token.start))) return false;
    if (word === 'used' && followsAuxiliary(infos, i)) {
      const afterTo = infos[i + 2] && tags.get(infos[i + 2]!.token.start);
      return !(afterTo?.tags.has('Verb') && !afterTo.tags.has('Gerund'));
    }
    return true;
  }

  private needsTagging(infos: readonly TokenInfo[]): boolean {
    return infos.some(
      ({ word, token, sentenceStart }) =>
        this.dict.isHeteronym(word) ||
        word === 'used' ||
        (sentenceStart && isCapitalized(token.text) && this.dict.isAlsoName(nameKey(word)))
    );
  }

  private sameSegment(segments: readonly string[], token: WordToken, offset: number): boolean {
    let end = 0;
    for (let i = 0; i <= token.segment; i++) end += segments[i]!.length;
    return offset < end;
  }
}

function followsAuxiliary(infos: readonly TokenInfo[], index: number): boolean {
  let j = index - 1;
  while (j >= 0 && SKIPPABLE_ADVERBS.has(infos[j]!.word)) j--;
  const previous = infos[j]?.word;
  return !!previous && (AUXILIARIES.has(previous) || previous.endsWith("'ve"));
}

/** The word without a possessive ending, for name lookups. */
function nameKey(word: string): string {
  return word.replace(/'s$/, '');
}

const TITLE_CASE_EXEMPT = new Set([
  'a',
  'an',
  'the',
  'and',
  'or',
  'nor',
  'but',
  'of',
  'in',
  'on',
  'at',
  'to',
  'for',
  'by',
  'with',
  'from',
  'as',
  'vs',
]);

/** Headings in Title Case: every word except short function words is capitalised. */
function looksLikeTitle(infos: readonly TokenInfo[]): boolean {
  const content = infos.filter(i => !TITLE_CASE_EXEMPT.has(i.word));
  return content.length >= 2 && content.every(i => isCapitalized(i.token.text));
}
