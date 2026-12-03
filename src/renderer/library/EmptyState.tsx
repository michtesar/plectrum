import { formatDurationMs, t } from '../i18n';
import { usePlayerStore } from '../store/usePlayerStore';

interface EmptyStateProps {
  onOpenFile: () => void;
  onOpenRecent: (filePath: string) => void;
  onClearRecents: () => void;
}

export function EmptyState({ onOpenFile, onOpenRecent, onClearRecents }: EmptyStateProps) {
  const recents = usePlayerStore((s) => s.recents);

  return (
    <div className="empty-state" data-testid="empty-state">
      <div className="empty-card">
        <h1>{t('empty.heading')}</h1>
        <p>{t('empty.subtitle')}</p>

        <div className="empty-actions">
          <button
            type="button"
            className="btn-primary"
            data-testid="btn-open-empty"
            onClick={onOpenFile}
          >
            {t('empty.openButton')}
          </button>
          <span className="formats-note">{t('empty.formatsNote')}</span>
        </div>

        <div className="recents-section">
          <div className="recents-header">
            <span className="sidebar-heading">{t('empty.recentHeading')}</span>
            {recents.length > 0 && (
              <button
                type="button"
                className="btn-ghost"
                data-testid="btn-clear-recents"
                onClick={onClearRecents}
              >
                {t('empty.clearRecents')}
              </button>
            )}
          </div>

          {recents.length === 0 ? (
            <p className="formats-note">{t('empty.recentEmpty')}</p>
          ) : (
            <ul className="recents-list" data-testid="recents-list">
              {recents.map((entry) => {
                const missing = entry.exists === false;
                return (
                  <li key={entry.path}>
                    <button
                      type="button"
                      className="recent-item"
                      disabled={missing}
                      data-testid="recent-item"
                      onClick={() => onOpenRecent(entry.path)}
                    >
                      <span>
                        <span className="recent-title">{entry.title || entry.fileName}</span>
                        <span className="recent-meta">
                          {entry.artist ? `${entry.artist} · ` : ''}
                          {entry.fileName}
                        </span>
                      </span>
                      <span className="recent-meta">
                        {missing
                          ? t('empty.missingBadge')
                          : t('empty.lastPosition', {
                              time: formatDurationMs(entry.lastPositionMs),
                            })}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
