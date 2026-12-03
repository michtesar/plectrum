import path from 'node:path';
import { expect, test } from '@playwright/test';
import { FIXTURES_DIR, launchPlectrum } from './helpers';

test.describe('Keyboard shortcuts and shortcuts sheet [REQ-014, NFR-006]', () => {
  test('triggers core actions via keyboard shortcuts and displays shortcuts sheet', async () => {
    const launched = await launchPlectrum({
      filePath: path.join(FIXTURES_DIR, 'etude-e-minor.gp'),
    });
    try {
      const { page } = launched;
      await expect(page.getByTestId('score-title')).toHaveText('Etude in E Minor', {
        timeout: 15000,
      });

      await page.keyboard.press(']');
      await expect(page.getByTestId('speed-value')).toHaveText('105%');
      await page.keyboard.press('[');
      await expect(page.getByTestId('speed-value')).toHaveText('100%');

      await page.keyboard.press('l');
      await expect(page.getByTestId('btn-loop')).toHaveAttribute('aria-pressed', 'true');
      await page.keyboard.press('l');
      await expect(page.getByTestId('btn-loop')).toHaveAttribute('aria-pressed', 'false');

      await page.keyboard.press('m');
      await expect(page.getByTestId('btn-metronome')).toHaveAttribute('aria-pressed', 'true');

      await page.keyboard.press('c');
      await expect(page.getByTestId('btn-countin')).toContainText('1 bar');

      await page.keyboard.press('Shift+?');
      const modal = page.getByTestId('shortcuts-modal');
      await expect(modal).toBeVisible();
      await expect(modal).toContainText('Space');
      await expect(modal).toContainText('Play / Pause');
      await page.keyboard.press('Escape');
      await expect(modal).toBeHidden();
    } finally {
      await launched.close();
    }
  });
});
