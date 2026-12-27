import { MarkdownRenderChild, TFile, type App, type TAbstractFile } from 'obsidian';
import { Picture } from './picture.ts';
import { readBlock, type BlockSource } from './source.ts';
import { texts } from './texts.ts';

/** An `oak` block of a note. */
export class OakBlock extends MarkdownRenderChild {
  private readonly picture: Picture;
  private readonly source: BlockSource;
  private readonly message: HTMLElement;
  private shown: string | undefined;

  constructor(
    private readonly app: App,
    element: HTMLElement,
    text: string,
    private readonly notePath: string,
  ) {
    super(element);
    element.addClass('oak-diagrams-block');
    this.message = element.createDiv({ cls: 'oak-diagrams-message' });
    this.message.hide();
    this.picture = this.addChild(new Picture(app, element.createDiv()));
    this.source = readBlock(text);
  }

  override onload(): void {
    if (!('file' in this.source)) return;
    const { vault } = this.app;
    const follow = (changed: TAbstractFile, oldPath?: string): void => {
      if (changed.path === this.shown || oldPath === this.shown || this.file() === changed) void this.show();
    };
    this.registerEvent(vault.on('modify', follow));
    this.registerEvent(vault.on('create', follow));
    this.registerEvent(vault.on('delete', follow));
    this.registerEvent(vault.on('rename', follow));
  }

  async show(): Promise<void> {
    if ('text' in this.source) return this.picture.show(this.source.text);
    const file = this.file();
    this.shown = file?.path;
    this.message.toggle(!file);
    if (file) return this.picture.show(await this.app.vault.cachedRead(file), this.source.page);
    this.picture.clear();
    this.message.setText(texts().noFile(this.source.file));
  }

  private file(): TFile | undefined {
    if (!('file' in this.source)) return undefined;
    const { file } = this.source;
    const found = this.app.metadataCache.getFirstLinkpathDest(file, this.notePath) ?? this.app.vault.getAbstractFileByPath(file);
    return found instanceof TFile ? found : undefined;
  }
}
