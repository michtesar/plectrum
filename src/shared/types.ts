export type SupportedScoreExtension = '.gp3' | '.gp4' | '.gp5' | '.gpx' | '.gp';

export type SupportedSoundFontExtension = '.sf2' | '.sf3';

export type StaveMode = 'notation' | 'tab' | 'both';

export type LayoutModeChoice = 'page' | 'horizontal';

export type ThemeChoice = 'system' | 'dark' | 'light';

export type ResolvedTheme = 'dark' | 'light';

export type CountInBars = 0 | 1 | 2;

export interface LoopRange {
  startBar: number;
  endBar: number;
}

export interface TrackMixEntry {
  mute: boolean;
  solo: boolean;
  volume: number;
}

export interface FileMixState {
  masterVolume: number;
  tracks: Record<number, TrackMixEntry>;
}

export interface FilePlaybackMemory {
  lastPositionMs: number;
  mix: FileMixState;
  loopRange: LoopRange | null;
  loopEnabled: boolean;
}

export interface RecentFileEntry {
  path: string;
  fileName: string;
  title: string;
  artist: string;
  lastOpenedAt: number;
  lastPositionMs: number;
  exists?: boolean;
}

export interface ViewSettings {
  staveMode: StaveMode;
  layoutMode: LayoutModeChoice;
  zoom: number;
  theme: ThemeChoice;
  selectedTrackIndex: number;
}

export type SoundSourceKind = 'fallback' | 'default-pack' | 'user';

export interface UserSoundFontEntry {
  id: string;
  name: string;
  path: string;
  sizeBytes: number;
  format: 'sf2' | 'sf3';
  addedAt: number;
}

export interface SoundSettings {
  activeSource: SoundSourceKind;
  activeUserSoundFontId: string | null;
  defaultPackInstalled: boolean;
  defaultPackDismissed: boolean;
  userSoundFonts: UserSoundFontEntry[];
}

export interface AppSettingsV1 {
  version: 1;
  view: ViewSettings;
  sound: SoundSettings;
  recents: RecentFileEntry[];
  fileMemory: Record<string, FilePlaybackMemory>;
}

export interface OpenedScoreFile {
  path: string;
  fileName: string;
  sizeBytes: number;
  data: Uint8Array;
  memory: FilePlaybackMemory | null;
}

export type SoundPackDownloadPhase =
  | 'idle'
  | 'downloading'
  | 'verifying'
  | 'installed'
  | 'cancelled'
  | 'error';

export interface SoundPackDownloadProgress {
  phase: SoundPackDownloadPhase;
  downloadedBytes: number;
  totalBytes: number;
  errorCode?: string;
  errorMessage?: string;
}

export interface SoundPackMetadata {
  id: string;
  name: string;
  version: string;
  license: string;
  url: string;
  sha256: string;
  sizeBytes: number;
  format: 'sf2' | 'sf3';
  isPlaceholder: boolean;
}

export interface SoundLoadPayload {
  fallbackBytes: Uint8Array;
  overlayBytes: Uint8Array | null;
  activeLabel: string;
  activeSource: SoundSourceKind;
}

export interface ScoreTrackInfo {
  index: number;
  name: string;
  shortName: string;
  color: string;
  isPercussion: boolean;
  tuningLabel: string;
  channelVolume: number;
}

export interface ScoreMetadata {
  title: string;
  artist: string;
  album: string;
  tempo: number;
  barCount: number;
  tracks: ScoreTrackInfo[];
}

export interface AppInfo {
  name: string;
  version: string;
  license: string;
  repositoryUrl: string;
  alphaTabVersion: string;
  electronVersion: string;
  noticesSummary: string;
}

export type MenuCommand =
  | { type: 'open-file' }
  | { type: 'open-recent'; path: string }
  | { type: 'export-midi' }
  | { type: 'export-wav' }
  | { type: 'export-pdf' }
  | { type: 'print' }
  | { type: 'toggle-play' }
  | { type: 'stop' }
  | { type: 'toggle-loop' }
  | { type: 'toggle-metronome' }
  | { type: 'cycle-count-in' }
  | { type: 'speed-up' }
  | { type: 'speed-down' }
  | { type: 'zoom-in' }
  | { type: 'zoom-out' }
  | { type: 'zoom-reset' }
  | { type: 'open-settings' }
  | { type: 'open-shortcuts' }
  | { type: 'open-about' };
