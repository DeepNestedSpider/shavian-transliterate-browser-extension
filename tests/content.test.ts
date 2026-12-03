/**
 * End-to-end: the bundled content script running in a simulated page with a stubbed browser API.
 */
import { beforeAll, describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..');
let contentScript = '';

beforeAll(async () => {
  const result = await Bun.build({
    entrypoints: [join(ROOT, 'src/content.ts')],
    target: 'browser',
    format: 'iife',
  });
  if (!result.success) throw new AggregateError(result.logs, 'content script failed to build');
  contentScript = await result.outputs[0]!.text();
});

const settle = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function pageWith(html: string, settings: Record<string, unknown>) {
  const window = new Window({ url: 'https://example.org/' });
  window.document.documentElement.setAttribute('lang', 'en');
  window.document.body.innerHTML = html;
  const chrome = {
    storage: { sync: { get: async () => settings } },
    runtime: { getURL: (path: string) => path, onMessage: { addListener() {} } },
  };
  const fetchData = async (path: string) =>
    new Response(readFileSync(join(ROOT, 'data/generated', path.replace(/^data\//, ''))));
  Object.assign(window, { chrome, fetch: fetchData });
  window.eval(contentScript);
  await settle(500);
  return window;
}

describe('content script', () => {
  test('English → Shavian, including text added later', async () => {
    const window = await pageWith('<p>She has <b>read</b> it.</p><textarea>was</textarea>', {});
    expect(window.document.querySelector('p')!.innerHTML).toBe('𐑖𐑰 𐑣𐑨𐑟 <b>𐑮𐑧𐑛</b> 𐑦𐑑.');
    expect(window.document.querySelector('textarea')!.value).toBe('was');

    window.document.body.insertAdjacentHTML('beforeend', '<div id="late">It was good</div>');
    await settle(300);
    expect(window.document.getElementById('late')!.textContent).toBe('𐑦𐑑 𐑢𐑪𐑟 𐑜𐑫𐑛');
  });

  test('Shavian → English, including Shavian that appears after load', async () => {
    const window = await pageWith('<p>𐑦𐑑 𐑢𐑪𐑟 𐑜𐑫𐑛</p>', { reverseMode: true });
    expect(window.document.querySelector('p')!.textContent).toBe('It was good');

    window.document.body.insertAdjacentHTML('beforeend', '<div id="late">𐑢𐑪𐑟</div>');
    await settle(300);
    expect(window.document.getElementById('late')!.textContent).toBe('Was');
  });

  test('reverse mode on a page with no Shavian yet waits for it', async () => {
    const window = await pageWith('<p>Loading…</p>', { reverseMode: true });
    window.document.body.insertAdjacentHTML('beforeend', '<div id="late">𐑦𐑑 𐑢𐑪𐑟</div>');
    await settle(800);
    expect(window.document.getElementById('late')!.textContent).toBe('It was');
  });

  test('switched off for this site', async () => {
    const window = await pageWith('<p>It was good</p>', {
      perSiteSettings: { 'example.org': false },
    });
    expect(window.document.querySelector('p')!.textContent).toBe('It was good');
  });
});
