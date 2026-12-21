import { api } from '../lib/api';
import { fmtTime, useStore } from '../store/useStore';
import type { Track } from '../types';
import { CoverArt } from './CoverArt';
import { Icon } from './Icon';

export function TrackList({
  tracks,
  queueIds,
  emptyText = 'No hay canciones todavía.',
  isQueue = false,
}: {
  tracks: Track[];
  queueIds?: string[];
  emptyText?: string;
  isQueue?: boolean;
}) {
  const currentId = useStore((s) => s.currentId);
  const playing = useStore((s) => s.playing);
  const favorites = useStore((s) => s.favorites);
  const stats = useStore((s) => s.stats);
  const playTrack = useStore((s) => s.playTrack);
  const togglePlay = useStore((s) => s.togglePlay);
  const toggleFavorite = useStore((s) => s.toggleFavorite);
  const enqueue = useStore((s) => s.enqueue);
  const removeFromQueue = useStore((s) => s.removeFromQueue);
  const toast = useStore((s) => s.toast);

  if (!tracks.length) {
    return (
      <div className="glass flex flex-col items-center justify-center gap-3 rounded-[2rem] px-6 py-16 text-center text-mut">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-acc-soft text-acc">
          <Icon name="note" size={26} />
        </div>
        <p className="text-sm font-medium">{emptyText}</p>
      </div>
    );
  }

  return (
    <div className="glass overflow-hidden rounded-[2rem] p-2">
      {tracks.map((t, idx) => {
        const active = t.id === currentId;
        const fav = favorites.includes(t.id);
        const plays = stats[t.id]?.plays || 0;
        return (
          <div
            key={`${t.id}-${idx}`}
            onClick={() => (active ? togglePlay() : playTrack(t.id, queueIds ?? tracks.map((x) => x.id)))}
            className={`group flex cursor-pointer items-center gap-3 rounded-[1.35rem] px-2.5 py-2 transition-colors ${
              active ? 'bg-acc-soft' : 'hover:bg-container-high/70'
            }`}
          >
            <CoverArt track={t} size="sm" active={active} playing={playing} />
            <div className="min-w-0 flex-1">
              <div className={`truncate text-[15px] font-bold ${active ? 'text-acc' : 'text-fg'}`}>
                {t.title}
              </div>
              <div className="truncate text-xs text-mut">
                {t.artist || 'Artista desconocido'}
                {t.album ? ` · ${t.album}` : ''}
              </div>
            </div>
            {plays > 0 && (
              <span className="hidden rounded-full bg-container-high px-2.5 py-0.5 font-mono text-[11px] font-semibold text-mut sm:inline-block">
                {plays}×
              </span>
            )}
            <span className="hidden font-mono text-xs text-mut tabular-nums md:inline-block">
              {fmtTime(t.durationSec)}
            </span>
            <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => void toggleFavorite(t.id)}
                className={`squish rounded-full p-2 ${fav ? 'text-acc' : 'text-mut opacity-75 hover:opacity-100 hover:text-fg'}`}
                aria-label="Favorita"
              >
                <Icon name={fav ? 'heartf' : 'heart'} size={17} />
              </button>
              {isQueue ? (
                <button
                  type="button"
                  onClick={() => removeFromQueue(idx)}
                  className="squish rounded-full p-2 text-mut hover:bg-err/15 hover:text-err"
                  aria-label="Quitar de la cola"
                >
                  <Icon name="close" size={16} />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => enqueue(t.id, true)}
                    className="squish hidden rounded-full p-2 text-mut hover:bg-container-high hover:text-fg sm:inline-flex"
                    title="Reproducir a continuación"
                    aria-label="Añadir a la cola"
                  >
                    <Icon name="plus" size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      api.downloadTracks([t.id], t.filename).catch(() => toast('Error al descargar', 'err'));
                    }}
                    className="squish hidden rounded-full p-2 text-mut hover:bg-container-high hover:text-fg md:inline-flex"
                    title="Descargar archivo"
                    aria-label="Descargar"
                  >
                    <Icon name="download" size={16} />
                  </button>
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
