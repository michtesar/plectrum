import { useRef, useState } from 'react';
import type { RefObject } from 'react';
import { normalizeLoopRange } from '../../shared/loop';
import type { LoopRange } from '../../shared/types';
import { t } from '../i18n';
import { usePlayerStore } from '../store/usePlayerStore';

interface ScoreCanvasProps {
  viewportRef: RefObject<HTMLDivElement | null>;
  alphaTabHostRef: RefObject<HTMLDivElement | null>;
  onSelectBar: (barIndex: number) => void;
  onLoopRangeSelect: (range: LoopRange) => void;
  onClearLoop: () => void;
  onOpenAnother: () => void;
  onBackToLibrary: () => void;
}

export function ScoreCanvas({
  viewportRef,
  alphaTabHostRef,
  onSelectBar,
  onLoopRangeSelect,
  onClearLoop,
  onOpenAnother,
  onBackToLibrary,
}: ScoreCanvasProps) {
  const score = usePlayerStore((s) => s.score);
  const scoreError = usePlayerStore((s) => s.scoreError);
  const isLoadingScore = usePlayerStore((s) => s.isLoadingScore);
  const selectedTrackIndex = usePlayerStore((s) => s.view.selectedTrackIndex);
  const currentBarIndex = usePlayerStore((s) => s.currentBarIndex);
  const loopRange = usePlayerStore((s) => s.loopRange);
  const loopEnabled = usePlayerStore((s) => s.loopEnabled);

  const dragAnchorRef = useRef<number | null>(null);
  const [dragPreview, setDragPreview] = useState<LoopRange | null>(null);

  if (scoreError) {
    return (
      <div className="error-state" data-testid="error-state">
        <div className="error-card">
          <span className="error-badge">{scoreError.fileName}</span>
          <h1>{t('error.heading')}</h1>
          <p>{t('error.parseFailed')}</p>
          <div className="error-detail" data-testid="error-detail">
            {scoreError.message}
          </div>
          <div className="empty-actions">
            <button type="button" className="btn-primary" onClick={onOpenAnother}>
              {t('error.openAnother')}
            </button>
            <button type="button" className="btn-secondary" onClick={onBackToLibrary}>
              {t('error.backToLibrary')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeTrack = score?.tracks[selectedTrackIndex];
  const displayRange = dragPreview ?? loopRange;
  const barIndices = score ? Array.from({ length: score.barCount }, (_, idx) => idx) : [];

  const handleBarMouseDown = (barIdx: number): void => {
    dragAnchorRef.current = barIdx;
    setDragPreview({ startBar: barIdx, endBar: barIdx });
  };

  const handleBarMouseEnter = (barIdx: number): void => {
    if (dragAnchorRef.current === null || !score) return;
    const normalized = normalizeLoopRange(dragAnchorRef.current, barIdx, score.barCount);
    if (normalized) {
      setDragPreview(normalized);
    }
  };

  const handleBarMouseUp = (barIdx: number): void => {
    if (dragAnchorRef.current === null || !score) return;
    const anchor = dragAnchorRef.current;
    dragAnchorRef.current = null;
    setDragPreview(null);
    if (anchor === barIdx) {
      onSelectBar(barIdx);
    } else {
      const normalized = normalizeLoopRange(anchor, barIdx, score.barCount);
      if (normalized) {
        onLoopRangeSelect(normalized);
      }
    }
  };

  return (
    <div className="paper-card" data-testid="score-paper">
      {score && (
        <>
          <div className="score-header">
            <div className="score-title-block">
              <h1 data-testid="score-title">{score.title || t('app.untitled')}</h1>
              <p className="score-subtitle" data-testid="score-subtitle">
                {[
                  score.artist,
                  activeTrack?.name,
                  activeTrack?.tuningLabel,
                  t('score.tempoLabel', { tempo: score.tempo }),
                  t('score.barsLabel', { count: score.barCount }),
                ]
                  .filter(Boolean)
                  .join(` ${t('score.metaSeparator')} `)}
              </p>
            </div>
            {loopRange && (
              <button
                type="button"
                className="btn-ghost"
                data-testid="btn-clear-loop"
                onClick={onClearLoop}
              >
                {t('transport.loopClear')}
              </button>
            )}
          </div>

          <div
            className="loop-bar-strip"
            role="group"
            aria-label={t('score.loopSelectorLabel')}
            data-testid="loop-bar-strip"
            onMouseLeave={() => {
              if (dragAnchorRef.current !== null && dragPreview) {
                dragAnchorRef.current = null;
                onLoopRangeSelect(dragPreview);
                setDragPreview(null);
              }
            }}
          >
            <span className="loop-strip-label">{t('score.loopHint')}</span>
            {barIndices.map((barIdx) => {
              const inLoop =
                displayRange !== null &&
                (loopEnabled || dragPreview !== null) &&
                barIdx >= displayRange.startBar &&
                barIdx <= displayRange.endBar;
              const isCurrent = barIdx === currentBarIndex;
              return (
                <button
                  key={barIdx}
                  type="button"
                  className={`bar-chip${inLoop ? ' in-loop' : ''}${isCurrent ? ' is-current' : ''}`}
                  data-testid={`bar-chip-${barIdx}`}
                  aria-label={t('score.loopBarLabel', { bar: barIdx + 1 })}
                  onMouseDown={() => handleBarMouseDown(barIdx)}
                  onMouseEnter={() => handleBarMouseEnter(barIdx)}
                  onMouseUp={() => handleBarMouseUp(barIdx)}
                >
                  {barIdx + 1}
                </button>
              );
            })}
          </div>
        </>
      )}

      <div className="score-viewport" ref={viewportRef} data-testid="score-viewport">
        {isLoadingScore && <p className="formats-note">{t('score.loading')}</p>}
        <div className="alphatab-host" ref={alphaTabHostRef} data-testid="alphatab-host" />
      </div>
    </div>
  );
}
