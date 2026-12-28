import { autocompletion, pickedCompletion, startCompletion, type Completion, type CompletionContext, type CompletionResult } from '@codemirror/autocomplete';
import type { Extension } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import type { Picture, Suggestion } from 'oak-format/engine/analysis/types.js';
import { EditorSuggest, setIcon, type App, type Editor, type EditorPosition, type EditorSuggestTriggerInfo } from 'obsidian';
import { blockAt, blocksOfFile, noteBlocks } from './blocks.ts';
import { suggestionsAt } from './asked.ts';
import { showLogo } from './logo.ts';

type Glyph = Extract<Picture, { kind: 'glyph' }>['name'];

/** The nearest icons of Obsidian. */
const GLYPHS: Record<Glyph, string> = {
  node: 'square',
  zone: 'box-select',
  text: 'type',
  arrow: 'arrow-right',
  key: 'settings-2',
  word: 'code',
  time: 'clock',
  motion: 'sparkles',
  packet: 'package',
  step: 'list-ordered',
  action: 'play',
  table: 'table',
  column: 'columns',
  body: 'braces',
  endpoint: 'plug',
  data: 'database',
  chart: 'bar-chart',
  style: 'palette',
};

function pictureOf(picture: Picture): HTMLElement {
  const place = createSpan({ cls: 'oak-diagrams-hint-picture', attr: { 'aria-hidden': 'true' } });
  if (picture.kind === 'color') place.createSpan({ cls: 'oak-diagrams-hint-color' }).style.background = picture.value;
  else setIcon(place, picture.kind === 'glyph' ? GLYPHS[picture.name] : picture.kind === 'ease' ? 'activity' : 'box');
  if (picture.kind === 'icon') showLogo(place, picture.name);
  return place;
}

interface OakCompletion extends Completion {
  picture: Picture;
}
const pictureOfOption = (option: Completion): HTMLElement | null => ('picture' in option ? pictureOf((option as OakCompletion).picture) : null);

/** `tail` is how many letters after the caret go too. */
function optionOf({ label, help, picture, insert, back = 0, more }: Suggestion, tail: number): OakCompletion {
  return {
    label,
    detail: help,
    picture,
    apply(view: EditorView, option: Completion, from: number, to: number) {
      view.dispatch({
        changes: { from, to: to + tail, insert },
        selection: { anchor: from + insert.length - back },
        annotations: pickedCompletion.of(option),
        userEvent: 'input.complete',
        scrollIntoView: true,
      });
      if (more) startCompletion(view);
    },
  };
}

function complete({ state, pos, explicit }: CompletionContext): CompletionResult | null {
  const block = blockAt(blocksOfFile(state.doc), pos);
  const found = suggestionsAt(block, pos, explicit);
  if (!block || !found) return null;
  return { from: block.from + found.from, to: pos, options: found.items.map((item) => optionOf(item, block.from + found.to - pos)), filter: false };
}

/** The list for a file: the editor is ours, so it is the one of CodeMirror. */
export const fileSuggestions: Extension = autocompletion({
  override: [complete],
  icons: false,
  tooltipClass: () => 'oak-diagrams-hints',
  addToOptions: [{ render: pictureOfOption, position: 20 }],
});

/** The list for a block of a note: the one that Obsidian gives to its plugins, so it lives with those of the others. */
export class NoteSuggestions extends EditorSuggest<Suggestion> {
  private items: Suggestion[] = [];
  /** The letters after the caret that a suggestion also replaces. */
  private tail = 0;

  constructor(app: App) {
    super(app);
  }

  override onTrigger(cursor: EditorPosition, editor: Editor): EditorSuggestTriggerInfo | null {
    if (editor.somethingSelected()) return null;
    const at = editor.posToOffset(cursor);
    const block = blockAt(noteBlocks(editor.getValue()), at);
    const found = suggestionsAt(block, at, false);
    if (!block || !found) return null;
    this.items = found.items;
    this.tail = block.from + found.to - at;
    return { start: editor.offsetToPos(block.from + found.from), end: editor.offsetToPos(block.from + found.to), query: found.prefix };
  }

  override getSuggestions(): Suggestion[] {
    return this.items;
  }

  override renderSuggestion({ label, help, picture }: Suggestion, element: HTMLElement): void {
    element.addClass('oak-diagrams-hint');
    element.append(pictureOf(picture));
    element.createSpan({ text: label });
    element.createSpan({ cls: 'oak-diagrams-hint-help', text: help });
  }

  override selectSuggestion({ insert, back = 0 }: Suggestion): void {
    const { context } = this;
    if (!context) return;
    const { editor, start } = context;
    const from = editor.posToOffset(start);
    // A quick person writes more letters before the list is made again.
    const end = editor.offsetToPos(editor.posToOffset(editor.getCursor()) + this.tail);
    editor.replaceRange(insert, start, end, 'input.complete');
    editor.setCursor(editor.offsetToPos(from + insert.length - back));
  }
}
