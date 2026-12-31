import { parse } from 'oak-format/embedded';

/** What a block shows: its own text, or a file of the vault. */
export type BlockSource = { text: string } | { file: string; page?: string };

const FILE = /^file:\s*(\S.*?)\s*$/;
const PAGE = /^page:\s*(\S+)\s*$/;

export function readBlock(text: string): BlockSource {
  const [first = '', second, ...rest] = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const file = FILE.exec(first)?.[1];
  if (file === undefined || rest.length > 0) return { text };
  if (second === undefined) return { file };
  const page = PAGE.exec(second)?.[1];
  return page === undefined ? { text } : { file, page };
}

/** The language, and neither a file to show nor a diagram in JSON. */
export const isOakText = (text: string): boolean => !text.trimStart().startsWith('{') && 'text' in readBlock(text);

/** Asked again for a text that it still draws, a viewer starts over: the same text gets the answer of the first time. */
export function onceForEachText(update: (text: string) => Promise<unknown>): (text: string) => Promise<unknown> {
  let last: { text: string; done: Promise<unknown> } | undefined;
  return (text) => {
    if (last?.text !== text) last = { text, done: update(text) };
    return last.done;
  };
}

export interface OakPage {
  id: string;
  name: string;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** The pages of a file; none when it has only one diagram. */
export function pagesOf(text: string): OakPage[] {
  // A file with pages says so, so most files do not have to be read for this.
  if (!text.includes('pages')) return [];
  const { data } = parse(text);
  if (!isObject(data) || !Array.isArray(data.pages)) return [];
  return data.pages.filter(isObject).flatMap(({ id, name }) => (typeof id === 'string' ? [{ id, name: typeof name === 'string' ? name : id }] : []));
}
