import type { Platform } from 'oak-format/engine/platform/types.js';

const notHere = (): never => {
  throw new Error('This part of the engine only reads texts: the drawings come from oak-format/embedded.');
};

/** The build puts it in place of the platform of Node. Reading a text asks nothing of it. */
export const platform: Platform = {
  theme: notHere,
  icons: { resolve: () => undefined, symbol: () => undefined },
  elk: notHere,
  lang: { run: (_lang, draw) => draw(), current: () => undefined },
  files: { read: notHere, resolve: notHere },
};
