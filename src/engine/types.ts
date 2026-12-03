export interface TransliterationEngine {
  /** Transliterate a single piece of text. */
  transliterate(text: string): string;
  /**
   * Transliterate segments that belong to the same passage (for example the text nodes of one
   * paragraph). Context such as sentence boundaries and part of speech is shared across segments;
   * each output segment corresponds to the input segment at the same index.
   */
  transliterateSegments(segments: readonly string[]): string[];
}
