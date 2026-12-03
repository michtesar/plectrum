import type { FileMixState, TrackMixEntry } from './types';

export function createDefaultTrackMix(): TrackMixEntry {
  return { mute: false, solo: false, volume: 1 };
}

export function createDefaultFileMix(trackCount: number): FileMixState {
  const tracks: Record<number, TrackMixEntry> = {};
  for (let i = 0; i < trackCount; i++) {
    tracks[i] = createDefaultTrackMix();
  }
  return { masterVolume: 1, tracks };
}

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(0, Math.min(2, Math.round(value * 100) / 100));
}

export interface ResolvedTrackAudio {
  trackIndex: number;
  audible: boolean;
  effectiveVolume: number;
  mute: boolean;
  solo: boolean;
}

export function resolveMixMatrix(mix: FileMixState, trackIndices: number[]): ResolvedTrackAudio[] {
  const anySolo = trackIndices.some((index) => mix.tracks[index]?.solo === true);
  const master = clampVolume(mix.masterVolume);

  return trackIndices.map((trackIndex) => {
    const entry = mix.tracks[trackIndex] ?? createDefaultTrackMix();
    const audible = anySolo ? entry.solo : !entry.mute;
    const vol = clampVolume(entry.volume);
    return {
      trackIndex,
      audible,
      effectiveVolume: audible ? clampVolume(vol * master) : 0,
      mute: entry.mute,
      solo: entry.solo,
    };
  });
}

export function toggleTrackMute(mix: FileMixState, trackIndex: number): FileMixState {
  const current = mix.tracks[trackIndex] ?? createDefaultTrackMix();
  return {
    ...mix,
    tracks: {
      ...mix.tracks,
      [trackIndex]: {
        ...current,
        mute: !current.mute,
        solo: current.mute ? current.solo : false,
      },
    },
  };
}

export function toggleTrackSolo(mix: FileMixState, trackIndex: number): FileMixState {
  const current = mix.tracks[trackIndex] ?? createDefaultTrackMix();
  const nextSolo = !current.solo;
  return {
    ...mix,
    tracks: {
      ...mix.tracks,
      [trackIndex]: {
        ...current,
        solo: nextSolo,
        mute: nextSolo ? false : current.mute,
      },
    },
  };
}

export function setTrackVolume(
  mix: FileMixState,
  trackIndex: number,
  volume: number,
): FileMixState {
  const current = mix.tracks[trackIndex] ?? createDefaultTrackMix();
  return {
    ...mix,
    tracks: {
      ...mix.tracks,
      [trackIndex]: {
        ...current,
        volume: clampVolume(volume),
      },
    },
  };
}

export function setMasterVolume(mix: FileMixState, masterVolume: number): FileMixState {
  return {
    ...mix,
    masterVolume: clampVolume(masterVolume),
  };
}
