import { useEffect } from 'react';
import { t } from '../i18n';
import { usePlayerStore } from '../store/usePlayerStore';

interface AboutModalProps {
  onClose: () => void;
}

export function AboutModal({ onClose }: AboutModalProps) {
  const appInfo = usePlayerStore((s) => s.appInfo);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t('about.title')}
      data-testid="about-modal"
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{t('about.title')}</h2>
          <button
            type="button"
            className="btn-ghost"
            data-testid="btn-close-modal"
            onClick={onClose}
          >
            {t('settings.close')}
          </button>
        </div>

        <div className="modal-body">
          <div>
            <strong>{t('app.name')}</strong>{' '}
            <span className="formats-note">
              {t('about.version', { version: appInfo?.version ?? '0.1.0' })}
            </span>
          </div>

          <dl className="about-grid">
            <dt>{t('about.licenseLabel')}</dt>
            <dd>{t('about.licenseValue')}</dd>
            <dt>{t('about.engineLabel')}</dt>
            <dd>{t('about.engineValue', { version: appInfo?.alphaTabVersion ?? '1.9.0' })}</dd>
            <dt>{t('about.soundFontLabel')}</dt>
            <dd>{t('about.soundFontValue')}</dd>
            <dt>{t('about.musicFontLabel')}</dt>
            <dd>{t('about.musicFontValue')}</dd>
          </dl>

          <p className="formats-note">{t('about.privacyNote')}</p>

          {appInfo?.noticesSummary && (
            <>
              <div className="sidebar-heading">{t('about.noticesHeading')}</div>
              <pre className="notices-pre">{appInfo.noticesSummary}</pre>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
