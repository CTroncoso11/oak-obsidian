import { RangeSetBuilder, type Extension } from '@codemirror/state';
import { Decoration, ViewPlugin, type DecorationSet, type EditorView, type ViewUpdate } from '@codemirror/view';
import { tonesOf } from 'oak-format/engine/analysis/tones.js';
import type { ToneToken } from 'oak-format/engine/analysis/types.js';
import type { BlocksOf } from './blocks.ts';

const marks = new Map<string, Decoration>();

function markOf({ tone, color }: ToneToken): Decoration {
  const key = `${tone} ${color ?? ''}`;
  const mark = marks.get(key) ?? Decoration.mark({ class: `oak-diagrams-${tone}`, ...(color ? { attributes: { style: `border-bottom: 2px solid ${color}` } } : {}) });
  marks.set(key, mark);
  return mark;
}

function painted({ state: { doc }, viewport }: EditorView, blocksOf: BlocksOf): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  for (const { from, to, text } of blocksOf(doc)) {
    if (to < viewport.from || from > viewport.to) continue;
    const first = doc.lineAt(from).number;
    const last = doc.lineAt(Math.min(to, viewport.to)).number;
    const tones = tonesOf(text);
    for (let no = Math.max(first, doc.lineAt(viewport.from).number); no <= last; no++) {
      const start = doc.line(no).from;
      for (const token of tones[no - first] ?? []) if (token.from < token.to) builder.add(start + token.from, start + token.to, markOf(token));
    }
  }
  return builder.finish();
}

/** The colours of the language, only in the lines that are on the screen. */
export function codeColors(blocksOf: BlocksOf): Extension {
  return ViewPlugin.define(
    (view) => ({
      decorations: painted(view, blocksOf),
      update({ docChanged, viewportChanged, view: now }: ViewUpdate) {
        if (docChanged || viewportChanged) this.decorations = painted(now, blocksOf);
      },
    }),
    { decorations: ({ decorations }) => decorations },
  );
}
