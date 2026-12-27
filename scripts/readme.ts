import { readFile, writeFile } from 'node:fs/promises';
import { render, validate } from 'oak-format';

/** `npm run readme`: checks the diagrams of the README and draws its moving picture from `docs/order.oak`. */
const BLOCK = /^```oak\n([\s\S]*?)^```$/gm;

for (const [, text = ''] of (await readFile('README.md', 'utf8')).matchAll(BLOCK)) {
  if (text.startsWith('file:')) continue;
  const problems = await validate(text, { lang: 'en' });
  if (problems.length > 0) throw new Error(`${text}\n${JSON.stringify(problems)}`);
}
const { svg, width, height, warnings } = await render(await readFile('docs/order.oak', 'utf8'), { animated: true, background: 'solid', lang: 'en' });
if (warnings.length > 0) throw new Error(warnings.join('\n'));
await writeFile('docs/order.svg', svg);
console.log(`docs/order.svg  ${width} x ${height}  ${(svg.length / 1000).toFixed(0)} kB`);
