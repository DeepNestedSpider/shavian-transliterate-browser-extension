import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  IPAEngine,
  ReverseEngine,
  ShavianDictionary,
  ShavianEngine,
  type Dialect,
} from '../src/engine';

const GENERATED = join(import.meta.dir, '..', 'data', 'generated');
const cache = new Map<string, unknown>();

export function loadData(file: string): unknown {
  if (!cache.has(file)) cache.set(file, JSON.parse(readFileSync(join(GENERATED, file), 'utf8')));
  return cache.get(file);
}

export function dictionary(dialect: Dialect = 'rrp'): ShavianDictionary {
  return new ShavianDictionary(loadData(`shavian-${dialect}.json`) as never);
}

export const shavian = (dialect: Dialect = 'rrp') => new ShavianEngine(dictionary(dialect));
export const reverse = (dialect: Dialect = 'rrp') => new ReverseEngine(dictionary(dialect));
export const ipa = () => new IPAEngine(loadData('ipa.json') as never);
