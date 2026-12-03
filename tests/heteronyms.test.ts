/**
 * Words spelled alike in English but not in Shavian: the spelling must follow the context.
 */
import { describe, expect, test } from 'bun:test';
import { shavian } from './helpers';

const engine = shavian();

/** The transliteration of the (first) occurrence of `target` in `sentence`. */
function wordIn(sentence: string, target: string): string {
  const source = sentence.split(/\s+/);
  const output = engine.transliterate(sentence).split(/\s+/);
  const index = source.findIndex(w => w.replace(/[^\p{L}'’-]/gu, '') === target);
  if (index === -1) throw new Error(`"${target}" not in "${sentence}"`);
  return output[index]!.replace(/[^\u{10450}-\u{1047F}·⸰]/gu, '');
}

const cases: Array<[sentence: string, word: string, expected: string]> = [
  // read
  ['Please read this book.', 'read', '𐑮𐑰𐑛'],
  ['I will read it tomorrow.', 'read', '𐑮𐑰𐑛'],
  ['She has read it twice.', 'read', '𐑮𐑧𐑛'],
  ['It was read aloud.', 'read', '𐑮𐑧𐑛'],
  ['I have never read it.', 'read', '𐑮𐑧𐑛'],
  // live / lives
  ['I live here.', 'live', '𐑤𐑦𐑝'],
  ['Live music is fun.', 'Live', '𐑤𐑲𐑝'],
  ['She lives in London.', 'lives', '𐑤𐑦𐑝𐑟'],
  ['They saved many lives.', 'lives', '𐑤𐑲𐑝𐑟'],
  // does
  ['Does he know?', 'Does', '𐑛𐑳𐑟'],
  ['He does it well.', 'does', '𐑛𐑳𐑟'],
  // close
  ['Close the door.', 'Close', '𐑒𐑤𐑴𐑟'],
  ['We are close friends.', 'close', '𐑒𐑤𐑴𐑕'],
  // use
  ['I use it daily.', 'use', '𐑿𐑟'],
  ['What is the use?', 'use', '𐑿𐑕'],
  // wind
  ['The wind blew.', 'wind', '𐑢𐑦𐑯𐑛'],
  ['Wind the clock.', 'Wind', '𐑢𐑲𐑯𐑛'],
  // tear
  ['A tear fell.', 'tear', '𐑑𐑽'],
  ["Don't tear the paper.", 'tear', '𐑑𐑺'],
  // object / present / record / refuse
  ['I object to that.', 'object', '𐑩𐑚𐑡𐑧𐑒𐑑'],
  ['The object is red.', 'object', '𐑪𐑚𐑡𐑧𐑒𐑑'],
  ['He will present the award.', 'present', '𐑐𐑮𐑦𐑟𐑧𐑯𐑑'],
  ['It was a lovely present.', 'present', '𐑐𐑮𐑧𐑟𐑩𐑯𐑑'],
  ['Record the song.', 'Record', '𐑮𐑦𐑒𐑹𐑛'],
  ['She broke the record.', 'record', '𐑮𐑧𐑒𐑹𐑛'],
  ['They refuse to go.', 'refuse', '𐑮𐑦𐑓𐑿𐑟'],
  ['Collect the refuse.', 'refuse', '𐑮𐑧𐑓𐑿𐑕'],
  // lead
  ['Lead the way.', 'Lead', '𐑤𐑰𐑛'],
  // weak forms before "to"
  ['I have to go.', 'have', '𐑣𐑨𐑓'],
  ['She has to leave.', 'has', '𐑣𐑨𐑕'],
  ['We used to live there.', 'used', '𐑿𐑕𐑑'],
  ['The money was used to build it.', 'used', '𐑿𐑟𐑛'],
  ['I have a cat.', 'have', '𐑣𐑨𐑝'],
  // capitalisation decides between word and name / acronym
  ['Let us go.', 'us', '𐑳𐑕'],
  ['He moved to the US.', 'US', '⸰𐑿𐑕'],
  ['I am reading a book.', 'reading', '𐑮𐑰𐑛𐑦𐑙'],
  ['She lives in Reading.', 'Reading', '·𐑮𐑧𐑛𐑦𐑙'],
  ['Polish the table.', 'Polish', '𐑐𐑪𐑤𐑦𐑖'],
  ['He met the Polish team.', 'Polish', '𐑐𐑴𐑤𐑦𐑖'],
  // inflected forms keep their own spelling
  ['The clock was wound tightly.', 'wound', '𐑢𐑬𐑯𐑛'],
  ['Putting it down.', 'Putting', '𐑐𐑫𐑑𐑦𐑙'],
  ['Good evening.', 'evening', '𐑰𐑝𐑯𐑦𐑙'],
];

describe('heteronyms', () => {
  test.each(cases)('%p → %s is %s', (sentence, word, expected) => {
    expect(wordIn(sentence, word)).toBe(expected);
  });
});

describe('dialects', () => {
  const genam = shavian('genam');
  test.each([
    ['bath', '𐑚𐑭𐑔', '𐑚𐑨𐑔'],
    ['tomato', '𐑑𐑩𐑥𐑭𐑑𐑴', '𐑑𐑩𐑥𐑱𐑑𐑴'],
    ['schedule', '𐑖𐑧𐑡𐑵𐑤', '𐑕𐑒𐑧𐑡𐑵𐑤'],
  ])('%s: RRP %s, GenAm %s', (word, rrp, american) => {
    expect(engine.transliterate(word)).toBe(rrp);
    expect(genam.transliterate(word)).toBe(american);
  });
});
