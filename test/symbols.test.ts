import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { shardOf } from 'oak-format/engine/model/icons/shards.js';
import { TECH } from 'oak-format/engine/tech.js';
import { describe, expect, test } from 'vitest';
import { asSvg, iconNameOf, localIcon, symbolIn, type IconSymbol } from '../src/code/symbols.ts';

const ICONS = join(dirname(fileURLToPath(import.meta.resolve('oak-format/embedded'))), 'icons');
const iconOf = (word: string): IconSymbol | undefined => {
  const name = iconNameOf(word);
  return localIcon(name) ?? symbolIn(readFileSync(join(ICONS, `${shardOf(name)}.js`), 'utf8'), name);
};

describe('the logo of a suggestion', () => {
  test('is there for every technology', () => {
    const names = [...TECH.keys()];
    expect(names.length).toBeGreaterThan(100);
    expect(names.filter((name) => iconOf(name)?.symbol.startsWith('<symbol') !== true)).toEqual([]);
  });
  test('is the one of its brand, or an icon by its own name', () => {
    expect(iconOf('react')?.symbol).toContain('id="si-react"');
    expect(iconOf('si:react')).toEqual(iconOf('react'));
    expect(iconOf('react')?.isPainted).toBe(true);
    expect(iconOf('db')?.isPainted).toBe(false);
  });
  test('a name without an icon has none', () => {
    expect(iconOf('si:not-a-brand')).toBeUndefined();
    expect(iconOf('own:mine')).toBeUndefined();
  });
  test('a symbol becomes a drawing of its own', () => {
    expect(asSvg('<symbol id="a" viewBox="0 0 24 24"><path d="M0 0"/></symbol>')).toBe('<svg xmlns="http://www.w3.org/2000/svg" id="a" viewBox="0 0 24 24"><path d="M0 0"/></svg>');
  });
});
