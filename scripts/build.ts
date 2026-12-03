/**
 * Builds the extension for Chrome and Firefox.
 *
 *   bun run build                    both browsers → dist/chrome, dist/firefox
 *   bun run build --target=firefox   one browser
 *   bun run build --zip              also package releases/<name>-<browser>.zip
 */
import { zipSync } from 'fflate';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { generate } from './generate-dictionary';

type Target = 'chrome' | 'firefox';

const ROOT = join(import.meta.dir, '..');
const PACKAGE_NAME = 'shavian-transliterate';

/** Firefox add-on ID: it identifies the add-on on addons.mozilla.org and must never change. */
const GECKO_ID = 'shavian-transliterate@deepnestedspider';

async function manifestFor(target: Target): Promise<Record<string, unknown>> {
  const base = await Bun.file(join(ROOT, 'public/manifest.json')).json();
  const manifest: Record<string, unknown> = {
    ...base,
    web_accessible_resources: [{ resources: ['data/*.json'], matches: ['<all_urls>'] }],
  };
  if (target === 'firefox') {
    // Firefox treats content-script sites as host permissions the user can withhold.
    manifest.host_permissions = ['<all_urls>'];
    manifest.browser_specific_settings = {
      gecko: {
        id: GECKO_ID,
        strict_min_version: '128.0',
        data_collection_permissions: { required: ['none'] },
      },
    };
  }
  return manifest;
}

async function buildTarget(target: Target, zip: boolean): Promise<void> {
  const out = join(ROOT, 'dist', target);
  await rm(out, { recursive: true, force: true });
  await mkdir(join(out, 'data'), { recursive: true });

  const result = await Bun.build({
    entrypoints: [join(ROOT, 'src/content.ts'), join(ROOT, 'src/popup.ts')],
    outdir: out,
    target: 'browser',
    format: 'iife',
    minify: true,
  });
  if (!result.success) {
    for (const log of result.logs) console.error(log);
    throw new Error(`Build failed for ${target}`);
  }

  await cp(join(ROOT, 'public/icons'), join(out, 'icons'), { recursive: true });
  await cp(join(ROOT, 'src/popup.html'), join(out, 'popup.html'));
  await cp(join(ROOT, 'data/generated'), join(out, 'data'), { recursive: true });
  await writeFile(
    join(out, 'manifest.json'),
    `${JSON.stringify(await manifestFor(target), null, 2)}\n`
  );
  console.log(`built ${out}`);

  if (zip) {
    const releases = join(ROOT, 'releases');
    await mkdir(releases, { recursive: true });
    const archive = join(releases, `${PACKAGE_NAME}-${target}.zip`);
    await writeFile(archive, await zipDirectory(out));
    console.log(`packaged ${archive}`);
  }
}

async function zipDirectory(dir: string): Promise<Uint8Array> {
  const files: Record<string, Uint8Array> = {};
  for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    files[relative(dir, path)] = await readFile(path);
  }
  return zipSync(files, { level: 9 });
}

const args = process.argv.slice(2);
const targetArg = args.find(a => a.startsWith('--target='))?.split('=')[1];
const targets: Target[] = targetArg ? [targetArg as Target] : ['chrome', 'firefox'];
if (targets.some(t => t !== 'chrome' && t !== 'firefox')) {
  console.error(`Unknown target: ${targetArg}`);
  process.exit(1);
}

generate();
for (const target of targets) await buildTarget(target, args.includes('--zip'));
