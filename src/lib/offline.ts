import type { Track } from '../types';

let db: Promise<IDBDatabase> | undefined;
function open() {
  return db ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('brmusic-offline', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('songs', { keyPath: 'track.id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

type Song = { track: Track; audio: Blob };
async function transaction<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>) {
  const database = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = database.transaction('songs', mode);
    const req = run(tx.objectStore('songs'));
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error);
  });
}

export async function saveSong(track: Track, source: Blob) {
  if (!source.size) throw new Error('Audio vacío');
  // Copy Files imports before Safari releases access to the selected file.
  const audio = source instanceof File
    ? new Blob([await source.arrayBuffer()], { type: source.type || 'audio/' + track.format })
    : source;
  await transaction('readwrite', s => s.put({ track: { ...track, blobUrl: undefined }, audio }));
  return { ...track, blobUrl: URL.createObjectURL(audio) };
}

export const deleteSong = (id: string) => transaction('readwrite', s => s.delete(id));
export async function savedSongs() {
  const songs: Song[] = await transaction('readonly', s => s.getAll());
  return songs.map(({ track, audio }) => ({ ...track, blobUrl: URL.createObjectURL(audio) }));
}
