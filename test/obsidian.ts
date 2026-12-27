import { spawn } from 'node:child_process';
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Page } from 'playwright';

/** Where Obsidian is. Without it, the tests that open the app are left out. */
export const OBSIDIAN = process.env.OBSIDIAN_PATH;

const VAULT_ID = 'oaktest';
const PORT = 9333;

export interface App {
  page: Page;
  /** Reloads the app as it is on a phone. */
  toPhone(): Promise<void>;
  close(): Promise<void>;
}

/** Opens Obsidian with its own profile and a new vault, both in a temporary folder: it does not touch the vaults of the user. */
export async function openObsidian(files: Readonly<Record<string, string>>, plugin: string): Promise<App> {
  if (!OBSIDIAN) throw new Error('OBSIDIAN_PATH is missing.');
  const home = await mkdtemp(join(tmpdir(), 'oak-obsidian-'));
  const [vault, profile] = [join(home, 'vault'), join(home, 'profile')];
  const config = join(vault, '.obsidian');
  await Promise.all([mkdir(join(config, 'plugins/oak-diagrams'), { recursive: true }), mkdir(profile, { recursive: true })]);
  await Promise.all([
    ...Object.entries(files).map(([name, text]) => writeFile(join(vault, name), text)),
    ...['main.js', 'manifest.json', 'styles.css'].map((file) => cp(join(plugin, file), join(config, 'plugins/oak-diagrams', file))),
    writeFile(join(config, 'community-plugins.json'), '["oak-diagrams"]'),
    writeFile(join(profile, 'obsidian.json'), JSON.stringify({ vaults: { [VAULT_ID]: { path: vault, ts: 1, open: true } }, updateDisabled: true })),
  ]);
  const child = spawn(OBSIDIAN, [`--user-data-dir=${profile}`, `--remote-debugging-port=${PORT}`], { stdio: 'ignore' });
  const ended = new Promise<void>((resolve) => child.once('exit', () => resolve()));
  const connect = async (tries: number): ReturnType<typeof chromium.connectOverCDP> =>
    chromium.connectOverCDP(`http://127.0.0.1:${PORT}`).catch(async (error: unknown) => {
      if (tries === 0) throw error;
      await new Promise((done) => setTimeout(done, 500));
      return connect(tries - 1);
    });
  const browser = await connect(40);
  const [context] = browser.contexts();
  if (!context) throw new Error('Obsidian has no window.');
  const page = context.pages()[0] ?? (await context.waitForEvent('page'));
  // The user of a new vault has to say that its plugins are trusted.
  await page.evaluate((id) => localStorage.setItem(`enable-plugin-${id}`, 'true'), VAULT_ID);
  await page.reload();
  const waitForPlugin = (): Promise<unknown> => page.waitForFunction(`globalThis.app?.plugins?.plugins?.['oak-diagrams'] !== undefined && app.workspace.layoutReady`, undefined, { timeout: 30_000 });
  await waitForPlugin();
  return {
    page,
    async toPhone() {
      const session = await context.newCDPSession(page);
      await session.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: false });
      const reloaded = page.waitForEvent('load');
      await page.evaluate('void setTimeout(() => app.emulateMobile(true), 50)');
      await reloaded;
      await waitForPlugin();
    },
    async close() {
      await browser.close();
      child.kill();
      await ended;
      await rm(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
}
