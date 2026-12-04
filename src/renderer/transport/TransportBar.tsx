import type { MouseEvent } from 'react';
import { MAX_SPEED_PERCENT, MIN_SPEED_PERCENT, SPEED_STEP_PERCENT } from '../../shared/constants';
import { formatDurationMs, t } from '../i18n';
import { usePlayerStore } from '../store/usePlayerStore';

interface TransportBarProps {
  onTogglePlay: () => void;
  onStop: () => void;
  onSeekMs: (ms: number) => void;
  onSpeedChange: (percent: number) => void;
  onToggleLoop: () => void;
  onToggleMetronome: () => void;
  onCycleCountIn: () => void;
}

export function TransportBar({
  onTogglePlay,
  onStop,
  onSeekMs,
  onSpeedChange,
  onToggleLoop,
  onToggleMetronome,
  onCycleCountIn,
}: TransportBarProps) {
  const score = usePlayerStore((s) => s.score);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const currentTimeMs = usePlayerStore((s) => s.currentTimeMs);
  const endTimeMs = usePlayerStore((s) => s.endTimeMs);
  const speedPercent = usePlayerStore((s) => s.speedPercent);
  const loopEnabled = usePlayerStore((s) => s.loopEnabled);
  const loopRange = usePlayerStore((s) => s.loopRange);
  const metronomeEnabled = usePlayerStore((s) => s.metronomeEnabled);
  const countInBars = usePlayerStore((s) => s.countInBars);
  const countInIndicator = usePlayerStore((s) => s.countInIndicator);

  const disabled = !score;
  const progressRatio = endTimeMs > 0 ? Math.max(0, Math.min(1, currentTimeMs / endTimeMs)) : 0;

  const loopLeftPercent =
    score && loopRange && score.barCount > 0 ? (loopRange.startBar / score.barCount) * 100 : 0;
  const loopWidthPercent =
    score && loopRange && score.barCount > 0
      ? ((loopRange.endBar - loopRange.startBar + 1) / score.barCount) * 100
      : 0;

  const handleScrubClick = (event: MouseEvent<HTMLDivElement>): void => {
    if (disabled || endTimeMs <= 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    onSeekMs(Math.round(ratio * endTimeMs));
  };

  const countInLabel =
    countInBars === 0
      ? t('transport.countInOff')
      : countInBars === 1
        ? t('transport.countInOne')
        : t('transport.countInTwo');

  const loopLabel =
    loopEnabled && loopRange
      ? t('transport.loopRange', {
          start: loopRange.startBar + 1,
          end: loopRange.endBar + 1,
        })
      : t('transport.loop');

  return (
    <section className="transport" aria-label={t('transport.play')} data-testid="transport-bar">
      <button
        type="button"
        className="transport-btn"
        data-testid="btn-stop"
        onClick={onStop}
        disabled={disabled}
        aria-label={t('transport.stop')}
        title={t('transport.stop')}
      >
        ■
      </button>

      <button
        type="button"
        className="transport-btn play"
        data-testid="btn-play"
        onClick={onTogglePlay}
        disabled={disabled}
        aria-label={isPlaying ? t('transport.pause') : t('transport.play')}
        title={isPlaying ? t('transport.pause') : t('transport.play')}
      >
        {isPlaying ? '❚❚' : '▶'}
      </button>

      <div className="transport-time" data-testid="transport-time">
        {formatDurationMs(currentTimeMs)} <span>/ {formatDurationMs(endTimeMs)}</span>
      </div>

      {countInIndicator.active && (
        <span className="countin-pill" data-testid="countin-indicator">
          {t('transport.countInActive', {
            bar: countInIndicator.bar,
            total: countInIndicator.totalBars,
            beat: countInIndicator.beat,
          })}
        </span>
      )}

      <div
        className="scrubber-wrap"
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={t('transport.seekSlider')}
        aria-valuemin={0}
        aria-valuemax={Math.max(1, Math.round(endTimeMs))}
        aria-valuenow={Math.round(currentTimeMs)}
        data-testid="transport-scrubber"
        onClick={handleScrubClick}
        onKeyDown={(e) => {
          if (disabled || endTimeMs <= 0) return;
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            onSeekMs(Math.min(endTimeMs, currentTimeMs + 2000));
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            onSeekMs(Math.max(0, currentTimeMs - 2000));
          }
        }}
      >
        <div className="scrubber-track">
          {loopEnabled && loopRange && (
            <div
              className="scrubber-loop"
              style={{ left: `${loopLeftPercent}%`, width: `${loopWidthPercent}%` }}
            />
          )}
          <div className="scrubber-fill" style={{ width: `${progressRatio * 100}%` }} />
          <div className="scrubber-knob" style={{ left: `${progressRatio * 100}%` }} />
        </div>
      </div>

      <label className="speed-control">
        <span>{t('transport.speed')}</span>
        <input
          type="range"
          min={MIN_SPEED_PERCENT}
          max={MAX_SPEED_PERCENT}
          step={SPEED_STEP_PERCENT}
          value={speedPercent}
          disabled={disabled}
          data-testid="speed-slider"
          aria-label={t('transport.speed')}
          onChange={(e) => onSpeedChange(Number(e.target.value))}
        />
        <output data-testid="speed-value">
          {t('transport.speedValue', { value: speedPercent })}
        </output>
      </label>

      <button
        type="button"
        className="toggle-btn"
        data-testid="btn-loop"
        aria-pressed={loopEnabled}
        disabled={disabled}
        onClick={onToggleLoop}
      >
        ⟳ {loopLabel}
      </button>

      <button
        type="button"
        className="toggle-btn"
        data-testid="btn-metronome"
        aria-pressed={metronomeEnabled}
        disabled={disabled}
        onClick={onToggleMetronome}
      >
        {t('transport.metronome')}
      </button>

      <button
        type="button"
        className="toggle-btn"
        data-testid="btn-countin"
        aria-pressed={countInBars > 0}
        disabled={disabled}
        onClick={onCycleCountIn}
      >
        {countInLabel}
      </button>
    </section>
  );
}
