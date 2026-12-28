import { forEachDiagnostic, linter, setDiagnosticsEffect, type Diagnostic } from '@codemirror/lint';
import type { EditorState, Extension } from '@codemirror/state';
import { showPanel, type EditorView, type Panel } from '@codemirror/view';
import { analyze } from 'oak-format/engine/analysis/analyze.js';
import type { Fix, Problem } from 'oak-format/engine/analysis/types.js';
import { texts } from '../texts.ts';
import type { BlocksOf, CodeBlock } from './blocks.ts';

const WAIT_MS = 500;

function fixLabel(fix: Fix): string {
  const { fixes } = texts();
  switch (fix.kind) {
    case 'use':
      return fixes.use(fix.word);
    case 'create':
      return fixes.create(fix.name);
    case 'close':
      return fixes.close(fix.text.trim());
    case 'add':
      return fixes.add(fix.text.trim());
    case 'remove':
      return fixes.remove;
  }
}

/** Where the text that a fix was made for is now: something above it may have changed. Undefined when the text is another one. */
function placeOf(state: EditorState, { from, text }: CodeBlock, blocksOf: BlocksOf): number | undefined {
  const [nearest] = blocksOf(state.doc)
    .filter((block) => block.text === text)
    .sort((a, b) => Math.abs(a.from - from) - Math.abs(b.from - from));
  return nearest?.from;
}

/** Offsets of a problem in its block, whose lines and columns start at 1. */
function rangeOf({ line, col, endCol }: Problem, starts: readonly number[], length: number): { from: number; to: number } {
  const start = starts[line - 1] ?? length;
  const from = Math.min(start + col - 1, length);
  return { from, to: Math.min(Math.max(from, start + endCol - 1), length) };
}

/** The message in the balloon of CodeMirror. That balloon has no class of its own to style, so it gets ours once the message is in it. */
function messageOf(text: string): HTMLElement {
  const message = createSpan({ text });
  queueMicrotask(() => {
    message.closest('.cm-diagnostic')?.addClass('oak-diagrams-problem');
    message.closest('.cm-tooltip-hover')?.addClass('oak-diagrams-balloon');
  });
  return message;
}

function diagnosticsOf(block: CodeBlock, blocksOf: BlocksOf): Diagnostic[] {
  const starts = [0, ...[...block.text.matchAll(/\n/g)].map(({ index }) => index + 1)];
  return analyze(block.text, 'oak').problems.map((problem) => {
    const { from, to } = rangeOf(problem, starts, block.text.length);
    return {
      from: block.from + from,
      to: block.from + to,
      severity: problem.isNotice ? 'warning' : 'error',
      message: problem.message,
      markClass: 'oak-diagrams-wrong',
      renderMessage: () => messageOf(problem.message),
      actions: problem.fixes.slice(0, 3).map((fix) => ({
        name: fixLabel(fix),
        apply(view: EditorView) {
          const start = placeOf(view.state, block, blocksOf);
          if (start === undefined) return;
          view.dispatch({ changes: fix.edits.map((edit) => ({ from: start + edit.from, to: start + edit.to, insert: edit.insert })), userEvent: 'input.fix' });
          view.focus();
        },
      })),
    };
  });
}

/** Underlines what is wrong. Its message comes with the pointer or a tap, with what puts it right. */
export function codeProblems(blocksOf: BlocksOf): Extension {
  return linter((view) => blocksOf(view.state.doc).flatMap((block) => diagnosticsOf(block, blocksOf)), { delay: WAIT_MS });
}

interface Told {
  from: number;
  to: number;
  diagnostic: Diagnostic;
}

/** One problem at a time under the text, for the phone and for who does not use the pointer: the first from the line of the caret. */
function problemBar(view: EditorView): Panel {
  const dom = createDiv({ cls: 'oak-diagrams-bar', attr: { 'aria-live': 'polite' } });
  let told: Told[] = [];
  let at = 0;

  const go = (index: number): void => {
    const next = told[index];
    if (!next) return;
    view.dispatch({ selection: { anchor: next.from }, scrollIntoView: true });
    view.focus();
  };
  const show = (): void => {
    dom.empty();
    const now = told[at];
    dom.toggle(now !== undefined);
    if (!now) return;
    const { message, severity, actions = [] } = now.diagnostic;
    dom.toggleClass('is-warning', severity === 'warning');
    dom.createSpan({ cls: 'oak-diagrams-bar-text', text: message });
    const [fix] = actions;
    if (fix) dom.createEl('button', { cls: 'mod-cta', text: fix.name }).addEventListener('click', () => fix.apply(view, now.from, now.to));
    else dom.createEl('button', { text: texts().goTo }).addEventListener('click', () => go(at));
    if (told.length > 1) {
      const place = texts().problemOf(at + 1, told.length);
      dom.createEl('button', { text: place, attr: { 'aria-label': `${texts().nextProblem} (${place})` } }).addEventListener('click', () => go((at + 1) % told.length));
    }
  };
  const read = (state: EditorState): void => {
    told = [];
    forEachDiagnostic(state, (diagnostic, from, to) => told.push({ from, to, diagnostic }));
    const line = state.doc.lineAt(state.selection.main.head).from;
    at = Math.max(
      0,
      told.findIndex(({ from }) => from >= line),
    );
  };
  read(view.state);
  show();
  return {
    dom,
    update({ state, selectionSet, transactions }) {
      if (!selectionSet && !transactions.some(({ effects }) => effects.some((effect) => effect.is(setDiagnosticsEffect)))) return;
      const before = told[at]?.diagnostic;
      const count = told.length;
      read(state);
      if (told[at]?.diagnostic !== before || told.length !== count) show();
    },
  };
}

export const problemPanel: Extension = showPanel.of(problemBar);
