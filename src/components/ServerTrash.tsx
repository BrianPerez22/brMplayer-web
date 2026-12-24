import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { useStore } from '../store/useStore';
import { HoldButton } from './HoldButton';
import { Icon } from './Icon';

export function ServerTrash() {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<Awaited<ReturnType<typeof api.trash>>>([]);
  const [loading, setLoading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const authenticated = useStore(s => s.authenticated);

  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  async function showTrash() {
    if (!authenticated) {
      useStore.getState().setAuthModalOpen(true);
      return;
    }
    setOpen(true);
    setLoading(true);
    setError('');
    setEntries([]);
    try {
      setEntries(await api.trash());
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo abrir la papelera.');
    } finally {
      setLoading(false);
    }
  }

  async function restore(id: string) {
    setRestoring(true);
    setError('');
    try {
      await api.restoreTrack(id);
      setEntries(entries => entries.filter(entry => entry.id !== id));
      const store = useStore.getState();
      store.toast('Canción restaurada', 'ok');
      void store.refreshLibrary().catch(() => store.toast('No se pudo actualizar la biblioteca', 'err'));
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo restaurar la canción.');
    } finally {
      setRestoring(false);
    }
  }

  return (
    <>
      <button type="button" onClick={() => void showTrash()}
        className="squish flex min-h-11 w-full items-center gap-3 rounded-[1.4rem] bg-container-high px-4 py-2 text-left text-sm font-bold">
        <Icon name="trash" size={18} className="text-acc" /> Papelera del servidor
      </button>
      <dialog ref={dialog} aria-labelledby="trash-title" onClose={() => setOpen(false)}
        onCancel={event => { if (restoring) event.preventDefault(); }}
        className="glass-strong m-auto max-h-[min(80dvh,40rem)] w-[calc(100%-2rem)] max-w-lg space-y-4 overflow-y-auto rounded-[2rem] p-5 text-fg backdrop:bg-black/65">
        <header className="flex items-center justify-between gap-3">
          <h2 id="trash-title" className="text-lg font-extrabold">Papelera del servidor</h2>
          <button type="button" aria-label="Cerrar" disabled={restoring} onClick={() => setOpen(false)}
            className="squish grid h-11 w-11 shrink-0 place-items-center bg-container-high"><Icon name="close" size={18} /></button>
        </header>
        {loading && <p role="status" className="text-sm text-mut">Cargando…</p>}
        {error && <p role="alert" className="text-sm text-err">{error}</p>}
        {!loading && !error && entries.length === 0 && <p className="text-sm text-mut">La papelera está vacía.</p>}
        {entries.length > 0 && (
          <ul className="space-y-2">
            {entries.map(({ id, track, deletedAtMs }) => (
              <li key={id} className="space-y-2 rounded-2xl bg-container-high p-3">
                <div className="break-words text-sm font-bold">{track.title}</div>
                <div className="break-words text-xs text-mut">
                  {track.artist && <>{track.artist} · </>}
                  {new Date(deletedAtMs).toLocaleDateString()}
                </div>
                <HoldButton label="restaurar" disabled={restoring} onConfirm={() => void restore(id)} />
              </li>
            ))}
          </ul>
        )}
      </dialog>
    </>
  );
}
