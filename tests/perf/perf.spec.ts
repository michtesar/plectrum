import path from 'node:path';
import { expect, test } from '@playwright/test';
import { FIXTURES_DIR, launchPlectrum } from '../e2e/helpers';

test.describe('Performance thresholds & PDF export [NFR-001, NFR-002, REQ-011]', () => {
  test('meets cold start <= 2s, renders 6-track fixture, seek latency <= 200ms, and generates PDF', async () => {
    const t0 = performance.now();
    const launched = await launchPlectrum();
    const coldStartMs = Math.round(performance.now() - t0);
    console.log(`[PERF] Cold start to interactive window: ${coldStartMs} ms`);

    try {
      expect(coldStartMs).toBeLessThanOrEqual(2000);
    } finally {
      await launched.close();
    }

    const sixTrack = await launchPlectrum({
      filePath: path.join(FIXTURES_DIR, 'ensemble-six-tracks.gp'),
    });
    try {
      const { app, page } = sixTrack;
      await expect(page.getByTestId('score-title')).toHaveText('Folio Sextet', {
        timeout: 15000,
      });
      await expect(page.locator('[data-testid^="track-card-"]')).toHaveCount(6);
      await expect(page.locator('[data-testid="alphatab-host"] svg').first()).toBeVisible({
        timeout: 15000,
      });

      const seekStart = performance.now();
      await page.getByTestId('bar-chip-2').click();
      const seekLatencyMs = Math.round(performance.now() - seekStart);
      console.log(`[PERF] 6-track bar seek latency: ${seekLatencyMs} ms`);
      expect(seekLatencyMs).toBeLessThanOrEqual(200);

      const pdfBytes = await app.evaluate(async ({ BrowserWindow }) => {
        const win = BrowserWindow.getAllWindows()[0];
        if (!win) throw new Error('No window');
        const buf = await win.webContents.printToPDF({ printBackground: true, pageSize: 'A4' });
        return Array.from(buf.subarray(0, 8));
      });
      const header = Buffer.from(pdfBytes).toString('ascii');
      expect(header.startsWith('%PDF-')).toBe(true);
    } finally {
      await sixTrack.close();
    }
  });
});
