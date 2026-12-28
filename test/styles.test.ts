import { readFile } from 'node:fs/promises';
import { expect, test } from 'vitest';

test('the styles do not use :has, which makes Obsidian look at too much of the page again', async () => {
  expect(await readFile('styles.css', 'utf8')).not.toContain(':has(');
});
