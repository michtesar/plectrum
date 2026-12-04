import path from 'node:path';
import { expect, test } from '@playwright/test';
import { FIXTURES_DIR, launchPlectrum } from './helpers';

test.describe('Transport, speed, mixer, loop, metronome & count-in [REQ-003..REQ-007]', () => {
  test('toggles playback, seeks, adjusts speed, metronome, count-in, and persists mix/loop', async () => {
    const first = await launchPlectrum({
      filePath: path.join(FIXTURES_DIR, 'etude-e-minor.gp'),
    });
    const sharedUserData = first.userDataDir;

    try {
      const { page } = first;
      await expect(page.getByTestId('score-title')).toHaveText('Etude in E Minor', {
        timeout: 15000,
      });

      await page.getByTestId('bar-chip-2').click();
      await page.getByTestId('btn-play').click();
      await expect(page.getByTestId('btn-play')).toContainText('❚❚', { timeout: 10000 });
      await page.waitForTimeout(500);
      await page.keyboard.press('Space');
      await expect(page.getByTestId('btn-play')).toContainText('▶', { timeout: 5000 });

      await page.getByTestId('speed-slider').fill('125');
      await expect(page.getByTestId('speed-value')).toHaveText('125%');

      await page.getByTestId('btn-metronome').click();
      await expect(page.getByTestId('btn-metronome')).toHaveAttribute('aria-pressed', 'true');

      await page.getByTestId('btn-countin').click();
      await expect(page.getByTestId('btn-countin')).toContainText('1 bar');
      await page.getByTestId('btn-countin').click();
      await expect(page.getByTestId('btn-countin')).toContainText('2 bars');

      await page.getByTestId('track-mute-1').click();
      await expect(page.getByTestId('track-mute-1')).toHaveAttribute('aria-pressed', 'true');

      const bar1 = page.getByTestId('bar-chip-1');
      const bar3 = page.getByTestId('bar-chip-3');
      const box1 = await bar1.boundingBox();
      const box3 = await bar3.boundingBox();
      expect(box1 && box3).toBeTruthy();
      if (box1 && box3) {
        await page.mouse.move(box1.x + box1.width / 2, box1.y + box1.height / 2);
        await page.mouse.down();
        await page.mouse.move(box3.x + box3.width / 2, box3.y + box3.height / 2);
        await page.mouse.up();
      }
      await expect(page.getByTestId('btn-loop')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByTestId('btn-loop')).toContainText('2–4');

      await page.waitForTimeout(600);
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
      await expect(page.getByTestId('track-mute-1')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByTestId('btn-loop')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByTestId('btn-loop')).toContainText('2–4');
    } finally {
      await second.close(true);
    }
  });
});
