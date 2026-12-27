import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { validate } from 'oak-format';
import { openObsidian } from '../test/obsidian.ts';

/** `npm run screenshots`: the pictures of the store, from a vault of example. */
const OUT = 'screenshots';

const SHOP = `architecture right
web "Web shop" [tech: react]
app "Mobile app" [icon: "si:flutter"]
zone cloud "Cloud" [kind: gcp]
  api "Orders API" [tech: nestjs]
  queue "Events" [tech: kafka]
  mail "Mailer" [tech: nodejs]
  db "Orders" [tech: postgres]
  cache "Stock" [tech: redis]
web -> api : orders
app -> api : orders
api -> db : SQL
api -> cache : stock
api -> queue : order paid
queue -> mail
`;
const CHECKOUT = `sequence
actor ana "Ana"
participant web "Web shop"
participant api "Orders API"
participant bank "Bank"
ana -> web : Pay
web -> api : POST /orders
api -> bank : Charge 46 USD
alt "Card accepted"
  bank --> api : OK
  api --> web : 201 Created
else "No funds"
  bank --> api : Declined
  api --> web : 402
end
web --> ana : Result
`;
const CHECKOUT_SMALL = `sequence
actor ana "Ana"
participant api "Shop"
participant bank "Bank"
ana -> api : Pay
api -> bank : Charge
bank --> api : OK
api --> ana : Receipt
`;
const DATA = `er
entity users "Users"
  id uuid [pk]
  email text
  created_at timestamp
entity orders "Orders"
  id uuid [pk]
  user_id uuid [fk]
  total decimal
  state text
entity lines "Order lines"
  id uuid [pk]
  order_id uuid [fk]
  product text
  amount int
users ||..o{ orders
orders ||..|{ lines
`;
const SCENARIO = `architecture right format 3
packet order "POST /orders" [shape: pill, size: 20]
packet ok "201" [color: green]
packet down "503" [color: red]
client "Client" [tech: react]
api "API" [tech: nestjs]
db "Orders" [tech: postgres]
client -> api
api -> db

scenario normal "Normal order" [expect: 201]
  data stock: 3, database: up
  step : "The client buys a pair of shoes" hold 9s
    send order client -> api [over: 2s]
      send order api -> db [over: 2s]
        send ok api -> client [over: 2s]

scenario outage "Database is down" [expect: 503]
  data stock: 3, database: down
  step : "The API answers with an error" hold 2s
    send order client -> api
      send down api -> client
`;
const PLAN = `gantt
section "Design"
  research "Research" [start: 2027-01-04, duration: 1w]
  screens "Screens" [after: research, duration: 2w]
section "Build"
  api "API" [after: research, duration: 3w]
  web "Web" [after: screens, duration: 2w]
section "Launch"
  beta "Beta" [after: web, duration: 1w]
`;
const DECISION = `flow down
start
check "Check the stock"
decision enough "Enough?"
pack "Pack the order"
wait "Tell the client"
start -> check
check -> enough
enough -> pack : yes
enough -> wait : no
`.replace('flow down', 'flow down\nlegend off');
const LIFE = `state down
start
state new "New"
state paid "Paid"
state sent "Sent"
end done
start -> new
new -> paid : card accepted
paid -> sent : parcel left
sent -> done : delivered
`;
const SMALL_SHOP = `architecture down
web "Web shop" [tech: react]
api "Orders API" [tech: nestjs]
db "Orders" [tech: postgres]
cache "Stock" [tech: redis]
web -> api : orders
api -> db : SQL
api -> cache : stock
`;
const SALES = `chart bar
unit "k"
categories Jan, Feb, Mar, Apr
series Web 12, 19, 24, 31
series App 5, 9, 16, 22
`;
const indented = (text: string): string => text.trimEnd().split('\n').map((line) => (line ? `  ${line}` : line)).join('\n');
const PAGES = `pages "Web shop"\n\npage map "Map"\n${indented(SHOP)}\n\npage data "Data"\n${indented(DATA)}\n`;

for (const [name, text] of Object.entries({ SHOP, CHECKOUT, CHECKOUT_SMALL, DATA, SCENARIO, PLAN, DECISION, LIFE, SMALL_SHOP, SALES, PAGES })) {
  const problems = await validate(text, { lang: 'en' });
  if (problems.length > 0) throw new Error(`${name}: ${JSON.stringify(problems)}`);
}
const block = (text: string): string => `\`\`\`oak\n${text}\`\`\`\n`;

const files = {
  'Architecture.md': `The shop has two clients and one API. Everything behind it runs in the cloud.\n\n${block(SHOP)}\n## Decisions\n\n- Orders live in **Postgres**. Stock lives in **Redis**.\n- Mail goes out after the payment, never before.\n`,
  'Checkout.md': `What happens when Ana pays, with a good card and with a bad one.\n\n${block(CHECKOUT)}`,
  'Outage drill.md': `Press a scenario to play it. The packets show what each service answers.\n\n${block(SCENARIO)}\n## What we learned\n\n- The API must answer **503** in less than one second.\n- The client keeps the cart when the order fails.\n`,
  'Roadmap.md': `## Plan for the launch\n\n${block(PLAN)}\n## Life of an order\n\n${block(LIFE.replace('down', 'right'))}`,
  'Web shop.oak': PAGES,
  'Payments.md': `The card is charged once.\n\n${block(CHECKOUT_SMALL)}\n- Keep the receipt.\n- Never store the card.\n`,
  'Services.md': `One API and two stores.\n\n${block(SMALL_SHOP)}`,
  'Packing.md': `Check the stock first.\n\n${block(DECISION)}`,
  'Sales.md': `Orders of each month, in thousands.\n\n${block(SALES)}\n- [x] Open the mobile app\n- [ ] Reach 60k in May\n- [ ] Write the report\n`,
  'Order life.oak': LIFE,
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
  /** What a person clicks; the picture is of a moment later. */
  press?: string;
}

async function take({ name, file, theme, mode = 'preview', before, press }: Shot): Promise<void> {
  if (only.length > 0 && !only.includes(name)) return;
  await run(`app.changeTheme('${theme}')`);
  const type = file.endsWith('.oak') ? 'oak-diagram' : 'markdown';
  const state = { file, mode, source: false, showsText: name === 'desktop-2' };
  await run(`await app.workspace.getLeaf(false).setViewState({ type: '${type}', state: ${JSON.stringify(state)}, active: true })`);
  await page.waitForTimeout(1300);
  if (before) await run(before);
  if (press) await page.locator(press).first().click();
  await page.mouse.move(700, 5);
  await page.waitForTimeout(press ? 1300 : before ? 900 : 200);
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  await writeFile(join(OUT, `${name}.png`), Buffer.from(data, 'base64'));
  console.log(name);
}

try {
  await size(1440, 900, 2);
  await page.evaluate(`localStorage.setItem('language', 'en')`);
  await page.reload();
  await ready();
  await run(`app.vault.setConfig('readableLineLength', false)`);
  await take({ name: 'desktop-1', file: 'Architecture.md', theme: 'moonstone', mode: 'source' });
  await take({ name: 'desktop-2', file: 'Web shop.oak', theme: 'obsidian', before: `app.workspace.leftSplit.collapse()` });
  await run(`app.workspace.leftSplit.expand()`);
  await take({ name: 'desktop-3', file: 'Checkout.md', theme: 'moonstone' });
  await take({ name: 'desktop-4', file: 'Outage drill.md', theme: 'obsidian', press: '.oak-play-tab:visible' });
  await take({ name: 'desktop-5', file: 'Roadmap.md', theme: 'moonstone' });

  await size(390, 844, 3);
  await app.toPhone();
  await page.waitForTimeout(800);
  await take({ name: 'mobile-1', file: 'Services.md', theme: 'moonstone' });
  await take({ name: 'mobile-2', file: 'Payments.md', theme: 'obsidian' });
  await take({ name: 'mobile-3', file: 'Packing.md', theme: 'moonstone' });
  await take({ name: 'mobile-4', file: 'Order life.oak', theme: 'obsidian' });
  await take({ name: 'mobile-5', file: 'Sales.md', theme: 'moonstone' });
} finally {
  await app.close();
}
