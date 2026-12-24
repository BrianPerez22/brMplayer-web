import { saveSong, savedSongs, deleteSong } from '../lib/offline';
function combined(local: Track[], remote: Track[]) {
  const ids = new Set(local.map(t => t.id));
  return [...local, ...remote.filter(t => !ids.has(t.id))];
}
let restored = false;
const pending = new Set<string>();
import { create } from 'zustand';
import { au } from '../audio/element';
import { api, trackCoverUrl, streamUrl } from '../lib/api';
import { applyCoverPalette } from '../fx/accent';
import { stopIdleFx } from '../fx/idle';
import { progressFx } from '../fx/progressFx';
import { getPlatform } from '../platform/adapter';
import type {
  Capabilities,
  Folder,
  JobDto,
  NavView,
  Playlist,
  RepeatMode,
  ThemeMode,
  Track,
  TrackStat,
} from '../types';

export interface ToastItem {
  id: number;
  text: string;
  tone?: 'ok' | 'err' | 'info';
}

// La IP de Tailscale por HTTP no ofrece randomUUID en Safari.
function localTrackId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return 'local:' + Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

const AUDIO_EXT = /\.(mp3|flac|m4a|aac|wav|ogg|opus|aiff|aif|alac|caf|webm)$/i;

function splitName(filename: string): { artist: string; title: string } {
  const stem = filename.replace(/\.[^.]+$/, '').trim();
  const idx = stem.indexOf(' - ');
  if (idx > 0) {
    return {
      artist: stem.slice(0, idx).trim(),
      title: stem.slice(idx + 3).trim() || stem,
    };
  }
  return { artist: '', title: stem };
}

function probeDuration(url: string): Promise<number | null> {
  return new Promise((resolve) => {
    const tmp = new Audio();
    tmp.preload = 'metadata';
    const done = (v: number | null) => {
      tmp.src = '';
      resolve(v);
    };
    const timer = window.setTimeout(() => done(null), 2500);
    tmp.onloadedmetadata = () => {
      clearTimeout(timer);
      done(isFinite(tmp.duration) && tmp.duration > 0 ? tmp.duration : null);
    };
    tmp.onerror = () => {
      clearTimeout(timer);
      done(null);
    };
    tmp.src = url;
  });
}

interface AppStore {
  capabilities: Capabilities | null;
  authenticated: boolean;
  authModalOpen: boolean;
  loading: boolean;
  cacheReady: boolean;
  goOffline: () => void;
  saveOffline: (track: Track) => Promise<void>;
  offlineError: string | null;

  view: NavView;
  activePlaylistId: string | null;
  search: string;
  fsOpen: boolean;
  eqOpen: boolean;
  launcherOpen: boolean;
  theme: ThemeMode;
  motionEnabled: boolean;
  glassOpacity: number;

  serverTracks: Track[];
  localTracks: Track[];
  tracks: Track[];
  favorites: string[];
  playlists: Playlist[];
  folders: Folder[];
  stats: Record<string, TrackStat>;
  queue: string[];
  currentId: string | null;
  playing: boolean;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeat: RepeatMode;
  playbackRate: number;

  jobs: JobDto[];
  history: JobDto[];
  toasts: ToastItem[];

  setView: (v: NavView, playlistId?: string | null) => void;
  setSearch: (q: string) => void;
  setFsOpen: (v: boolean) => void;
  setEqOpen: (v: boolean) => void;
  setLauncherOpen: (v: boolean) => void;
  setTheme: (t: ThemeMode) => void;
  setMotionEnabled: (v: boolean) => void;
  setGlassOpacity: (v: number) => void;
  setAuthModalOpen: (v: boolean) => void;
  toast: (text: string, tone?: 'ok' | 'err' | 'info') => void;

  bootstrap: () => Promise<void>;
  refreshLibrary: () => Promise<void>;
  refreshDownloader: () => Promise<void>;
  upsertJob: (job: JobDto) => void;
  importLocalFiles: (files: FileList | File[], autoPlay?: boolean) => Promise<number>;
  removeLocalTrack: (id: string) => void;

  playTrack: (id: string, queueIds?: string[]) => void;
  togglePlay: () => void;
  next: () => void;
  prev: () => void;
  seek: (sec: number) => void;
  setShuffle: (v: boolean) => void;
  cycleRepeat: () => void;
  setPlaybackRate: (r: number) => void;
  enqueue: (id: string, nextUp?: boolean) => void;
  removeFromQueue: (idx: number) => void;
  toggleFavorite: (id: string) => Promise<void>;
  createPlaylist: (name: string, trackIds?: string[]) => Promise<void>;
  addToPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  deletePlaylist: (playlistId: string) => Promise<void>;
}

const LS_THEME = 'brm.theme';
const LS_MOTION = 'brm.motion';
const LS_GLASS = 'brm.glass';
let toastSeq = 1;

function applyThemeAttr(theme: ThemeMode): void {
  const root = document.documentElement;
  if (theme === 'auto') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', theme);
}

function applyMotionAttr(enabled: boolean): void {
  document.documentElement.dataset.motion = enabled ? 'on' : 'off';
  if (!enabled) stopIdleFx();
  progressFx.once();
  if (enabled && !au.paused) progressFx.kick();
}

function applyGlassVar(opacity: number): void {
  const clamped = Math.min(0.95, Math.max(0.32, opacity));
  document.documentElement.style.setProperty('--glass-a', `${Math.round(clamped * 100)}%`);
  document.documentElement.style.setProperty('--glass-strong-a', `${Math.round(Math.min(0.96, clamped + 0.14) * 100)}%`);
}

const savedTheme = (localStorage.getItem(LS_THEME) as ThemeMode) || 'dark';
const motionPreference = localStorage.getItem(LS_MOTION);
const savedMotion = motionPreference === null ? !matchMedia('(prefers-reduced-motion: reduce)').matches : motionPreference === 'on';
const savedGlass = Number(localStorage.getItem(LS_GLASS) || '0.58') || 0.58;
applyThemeAttr(savedTheme);
applyMotionAttr(savedMotion);
applyGlassVar(savedGlass);

export const useStore = create<AppStore>((set, get) => ({
  capabilities: null,
  authenticated: true,
  authModalOpen: false,
  loading: true,
  cacheReady: false,
  offlineError: null,

  view: 'home',
  activePlaylistId: null,
  search: '',
  fsOpen: false,
  eqOpen: false,
  launcherOpen: false,
  theme: savedTheme,
  motionEnabled: savedMotion,
  glassOpacity: savedGlass,

  serverTracks: [],
  localTracks: [],
  tracks: [],
  favorites: [],
  playlists: [],
  folders: [],
  stats: {},
  queue: [],
  currentId: null,
  playing: false,
  currentTime: 0,
  duration: 0,
  shuffle: false,
  repeat: 'all',
  playbackRate: 1,

  jobs: [],
  history: [],
  toasts: [],

  setView: (view, playlistId = null) => set({ view, activePlaylistId: playlistId }),
  setSearch: (search) => set({ search }),
  setFsOpen: (fsOpen) => set({ fsOpen }),
  setEqOpen: (eqOpen) => set({ eqOpen }),
  setLauncherOpen: (launcherOpen) => set({ launcherOpen }),
  setAuthModalOpen: (authModalOpen) => set({ authModalOpen }),
  setTheme: (theme) => {
    localStorage.setItem(LS_THEME, theme);
    applyThemeAttr(theme);
    set({ theme });
  },
  setMotionEnabled: (motionEnabled) => {
    localStorage.setItem(LS_MOTION, motionEnabled ? 'on' : 'off');
    applyMotionAttr(motionEnabled);
    set({ motionEnabled });
  },
  setGlassOpacity: (glassOpacity) => {
    const clamped = Math.min(0.95, Math.max(0.32, glassOpacity));
    localStorage.setItem(LS_GLASS, String(clamped));
    applyGlassVar(clamped);
    set({ glassOpacity: clamped });
  },

  toast: (text, tone = 'info') => {
    const id = toastSeq++;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, tone }] }));
    window.setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3200);
  },

  goOffline: () => {
    sseSource?.close();
    const { localTracks, queue, currentId } = get();
    const ids = new Set(localTracks.map(t => t.id));
    if (currentId && !ids.has(currentId)) {
      au.pause();
      au.removeAttribute('src');
      au.load();
    }
    set({ offlineError: 'Sin conexión', loading: false, tracks: localTracks,
      view: 'home', search: '', queue: queue.filter(id => ids.has(id)),
      currentId: currentId && ids.has(currentId) ? currentId : null });
  },

  saveOffline: async (track) => {
    if (pending.has(track.id) || get().localTracks.some(t => t.id === track.id)) return;
    pending.add(track.id);
    get().toast('Guardando en este dispositivo…', 'info');
    try {
      void navigator.storage?.persist?.().catch(() => {});
      const res = await fetch(streamUrl(track.id));
      if (res.status !== 200) throw new Error();
      const blob = await res.blob();
      if (track.size && blob.size !== track.size) throw new Error();
      const copy = await saveSong({ ...track, isLocalImport: true }, blob);
      set(s => {
        const localTracks = [copy, ...s.localTracks];
        return { localTracks, tracks: combined(localTracks, s.offlineError ? [] : s.serverTracks) };
      });
      get().toast('Guardada para escuchar sin conexión', 'ok');
    } catch {
      get().toast('No se pudo guardar. Revisa la conexión y el espacio libre.', 'err');
    } finally { pending.delete(track.id); }
  },

  bootstrap: async () => {
    set({ offlineError: null });
    if (!restored) {
      restored = true;
      try {
        const localTracks = await savedSongs();
        set({ localTracks, tracks: localTracks });
      } catch { get().toast('No se pudo abrir el almacenamiento local', 'err'); }
    }
    if (!navigator.onLine || localStorage.getItem('brm.offline') === '1') return get().goOffline();
    const timer = window.setTimeout(() => { if (get().loading) get().goOffline(); }, 8000);
    try {
      const caps = await api.capabilities();
      const sess = await api.session().catch(() => ({ authenticated: !caps.authRequired }));
      set({ capabilities: caps, authenticated: sess.authenticated });
      await get().refreshLibrary();
      if (caps.localFoldersEditable) {
        api.folders().then((folders) => set({ folders })).catch(() => {});
      }
      await get().refreshDownloader();
      if (!get().offlineError) connectSse();
    } catch {
      get().goOffline();
    } finally {
      clearTimeout(timer);
      set({ loading: false });
    }
  },

  refreshLibrary: async () => {
    const [serverTracks, favorites, playlists, statsArr] = await Promise.all([
      api.tracks(),
      api.favorites().catch(() => []),
      api.playlists().catch(() => []),
      api.stats().catch(() => []),
    ]);
    const stats: Record<string, TrackStat> = {};
    statsArr.forEach((s) => { stats[s.trackId] = s; });
    const localTracks = get().localTracks;
    set({ serverTracks, tracks: combined(localTracks, get().offlineError ? [] : serverTracks), favorites, playlists, stats });
  },

  refreshDownloader: async () => {
    const { capabilities, authenticated } = get();
    if (!capabilities) return;
    const target = capabilities.authRequired && !authenticated && capabilities.deviceDownloads ? 'device' : 'server';
    if (target === 'server' && capabilities.authRequired && !authenticated) return;
    try {
      const [q, h] = await Promise.all([api.dlQueue(target), api.dlHistory(target, 50)]);
      set({ jobs: q.jobs, history: h.jobs });
    } catch {
      // ignorar si no hay sesión aún
    }
  },

  importLocalFiles: async (fileList, autoPlay = true) => {
    const files = Array.from(fileList).filter(
      (f) => f.type.startsWith('audio/') || AUDIO_EXT.test(f.name),
    );
    if (!files.length) {
      get().toast('No se encontraron archivos de audio compatibles', 'err');
      return 0;
    }

    void navigator.storage?.persist?.().catch(() => {});
    const added: Track[] = [];
    let failed = 0;
    for (const file of files) {
      try {
        const { artist, title } = splitName(file.name);
        const ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : 'audio';
        added.push(await saveSong({
          id: localTrackId(),
          folderId: 'browser-local',
          path: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
          filename: file.name,
          title,
          artist,
          album: 'Archivo local',
          trackNo: null,
          discNo: null,
          year: null,
          durationSec: null,
          bitrateKbps: null,
          sampleRate: null,
          format: ext,
          size: file.size,
          mtimeMs: file.lastModified || Date.now(),
          hasCover: false,
          coverHash: null,
          isLocalImport: true,
        }, file));
      } catch (error) {
        if (error instanceof DOMException && error.name === 'QuotaExceededError') {
          get().toast(`Espacio insuficiente. Se guardaron ${added.length} de ${files.length} pistas.`, 'err');
          break;
        }
        failed++;
      }
    }
    if (failed) {
      get().toast(`No se pudieron importar ${failed} de ${files.length} archivos. Comprueba que estén descargados en el dispositivo.`, 'err');
    }

    if (!added.length) return 0;
    set((s) => {
      const localTracks = [...added, ...s.localTracks];
      return { localTracks, tracks: combined(localTracks, s.offlineError ? [] : s.serverTracks) };
    });

    get().toast(
      added.length === 1 ? `Añadida: ${added[0].title}` : `${added.length} pistas locales añadidas`,
      'ok',
    );

    if (autoPlay && added.length > 0 && !get().playing) {
      get().playTrack(added[0].id, added.map((t) => t.id));
    }

    // Completar duración en segundo plano sin bloquear reproducción
    for (const t of added.slice(0, 40)) {
      if (!t.blobUrl) continue;
      void probeDuration(t.blobUrl).then((dur) => {
        if (!dur) return;
        set((s) => {
          const patch = (arr: Track[]) => arr.map((x) => (x.id === t.id ? { ...x, durationSec: dur } : x));
          return {
            localTracks: patch(s.localTracks),
            tracks: patch(s.tracks),
            duration: s.currentId === t.id ? dur : s.duration,
          };
        });
      });
    }

    return added.length;
  },

  removeLocalTrack: async (id) => {
    if (!confirm('¿Quitar esta canción del dispositivo? El archivo original se conserva.')) return;
    try { await deleteSong(id); } catch { get().toast('No se pudo eliminar', 'err'); return; }
    if (get().currentId === id) {
      au.pause();
      au.removeAttribute('src');
      au.load();
      set({ currentId: null, playing: false });
    }
    const target = get().localTracks.find((t) => t.id === id);
    if (target?.localCoverUrl) URL.revokeObjectURL(target.localCoverUrl);
    if (target?.blobUrl) URL.revokeObjectURL(target.blobUrl);
    set((s) => {
      const localTracks = s.localTracks.filter((t) => t.id !== id);
      return {
        localTracks,
        tracks: combined(localTracks, s.offlineError ? [] : s.serverTracks),
        queue: s.queue.filter((x) => x !== id),
      };
    });
  },

  upsertJob: (job) => {
    const terminal = job.state === 'completed' || job.state === 'failed' || job.state === 'cancelled';
    set((s) => {
      if (terminal) {
        const jobs = s.jobs.filter((j) => j.id !== job.id);
        const history = [job, ...s.history.filter((j) => j.id !== job.id)].slice(0, 100);
        return { jobs, history };
      }
      const exists = s.jobs.some((j) => j.id === job.id);
      const jobs = exists ? s.jobs.map((j) => (j.id === job.id ? job : j)) : [job, ...s.jobs];
      return { jobs };
    });
    if (job.state === 'completed') {
      get().toast(`Listo: ${job.resultName || job.title || 'Descarga'}`, 'ok');
      getPlatform().notify?.('Descarga completada', job.resultName || job.title || 'Audio guardado');
      get().refreshLibrary().catch(() => {});
    }
    if (job.state === 'needs_decision') {
      get().toast('Duplicado detectado: elige qué hacer en Descargas', 'info');
    }
  },

  playTrack: (id, queueIds) => {
    const state = get();
    const track = state.tracks.find((t) => t.id === id);
    if (!track) return;
    const nextQueue = queueIds ?? (state.queue.includes(id) ? state.queue : [id, ...state.queue.filter((x) => x !== id)]);
    set({ currentId: id, queue: nextQueue, currentTime: 0, duration: track.durationSec || 0 });
    au.src = track.blobUrl || streamUrl(id);
    au.playbackRate = state.playbackRate;
    void au.play().catch(() => {});
    if (!track.isLocalImport) {
      api.recordPlay(id).then((st) => {
        set((s) => ({ stats: { ...s.stats, [id]: st } }));
      }).catch(() => {});
    }
    const cv = trackCoverUrl(track);
    void applyCoverPalette(cv);
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist || 'Desconocido',
        album: track.album || '',
        artwork: cv ? [{ src: cv, sizes: '512x512' }] : [],
      });
    }
    getPlatform().syncNowPlaying?.({
      title: track.title,
      artist: track.artist || 'Desconocido',
      album: track.album || '',
      coverUrl: cv,
      playing: true,
      durationSec: track.durationSec || 0,
      positionSec: 0,
    });
  },

  togglePlay: () => {
    const { currentId, tracks } = get();
    if (!currentId && tracks.length) {
      get().playTrack(tracks[0].id, tracks.map((t) => t.id));
      return;
    }
    if (au.paused) void au.play().catch(() => {});
    else au.pause();
  },

  next: () => {
    const { queue, currentId, shuffle, repeat, tracks } = get();
    const list = queue.length ? queue : tracks.map((t) => t.id);
    if (!list.length) return;
    if (repeat === 'one' && currentId) {
      au.currentTime = 0;
      void au.play().catch(() => {});
      return;
    }
    if (shuffle && list.length > 1) {
      const pool = list.filter((x) => x !== currentId);
      const pick = pool[(Math.random() * pool.length) | 0];
      get().playTrack(pick, list);
      return;
    }
    const idx = currentId ? list.indexOf(currentId) : -1;
    const nxt = idx + 1;
    if (nxt >= list.length) {
      if (repeat === 'all') get().playTrack(list[0], list);
      else au.pause();
    } else {
      get().playTrack(list[nxt], list);
    }
  },

  prev: () => {
    if (au.currentTime > 4) {
      au.currentTime = 0;
      return;
    }
    const { queue, currentId, tracks } = get();
    const list = queue.length ? queue : tracks.map((t) => t.id);
    if (!list.length) return;
    const idx = currentId ? list.indexOf(currentId) : 0;
    const prevIdx = (idx - 1 + list.length) % list.length;
    get().playTrack(list[prevIdx], list);
  },

  seek: (sec) => {
    if (!isFinite(sec)) return;
    au.currentTime = Math.max(0, Math.min(au.duration || sec, sec));
    set({ currentTime: au.currentTime });
  },

  setShuffle: (shuffle) => set({ shuffle }),
  cycleRepeat: () => set((s) => ({ repeat: s.repeat === 'off' ? 'all' : s.repeat === 'all' ? 'one' : 'off' })),
  setPlaybackRate: (playbackRate) => {
    au.playbackRate = playbackRate;
    set({ playbackRate });
  },

  enqueue: (id, nextUp = false) => {
    set((s) => {
      const filtered = s.queue.filter((x) => x !== id);
      if (!nextUp) return { queue: [...filtered, id] };
      const idx = s.currentId ? filtered.indexOf(s.currentId) : -1;
      filtered.splice(idx + 1, 0, id);
      return { queue: filtered };
    });
    get().toast(nextUp ? 'Añadida a continuación' : 'Añadida a la cola', 'ok');
  },

  removeFromQueue: (idx) => set((s) => ({ queue: s.queue.filter((_, i) => i !== idx) })),

  toggleFavorite: async (id) => {
    if (id.startsWith('local:')) {
      get().toast('Las favoritas persistentes requieren canciones del core', 'info');
      return;
    }
    const isFav = get().favorites.includes(id);
    const next = !isFav;
    set((s) => ({ favorites: next ? [id, ...s.favorites] : s.favorites.filter((x) => x !== id) }));
    try {
      await api.setFavorite(id, next);
    } catch {
      set((s) => ({ favorites: isFav ? [id, ...s.favorites] : s.favorites.filter((x) => x !== id) }));
      get().toast('Inicia sesión para guardar favoritos', 'err');
    }
  },

  createPlaylist: async (name, trackIds = []) => {
    try {
      const pl = await api.savePlaylist({ name, trackIds });
      set((s) => ({ playlists: [pl, ...s.playlists] }));
      get().toast(`Playlist «${name}» creada`, 'ok');
    } catch (e) {
      get().toast(e instanceof Error ? e.message : 'No se pudo crear la playlist', 'err');
    }
  },

  addToPlaylist: async (playlistId, trackId) => {
    const pl = get().playlists.find((p) => p.id === playlistId);
    if (!pl) return;
    if (pl.trackIds.includes(trackId)) {
      get().toast('Ya estaba en esa playlist', 'info');
      return;
    }
    try {
      const saved = await api.savePlaylist({ id: pl.id, name: pl.name, trackIds: [...pl.trackIds, trackId] });
      set((s) => ({ playlists: s.playlists.map((x) => (x.id === saved.id ? saved : x)) }));
      get().toast(`Añadida a «${pl.name}»`, 'ok');
    } catch (e) {
      get().toast(e instanceof Error ? e.message : 'No se pudo actualizar', 'err');
    }
  },

  deletePlaylist: async (playlistId) => {
    try {
      await api.deletePlaylist(playlistId);
      set((s) => ({
        playlists: s.playlists.filter((p) => p.id !== playlistId),
        activePlaylistId: s.activePlaylistId === playlistId ? null : s.activePlaylistId,
      }));
      get().toast('Playlist eliminada', 'ok');
    } catch (e) {
      get().toast(e instanceof Error ? e.message : 'No se pudo eliminar', 'err');
    }
  },
}));

au.addEventListener('play', () => useStore.setState({ playing: true }));
au.addEventListener('pause', () => useStore.setState({ playing: false }));
au.addEventListener('timeupdate', () => useStore.setState({ currentTime: au.currentTime || 0 }));
au.addEventListener('loadedmetadata', () => useStore.setState({ duration: au.duration || 0 }));
au.addEventListener('ended', () => useStore.getState().next());

if ('mediaSession' in navigator) {
  navigator.mediaSession.setActionHandler('play', () => useStore.getState().togglePlay());
  navigator.mediaSession.setActionHandler('pause', () => useStore.getState().togglePlay());
  navigator.mediaSession.setActionHandler('nexttrack', () => useStore.getState().next());
  navigator.mediaSession.setActionHandler('previoustrack', () => useStore.getState().prev());
}

let sseSource: EventSource | null = null;
function connectSse(): void {
  if (sseSource) sseSource.close();
  const base = getPlatform().apiBase;
  sseSource = new EventSource(`${base}/events`, { withCredentials: true });
  sseSource.onmessage = (ev) => {
    try {
      const msg = JSON.parse(ev.data) as { type: string; data: unknown };
      if (msg.type === 'library_updated') {
        void useStore.getState().refreshLibrary();
      } else if (msg.type === 'job_updated') {
        useStore.getState().upsertJob(msg.data as JobDto);
      }
    } catch {
      // ignorar
    }
  };
  sseSource.onerror = () => {};
}

export function fmtTime(sec: number | null | undefined): string {
  if (!sec || !isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}
