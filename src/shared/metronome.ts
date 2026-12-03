import type { CountInBars } from './types';
import { speedPercentToRatio } from './speed';

export interface CountInBeat {
  index: number;
  barNumber: number;
  beatInBar: number;
  accent: boolean;
  offsetMs: number;
}

export interface CountInSchedule {
  bars: CountInBars;
  beatsPerBar: number;
  beatDurationMs: number;
  totalDurationMs: number;
  beats: CountInBeat[];
}

export function cycleCountInBars(current: CountInBars): CountInBars {
  if (current === 0) return 1;
  if (current === 1) return 2;
  return 0;
}

export function buildCountInSchedule(params: {
  countInBars: CountInBars;
  tempoBpm: number;
  speedPercent: number;
  timeSignatureNumerator: number;
  timeSignatureDenominator: number;
}): CountInSchedule {
  const numerator = Math.max(1, Math.min(32, Math.trunc(params.timeSignatureNumerator || 4)));
  const denominator = Math.max(1, Math.min(32, Math.trunc(params.timeSignatureDenominator || 4)));
  const safeTempo = Math.max(20, Math.min(400, params.tempoBpm || 120));
  const effectiveBpm = safeTempo * speedPercentToRatio(params.speedPercent);

  const quarterNoteMs = 60_000 / effectiveBpm;
  const beatDurationMs = quarterNoteMs * (4 / denominator);
  const totalBeats = params.countInBars * numerator;

  const beats: CountInBeat[] = [];
  for (let i = 0; i < totalBeats; i++) {
    const barNumber = Math.floor(i / numerator) + 1;
    const beatInBar = (i % numerator) + 1;
    beats.push({
      index: i,
      barNumber,
      beatInBar,
      accent: beatInBar === 1,
      offsetMs: Math.round(i * beatDurationMs),
    });
  }

  return {
    bars: params.countInBars,
    beatsPerBar: numerator,
    beatDurationMs,
    totalDurationMs: Math.round(totalBeats * beatDurationMs),
    beats,
  };
}
