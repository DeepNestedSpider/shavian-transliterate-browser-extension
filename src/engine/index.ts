/**
 * Creates the transliteration engine for a given configuration.
 */
import { ShavianDictionary, type Dialect, type ShavianData } from './dictionary';
import { IPAEngine, type IPAData } from './ipa';
import { ReverseEngine } from './reverse';
import { ShavianEngine } from './shavian';
import type { TransliterationEngine } from './types';

export type EngineType = 'shavian' | 'ipa';

export interface EngineConfig {
  engine: EngineType;
  dialect: Dialect;
  /** Shavian → English instead of English → Shavian. */
  reverse: boolean;
}

/** Loads a generated data file by name, e.g. "shavian-rrp.json". */
export type DataLoader = (file: string) => Promise<unknown>;

export async function createEngine(
  config: EngineConfig,
  load: DataLoader
): Promise<TransliterationEngine> {
  if (config.engine === 'ipa' && !config.reverse) {
    return new IPAEngine((await load('ipa.json')) as IPAData);
  }
  const dictionary = new ShavianDictionary(
    (await load(`shavian-${config.dialect}.json`)) as ShavianData
  );
  return config.reverse ? new ReverseEngine(dictionary) : new ShavianEngine(dictionary);
}

export type { Dialect, TransliterationEngine };
export { ShavianDictionary, ShavianEngine, ReverseEngine, IPAEngine };
