import { useEffect, useState } from 'react';
import { KEYBOARD_SHORTCUTS } from '../../shared/constants';
import type { SoundSourceKind, ThemeChoice } from '../../shared/types';
import { formatBytes, t } from '../i18n';
import type { TranslationKey } from '../i18n';
import { usePlayerStore } from '../store/usePlayerStore';

interface SettingsModalProps {
  onClose: () => void;
  onThemeChange: (theme: ThemeChoice) => void;
  onSelectSoundSource: (source: SoundSourceKind, userSoundFontId?: string | null) => void;
  onImportSoundFont: () => void;
  onRemoveSoundFont: (id: string) => void;
  onStartDownload: () => void;
  onCancelDownload: () => void;
}

export function SettingsModal({
  onClose,
  onThemeChange,
  onSelectSoundSource,
  onImportSoundFont,
  onRemoveSoundFont,
  onStartDownload,
  onCancelDownload,
}: SettingsModalProps) {
  const initialTab = usePlayerStore((s) => s.settingsInitialTab);
  const theme = usePlayerStore((s) => s.view.theme);
  const soundSettings = usePlayerStore((s) => s.soundSettings);
  const progress = usePlayerStore((s) => s.downloadProgress);
  const [tab, setTab] = useState<'sound' | 'appearance' | 'shortcuts'>(initialTab);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const isBusy = progress.phase === 'downloading' || progress.phase === 'verifying';

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t('settings.title')}
      data-testid="settings-modal"
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{t('settings.title')}</h2>
          <button
            type="button"
            className="btn-ghost"
            data-testid="btn-close-modal"
            onClick={onClose}
          >
            {t('settings.close')}
          </button>
        </div>

        <div className="modal-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            className="modal-tab"
            aria-selected={tab === 'sound'}
            data-testid="tab-settings-sound"
            onClick={() => setTab('sound')}
          >
            {t('settings.tabSound')}
          </button>
          <button
            type="button"
            role="tab"
            className="modal-tab"
            aria-selected={tab === 'appearance'}
            data-testid="tab-settings-appearance"
            onClick={() => setTab('appearance')}
          >
            {t('settings.tabAppearance')}
          </button>
          <button
            type="button"
            role="tab"
            className="modal-tab"
            aria-selected={tab === 'shortcuts'}
            data-testid="tab-settings-shortcuts"
            onClick={() => setTab('shortcuts')}
          >
            {t('settings.tabShortcuts')}
          </button>
        </div>

        <div className="modal-body">
          {tab === 'sound' && (
            <>
              <div className="sidebar-heading">{t('settings.soundSourceHeading')}</div>

              <div
                className={`setting-row${soundSettings.activeSource === 'fallback' ? ' is-active' : ''}`}
              >
                <div>
                  <span className="setting-row-title">{t('settings.fallbackTitle')}</span>
                  <span className="setting-row-desc">{t('settings.fallbackDesc')}</span>
                </div>
                {soundSettings.activeSource === 'fallback' ? (
                  <span className="kbd">{t('settings.activeBadge')}</span>
                ) : (
                  <button
                    type="button"
                    className="btn-secondary"
                    data-testid="btn-use-fallback"
                    onClick={() => onSelectSoundSource('fallback')}
                  >
                    {t('settings.useButton')}
                  </button>
                )}
              </div>

              <div
                className={`setting-row${soundSettings.activeSource === 'default-pack' ? ' is-active' : ''}`}
              >
                <div>
                  <span className="setting-row-title">{t('settings.defaultPackTitle')}</span>
                  <span className="setting-row-desc">
                    {soundSettings.defaultPackInstalled
                      ? t('settings.defaultPackInstalled')
                      : progress.phase === 'error' && progress.errorMessage
                        ? progress.errorMessage
                        : t('settings.defaultPackNotInstalled')}
                  </span>
                </div>
                {soundSettings.defaultPackInstalled ? (
                  soundSettings.activeSource === 'default-pack' ? (
                    <span className="kbd">{t('settings.activeBadge')}</span>
                  ) : (
                    <button
                      type="button"
                      className="btn-secondary"
                      data-testid="btn-use-default-pack"
                      onClick={() => onSelectSoundSource('default-pack')}
                    >
                      {t('settings.useButton')}
                    </button>
                  )
                ) : isBusy ? (
                  <button type="button" className="btn-secondary" onClick={onCancelDownload}>
                    {t('firstRun.cancel')}
                  </button>
                ) : (
                  <button type="button" className="btn-primary" onClick={onStartDownload}>
                    {t('firstRun.download')}
                  </button>
                )}
              </div>

              <div className="recents-header">
                <span className="sidebar-heading">{t('settings.userSoundsHeading')}</span>
                <button
                  type="button"
                  className="btn-secondary"
                  data-testid="btn-import-soundfont"
                  onClick={onImportSoundFont}
                >
                  {t('settings.importSoundFont')}
                </button>
              </div>

              {soundSettings.userSoundFonts.length === 0 ? (
                <p className="formats-note">{t('settings.noUserSounds')}</p>
              ) : (
                soundSettings.userSoundFonts.map((sf) => {
                  const active =
                    soundSettings.activeSource === 'user' &&
                    soundSettings.activeUserSoundFontId === sf.id;
                  return (
                    <div
                      key={sf.id}
                      className={`setting-row${active ? ' is-active' : ''}`}
                      data-testid="user-soundfont-row"
                    >
                      <div>
                        <span className="setting-row-title">{sf.name}</span>
                        <span className="setting-row-desc">
                          {sf.format.toUpperCase()} · {formatBytes(sf.sizeBytes)}
                        </span>
                      </div>
                      <div className="first-run-actions">
                        {active ? (
                          <span className="kbd">{t('settings.activeBadge')}</span>
                        ) : (
                          <button
                            type="button"
                            className="btn-secondary"
                            onClick={() => onSelectSoundSource('user', sf.id)}
                          >
                            {t('settings.useButton')}
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => onRemoveSoundFont(sf.id)}
                        >
                          {t('settings.removeSoundFont')}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </>
          )}

          {tab === 'appearance' && (
            <>
              <div className="sidebar-heading">{t('settings.themeHeading')}</div>
              <div className="pill-group" role="group" aria-label={t('settings.themeHeading')}>
                {(['system', 'dark', 'light'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={theme === option}
                    data-testid={`theme-option-${option}`}
                    onClick={() => onThemeChange(option)}
                  >
                    {option === 'system'
                      ? t('settings.themeSystem')
                      : option === 'dark'
                        ? t('settings.themeDark')
                        : t('settings.themeLight')}
                  </button>
                ))}
              </div>
              <p className="formats-note">{t('settings.themeHint')}</p>
            </>
          )}

          {tab === 'shortcuts' && (
            <table className="shortcuts-table">
              <tbody>
                {KEYBOARD_SHORTCUTS.map((item) => (
                  <tr key={item.id}>
                    <td>{t(item.labelKey as TranslationKey)}</td>
                    <td>
                      <kbd className="kbd">{item.keys}</kbd>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
