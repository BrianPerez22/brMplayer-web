import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../store/useStore';
import { CoverArt } from './CoverArt';
import { Icon } from './Icon';

export function QuickLauncher() {
  const open = useStore((s) => s.launcherOpen);
  const setOpen = useStore((s) => s.setLauncherOpen);
  const tracks = useStore((s) => s.tracks);
  const playTrack = useStore((s) => s.playTrack);
  const setView = useStore((s) => s.setView);
  const setEqOpen = useStore((s) => s.setEqOpen);
  const setFsOpen = useStore((s) => s.setFsOpen);

  const [q, setQ] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQ('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const matches = useMemo(() => {
    const n = q.trim().toLowerCase();
    if (!n) return tracks.slice(0, 6);
    return tracks
      .filter((t) => `${t.title} ${t.artist} ${t.album}`.toLowerCase().includes(n))
      .slice(0, 8);
  }, [q, tracks]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-24 backdrop-blur-md"
      onClick={() => setOpen(false)}
    >
      <div
        className="modal-card glass-strong w-full max-w-xl overflow-hidden rounded-[2rem] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
          <Icon name="search" size={18} className="text-acc" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar canciones o ejecutar acción… (Esc para cerrar)"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-mut"
          />
          <kbd className="rounded-lg bg-container-high px-2 py-0.5 font-mono text-[10px] text-mut">ESC</kbd>
        </div>

        <div className="max-h-80 space-y-1 overflow-y-auto p-3">
          <div className="mb-2 flex flex-wrap gap-1.5 px-1">
            <button type="button" onClick={() => { setView('downloads'); setOpen(false); }} className="squish rounded-full bg-container-high px-3 py-1 text-xs font-bold hover:text-acc">Ir a Descargas</button>
            <button type="button" onClick={() => { setView('rooms'); setOpen(false); }} className="squish rounded-full bg-container-high px-3 py-1 text-xs font-bold hover:text-acc">Salas</button>
            <button type="button" onClick={() => { setEqOpen(true); setOpen(false); }} className="squish rounded-full bg-container-high px-3 py-1 text-xs font-bold hover:text-acc">Abrir EQ / 3D</button>
            <button type="button" onClick={() => { setFsOpen(true); setOpen(false); }} className="squish rounded-full bg-container-high px-3 py-1 text-xs font-bold hover:text-acc">Visualizador</button>
          </div>
          {matches.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                playTrack(t.id, tracks.map((x) => x.id));
                setOpen(false);
              }}
              className="flex w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left hover:bg-container-high"
            >
              <CoverArt track={t} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold">{t.title}</div>
                <div className="truncate text-xs text-mut">{t.artist || 'Desconocido'}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
