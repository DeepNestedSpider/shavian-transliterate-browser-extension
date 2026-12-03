import { describe, expect, test } from 'bun:test';
import { applyReplacements, tokenize } from '../src/engine/tokenizer';
import { ipa, reverse, shavian } from './helpers';

describe('Shavian → English', () => {
  const engine = reverse();

  test('uses the most frequent word for each spelling', () => {
    expect(engine.transliterate('𐑞 𐑒𐑨𐑑 𐑕𐑨𐑑 𐑪𐑯 𐑞 𐑥𐑨𐑑.')).toBe('The cat sat on the mat.');
  });

  test('capitalises names and sentence starts', () => {
    expect(engine.transliterate('𐑦𐑑 𐑢𐑪𐑟 ·𐑖𐑷. 𐑣𐑰 𐑮𐑴𐑑')).toBe('It was Shaw. He wrote');
  });

  test('turns angle quotes into quotation marks and keeps other text', () => {
    expect(engine.transliterate('‹𐑞 𐑒𐑨𐑑›, 1950')).toBe('“The cat”, 1950');
  });

  test('capitalises every word of a dotted name', () => {
    expect(engine.transliterate('𐑚𐑲 ·𐑚𐑻𐑯𐑼𐑛 𐑖𐑷 𐑯 ·𐑡. 𐑓. 𐑥𐑩𐑜𐑮𐑭')).toBe(
      'By Bernard Shaw and J. F. Magrath'
    );
  });

  test('accepts spellings that differ from the Read Lexicon', () => {
    expect(engine.transliterate('𐑸𐑜𐑿𐑥𐑩𐑯𐑑𐑕 𐑨𐑥𐑩𐑑𐑼 𐑐𐑨𐑑𐑩𐑯𐑑𐑰𐑟 𐑳𐑯𐑿𐑠𐑵𐑩𐑤 𐑳𐑯𐑗𐑨𐑤𐑦𐑯𐑡𐑛')).toBe(
      'Arguments amateur patentees unusual unchallenged'
    );
  });

  test('accepts dropped unstressed vowels in longer words only', () => {
    expect(engine.transliterate('·𐑯𐑨𐑖𐑯𐑩𐑤 𐑓𐑨𐑥𐑤𐑦 𐑗𐑪𐑒𐑤𐑦𐑑')).toBe('National family chocolate');
    expect(engine.transliterate('𐑚𐑤𐑦𐑑')).toBe('𐑚𐑤𐑦𐑑');
  });

  test('possessives and regular endings of listed words', () => {
    expect(engine.transliterate('𐑦𐑑 𐑦𐑟 ·𐑖𐑷𐑟 𐑐𐑤𐑱. ·𐑡𐑪𐑯 𐑮𐑴𐑑 𐑞 𐑚𐑫𐑒')).toBe(
      "It is Shaw's play. John wrote the book"
    );
  });

  test('round-trips common sentences', () => {
    const forward = shavian();
    const sentence = 'The quick brown fox jumps over the lazy dog.';
    expect(engine.transliterate(forward.transliterate(sentence))).toBe(sentence);
  });
});

describe('English → IPA', () => {
  const engine = ipa();

  test('uses the first listed pronunciation', () => {
    expect(engine.transliterate('world')).toBe('/ˈwɝɫd/');
    expect(engine.transliterate('Hello, test!')).toMatch(/^\/.+\/, \/ˈtɛst\/!$/);
  });

  test('leaves unknown words alone', () => {
    expect(engine.transliterate('xyzabc123')).toBe('xyzabc123');
  });
});

describe('tokenizer', () => {
  test('tokens never span segments and replacements map back to segments', () => {
    const segments = ['Bern', 'ard Shaw'];
    const tokens = tokenize(segments);
    expect(tokens.map(t => [t.text, t.segment])).toEqual([
      ['Bern', 0],
      ['ard', 1],
      ['Shaw', 1],
    ]);
    const shaw = tokens[2]!;
    const replaced = applyReplacements(segments, [{ start: shaw.start, end: shaw.end, text: 'X' }]);
    expect(replaced).toEqual(['Bern', 'ard X']);
  });
});
