import defs from 'oak-format/assets/defs.svg';
import { LOCAL_ICONS } from 'oak-format/engine/local-icons.js';
import { TECH } from 'oak-format/engine/tech.js';

const LOCAL: ReadonlySet<string> = new Set(LOCAL_ICONS);
const FILE_START = 'export default ';
const SVG = 'xmlns="http://www.w3.org/2000/svg"';

export interface IconSymbol {
  symbol: string;
  /** It has its own colours, which need paper behind them on a dark surface. */
  isPainted: boolean;
}

/** The icon with this name when the engine itself draws it, without any file. */
export function localIcon(name: string): IconSymbol | undefined {
  const symbol = LOCAL.has(name) ? localSymbol(`i-${name}`) : undefined;
  return symbol === undefined ? undefined : { symbol, isPainted: false };
}

/** The icon that a suggestion names: the one of a technology, or an icon by its own name. */
export function iconNameOf(name: string): string {
  return LOCAL.has(name) ? name : (TECH.get(name)?.icon ?? name);
}

/** A `<symbol>` as a drawing of its own, so that nothing in the page has to be found by its id. */
export const asSvg = (symbol: string): string => symbol.replace('<symbol', `<svg ${SVG}`).replace(/<\/symbol>\s*$/, '</svg>');

const localSymbol = (id: string): string | undefined => new RegExp(`<symbol id="${id}"[\\s\\S]*?</symbol>`).exec(defs)?.[0];

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** What a file of icons says of one: its `<symbol>`, or the icon of the engine that stands for it. */
export function symbolIn(file: string, name: string): IconSymbol | undefined {
  const all: unknown = JSON.parse(file.slice(FILE_START.length).replace(/;\s*$/, ''));
  const entry = isObject(all) ? all[name] : undefined;
  if (!isObject(entry) || !isObject(entry.icon) || !isObject(entry.symbols)) return undefined;
  const { id, kind } = entry.icon;
  if (typeof id !== 'string') return undefined;
  const symbol = kind === 'local' ? localSymbol(id) : entry.symbols[id];
  return typeof symbol === 'string' ? { symbol, isPainted: kind !== 'local' } : undefined;
}
