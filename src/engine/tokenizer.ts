/**
 * Finds word tokens in passages made of one or more segments.
 */

export interface WordToken {
  /** Text as written in the source. */
  text: string;
  /** Offset in the joined passage. */
  start: number;
  end: number;
  /** Index of the segment the token belongs to. */
  segment: number;
}

/**
 * Letters/digits, optionally joined by internal apostrophes (don't, Shaw’s) and hyphens
 * (well-known, year-and-a-day).
 */
const WORD =
  /[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}]+)*(?:-[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}]+)*)*/gu;

/** Tokens never span segments, so each result maps back onto a single text node. */
export function tokenize(segments: readonly string[], pattern: RegExp = WORD): WordToken[] {
  const tokens: WordToken[] = [];
  let offset = 0;
  segments.forEach((segment, index) => {
    for (const match of segment.matchAll(new RegExp(pattern.source, pattern.flags))) {
      const start = offset + match.index!;
      tokens.push({ text: match[0], start, end: start + match[0].length, segment: index });
    }
    offset += segment.length;
  });
  return tokens;
}

export interface Replacement {
  start: number;
  end: number;
  text: string;
}

/** Applies replacements (in passage offsets) and splits the result back into segments. */
export function applyReplacements(
  segments: readonly string[],
  replacements: readonly Replacement[]
): string[] {
  const sorted = [...replacements].sort((a, b) => a.start - b.start);
  const output: string[] = [];
  let offset = 0;
  let r = 0;
  for (const segment of segments) {
    const segEnd = offset + segment.length;
    let result = '';
    let cursor = offset;
    while (r < sorted.length && sorted[r]!.start < segEnd) {
      const rep = sorted[r]!;
      const end = Math.min(rep.end, segEnd);
      result += segment.slice(cursor - offset, rep.start - offset) + rep.text;
      cursor = end;
      r++;
    }
    result += segment.slice(cursor - offset);
    output.push(result);
    offset = segEnd;
  }
  return output;
}

export function isCapitalized(word: string): boolean {
  return /^\p{Lu}/u.test(word);
}

export function isAllCaps(word: string): boolean {
  return /\p{Lu}/u.test(word) && !/\p{Ll}/u.test(word);
}

export function normalizeWord(word: string): string {
  return word.toLowerCase().replace(/’/g, "'");
}
