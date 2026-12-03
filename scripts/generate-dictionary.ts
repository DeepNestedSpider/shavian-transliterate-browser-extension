/**
 * Builds the runtime dictionaries from the source data in ./data.
 *
 *   data/readlex.json     → data/generated/shavian-rrp.json, data/generated/shavian-genam.json
 *   data/ipa-en_US.json   → data/generated/ipa.json
 *
 * Run with `bun run generate` (the build and the test preload call it automatically).
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Dialect, ShavianData } from '../src/engine/dictionary';

const ROOT = join(import.meta.dir, '..');
const DATA_DIR = join(ROOT, 'data');
const OUT_DIR = join(DATA_DIR, 'generated');

interface ReadlexEntry {
  Latn: string;
  Shaw: string;
  pos: string;
  freq: number;
  var: string;
}

/** Pronunciation variants to use for each dialect, most preferred first. */
const DIALECT_VARIANTS: Record<Dialect, string[]> = {
  rrp: ['RRP'],
  // General American: American forms first, then accents without the trap–bath split.
  genam: ['GenAm', 'TrapBath', 'RRP'],
};

const ACRONYM_MARK = '⸰';

/**
 * ReadLex lists some homographs that share a part of speech with identical frequencies
 * (wind/wind, tear/tear, putting/putting). Part of speech cannot separate them, so these are
 * the senses to prefer. Entries are ReadLex group keys (lemma_POS_Shavian, covering all
 * inflections) or `word=Shavian` for a single form.
 */
const PREFERRED_SENSES = new Set([
  'wind_NN1_𐑢𐑦𐑯𐑛',
  'wind_VVI_𐑢𐑲𐑯𐑛',
  'tear_NN1_𐑑𐑽',
  'lead_NN1_𐑤𐑰𐑛',
  'bow_NN1_𐑚𐑴',
  'bow_VVI_𐑚𐑬',
  'row_NN1_𐑮𐑴',
  'row_VVI_𐑮𐑴',
  'bass_NN1_𐑚𐑱𐑕',
  'close_NN1_𐑒𐑤𐑴𐑟',
  'content_NN1_𐑒𐑪𐑯𐑑𐑧𐑯𐑑',
  'present_NN1_𐑐𐑮𐑧𐑟𐑩𐑯𐑑',
  'represent_VVI_𐑮𐑧𐑐𐑮𐑦𐑟𐑧𐑯𐑑',
  'process_VVI_𐑐𐑮𐑴𐑕𐑧𐑕',
  'evening_NN1_𐑰𐑝𐑯𐑦𐑙',
  'lower_VVI_𐑤𐑴𐑼',
  'pension_NN1_𐑐𐑧𐑯𐑖𐑩𐑯',
  'sake_NN1_𐑕𐑱𐑒',
  'mate_NN1_𐑥𐑱𐑑',
  'grave_NN1_𐑜𐑮𐑱𐑝',
  'buffet_NN1_𐑚𐑫𐑓𐑱',
  'drawer_NN1_𐑛𐑮𐑹',
  'cure_NN1_𐑒𐑘𐑫𐑼',
  'invalid_AJ0_𐑦𐑯𐑝𐑨𐑤𐑦𐑛',
  'contrary_AJ0_𐑒𐑪𐑯𐑑𐑮𐑼𐑦',
  'polish_NN1_𐑐𐑪𐑤𐑦𐑖',
  'do_NN1_𐑛𐑵',
  'ad_NN1_𐑨𐑛',
  'ad_AV0_𐑨𐑛',
  'co_NN1_𐑒𐑴',
  'ma_NN1_𐑥𐑭',
  'pa_NN1_𐑐𐑭',
  'pa_NN0_𐑐𐑭',
  'gill_NN1_𐑜𐑦𐑤',
  'ms_NN1_𐑥𐑦𐑟',
  'ms_NP0_𐑥𐑦𐑟',
  'aged_AJ0_𐑱𐑡𐑛',
  'aged_PRP_𐑱𐑡𐑛',
  'relay_VVI_𐑮𐑰𐑤𐑱',
  'put_VVI_𐑐𐑫𐑑',
  'swing_VVI_𐑕𐑢𐑦𐑙',
  'route_VVI_𐑮𐑵𐑑',
  'bathe_VVI_𐑚𐑱𐑞',
  'sewer=𐑕𐑵𐑼',
  'bases=𐑚𐑱𐑕𐑩𐑟',
  'axes=𐑨𐑒𐑕𐑰𐑟',
  'seconds=𐑕𐑧𐑒𐑩𐑯𐑛𐑟',
]);

function normalizeLatin(latin: string): string {
  return latin.toLowerCase().replace(/’/g, "'");
}

function cleanShavian(shaw: string): string {
  // Drop word joiners and variation selectors; keep the acronym mark, hyphens and abbreviation dots.
  const invisible = (cp: number) => cp === 0x2060 || (cp >= 0xfe00 && cp <= 0xfe0f);
  return [...shaw].filter(c => !invisible(c.codePointAt(0)!)).join('');
}

interface Candidate {
  shaw: string;
  freq: number;
  rank: number; // index of the variant in the dialect preference list
  preferred: boolean; // listed in PREFERRED_SENSES
}

function buildShavian(
  entries: Array<{ group: string; entry: ReadlexEntry }>,
  dialect: Dialect
): ShavianData {
  const preference = DIALECT_VARIANTS[dialect];

  // Best candidate per (word, POS) and per acronym/abbreviation.
  const byWordPos = new Map<string, Map<string, Candidate>>();
  const acronyms = new Map<string, Candidate>();
  const abbreviations = new Map<string, Candidate>();

  const better = (a: Candidate | undefined, b: Candidate) =>
    !a ||
    b.rank < a.rank ||
    (b.rank === a.rank && (b.freq > a.freq || (b.freq === a.freq && b.preferred && !a.preferred)));

  for (const { group, entry } of entries) {
    const rank = preference.indexOf(entry.var);
    if (rank === -1) continue;
    const word = normalizeLatin(entry.Latn);
    const shaw = cleanShavian(entry.Shaw);
    if (!word || !shaw || word.includes(' ')) continue;
    const preferred = PREFERRED_SENSES.has(group) || PREFERRED_SENSES.has(`${word}=${shaw}`);
    const candidate: Candidate = { shaw, freq: entry.freq, rank, preferred };

    if (shaw.startsWith(ACRONYM_MARK)) {
      if (better(acronyms.get(word), candidate)) acronyms.set(word, candidate);
      continue;
    }
    if (word.endsWith('.')) {
      if (better(abbreviations.get(word), candidate)) abbreviations.set(word, candidate);
      continue;
    }

    let posMap = byWordPos.get(word);
    if (!posMap) byWordPos.set(word, (posMap = new Map()));
    const pos = entry.pos;
    if (better(posMap.get(pos), candidate)) posMap.set(pos, candidate);
  }

  const wordList: Array<{ word: string; shaw: string; freq: number }> = [];
  const heteronyms: Record<string, Record<string, string>> = {};
  const names: string[] = [];
  const nameAlso: string[] = [];

  for (const [word, posMap] of byWordPos) {
    const isName = (pos: string) => pos === 'NP0' || pos.startsWith('NP0+');
    const common = [...posMap].filter(([pos]) => !isName(pos));
    const proper = [...posMap].filter(([pos]) => isName(pos));

    if (common.length === 0) names.push(word);
    else if (proper.length > 0) nameAlso.push(word);

    // Default spelling: the Shavian form with the highest total frequency,
    // preferring common-word readings over proper-name readings.
    const pool = common.length > 0 ? common : proper;
    const totals = new Map<string, number>();
    for (const [, c] of pool) totals.set(c.shaw, (totals.get(c.shaw) ?? 0) + c.freq + 1);
    const [defaultShaw] = [...totals].sort((a, b) => b[1] - a[1])[0]!;
    // Rank by common-word frequency, so 𐑥𐑨𐑑 reverses to "mat" and not the name "Matt".
    const maxFreq = Math.max(...pool.map(([, c]) => c.freq));
    wordList.push({ word, shaw: defaultShaw, freq: maxFreq });

    const distinct = new Set([...posMap.values()].map(c => c.shaw));
    if (distinct.size > 1) {
      heteronyms[word] = Object.fromEntries([...posMap].map(([pos, c]) => [pos, c.shaw]));
    }
  }

  // Most frequent words first: the reverse (Shavian → English) lookup keeps the first match.
  wordList.sort((a, b) => b.freq - a.freq || a.word.localeCompare(b.word));

  const pick = (m: Map<string, Candidate>) =>
    Object.fromEntries([...m].sort(([a], [b]) => a.localeCompare(b)).map(([w, c]) => [w, c.shaw]));

  return {
    dialect,
    words: Object.fromEntries(wordList.map(e => [e.word, e.shaw])),
    heteronyms,
    names: names.sort(),
    nameAlso: nameAlso.sort(),
    acronyms: pick(acronyms),
    abbreviations: pick(abbreviations),
  };
}

function buildIPA(): Record<string, string> {
  const raw = JSON.parse(readFileSync(join(DATA_DIR, 'ipa-en_US.json'), 'utf8')) as {
    en_US: Array<Record<string, string>>;
  };
  return raw.en_US[0] ?? {};
}

function isFresh(output: string, inputs: string[]): boolean {
  if (!existsSync(output)) return false;
  const outTime = statSync(output).mtimeMs;
  return inputs.every(input => statSync(input).mtimeMs <= outTime);
}

export function generate({ force = false } = {}): void {
  mkdirSync(OUT_DIR, { recursive: true });
  const readlexPath = join(DATA_DIR, 'readlex.json');
  const ipaPath = join(DATA_DIR, 'ipa-en_US.json');
  const self = import.meta.path;

  const shavianOutputs = (['rrp', 'genam'] as const).map(d => join(OUT_DIR, `shavian-${d}.json`));
  if (force || !shavianOutputs.every(out => isFresh(out, [readlexPath, self]))) {
    const raw = JSON.parse(readFileSync(readlexPath, 'utf8')) as Record<string, ReadlexEntry[]>;
    const entries = Object.entries(raw).flatMap(([group, list]) =>
      list.map(entry => ({ group, entry }))
    );
    for (const dialect of ['rrp', 'genam'] as const) {
      const data = buildShavian(entries, dialect);
      const out = join(OUT_DIR, `shavian-${dialect}.json`);
      writeFileSync(out, JSON.stringify(data));
      console.log(
        `generated ${out}: ${Object.keys(data.words).length} words, ` +
          `${Object.keys(data.heteronyms).length} heteronyms`
      );
    }
  }

  const ipaOut = join(OUT_DIR, 'ipa.json');
  if (force || !isFresh(ipaOut, [ipaPath, self])) {
    writeFileSync(ipaOut, JSON.stringify(buildIPA()));
    console.log(`generated ${ipaOut}`);
  }
}

if (import.meta.main) {
  generate({ force: process.argv.includes('--force') });
}
