import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { FIXTURES_DIR, launchPlectrum } from './helpers';

const EVIDENCE_DIR = path.resolve(process.cwd(), 'docs/evidence/1');

test.describe('UI Evidence Screenshots [Folio Variant B]', () => {
  test('captures all required screens in docs/evidence/1/', async () => {
    fs.mkdirSync(EVIDENCE_DIR, { recursive: true });

    const empty = await launchPlectrum();
    try {
      const { page } = empty;
      await page.setViewportSize({ width: 1240, height: 820 });
      await expect(page.getByTestId('first-run-banner')).toBeVisible({ timeout: 10000 });
      await page.screenshot({ path: path.join(EVIDENCE_DIR, 'first-run-download.png') });

      await page.getByTestId('btn-dismiss-firstrun').click();
      await expect(page.getByTestId('first-run-banner')).toBeHidden();
      await page.screenshot({ path: path.join(EVIDENCE_DIR, 'empty-state.png') });
    } finally {
      await empty.close();
    }

    const player = await launchPlectrum({
      filePath: path.join(FIXTURES_DIR, 'etude-e-minor.gp'),
    });
    try {
      const { page } = player;
      await page.setViewportSize({ width: 1240, height: 820 });
      await expect(page.getByTestId('score-title')).toHaveText('Etude in E Minor', {
        timeout: 15000,
      });
      await expect(page.locator('[data-testid="alphatab-host"] svg').first()).toBeVisible({
        timeout: 15000,
      });
      await page.getByTestId('btn-dismiss-firstrun').click();
      await page.getByTestId('btn-metronome').click();
      await page.waitForTimeout(300);

      await page.getByTestId('btn-settings').click();
      await page.getByTestId('tab-settings-appearance').click();
      await page.getByTestId('theme-option-dark').click();
      await page.getByTestId('btn-close-modal').click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(EVIDENCE_DIR, 'main-player-dark.png') });

      await page.getByTestId('btn-settings').click();
      await page.getByTestId('tab-settings-appearance').click();
      await page.getByTestId('theme-option-light').click();
      await page.getByTestId('btn-close-modal').click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(EVIDENCE_DIR, 'main-player-light.png') });

      await page.getByTestId('btn-settings').click();
      await page.getByTestId('tab-settings-sound').click();
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(EVIDENCE_DIR, 'settings.png') });
    } finally {
      await player.close();
    }

    const errApp = await launchPlectrum({
      filePath: path.join(FIXTURES_DIR, 'corrupt-garbage.gp'),
    });
    try {
      const { page } = errApp;
      await page.setViewportSize({ width: 1240, height: 820 });
      await expect(page.getByTestId('error-state')).toBeVisible({ timeout: 15000 });
      await page.getByTestId('btn-dismiss-firstrun').click();
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(EVIDENCE_DIR, 'error-state.png') });
    } finally {
      await errApp.close();
    }
  });
});
