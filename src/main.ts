import { close, loadIconsWith } from 'oak-format/embedded';
import { Plugin, normalizePath } from 'obsidian';
import { OakBlock } from './block.ts';
import { noteCode, NoteSuggestions } from './code/index.ts';
import { icons } from './icons.ts';
import { texts } from './texts.ts';
import { OakView, VIEW_TYPE } from './view.ts';

export default class OakPlugin extends Plugin {
  override onload(): void {
    loadIconsWith(icons.read);
    this.app.workspace.onLayoutReady(() => void icons.fill());
    this.registerDomEvent(window, 'online', () => void icons.fill());
    this.register(() => icons.close());
    this.registerMarkdownCodeBlockProcessor('oak', (text, element, context) => {
      const block = new OakBlock(this.app, element, text, context.sourcePath);
      context.addChild(block);
      return block.show();
    });
    this.registerEditorExtension(noteCode);
    this.registerEditorSuggest(new NoteSuggestions(this.app));
    this.registerView(VIEW_TYPE, (leaf) => new OakView(leaf));
    this.registerExtensions(['oak'], VIEW_TYPE);
    this.addCommand({ id: 'create', name: texts().create, icon: 'workflow', callback: () => this.create() });
    this.register(close);
  }

  private async create(): Promise<void> {
    const { fileManager, vault, workspace } = this.app;
    const { name, starter } = texts();
    const folder = fileManager.getNewFileParent(workspace.getActiveFile()?.path ?? '');
    const pathOf = (n: number): string => normalizePath(`${folder.path}/${name}${n === 0 ? '' : ` ${n}`}.oak`);
    let count = 0;
    while (vault.getAbstractFileByPath(pathOf(count))) count++;
    const file = await vault.create(pathOf(count), starter);
    await workspace.getLeaf('tab').setViewState({ type: VIEW_TYPE, state: { file: file.path, showsText: true }, active: true });
  }
}
