import { create } from 'zustand';
import {
  DEFAULT_SPEED_PERCENT,
  DEFAULT_VIEW_SETTINGS,
  DEFAULT_ZOOM_PERCENT,
  MAX_ZOOM_PERCENT,
  MIN_ZOOM_PERCENT,
  ZOOM_STEP_PERCENT,
} from '../../shared/constants';
import {
  createDefaultFileMix,
  setMasterVolume as applyMasterVolume,
  setTrackVolume as applyTrackVolume,
  toggleTrackMute as applyTrackMute,
  toggleTrackSolo as applyTrackSolo,
} from '../../shared/mixer';
import { clampSpeedPercent, stepSpeedPercent } from '../../shared/speed';
import { cycleCountInBars } from '../../shared/metronome';
import type {
  AppInfo,
  CountInBars,
  FileMixState,
  FilePlaybackMemory,
  LayoutModeChoice,
  LoopRange,
  RecentFileEntry,
  ResolvedTheme,
  ScoreMetadata,
  SoundPackDownloadProgress,
  SoundPackMetadata,
  SoundSettings,
  StaveMode,
  ThemeChoice,
  ViewSettings,
} from '../../shared/types';

export type ActiveModal = 'none' | 'settings' | 'shortcuts' | 'about';

export interface CountInIndicator {
  active: boolean;
  bar: number;
  totalBars: number;
  beat: number;
}

export interface ToastNotice {
  message: string;
  isError?: boolean;
}

interface PlayerStoreState {
  initialized: boolean;
  view: ViewSettings;
  resolvedTheme: ResolvedTheme;
  soundSettings: SoundSettings;
  soundPack: SoundPackMetadata | null;
  downloadProgress: SoundPackDownloadProgress;
  hasPartialDownload: boolean;
  activeSoundLabel: string;
  recents: RecentFileEntry[];
  appInfo: AppInfo | null;

  filePath: string | null;
  fileName: string | null;
  score: ScoreMetadata | null;
  scoreError: { fileName: string; message: string } | null;
  isLoadingScore: boolean;

  isPlaying: boolean;
  playerReady: boolean;
  currentTimeMs: number;
  endTimeMs: number;
  currentBarIndex: number;

  speedPercent: number;
  metronomeEnabled: boolean;
  countInBars: CountInBars;
  countInIndicator: CountInIndicator;

  mix: FileMixState;
  loopRange: LoopRange | null;
  loopEnabled: boolean;

  activeModal: ActiveModal;
  settingsInitialTab: 'sound' | 'appearance' | 'shortcuts';
  isExporting: boolean;
  toast: ToastNotice | null;

  hydrate: (payload: {
    view: ViewSettings;
    resolvedTheme: ResolvedTheme;
    soundSettings: SoundSettings;
    soundPack: SoundPackMetadata;
    downloadProgress: SoundPackDownloadProgress;
    hasPartialDownload: boolean;
    recents: RecentFileEntry[];
    appInfo: AppInfo;
  }) => void;
  setResolvedTheme: (theme: ResolvedTheme) => void;
  setStaveMode: (mode: StaveMode) => void;
  setLayoutMode: (mode: LayoutModeChoice) => void;
  setZoom: (zoom: number) => void;
  stepZoom: (dir: 1 | -1) => void;
  resetZoom: () => void;
  setThemeChoice: (theme: ThemeChoice) => void;
  setSelectedTrackIndex: (index: number) => void;

  setSoundSettings: (settings: SoundSettings) => void;
  setDownloadProgress: (progress: SoundPackDownloadProgress, hasPartial?: boolean) => void;
  setActiveSoundLabel: (label: string) => void;
  setRecents: (recents: RecentFileEntry[]) => void;

  beginFileLoad: (filePath: string, fileName: string, memory: FilePlaybackMemory | null) => void;
  setScoreLoaded: (metadata: ScoreMetadata) => void;
  setScoreError: (fileName: string, message: string) => void;
  clearScore: () => void;

  setPlayerReady: (ready: boolean) => void;
  setPlaying: (playing: boolean) => void;
  setPosition: (currentTimeMs: number, endTimeMs: number, currentBarIndex: number) => void;
  setSpeedPercent: (percent: number) => void;
  stepSpeed: (dir: 1 | -1) => void;
  toggleMetronome: () => void;
  cycleCountIn: () => void;
  setCountInBars: (bars: CountInBars) => void;
  setCountInIndicator: (indicator: CountInIndicator) => void;

  toggleMute: (trackIndex: number) => void;
  toggleSolo: (trackIndex: number) => void;
  setTrackVolume: (trackIndex: number, volume: number) => void;
  setMasterVolume: (volume: number) => void;

  setLoopRange: (range: LoopRange | null, enableIfSet?: boolean) => void;
  toggleLoopEnabled: () => void;

  openModal: (modal: ActiveModal, settingsTab?: 'sound' | 'appearance' | 'shortcuts') => void;
  setExporting: (exporting: boolean) => void;
  setToast: (toast: ToastNotice | null) => void;
}

export const usePlayerStore = create<PlayerStoreState>((set) => ({
  initialized: false,
  view: { ...DEFAULT_VIEW_SETTINGS },
  resolvedTheme: 'dark',
  soundSettings: {
    activeSource: 'fallback',
    activeUserSoundFontId: null,
    defaultPackInstalled: false,
    defaultPackDismissed: false,
    userSoundFonts: [],
  },
  soundPack: null,
  downloadProgress: { phase: 'idle', downloadedBytes: 0, totalBytes: 0 },
  hasPartialDownload: false,
  activeSoundLabel: 'SONiVOX Fallback',
  recents: [],
  appInfo: null,

  filePath: null,
  fileName: null,
  score: null,
  scoreError: null,
  isLoadingScore: false,

  isPlaying: false,
  playerReady: false,
  currentTimeMs: 0,
  endTimeMs: 0,
  currentBarIndex: 0,

  speedPercent: DEFAULT_SPEED_PERCENT,
  metronomeEnabled: false,
  countInBars: 0,
  countInIndicator: { active: false, bar: 0, totalBars: 0, beat: 0 },

  mix: createDefaultFileMix(0),
  loopRange: null,
  loopEnabled: false,

  activeModal: 'none',
  settingsInitialTab: 'sound',
  isExporting: false,
  toast: null,

  hydrate: (payload) =>
    set({
      initialized: true,
      view: payload.view,
      resolvedTheme: payload.resolvedTheme,
      soundSettings: payload.soundSettings,
      soundPack: payload.soundPack,
      downloadProgress: payload.downloadProgress,
      hasPartialDownload: payload.hasPartialDownload,
      recents: payload.recents,
      appInfo: payload.appInfo,
    }),

  setResolvedTheme: (resolvedTheme) => set({ resolvedTheme }),

  setStaveMode: (staveMode) =>
    set((state) => ({ view: { ...state.view, staveMode } })),

  setLayoutMode: (layoutMode) =>
    set((state) => ({ view: { ...state.view, layoutMode } })),

  setZoom: (zoom) =>
    set((state) => ({
      view: {
        ...state.view,
        zoom: Math.max(MIN_ZOOM_PERCENT, Math.min(MAX_ZOOM_PERCENT, Math.round(zoom))),
      },
    })),

  stepZoom: (dir) =>
    set((state) => ({
      view: {
        ...state.view,
        zoom: Math.max(
          MIN_ZOOM_PERCENT,
          Math.min(MAX_ZOOM_PERCENT, state.view.zoom + dir * ZOOM_STEP_PERCENT),
        ),
      },
    })),

  resetZoom: () =>
    set((state) => ({ view: { ...state.view, zoom: DEFAULT_ZOOM_PERCENT } })),

  setThemeChoice: (theme) =>
    set((state) => ({ view: { ...state.view, theme } })),

  setSelectedTrackIndex: (selectedTrackIndex) =>
    set((state) => ({ view: { ...state.view, selectedTrackIndex } })),

  setSoundSettings: (soundSettings) => set({ soundSettings }),

  setDownloadProgress: (downloadProgress, hasPartial) =>
    set((state) => ({
      downloadProgress,
      hasPartialDownload: hasPartial ?? state.hasPartialDownload,
    })),

  setActiveSoundLabel: (activeSoundLabel) => set({ activeSoundLabel }),

  setRecents: (recents) => set({ recents }),

  beginFileLoad: (filePath, fileName, memory) =>
    set({
      filePath,
      fileName,
      scoreError: null,
      isLoadingScore: true,
      isPlaying: false,
      currentTimeMs: memory?.lastPositionMs ?? 0,
      endTimeMs: 0,
      currentBarIndex: 0,
      mix: memory?.mix ?? createDefaultFileMix(0),
      loopRange: memory?.loopRange ?? null,
      loopEnabled: memory?.loopEnabled ?? false,
    }),

  setScoreLoaded: (score) =>
    set((state) => {
      const clampedTrack = Math.min(
        Math.max(0, state.view.selectedTrackIndex),
        Math.max(0, score.tracks.length - 1),
      );
      const nextTracks = { ...state.mix.tracks };
      for (const track of score.tracks) {
        if (!nextTracks[track.index]) {
          nextTracks[track.index] = { mute: false, solo: false, volume: 1 };
        }
      }
      const nextLoopRange =
        state.loopRange && score.barCount > 0
          ? {
              startBar: Math.min(state.loopRange.startBar, score.barCount - 1),
              endBar: Math.min(state.loopRange.endBar, score.barCount - 1),
            }
          : null;
      return {
        score,
        scoreError: null,
        isLoadingScore: false,
        view: { ...state.view, selectedTrackIndex: clampedTrack },
        mix: {
          masterVolume: state.mix.masterVolume,
          tracks: nextTracks,
        },
        loopRange: nextLoopRange,
      };
    }),

  setScoreError: (fileName, message) =>
    set({
      score: null,
      scoreError: { fileName, message },
      isLoadingScore: false,
      isPlaying: false,
    }),

  clearScore: () =>
    set({
      filePath: null,
      fileName: null,
      score: null,
      scoreError: null,
      isLoadingScore: false,
      isPlaying: false,
      currentTimeMs: 0,
      endTimeMs: 0,
      currentBarIndex: 0,
      loopRange: null,
      loopEnabled: false,
    }),

  setPlayerReady: (playerReady) => set({ playerReady }),

  setPlaying: (isPlaying) => set({ isPlaying }),

  setPosition: (currentTimeMs, endTimeMs, currentBarIndex) =>
    set({ currentTimeMs, endTimeMs, currentBarIndex }),

  setSpeedPercent: (percent) => set({ speedPercent: clampSpeedPercent(percent) }),

  stepSpeed: (dir) =>
    set((state) => ({ speedPercent: stepSpeedPercent(state.speedPercent, dir) })),

  toggleMetronome: () =>
    set((state) => ({ metronomeEnabled: !state.metronomeEnabled })),

  cycleCountIn: () =>
    set((state) => ({ countInBars: cycleCountInBars(state.countInBars) })),

  setCountInBars: (countInBars) => set({ countInBars }),

  setCountInIndicator: (countInIndicator) => set({ countInIndicator }),

  toggleMute: (trackIndex) =>
    set((state) => ({ mix: applyTrackMute(state.mix, trackIndex) })),

  toggleSolo: (trackIndex) =>
    set((state) => ({ mix: applyTrackSolo(state.mix, trackIndex) })),

  setTrackVolume: (trackIndex, volume) =>
    set((state) => ({ mix: applyTrackVolume(state.mix, trackIndex, volume) })),

  setMasterVolume: (volume) =>
    set((state) => ({ mix: applyMasterVolume(state.mix, volume) })),

  setLoopRange: (loopRange, enableIfSet = false) =>
    set((state) => ({
      loopRange,
      loopEnabled: loopRange ? (enableIfSet ? true : state.loopEnabled) : false,
    })),

  toggleLoopEnabled: () =>
    set((state) => {
      if (!state.score || state.score.barCount === 0) return state;
      const nextEnabled = !state.loopEnabled;
      const range =
        state.loopRange ??
        (nextEnabled
          ? {
              startBar: state.currentBarIndex,
              endBar: Math.min(state.score.barCount - 1, state.currentBarIndex + 1),
            }
          : null);
      return {
        loopEnabled: nextEnabled,
        loopRange: range,
      };
    }),

  openModal: (activeModal, settingsTab) =>
    set((state) => ({
      activeModal,
      settingsInitialTab: settingsTab ?? state.settingsInitialTab,
    })),

  setExporting: (isExporting) => set({ isExporting }),

  setToast: (toast) => set({ toast }),
}));
