/**
 * Popup: edits the settings and acts on the current tab.
 */
import { ext } from './browser';
import {
  DEFAULT_SETTINGS,
  loadSettings,
  resetSettings,
  saveSettings,
  type Settings,
} from './settings';

const ALL_SITES: chrome.permissions.Permissions = { origins: ['<all_urls>'] };

function element<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
}

const ui = {
  enabled: element<HTMLInputElement>('transliterationToggle'),
  perSite: element<HTMLInputElement>('perSiteToggle'),
  engine: element<HTMLSelectElement>('transliterationEngineSelect'),
  dialect: element<HTMLSelectElement>('dialectSelect'),
  languageMode: element<HTMLSelectElement>('languageModeSelect'),
  reverse: element<HTMLInputElement>('reverseToggle'),
  direction: element<HTMLSpanElement>('directionLabel'),
  grantAccess: element<HTMLButtonElement>('grantAccessButton'),
  refresh: element<HTMLButtonElement>('refreshButton'),
  force: element<HTMLButtonElement>('forceTransliterationButton'),
  reset: element<HTMLButtonElement>('resetDefaultsButton'),
  status: element<HTMLParagraphElement>('statusMessage'),
};

let settings: Settings = DEFAULT_SETTINGS;
let hostname: string | null = null;

function showStatus(message: string, type: 'success' | 'error' = 'success'): void {
  ui.status.textContent = message;
  ui.status.className = `status-message ${type}`;
  setTimeout(() => {
    ui.status.textContent = '';
    ui.status.className = 'status-message';
  }, 3000);
}

function render(): void {
  ui.enabled.checked = settings.transliterationEnabled;
  ui.perSite.checked = hostname ? settings.perSiteSettings[hostname] !== false : true;
  ui.perSite.disabled = !hostname;
  ui.engine.value = settings.engine;
  ui.dialect.value = settings.dialect;
  ui.dialect.disabled = settings.engine !== 'shavian' && !settings.reverseMode;
  ui.languageMode.value = settings.languageCheckMode;
  ui.reverse.checked = settings.reverseMode;
  ui.direction.textContent = settings.reverseMode ? 'Shaw → EN' : 'EN → Shaw';
}

async function activeTab(): Promise<chrome.tabs.Tab | undefined> {
  const [tab] = await ext.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function reloadTab(): Promise<void> {
  const tab = await activeTab();
  if (tab?.id !== undefined) await ext.tabs.reload(tab.id);
}

/** Saves a change; changes that alter how the page is rendered reload the tab. */
async function update(changes: Partial<Settings>, message: string, reload = true): Promise<void> {
  try {
    settings = { ...settings, ...changes };
    render();
    await saveSettings(changes);
    if (reload) await reloadTab();
    showStatus(message);
  } catch (error) {
    console.error(error);
    showStatus('Could not save the setting.', 'error');
  }
}

async function checkSiteAccess(): Promise<void> {
  // Firefox lets users withhold access to websites; Chrome grants it at install.
  const granted = await ext.permissions.contains(ALL_SITES);
  ui.grantAccess.hidden = granted;
}

function bindEvents(): void {
  ui.enabled.addEventListener('change', () =>
    update({ transliterationEnabled: ui.enabled.checked }, 'Transliteration switched.')
  );
  ui.perSite.addEventListener('change', () => {
    if (!hostname) return;
    const perSiteSettings = { ...settings.perSiteSettings, [hostname]: ui.perSite.checked };
    void update({ perSiteSettings }, `Saved for ${hostname}.`);
  });
  ui.engine.addEventListener('change', () =>
    update({ engine: ui.engine.value as Settings['engine'] }, 'Engine saved.')
  );
  ui.dialect.addEventListener('change', () =>
    update({ dialect: ui.dialect.value as Settings['dialect'] }, 'Accent saved.')
  );
  ui.languageMode.addEventListener('change', () =>
    update(
      { languageCheckMode: ui.languageMode.value as Settings['languageCheckMode'] },
      'Language detection saved.',
      false
    )
  );
  ui.reverse.addEventListener('change', () =>
    update({ reverseMode: ui.reverse.checked }, 'Direction saved.')
  );

  ui.grantAccess.addEventListener('click', async () => {
    const granted = await ext.permissions.request(ALL_SITES);
    ui.grantAccess.hidden = granted;
    if (granted) await reloadTab();
  });
  ui.refresh.addEventListener('click', () => reloadTab());
  ui.force.addEventListener('click', async () => {
    const tab = await activeTab();
    if (tab?.id === undefined) return showStatus('No active tab.', 'error');
    try {
      await ext.tabs.sendMessage(tab.id, { action: 'forceTransliteration' });
      showStatus('Transliterating this page…');
    } catch {
      showStatus('This page cannot be transliterated.', 'error');
    }
  });
  ui.reset.addEventListener('click', async () => {
    await resetSettings();
    settings = await loadSettings();
    render();
    showStatus('Settings reset to defaults.');
  });
}

async function init(): Promise<void> {
  bindEvents();
  const tab = await activeTab();
  try {
    hostname = tab?.url ? new URL(tab.url).hostname || null : null;
  } catch {
    hostname = null;
  }
  settings = await loadSettings();
  render();
  await checkSiteAccess();
}

init().catch(error => {
  console.error(error);
  showStatus('Could not load settings.', 'error');
});
