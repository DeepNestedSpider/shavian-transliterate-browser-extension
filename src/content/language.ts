/**
 * Decides whether a page should be transliterated.
 */
import { ext } from '../browser';
import type { LanguageCheckMode } from '../settings';

const SHAVIAN = /[\u{10450}-\u{1047F}]/u;

export async function isEnglishPage(mode: LanguageCheckMode): Promise<boolean> {
  const lang = document.documentElement.getAttribute('lang');
  if (mode === 'htmlLang' && lang) return lang.toLowerCase().startsWith('en');
  // Page-text mode, or no lang attribute to go by.
  return detectFromText();
}

async function detectFromText(): Promise<boolean> {
  const sample = document.body?.innerText.slice(0, 1000) ?? '';
  if (!sample.trim() || !ext.i18n?.detectLanguage) return false;
  try {
    const result = await ext.i18n.detectLanguage(sample);
    const primary = result?.languages?.[0];
    return !!primary && primary.language.toLowerCase().startsWith('en') && primary.percentage > 70;
  } catch {
    return false;
  }
}

export function hasShavian(): boolean {
  return SHAVIAN.test(document.body?.textContent ?? '');
}

/** Resolves once Shavian text is on the page, including text added after it loaded. */
export function whenShavianAppears(): Promise<void> {
  if (hasShavian()) return Promise.resolve();
  return new Promise(resolve => {
    const observer = new MutationObserver(mutations => {
      const added = mutations.some(mutation =>
        mutation.type === 'characterData'
          ? SHAVIAN.test(mutation.target.nodeValue ?? '')
          : [...mutation.addedNodes].some(node => SHAVIAN.test(node.textContent ?? ''))
      );
      if (added) {
        observer.disconnect();
        resolve();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  });
}
