import { iconFiles } from 'oak-format/embedded';
import { shardOf } from 'oak-format/engine/model/icons/shards.js';
import { icons } from '../icons.ts';
import { asSvg, iconNameOf, localIcon, symbolIn, type IconSymbol } from './symbols.ts';

interface Logo {
  svg: SVGElement;
  isPainted: boolean;
}

function drawn({ symbol, isPainted }: IconSymbol): Logo | undefined {
  const svg = new DOMParser().parseFromString(asSvg(symbol), 'image/svg+xml').documentElement;
  return svg.instanceOf(SVGElement) ? { svg, isPainted } : undefined;
}

async function find(name: string): Promise<Logo | undefined> {
  const local = localIcon(name);
  if (local) return drawn(local);
  const file = iconFiles()[shardOf(name)];
  const found = file && symbolIn(await icons.read(file), name);
  return found && drawn(found);
}

const known = new Map<string, Promise<Logo | undefined>>();

/** The logo of an icon; undefined when there is none, or its file cannot come now. */
async function logoOf(name: string): Promise<Logo | undefined> {
  const asked = known.get(name) ?? find(name);
  known.set(name, asked);
  try {
    return await asked;
  } catch {
    known.delete(name);
    return undefined;
  }
}

/** Puts the logo in `place`, in place of what it has, once a person can see it: a list has many more rows than those on the screen. */
export function showLogo(place: HTMLElement, name: string): void {
  const Observer = place.ownerDocument.defaultView?.IntersectionObserver ?? IntersectionObserver;
  const observer = new Observer((entries) => {
    if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
    observer.disconnect();
    void logoOf(iconNameOf(name)).then((logo) => {
      if (!logo) return;
      place.replaceChildren(logo.svg.cloneNode(true));
      place.toggleClass('is-painted', logo.isPainted);
    });
  });
  observer.observe(place);
}
