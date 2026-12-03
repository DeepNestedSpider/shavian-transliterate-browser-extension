/**
 * User settings, shared by the popup and the content script.
 */
import { ext } from './browser';
import type { Dialect } from './engine/dictionary';
import type { EngineType } from './engine';

export type LanguageCheckMode = 'htmlLang' | 'pageText';

export interface Settings {
  transliterationEnabled: boolean;
  engine: EngineType;
  dialect: Dialect;
  reverseMode: boolean;
  languageCheckMode: LanguageCheckMode;
  /** hostname → enabled; sites without an entry follow the global switch */
  perSiteSettings: Record<string, boolean>;
}

export const DEFAULT_SETTINGS: Settings = {
  transliterationEnabled: true,
  engine: 'shavian',
  dialect: 'rrp',
  reverseMode: false,
  languageCheckMode: 'htmlLang',
  perSiteSettings: {},
};

type Stored = Partial<Settings> & {
  transliterationEngine?: string; // pre-0.1 key
};

/** Reads settings, accepting values written by older versions. */
export async function loadSettings(): Promise<Settings> {
  const stored = (await ext.storage.sync.get(null)) as Stored;
  const engine =
    stored.engine ?? (stored.transliterationEngine === 'english-to-ipa' ? 'ipa' : 'shavian');
  const mode = stored.languageCheckMode as string | undefined;
  return {
    transliterationEnabled:
      stored.transliterationEnabled ?? DEFAULT_SETTINGS.transliterationEnabled,
    engine: engine === 'ipa' ? 'ipa' : 'shavian',
    dialect: stored.dialect === 'genam' ? 'genam' : 'rrp',
    reverseMode: stored.reverseMode ?? DEFAULT_SETTINGS.reverseMode,
    languageCheckMode: mode === 'pageText' || mode === 'i18nPageText' ? 'pageText' : 'htmlLang',
    perSiteSettings: stored.perSiteSettings ?? {},
  };
}

export async function saveSettings(changes: Partial<Settings>): Promise<void> {
  await ext.storage.sync.set(changes);
}

export async function resetSettings(): Promise<void> {
  await ext.storage.sync.clear();
}

export function isEnabledFor(settings: Settings, hostname: string): boolean {
  return settings.transliterationEnabled && settings.perSiteSettings[hostname] !== false;
}
