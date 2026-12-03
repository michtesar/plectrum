import { t } from '../i18n';
import { usePlayerStore } from '../store/usePlayerStore';

interface TitleBarProps {
  onOpenFile: () => void;
}

export function TitleBar({ onOpenFile }: TitleBarProps) {
  const fileName = usePlayerStore((s) => s.fileName);
  const score = usePlayerStore((s) => s.score);
  const activeSoundLabel = usePlayerStore((s) => s.activeSoundLabel);
  const openModal = usePlayerStore((s) => s.openModal);

  const displayName = fileName ?? t('titlebar.noFileOpen');

  return (
    <header className="titlebar" data-testid="titlebar">
      <div className="titlebar-left">
        <button
          type="button"
          className="icon-btn"
          data-testid="btn-open-titlebar"
          onClick={onOpenFile}
        >
          {t('titlebar.openFile')}
        </button>
      </div>

      <div className="titlebar-center" data-testid="titlebar-filename">
        {score?.title ? (
          <>
            <strong>{score.title}</strong>
            {' — '}
            {displayName}
          </>
        ) : (
          displayName
        )}
      </div>

      <div className="titlebar-right">
        <button
          type="button"
          className="sound-chip"
          data-testid="sound-status-chip"
          onClick={() => openModal('settings', 'sound')}
        >
          {t('titlebar.soundsLabel')}
          {': '}
          <b>{activeSoundLabel}</b>
        </button>
        <button
          type="button"
          className="icon-btn"
          data-testid="btn-shortcuts"
          onClick={() => openModal('shortcuts')}
          aria-label={t('titlebar.shortcuts')}
        >
          {t('titlebar.shortcuts')}
        </button>
        <button
          type="button"
          className="icon-btn"
          data-testid="btn-settings"
          onClick={() => openModal('settings', 'sound')}
          aria-label={t('titlebar.settings')}
        >
          {t('titlebar.settings')}
        </button>
        <button
          type="button"
          className="icon-btn"
          data-testid="btn-about"
          onClick={() => openModal('about')}
          aria-label={t('titlebar.about')}
        >
          {t('titlebar.about')}
        </button>
      </div>
    </header>
  );
}
