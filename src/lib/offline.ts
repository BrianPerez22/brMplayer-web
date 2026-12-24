import { parseBlob, selectCover } from 'music-metadata';
import { coverUrl } from './api';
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

type Cover = { bytes: ArrayBuffer; mime: string };
type Song = { track: Track; audio: Blob | ArrayBuffer; mime?: string; cover?: Cover | null };

async function embeddedCover(audio: Blob): Promise<Cover | null> {
  try {
    const metadata = await parseBlob(audio, { duration: false, skipPostHeaders: true });
    const picture = selectCover(metadata.common.picture);
    if (picture?.data.length) {
      return { bytes: new Uint8Array(picture.data).buffer, mime: picture.format };
    }
  } catch {
    // Una etiqueta incompleta no debe impedir guardar el audio.
  }
  return null;
}

async function readCover(track: Track, audio: Blob): Promise<Cover | null> {
  const embedded = await embeddedCover(audio);
  if (embedded || !track.hasCover || track.id.startsWith('local:')) return embedded;
  try {
    const response = await fetch(coverUrl(track.id), { signal: AbortSignal.timeout(6000) });
    const mime = response.headers.get('content-type');
    if (response.ok && mime?.startsWith('image/')) {
      return { bytes: await response.arrayBuffer(), mime };
    }
  } catch {
    // La portada externa es opcional.
  }
  return null;
}

function localTrack(track: Track, audio: Blob, cover?: Cover | null): Track {
  return {
    ...track,
    blobUrl: URL.createObjectURL(audio),
    hasCover: !!cover,
    localCoverUrl: cover ? URL.createObjectURL(new Blob([cover.bytes], { type: cover.mime })) : undefined,
  };
}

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
  // WebKit puede rechazar un Blob en IndexedDB incluso si el archivo se leyó bien.
  const bytes = await source.arrayBuffer();
  const mime = source.type || (track.format === 'mp3' ? 'audio/mpeg' : 'audio/' + track.format);
  const audio = new Blob([bytes], { type: mime });
  const cover = await readCover(track, audio);
  await transaction('readwrite', s => s.put({
    track: { ...track, blobUrl: undefined, localCoverUrl: undefined }, audio: bytes, mime, cover,
  }));
  return localTrack(track, audio, cover);
}

export const deleteSong = (id: string) => transaction('readwrite', s => s.delete(id));
export async function savedSongs() {
  // Leer una pista a la vez evita cargar toda la carpeta en memoria como ArrayBuffers.
  const database = await open();
  const legacy: { track: Track; blob: Blob }[] = [];
  const result = await new Promise<Track[]>((resolve, reject) => {
    const tracks: Track[] = [];
    const tx = database.transaction('songs', 'readonly');
    const request = tx.objectStore('songs').openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return;
      const { track, audio, mime, cover }: Song = cursor.value;
      // Las versiones anteriores guardaban directamente un Blob.
      const blob = audio instanceof Blob ? audio : new Blob([audio], { type: mime });
      const restored = localTrack(track, blob, cover);
      tracks.push(restored);
      if (cover === undefined) legacy.push({ track: restored, blob });
      cursor.continue();
    };
    tx.oncomplete = () => resolve(tracks);
    tx.onabort = () => {
      for (const track of tracks) {
        if (track.blobUrl) URL.revokeObjectURL(track.blobUrl);
        if (track.localCoverUrl) URL.revokeObjectURL(track.localCoverUrl);
      }
      reject(tx.error);
    };
  });
  // Recuperar etiquetas antiguas fuera de la transacción de lectura.
  for (const { track, blob } of legacy) {
    const cover = await embeddedCover(blob);
    if (cover) {
      track.hasCover = true;
      track.localCoverUrl = URL.createObjectURL(new Blob([cover.bytes], { type: cover.mime }));
    }
  }
  return result;
}
