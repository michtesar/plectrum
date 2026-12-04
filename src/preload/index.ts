import { contextBridge, ipcRenderer, webUtils } from 'electron';
import type { IpcRendererEvent } from 'electron';
import { IPC_CHANNELS } from '../shared/channels';
import type {
  AppInfo,
  AppSettingsV1,
  FilePlaybackMemory,
  MenuCommand,
  OpenedScoreFile,
  RecentFileEntry,
  SoundLoadPayload,
  SoundPackDownloadProgress,
  SoundPackMetadata,
  SoundSettings,
  SoundSourceKind,
  UserSoundFontEntry,
  ViewSettings,
} from '../shared/types';

export interface PlectrumBridgeApi {
  files: {
    openDialog: () => Promise<OpenedScoreFile | null>;
    openRecent: (path: string) => Promise<OpenedScoreFile>;
    openDroppedFile: (file: File) => Promise<OpenedScoreFile>;
    recordMetadata: (path: string, title: string, artist: string) => Promise<RecentFileEntry[]>;
    saveExport: (
      format: 'midi' | 'wav',
      suggestedBaseName: string,
      data: Uint8Array,
    ) => Promise<string | null>;
    exportPdf: (suggestedBaseName: string) => Promise<string | null>;
    print: () => Promise<boolean>;
  };
  settings: {
    get: () => Promise<AppSettingsV1>;
    updateView: (patch: Partial<ViewSettings>) => Promise<ViewSettings>;
    saveFileMemory: (path: string, memory: FilePlaybackMemory) => Promise<boolean>;
    clearRecents: () => Promise<RecentFileEntry[]>;
  };
  sounds: {
    getStatus: () => Promise<{
      settings: SoundSettings;
      pack: SoundPackMetadata;
      progress: SoundPackDownloadProgress;
      hasPartialDownload: boolean;
    }>;
    loadActive: () => Promise<SoundLoadPayload>;
    startDownload: () => Promise<SoundPackDownloadProgress>;
    cancelDownload: () => Promise<{
      settings: SoundSettings;
      pack: SoundPackMetadata;
      progress: SoundPackDownloadProgress;
      hasPartialDownload: boolean;
    }>;
    dismissFirstRun: () => Promise<SoundSettings>;
    importDialog: () => Promise<{ entry: UserSoundFontEntry; settings: SoundSettings } | null>;
    selectSource: (
      source: SoundSourceKind,
      userSoundFontId?: string | null,
    ) => Promise<SoundSettings>;
    removeUser: (id: string) => Promise<SoundSettings>;
  };
  app: {
    getInfo: () => Promise<AppInfo>;
  };
  events: {
    onMenuCommand: (listener: (command: MenuCommand) => void) => () => void;
    onOpenFilePath: (listener: (filePath: string) => void) => () => void;
    onSoundDownloadProgress: (
      listener: (progress: SoundPackDownloadProgress) => void,
    ) => () => void;
  };
}

const api: PlectrumBridgeApi = {
  files: {
    openDialog: () => ipcRenderer.invoke(IPC_CHANNELS.FILES_OPEN_DIALOG),
    openRecent: (path: string) => ipcRenderer.invoke(IPC_CHANNELS.FILES_OPEN_RECENT, { path }),
    openDroppedFile: (file: File) => {
      const filePath = webUtils.getPathForFile(file);
      if (!filePath) {
        return Promise.reject(new Error('Could not resolve dropped file path'));
      }
      return ipcRenderer.invoke(IPC_CHANNELS.FILES_OPEN_DROPPED, { path: filePath });
    },
    recordMetadata: (path: string, title: string, artist: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.FILES_RECORD_METADATA, { path, title, artist }),
    saveExport: (format, suggestedBaseName, data) =>
      ipcRenderer.invoke(IPC_CHANNELS.FILES_SAVE_EXPORT, { format, suggestedBaseName, data }),
    exportPdf: (suggestedBaseName) =>
      ipcRenderer.invoke(IPC_CHANNELS.FILES_EXPORT_PDF, { suggestedBaseName }),
    print: () => ipcRenderer.invoke(IPC_CHANNELS.FILES_PRINT),
  },
  settings: {
    get: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET),
    updateView: (patch) => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_UPDATE_VIEW, patch),
    saveFileMemory: (path, memory) =>
      ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SAVE_FILE_MEMORY, {
        path,
        lastPositionMs: memory.lastPositionMs,
        mix: memory.mix,
        loopRange: memory.loopRange,
        loopEnabled: memory.loopEnabled,
      }),
    clearRecents: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_CLEAR_RECENTS),
  },
  sounds: {
    getStatus: () => ipcRenderer.invoke(IPC_CHANNELS.SOUNDS_GET_STATUS),
    loadActive: () => ipcRenderer.invoke(IPC_CHANNELS.SOUNDS_LOAD_ACTIVE),
    startDownload: () => ipcRenderer.invoke(IPC_CHANNELS.SOUNDS_START_DOWNLOAD),
    cancelDownload: () => ipcRenderer.invoke(IPC_CHANNELS.SOUNDS_CANCEL_DOWNLOAD),
    dismissFirstRun: () => ipcRenderer.invoke(IPC_CHANNELS.SOUNDS_DISMISS_FIRST_RUN),
    importDialog: () => ipcRenderer.invoke(IPC_CHANNELS.SOUNDS_IMPORT_DIALOG),
    selectSource: (source, userSoundFontId) =>
      ipcRenderer.invoke(IPC_CHANNELS.SOUNDS_SELECT_SOURCE, { source, userSoundFontId }),
    removeUser: (id) => ipcRenderer.invoke(IPC_CHANNELS.SOUNDS_REMOVE_USER, { id }),
  },
  app: {
    getInfo: () => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_INFO),
  },
  events: {
    onMenuCommand: (listener) => {
      const wrapped = (_event: IpcRendererEvent, command: MenuCommand): void => listener(command);
      ipcRenderer.on(IPC_CHANNELS.EVENTS_MENU_COMMAND, wrapped);
      return () => ipcRenderer.removeListener(IPC_CHANNELS.EVENTS_MENU_COMMAND, wrapped);
    },
    onOpenFilePath: (listener) => {
      const wrapped = (_event: IpcRendererEvent, filePath: string): void => listener(filePath);
      ipcRenderer.on(IPC_CHANNELS.EVENTS_OPEN_FILE_PATH, wrapped);
      return () => ipcRenderer.removeListener(IPC_CHANNELS.EVENTS_OPEN_FILE_PATH, wrapped);
    },
    onSoundDownloadProgress: (listener) => {
      const wrapped = (_event: IpcRendererEvent, progress: SoundPackDownloadProgress): void =>
        listener(progress);
      ipcRenderer.on(IPC_CHANNELS.EVENTS_SOUND_DOWNLOAD_PROGRESS, wrapped);
      return () => ipcRenderer.removeListener(IPC_CHANNELS.EVENTS_SOUND_DOWNLOAD_PROGRESS, wrapped);
    },
  },
};

contextBridge.exposeInMainWorld('plectrum', api);
