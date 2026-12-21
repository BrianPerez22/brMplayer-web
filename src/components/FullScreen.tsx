import { useEffect, useRef, useSyncExternalStore } from 'react';
import { fmtTime, useStore } from '../store/useStore';
import { vz, VZ_MODES, vzSnapshot, vzSubscribe } from '../visualizer/vz';
import { CoverArt } from './CoverArt';
import { Icon } from './Icon';
import { Orb } from './Orb';
import { ProgressBar } from './ProgressBar';

export function FullScreen() {
  const open = useStore((s) => s.fsOpen);
  const setFsOpen = useStore((s) => s.setFsOpen);
  const setEqOpen = useStore((s) => s.setEqOpen);
  const tracks = useStore((s) => s.tracks);
  const currentId = useStore((s) => s.currentId);
  const playing = useStore((s) => s.playing);
  const currentTime = useStore((s) => s.currentTime);
  const duration = useStore((s) => s.duration);
  const togglePlay = useStore((s) => s.togglePlay);
  const next = useStore((s) => s.next);
  const prev = useStore((s) => s.prev);
  const vzUi = useSyncExternalStore(vzSubscribe, vzSnapshot);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!open) {
      vz.attach(null);
      return;
    }
    vz.attach(canvasRef.current);
    const onResize = () => vz.resize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      vz.attach(null);
    };
  }, [open]);

  if (!open) return null;
  const track = tracks.find((t) => t.id === currentId) || null;
  const toggleBrowserFs = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    }
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-40 flex flex-col justify-between p-5 sm:p-8"
      style={{
        background:
          'radial-gradient(54rem 34rem at 50% -6%, color-mix(in srgb, var(--acc) 30%, transparent), transparent 70%), radial-gradient(40rem 28rem at 100% 100%, color-mix(in srgb, var(--sec) 22%, transparent), transparent 70%), var(--bg)',
      }}
    >
      {/* Top HUD */}
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setFsOpen(false)}
          className="squish inline-flex items-center gap-1.5 rounded-full glass px-4 py-2 text-xs font-bold"
        >
          <Icon name="back" size={16} /> Volver
        </button>

        <div className="flex items-center gap-1.5 rounded-full glass px-2 py-1">
          <button type="button" onClick={() => vz.step(-1)} className="squish rounded-full p-1.5 text-mut hover:text-fg" aria-label="Modo anterior">
            <Icon name="back" size={15} />
          </button>
          <span className="min-w-[118px] text-center text-xs font-bold">{vzUi.name}</span>
          <button type="button" onClick={() => vz.step(1)} className="squish rounded-full p-1.5 text-mut hover:text-fg" aria-label="Modo siguiente">
            <Icon name="next2" size={15} />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleBrowserFs}
            className="squish rounded-full glass p-2.5"
            title="Expandir ventana a pantalla completa"
            aria-label="Pantalla completa del navegador"
          >
            <Icon name="expand" size={18} />
          </button>
          <button
            type="button"
            onClick={() => setEqOpen(true)}
            className="squish rounded-full glass p-2.5"
            aria-label="Ecualizador"
          >
            <Icon name="eq" size={18} />
          </button>
        </div>
      </div>

      {/* Stage */}
      <div className="relative mx-auto my-5 flex w-full max-w-5xl flex-1 items-center justify-center overflow-hidden rounded-[2rem]">
        <div
          className={`relative flex h-full w-full items-center justify-center overflow-hidden rounded-[2rem] ${
            vzUi.viz ? 'bg-black shadow-2xl' : ''
          } ${vzUi.crt ? 'stage-crt' : ''}`}
        >
          <canvas
            ref={canvasRef}
            className={`absolute inset-0 h-full w-full ${vzUi.viz ? 'block' : 'hidden'}`}
          />
          {!vzUi.viz && (
            <button
              type="button"
              onClick={() => vz.setMode(1)}
              className="squish rounded-[2.2rem] shadow-2xl"
              title="Toca para activar el visualizador"
            >
              <CoverArt track={track} size="lg" className="!h-[min(68vw,380px)] !w-[min(68vw,380px)] !rounded-[2.2rem]" />
            </button>
          )}
        </div>
      </div>

      {/* Selector rápido de los 14 modos */}
      <div className="mx-auto mb-3 flex w-full max-w-3xl gap-1.5 overflow-x-auto pb-1">
        {VZ_MODES.map((name, idx) => (
          <button
            key={name}
            type="button"
            onClick={() => vz.setMode(idx)}
            className={`squish shrink-0 rounded-full px-3 py-1 text-[11px] font-bold ${
              vzUi.mode === idx ? 'bg-acc text-on-acc' : 'glass text-mut hover:text-fg'
            }`}
          >
            {name}
          </button>
        ))}
      </div>

      {/* Metadata + Controls */}
      <div className="mx-auto w-full max-w-lg space-y-3 text-center">
        <div>
          <div className="truncate text-2xl font-extrabold tracking-tight">{track?.title || 'Sin canción'}</div>
          <div className="truncate text-sm text-mut">{track?.artist || '—'}</div>
        </div>
        <div className="flex items-center gap-3">
          <span className="w-10 text-right font-mono text-xs text-mut">{fmtTime(currentTime)}</span>
          <ProgressBar className="flex-1" />
          <span className="w-10 text-left font-mono text-xs text-mut">{fmtTime(duration)}</span>
        </div>
        <div className="flex items-center justify-center gap-5">
          <button type="button" onClick={prev} className="squish rounded-full glass p-3.5" aria-label="Anterior">
            <Icon name="prev" size={22} />
          </button>
          <button
            type="button"
            onClick={togglePlay}
            className="squish flex h-16 w-16 items-center justify-center rounded-full bg-acc text-on-acc shadow-2xl"
            aria-label={playing ? 'Pausar' : 'Reproducir'}
          >
            <Icon name={playing ? 'pause' : 'play'} size={26} />
          </button>
          <button type="button" onClick={next} className="squish rounded-full glass p-3.5" aria-label="Siguiente">
            <Icon name="next" size={22} />
          </button>
        </div>
        <div className="mx-auto max-w-[220px] pt-1">
          <Orb />
        </div>
      </div>
    </div>
  );
}
