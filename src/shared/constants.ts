import type { SupportedScoreExtension, SupportedSoundFontExtension, ViewSettings } from './types';

export const SUPPORTED_SCORE_EXTENSIONS: readonly SupportedScoreExtension[] = [
  '.gp3',
  '.gp4',
  '.gp5',
  '.gpx',
  '.gp',
] as const;

export const SUPPORTED_SOUNDFONT_EXTENSIONS: readonly SupportedSoundFontExtension[] = [
  '.sf2',
  '.sf3',
] as const;

export const MAX_SCORE_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_SOUNDFONT_FILE_BYTES = 250 * 1024 * 1024;
export const MAX_RECENTS = 20;
export const MAX_FILE_MEMORY_ENTRIES = 100;

export const MIN_SPEED_PERCENT = 50;
export const MAX_SPEED_PERCENT = 150;
export const SPEED_STEP_PERCENT = 5;
export const DEFAULT_SPEED_PERCENT = 100;

export const MIN_ZOOM_PERCENT = 50;
export const MAX_ZOOM_PERCENT = 200;
export const ZOOM_STEP_PERCENT = 10;
export const DEFAULT_ZOOM_PERCENT = 100;

export const DEFAULT_VIEW_SETTINGS: ViewSettings = {
  staveMode: 'both',
  layoutMode: 'page',
  zoom: DEFAULT_ZOOM_PERCENT,
  theme: 'system',
  selectedTrackIndex: 0,
};

export const TRACK_ACCENT_PALETTE = [
  '#2d6a55',
  '#4f73b8',
  '#b56a3a',
  '#8c5a9e',
  '#3e8791',
  '#a65265',
  '#7c853a',
  '#5d6c87',
] as const;

export interface ShortcutDefinition {
  id: string;
  keys: string;
  labelKey: string;
}

export const KEYBOARD_SHORTCUTS: readonly ShortcutDefinition[] = [
  { id: 'play-pause', keys: 'Space', labelKey: 'shortcuts.playPause' },
  { id: 'stop', keys: 'Escape / S', labelKey: 'shortcuts.stop' },
  { id: 'loop', keys: 'L', labelKey: 'shortcuts.loop' },
  { id: 'metronome', keys: 'M', labelKey: 'shortcuts.metronome' },
  { id: 'count-in', keys: 'C', labelKey: 'shortcuts.countIn' },
  { id: 'speed-down', keys: '[', labelKey: 'shortcuts.speedDown' },
  { id: 'speed-up', keys: ']', labelKey: 'shortcuts.speedUp' },
  { id: 'zoom-out', keys: '⌘ −', labelKey: 'shortcuts.zoomOut' },
  { id: 'zoom-in', keys: '⌘ +', labelKey: 'shortcuts.zoomIn' },
  { id: 'zoom-reset', keys: '⌘ 0', labelKey: 'shortcuts.zoomReset' },
  { id: 'prev-bar', keys: '←', labelKey: 'shortcuts.prevBar' },
  { id: 'next-bar', keys: '→', labelKey: 'shortcuts.nextBar' },
  { id: 'open', keys: '⌘ O', labelKey: 'shortcuts.open' },
  { id: 'print', keys: '⌘ P', labelKey: 'shortcuts.print' },
  { id: 'settings', keys: '⌘ ,', labelKey: 'shortcuts.settings' },
  { id: 'shortcuts', keys: '?', labelKey: 'shortcuts.showSheet' },
] as const;
