import { globSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('the types of the page are compared with .instanceOf, which also works in the other windows of Obsidian', () => {
  const wrong = globSync('src/**/*.ts').filter((file) => /\binstanceof (?:SVG|HTML|Element|Node|Document|\w*Event)\w*/.test(readFileSync(file, 'utf8')));
  expect(wrong).toEqual([]);
});
