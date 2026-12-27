import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { OBSIDIAN, openObsidian, type App } from './obsidian.ts';

const SHOP = 'pages "Shop"\r\n\r\npage map "Map"\r\n  architecture right\r\n  web "Web" [tech: react]\r\n  api "API" [tech: nestjs]\r\n  web -> api\r\n\r\npage plan "Plan"\r\n  flow right\r\n  x "One"\r\n  y "Two"\r\n  x -> y\r\n';
const block = (text: string): string => `\`\`\`oak\n${text}\n\`\`\`\n\n`;
const PLAY = `architecture right format 3
packet order "POST"
client "Client"
api "API"
client -> api

scenario normal "Normal order"
  step : "The client buys" hold 5s
    send order client -> api [over: 2s]
`;
const NOTE = `# Note\n\n${block('flow right\na "Order"\nb "Paid"\na -> b')}${block('file: shop.oak\npage: plan')}${block('flow\na ->')}${block('file: later.oak')}`;

/** The words of each diagram of the active view, also what is wrong in it. */
const SEEN = `[...app.workspace.activeLeaf.view.containerEl.querySelectorAll('.oak-diagrams-block, .oak-diagrams-picture')].filter((one) => one.checkVisibility()).map((one) => {
  const root = [...one.querySelectorAll('div')].find((div) => div.shadowRoot)?.shadowRoot;
  const problems = root?.querySelector('.oak-problems:not([hidden])')?.textContent;
  return problems ?? ([...(root?.querySelectorAll('.oak-canvas svg text') ?? [])].map((text) => text.textContent).join(' ') || one.textContent);
}).join(' | ')`;

/** It opens Obsidian: `OBSIDIAN_PATH` says where it is. */
describe.skipIf(!OBSIDIAN)('in Obsidian', () => {
  let app: App;
  const run = (code: string): Promise<unknown> => app.page.evaluate(`(async () => { ${code} })()`);
  const seen = (pattern: RegExp): Promise<unknown> => app.page.waitForFunction(`${pattern}.test(${SEEN})`, undefined, { timeout: 8000 }).catch(async () => expect(await app.page.evaluate(SEEN)).toMatch(pattern));
  const openNote = (mode: 'preview' | 'source'): Promise<unknown> => run(`await app.workspace.getLeaf(false).setViewState({ type: 'markdown', state: { file: 'note.md', mode: '${mode}', source: false }, active: true })`);
  const openFile = (path: string): Promise<unknown> => run(`await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath('${path}'))`);
  const write = (path: string, text: string): Promise<unknown> => run(`const file = app.vault.getAbstractFileByPath('${path}'); await (file ? app.vault.modify(file, ${JSON.stringify(text)}) : app.vault.create('${path}', ${JSON.stringify(text)}))`);
  const read = (path: string): Promise<unknown> => run(`return app.vault.adapter.read('${path}')`);

  beforeAll(async () => {
    app = await openObsidian({ 'note.md': NOTE, 'shop.oak': SHOP, 'edit.oak': SHOP, 'play.md': block(PLAY) }, process.env.PLUGIN_DIR ?? 'dist');
  }, 60_000);
  afterAll(() => app.close(), 30_000);

  test.each(['source', 'preview'] as const)('a note (%s) shows its blocks, the page of a file, what is wrong and the file that is missing', async (mode) => {
    await openNote(mode);
    await seen(/Order.*Paid.*\| One.*Two.*\|.*2.*\|.*later\.oak/s);
  });

  test('a block follows its file: created, changed, renamed and deleted', async () => {
    await openNote('preview');
    await write('later.oak', 'flow\na "Born"');
    await seen(/Born$/);
    await write('later.oak', 'flow\na "Changed"');
    await seen(/Changed$/);
    await run(`await app.vault.rename(app.vault.getAbstractFileByPath('later.oak'), 'other.oak')`);
    await seen(/later\.oak/);
    await run(`await app.vault.rename(app.vault.getAbstractFileByPath('other.oak'), 'later.oak')`);
    await seen(/Changed$/);
    await run(`await app.vault.delete(app.vault.getAbstractFileByPath('later.oak'))`);
    await seen(/later\.oak/);
  });

  test('the diagram takes the theme of Obsidian', async () => {
    await openNote('preview');
    const ink = `[...document.querySelectorAll('.oak-diagrams-block div')].flatMap((div) => [...(div.shadowRoot?.querySelectorAll('.oak-canvas svg text') ?? [])]).map((text) => getComputedStyle(text).fill)[0]`;
    await run(`app.changeTheme('moonstone')`);
    await app.page.waitForFunction(`${ink} === 'rgb(30, 26, 22)'`, undefined, { timeout: 8000 });
    await run(`app.changeTheme('obsidian')`);
    await app.page.waitForFunction(`${ink} === 'rgb(246, 243, 239)'`, undefined, { timeout: 8000 });
  });

  test('the keys of a diagram do not write in the note', async () => {
    await openNote('source');
    await seen(/Order/);
    const before = await read('note.md');
    await run(`[...document.querySelectorAll('.oak-diagrams-block div')].find((div) => div.shadowRoot).shadowRoot.querySelector('.oak-stage').focus()`);
    for (const key of ['+', '0', 'ArrowDown', '-']) await app.page.keyboard.press(key);
    expect(await run(`return app.workspace.activeLeaf.view.editor.getValue()`)).toBe(before);
  });

  test('a file shows its pages, and what is written in its text is drawn and saved with the same line ends', async () => {
    await openFile('edit.oak');
    await seen(/Web.*API/);
    await app.page.locator('.oak-diagrams-drawing > select').selectOption('plan');
    await seen(/One.*Two/);
    await run(`app.workspace.activeLeaf.view.containerEl.querySelector('.view-action .lucide-code, .view-action .lucide-code-xml').closest('.view-action').click()`);
    await app.page.locator('.oak-diagrams-text .cm-line', { hasText: 'y "Two"' }).click();
    await app.page.keyboard.press('End');
    await app.page.keyboard.press('Enter');
    await app.page.keyboard.type('z "Three"');
    await seen(/Three/);
    await run(`await app.workspace.activeLeaf.view.save()`);
    expect(await read('edit.oak')).toBe(SHOP.replace('y "Two"\r\n', 'y "Two"\r\n  z "Three"\r\n'));
  });

  test('a change from outside reaches the open file, and to look at a file does not write it', async () => {
    await openFile('shop.oak');
    await seen(/Web.*API/);
    await openFile('edit.oak');
    expect(await read('shop.oak')).toBe(SHOP);
    await write('edit.oak', 'flow\na "Outside"');
    await seen(/^Outside$/);
  });

  test('a person plays a scenario inside a note', async () => {
    await run(`await app.workspace.getLeaf(false).setViewState({ type: 'markdown', state: { file: 'play.md', mode: 'preview' }, active: true })`);
    await seen(/Client.*API/);
    const list = app.page.locator('.oak-play select:visible');
    const tab = app.page.locator('.oak-play-tab:visible');
    await list.or(tab).first().waitFor();
    if (await list.count()) await list.selectOption('normal');
    else await tab.first().click();
    await app.page.getByText('The client buys').first().waitFor({ timeout: 5000 });
  });

  test('the icons come in the background, are kept, and the drawing has them', async () => {
    const kept = `new Promise((done) => { const open = indexedDB.open('oak-diagrams'); open.onsuccess = () => { const count = open.result.transaction('icons').objectStore('icons').count(); count.onsuccess = () => { open.result.close(); done(count.result); }; }; })`;
    await expect.poll(() => app.page.evaluate(kept), { timeout: 25_000 }).toBe(256);
    await write('brand.oak', 'architecture\na "A" [icon: "si:react"]');
    await openFile('brand.oak');
    await seen(/A/);
    await app.page.waitForFunction(`[...app.workspace.activeLeaf.view.containerEl.querySelectorAll('.oak-diagrams-picture div')].some((div) => div.shadowRoot?.querySelector('symbol[id^="si-react"]'))`, undefined, { timeout: 5000 });
  });

  test('the command makes a file and opens it with its text', async () => {
    for (let n = 0; n < 2; n++) await run(`app.commands.executeCommandById('oak-diagrams:create')`).then(() => app.page.waitForTimeout(700));
    expect(await run(`return app.vault.getFiles().filter(({ name }) => /^Diagram.*\\.oak$/.test(name)).length`)).toBe(2);
    await seen(/Idea.*Diagram/);
    expect(await run(`return app.workspace.activeLeaf.view.containerEl.querySelector('.oak-diagrams-text').checkVisibility()`)).toBe(true);
  });

  test('in another window the diagram keeps its styles, also after it moves there', async () => {
    await openFile('shop.oak');
    await seen(/Web.*API/);
    await run(`app.workspace.moveLeafToPopout(app.workspace.activeLeaf)`);
    const styled = `(() => {
      const [leaf] = app.workspace.getLeavesOfType('oak-diagram').filter(({ view }) => view.containerEl.ownerDocument !== document);
      const place = leaf?.view.containerEl.querySelector('.oak-diagrams-picture')?.firstElementChild;
      const view = place?.shadowRoot?.querySelector('.oak-view');
      return !!view?.querySelector('.oak-canvas svg text') && place.ownerDocument.defaultView.getComputedStyle(view).display === 'flex';
    })()`;
    await app.page.waitForFunction(styled, undefined, { timeout: 8000 });
    await run(`app.workspace.getLeavesOfType('oak-diagram').filter(({ view }) => view.containerEl.ownerDocument !== document).forEach((leaf) => leaf.detach())`);
  });

  test('to switch the plugin off stops its workers, and on again it draws', async () => {
    await openNote('preview');
    await seen(/Order/);
    const ours = async (): Promise<string[]> => (await Promise.all(app.page.workers().map((worker) => worker.evaluate(() => self.name)))).filter((name) => name.startsWith('oak-')).sort();
    expect(await ours()).toEqual(['oak-draw', 'oak-layout']);
    await run(`await app.plugins.disablePlugin('oak-diagrams')`);
    await expect.poll(ours, { timeout: 5000 }).toEqual([]);
    await run(`await app.plugins.enablePlugin('oak-diagrams')`);
    await openFile('shop.oak');
    await openNote('preview');
    await seen(/Order/);
  });

  test('on a phone the bar of Obsidian does not cover the end of a file', async () => {
    await app.toPhone();
    await openFile('shop.oak');
    await seen(/Web.*API/);
    const gap = await run(`return document.querySelector('.mobile-navbar').getBoundingClientRect().top - app.workspace.activeLeaf.view.containerEl.querySelector('.oak-diagrams-picture').getBoundingClientRect().bottom`);
    expect(gap).toBeGreaterThanOrEqual(0);
  });
});
