import { z } from 'zod';
import { MAX_ZOOM_PERCENT, MIN_ZOOM_PERCENT } from './constants';

export const IPC_CHANNELS = {
  FILES_OPEN_DIALOG: 'files:openDialog',
  FILES_OPEN_RECENT: 'files:openRecent',
  FILES_OPEN_DROPPED: 'files:openDropped',
  FILES_RECORD_METADATA: 'files:recordMetadata',
  FILES_SAVE_EXPORT: 'files:saveExport',
  FILES_EXPORT_PDF: 'files:exportPdf',
  FILES_PRINT: 'files:print',
  SETTINGS_GET: 'settings:get',
  SETTINGS_UPDATE_VIEW: 'settings:updateView',
  SETTINGS_SAVE_FILE_MEMORY: 'settings:saveFileMemory',
  SETTINGS_CLEAR_RECENTS: 'settings:clearRecents',
  SOUNDS_GET_STATUS: 'sounds:getStatus',
  SOUNDS_LOAD_ACTIVE: 'sounds:loadActive',
  SOUNDS_START_DOWNLOAD: 'sounds:startDownload',
  SOUNDS_CANCEL_DOWNLOAD: 'sounds:cancelDownload',
  SOUNDS_DISMISS_FIRST_RUN: 'sounds:dismissFirstRun',
  SOUNDS_IMPORT_DIALOG: 'sounds:importDialog',
  SOUNDS_SELECT_SOURCE: 'sounds:selectSource',
  SOUNDS_REMOVE_USER: 'sounds:removeUser',
  APP_GET_INFO: 'app:getInfo',
  EVENTS_MENU_COMMAND: 'events:menuCommand',
  EVENTS_OPEN_FILE_PATH: 'events:openFilePath',
  EVENTS_SOUND_DOWNLOAD_PROGRESS: 'events:soundDownloadProgress',
} as const;

export const openPathPayloadSchema = z.object({
  path: z.string().min(1).max(4096),
});

export const recordMetadataPayloadSchema = z.object({
  path: z.string().min(1).max(4096),
  title: z.string().max(500),
  artist: z.string().max(500),
});

export const viewSettingsPatchSchema = z.object({
  staveMode: z.enum(['notation', 'tab', 'both']).optional(),
  layoutMode: z.enum(['page', 'horizontal']).optional(),
  zoom: z.number().int().min(MIN_ZOOM_PERCENT).max(MAX_ZOOM_PERCENT).optional(),
  theme: z.enum(['system', 'dark', 'light']).optional(),
  selectedTrackIndex: z.number().int().min(0).max(128).optional(),
});

export const trackMixEntrySchema = z.object({
  mute: z.boolean(),
  solo: z.boolean(),
  volume: z.number().min(0).max(2),
});

export const loopRangeSchema = z
  .object({
    startBar: z.number().int().min(0).max(10000),
    endBar: z.number().int().min(0).max(10000),
  })
  .refine((v) => v.endBar >= v.startBar, { message: 'endBar must be >= startBar' });

export const saveFileMemoryPayloadSchema = z.object({
  path: z.string().min(1).max(4096),
  lastPositionMs: z.number().min(0).max(86_400_000),
  mix: z.object({
    masterVolume: z.number().min(0).max(2),
    tracks: z.record(z.string().regex(/^\d+$/), trackMixEntrySchema),
  }),
  loopRange: loopRangeSchema.nullable(),
  loopEnabled: z.boolean(),
});

export const saveExportPayloadSchema = z.object({
  format: z.enum(['midi', 'wav']),
  suggestedBaseName: z.string().min(1).max(255),
  data: z.instanceof(Uint8Array),
});

export const exportPdfPayloadSchema = z.object({
  suggestedBaseName: z.string().min(1).max(255),
});

export const selectSoundSourcePayloadSchema = z.object({
  source: z.enum(['fallback', 'default-pack', 'user']),
  userSoundFontId: z.string().min(1).max(128).nullable().optional(),
});

export const removeUserSoundFontPayloadSchema = z.object({
  id: z.string().min(1).max(128),
});
