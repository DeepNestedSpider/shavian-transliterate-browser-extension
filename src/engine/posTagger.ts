/**
 * Context-aware part-of-speech tagging with compromise, mapped onto the CLAWS tags used by ReadLex.
 */
import nlp from 'compromise/two';

export interface TermTags {
  /** compromise tags, e.g. ['Verb', 'PastTense'] */
  tags: ReadonlySet<string>;
}

/** Tags for each term of a passage, keyed by the term's start offset. */
export type TagMap = Map<number, TermTags>;

export type Tagger = (text: string) => TagMap;

interface CompromiseTerm {
  tags: string[];
  offset: { start: number; length: number };
}

export const compromiseTagger: Tagger = text => {
  const result: TagMap = new Map();
  const sentences = nlp(text).json({ offset: true, terms: { offset: true } }) as Array<{
    terms: CompromiseTerm[];
  }>;
  for (const sentence of sentences) {
    for (const term of sentence.terms) {
      // Contractions are split into an extra empty term at the same position; keep the first.
      if (!result.has(term.offset.start)) {
        result.set(term.offset.start, { tags: new Set(term.tags) });
      }
    }
  }
  return result;
};

const VERB_PRESENT = ['VVB', 'VVI', 'VBB', 'VBI', 'VDB', 'VDI', 'VHB', 'VHI'];
const VERB_3SG = ['VVZ', 'VBZ', 'VDZ', 'VHZ'];
const VERB_PAST = ['VVD', 'VBD', 'VDD', 'VHD'];
const VERB_PARTICIPLE = ['VVN', 'VBN', 'VDN', 'VHN'];
const VERB_GERUND = ['VVG', 'VBG', 'VDG', 'VHG'];

/**
 * Candidate CLAWS tags for a word, most likely first.
 * `afterAuxiliary` is set when the word follows a form of "have" or "be" ("has read", "was read").
 */
export function clawsCandidates(
  term: TermTags | undefined,
  word: string,
  afterAuxiliary = false
): string[] {
  if (!term) return [];
  const t = term.tags;

  if (t.has('Verb')) {
    if (afterAuxiliary && !t.has('Gerund')) return [...VERB_PARTICIPLE, ...VERB_PAST, 'AJ0'];
    if (t.has('Modal')) return ['VM0'];
    if (t.has('Gerund')) return [...VERB_GERUND, 'NN1', 'AJ0'];
    if (t.has('PastTense')) {
      return t.has('Participle') || t.has('Passive')
        ? [...VERB_PARTICIPLE, ...VERB_PAST, 'AJ0']
        : [...VERB_PAST, ...VERB_PARTICIPLE, 'AJ0'];
    }
    if (t.has('Participle')) return [...VERB_PARTICIPLE, ...VERB_PAST, 'AJ0'];
    if (t.has('Infinitive') || t.has('Imperative')) return [...VERB_PRESENT, ...VERB_3SG];
    if (t.has('PresentTense')) {
      return /s$/i.test(word) ? [...VERB_3SG, ...VERB_PRESENT] : [...VERB_PRESENT, ...VERB_3SG];
    }
    return [...VERB_PRESENT, ...VERB_3SG, ...VERB_PAST, ...VERB_PARTICIPLE];
  }
  if (t.has('Pronoun')) return ['PNP', 'PNI', 'PNQ', 'PNX'];
  if (t.has('Noun') || t.has('Date')) {
    const nouns = t.has('Plural') ? ['NN2', 'NN0', 'NN1'] : ['NN1', 'NN0', 'NN2'];
    // Proper adjectives ("the Polish team") are often tagged as proper nouns.
    if (t.has('ProperNoun')) return ['NP0', 'AJ0', ...nouns];
    // Straight after "have"/"be" a "noun" is a participle compromise missed ("had wound").
    return afterAuxiliary ? ['VVN', ...nouns] : nouns;
  }
  if (t.has('Adjective')) {
    // "was wound" (from wind) is a participle used as an adjective.
    if (afterAuxiliary) return ['VVN', 'AJ0', 'AJC', 'AJS'];
    if (t.has('Comparative')) return ['AJC', 'AJ0'];
    if (t.has('Superlative')) return ['AJS', 'AJ0'];
    return ['AJ0', 'AJC', 'AJS'];
  }
  if (t.has('Adverb')) return ['AV0', 'AVP', 'AVQ'];
  if (t.has('Preposition')) return ['PRP', 'PRF', 'AVP'];
  if (t.has('Conjunction')) return ['CJC', 'CJS', 'CJT'];
  if (t.has('Determiner')) return ['AT0', 'DT0', 'DPS', 'DTQ'];
  if (t.has('Value')) return ['CRD', 'ORD'];
  return [];
}

export function isProperNounTerm(term: TermTags | undefined): boolean {
  return (
    !!term && (term.tags.has('ProperNoun') || term.tags.has('Month') || term.tags.has('WeekDay'))
  );
}
