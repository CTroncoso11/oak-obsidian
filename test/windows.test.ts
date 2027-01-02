import { globSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('the types of the page are compared with instanceof: Obsidian 1.16.0 leaves .instanceOf behind', () => {
  const wrong = globSync('src/**/*.ts').filter((file) => /\.instanceOf\s*[(<]/.test(readFileSync(file, 'utf8')));
  expect(wrong).toEqual([]);
});
