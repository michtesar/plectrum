import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron } from '@playwright/test';
import type { ElectronApplication, Page } from '@playwright/test';

export const FIXTURES_DIR = path.resolve(process.cwd(), 'tests/fixtures');
export const MAIN_ENTRY = path.resolve(process.cwd(), 'out/main/index.js');

export interface LaunchedApp {
  app: ElectronApplication;
  page: Page;
  userDataDir: string;
  close: (cleanupDir?: boolean) => Promise<void>;
}

export async function launchPlectrum(options?: {
  userDataDir?: string;
  filePath?: string;
  extraArgs?: string[];
}): Promise<LaunchedApp> {
  const ownsDir = !options?.userDataDir;
  const userDataDir =
    options?.userDataDir ?? fs.mkdtempSync(path.join(os.tmpdir(), 'plectrum-e2e-'));

  const args = [MAIN_ENTRY, `--user-data-dir=${userDataDir}`, ...(options?.extraArgs ?? [])];
  if (options?.filePath) {
    args.push(options.filePath);
  }

  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined && key !== 'ELECTRON_RENDERER_URL' && key !== 'ELECTRON_RUN_AS_NODE') {
      env[key] = value;
    }
  }

  const app = await electron.launch({
    args,
    env,
  });

  const page = await app.firstWindow();
  await page.waitForLoadState('domcontentloaded');
  await page.getByTestId('folio-shell').waitFor({ state: 'visible' });

  return {
    app,
    page,
    userDataDir,
    close: async (cleanupDir = ownsDir) => {
      await app.close();
      if (cleanupDir) {
        fs.rmSync(userDataDir, { recursive: true, force: true });
      }
    },
  };
}
