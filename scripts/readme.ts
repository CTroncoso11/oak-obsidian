import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { render, validate } from 'oak-format';

/** `npm run readme`: checks the diagrams of the README and draws the moving pictures of `docs/examples`. */
const EXAMPLES = 'docs/examples';
const BLOCK = /^```oak\n([\s\S]*?)^```$/gm;

async function check(name: string, text: string): Promise<void> {
  const problems = await validate(text, { lang: 'en' });
  if (problems.length > 0) throw new Error(`${name}\n${JSON.stringify(problems)}`);
}

for (const [, text = ''] of (await readFile('README.md', 'utf8')).matchAll(BLOCK)) {
  if (!text.startsWith('file:')) await check(text, text);
}
for (const file of (await readdir(EXAMPLES)).filter((name) => name.endsWith('.oak'))) {
  const text = await readFile(join(EXAMPLES, file), 'utf8');
  await check(file, text);
  if (/^scenario /m.test(text)) continue;
  const { svg, width, height, warnings } = await render(text, { animated: true, background: 'solid', lang: 'en' });
  if (warnings.length > 0) throw new Error(`${file}\n${warnings.join('\n')}`);
  await writeFile(join(EXAMPLES, file.replace(/\.oak$/, '.svg')), svg);
  console.log(`${file}  ${width} x ${height}  ${(svg.length / 1000).toFixed(0)} kB`);
}
