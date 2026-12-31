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

  /** Obsidian speaks the language of the computer. */
  const CREATE = /(Create|Crear) c/;
  const list = '.oak-diagrams-hints li, .suggestion-container .oak-diagrams-hint';
  const listed = (label: string): Promise<void> => app.page.locator(list, { hasText: label }).first().waitFor({ timeout: 5000 }).then(() => app.page.waitForTimeout(150));
  const noList = async (): Promise<void> => {
    await app.page.waitForTimeout(500);
    expect(await app.page.locator(list).count()).toBe(0);
  };
  const type = (text: string): Promise<void> => app.page.keyboard.type(text, { delay: 25 });
  const openCode = async (path: string, text: string): Promise<void> => {
    await write(path, text);
    await run(`await app.workspace.getLeaf(false).setViewState({ type: 'oak-diagram', state: { file: '${path}', showsText: true }, active: true })`);
    await app.page.locator('.oak-diagrams-text .cm-line').last().click();
    await app.page.keyboard.press('Control+End');
  };
  const fileText = (): Promise<unknown> => run(`return app.workspace.activeLeaf.view.getViewData()`);
  const noteText = (): Promise<unknown> => run(`return app.workspace.activeLeaf.view.editor.getValue()`);

  test('the text of a file has colours, and the list completes a key and its value', async () => {
    await openCode('code.oak', 'flow\na "A" ');
    expect(await app.page.locator('.oak-diagrams-text .oak-diagrams-keyword').first().textContent()).toBe('flow');
    await type('[te');
    await listed('tech');
    await app.page.keyboard.press('Enter');
    await listed('react');
    await type('rea');
    await listed('react');
    await app.page.keyboard.press('Tab');
    expect(await fileText()).toBe('flow\na "A" [tech: react]');
  });

  test('Enter makes a line where nothing must follow', async () => {
    await openCode('lines.oak', 'flow\na "A"');
    await noList();
    await app.page.keyboard.press('Enter');
    await type('b "B"');
    await noList();
    await app.page.keyboard.press('Enter');
    expect(await fileText()).toBe('flow\na "A"\nb "B"\n');
  });

  test('a problem of a file is told under the text, and one click puts it right', async () => {
    await openCode('wrong.oak', 'flow\na "A"\nb "B"\na -> c\n');
    const bar = app.page.locator('.oak-diagrams-bar');
    await bar.getByText('"c"').waitFor({ timeout: 5000 });
    await app.page.locator('.oak-diagrams-text .oak-diagrams-wrong').first().waitFor();
    await bar.getByRole('button', { name: CREATE }).click();
    await bar.waitFor({ state: 'hidden', timeout: 5000 });
    expect(await fileText()).toContain('c "C"');
    await app.page.keyboard.press('ControlOrMeta+z');
    expect(await fileText()).toBe('flow\na "A"\nb "B"\na -> c\n');
  });

  test('only the icons that the engine does not have are told as wrong', async () => {
    await openCode('icons.oak', 'flow\na "A" [icon: "si:github"]\nb "B" [icon: "si:nope"]\n');
    const bar = app.page.locator('.oak-diagrams-bar');
    await bar.getByText('si:nope').waitFor({ timeout: 5000 });
    expect(await bar.textContent()).not.toContain('si:github');
  });

  test('a block of a note has the same help, and the rest of the note stays as it is', async () => {
    const start = '# Tech\n\nte\n\n```oak\nflow\na "A" \n```\n\n```js\nflow\n```\n';
    await write('help.md', start);
    await run(`await app.workspace.getLeaf(false).setViewState({ type: 'markdown', state: { file: 'help.md', mode: 'source', source: true }, active: true })`);
    const caret = (line: number, ch: number): Promise<unknown> => run(`const { editor } = app.workspace.activeLeaf.view; editor.focus(); editor.setCursor({ line: ${line}, ch: ${ch} })`);
    await app.page.locator('.markdown-source-view:visible .oak-diagrams-keyword', { hasText: 'flow' }).waitFor({ timeout: 5000 });
    expect(await app.page.locator('.markdown-source-view:visible .oak-diagrams-keyword').count()).toBe(1);
    await caret(2, 2);
    await type('c');
    await noList();
    await caret(6, 6);
    await type('[te');
    await listed('tech');
    await app.page.keyboard.press('Enter');
    await listed('react');
    await type('rea');
    await listed('react');
    await app.page.keyboard.press('Enter');
    expect(await noteText()).toBe(start.replace('te\n', 'tec\n').replace('a "A" ', 'a "A" [tech: react]'));
    await noList();
  });

  test('a problem of a block is underlined, and its fix is a click away', async () => {
    await write('fault.md', 'Text\n\n```oak\nflow\na "A"\na -> c\n```\n\nEnd\n');
    await run(`await app.workspace.getLeaf(false).setViewState({ type: 'markdown', state: { file: 'fault.md', mode: 'source', source: true }, active: true })`);
    await app.page.locator('.markdown-source-view:visible .oak-diagrams-wrong').first().hover({ timeout: 6000 });
    await app.page.locator('.cm-tooltip-hover.oak-diagrams-balloon .cm-diagnostic.oak-diagrams-problem').first().waitFor({ timeout: 5000 });
    await app.page.getByRole('button', { name: CREATE }).click({ timeout: 5000 });
    expect(await noteText()).toMatch(/^Text\n\n```oak\nflow\na "A"\nc "C"\na -> c\n```\n\nEnd\n$/);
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

  test('the suggestions of technologies have their logo', async () => {
    await openCode('logo.oak', 'flow\na "A" ');
    await type('[tech: rea');
    await listed('react');
    await app.page.locator('.oak-diagrams-hints li', { hasText: 'react' }).first().locator('.is-painted > svg path').first().waitFor({ state: 'attached', timeout: 5000 });
    expect(await app.page.locator('.oak-diagrams-hints .cm-completionDetail').first().isVisible()).toBe(true);
    await app.page.keyboard.press('Escape');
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
