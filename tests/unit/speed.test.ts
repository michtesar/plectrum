import { describe, expect, it } from 'vitest';
import { clampSpeedPercent, speedPercentToRatio, stepSpeedPercent } from '../../src/shared/speed';

describe('Playback speed bounds and steps [REQ-004]', () => {
  it('clamps to 50% - 150% and snaps to 5% steps', () => {
    expect(clampSpeedPercent(10)).toBe(50);
    expect(clampSpeedPercent(250)).toBe(150);
    expect(clampSpeedPercent(97)).toBe(95);
    expect(clampSpeedPercent(98)).toBe(100);
    expect(clampSpeedPercent(Number.NaN)).toBe(100);
  });

  it('steps up and down by 5% within bounds', () => {
    expect(stepSpeedPercent(100, 1)).toBe(105);
    expect(stepSpeedPercent(100, -1)).toBe(95);
    expect(stepSpeedPercent(50, -1)).toBe(50);
    expect(stepSpeedPercent(150, 1)).toBe(150);
  });

  it('converts percent to playback speed ratio', () => {
    expect(speedPercentToRatio(50)).toBe(0.5);
    expect(speedPercentToRatio(100)).toBe(1);
    expect(speedPercentToRatio(150)).toBe(1.5);
  });
});
