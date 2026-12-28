import type { Text } from '@codemirror/state';
import { isOakText } from '../source.ts';

/** A text of Oak inside a document, by its offsets in it. */
export interface CodeBlock {
  from: number;
  to: number;
  text: string;
}

/** Up to three spaces, as Markdown says. A block inside of a quote or of a list has other letters in its lines, so it is left alone. */
const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const OAK = /^\s*oak\b[^`]*$/;

interface Fence {
  mark: string;
  isOak: boolean;
  from: number;
}

/** The `oak` blocks of a note that are closed: while its end is not written, a block would take the rest of the note. */
export function noteBlocks(note: string): CodeBlock[] {
  if (!note.includes('oak')) return [];
  const blocks: CodeBlock[] = [];
  let open: Fence | undefined;
  let at = 0;
  for (const line of note.split('\n')) {
    const next = at + line.length + 1;
    const [, mark = '', info = ''] = FENCE.exec(line) ?? [];
    if (!open) {
      if (mark && !(mark.startsWith('`') && info.includes('`'))) open = { mark, isOak: OAK.test(info), from: next };
    } else if (mark.startsWith(open.mark) && info.trim() === '') {
      const to = Math.max(open.from, at - 1);
      const text = note.slice(open.from, to);
      if (open.isOak && isOakText(text)) blocks.push({ from: open.from, to, text });
      open = undefined;
    }
    at = next;
  }
  return blocks;
}

function wholeFile(text: string): CodeBlock[] {
  return isOakText(text) ? [{ from: 0, to: text.length, text }] : [];
}

/** Each change makes another document, and several parts ask for the blocks of the same one. */
function remembered(find: (text: string) => CodeBlock[]): BlocksOf {
  const known = new WeakMap<Text, CodeBlock[]>();
  return (doc) => {
    const blocks = known.get(doc) ?? find(doc.toString());
    known.set(doc, blocks);
    return blocks;
  };
}

export type BlocksOf = (doc: Text) => readonly CodeBlock[];
export const blocksOfNote = remembered(noteBlocks);
export const blocksOfFile = remembered(wholeFile);

export const blockAt = (blocks: readonly CodeBlock[], at: number): CodeBlock | undefined => blocks.find(({ from, to }) => from <= at && at <= to);
