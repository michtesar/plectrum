import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SettingsStore } from '../../src/main/settings';
import {
  removeRecentEntry,
  updateRecentPosition,
  upsertRecentEntry,
} from '../../src/shared/library';
import type { RecentFileEntry } from '../../src/shared/types';

describe('Local library recents and per-file memory [REQ-005, REQ-006, REQ-012]', () => {
  it('orders recents newest-first, deduplicates, and caps length', () => {
    let list: RecentFileEntry[] = [];
    for (let i = 0; i < 25; i++) {
      list = upsertRecentEntry(
        list,
        {
          path: `/scores/song-${i}.gp`,
          fileName: `song-${i}.gp`,
          title: `Song ${i}`,
          artist: '',
          lastOpenedAt: 1000 + i,
          lastPositionMs: 0,
        },
        20,
      );
    }
    expect(list).toHaveLength(20);
    expect(list[0]?.fileName).toBe('song-24.gp');

    list = upsertRecentEntry(
      list,
      {
        path: '/scores/song-10.gp',
        fileName: 'song-10.gp',
        title: 'Song 10',
        artist: '',
        lastOpenedAt: 9999,
        lastPositionMs: 12000,
      },
      20,
    );
    expect(list[0]?.fileName).toBe('song-10.gp');
    expect(list.filter((r) => r.path === '/scores/song-10.gp')).toHaveLength(1);
  });

  it('updates playback position and removes entries', () => {
    const initial: RecentFileEntry[] = [
      {
        path: '/scores/a.gp',
        fileName: 'a.gp',
        title: 'A',
        artist: '',
        lastOpenedAt: 100,
        lastPositionMs: 0,
      },
    ];
    const updated = updateRecentPosition(initial, '/scores/a.gp', 45600);
    expect(updated[0]?.lastPositionMs).toBe(45600);
    expect(removeRecentEntry(updated, '/scores/a.gp')).toHaveLength(0);
  });

  it('persists recents, flags missing files, and restores per-file mix/loop memory', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'plectrum-lib-test-'));
    try {
      const existingFile = path.join(tmpDir, 'real.gp');
      const missingFile = path.join(tmpDir, 'deleted.gp');
      fs.writeFileSync(existingFile, 'placeholder');

      const store = new SettingsStore(tmpDir);
      store.recordRecentOpen(missingFile, 'Gone', 'Artist');
      store.recordRecentOpen(existingFile, 'Present', 'Artist');
      store.saveFileMemory(existingFile, {
        lastPositionMs: 18500,
        mix: {
          masterVolume: 0.75,
          tracks: { 0: { mute: false, solo: true, volume: 1.2 } },
        },
        loopRange: { startBar: 1, endBar: 3 },
        loopEnabled: true,
      });

      const reloaded = new SettingsStore(tmpDir);
      const recents = reloaded.getRecents();
      expect(recents.find((r) => r.path === existingFile)?.exists).toBe(true);
      expect(recents.find((r) => r.path === missingFile)?.exists).toBe(false);

      const mem = reloaded.getFileMemory(existingFile);
      expect(mem?.lastPositionMs).toBe(18500);
      expect(mem?.mix.masterVolume).toBe(0.75);
      expect(mem?.mix.tracks[0]?.solo).toBe(true);
      expect(mem?.loopRange).toEqual({ startBar: 1, endBar: 3 });
      expect(mem?.loopEnabled).toBe(true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
