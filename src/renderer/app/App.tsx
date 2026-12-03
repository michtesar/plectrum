import { useCallback, useEffect, useRef, useState } from 'react';
import type { DragEvent } from 'react';
import type {
  LayoutModeChoice,
  LoopRange,
  OpenedScoreFile,
  ResolvedTheme,
  SoundSourceKind,
  StaveMode,
  ThemeChoice,
} from '../../shared/types';
import { t } from '../i18n';
import { EmptyState } from '../library/EmptyState';
import { MixerSidebar } from '../mixer/MixerSidebar';
import { AlphaTabEngine } from '../score/AlphaTabEngine';
import { ScoreCanvas } from '../score/ScoreCanvas';
import { AboutModal } from '../settings/AboutModal';
import { FirstRunBanner } from '../settings/FirstRunBanner';
import { SettingsModal } from '../settings/SettingsModal';
import { ShortcutsModal } from '../settings/ShortcutsModal';
import { usePlayerStore } from '../store/usePlayerStore';
import { TransportBar } from '../transport/TransportBar';
import { TitleBar } from './TitleBar';

function resolveThemeChoice(choice: ThemeChoice): ResolvedTheme {
  if (choice === 'dark' || choice === 'light') return choice;
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function App() {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const alphaTabHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<AlphaTabEngine | null>(null);
  const pendingScoreBytesRef = useRef<Uint8Array | null>(null);
  const pendingRestorePositionRef = useRef<number>(0);
  const saveMemoryTimerRef = useRef<number | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const initialized = usePlayerStore((s) => s.initialized);
  const view = usePlayerStore((s) => s.view);
  const resolvedTheme = usePlayerStore((s) => s.resolvedTheme);
  const filePath = usePlayerStore((s) => s.filePath);
  const fileName = usePlayerStore((s) => s.fileName);
  const score = usePlayerStore((s) => s.score);
  const scoreError = usePlayerStore((s) => s.scoreError);
  const activeModal = usePlayerStore((s) => s.activeModal);
  const isExporting = usePlayerStore((s) => s.isExporting);
  const toast = usePlayerStore((s) => s.toast);

  const hasScoreSurface = Boolean(filePath || score || scoreError);

  const scheduleSaveMemory = useCallback(() => {
    if (saveMemoryTimerRef.current !== null) {
      window.clearTimeout(saveMemoryTimerRef.current);
    }
    saveMemoryTimerRef.current = window.setTimeout(() => {
      const state = usePlayerStore.getState();
      if (!state.filePath || !state.score) return;
      void window.plectrum.settings.saveFileMemory(state.filePath, {
        lastPositionMs: state.currentTimeMs,
        mix: state.mix,
        loopRange: state.loopRange,
        loopEnabled: state.loopEnabled,
      });
    }, 350);
  }, []);

  const loadActiveSoundsIntoEngine = useCallback(async () => {
    try {
      const payload = await window.plectrum.sounds.loadActive();
      usePlayerStore.getState().setActiveSoundLabel(payload.activeLabel);
      engineRef.current?.loadSoundPayload(payload);
    } catch {
      // Fallback already handled in main
    }
  }, []);

  const openOpenedFile = useCallback((opened: OpenedScoreFile) => {
    const store = usePlayerStore.getState();
    store.beginFileLoad(opened.path, opened.fileName, opened.memory);
    pendingRestorePositionRef.current = opened.memory?.lastPositionMs ?? 0;
    pendingScoreBytesRef.current = opened.data;

    if (engineRef.current) {
      pendingScoreBytesRef.current = null;
      engineRef.current.loadScoreBytes(opened.data, store.view.selectedTrackIndex);
    }

    void window.plectrum.settings.get().then((all) => {
      usePlayerStore.getState().setRecents(all.recents);
    });
  }, []);

  const handleOpenDialog = useCallback(async () => {
    try {
      const opened = await window.plectrum.files.openDialog();
      if (opened) openOpenedFile(opened);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      usePlayerStore.getState().setScoreError(fileName ?? t('app.untitled'), msg);
    }
  }, [fileName, openOpenedFile]);

  const handleOpenRecent = useCallback(
    async (targetPath: string) => {
      try {
        const opened = await window.plectrum.files.openRecent(targetPath);
        openOpenedFile(opened);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const name = targetPath.split('/').pop() ?? targetPath;
        usePlayerStore.getState().setScoreError(name, msg);
      }
    },
    [openOpenedFile],
  );

  const handleExportMidi = useCallback(async () => {
    const engine = engineRef.current;
    const state = usePlayerStore.getState();
    if (!engine || !state.score) return;
    state.setExporting(true);
    try {
      const bytes = engine.exportMidiBytes();
      const saved = await window.plectrum.files.saveExport(
        'midi',
        state.score.title || state.fileName || 'score',
        bytes,
      );
      if (saved) {
        state.setToast({
          message: t('tools.exportedTo', { format: 'MIDI', file: saved.split('/').pop() ?? saved }),
        });
      }
    } catch (err) {
      state.setToast({
        message: t('tools.exportFailed', {
          reason: err instanceof Error ? err.message : String(err),
        }),
        isError: true,
      });
    } finally {
      usePlayerStore.getState().setExporting(false);
    }
  }, []);

  const handleExportWav = useCallback(async () => {
    const engine = engineRef.current;
    const state = usePlayerStore.getState();
    if (!engine || !state.score) return;
    state.setExporting(true);
    try {
      const bytes = await engine.exportWavBytes(state.mix);
      const saved = await window.plectrum.files.saveExport(
        'wav',
        state.score.title || state.fileName || 'score',
        bytes,
      );
      if (saved) {
        state.setToast({
          message: t('tools.exportedTo', { format: 'WAV', file: saved.split('/').pop() ?? saved }),
        });
      }
    } catch (err) {
      state.setToast({
        message: t('tools.exportFailed', {
          reason: err instanceof Error ? err.message : String(err),
        }),
        isError: true,
      });
    } finally {
      usePlayerStore.getState().setExporting(false);
    }
  }, []);

  const handleExportPdf = useCallback(async () => {
    const engine = engineRef.current;
    const state = usePlayerStore.getState();
    if (!engine || !state.score) return;
    state.setExporting(true);
    let restore: (() => void) | null = null;
    try {
      restore = await engine.prepareForPrint();
      const saved = await window.plectrum.files.exportPdf(
        state.score.title || state.fileName || 'score',
      );
      if (saved) {
        state.setToast({
          message: t('tools.exportedTo', { format: 'PDF', file: saved.split('/').pop() ?? saved }),
        });
      }
    } catch (err) {
      state.setToast({
        message: t('tools.exportFailed', {
          reason: err instanceof Error ? err.message : String(err),
        }),
        isError: true,
      });
    } finally {
      restore?.();
      usePlayerStore.getState().setExporting(false);
    }
  }, []);

  const handlePrint = useCallback(async () => {
    const engine = engineRef.current;
    const state = usePlayerStore.getState();
    if (!engine || !state.score) return;
    let restore: (() => void) | null = null;
    try {
      restore = await engine.prepareForPrint();
      await window.plectrum.files.print();
    } finally {
      restore?.();
    }
  }, []);

  const persistView = useCallback((patch: Partial<typeof view>) => {
    void window.plectrum.settings.updateView(patch);
  }, []);

  const handleStaveMode = useCallback(
    (mode: StaveMode) => {
      usePlayerStore.getState().setStaveMode(mode);
      persistView({ staveMode: mode });
      const state = usePlayerStore.getState();
      engineRef.current?.updateViewOptions({
        staveMode: mode,
        layoutMode: state.view.layoutMode,
        zoom: state.view.zoom,
        theme: state.resolvedTheme,
      });
    },
    [persistView],
  );

  const handleLayoutMode = useCallback(
    (mode: LayoutModeChoice) => {
      usePlayerStore.getState().setLayoutMode(mode);
      persistView({ layoutMode: mode });
      const state = usePlayerStore.getState();
      engineRef.current?.updateViewOptions({
        staveMode: state.view.staveMode,
        layoutMode: mode,
        zoom: state.view.zoom,
        theme: state.resolvedTheme,
      });
    },
    [persistView],
  );

  const handleStepZoom = useCallback(
    (dir: 1 | -1) => {
      usePlayerStore.getState().stepZoom(dir);
      const state = usePlayerStore.getState();
      persistView({ zoom: state.view.zoom });
      engineRef.current?.updateViewOptions({
        staveMode: state.view.staveMode,
        layoutMode: state.view.layoutMode,
        zoom: state.view.zoom,
        theme: state.resolvedTheme,
      });
    },
    [persistView],
  );

  const handleResetZoom = useCallback(() => {
    usePlayerStore.getState().resetZoom();
    const state = usePlayerStore.getState();
    persistView({ zoom: state.view.zoom });
    engineRef.current?.updateViewOptions({
      staveMode: state.view.staveMode,
      layoutMode: state.view.layoutMode,
      zoom: state.view.zoom,
      theme: state.resolvedTheme,
    });
  }, [persistView]);

  const handleThemeChange = useCallback(
    (choice: ThemeChoice) => {
      const resolved = resolveThemeChoice(choice);
      usePlayerStore.getState().setThemeChoice(choice);
      usePlayerStore.getState().setResolvedTheme(resolved);
      persistView({ theme: choice });
      const state = usePlayerStore.getState();
      engineRef.current?.updateViewOptions({
        staveMode: state.view.staveMode,
        layoutMode: state.view.layoutMode,
        zoom: state.view.zoom,
        theme: resolved,
      });
    },
    [persistView],
  );

  const handleSelectTrack = useCallback(
    (trackIndex: number) => {
      usePlayerStore.getState().setSelectedTrackIndex(trackIndex);
      persistView({ selectedTrackIndex: trackIndex });
      engineRef.current?.renderTrack(trackIndex);
    },
    [persistView],
  );

  const handleTogglePlay = useCallback(() => {
    const state = usePlayerStore.getState();
    if (!state.score) return;
    engineRef.current?.playOrPause(state.countInBars);
  }, []);

  const handleStop = useCallback(() => {
    engineRef.current?.stop();
  }, []);

  const handleSeekMs = useCallback(
    (ms: number) => {
      engineRef.current?.seekToTimeMs(ms);
      scheduleSaveMemory();
    },
    [scheduleSaveMemory],
  );

  const handleSpeedChange = useCallback((percent: number) => {
    usePlayerStore.getState().setSpeedPercent(percent);
    const next = usePlayerStore.getState().speedPercent;
    engineRef.current?.setSpeedPercent(next);
  }, []);

  const handleStepSpeed = useCallback((dir: 1 | -1) => {
    usePlayerStore.getState().stepSpeed(dir);
    const next = usePlayerStore.getState().speedPercent;
    engineRef.current?.setSpeedPercent(next);
  }, []);

  const handleToggleLoop = useCallback(() => {
    usePlayerStore.getState().toggleLoopEnabled();
    const state = usePlayerStore.getState();
    engineRef.current?.applyLoop(state.loopRange, state.loopEnabled);
    scheduleSaveMemory();
  }, [scheduleSaveMemory]);

  const handleLoopRangeSelect = useCallback(
    (range: LoopRange) => {
      usePlayerStore.getState().setLoopRange(range, true);
      const state = usePlayerStore.getState();
      engineRef.current?.applyLoop(state.loopRange, state.loopEnabled);
      scheduleSaveMemory();
    },
    [scheduleSaveMemory],
  );

  const handleClearLoop = useCallback(() => {
    usePlayerStore.getState().setLoopRange(null, false);
    engineRef.current?.applyLoop(null, false);
    scheduleSaveMemory();
  }, [scheduleSaveMemory]);

  const handleToggleMetronome = useCallback(() => {
    usePlayerStore.getState().toggleMetronome();
    engineRef.current?.setMetronomeEnabled(usePlayerStore.getState().metronomeEnabled);
  }, []);

  const handleCycleCountIn = useCallback(() => {
    usePlayerStore.getState().cycleCountIn();
  }, []);

  const handleToggleMute = useCallback(
    (trackIndex: number) => {
      usePlayerStore.getState().toggleMute(trackIndex);
      engineRef.current?.applyMix(usePlayerStore.getState().mix);
      scheduleSaveMemory();
    },
    [scheduleSaveMemory],
  );

  const handleToggleSolo = useCallback(
    (trackIndex: number) => {
      usePlayerStore.getState().toggleSolo(trackIndex);
      engineRef.current?.applyMix(usePlayerStore.getState().mix);
      scheduleSaveMemory();
    },
    [scheduleSaveMemory],
  );

  const handleTrackVolumeChange = useCallback(
    (trackIndex: number, volume: number) => {
      usePlayerStore.getState().setTrackVolume(trackIndex, volume);
      engineRef.current?.applyMix(usePlayerStore.getState().mix);
      scheduleSaveMemory();
    },
    [scheduleSaveMemory],
  );

  const handleMasterVolumeChange = useCallback(
    (volume: number) => {
      usePlayerStore.getState().setMasterVolume(volume);
      engineRef.current?.applyMix(usePlayerStore.getState().mix);
      scheduleSaveMemory();
    },
    [scheduleSaveMemory],
  );

  const handleStartSoundDownload = useCallback(async () => {
    const progress = await window.plectrum.sounds.startDownload();
    const status = await window.plectrum.sounds.getStatus();
    const store = usePlayerStore.getState();
    store.setSoundSettings(status.settings);
    store.setDownloadProgress(progress, status.hasPartialDownload);
    if (progress.phase === 'installed') {
      await loadActiveSoundsIntoEngine();
    }
  }, [loadActiveSoundsIntoEngine]);

  const handleCancelSoundDownload = useCallback(async () => {
    const status = await window.plectrum.sounds.cancelDownload();
    const store = usePlayerStore.getState();
    store.setSoundSettings(status.settings);
    store.setDownloadProgress(status.progress, status.hasPartialDownload);
  }, []);

  const handleDismissFirstRun = useCallback(async () => {
    const updated = await window.plectrum.sounds.dismissFirstRun();
    usePlayerStore.getState().setSoundSettings(updated);
  }, []);

  const handleImportSoundFont = useCallback(async () => {
    try {
      const result = await window.plectrum.sounds.importDialog();
      if (!result) return;
      usePlayerStore.getState().setSoundSettings(result.settings);
      await loadActiveSoundsIntoEngine();
    } catch (err) {
      usePlayerStore.getState().setToast({
        message: err instanceof Error ? err.message : String(err),
        isError: true,
      });
    }
  }, [loadActiveSoundsIntoEngine]);

  const handleSelectSoundSource = useCallback(
    async (source: SoundSourceKind, userSoundFontId?: string | null) => {
      try {
        const updated = await window.plectrum.sounds.selectSource(source, userSoundFontId);
        usePlayerStore.getState().setSoundSettings(updated);
        await loadActiveSoundsIntoEngine();
      } catch (err) {
        usePlayerStore.getState().setToast({
          message: err instanceof Error ? err.message : String(err),
          isError: true,
        });
      }
    },
    [loadActiveSoundsIntoEngine],
  );

  const handleRemoveSoundFont = useCallback(
    async (id: string) => {
      const updated = await window.plectrum.sounds.removeUser(id);
      usePlayerStore.getState().setSoundSettings(updated);
      await loadActiveSoundsIntoEngine();
    },
    [loadActiveSoundsIntoEngine],
  );

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
  }, [resolvedTheme]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: light)');
    const listener = (): void => {
      const currentChoice = usePlayerStore.getState().view.theme;
      if (currentChoice !== 'system') return;
      const next = media.matches ? 'light' : 'dark';
      usePlayerStore.getState().setResolvedTheme(next);
      const state = usePlayerStore.getState();
      engineRef.current?.updateViewOptions({
        staveMode: state.view.staveMode,
        layoutMode: state.view.layoutMode,
        zoom: state.view.zoom,
        theme: next,
      });
    };
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([
      window.plectrum.settings.get(),
      window.plectrum.sounds.getStatus(),
      window.plectrum.app.getInfo(),
    ]).then(([settings, soundStatus, appInfo]) => {
      if (!active) return;
      const resolved = resolveThemeChoice(settings.view.theme);
      usePlayerStore.getState().hydrate({
        view: settings.view,
        resolvedTheme: resolved,
        soundSettings: soundStatus.settings,
        soundPack: soundStatus.pack,
        downloadProgress: soundStatus.progress,
        hasPartialDownload: soundStatus.hasPartialDownload,
        recents: settings.recents,
        appInfo,
      });
      void loadActiveSoundsIntoEngine();
    });

    const offProgress = window.plectrum.events.onSoundDownloadProgress((progress) => {
      usePlayerStore.getState().setDownloadProgress(progress);
    });

    const offOpenPath = window.plectrum.events.onOpenFilePath((incomingPath) => {
      void handleOpenRecent(incomingPath);
    });

    return () => {
      active = false;
      offProgress();
      offOpenPath();
    };
  }, [handleOpenRecent, loadActiveSoundsIntoEngine]);

  useEffect(() => {
    const offMenu = window.plectrum.events.onMenuCommand((command) => {
      switch (command.type) {
        case 'open-file':
          void handleOpenDialog();
          break;
        case 'open-recent':
          void handleOpenRecent(command.path);
          break;
        case 'export-midi':
          void handleExportMidi();
          break;
        case 'export-wav':
          void handleExportWav();
          break;
        case 'export-pdf':
          void handleExportPdf();
          break;
        case 'print':
          void handlePrint();
          break;
        case 'toggle-play':
          handleTogglePlay();
          break;
        case 'stop':
          handleStop();
          break;
        case 'toggle-loop':
          handleToggleLoop();
          break;
        case 'toggle-metronome':
          handleToggleMetronome();
          break;
        case 'cycle-count-in':
          handleCycleCountIn();
          break;
        case 'speed-up':
          handleStepSpeed(1);
          break;
        case 'speed-down':
          handleStepSpeed(-1);
          break;
        case 'zoom-in':
          handleStepZoom(1);
          break;
        case 'zoom-out':
          handleStepZoom(-1);
          break;
        case 'zoom-reset':
          handleResetZoom();
          break;
        case 'open-settings':
          usePlayerStore.getState().openModal('settings', 'sound');
          break;
        case 'open-shortcuts':
          usePlayerStore.getState().openModal('shortcuts');
          break;
        case 'open-about':
          usePlayerStore.getState().openModal('about');
          break;
      }
    });
    return offMenu;
  }, [
    handleCycleCountIn,
    handleExportMidi,
    handleExportPdf,
    handleExportWav,
    handleOpenDialog,
    handleOpenRecent,
    handlePrint,
    handleResetZoom,
    handleStepSpeed,
    handleStepZoom,
    handleStop,
    handleToggleLoop,
    handleToggleMetronome,
    handleTogglePlay,
  ]);

  useEffect(() => {
    if (!initialized || !hasScoreSurface || scoreError) return;
    const host = alphaTabHostRef.current;
    const viewport = viewportRef.current;
    if (!host || !viewport) return;
    if (engineRef.current) return;

    const initialState = usePlayerStore.getState();
    const engine = new AlphaTabEngine(
      host,
      viewport,
      {
        staveMode: initialState.view.staveMode,
        layoutMode: initialState.view.layoutMode,
        zoom: initialState.view.zoom,
        theme: initialState.resolvedTheme,
      },
      {
        onScoreLoaded: (metadata) => {
          const state = usePlayerStore.getState();
          state.setScoreLoaded(metadata);
          const updatedState = usePlayerStore.getState();
          engine.applyMix(updatedState.mix);
          engine.applyLoop(updatedState.loopRange, updatedState.loopEnabled);
          engine.setSpeedPercent(updatedState.speedPercent);
          engine.setMetronomeEnabled(updatedState.metronomeEnabled);
          if (state.filePath) {
            void window.plectrum.files
              .recordMetadata(state.filePath, metadata.title, metadata.artist)
              .then((recents) => usePlayerStore.getState().setRecents(recents));
          }
          if (pendingRestorePositionRef.current > 0) {
            const restoreMs = pendingRestorePositionRef.current;
            pendingRestorePositionRef.current = 0;
            window.setTimeout(() => engine.seekToTimeMs(restoreMs), 120);
          }
        },
        onScoreError: (message) => {
          const state = usePlayerStore.getState();
          state.setScoreError(state.fileName ?? t('app.untitled'), message);
        },
        onPlayerReady: (ready) => {
          usePlayerStore.getState().setPlayerReady(ready);
        },
        onPlayerStateChanged: (playing) => {
          usePlayerStore.getState().setPlaying(playing);
          if (!playing) {
            scheduleSaveMemory();
          }
        },
        onPositionChanged: (currentTimeMs, endTimeMs, barIndex) => {
          usePlayerStore.getState().setPosition(currentTimeMs, endTimeMs, barIndex);
        },
        onLoopRangeChanged: (range) => {
          if (range) {
            usePlayerStore.getState().setLoopRange(range, true);
            scheduleSaveMemory();
          }
        },
        onCountInChanged: (indicator) => {
          usePlayerStore.getState().setCountInIndicator(indicator);
        },
        onRenderFinished: () => {
          // Score SVG ready
        },
      },
    );

    engineRef.current = engine;
    void loadActiveSoundsIntoEngine();

    if (pendingScoreBytesRef.current) {
      const bytes = pendingScoreBytesRef.current;
      pendingScoreBytesRef.current = null;
      engine.loadScoreBytes(bytes, initialState.view.selectedTrackIndex);
    }

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [hasScoreSurface, initialized, loadActiveSoundsIntoEngine, scheduleSaveMemory, scoreError]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        void handleOpenDialog();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === ',') {
        e.preventDefault();
        usePlayerStore.getState().openModal('settings', 'sound');
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        void handlePrint();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        handleStepZoom(1);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === '-') {
        e.preventDefault();
        handleStepZoom(-1);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === '0') {
        e.preventDefault();
        handleResetZoom();
        return;
      }

      if (usePlayerStore.getState().activeModal !== 'none') return;
      if (isInput) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'Escape' || e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleStop();
      } else if (e.key.toLowerCase() === 'l') {
        e.preventDefault();
        handleToggleLoop();
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        handleToggleMetronome();
      } else if (e.key.toLowerCase() === 'c') {
        e.preventDefault();
        handleCycleCountIn();
      } else if (e.key === '[') {
        e.preventDefault();
        handleStepSpeed(-1);
      } else if (e.key === ']') {
        e.preventDefault();
        handleStepSpeed(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        engineRef.current?.stepBar(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        engineRef.current?.stepBar(1);
      } else if (e.key === '?') {
        e.preventDefault();
        usePlayerStore.getState().openModal('shortcuts');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleCycleCountIn,
    handleOpenDialog,
    handlePrint,
    handleResetZoom,
    handleStepSpeed,
    handleStepZoom,
    handleStop,
    handleToggleLoop,
    handleToggleMetronome,
    handleTogglePlay,
  ]);

  const handleDragOver = (e: DragEvent<HTMLDivElement>): void => {
    e.preventDefault();
    if (!isDraggingFile) setIsDraggingFile(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>): void => {
    if (e.currentTarget === e.target) {
      setIsDraggingFile(false);
    }
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>): Promise<void> => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files[0];
    if (!file) return;
    try {
      const opened = await window.plectrum.files.openDroppedFile(file);
      openOpenedFile(opened);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      usePlayerStore.getState().setScoreError(file.name || t('app.untitled'), msg);
    }
  };

  return (
    <div
      className={`folio-shell${hasScoreSurface ? '' : ' is-empty'}`}
      data-testid="folio-shell"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={(e) => void handleDrop(e)}
    >
      <TitleBar onOpenFile={() => void handleOpenDialog()} />

      {hasScoreSurface && (
        <TransportBar
          onTogglePlay={handleTogglePlay}
          onStop={handleStop}
          onSeekMs={handleSeekMs}
          onSpeedChange={handleSpeedChange}
          onToggleLoop={handleToggleLoop}
          onToggleMetronome={handleToggleMetronome}
          onCycleCountIn={handleCycleCountIn}
        />
      )}

      <main className="main-area">
        <FirstRunBanner
          onStartDownload={() => void handleStartSoundDownload()}
          onCancelDownload={() => void handleCancelSoundDownload()}
          onDismiss={() => void handleDismissFirstRun()}
        />

        {toast && (
          <div
            className={`export-toast${toast.isError ? ' is-error' : ''}`}
            role="status"
            data-testid="toast-notice"
          >
            <span>{toast.message}</span>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => usePlayerStore.getState().setToast(null)}
            >
              {t('firstRun.dismiss')}
            </button>
          </div>
        )}

        {hasScoreSurface ? (
          <>
            <div className="tools-bar" data-testid="tools-bar">
              <div className="pill-group" role="group" aria-label={t('tools.staveBoth')}>
                {(['notation', 'tab', 'both'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={view.staveMode === mode}
                    data-testid={`stave-mode-${mode}`}
                    onClick={() => handleStaveMode(mode)}
                  >
                    {mode === 'notation'
                      ? t('tools.staveNotation')
                      : mode === 'tab'
                        ? t('tools.staveTab')
                        : t('tools.staveBoth')}
                  </button>
                ))}
              </div>

              <span className="tools-spacer" />

              <div className="pill-group" role="group" aria-label={t('tools.zoomReset')}>
                <button
                  type="button"
                  data-testid="btn-zoom-out"
                  aria-label={t('tools.zoomOut')}
                  onClick={() => handleStepZoom(-1)}
                >
                  −
                </button>
                <button
                  type="button"
                  className="zoom-readout"
                  data-testid="zoom-readout"
                  aria-label={t('tools.zoomReset')}
                  onClick={handleResetZoom}
                >
                  {t('transport.speedValue', { value: view.zoom })}
                </button>
                <button
                  type="button"
                  data-testid="btn-zoom-in"
                  aria-label={t('tools.zoomIn')}
                  onClick={() => handleStepZoom(1)}
                >
                  +
                </button>
              </div>

              <div className="pill-group" role="group" aria-label={t('tools.layoutPage')}>
                <button
                  type="button"
                  aria-pressed={view.layoutMode === 'page'}
                  data-testid="layout-page"
                  onClick={() => handleLayoutMode('page')}
                >
                  {t('tools.layoutPage')}
                </button>
                <button
                  type="button"
                  aria-pressed={view.layoutMode === 'horizontal'}
                  data-testid="layout-horizontal"
                  onClick={() => handleLayoutMode('horizontal')}
                >
                  {t('tools.layoutHorizontal')}
                </button>
              </div>

              <div className="pill-group" role="group" aria-label={t('titlebar.export')}>
                <button
                  type="button"
                  disabled={!score || isExporting}
                  data-testid="btn-export-midi"
                  onClick={() => void handleExportMidi()}
                >
                  {isExporting ? t('tools.exporting') : t('tools.exportMidi')}
                </button>
                <button
                  type="button"
                  disabled={!score || isExporting}
                  data-testid="btn-export-wav"
                  onClick={() => void handleExportWav()}
                >
                  {t('tools.exportWav')}
                </button>
                <button
                  type="button"
                  disabled={!score || isExporting}
                  data-testid="btn-export-pdf"
                  onClick={() => void handleExportPdf()}
                >
                  {t('tools.exportPdf')}
                </button>
                <button
                  type="button"
                  disabled={!score || isExporting}
                  data-testid="btn-print"
                  onClick={() => void handlePrint()}
                >
                  {t('tools.print')}
                </button>
              </div>
            </div>

            <ScoreCanvas
              viewportRef={viewportRef}
              alphaTabHostRef={alphaTabHostRef}
              onSelectBar={(barIdx) => engineRef.current?.seekToBar(barIdx)}
              onLoopRangeSelect={handleLoopRangeSelect}
              onClearLoop={handleClearLoop}
              onOpenAnother={() => void handleOpenDialog()}
              onBackToLibrary={() => usePlayerStore.getState().clearScore()}
            />
          </>
        ) : (
          <EmptyState
            onOpenFile={() => void handleOpenDialog()}
            onOpenRecent={(p) => void handleOpenRecent(p)}
            onClearRecents={() => {
              void window.plectrum.settings.clearRecents().then((recents) => {
                usePlayerStore.getState().setRecents(recents);
              });
            }}
          />
        )}
      </main>

      {hasScoreSurface && (
        <MixerSidebar
          onSelectTrack={handleSelectTrack}
          onToggleMute={handleToggleMute}
          onToggleSolo={handleToggleSolo}
          onTrackVolumeChange={handleTrackVolumeChange}
          onMasterVolumeChange={handleMasterVolumeChange}
        />
      )}

      {isDraggingFile && (
        <div className="drop-overlay" data-testid="drop-overlay">
          <div className="drop-overlay-box">
            <h2>{t('drop.overlayTitle')}</h2>
            <p>{t('drop.overlaySubtitle')}</p>
          </div>
        </div>
      )}

      {activeModal === 'settings' && (
        <SettingsModal
          onClose={() => usePlayerStore.getState().openModal('none')}
          onThemeChange={handleThemeChange}
          onSelectSoundSource={(source, id) => void handleSelectSoundSource(source, id)}
          onImportSoundFont={() => void handleImportSoundFont()}
          onRemoveSoundFont={(id) => void handleRemoveSoundFont(id)}
          onStartDownload={() => void handleStartSoundDownload()}
          onCancelDownload={() => void handleCancelSoundDownload()}
        />
      )}

      {activeModal === 'shortcuts' && (
        <ShortcutsModal onClose={() => usePlayerStore.getState().openModal('none')} />
      )}

      {activeModal === 'about' && (
        <AboutModal onClose={() => usePlayerStore.getState().openModal('none')} />
      )}
    </div>
  );
}
