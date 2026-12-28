import type { Extension } from '@codemirror/state';
import { langFrom } from 'oak-format/engine/i18n/lang.js';
import { lang } from '../texts.ts';
import { blocksOfFile, blocksOfNote } from './blocks.ts';
import { codeColors } from './colors.ts';
import { codeProblems, problemPanel } from './problems.ts';
import { fileSuggestions } from './suggestions.ts';

langFrom(lang);

export { NoteSuggestions } from './suggestions.ts';

/** The help for a file that is open in its own view. */
export const fileCode: Extension = [codeColors(blocksOfFile), codeProblems(blocksOfFile), problemPanel, fileSuggestions];

/** The help for the `oak` blocks of the notes. The rest of a note stays as it is. */
export const noteCode: Extension = [codeColors(blocksOfNote), codeProblems(blocksOfNote)];
