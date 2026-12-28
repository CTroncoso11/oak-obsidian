import { suggestAt } from 'oak-format/engine/analysis/suggest-at.js';
import type { Suggestions } from 'oak-format/engine/analysis/types.js';
import type { CodeBlock } from './blocks.ts';

/**
 * Whether the list opens by itself. Enter takes what it marks, so it stays closed where a person may only want another line: with nothing
 * written, unless something must follow, and when a word is already whole.
 */
export function opensAlone(text: string, at: number, { prefix, items }: Suggestions): boolean {
  if (prefix !== '') return !items.some(({ label }) => label === prefix);
  const line = text.slice(text.lastIndexOf('\n', at - 1) + 1, at);
  return /(?:[[:,>]|\{\{)\s*$/.test(line);
}

export function suggestionsAt(block: CodeBlock | undefined, at: number, isAsked: boolean): Suggestions | undefined {
  if (!block) return undefined;
  const found = suggestAt(block.text, at - block.from);
  return found && found.items.length > 0 && (isAsked || opensAlone(block.text, at - block.from, found)) ? found : undefined;
}
