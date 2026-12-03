import { t } from '../i18n';
import { usePlayerStore } from '../store/usePlayerStore';

interface MixerSidebarProps {
  onSelectTrack: (trackIndex: number) => void;
  onToggleMute: (trackIndex: number) => void;
  onToggleSolo: (trackIndex: number) => void;
  onTrackVolumeChange: (trackIndex: number, volume: number) => void;
  onMasterVolumeChange: (volume: number) => void;
}

export function MixerSidebar({
  onSelectTrack,
  onToggleMute,
  onToggleSolo,
  onTrackVolumeChange,
  onMasterVolumeChange,
}: MixerSidebarProps) {
  const score = usePlayerStore((s) => s.score);
  const selectedTrackIndex = usePlayerStore((s) => s.view.selectedTrackIndex);
  const mix = usePlayerStore((s) => s.mix);
  const soundSettings = usePlayerStore((s) => s.soundSettings);
  const activeSoundLabel = usePlayerStore((s) => s.activeSoundLabel);
  const openModal = usePlayerStore((s) => s.openModal);

  const tracks = score?.tracks ?? [];
  const anySolo = tracks.some((track) => mix.tracks[track.index]?.solo === true);

  const soundMeta =
    soundSettings.activeSource === 'default-pack'
      ? t('mixer.soundPackInstalledMeta')
      : soundSettings.activeSource === 'user'
        ? t('mixer.soundPackUserMeta')
        : t('mixer.soundPackFallbackMeta');

  return (
    <aside className="sidebar" aria-label={t('mixer.heading')} data-testid="mixer-sidebar">
      <div className="sidebar-heading">{t('mixer.heading')}</div>

      <div className="track-list" data-testid="track-list">
        {tracks.length === 0 ? (
          <p className="formats-note">{t('mixer.noTracks')}</p>
        ) : (
          tracks.map((track) => {
            const entry = mix.tracks[track.index] ?? { mute: false, solo: false, volume: 1 };
            const isDimmed = (anySolo && !entry.solo) || entry.mute;
            const isSelected = track.index === selectedTrackIndex;

            return (
              <div
                key={track.index}
                className={`track-card${isSelected ? ' is-selected' : ''}${isDimmed ? ' is-dimmed' : ''}`}
                data-testid={`track-card-${track.index}`}
                role="button"
                tabIndex={0}
                onClick={() => onSelectTrack(track.index)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectTrack(track.index);
                  }
                }}
              >
                <div className="track-row">
                  <span className="track-dot" style={{ backgroundColor: track.color }} />
                  <span className="track-name" title={track.name}>
                    {track.name}
                  </span>
                  <button
                    type="button"
                    className="mix-btn"
                    data-testid={`track-mute-${track.index}`}
                    aria-label={`${t('mixer.mute')} ${track.name}`}
                    aria-pressed={entry.mute}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleMute(track.index);
                    }}
                  >
                    {t('mixer.muteShort')}
                  </button>
                  <button
                    type="button"
                    className="mix-btn"
                    data-testid={`track-solo-${track.index}`}
                    aria-label={`${t('mixer.solo')} ${track.name}`}
                    aria-pressed={entry.solo}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSolo(track.index);
                    }}
                  >
                    {t('mixer.soloShort')}
                  </button>
                </div>

                <input
                  type="range"
                  className="track-slider"
                  min={0}
                  max={200}
                  step={5}
                  value={Math.round(entry.volume * 100)}
                  aria-label={`${t('mixer.volume')} ${track.name}`}
                  data-testid={`track-volume-${track.index}`}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => onTrackVolumeChange(track.index, Number(e.target.value) / 100)}
                />
              </div>
            );
          })
        )}
      </div>

      <div className="master-card">
        <div className="master-row">
          <span>{t('mixer.masterVolume')}</span>
          <output data-testid="master-volume-value">
            {t('transport.speedValue', { value: Math.round(mix.masterVolume * 100) })}
          </output>
        </div>
        <input
          type="range"
          className="track-slider"
          min={0}
          max={200}
          step={5}
          value={Math.round(mix.masterVolume * 100)}
          aria-label={t('mixer.masterVolume')}
          data-testid="master-volume-slider"
          onChange={(e) => onMasterVolumeChange(Number(e.target.value) / 100)}
        />
      </div>

      <div className="sound-card" data-testid="sidebar-sound-card">
        <strong>{activeSoundLabel}</strong>
        <span>{soundMeta}</span>
        <button
          type="button"
          className="link-btn"
          onClick={() => openModal('settings', 'sound')}
        >
          {soundSettings.defaultPackInstalled
            ? t('mixer.manageSounds')
            : t('mixer.downloadDefault')}
        </button>
      </div>
    </aside>
  );
}
