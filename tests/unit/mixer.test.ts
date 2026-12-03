import { describe, expect, it } from 'vitest';
import {
  createDefaultFileMix,
  resolveMixMatrix,
  setMasterVolume,
  setTrackVolume,
  toggleTrackMute,
  toggleTrackSolo,
} from '../../src/shared/mixer';

describe('Mixer mute/solo/volume matrix [REQ-005]', () => {
  it('defaults all tracks audible at 1.0 volume', () => {
    const mix = createDefaultFileMix(3);
    const resolved = resolveMixMatrix(mix, [0, 1, 2]);
    expect(resolved.every((r) => r.audible && r.effectiveVolume === 1)).toBe(true);
  });

  it('silences muted track while keeping others audible', () => {
    let mix = createDefaultFileMix(3);
    mix = toggleTrackMute(mix, 1);
    const resolved = resolveMixMatrix(mix, [0, 1, 2]);
    expect(resolved.map((r) => r.audible)).toEqual([true, false, true]);
    expect(resolved[1]?.effectiveVolume).toBe(0);
  });

  it('isolates soloed tracks and supports multi-solo', () => {
    let mix = createDefaultFileMix(4);
    mix = toggleTrackSolo(mix, 2);
    expect(resolveMixMatrix(mix, [0, 1, 2, 3]).map((r) => r.audible)).toEqual([
      false,
      false,
      true,
      false,
    ]);

    mix = toggleTrackSolo(mix, 0);
    expect(resolveMixMatrix(mix, [0, 1, 2, 3]).map((r) => r.audible)).toEqual([
      true,
      false,
      true,
      false,
    ]);
  });

  it('scales effective volume by track and master volume with clamping', () => {
    let mix = createDefaultFileMix(2);
    mix = setTrackVolume(mix, 0, 0.5);
    mix = setMasterVolume(mix, 0.8);
    const resolved = resolveMixMatrix(mix, [0, 1]);
    expect(resolved[0]?.effectiveVolume).toBe(0.4);
    expect(resolved[1]?.effectiveVolume).toBe(0.8);

    mix = setMasterVolume(mix, 5);
    expect(mix.masterVolume).toBe(2);
  });
});
