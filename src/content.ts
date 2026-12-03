/**
 * Content script: decides whether to transliterate the page and starts the transliterator.
 */
import { ext } from './browser';
import { isEnglishPage, whenShavianAppears } from './content/language';
import { PageTransliterator } from './content/pageTransliterator';
import { createEngine } from './engine';
import { isEnabledFor, loadSettings, type Settings } from './settings';

let active: PageTransliterator | null = null;

async function loadData(file: string): Promise<unknown> {
  const response = await fetch(ext.runtime.getURL(`data/${file}`));
  if (!response.ok) throw new Error(`Could not load ${file}: ${response.status}`);
  return response.json();
}

async function start(settings: Settings): Promise<void> {
  active?.stop();
  const engine = await createEngine(
    { engine: settings.engine, dialect: settings.dialect, reverse: settings.reverseMode },
    loadData
  );
  active = new PageTransliterator(engine, { englishOnly: !settings.reverseMode });
  await active.run();
  active.observe();
}

async function main(): Promise<void> {
  const settings = await loadSettings();
  if (!isEnabledFor(settings, location.hostname)) return;
  if (settings.reverseMode) {
    // Shavian is often loaded or typed in after the page itself (feeds, chats).
    await whenShavianAppears();
    await start(settings);
  } else if (await isEnglishPage(settings.languageCheckMode)) {
    await start(settings);
  }
}

ext.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.action !== 'forceTransliteration') return;
  loadSettings()
    .then(start)
    .then(
      () => sendResponse({ ok: true }),
      (error: unknown) => sendResponse({ ok: false, error: String(error) })
    );
  return true; // respond asynchronously
});

main().catch(error => console.error('[Shavian] transliteration failed:', error));
