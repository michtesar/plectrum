import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SettingsStore } from '../../src/main/settings';
import { SoundManager } from '../../src/main/sounds';

const FALLBACK_SF2 = path.resolve(process.cwd(), 'resources/fallback.sf2');
const VALID_SF3 = path.resolve(
  process.cwd(),
  'node_modules/@coderline/alphatab/dist/soundfont/sonivox.sf3',
);
const CORRUPT_SF2 = path.resolve(process.cwd(), 'tests/fixtures/corrupt-soundfont.sf2');
const UNSUPPORTED_TXT = path.resolve(process.cwd(), 'tests/fixtures/unsupported.txt');

describe('User SoundFont import & validation [REQ-010, SEC-003]', () => {
  it('imports valid .sf2 and .sf3 files and switches active source', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'plectrum-sf-import-'));
    try {
      const settingsStore = new SettingsStore(tmpDir);
      const manager = new SoundManager({
        soundsDir: path.join(tmpDir, 'sounds'),
        fallbackPath: FALLBACK_SF2,
        settingsStore,
      });

      const sf2Result = manager.importUserSoundFont(FALLBACK_SF2);
      expect(sf2Result.entry.format).toBe('sf2');
      expect(sf2Result.settings.activeSource).toBe('user');
      expect(manager.loadActiveSoundPayload().overlayBytes?.byteLength).toBeGreaterThan(100_000);

      const sf3Result = manager.importUserSoundFont(VALID_SF3);
      expect(sf3Result.entry.format).toBe('sf3');
      expect(sf3Result.settings.userSoundFonts).toHaveLength(2);
      expect(sf3Result.settings.activeUserSoundFontId).toBe(sf3Result.entry.id);

      const switched = manager.selectSource('fallback');
      expect(switched.activeSource).toBe('fallback');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('rejects corrupt .sf2 and unsupported file types while keeping fallback intact', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'plectrum-sf-reject-'));
    try {
      const settingsStore = new SettingsStore(tmpDir);
      const manager = new SoundManager({
        soundsDir: path.join(tmpDir, 'sounds'),
        fallbackPath: FALLBACK_SF2,
        settingsStore,
      });

      expect(() => manager.importUserSoundFont(CORRUPT_SF2)).toThrow(/RIFF|sfbk|SoundFont/i);
      expect(() => manager.importUserSoundFont(UNSUPPORTED_TXT)).toThrow(/\.sf2 and \.sf3/i);
      expect(manager.loadActiveSoundPayload().activeSource).toBe('fallback');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
