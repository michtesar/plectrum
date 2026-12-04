import * as alphaTab from '@coderline/alphatab';
import { TRACK_ACCENT_PALETTE } from '../../shared/constants';
import { buildCountInSchedule } from '../../shared/metronome';
import { resolveMixMatrix } from '../../shared/mixer';
import { speedPercentToRatio } from '../../shared/speed';
import { encodeStereoFloat32ToWav } from '../../shared/wav';
import type {
  CountInBars,
  FileMixState,
  LayoutModeChoice,
  LoopRange,
  ResolvedTheme,
  ScoreMetadata,
  ScoreTrackInfo,
  SoundLoadPayload,
  StaveMode,
} from '../../shared/types';
import type { CountInIndicator } from '../store/usePlayerStore';

export interface AlphaTabEngineCallbacks {
  onScoreLoaded: (metadata: ScoreMetadata) => void;
  onScoreError: (message: string) => void;
  onPlayerReady: (ready: boolean) => void;
  onPlayerStateChanged: (playing: boolean) => void;
  onPositionChanged: (currentTimeMs: number, endTimeMs: number, barIndex: number) => void;
  onLoopRangeChanged: (range: LoopRange | null) => void;
  onCountInChanged: (indicator: CountInIndicator) => void;
  onRenderFinished: () => void;
}

function mapStaveMode(mode: StaveMode): alphaTab.StaveProfile {
  switch (mode) {
    case 'notation':
      return alphaTab.StaveProfile.Score;
    case 'tab':
      return alphaTab.StaveProfile.Tab;
    case 'both':
    default:
      return alphaTab.StaveProfile.ScoreTab;
  }
}

function mapLayoutMode(mode: LayoutModeChoice): alphaTab.LayoutMode {
  return mode === 'horizontal' ? alphaTab.LayoutMode.Horizontal : alphaTab.LayoutMode.Page;
}

function applyThemeColors(resources: alphaTab.RenderingResources, theme: ResolvedTheme): void {
  if (theme === 'dark') {
    resources.staffLineColor = new alphaTab.model.Color(86, 80, 58, 255);
    resources.barSeparatorColor = new alphaTab.model.Color(124, 116, 92, 255);
    resources.barNumberColor = new alphaTab.model.Color(111, 208, 160, 255);
    resources.mainGlyphColor = new alphaTab.model.Color(236, 230, 212, 255);
    resources.secondaryGlyphColor = new alphaTab.model.Color(180, 171, 148, 200);
    resources.scoreInfoColor = new alphaTab.model.Color(236, 230, 212, 255);
  } else {
    resources.staffLineColor = new alphaTab.model.Color(194, 185, 162, 255);
    resources.barSeparatorColor = new alphaTab.model.Color(102, 95, 82, 255);
    resources.barNumberColor = new alphaTab.model.Color(45, 106, 85, 255);
    resources.mainGlyphColor = new alphaTab.model.Color(42, 38, 31, 255);
    resources.secondaryGlyphColor = new alphaTab.model.Color(92, 85, 73, 200);
    resources.scoreInfoColor = new alphaTab.model.Color(42, 38, 31, 255);
  }
}

function describeTrackTuning(track: alphaTab.model.Track): string {
  const staff = track.staves[0];
  if (!staff) return '';
  if (staff.isPercussion) return 'Percussion';
  if (staff.stringTuning.name) return staff.stringTuning.name;
  const tunings = staff.stringTuning.tunings;
  if (!tunings || tunings.length === 0) return 'Standard';
  return `${tunings.length}-string`;
}

function extractScoreMetadata(score: alphaTab.model.Score): ScoreMetadata {
  const tracks: ScoreTrackInfo[] = score.tracks.map((track, idx) => ({
    index: track.index,
    name: track.name || `Track ${idx + 1}`,
    shortName: track.shortName || track.name || `T${idx + 1}`,
    color: TRACK_ACCENT_PALETTE[idx % TRACK_ACCENT_PALETTE.length] ?? '#2d6a55',
    isPercussion: track.staves[0]?.isPercussion === true,
    tuningLabel: describeTrackTuning(track),
    channelVolume: track.playbackInfo.volume,
  }));

  return {
    title: score.title || '',
    artist: score.artist || '',
    album: score.album || '',
    tempo: score.tempo || 120,
    barCount: score.masterBars.length,
    tracks,
  };
}

export class AlphaTabEngine {
  private readonly api: alphaTab.AlphaTabApi;
  private readonly callbacks: AlphaTabEngineCallbacks;
  private currentScore: alphaTab.model.Score | null = null;
  private currentSoundPayload: SoundLoadPayload | null = null;
  private soundFontLoaded = false;
  private countInTimers: number[] = [];
  private countInContext: AudioContext | null = null;
  private countInActive = false;
  private currentSpeedPercent = 100;
  private currentTheme: ResolvedTheme = 'dark';
  private currentLayoutMode: LayoutModeChoice = 'page';
  private currentBarIndex = 0;

  constructor(
    container: HTMLElement,
    scrollElement: HTMLElement,
    initial: {
      staveMode: StaveMode;
      layoutMode: LayoutModeChoice;
      zoom: number;
      theme: ResolvedTheme;
    },
    callbacks: AlphaTabEngineCallbacks,
  ) {
    this.callbacks = callbacks;
    this.currentTheme = initial.theme;
    this.currentLayoutMode = initial.layoutMode;

    const settings = new alphaTab.Settings();
    settings.core.engine = 'svg';
    settings.core.useWorkers = true;
    settings.core.fontDirectory = '/font/';
    settings.display.staveProfile = mapStaveMode(initial.staveMode);
    settings.display.layoutMode = mapLayoutMode(initial.layoutMode);
    settings.display.scale = initial.zoom / 100;
    settings.display.barCountPerPartial = 8;
    applyThemeColors(settings.display.resources, initial.theme);

    settings.player.playerMode = alphaTab.PlayerMode.EnabledSynthesizer;
    settings.player.enableCursor = true;
    settings.player.enableUserInteraction = true;
    settings.player.scrollMode = alphaTab.ScrollMode.Continuous;
    settings.player.scrollElement = scrollElement;
    settings.player.scrollOffsetY = -28;

    this.api = new alphaTab.AlphaTabApi(container, settings);
    this.api.countInVolume = 0;

    this.api.scoreLoaded.on((score) => {
      this.currentScore = score;
      this.callbacks.onScoreLoaded(extractScoreMetadata(score));
    });

    this.api.error.on((err) => {
      const msg = err instanceof Error ? err.message : String(err);
      this.callbacks.onScoreError(msg);
    });

    this.api.playerReady.on(() => {
      this.callbacks.onPlayerReady(true);
      if (this.currentSoundPayload && !this.soundFontLoaded) {
        this.applySoundPayloadToApi(this.currentSoundPayload);
      }
    });

    this.api.playerStateChanged.on((args) => {
      const playing = args.state === alphaTab.synth.PlayerState.Playing;
      this.callbacks.onPlayerStateChanged(playing);
    });

    this.api.playerPositionChanged.on((args) => {
      const barIndex = this.findBarIndexForTick(args.currentTick);
      this.currentBarIndex = barIndex;
      this.callbacks.onPositionChanged(args.currentTime, args.endTime, barIndex);
    });

    this.api.playbackRangeChanged.on((args) => {
      if (!args.playbackRange || !this.currentScore) {
        return;
      }
      const startBar = this.findBarIndexForTick(args.playbackRange.startTick);
      const endBar = this.findBarIndexForTick(Math.max(0, args.playbackRange.endTick - 1));
      this.callbacks.onLoopRangeChanged({
        startBar: Math.min(startBar, endBar),
        endBar: Math.max(startBar, endBar),
      });
    });

    this.api.renderFinished.on(() => {
      this.callbacks.onRenderFinished();
    });
  }

  private findBarIndexForTick(tick: number): number {
    const score = this.currentScore;
    if (!score || score.masterBars.length === 0) return 0;
    const bars = score.masterBars;
    let low = 0;
    let high = bars.length - 1;
    while (low <= high) {
      const mid = (low + high) >> 1;
      const bar = bars[mid];
      if (!bar) break;
      const start = bar.start;
      const end = start + bar.calculateDuration();
      if (tick < start) {
        high = mid - 1;
      } else if (tick >= end) {
        low = mid + 1;
      } else {
        return mid;
      }
    }
    return Math.max(0, Math.min(bars.length - 1, low));
  }

  private applySoundPayloadToApi(payload: SoundLoadPayload): void {
    try {
      this.api.resetSoundFonts();
      this.api.loadSoundFont(payload.fallbackBytes, false);
      if (payload.overlayBytes) {
        this.api.loadSoundFont(payload.overlayBytes, true);
      }
      this.soundFontLoaded = true;
    } catch {
      this.soundFontLoaded = false;
    }
  }

  loadSoundPayload(payload: SoundLoadPayload): void {
    this.currentSoundPayload = payload;
    this.soundFontLoaded = false;
    if (this.api.isReadyForPlayback || this.api.player) {
      this.applySoundPayloadToApi(payload);
    }
  }

  loadScoreBytes(bytes: Uint8Array, selectedTrackIndex = 0): void {
    this.cancelCountIn();
    try {
      const parsed = alphaTab.importer.ScoreLoader.loadScoreFromBytes(bytes, this.api.settings);
      if (!parsed || parsed.tracks.length === 0 || parsed.masterBars.length === 0) {
        this.callbacks.onScoreError('Score contains no playable tracks or measures.');
        return;
      }
      const trackIdx = Math.max(0, Math.min(parsed.tracks.length - 1, selectedTrackIndex));
      this.api.renderScore(parsed, [trackIdx]);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to parse Guitar Pro file';
      this.callbacks.onScoreError(message);
    }
  }

  renderTrack(trackIndex: number): void {
    if (!this.currentScore) return;
    const track = this.currentScore.tracks[trackIndex];
    if (!track) return;
    this.api.renderTracks([track]);
  }

  updateViewOptions(opts: {
    staveMode: StaveMode;
    layoutMode: LayoutModeChoice;
    zoom: number;
    theme: ResolvedTheme;
  }): void {
    this.currentTheme = opts.theme;
    this.currentLayoutMode = opts.layoutMode;
    this.api.settings.display.staveProfile = mapStaveMode(opts.staveMode);
    this.api.settings.display.layoutMode = mapLayoutMode(opts.layoutMode);
    this.api.settings.display.scale = opts.zoom / 100;
    applyThemeColors(this.api.settings.display.resources, opts.theme);
    this.api.updateSettings();
    this.api.render();
  }

  async prepareForPrint(): Promise<() => void> {
    const prevTheme = this.currentTheme;
    const prevLayout = this.currentLayoutMode;
    applyThemeColors(this.api.settings.display.resources, 'light');
    this.api.settings.display.layoutMode = alphaTab.LayoutMode.Page;
    this.api.updateSettings();

    await new Promise<void>((resolve) => {
      let resolved = false;
      const done = (): void => {
        if (resolved) return;
        resolved = true;
        resolve();
      };
      const off = this.api.renderFinished.on(() => {
        off();
        done();
      });
      this.api.render();
      window.setTimeout(done, 800);
    });

    return () => {
      applyThemeColors(this.api.settings.display.resources, prevTheme);
      this.api.settings.display.layoutMode = mapLayoutMode(prevLayout);
      this.api.updateSettings();
      this.api.render();
    };
  }

  setSpeedPercent(percent: number): void {
    this.currentSpeedPercent = percent;
    this.api.playbackSpeed = speedPercentToRatio(percent);
  }

  setMetronomeEnabled(enabled: boolean): void {
    this.api.metronomeVolume = enabled ? 0.85 : 0;
  }

  applyMix(mix: FileMixState): void {
    const score = this.currentScore;
    this.api.masterVolume = mix.masterVolume;
    if (!score) return;
    const resolved = resolveMixMatrix(
      mix,
      score.tracks.map((tr) => tr.index),
    );
    for (const item of resolved) {
      const track = score.tracks[item.trackIndex];
      if (!track) continue;
      this.api.changeTrackMute([track], item.mute);
      this.api.changeTrackSolo([track], item.solo);
      this.api.changeTrackVolume([track], item.audible ? item.effectiveVolume : 0);
    }
  }

  applyLoop(range: LoopRange | null, enabled: boolean): void {
    this.api.isLooping = enabled && range !== null;
    if (!range || !this.currentScore || this.currentScore.masterBars.length === 0) {
      this.api.playbackRange = null;
      return;
    }
    const bars = this.currentScore.masterBars;
    const startBar = bars[Math.max(0, Math.min(bars.length - 1, range.startBar))];
    const endBar = bars[Math.max(0, Math.min(bars.length - 1, range.endBar))];
    if (!startBar || !endBar) {
      this.api.playbackRange = null;
      return;
    }
    const playbackRange = new alphaTab.synth.PlaybackRange();
    playbackRange.startTick = startBar.start;
    playbackRange.endTick = endBar.start + endBar.calculateDuration();
    this.api.playbackRange = playbackRange;
  }

  playOrPause(countInBars: CountInBars): void {
    if (this.countInActive) {
      this.cancelCountIn();
      this.callbacks.onPlayerStateChanged(false);
      return;
    }
    if (this.api.playerState === alphaTab.synth.PlayerState.Playing) {
      this.api.pause();
      return;
    }
    if (countInBars > 0 && this.currentScore) {
      this.startCountInThenPlay(countInBars);
      return;
    }
    this.api.play();
  }

  stop(): void {
    this.cancelCountIn();
    this.api.stop();
  }

  seekToTimeMs(ms: number): void {
    this.api.timePosition = Math.max(0, ms);
  }

  seekToBar(barIndex: number): void {
    const score = this.currentScore;
    if (!score || score.masterBars.length === 0) return;
    const clamped = Math.max(0, Math.min(score.masterBars.length - 1, barIndex));
    const bar = score.masterBars[clamped];
    if (!bar) return;
    this.api.tickPosition = bar.start;
    this.currentBarIndex = clamped;
  }

  stepBar(delta: -1 | 1): void {
    this.seekToBar(this.currentBarIndex + delta);
  }

  private cancelCountIn(): void {
    for (const timer of this.countInTimers) {
      window.clearTimeout(timer);
    }
    this.countInTimers = [];
    this.countInActive = false;
    this.callbacks.onCountInChanged({ active: false, bar: 0, totalBars: 0, beat: 0 });
  }

  private playClickSound(accent: boolean): void {
    try {
      if (!this.countInContext) {
        this.countInContext = new AudioContext();
      }
      const ctx = this.countInContext;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = accent ? 1180 : 840;
      gain.gain.setValueAtTime(accent ? 0.24 : 0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.055);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.06);
    } catch {
      // Headless environments may not have audio output devices
    }
  }

  private startCountInThenPlay(countInBars: CountInBars): void {
    const score = this.currentScore;
    if (!score) {
      this.api.play();
      return;
    }
    const bar = score.masterBars[this.currentBarIndex] ?? score.masterBars[0];
    const schedule = buildCountInSchedule({
      countInBars,
      tempoBpm: score.tempo || 120,
      speedPercent: this.currentSpeedPercent,
      timeSignatureNumerator: bar?.timeSignatureNumerator ?? 4,
      timeSignatureDenominator: bar?.timeSignatureDenominator ?? 4,
    });

    this.cancelCountIn();
    this.countInActive = true;
    this.callbacks.onPlayerStateChanged(true);

    for (const beat of schedule.beats) {
      const id = window.setTimeout(() => {
        if (!this.countInActive) return;
        this.callbacks.onCountInChanged({
          active: true,
          bar: beat.barNumber,
          totalBars: countInBars,
          beat: beat.beatInBar,
        });
        this.playClickSound(beat.accent);
      }, beat.offsetMs);
      this.countInTimers.push(id);
    }

    const startId = window.setTimeout(() => {
      if (!this.countInActive) return;
      this.cancelCountIn();
      this.api.play();
    }, schedule.totalDurationMs);
    this.countInTimers.push(startId);
  }

  exportMidiBytes(): Uint8Array {
    if (!this.currentScore) {
      throw new Error('No score is currently loaded');
    }
    const midiFile = new alphaTab.midi.MidiFile();
    midiFile.format = alphaTab.midi.MidiFileFormat.MultiTrack;
    const handler = new alphaTab.midi.AlphaSynthMidiFileHandler(midiFile, true);
    const generator = new alphaTab.midi.MidiFileGenerator(
      this.currentScore,
      this.api.settings,
      handler,
    );
    generator.generate();
    return midiFile.toBinary();
  }

  async exportWavBytes(mix: FileMixState): Promise<Uint8Array> {
    if (!this.currentScore) {
      throw new Error('No score is currently loaded');
    }
    const options = new alphaTab.synth.AudioExportOptions();
    options.sampleRate = 44100;
    options.masterVolume = mix.masterVolume;
    options.metronomeVolume = 0;

    if (this.currentSoundPayload) {
      options.soundFonts = this.currentSoundPayload.overlayBytes
        ? [this.currentSoundPayload.fallbackBytes, this.currentSoundPayload.overlayBytes]
        : [this.currentSoundPayload.fallbackBytes];
    }

    const resolved = resolveMixMatrix(
      mix,
      this.currentScore.tracks.map((tr) => tr.index),
    );
    for (const item of resolved) {
      options.trackVolume.set(item.trackIndex, item.audible ? item.effectiveVolume : 0);
    }

    const exporter = await this.api.exportAudio(options);
    const chunks: Float32Array[] = [];
    try {
      while (true) {
        const chunk = await exporter.render(500);
        if (!chunk) break;
        chunks.push(chunk.samples);
      }
    } finally {
      exporter.destroy();
    }

    return encodeStereoFloat32ToWav(chunks, options.sampleRate);
  }

  destroy(): void {
    this.cancelCountIn();
    if (this.countInContext) {
      void this.countInContext.close();
      this.countInContext = null;
    }
    this.api.destroy();
  }
}
