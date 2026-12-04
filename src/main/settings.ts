import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import {
  DEFAULT_VIEW_SETTINGS,
  MAX_FILE_MEMORY_ENTRIES,
  MAX_RECENTS,
  MAX_ZOOM_PERCENT,
  MIN_ZOOM_PERCENT,
} from '../shared/constants';
import { removeRecentEntry, updateRecentPosition, upsertRecentEntry } from '../shared/library';
import type {
  AppSettingsV1,
  FilePlaybackMemory,
  RecentFileEntry,
  SoundSettings,
  SoundSourceKind,
  UserSoundFontEntry,
  ViewSettings,
} from '../shared/types';

const trackMixSchema = z.object({
  mute: z.boolean(),
  solo: z.boolean(),
  volume: z.number().min(0).max(2),
});

const fileMemorySchema = z.object({
  lastPositionMs: z.number().min(0).default(0),
  mix: z.object({
    masterVolume: z.number().min(0).max(2).default(1),
    tracks: z.record(z.string(), trackMixSchema).default({}),
  }),
  loopRange: z
    .object({
      startBar: z.number().int().min(0),
      endBar: z.number().int().min(0),
    })
    .nullable()
    .default(null),
  loopEnabled: z.boolean().default(false),
});

const recentSchema = z.object({
  path: z.string().min(1),
  fileName: z.string().min(1),
  title: z.string().default(''),
  artist: z.string().default(''),
  lastOpenedAt: z.number(),
  lastPositionMs: z.number().min(0).default(0),
});

const userSoundFontSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  path: z.string().min(1),
  sizeBytes: z.number().int().min(0),
  format: z.enum(['sf2', 'sf3']),
  addedAt: z.number(),
});

const settingsFileSchema = z.object({
  version: z.literal(1),
  view: z
    .object({
      staveMode: z.enum(['notation', 'tab', 'both']).default('both'),
      layoutMode: z.enum(['page', 'horizontal']).default('page'),
      zoom: z.number().int().min(MIN_ZOOM_PERCENT).max(MAX_ZOOM_PERCENT).default(100),
      theme: z.enum(['system', 'dark', 'light']).default('system'),
      selectedTrackIndex: z.number().int().min(0).default(0),
    })
    .default(DEFAULT_VIEW_SETTINGS),
  sound: z
    .object({
      activeSource: z.enum(['fallback', 'default-pack', 'user']).default('fallback'),
      activeUserSoundFontId: z.string().nullable().default(null),
      defaultPackInstalled: z.boolean().default(false),
      defaultPackDismissed: z.boolean().default(false),
      userSoundFonts: z.array(userSoundFontSchema).default([]),
    })
    .default({
      activeSource: 'fallback',
      activeUserSoundFontId: null,
      defaultPackInstalled: false,
      defaultPackDismissed: false,
      userSoundFonts: [],
    }),
  recents: z.array(recentSchema).default([]),
  fileMemory: z.record(z.string(), fileMemorySchema).default({}),
});

export function createDefaultSettings(): AppSettingsV1 {
  return {
    version: 1,
    view: { ...DEFAULT_VIEW_SETTINGS },
    sound: {
      activeSource: 'fallback',
      activeUserSoundFontId: null,
      defaultPackInstalled: false,
      defaultPackDismissed: false,
      userSoundFonts: [],
    },
    recents: [],
    fileMemory: {},
  };
}

export class SettingsStore {
  private readonly filePath: string;
  private state: AppSettingsV1;

  constructor(userDataDir: string) {
    this.filePath = path.join(userDataDir, 'settings.json');
    this.state = this.load();
  }

  private load(): AppSettingsV1 {
    try {
      if (!fs.existsSync(this.filePath)) {
        return createDefaultSettings();
      }
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = settingsFileSchema.safeParse(JSON.parse(raw));
      if (!parsed.success) {
        return createDefaultSettings();
      }
      const data = parsed.data;
      const normalizedMemory: Record<string, FilePlaybackMemory> = {};
      for (const [key, mem] of Object.entries(data.fileMemory)) {
        const tracks: Record<number, { mute: boolean; solo: boolean; volume: number }> = {};
        for (const [idxStr, val] of Object.entries(mem.mix.tracks)) {
          const idx = Number.parseInt(idxStr, 10);
          if (Number.isInteger(idx) && idx >= 0) {
            tracks[idx] = val;
          }
        }
        normalizedMemory[key] = {
          lastPositionMs: mem.lastPositionMs,
          mix: {
            masterVolume: mem.mix.masterVolume,
            tracks,
          },
          loopRange: mem.loopRange,
          loopEnabled: mem.loopEnabled,
        };
      }
      return {
        version: 1,
        view: data.view,
        sound: data.sound,
        recents: data.recents.slice(0, MAX_RECENTS),
        fileMemory: normalizedMemory,
      };
    } catch {
      return createDefaultSettings();
    }
  }

  private persist(): void {
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${this.filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.state, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.filePath);
  }

  getAll(): AppSettingsV1 {
    return {
      ...this.state,
      view: { ...this.state.view },
      sound: {
        ...this.state.sound,
        userSoundFonts: [...this.state.sound.userSoundFonts],
      },
      recents: this.state.recents.map((item) => ({
        ...item,
        exists: fs.existsSync(item.path),
      })),
      fileMemory: { ...this.state.fileMemory },
    };
  }

  getView(): ViewSettings {
    return { ...this.state.view };
  }

  updateView(patch: Partial<ViewSettings>): ViewSettings {
    this.state = {
      ...this.state,
      view: {
        ...this.state.view,
        ...patch,
      },
    };
    this.persist();
    return { ...this.state.view };
  }

  getSound(): SoundSettings {
    return {
      ...this.state.sound,
      userSoundFonts: [...this.state.sound.userSoundFonts],
    };
  }

  setDefaultPackInstalled(installed: boolean, activate = false): SoundSettings {
    const nextActive: SoundSourceKind =
      installed && activate
        ? 'default-pack'
        : !installed && this.state.sound.activeSource === 'default-pack'
          ? 'fallback'
          : this.state.sound.activeSource;
    this.state = {
      ...this.state,
      sound: {
        ...this.state.sound,
        defaultPackInstalled: installed,
        activeSource: nextActive,
      },
    };
    this.persist();
    return this.getSound();
  }

  dismissDefaultPackPrompt(): SoundSettings {
    this.state = {
      ...this.state,
      sound: {
        ...this.state.sound,
        defaultPackDismissed: true,
      },
    };
    this.persist();
    return this.getSound();
  }

  addUserSoundFont(entry: UserSoundFontEntry, activate = true): SoundSettings {
    const filtered = this.state.sound.userSoundFonts.filter((item) => item.id !== entry.id);
    this.state = {
      ...this.state,
      sound: {
        ...this.state.sound,
        userSoundFonts: [entry, ...filtered],
        activeSource: activate ? 'user' : this.state.sound.activeSource,
        activeUserSoundFontId: activate ? entry.id : this.state.sound.activeUserSoundFontId,
      },
    };
    this.persist();
    return this.getSound();
  }

  removeUserSoundFont(id: string): { removed: UserSoundFontEntry | null; sound: SoundSettings } {
    const removed = this.state.sound.userSoundFonts.find((item) => item.id === id) ?? null;
    const remaining = this.state.sound.userSoundFonts.filter((item) => item.id !== id);
    const wasActive =
      this.state.sound.activeSource === 'user' && this.state.sound.activeUserSoundFontId === id;
    this.state = {
      ...this.state,
      sound: {
        ...this.state.sound,
        userSoundFonts: remaining,
        activeSource: wasActive
          ? this.state.sound.defaultPackInstalled
            ? 'default-pack'
            : 'fallback'
          : this.state.sound.activeSource,
        activeUserSoundFontId: wasActive ? null : this.state.sound.activeUserSoundFontId,
      },
    };
    this.persist();
    return { removed, sound: this.getSound() };
  }

  selectSoundSource(source: SoundSourceKind, userSoundFontId?: string | null): SoundSettings {
    if (source === 'default-pack' && !this.state.sound.defaultPackInstalled) {
      throw new Error('Default sound pack is not installed');
    }
    if (source === 'user') {
      const targetId = userSoundFontId ?? this.state.sound.activeUserSoundFontId;
      const found = this.state.sound.userSoundFonts.find((item) => item.id === targetId);
      if (!found) {
        throw new Error('Selected user SoundFont not found');
      }
      this.state = {
        ...this.state,
        sound: {
          ...this.state.sound,
          activeSource: 'user',
          activeUserSoundFontId: found.id,
        },
      };
      this.persist();
      return this.getSound();
    }
    this.state = {
      ...this.state,
      sound: {
        ...this.state.sound,
        activeSource: source,
      },
    };
    this.persist();
    return this.getSound();
  }

  getRecents(): RecentFileEntry[] {
    return this.state.recents.map((item) => ({
      ...item,
      exists: fs.existsSync(item.path),
    }));
  }

  recordRecentOpen(filePath: string, title = '', artist = ''): RecentFileEntry[] {
    const existing = this.state.recents.find((item) => item.path === filePath);
    const mem = this.state.fileMemory[filePath];
    const entry: RecentFileEntry = {
      path: filePath,
      fileName: path.basename(filePath),
      title: title || existing?.title || path.parse(filePath).name,
      artist: artist || existing?.artist || '',
      lastOpenedAt: Date.now(),
      lastPositionMs: mem?.lastPositionMs ?? existing?.lastPositionMs ?? 0,
    };
    this.state = {
      ...this.state,
      recents: upsertRecentEntry(this.state.recents, entry, MAX_RECENTS),
    };
    this.persist();
    return this.getRecents();
  }

  updateRecentMetadata(filePath: string, title: string, artist: string): RecentFileEntry[] {
    this.state = {
      ...this.state,
      recents: this.state.recents.map((item) =>
        item.path === filePath
          ? {
              ...item,
              title: title || item.title,
              artist: artist || item.artist,
            }
          : item,
      ),
    };
    this.persist();
    return this.getRecents();
  }

  removeRecent(filePath: string): RecentFileEntry[] {
    this.state = {
      ...this.state,
      recents: removeRecentEntry(this.state.recents, filePath),
    };
    this.persist();
    return this.getRecents();
  }

  clearRecents(): RecentFileEntry[] {
    this.state = {
      ...this.state,
      recents: [],
    };
    this.persist();
    return [];
  }

  getFileMemory(filePath: string): FilePlaybackMemory | null {
    return this.state.fileMemory[filePath] ?? null;
  }

  saveFileMemory(filePath: string, memory: FilePlaybackMemory): void {
    const nextMemory: Record<string, FilePlaybackMemory> = {
      ...this.state.fileMemory,
      [filePath]: memory,
    };
    const keys = Object.keys(nextMemory);
    if (keys.length > MAX_FILE_MEMORY_ENTRIES) {
      const recentPaths = new Set(this.state.recents.map((r) => r.path));
      for (const key of keys) {
        if (Object.keys(nextMemory).length <= MAX_FILE_MEMORY_ENTRIES) break;
        if (!recentPaths.has(key) && key !== filePath) {
          delete nextMemory[key];
        }
      }
    }
    this.state = {
      ...this.state,
      recents: updateRecentPosition(this.state.recents, filePath, memory.lastPositionMs),
      fileMemory: nextMemory,
    };
    this.persist();
  }
}
