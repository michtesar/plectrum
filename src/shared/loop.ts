import type { LoopRange } from './types';

export function normalizeLoopRange(
  anchorBar: number,
  targetBar: number,
  totalBars: number,
): LoopRange | null {
  if (totalBars <= 0) return null;
  const maxBar = totalBars - 1;
  const a = Math.max(0, Math.min(maxBar, Math.trunc(anchorBar)));
  const b = Math.max(0, Math.min(maxBar, Math.trunc(targetBar)));
  return {
    startBar: Math.min(a, b),
    endBar: Math.max(a, b),
  };
}

export function clampLoopRangeToScore(
  range: LoopRange | null,
  totalBars: number,
): LoopRange | null {
  if (!range || totalBars <= 0) return null;
  return normalizeLoopRange(range.startBar, range.endBar, totalBars);
}

export function resolveWrappedTick(
  currentTick: number,
  loopStartTick: number,
  loopEndTick: number,
  loopEnabled: boolean,
): number {
  if (!loopEnabled || loopEndTick <= loopStartTick) {
    return currentTick;
  }
  if (currentTick >= loopEndTick) {
    return loopStartTick;
  }
  if (currentTick < loopStartTick) {
    return loopStartTick;
  }
  return currentTick;
}
