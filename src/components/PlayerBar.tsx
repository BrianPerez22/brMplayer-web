import { useSyncExternalStore } from 'react';
import { eqActions, eqState, eqSubscribe, eqVersion } from '../audio/engine';
import { fmtTime, useStore } from '../store/useStore';
import { CoverArt } from './CoverArt';
import { Icon } from './Icon';
import { Orb } from './Orb';
import { ProgressBar } from './ProgressBar';

export function PlayerBar() {
  const tracks = useStore((s) => s.tracks);
  const currentId = useStore((s) => s.currentId);
  const playing = useStore((s) => s.playing);
  const currentTime = useStore((s) => s.currentTime);
  const duration = useStore((s) => s.duration);
  const shuffle = useStore((s) => s.shuffle);
  const repeat = useStore((s) => s.repeat);
  const favorites = useStore((s) => s.favorites);
  const togglePlay = useStore((s) => s.togglePlay);
  const next = useStore((s) => s.next);
  const prev = useStore((s) => s.prev);
  const setShuffle = useStore((s) => s.setShuffle);
  const cycleRepeat = useStore((s) => s.cycleRepeat);
  const toggleFavorite = useStore((s) => s.toggleFavorite);
  const setFsOpen = useStore((s) => s.setFsOpen);
  const setEqOpen = useStore((s) => s.setEqOpen);
  const setView = useStore((s) => s.setView);
  useSyncExternalStore(eqSubscribe, eqVersion);

  const track = tracks.find((t) => t.id === currentId) || null;
  const fav = track ? favorites.includes(track.id) : false;

  return (
    <footer className="fixed inset-x-0 bottom-0 z-30 p-3 sm:p-4">
      <div className="glass-strong mx-auto max-w-[1440px] rounded-[1.9rem] px-3 py-2.5 shadow-2xl sm:px-5 sm:py-3">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)_minmax(0,1fr)]">
          {/* Now playing */}
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => track && setFsOpen(true)}
              className="squish shrink-0"
              aria-label="Abrir pantalla completa"
            >
              <CoverArt track={track} size="sm" />
            </button>
            <div className="min-w-0 flex-1 cursor-pointer" onClick={() => track && setFsOpen(true)}>
              <div className="truncate text-sm font-bold">{track ? track.title : 'Sin reproducción'}</div>
              <div className="truncate text-xs text-mut">{track ? track.artist || 'Desconocido' : 'Elige una canción'}</div>
            </div>
            {track && (
              <button
                type="button"
                onClick={() => void toggleFavorite(track.id)}
                className={`squish hidden rounded-full p-2 sm:inline-flex ${fav ? 'text-acc' : 'text-mut hover:text-fg'}`}
                aria-label="Favorita"
              >
                <Icon name={fav ? 'heartf' : 'heart'} size={17} />
              </button>
            )}
          </div>

          {/* Center controls + living progress bar */}
          <div className="flex flex-col items-center gap-0.5">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setShuffle(!shuffle)}
                className={`squish hidden rounded-full p-2 md:inline-flex ${shuffle ? 'text-acc' : 'text-mut hover:text-fg'}`}
                aria-label="Aleatorio"
              >
                <Icon name="shuf" size={16} />
              </button>
              <button type="button" onClick={prev} className="squish rounded-full p-2 text-fg/90 hover:bg-container-high" aria-label="Anterior">
                <Icon name="prev" size={18} />
              </button>
              <button
                type="button"
                onClick={togglePlay}
                className="squish flex h-11 w-11 items-center justify-center rounded-full bg-acc text-on-acc shadow-lg"
                aria-label={playing ? 'Pausar' : 'Reproducir'}
              >
                <Icon name={playing ? 'pause' : 'play'} size={19} />
              </button>
              <button type="button" onClick={next} className="squish rounded-full p-2 text-fg/90 hover:bg-container-high" aria-label="Siguiente">
                <Icon name="next" size={18} />
              </button>
              <button
                type="button"
                onClick={cycleRepeat}
                className={`squish hidden rounded-full p-2 md:inline-flex ${repeat !== 'off' ? 'text-acc' : 'text-mut hover:text-fg'}`}
                aria-label="Repetir"
              >
                <Icon name={repeat === 'one' ? 'rep1' : 'rep'} size={16} />
              </button>
            </div>
            <div className="hidden w-full items-center gap-2 md:flex">
              <span className="w-9 text-right font-mono text-[11px] text-mut tabular-nums">{fmtTime(currentTime)}</span>
              <ProgressBar className="flex-1" />
              <span className="w-9 font-mono text-[11px] text-mut tabular-nums">{fmtTime(duration)}</span>
            </div>
          </div>

          {/* Right tools */}
          <div className="hidden items-center justify-end gap-2 md:flex">
            <button
              type="button"
              onClick={() => setView('queue')}
              className="squish rounded-full p-2 text-mut hover:bg-container-high hover:text-fg"
              aria-label="Cola"
            >
              <Icon name="queue" size={18} />
            </button>
            <button
              type="button"
              onClick={() => setEqOpen(true)}
              className={`squish rounded-full p-2 hover:bg-container-high ${eqState.on || eqState.sp.on ? 'text-acc' : 'text-mut hover:text-fg'}`}
              aria-label="Ecualizador"
            >
              <Icon name="eq" size={18} />
            </button>
            <button
              type="button"
              onClick={() => setFsOpen(true)}
              className="squish rounded-full p-2 text-mut hover:bg-container-high hover:text-fg"
              aria-label="Visualizador"
            >
              <Icon name="viz" size={18} />
            </button>
            <div className="flex items-center gap-1.5 px-1">
              <button
                type="button"
                onClick={() => eqActions.setVol(eqState.vol > 0 ? 0 : 1)}
                className="squish text-mut hover:text-acc"
                aria-label="Silenciar"
              >
                <Icon name={eqState.vol === 0 ? 'mute' : 'vol'} size={17} />
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={eqState.vol}
                onChange={(e) => eqActions.setVol(Number(e.target.value))}
                className="brm-range w-20"
                aria-label="Volumen"
              />
            </div>
            <div className="hidden lg:block">
              <Orb compact />
            </div>
          </div>
        </div>

        {/* Barra de progreso en móvil */}
        <div className="mt-1.5 flex items-center gap-2 md:hidden">
          <span className="font-mono text-[10px] text-mut">{fmtTime(currentTime)}</span>
          <ProgressBar className="flex-1" />
          <span className="font-mono text-[10px] text-mut">{fmtTime(duration)}</span>
        </div>
      </div>
    </footer>
  );
}
