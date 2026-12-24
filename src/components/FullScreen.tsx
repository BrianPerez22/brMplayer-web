import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { fmtTime, useStore } from '../store/useStore';
import { vz, vzSnapshot, vzSubscribe } from '../visualizer/vz';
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
  const hudTimer = useRef<number>(0);

  const [immersive, setImmersive] = useState(false);
  const [hudVisible, setHudVisible] = useState(true);

  const showHud = () => {
    setHudVisible(true);
    clearTimeout(hudTimer.current);
    hudTimer.current = window.setTimeout(() => {
      setHudVisible(false);
    }, 2600);
  };

  useEffect(() => {
    if (!open) {
      setImmersive(false);
      setHudVisible(true);
      clearTimeout(hudTimer.current);
      vz.attach(null);
      return;
    }
    vz.attach(canvasRef.current);
    const onResize = () => vz.resize();
    window.addEventListener('resize', onResize);
    if (immersive) {
      showHud();
    } else {
      clearTimeout(hudTimer.current);
      setHudVisible(true);
    }
    return () => {
      window.removeEventListener('resize', onResize);
      clearTimeout(hudTimer.current);
      vz.attach(null);
    };
  }, [open, immersive]);

  // Tecla Esc sale primero de inmersivo, luego de pantalla completa
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && immersive) {
        e.stopPropagation();
        setImmersive(false);
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, immersive]);

  if (!open) return null;
  const track = tracks.find((t) => t.id === currentId) || null;

  const enterImmersive = () => {
    if (!vzUi.viz) vz.setMode(1);
    setImmersive(true);
    if (!window.matchMedia('(max-width: 1023px)').matches) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    }
  };

  const exitImmersive = () => {
    setImmersive(false);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  };

  if (immersive) {
    return (
      <div
        className={`fixed inset-0 z-50 bg-black ${!hudVisible ? 'cursor-none' : ''}`}
        onPointerMove={showHud}
        onPointerDown={showHud}
      >
        <div
          className={`absolute inset-0 h-full w-full ${vzUi.crt ? 'stage-crt' : ''}`}
          onClick={() => vz.step(1)}
        >
          <canvas ref={canvasRef} className="block h-full w-full" />
        </div>

        {/* Mini info flotante arriba izquierda */}
        <div
          className={`pointer-events-none fixed left-4 top-[calc(env(safe-area-inset-top,0px)+1rem)] z-10 flex max-w-[70vw] items-center gap-3 rounded-2xl border border-white/10 bg-black/55 p-2 pr-4 text-white backdrop-blur-xl transition-opacity duration-300 ${
            hudVisible ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <CoverArt track={track} size="sm" />
          <div className="min-w-0">
            <div className="truncate text-sm font-bold">{track?.title || 'Sin canción'}</div>
            <div className="truncate text-[11px] text-white/70">{track?.artist || '—'}</div>
          </div>
        </div>

        {/* Salir de animación inmersiva arriba derecha */}
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerMove={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            exitImmersive();
          }}
          className={`exit-immersive squish fixed right-4 top-[calc(env(safe-area-inset-top,0px)+1rem)] z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/55 text-white backdrop-blur-xl transition-opacity duration-300 ${
            hudVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
          aria-label="Salir de animación completa"
        >
          <Icon name="close" size={18} />
        </button>

        {/* HUD flotante inferior */}
        <div
          onClick={(e) => e.stopPropagation()}
          className={`fixed bottom-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] left-1/2 z-10 flex max-w-[94vw] -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/15 bg-black/60 px-3 py-2 text-white backdrop-blur-2xl transition-opacity duration-300 ${
            hudVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          <button type="button" onClick={prev} className="squish rounded-full p-2 hover:bg-white/10" aria-label="Anterior">
            <Icon name="prev" size={18} />
          </button>
          <button
            type="button"
            onClick={togglePlay}
            className="squish flex h-10 w-10 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
            aria-label={playing ? 'Pausar' : 'Reproducir'}
          >
            <Icon name={playing ? 'pause' : 'play'} size={18} />
          </button>
          <button type="button" onClick={next} className="squish rounded-full p-2 hover:bg-white/10" aria-label="Siguiente">
            <Icon name="next" size={18} />
          </button>
          <span className="mx-1 h-5 w-px bg-white/20" />
          <button type="button" onClick={() => vz.step(-1)} className="squish rounded-full p-2 text-white/80 hover:bg-white/10" aria-label="Anterior efecto">
            <Icon name="back" size={16} />
          </button>
          <button type="button" onClick={() => vz.step(1)} className="squish rounded-full p-2 text-white/80 hover:bg-white/10" aria-label="Siguiente efecto">
            <Icon name="next2" size={16} />
          </button>
          <div className="ml-1 hidden w-20 sm:block">
            <Orb compact />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="now-playing modal-backdrop fixed inset-0 z-40 flex flex-col justify-between p-4 sm:p-8"
      style={{
        background:
          'radial-gradient(54rem 34rem at 50% -6%, color-mix(in srgb, var(--acc) 30%, transparent), transparent 70%), radial-gradient(40rem 28rem at 100% 100%, color-mix(in srgb, var(--sec) 22%, transparent), transparent 70%), var(--bg)',
      }}
    >
      {/* Top HUD */}
      <div className="player-tools mx-auto flex w-full max-w-5xl items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setFsOpen(false)}
          className="squish inline-flex items-center gap-1.5 rounded-full glass px-4 py-2 text-xs font-bold"
        >
          <Icon name="back" size={16} /> Volver
        </button>

        {/* Controles discretos del visualizador */}
        <div className="flex items-center gap-1 rounded-full glass px-1.5 py-1">
          <button
            type="button"
            onClick={() => vz.step(-1)}
            className="squish rounded-full p-1.5 text-mut hover:text-fg"
            aria-label="Anterior"
          >
            <Icon name="back" size={15} />
          </button>
          <button
            type="button"
            onClick={() => vz.step(1)}
            className="squish rounded-full p-1.5 text-acc hover:bg-acc-soft"
            aria-label="Visualizador"
          >
            <Icon name="viz" size={16} />
          </button>
          <button
            type="button"
            onClick={() => vz.step(1)}
            className="squish rounded-full p-1.5 text-mut hover:text-fg"
            aria-label="Siguiente"
          >
            <Icon name="next2" size={15} />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Botón dedicado: animación inmersiva a pantalla completa real */}
          <button
            type="button"
            onClick={enterImmersive}
            className="squish rounded-full bg-acc-soft p-2.5 text-acc hover:bg-acc hover:text-on-acc"
            aria-label="Animación a pantalla completa"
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

      {/* Stage (toca para cambiar modo; doble clic o botón expand para inmersivo total) */}
      <div className="player-stage relative mx-auto my-4 flex w-full max-w-5xl flex-1 items-center justify-center overflow-hidden rounded-[2rem]">
        <div
          className={`relative flex h-full w-full items-center justify-center overflow-hidden rounded-[2rem] ${
            vzUi.viz ? 'cursor-pointer bg-black shadow-2xl' : ''
          } ${vzUi.crt ? 'stage-crt' : ''}`}
          onClick={() => {
            if (vzUi.viz) vz.step(1);
          }}
          onDoubleClick={enterImmersive}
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
              aria-label="Carátula"
            >
              <CoverArt track={track} size="lg" className="!h-[min(68vw,380px)] !w-[min(68vw,380px)] !rounded-[2.2rem]" />
            </button>
          )}
        </div>
      </div>

      {/* Metadata + Controls */}
      <div className="player-details mx-auto w-full max-w-lg space-y-3 text-center">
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
        <div className="mx-auto max-w-[200px] pt-1">
          <Orb />
        </div>
      </div>
    </div>
  );
}
