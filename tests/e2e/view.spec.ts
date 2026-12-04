import path from 'node:path';
import { expect, test } from '@playwright/test';
import { FIXTURES_DIR, launchPlectrum } from './helpers';

test.describe('View persistence and About notices [REQ-008, REQ-012, REQ-016]', () => {
  test('persists layout, zoom, and theme across launches and shows licence notices', async () => {
    const first = await launchPlectrum({
      filePath: path.join(FIXTURES_DIR, 'etude-e-minor.gp'),
    });
    const sharedUserData = first.userDataDir;

    try {
      const { page } = first;
      await expect(page.getByTestId('score-title')).toHaveText('Etude in E Minor', {
        timeout: 15000,
      });

      await page.getByTestId('layout-horizontal').click();
      await expect(page.getByTestId('layout-horizontal')).toHaveAttribute('aria-pressed', 'true');

      await page.getByTestId('btn-zoom-in').click();
      await page.getByTestId('btn-zoom-in').click();
      await expect(page.getByTestId('zoom-readout')).toHaveText('120%');

      await page.getByTestId('btn-settings').click();
      await expect(page.getByTestId('settings-modal')).toBeVisible();
      await page.getByTestId('tab-settings-appearance').click();
      await page.getByTestId('theme-option-light').click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
      await page.getByTestId('btn-close-modal').click();

      await page.getByTestId('btn-about').click();
      const about = page.getByTestId('about-modal');
      await expect(about).toBeVisible();
      await expect(about).toContainText('AGPL-3.0-or-later');
      await expect(about).toContainText('MPL-2.0');
      await expect(about).toContainText('SONiVOX');
      await expect(about).toContainText('Bravura');
      await page.getByTestId('btn-close-modal').click();
    } finally {
      await first.close(false);
    }

    const second = await launchPlectrum({
      userDataDir: sharedUserData,
      filePath: path.join(FIXTURES_DIR, 'etude-e-minor.gp'),
    });
    try {
      const { page } = second;
      await expect(page.getByTestId('score-title')).toHaveText('Etude in E Minor', {
        timeout: 15000,
      });
      await expect(page.getByTestId('layout-horizontal')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByTestId('zoom-readout')).toHaveText('120%');
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    } finally {
      await second.close(true);
    }
  });
});
