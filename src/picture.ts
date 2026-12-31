import { mount, type OakTheme, type OakViewer } from 'oak-format/embedded';
import { Component, type App } from 'obsidian';
import { icons } from './icons.ts';
import { onceForEachText } from './source.ts';
import { lang } from './texts.ts';

const themeOf = (element: HTMLElement): OakTheme => (element.ownerDocument.body.classList.contains('theme-dark') ? 'dark' : 'light');

/** What a viewer cannot change once it is made. */
interface Setting {
  theme: OakTheme;
  document: Document;
  page: string | undefined;
}

/** A diagram that follows the theme and the window of Obsidian. */
export class Picture extends Component {
  private viewer: OakViewer | undefined;
  private setting: Setting | undefined;
  private text: string | undefined;
  private page: string | undefined;
  private update: ((text: string) => Promise<unknown>) | undefined;

  constructor(
    private readonly app: App,
    private readonly place: HTMLElement,
  ) {
    super();
  }

  override onload(): void {
    this.registerEvent(this.app.workspace.on('css-change', () => void this.draw()));
    this.registerEvent(icons.on('back', () => this.redraw()));
    this.register(this.place.onNodeInserted(() => void this.draw()));
    this.register(this.place.onWindowMigrated(() => void this.draw()));
  }

  override onunload(): void {
    this.clear();
  }

  /** Resolves when the diagram, or what is wrong in its text, is on the screen. */
  show(text: string, page?: string): Promise<void> {
    this.text = text;
    this.page = page;
    return this.draw();
  }

  clear(): void {
    this.viewer?.destroy();
    this.viewer = undefined;
    this.setting = undefined;
    this.text = undefined;
    this.place.empty();
  }

  /** The same text again, with the icons that were missing. */
  private redraw(): void {
    this.setting = undefined;
    void this.draw();
  }

  private async draw(): Promise<void> {
    const { place, text, page } = this;
    if (text === undefined) return;
    const next: Setting = { theme: themeOf(place), document: place.ownerDocument, page };
    const now = this.setting;
    if (!this.viewer || now?.theme !== next.theme || now.document !== next.document || now.page !== next.page) {
      this.viewer?.destroy();
      const viewer = mount(place, text, { theme: next.theme, page, background: 'transparent', lang: lang() });
      this.viewer = viewer;
      this.setting = next;
      // The viewer itself shows what is wrong.
      this.update = onceForEachText((now) => viewer.update(now).catch(() => undefined));
    }
    await this.update?.(text);
  }
}
