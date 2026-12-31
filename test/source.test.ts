import { describe, expect, test } from 'vitest';
import { onceForEachText, pagesOf, readBlock } from '../src/source.ts';

describe('what a block shows', () => {
  test.each([
    ['flow\na "A"', { text: 'flow\na "A"' }],
    ['file: maps/shop.oak', { file: 'maps/shop.oak' }],
    ['\n file:  my maps/shop.oak \r\npage: plan\n', { file: 'my maps/shop.oak', page: 'plan' }],
    ['file: a.oak\nother', { text: 'file: a.oak\nother' }],
    ['file: a.oak\npage: b\nmore', { text: 'file: a.oak\npage: b\nmore' }],
    ['', { text: '' }],
  ])('%j', (text, source) => {
    expect(readBlock(text)).toEqual(source);
  });
});

test('the pages of a file, with the id of the ones that have no name', () => {
  expect(pagesOf('pages "T"\n\npage a "One"\n  flow\n  x "X"\n\npage b\n  flow\n  y "Y"\n')).toEqual([{ id: 'a', name: 'One' }, { id: 'b', name: 'b' }]);
  expect(pagesOf('flow\na "A"')).toEqual([]);
  expect(pagesOf('nothing')).toEqual([]);
});

test('a viewer is asked once for a text, until it is another one', async () => {
  const asked: string[] = [];
  const update = onceForEachText(async (text) => void asked.push(text));
  await Promise.all([update('a'), update('a')]);
  await update('b');
  await update('a');
  expect(asked).toEqual(['a', 'b', 'a']);
});
