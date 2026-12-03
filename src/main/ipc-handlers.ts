import fs from 'node:fs';
import path from 'node:path';
import { app, dialog, ipcMain } from 'electron';
import type { BrowserWindow, IpcMainInvokeEvent } from 'electron';
import {
  IPC_CHANNELS,
  exportPdfPayloadSchema,
  openPathPayloadSchema,
  recordMetadataPayloadSchema,
  removeUserSoundFontPayloadSchema,
  saveExportPayloadSchema,
  saveFileMemoryPayloadSchema,
  selectSoundSourcePayloadSchema,
  viewSettingsPatchSchema,
} from '../shared/ipc';
import type { AppInfo } from '../shared/types';
import type { ScoreFileManager } from './files';
import { buildApplicationMenu } from './menu';
import { assertAuthorizedIpcSender } from './security';
import type { SettingsStore } from './settings';
import type { SoundManager } from './sounds';

export interface IpcRegistrationDeps {
  getWindow: () => BrowserWindow | null;
  settingsStore: SettingsStore;
  fileManager: ScoreFileManager;
  soundManager: SoundManager;
  isDev: boolean;
  devServerUrl?: string;
  noticesPath: string;
}

export function registerIpcHandlers(deps: IpcRegistrationDeps): void {
  const securityOpts = { isDev: deps.isDev, devServerUrl: deps.devServerUrl };

  const handleSecure = <T>(
    channel: string,
    handler: (event: IpcMainInvokeEvent, rawPayload: unknown) => Promise<T> | T,
  ): void => {
    ipcMain.removeHandler(channel);
    ipcMain.handle(channel, async (event, rawPayload) => {
      assertAuthorizedIpcSender(event, deps.getWindow(), securityOpts);
      return handler(event, rawPayload);
    });
  };

  const refreshMenu = (): void => {
    buildApplicationMenu(deps.getWindow, deps.settingsStore.getRecents());
  };

  handleSecure(IPC_CHANNELS.FILES_OPEN_DIALOG, async () => {
    const win = deps.getWindow();
    if (!win) return null;
    const opened = await deps.fileManager.openWithDialog(win);
    if (opened) refreshMenu();
    return opened;
  });

  handleSecure(IPC_CHANNELS.FILES_OPEN_RECENT, (_event, raw) => {
    const payload = openPathPayloadSchema.parse(raw);
    const opened = deps.fileManager.readAuthorizedScoreFile(payload.path, true);
    refreshMenu();
    return opened;
  });

  handleSecure(IPC_CHANNELS.FILES_OPEN_DROPPED, (_event, raw) => {
    const payload = openPathPayloadSchema.parse(raw);
    const opened = deps.fileManager.readAuthorizedScoreFile(payload.path, false);
    refreshMenu();
    return opened;
  });

  handleSecure(IPC_CHANNELS.FILES_RECORD_METADATA, (_event, raw) => {
    const payload = recordMetadataPayloadSchema.parse(raw);
    if (!deps.fileManager.isAuthorizedPath(payload.path)) {
      throw new Error('Cannot update metadata for unauthorized path');
    }
    const recents = deps.settingsStore.updateRecentMetadata(
      payload.path,
      payload.title,
      payload.artist,
    );
    refreshMenu();
    return recents;
  });

  handleSecure(IPC_CHANNELS.FILES_SAVE_EXPORT, async (_event, raw) => {
    const payload = saveExportPayloadSchema.parse(raw);
    const win = deps.getWindow();
    if (!win) return null;
    return deps.fileManager.saveExportWithDialog(
      win,
      payload.format,
      payload.suggestedBaseName,
      payload.data,
    );
  });

  handleSecure(IPC_CHANNELS.FILES_EXPORT_PDF, async (_event, raw) => {
    const payload = exportPdfPayloadSchema.parse(raw);
    const win = deps.getWindow();
    if (!win) return null;
    return deps.fileManager.exportPdfWithDialog(win, payload.suggestedBaseName);
  });

  handleSecure(IPC_CHANNELS.FILES_PRINT, async () => {
    const win = deps.getWindow();
    if (!win) return false;
    return deps.fileManager.printScore(win);
  });

  handleSecure(IPC_CHANNELS.SETTINGS_GET, () => {
    return deps.settingsStore.getAll();
  });

  handleSecure(IPC_CHANNELS.SETTINGS_UPDATE_VIEW, (_event, raw) => {
    const patch = viewSettingsPatchSchema.parse(raw);
    return deps.settingsStore.updateView(patch);
  });

  handleSecure(IPC_CHANNELS.SETTINGS_SAVE_FILE_MEMORY, (_event, raw) => {
    const payload = saveFileMemoryPayloadSchema.parse(raw);
    if (!deps.fileManager.isAuthorizedPath(payload.path)) {
      throw new Error('Cannot save memory for unauthorized path');
    }
    const tracks: Record<number, { mute: boolean; solo: boolean; volume: number }> = {};
    for (const [key, value] of Object.entries(payload.mix.tracks)) {
      tracks[Number.parseInt(key, 10)] = value;
    }
    deps.settingsStore.saveFileMemory(payload.path, {
      lastPositionMs: payload.lastPositionMs,
      mix: {
        masterVolume: payload.mix.masterVolume,
        tracks,
      },
      loopRange: payload.loopRange,
      loopEnabled: payload.loopEnabled,
    });
    return true;
  });

  handleSecure(IPC_CHANNELS.SETTINGS_CLEAR_RECENTS, () => {
    const recents = deps.settingsStore.clearRecents();
    refreshMenu();
    return recents;
  });

  handleSecure(IPC_CHANNELS.SOUNDS_GET_STATUS, () => {
    return deps.soundManager.getStatus();
  });

  handleSecure(IPC_CHANNELS.SOUNDS_LOAD_ACTIVE, () => {
    return deps.soundManager.loadActiveSoundPayload();
  });

  handleSecure(IPC_CHANNELS.SOUNDS_START_DOWNLOAD, () => {
    return deps.soundManager.downloadDefaultPack();
  });

  handleSecure(IPC_CHANNELS.SOUNDS_CANCEL_DOWNLOAD, () => {
    deps.soundManager.cancelDownload();
    return deps.soundManager.getStatus();
  });

  handleSecure(IPC_CHANNELS.SOUNDS_DISMISS_FIRST_RUN, () => {
    return deps.soundManager.dismissFirstRun();
  });

  handleSecure(IPC_CHANNELS.SOUNDS_IMPORT_DIALOG, async () => {
    const win = deps.getWindow();
    if (!win) return null;
    const result = await dialog.showOpenDialog(win, {
      properties: ['openFile'],
      filters: [{ name: 'SoundFont (.sf2, .sf3)', extensions: ['sf2', 'sf3'] }],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }
    const chosen = result.filePaths[0];
    if (!chosen) return null;
    return deps.soundManager.importUserSoundFont(chosen);
  });

  handleSecure(IPC_CHANNELS.SOUNDS_SELECT_SOURCE, (_event, raw) => {
    const payload = selectSoundSourcePayloadSchema.parse(raw);
    return deps.soundManager.selectSource(payload.source, payload.userSoundFontId);
  });

  handleSecure(IPC_CHANNELS.SOUNDS_REMOVE_USER, (_event, raw) => {
    const payload = removeUserSoundFontPayloadSchema.parse(raw);
    return deps.soundManager.removeUserSoundFont(payload.id);
  });

  handleSecure(IPC_CHANNELS.APP_GET_INFO, (): AppInfo => {
    let noticesSummary = '';
    try {
      if (fs.existsSync(deps.noticesPath)) {
        noticesSummary = fs.readFileSync(deps.noticesPath, 'utf8');
      }
    } catch {
      noticesSummary = '';
    }
    return {
      name: 'plectrum',
      version: app.getVersion(),
      license: 'AGPL-3.0-or-later',
      repositoryUrl: 'https://github.com/michtesar/plectrum',
      alphaTabVersion: '1.9.0',
      electronVersion: process.versions.electron,
      noticesSummary: noticesSummary || path.basename(deps.noticesPath),
    };
  });
}
