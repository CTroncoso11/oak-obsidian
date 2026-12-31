import { describe, expect, test } from 'vitest';
import { opensAlone, problemsOf, suggestionsAt } from '../src/code/asked.ts';
import { noteBlocks } from '../src/code/blocks.ts';

const texts = (note: string): string[] => noteBlocks(note).map(({ from, to, text }) => {
  expect(note.slice(from, to)).toBe(text);
  return text;
});

describe('the oak blocks of a note', () => {
  test('are found with their exact place', () => {
    expect(texts('# A\n\n```oak\nflow\na "A"\n```\n\ntext\n\n~~~ oak\nflow\n~~~\n')).toEqual(['flow\na "A"', 'flow']);
  });
  test('an empty one has a place to write', () => {
    expect(texts('```oak\n```\n')).toEqual(['']);
    expect(texts('```oak\n\n```\n')).toEqual(['']);
  });
  test('one that is not closed does not take the rest of the note', () => {
    expect(texts('```oak\nflow\n\n# The note goes on\n')).toEqual([]);
  });
  test('other languages, examples inside of a longer fence, files, JSON and quotes are left alone', () => {
    expect(texts('```js\noak\n```\n````markdown\n```oak\nflow\n```\n````\n```oak\nfile: a.oak\n```\n```oak\n{"type":"flow"}\n```\n> ```oak\n> flow\n> ```\n```oakley\nflow\n```\n')).toEqual([]);
  });
});

describe('the list opens by itself', () => {
  const at = (text: string, isAsked = false): string[] | undefined => {
    const offset = text.indexOf('|');
    const whole = text.replace('|', '');
    return suggestionsAt({ from: 10, to: 10 + whole.length, text: whole }, 10 + offset, isAsked)?.items.map(({ label }) => label);
  };
  test('while a word is written and where something must follow', () => {
    expect(at('flow\na "A" [te|]')).toContain('tech');
    expect(at('flow\na "A" [tech: |]')).toContain('react');
    expect(at('flow\na "A"\nb "B"\na -> |')).toContain('b');
  });
  test('but not in an empty line, after a whole word or at the end of a line, where Enter must only make a line', () => {
    expect(at('flow\n|')).toBeUndefined();
    expect(at('flow|')).toBeUndefined();
    expect(at('flow\na "A"|')).toBeUndefined();
    expect(at('flow\na "A"\nb "B"\na -> b|')).toBeUndefined();
  });
  test('and it opens in an empty line when a person asks for it', () => {
    expect(at('flow\n|', true)?.length).toBeGreaterThan(3);
  });
  test('it opens after the two braces of a value, from the engine list', () => {
    const line = 'architecture right format 4\ntitle "API {{';
    const found = { from: line.length - 2, to: line.length, prefix: '', items: [{ label: 'version', insert: 'version}}', help: 'a value', picture: { kind: 'glyph' as const, name: 'key' as const } }] };
    expect(opensAlone(line, line.length, found)).toBe(true);
    expect(opensAlone('flow\na "A"', 10, found)).toBe(false);
  });
});

test('a text that did not change is not analyzed again', () => {
  const problems = problemsOf('flow\na ->');
  expect(problems.length).toBeGreaterThan(0);
  expect(problemsOf('flow\na ->')).toBe(problems);
});
