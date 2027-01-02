import { copyFile, cp, mkdir, readFile, rm, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown, type Plugin } from 'rolldown';
import { iconNames } from './icon-names.ts';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const OAK = dirname(fileURLToPath(import.meta.resolve('oak-format/embedded')));

await rm(DIST, { recursive: true, force: true });
await mkdir(DIST, { recursive: true });

const [legal = ''] = /^\/\*![\s\S]*?\*\//.exec(await readFile(join(OAK, 'embedded.js'), 'utf8')) ?? [];
if (!legal.includes('Apache-2.0') || !legal.includes('see THIRD_PARTY.md')) throw new Error('The notice of oak-format has changed.');

/** Obsidian installs only this file, so it says where the other notices are. */
const banner = legal.replace('see THIRD_PARTY.md', 'see THIRD_PARTY.md in https://github.com/CTroncoso11/oak-obsidian/releases');

const PLATFORM = /[\\/]platform[\\/]index\.js$/;
const ourPlatform: Plugin = {
  name: 'oak-platform',
  async resolveId(source, importer) {
    if (!source.endsWith('platform/index.js')) return null;
    const found = await this.resolve(source, importer, { skipSelf: true });
    return found && PLATFORM.test(found.id) ? join(ROOT, 'src/code/platform.ts') : found;
  },
};

const build = await rolldown({
  input: join(ROOT, 'src/main.ts'),
  platform: 'browser',
  plugins: [ourPlatform, iconNames()],
  moduleTypes: { '.svg': 'text' },
  external: ['obsidian', /^@codemirror\//],
});
await build.write({ file: join(DIST, 'main.js'), format: 'cjs', exports: 'default', minify: true, postBanner: banner, codeSplitting: false });
await build.close();

await Promise.all([
  ...['manifest.json', 'styles.css', 'LICENSE'].map((file) => copyFile(join(ROOT, file), join(DIST, file))),
  copyFile(join(OAK, 'THIRD_PARTY.md'), join(DIST, 'THIRD_PARTY.md')),
  cp(join(OAK, 'notices'), join(DIST, 'notices'), { recursive: true }),
]);

/** `npm run build -- <vault>` also installs the plugin in that vault. */
const vault = process.argv[2];
if (vault) {
  const plugin = join(vault, '.obsidian/plugins/oak-diagrams');
  await mkdir(plugin, { recursive: true });
  await Promise.all(['main.js', 'manifest.json', 'styles.css'].map((file) => copyFile(join(DIST, file), join(plugin, file))));
  console.log(plugin);
}
console.log(`main.js  ${((await stat(join(DIST, 'main.js'))).size / 1e6).toFixed(1)} MB`);
