import path from 'node:path';
import { expect, test } from '@playwright/test';
import { FIXTURES_DIR, launchPlectrum } from './helpers';

test.describe('Score rendering and error isolation [REQ-002, SEC-003]', () => {
  test('renders tracks matching fixture and switches notation/tab/both modes', async () => {
    const launched = await launchPlectrum({
      filePath: path.join(FIXTURES_DIR, 'etude-e-minor.gp'),
    });
    try {
      const { page } = launched;
      await expect(page.getByTestId('score-title')).toHaveText('Etude in E Minor', {
        timeout: 15000,
      });

      const trackCards = page.locator('[data-testid^="track-card-"]');
      await expect(trackCards).toHaveCount(4);
      await expect(page.getByTestId('track-card-0')).toContainText('Lead Guitar');
      await expect(page.getByTestId('track-card-1')).toContainText('Rhythm Guitar');
      await expect(page.getByTestId('track-card-2')).toContainText('Electric Bass');
      await expect(page.getByTestId('track-card-3')).toContainText('Drums');

      await page.getByTestId('stave-mode-notation').click();
      await expect(page.getByTestId('stave-mode-notation')).toHaveAttribute('aria-pressed', 'true');

      await page.getByTestId('stave-mode-tab').click();
      await expect(page.getByTestId('stave-mode-tab')).toHaveAttribute('aria-pressed', 'true');

      await page.getByTestId('stave-mode-both').click();
      await expect(page.getByTestId('stave-mode-both')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('[data-testid="alphatab-host"] svg').first()).toBeVisible();
    } finally {
      await launched.close();
    }
  });

  test('shows clean error state for corrupt file without crashing', async () => {
    const launched = await launchPlectrum({
      filePath: path.join(FIXTURES_DIR, 'corrupt-garbage.gp'),
    });
    try {
      const { page } = launched;
      await expect(page.getByTestId('error-state')).toBeVisible({ timeout: 15000 });
      await expect(page.getByTestId('error-detail')).not.toBeEmpty();
      await expect(page.getByTestId('titlebar')).toBeVisible();
    } finally {
      await launched.close();
    }
  });
});
