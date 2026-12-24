import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { useStore } from '../store/useStore';
import type { Track } from '../types';
import { HoldButton } from './HoldButton';

export function TrackEditor({ track, onClose }: { track: Track; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState(track.title);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { dialog.current?.showModal(); }, []);

  async function confirm() {
    setBusy(true);
    setError('');
    try {
      if (deleting) await api.deleteTrack(track.id);
      else await api.renameTrack(track.id, title.trim());
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo actualizar la canción.');
      setBusy(false);
      return;
    }

    const store = useStore.getState();
    if (deleting) {
      useStore.setState({ queue: store.queue.filter(id => id !== track.id) });
    }
    store.toast(deleting ? 'Canción enviada a la papelera' : 'Título actualizado', 'ok');
    onClose();
    void store.refreshLibrary().catch(() => store.toast('No se pudo actualizar la biblioteca', 'err'));
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="track-editor-title"
      className="glass-strong m-auto w-[calc(100%-2rem)] max-w-sm space-y-4 rounded-[2rem] p-5 text-fg backdrop:bg-black/65"
      onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
    >
      <h2 id="track-editor-title" className="text-lg font-extrabold">
        {deleting ? 'Mover a la papelera' : 'Editar canción'}
      </h2>
      {deleting ? <p>{track.title}</p> : (
        <label className="block space-y-1 text-sm font-bold">
          Título
          <input className="block w-full rounded-xl bg-container-high px-3 py-2 text-base"
            value={title} maxLength={200} disabled={busy} onChange={event => setTitle(event.target.value)} />
        </label>
      )}
      {error && <p role="alert" className="text-sm text-err">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="rounded-full bg-container-high px-4 py-2 text-sm" disabled={busy}
          onClick={deleting ? () => { setDeleting(false); setError(''); } : onClose}>
          {deleting ? 'Volver' : 'Cerrar'}
        </button>
        {!deleting && <button type="button" className="px-3 py-2 text-sm text-err" disabled={busy}
          onClick={() => { setDeleting(true); setError(''); }}>Papelera…</button>}
        <HoldButton key={String(deleting)} label={deleting ? 'mover' : 'renombrar'}
          disabled={busy || (!deleting && (!title.trim() || title.trim() === track.title))}
          onConfirm={() => void confirm()} />
      </div>
    </dialog>
  );
}
