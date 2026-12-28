import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { openObsidian } from '../test/obsidian.ts';

/** `npm run screenshots`: the pictures of the store, from a vault of example. */
const OUT = 'screenshots';
const PLAY = 'button[aria-label^="Play"]:visible, button[title^="Play"]:visible';

const example = (name: string): Promise<string> => readFile(join('docs/examples', `${name}.oak`), 'utf8');
const [BLACK_FRIDAY, LIVE_ORDER, CHECKOUT, PAYMENT, MONEY, EVENTS, SLOW] = await Promise.all(['black-friday', 'live-order', 'checkout', 'payment', 'money', 'events', 'slow'].map(example));
const PHONE = `architecture down format 3
legend off
style node [radius: 12, shadow: soft]
packet order "Order" [shape: pill, size: 18]
shop "Web shop" [tech: nextjs, meter: visits, meterAs: line, value: 180, warn: 700, crit: 900]
api "Orders API" [tech: nestjs, meter: latency, meterAs: dial, value: 40, warn: 300, crit: 800, unit: ms]
db "Orders" [tech: postgres, meter: cpu, value: 20, warn: 70, crit: 85, unit: "%"]
shop -> api
api -> db

animate scene loop
  step : "The sale starts" hold 4s
    send order shop -> api -> db [count: 6, every: 700ms, over: 2s]
    set shop [visits: 860, over: 3s]
    set api [latency: 460, over: 3s]
    set db [cpu: 92, over: 3s]
`;
const block = (text = ''): string => `\`\`\`oak\n${text}\`\`\`\n`;

const files = {
  'Incident 12.md': `What happened on the night of the sale, and who fixed it.\n\n${block(BLACK_FRIDAY)}\n## What we learned\n\n- The replica took all the traffic in **three minutes**.\n- The alarm must ring at 85 % of CPU, not at 100 %.\n`,
  'Live order.oak': LIVE_ORDER ?? '',
  'Checkout.md': `Press a case to play it. The packets show what each service answers.\n\n${block(CHECKOUT)}\n## Rules\n\n- The client keeps the cart when the order fails.\n- The API answers **503** in less than one second.\n`,
  'Payment.md': `The card is charged once. Open a message to read it.\n\n${block(PAYMENT)}`,
  'Money.md': `Where the sales of the month come from, and how they end.\n\n${block(MONEY)}\n- [x] Open the mobile app\n- [ ] Fewer refused cards\n`,
  'Events.md': `Reports stops, stays behind and catches up.\n\n${block(EVENTS)}\n- Same client, same partition.\n`,
  'Sale.md': `The night of the sale.\n\n${block(PHONE)}`,
  'Draft.md': `The new shop, before we show it to the team.\n\n${block('architecture right\nshop "Web shop" [tech: nextjs]\napi "Orders API" \ndb "Orders" [tech: postgres]\nshop -> api\napi -> db\n')}\n- [ ] Ask for the budget\n`,
  'Slow.md': `The latency of each service at 18:00.\n\n${block(SLOW)}\n- [ ] Ask the bank for a faster API\n`,
};

const only = process.argv.slice(2);
await mkdir(OUT, { recursive: true });
const app = await openObsidian(files, 'dist');
const { page } = app;
const run = (code: string): Promise<unknown> => page.evaluate(`(async () => { ${code} })()`);
const ready = (): Promise<unknown> => page.waitForFunction(`globalThis.app?.plugins?.plugins?.['oak-diagrams'] !== undefined && app.workspace.layoutReady`, undefined, { timeout: 20_000 });
const cdp = await page.context().newCDPSession(page);
const size = (width: number, height: number, scale: number): Promise<unknown> => cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false });

interface Shot {
  name: string;
  file: string;
  theme: 'moonstone' | 'obsidian';
  mode?: 'preview' | 'source';
  before?: string;
  /** What a person writes at the end of a line of a note. */
  type?: { line: number; text: string };
  /** What a person clicks; the picture is of a moment later. */
  press?: string;
  /** How long to wait after that, in ms. */
  wait?: number;
}

async function take({ name, file, theme, mode = 'preview', before, type: written, press, wait = 1300 }: Shot): Promise<void> {
  if (only.length > 0 && !only.includes(name)) return;
  await run(`app.changeTheme('${theme}')`);
  const type = file.endsWith('.oak') ? 'oak-diagram' : 'markdown';
  const state = { file, mode, source: false, showsText: name === 'desktop-2' };
  await run(`await app.workspace.getLeaf(false).setViewState({ type: '${type}', state: ${JSON.stringify(state)}, active: true })`);
  await page.waitForTimeout(1300);
  if (before) await run(before);
  if (press) await page.locator(press).first().click({ timeout: 5000 });
  await page.mouse.move(700, 5);
  if (written) {
    await run(`const { editor } = app.workspace.activeLeaf.view; editor.focus(); editor.setCursor({ line: ${written.line}, ch: editor.getLine(${written.line}).length })`);
    await page.waitForTimeout(400);
    await page.keyboard.type(written.text, { delay: 30 });
  }
  if (!written) await run(`let at = document.activeElement; while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement; at?.blur();`);
  await page.waitForTimeout(press ? wait : before || written ? 900 : 200);
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  await writeFile(join(OUT, `${name}.png`), Buffer.from(data, 'base64'));
  console.log(name);
}

try {
  await size(1440, 900, 2);
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  await page.evaluate(`localStorage.setItem('language', 'en')`);
  await page.reload();
  await ready();
  await run(`app.vault.setConfig('readableLineLength', false)`);
  await take({ name: 'desktop-1', file: 'Incident 12.md', theme: 'moonstone', press: PLAY, wait: 7300 });
  await take({ name: 'desktop-2', file: 'Live order.oak', theme: 'obsidian', before: `app.workspace.leftSplit.collapse()`, press: PLAY, wait: 1700 });
  await run(`app.workspace.leftSplit.expand()`);
  await take({ name: 'desktop-3', file: 'Checkout.md', theme: 'obsidian', press: '.oak-play-tab:visible', wait: 2900 });
  await take({ name: 'desktop-4', file: 'Payment.md', theme: 'moonstone', press: PLAY, wait: 700 });
  await take({ name: 'desktop-5', file: 'Money.md', theme: 'moonstone' });

  await size(1100, 640, 2);
  await take({ name: 'code', file: 'Draft.md', theme: 'obsidian', mode: 'source', type: { line: 5, text: '[tech: ne' } });

  await size(390, 844, 3);
  await app.toPhone();
  await page.waitForTimeout(800);
  await take({ name: 'mobile-1', file: 'Payment.md', theme: 'moonstone', press: PLAY, wait: 700 });
  await take({ name: 'mobile-2', file: 'Events.md', theme: 'obsidian', press: PLAY, wait: 6500 });
  await take({ name: 'mobile-3', file: 'Money.md', theme: 'moonstone' });
  await take({ name: 'mobile-4', file: 'Sale.md', theme: 'obsidian', press: PLAY, wait: 3000 });
  await take({ name: 'mobile-5', file: 'Slow.md', theme: 'moonstone' });
} finally {
  await app.close();
}
