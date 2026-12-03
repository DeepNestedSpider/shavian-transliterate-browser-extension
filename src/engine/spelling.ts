/**
 * Tolerant matching of Shavian spellings for Shavian → English.
 *
 * Shavian writers do not all spell like the Read Lexicon: unstressed vowels, the "you" sound and
 * accent-dependent vowels vary (𐑳𐑯𐑗𐑨𐑤𐑦𐑯𐑡𐑛 / 𐑳𐑯𐑗𐑨𐑤𐑩𐑯𐑡𐑛, 𐑸𐑜𐑿𐑥𐑩𐑯𐑑 / 𐑸𐑜𐑘𐑩𐑥𐑩𐑯𐑑,
 * 𐑨𐑥𐑩𐑑𐑼 / 𐑨𐑥𐑩𐑗𐑼). Spellings are reduced to a key in which such variants coincide; among the
 * dictionary words sharing a key, the one closest to the input wins.
 */

/** Letters that are commonly written for one another. */
const CLASSES = [
  '𐑩𐑦', // unstressed vowels
  '𐑵𐑫', // food / foot
  '𐑨𐑱𐑭', // trap / face / bath vowels
  '𐑪𐑷', // lot / thought
  '𐑑𐑗', // amateur: 𐑑 / 𐑗
  '𐑛𐑡', // procedure: 𐑛 / 𐑡
  '𐑕𐑖', // issue: 𐑕 / 𐑖
  '𐑟𐑠', // casual: 𐑟 / 𐑠
];

const CLASS_OF = new Map<string, string>();
for (const letters of CLASSES) {
  for (const letter of letters) CLASS_OF.set(letter, [...letters][0]!);
}

/** "You" is written 𐑿, 𐑘𐑵, 𐑘𐑫 or 𐑘𐑩. */
const YOU = /𐑘[𐑵𐑫𐑩]/gu;

export function spellingKey(shavian: string): string {
  return [...shavian.replace(YOU, '𐑿')].map(letter => CLASS_OF.get(letter) ?? letter).join('');
}

/** Edit distance where swapping letters of the same class costs half. */
export function spellingDistance(a: string, b: string): number {
  const x = [...a.replace(YOU, '𐑿')];
  const y = [...b.replace(YOU, '𐑿')];
  let previous = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    const current = [i];
    for (let j = 1; j <= y.length; j++) {
      const same = x[i - 1] === y[j - 1];
      const similar =
        CLASS_OF.get(x[i - 1]!) === CLASS_OF.get(y[j - 1]!) && CLASS_OF.has(x[i - 1]!);
      const substitution = previous[j - 1]! + (same ? 0 : similar ? 0.5 : 1);
      current.push(Math.min(previous[j]! + 1, current[j - 1]! + 1, substitution));
    }
    previous = current;
  }
  return previous[y.length]!;
}

type Entry = [shavian: string, english: string];

/** The key without unstressed vowels: matches 𐑯𐑨𐑖𐑯𐑩𐑤 to 𐑯𐑨𐑖𐑩𐑯𐑩𐑤 (national). */
function skeletonKey(shavian: string): string {
  return spellingKey(shavian).replaceAll('𐑩', '');
}

export class SpellingIndex {
  private readonly byKey = new Map<string, Entry[]>();
  private readonly bySkeleton = new Map<string, Entry[]>();

  /** `entries` in order of preference (most frequent first). */
  constructor(entries: Iterable<Entry>) {
    for (const entry of entries) {
      add(this.byKey, spellingKey(entry[0]), entry);
      add(this.bySkeleton, skeletonKey(entry[0]), entry);
    }
  }

  /** The closest listed word spelled like `shavian`, if any. */
  find(shavian: string): string | undefined {
    const similar = closest(shavian, this.byKey.get(spellingKey(shavian)));
    if (similar) return similar.english;

    // Dropped or added unstressed vowels. Short words match too much, so stay strict.
    const length = [...shavian].length;
    if (length < 4) return undefined;
    const match = closest(shavian, this.bySkeleton.get(skeletonKey(shavian)));
    const limit = length >= 6 ? 1.5 : 1;
    return match && match.distance <= limit ? match.english : undefined;
  }
}

function add(index: Map<string, Entry[]>, key: string, entry: Entry): void {
  const list = index.get(key);
  if (list) list.push(entry);
  else index.set(key, [entry]);
}

/** The entry nearest to `shavian`; earlier (more frequent) entries win ties. */
function closest(
  shavian: string,
  candidates: Entry[] | undefined
): { english: string; distance: number } | undefined {
  let best: { english: string; distance: number } | undefined;
  for (const [spelling, english] of candidates ?? []) {
    const distance = spellingDistance(shavian, spelling);
    if (!best || distance < best.distance) best = { english, distance };
  }
  return best;
}
