import { z } from 'zod';
import { MAX_ZOOM_PERCENT, MIN_ZOOM_PERCENT } from './constants';
export { IPC_CHANNELS } from './channels';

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
