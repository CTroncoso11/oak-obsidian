import { acceptCompletion } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { Annotation, EditorState } from '@codemirror/state';
import { EditorView, keymap, lineNumbers } from '@codemirror/view';
import { TextFileView, debounce, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { fileCode } from './code/index.ts';
import { Picture } from './picture.ts';
import { pagesOf } from './source.ts';
import { texts } from './texts.ts';

export const VIEW_TYPE = 'oak-diagram';
const DRAW_DELAY_MS = 150;

/** The text came from the file, so there is nothing to save. */
const fromFile = Annotation.define<boolean>();

const saysText = (state: unknown): state is { showsText: boolean } => typeof state === 'object' && state !== null && 'showsText' in state && typeof state.showsText === 'boolean';

/** An `.oak` file: its diagram and, beside it, its text. */
export class OakView extends TextFileView {
  private readonly editor: EditorView;
  private readonly picture: Picture;
  private readonly pages: HTMLSelectElement;
  private readonly drawSoon = debounce(() => this.draw(), DRAW_DELAY_MS, true);
  private lineEnd = '\n';
  private showsText = false;

  constructor(leaf: WorkspaceLeaf) {
    super(leaf);
    this.contentEl.addClass('oak-diagrams-view');
    const textPane = this.contentEl.createDiv({ cls: 'oak-diagrams-text' });
    const drawingPane = this.contentEl.createDiv({ cls: 'oak-diagrams-drawing' });
    this.pages = drawingPane.createEl('select', { cls: 'dropdown', attr: { 'aria-label': texts().page } });
    this.pages.hide();
    this.registerDomEvent(this.pages, 'change', () => this.draw());
    this.picture = this.addChild(new Picture(this.app, drawingPane.createDiv({ cls: 'oak-diagrams-picture' })));
    this.editor = new EditorView({ parent: textPane, state: this.stateOf('') });
    this.register(this.contentEl.onWindowMigrated((win) => this.editor.setRoot(win.document)));
    this.register(() => this.editor.destroy());
    this.addAction('code', texts().toggleText, () => {
      this.toggleText(!this.showsText);
      this.app.workspace.requestSaveLayout();
    });
  }

  getViewType(): string {
    return VIEW_TYPE;
  }

  override getIcon(): string {
    return 'workflow';
  }

  override getState(): Record<string, unknown> {
    return { ...super.getState(), showsText: this.showsText };
  }

  override async setState(state: unknown, result: ViewStateResult): Promise<void> {
    if (saysText(state)) this.toggleText(state.showsText);
    await super.setState(state, result);
  }

  getViewData(): string {
    return this.editor.state.doc.toString().replaceAll('\n', this.lineEnd);
  }

  setViewData(data: string, clear: boolean): void {
    this.lineEnd = data.includes('\r\n') ? '\r\n' : '\n';
    if (clear) {
      this.pages.empty();
      this.editor.setState(this.stateOf(data));
    } else if (data !== this.getViewData()) this.editor.dispatch({ changes: { from: 0, to: this.editor.state.doc.length, insert: data }, annotations: fromFile.of(true) });
    this.draw();
  }

  clear(): void {
    this.drawSoon.cancel();
    this.editor.setState(this.stateOf(''));
    this.picture.clear();
    this.pages.empty();
  }

  private stateOf(doc: string): EditorState {
    return EditorState.create({
      doc,
      extensions: [
        lineNumbers(),
        history(),
        fileCode,
        keymap.of([{ key: 'Tab', run: acceptCompletion }, ...defaultKeymap, ...historyKeymap, indentWithTab]),
        EditorState.tabSize.of(2),
        EditorView.updateListener.of(({ docChanged, transactions }) => {
          if (!docChanged || transactions.some((transaction) => transaction.annotation(fromFile))) return;
          this.requestSave();
          this.drawSoon();
        }),
      ],
    });
  }

  private toggleText(on: boolean): void {
    this.showsText = on;
    this.contentEl.toggleClass('shows-text', on);
    this.editor.requestMeasure();
  }

  private draw(): void {
    const text = this.editor.state.doc.toString();
    const pages = pagesOf(text);
    const chosen = pages.find(({ id }) => id === this.pages.value) ?? pages[0];
    this.pages.empty();
    for (const { id, name } of pages) this.pages.createEl('option', { text: name, value: id });
    if (chosen) this.pages.value = chosen.id;
    this.pages.toggle(pages.length > 1);
    void this.picture.show(text, chosen?.id);
  }
}
