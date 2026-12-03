/**
 * Runtime view of the generated ReadLex data (see scripts/generate-dictionary.ts).
 */

export type Dialect = 'rrp' | 'genam';

/** Shape of data/generated/shavian-<dialect>.json */
export interface ShavianData {
  dialect: Dialect;
  /** word → default Shavian spelling, most frequent words first */
  words: Record<string, string>;
  /** words whose spelling depends on part of speech: word → CLAWS tag → Shavian */
  heteronyms: Record<string, Record<string, string>>;
  /** words that only occur as proper names */
  names: string[];
  /** words that occur both as proper names and as common words */
  nameAlso: string[];
  /** initialisms, used only for ALL-CAPS source words (e.g. US, WHO) */
  acronyms: Record<string, string>;
  /** abbreviations written with a trailing dot (e.g. mr., dr.) */
  abbreviations: Record<string, string>;
}

export class ShavianDictionary {
  private readonly words: Map<string, string>;
  private readonly heteronyms: Map<string, Record<string, string>>;
  private readonly names: Set<string>;
  private readonly nameAlso: Set<string>;
  private readonly acronyms: Map<string, string>;
  private readonly abbreviations: Map<string, string>;
  private reverse: Map<string, string> | null = null;

  constructor(data: ShavianData) {
    this.words = new Map(Object.entries(data.words));
    this.heteronyms = new Map(Object.entries(data.heteronyms));
    this.names = new Set(data.names);
    this.nameAlso = new Set(data.nameAlso);
    this.acronyms = new Map(Object.entries(data.acronyms));
    this.abbreviations = new Map(Object.entries(data.abbreviations));
  }

  /** Default spelling of a (lower-case) word. */
  get(word: string): string | undefined {
    return this.words.get(word);
  }

  has(word: string): boolean {
    return this.words.has(word);
  }

  /**
   * Spelling for a word given candidate CLAWS tags in order of preference.
   * Falls back to the default spelling when no tag matches.
   */
  getForTags(word: string, tags: readonly string[]): string | undefined {
    const forms = this.heteronyms.get(word);
    if (forms) {
      for (const tag of tags) {
        const form = forms[tag];
        if (form) return form;
      }
    }
    return this.words.get(word);
  }

  isHeteronym(word: string): boolean {
    return this.heteronyms.has(word);
  }

  isOnlyName(word: string): boolean {
    return this.names.has(word);
  }

  isAlsoName(word: string): boolean {
    return this.nameAlso.has(word);
  }

  getAcronym(word: string): string | undefined {
    return this.acronyms.get(word);
  }

  getAbbreviation(wordWithDot: string): string | undefined {
    return this.abbreviations.get(wordWithDot);
  }

  /** Shavian → most frequent English word. Built lazily, only reverse mode needs it. */
  lookupReverse(shavian: string): string | undefined {
    return this.reverseEntries().get(shavian);
  }

  /** Every Shavian spelling with its English word, most frequent words first. */
  reverseEntries(): ReadonlyMap<string, string> {
    if (!this.reverse) {
      this.reverse = new Map();
      // Common words before names: 𐑥𐑨𐑑 is "mat" rather than "Matt".
      for (const [word, shaw] of this.words) {
        if (!this.names.has(word) && !this.reverse.has(shaw)) this.reverse.set(shaw, word);
      }
      for (const word of this.names) {
        const shaw = this.words.get(word)!;
        if (!this.reverse.has(shaw)) this.reverse.set(shaw, capitalize(word));
      }
      for (const [word, forms] of this.heteronyms) {
        for (const shaw of Object.values(forms)) {
          if (!this.reverse.has(shaw)) this.reverse.set(shaw, word);
        }
      }
      for (const [word, shaw] of this.acronyms) {
        const bare = shaw.replace(/^⸰/, '');
        if (!this.reverse.has(bare)) this.reverse.set(bare, word.toUpperCase());
      }
    }
    return this.reverse;
  }
}

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}
