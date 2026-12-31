import { analyze } from 'oak-format/engine/analysis/analyze.js';
import { platform as ofNode } from 'oak-format/engine/platform/index.js';
import { beforeAll, describe, expect, test } from 'vitest';
import { platform } from '../src/code/platform.ts';

const problemsWith = (icon: string): number => analyze(`flow right\na "A" [icon: "${icon}"]\n`, 'oak').problems.length;

describe('the icons that a text names', () => {
  // As the build does.
  beforeAll(() => void Object.assign(ofNode, platform));

  test.each(['si:github', 'cloud:gcp-vpc', 'aws4:iot-core', 'db'])('%s is not told as wrong', (icon) => expect(problemsWith(icon)).toBe(0));
  test.each(['si:nope', 'aws4:nope', 'nope:x', 'constructor:x'])('%s is', (icon) => expect(problemsWith(icon)).toBe(1));
});
