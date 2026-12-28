import { readFile } from 'node:fs/promises';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // The build of the plugin also gives the text of a drawing.
  plugins: [{ name: 'svg-text', enforce: 'pre', load: async (id) => (id.endsWith('.svg') ? `export default ${JSON.stringify(await readFile(id, 'utf8'))}` : null) }],
  test: { include: ['test/**/*.test.ts'], testTimeout: 30_000 },
});
