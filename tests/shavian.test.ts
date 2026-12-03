import { describe, expect, test } from 'bun:test';
import { ShavianDictionary, ShavianEngine } from '../src/engine';
import { shavian } from './helpers';

const engine = shavian();
const t = (text: string) => engine.transliterate(text);

describe('words and punctuation', () => {
  test('keeps whitespace, punctuation and numbers', () => {
    expect(t('Cats, dogs!')).toBe('𐑒𐑨𐑑𐑕, 𐑛𐑪𐑜𐑟!');
    expect(t('  the  cat\n(and dog)…')).toBe('  𐑞  𐑒𐑨𐑑\n(𐑯 𐑛𐑪𐑜)…');
    expect(t('In 1962, £500 was paid.')).toBe('𐑦𐑯 1962, £500 𐑢𐑪𐑟 𐑐𐑱𐑛.');
    expect(t('!@#$%')).toBe('!@#$%');
  });

  test('uses the ReadLex abbreviations for common words', () => {
    expect(t('the cat and the hat of the man to go')).toBe('𐑞 𐑒𐑨𐑑 𐑯 𐑞 𐑣𐑨𐑑 𐑝 𐑞 𐑥𐑨𐑯 𐑑 𐑜𐑴');
  });

  test('spells function words in full', () => {
    expect(t('two three be do who')).toBe('𐑑𐑵 𐑔𐑮𐑰 𐑚𐑰 𐑛𐑵 𐑣𐑵');
  });

  test('leaves unknown words and other scripts alone', () => {
    expect(t('zxqv')).toBe('zxqv');
    expect(t('Москва')).toBe('Москва');
    expect(t('𐑖𐑱𐑝𐑾𐑯 text')).toBe('𐑖𐑱𐑝𐑾𐑯 𐑑𐑧𐑒𐑕𐑑');
  });

  test('handles hyphenated compounds and em dashes', () => {
    expect(t('well-known')).toBe('𐑢𐑧𐑤-𐑯𐑴𐑯');
    expect(t('often—but not always')).toBe('𐑪𐑓𐑩𐑯—𐑚𐑳𐑑 𐑯𐑪𐑑 𐑷𐑤𐑢𐑱𐑟');
    expect(t('zxqv-cat')).toBe('zxqv-𐑒𐑨𐑑');
  });
});

describe('possessives and contractions', () => {
  test('possessive follows the final sound', () => {
    expect(t("the cat's toy")).toBe('𐑞 𐑒𐑨𐑑𐑕 𐑑𐑶');
    expect(t("the dog's bone")).toBe('𐑞 𐑛𐑪𐑜𐑟 𐑚𐑴𐑯');
    expect(t("the horse's tail")).toBe('𐑞 𐑣𐑹𐑕𐑩𐑟 𐑑𐑱𐑤');
  });

  test('curly and straight apostrophes are the same', () => {
    expect(t('don’t')).toBe(t("don't"));
    expect(t('Shaw’s')).toBe(t("Shaw's"));
  });

  test('contractions come from the dictionary', () => {
    expect(t("we're")).toBe('𐑢𐑰𐑼');
    expect(t("it's")).toBe('𐑦𐑑𐑕');
    expect(t("aren't")).toBe('𐑸𐑯𐑑');
  });
});

describe('words missing from the dictionary', () => {
  // A dictionary with only stems, so every inflected form goes through the fallback rules.
  const stems = new ShavianEngine(
    new ShavianDictionary({
      dialect: 'rrp',
      words: {
        dog: '𐑛𐑪𐑜',
        cat: '𐑒𐑨𐑑',
        horse: '𐑣𐑹𐑕',
        box: '𐑚𐑪𐑒𐑕',
        city: '𐑕𐑦𐑑𐑦',
        walk: '𐑢𐑷𐑒',
        love: '𐑤𐑳𐑝',
        want: '𐑢𐑪𐑯𐑑',
        stop: '𐑕𐑑𐑪𐑐',
        try: '𐑑𐑮𐑲',
        make: '𐑥𐑱𐑒',
      },
      heteronyms: {},
      names: [],
      nameAlso: [],
      acronyms: {},
      abbreviations: {},
    })
  );

  test.each([
    ['dogs', '𐑛𐑪𐑜𐑟'],
    ['cats', '𐑒𐑨𐑑𐑕'],
    ['horses', '𐑣𐑹𐑕𐑩𐑟'],
    ['boxes', '𐑚𐑪𐑒𐑕𐑩𐑟'],
    ['cities', '𐑕𐑦𐑑𐑦𐑟'],
    ['walked', '𐑢𐑷𐑒𐑑'],
    ['loved', '𐑤𐑳𐑝𐑛'],
    ['wanted', '𐑢𐑪𐑯𐑑𐑩𐑛'],
    ['stopped', '𐑕𐑑𐑪𐑐𐑑'],
    ['tried', '𐑑𐑮𐑲𐑛'],
    ['making', '𐑥𐑱𐑒𐑦𐑙'],
    ['stopping', '𐑕𐑑𐑪𐑐𐑦𐑙'],
  ])('%s → %s', (word, expected) => {
    expect(stems.lookup(word)).toBe(expected);
  });

  test('possessives and contractions of unlisted words', () => {
    expect(stems.lookup("cat's")).toBe('𐑒𐑨𐑑𐑕');
    expect(stems.lookup("dog'll")).toBe('𐑛𐑪𐑜𐑤');
  });
});

describe('names', () => {
  test('marks names with the namer dot', () => {
    expect(t('a play by Bernard Shaw')).toBe('𐑩 𐑐𐑤𐑱 𐑚𐑲 ·𐑚𐑻𐑯𐑼𐑛 𐑖𐑷');
    expect(t('it was after the Cuban Missile Crisis')).toBe('𐑦𐑑 𐑢𐑪𐑟 𐑭𐑓𐑑𐑼 𐑞 ·𐑒𐑿𐑚𐑩𐑯 𐑥𐑦𐑕𐑲𐑤 𐑒𐑮𐑲𐑕𐑦𐑕');
  });

  test('does not mark ordinary words at the start of a sentence', () => {
    expect(t('The cat sat. Then it slept.')).toBe('𐑞 𐑒𐑨𐑑 𐑕𐑨𐑑. 𐑞𐑧𐑯 𐑦𐑑 𐑕𐑤𐑧𐑐𐑑.');
  });

  test('marks names at the start of a sentence', () => {
    expect(t('Shaw wrote it.')).toBe('·𐑖𐑷 𐑮𐑴𐑑 𐑦𐑑.');
  });

  test('does not mark nationalities, days, months or "I"', () => {
    expect(t('an Irish writer, I think, on Monday in May')).toBe(
      '𐑩𐑯 𐑲𐑮𐑦𐑖 𐑮𐑲𐑑𐑼, 𐑲 𐑔𐑦𐑙𐑒, 𐑪𐑯 𐑥𐑳𐑯𐑛𐑱 𐑦𐑯 𐑥𐑱'
    );
  });

  test('possessive names', () => {
    expect(t('a play by Shaw’s friend')).toBe('𐑩 𐑐𐑤𐑱 𐑚𐑲 ·𐑖𐑷𐑟 𐑓𐑮𐑧𐑯𐑛');
  });

  test('initials', () => {
    expect(t('by G K Chesterton')).toBe('𐑚𐑲 ·𐑜. 𐑒. 𐑗𐑧𐑕𐑑𐑼𐑑𐑩𐑯');
    expect(t('by J. F. Magrath')).toBe('𐑚𐑲 ·𐑡. 𐑓. 𐑥𐑩𐑜𐑮𐑭');
  });

  test('abbreviations keep their dot', () => {
    expect(t('Mr. Shaw')).toBe('𐑥𐑼. ·𐑖𐑷');
  });

  test('ALL CAPS text is not treated as names', () => {
    expect(t('WARNING: HOT')).toBe('𐑢𐑹𐑯𐑦𐑙: 𐑣𐑪𐑑');
  });

  test('title-case headings only mark real names', () => {
    expect(t('The Proposed British Alphabet')).toBe('𐑞 𐑐𐑮𐑩𐑐𐑴𐑟𐑛 𐑚𐑮𐑦𐑑𐑦𐑖 𐑨𐑤𐑓𐑩𐑚𐑧𐑑');
  });
});

describe('segments', () => {
  test('context carries across segments and each segment maps back', () => {
    // "She has <b>read</b> it" — the text nodes of one paragraph.
    expect(engine.transliterateSegments(['She has ', 'read', ' it.'])).toEqual([
      '𐑖𐑰 𐑣𐑨𐑟 ',
      '𐑮𐑧𐑛',
      ' 𐑦𐑑.',
    ]);
  });

  test('sentence position carries across segments', () => {
    expect(engine.transliterateSegments(['a play by ', 'Bernard', ' Shaw'])).toEqual([
      '𐑩 𐑐𐑤𐑱 𐑚𐑲 ',
      '·𐑚𐑻𐑯𐑼𐑛',
      ' 𐑖𐑷',
    ]);
  });
});
