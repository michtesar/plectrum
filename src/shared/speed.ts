import { MAX_SPEED_PERCENT, MIN_SPEED_PERCENT, SPEED_STEP_PERCENT } from './constants';

export function clampSpeedPercent(value: number): number {
  if (!Number.isFinite(value)) return 100;
  const snapped = Math.round(value / SPEED_STEP_PERCENT) * SPEED_STEP_PERCENT;
  return Math.max(MIN_SPEED_PERCENT, Math.min(MAX_SPEED_PERCENT, snapped));
}

export function stepSpeedPercent(current: number, direction: 1 | -1): number {
  return clampSpeedPercent(current + direction * SPEED_STEP_PERCENT);
}

export function speedPercentToRatio(percent: number): number {
  return clampSpeedPercent(percent) / 100;
}
