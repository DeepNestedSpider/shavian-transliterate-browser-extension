/**
 * Compares the output on a hand-transliterated article (tests/reference) word by word.
 * The reference follows some conventions the engine does not (angle quotes ‹›, dots on every
 * title word), so the check is a floor on accuracy rather than an exact match.
 */
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { reverse, shavian } from './helpers';

const read = (file: string) =>
  readFileSync(join(import.meta.dir, 'reference', file), 'utf8')
    .trim()
    .split('\n');
const latin = read('latin.txt');
const shavianText = read('shavian.txt');
const words = (line: string) => line.split(/\s+/).filter(Boolean);

function accuracy(actualLines: string[], expectedLines: string[], normalize = (w: string) => w) {
  let matches = 0;
  let total = 0;
  actualLines.forEach((line, i) => {
    const actual = words(line);
    const expected = words(expectedLines[i] ?? '');
    total += expected.length;
    expected.forEach((word, j) => {
      if (actual[j] !== undefined && normalize(actual[j]!) === normalize(word)) matches++;
    });
  });
  return matches / total;
}

describe('reference article', () => {
  test('English → Shavian matches at least 94% of words', () => {
    const engine = shavian();
    const output = latin.map(line => engine.transliterate(line));
    const score = accuracy(output, shavianText);
    console.log(`English → Shavian word accuracy: ${(score * 100).toFixed(1)}%`);
    expect(score).toBeGreaterThanOrEqual(0.94);
  });

  test('Shavian → English matches at least 80% of words (ignoring case and punctuation)', () => {
    const engine = reverse();
    const output = shavianText.map(line => engine.transliterate(line));
    const score = accuracy(output, latin, w => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''));
    console.log(`Shavian → English word accuracy: ${(score * 100).toFixed(1)}%`);
    expect(score).toBeGreaterThanOrEqual(0.8);
  });
});
