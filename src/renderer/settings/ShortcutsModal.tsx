import { useEffect } from 'react';
import { KEYBOARD_SHORTCUTS } from '../../shared/constants';
import { t } from '../i18n';
import type { TranslationKey } from '../i18n';

interface ShortcutsModalProps {
  onClose: () => void;
}

export function ShortcutsModal({ onClose }: ShortcutsModalProps) {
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
      aria-label={t('shortcuts.title')}
      data-testid="shortcuts-modal"
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{t('shortcuts.title')}</h2>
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
          <p className="formats-note">{t('shortcuts.subtitle')}</p>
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
        </div>
      </div>
    </div>
  );
}
