import path from 'node:path';
import { expect, test } from '@playwright/test';
import { FIXTURES_DIR, launchPlectrum } from './helpers';

test.describe('File opening & associations [REQ-001]', () => {
  const supported = [
    ['etude-e-minor.gp', 'Etude in E Minor'],
    ['etude-e-minor.gpx', 'Etude in E Minor'],
    ['study-gp5.gp5', 'Study in E Minor (GP5)'],
    ['study-gp4.gp4', 'Study in E Minor (GP4)'],
    ['study-gp3.gp3', 'Study in E Minor (GP3)'],
  ] as const;

  for (const [fixture, expectedTitle] of supported) {
    test(`opens ${fixture} via file-association launch argument`, async () => {
      const launched = await launchPlectrum({
        filePath: path.join(FIXTURES_DIR, fixture),
      });
      try {
        await expect(launched.page.getByTestId('score-title')).toHaveText(expectedTitle, {
          timeout: 15000,
        });
        await expect(
          launched.page.locator('[data-testid="alphatab-host"] svg').first(),
        ).toBeVisible({
          timeout: 15000,
        });
      } finally {
        await launched.close();
      }
    });
  }

  test('records opened file in Open Recent and reopens it after relaunch', async () => {
    const first = await launchPlectrum({
      filePath: path.join(FIXTURES_DIR, 'etude-e-minor.gp'),
    });
    const sharedUserData = first.userDataDir;
    try {
      await expect(first.page.getByTestId('score-title')).toHaveText('Etude in E Minor', {
        timeout: 15000,
      });
    } finally {
      await first.close(false);
    }

    const second = await launchPlectrum({ userDataDir: sharedUserData });
    try {
      await expect(second.page.getByTestId('empty-state')).toBeVisible();
      const recentItem = second.page.getByTestId('recent-item').first();
      await expect(recentItem).toContainText('Etude in E Minor');
      await recentItem.click();
      await expect(second.page.getByTestId('score-title')).toHaveText('Etude in E Minor', {
        timeout: 15000,
      });
    } finally {
      await second.close(true);
    }
  });
});
