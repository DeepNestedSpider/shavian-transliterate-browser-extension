/**
 * English → IPA, using the first listed (General American) pronunciation of each word.
 */
import { applyReplacements, normalizeWord, tokenize, type Replacement } from './tokenizer';
import type { TransliterationEngine } from './types';

/** Shape of data/generated/ipa.json: word → "/ipa/" or "/ipa1/, /ipa2/" */
export type IPAData = Record<string, string>;

export class IPAEngine implements TransliterationEngine {
  constructor(private readonly data: IPAData) {}

  transliterate(text: string): string {
    return this.transliterateSegments([text])[0]!;
  }

  transliterateSegments(segments: readonly string[]): string[] {
    const replacements: Replacement[] = [];
    for (const token of tokenize(segments)) {
      const ipa = this.lookup(token.text);
      if (ipa) replacements.push({ start: token.start, end: token.end, text: ipa });
    }
    return applyReplacements(segments, replacements);
  }

  lookup(word: string): string | undefined {
    const entry = this.data[normalizeWord(word)];
    return entry?.split(', ')[0];
  }
}
