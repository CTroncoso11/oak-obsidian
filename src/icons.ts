import { iconFiles, type IconFile } from 'oak-format/embedded';
import { Events, requestUrl } from 'obsidian';

const DATABASE = 'oak-diagrams';
const STORE = 'icons';
const AT_ONCE = 6;
const TIME_LIMIT_MS = 20_000;

const done = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('The database did not answer.'));
  });

/**
 * The files of icons, which are too big to come with the plugin. All are downloaded once and kept in this computer, outside
 * of the vault. It tells `back` when the icons that some diagram missed are here.
 */
class IconFiles extends Events {
  private database: Promise<IDBDatabase> | undefined;
  private filling: Promise<void> | undefined;
  private isMissed = false;
  private isClosed = false;

  readonly read = async (file: IconFile): Promise<string> => {
    const kept = await this.kept(file).catch(() => undefined);
    if (kept !== undefined) return kept;
    try {
      return await this.download(file);
    } catch (error) {
      this.isMissed = true;
      throw error;
    }
  };

  /** Downloads what is not here yet. Without a connection it stops, and goes on the next time. */
  fill(): Promise<void> {
    this.isClosed = false;
    this.filling ??= this.fillAll()
      .catch(() => undefined)
      .finally(() => (this.filling = undefined));
    return this.filling;
  }

  close(): void {
    this.isClosed = true;
    this.database?.then((database) => database.close(), () => undefined);
    this.database = undefined;
  }

  private async fillAll(): Promise<void> {
    const here = new Set(await done((await this.store('readonly')).getAllKeys()));
    const left = iconFiles().filter(({ hash }) => !here.has(hash));
    const work = async (): Promise<void> => {
      for (let file = left.pop(); file && !this.isClosed; file = left.pop()) await this.download(file);
    };
    await Promise.all(Array.from({ length: AT_ONCE }, work));
    if (!this.isMissed || this.isClosed) return;
    this.isMissed = false;
    this.trigger('back');
  }

  private async kept(file: IconFile): Promise<string | undefined> {
    const text: unknown = await done((await this.store('readonly')).get(file.hash));
    return typeof text === 'string' && file.isRight(text) ? text : undefined;
  }

  private async download(file: IconFile): Promise<string> {
    const late = new Promise<never>((_resolve, reject) => window.setTimeout(() => reject(new Error('The icons took too long.')), TIME_LIMIT_MS));
    const { text } = await Promise.race([requestUrl(file.url), late]);
    if (!file.isRight(text)) throw new Error('The icons are not the right ones.');
    await this.store('readwrite').then((store) => done(store.put(text, file.hash))).catch(() => undefined);
    return text;
  }

  private async store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
    this.database ??= this.open();
    return (await this.database).transaction(STORE, mode).objectStore(STORE);
  }

  private open(): Promise<IDBDatabase> {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    return done(request);
  }
}

export const icons = new IconFiles();
