import { describe, expect, it } from 'vitest';
import {
  clampLoopRangeToScore,
  normalizeLoopRange,
  resolveWrappedTick,
} from '../../src/shared/loop';

describe('Loop bar range and wrap logic [REQ-006]', () => {
  it('normalizes forward and reverse bar drags within score bounds', () => {
    expect(normalizeLoopRange(1, 4, 8)).toEqual({ startBar: 1, endBar: 4 });
    expect(normalizeLoopRange(5, 2, 8)).toEqual({ startBar: 2, endBar: 5 });
    expect(normalizeLoopRange(-3, 20, 8)).toEqual({ startBar: 0, endBar: 7 });
    expect(normalizeLoopRange(0, 1, 0)).toBeNull();
  });

  it('clamps persisted loop range to current score bar count', () => {
    expect(clampLoopRangeToScore({ startBar: 2, endBar: 10 }, 6)).toEqual({
      startBar: 2,
      endBar: 5,
    });
    expect(clampLoopRangeToScore(null, 6)).toBeNull();
  });

  it('wraps ticks cleanly when loop is enabled', () => {
    expect(resolveWrappedTick(1920, 960, 1920, true)).toBe(960);
    expect(resolveWrappedTick(2400, 960, 1920, true)).toBe(960);
    expect(resolveWrappedTick(1200, 960, 1920, true)).toBe(1200);
    expect(resolveWrappedTick(2400, 960, 1920, false)).toBe(2400);
  });
});
