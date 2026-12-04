import { describe, expect, it } from 'vitest';
import { buildCountInSchedule, cycleCountInBars } from '../../src/shared/metronome';

describe('Metronome and count-in schedule [REQ-007]', () => {
  it('cycles count-in between 0, 1, and 2 bars', () => {
    expect(cycleCountInBars(0)).toBe(1);
    expect(cycleCountInBars(1)).toBe(2);
    expect(cycleCountInBars(2)).toBe(0);
  });

  it('builds exact N-bar count-in duration and accented downbeats', () => {
    const oneBar = buildCountInSchedule({
      countInBars: 1,
      tempoBpm: 120,
      speedPercent: 100,
      timeSignatureNumerator: 4,
      timeSignatureDenominator: 4,
    });
    expect(oneBar.beats).toHaveLength(4);
    expect(oneBar.totalDurationMs).toBe(2000);
    expect(oneBar.beats.map((b) => b.accent)).toEqual([true, false, false, false]);

    const twoBars = buildCountInSchedule({
      countInBars: 2,
      tempoBpm: 120,
      speedPercent: 100,
      timeSignatureNumerator: 3,
      timeSignatureDenominator: 4,
    });
    expect(twoBars.beats).toHaveLength(6);
    expect(twoBars.totalDurationMs).toBe(3000);
    expect(twoBars.beats.map((b) => b.accent)).toEqual([true, false, false, true, false, false]);
  });

  it('scales count-in duration with playback speed', () => {
    const halfSpeed = buildCountInSchedule({
      countInBars: 1,
      tempoBpm: 120,
      speedPercent: 50,
      timeSignatureNumerator: 4,
      timeSignatureDenominator: 4,
    });
    expect(halfSpeed.totalDurationMs).toBe(4000);
  });

  it('returns empty schedule when count-in is off', () => {
    const off = buildCountInSchedule({
      countInBars: 0,
      tempoBpm: 120,
      speedPercent: 100,
      timeSignatureNumerator: 4,
      timeSignatureDenominator: 4,
    });
    expect(off.beats).toHaveLength(0);
    expect(off.totalDurationMs).toBe(0);
  });
});
