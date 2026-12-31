import { readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ICONS = 'virtual:oak-icon-names';
const ID = `\0${ICONS}`;

/** The names of the icons that have a file in the engine, by what goes before the colon. */
async function namesOf(folder: string): Promise<Record<string, string>> {
  const files = (await readdir(folder)).filter((file) => file.endsWith('.js'));
  const shards = await Promise.all(files.map(async (file): Promise<{ default: object }> => import(pathToFileURL(join(folder, file)).href)));
  const names: Record<string, string[]> = {};
  for (const name of shards.flatMap((shard) => Object.keys(shard.default)).sort()) {
    const [, family = '', own = ''] = /^([^:\s]+):(\S+)$/.exec(name) ?? [];
    if (!own) throw new Error(`The name of an icon is not as the others: ${name}`);
    (names[family] ??= []).push(own);
  }
  return Object.fromEntries(Object.entries(names).map(([family, own]) => [family, own.join(' ')]));
}

interface IconNames {
  name: string;
  resolveId(source: string): string | null;
  load(id: string): Promise<string | null>;
}

/** For the build and for the tests: gives that list to the plugin. */
export const iconNames = (): IconNames => ({
  name: 'oak-icon-names',
  resolveId: (source) => (source === ICONS ? ID : null),
  async load(id) {
    if (id !== ID) return null;
    const folder = join(dirname(fileURLToPath(import.meta.resolve('oak-format/embedded'))), 'icons');
    return `export const names = ${JSON.stringify(await namesOf(folder))};`;
  },
});
