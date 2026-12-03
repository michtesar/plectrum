import { formatBytes, t } from '../i18n';
import { usePlayerStore } from '../store/usePlayerStore';

interface FirstRunBannerProps {
  onStartDownload: () => void;
  onCancelDownload: () => void;
  onDismiss: () => void;
}

export function FirstRunBanner({
  onStartDownload,
  onCancelDownload,
  onDismiss,
}: FirstRunBannerProps) {
  const soundSettings = usePlayerStore((s) => s.soundSettings);
  const progress = usePlayerStore((s) => s.downloadProgress);
  const hasPartialDownload = usePlayerStore((s) => s.hasPartialDownload);

  if (soundSettings.defaultPackInstalled && progress.phase !== 'installed') {
    return null;
  }
  if (soundSettings.defaultPackDismissed && progress.phase === 'idle') {
    return null;
  }

  const isBusy = progress.phase === 'downloading' || progress.phase === 'verifying';
  const percent =
    progress.totalBytes > 0
      ? Math.min(100, Math.round((progress.downloadedBytes / progress.totalBytes) * 100))
      : 0;

  return (
    <section
      className="first-run-banner"
      aria-label={t('firstRun.title')}
      data-testid="first-run-banner"
    >
      <div className="first-run-head">
        <div>
          <h2 className="first-run-title">{t('firstRun.title')}</h2>
          <p className="first-run-body">
            {progress.phase === 'downloading'
              ? t('firstRun.downloading', {
                  percent,
                  downloaded: formatBytes(progress.downloadedBytes),
                  total: formatBytes(progress.totalBytes),
                })
              : progress.phase === 'verifying'
                ? t('firstRun.verifying')
                : progress.phase === 'installed'
                  ? t('firstRun.installed')
                  : progress.phase === 'cancelled'
                    ? t('firstRun.cancelled')
                    : progress.phase === 'error' && progress.errorMessage
                      ? progress.errorMessage
                      : t('firstRun.body')}
          </p>
        </div>
        {!isBusy && (
          <button
            type="button"
            className="btn-ghost"
            data-testid="btn-dismiss-firstrun"
            onClick={onDismiss}
          >
            {t('firstRun.dismiss')}
          </button>
        )}
      </div>

      {isBusy && (
        <div
          className="progress-bar-track"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="progress-bar-fill" style={{ width: `${percent}%` }} />
        </div>
      )}

      <div className="first-run-actions">
        {isBusy ? (
          <button
            type="button"
            className="btn-secondary"
            data-testid="btn-cancel-download"
            onClick={onCancelDownload}
          >
            {t('firstRun.cancel')}
          </button>
        ) : progress.phase !== 'installed' ? (
          <>
            <button
              type="button"
              className="btn-primary"
              data-testid="btn-start-download"
              onClick={onStartDownload}
            >
              {progress.phase === 'error'
                ? t('firstRun.retry')
                : hasPartialDownload || progress.phase === 'cancelled'
                  ? t('firstRun.resume')
                  : t('firstRun.download')}
            </button>
            <button type="button" className="btn-secondary" onClick={onDismiss}>
              {t('firstRun.later')}
            </button>
          </>
        ) : null}
      </div>
    </section>
  );
}
