import { create } from 'zustand';
import { au } from '../audio/element';
import { api, coverUrl, streamUrl } from '../lib/api';
import { applyCoverPalette } from '../fx/accent';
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

interface AppStore {
  capabilities: Capabilities | null;
  authenticated: boolean;
  authModalOpen: boolean;
  loading: boolean;
  offlineError: string | null;

  view: NavView;
  activePlaylistId: string | null;
  search: string;
  fsOpen: boolean;
  eqOpen: boolean;
  launcherOpen: boolean;
  theme: ThemeMode;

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
  setAuthModalOpen: (v: boolean) => void;
  toast: (text: string, tone?: 'ok' | 'err' | 'info') => void;

  bootstrap: () => Promise<void>;
  refreshLibrary: () => Promise<void>;
  refreshDownloader: () => Promise<void>;
  upsertJob: (job: JobDto) => void;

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
let toastSeq = 1;

function applyThemeAttr(theme: ThemeMode): void {
  const root = document.documentElement;
  if (theme === 'auto') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', theme);
}

const savedTheme = (localStorage.getItem(LS_THEME) as ThemeMode) || 'dark';
applyThemeAttr(savedTheme);

export const useStore = create<AppStore>((set, get) => ({
  capabilities: null,
  authenticated: true,
  authModalOpen: false,
  loading: true,
  offlineError: null,

  view: 'home',
  activePlaylistId: null,
  search: '',
  fsOpen: false,
  eqOpen: false,
  launcherOpen: false,
  theme: savedTheme,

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

  toast: (text, tone = 'info') => {
    const id = toastSeq++;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, tone }] }));
    window.setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3200);
  },

  bootstrap: async () => {
    set({ loading: true, offlineError: null });
    try {
      const caps = await api.capabilities();
      const sess = await api.session().catch(() => ({ authenticated: !caps.authRequired }));
      set({ capabilities: caps, authenticated: sess.authenticated });
      await get().refreshLibrary();
      if (caps.localFoldersEditable) {
        api.folders().then((folders) => set({ folders })).catch(() => {});
      }
      await get().refreshDownloader();
      connectSse();
    } catch (e) {
      set({ offlineError: e instanceof Error ? e.message : 'No se pudo conectar con brMplayer.' });
    } finally {
      set({ loading: false });
    }
  },

  refreshLibrary: async () => {
    const [tracks, favorites, playlists, statsArr] = await Promise.all([
      api.tracks(),
      api.favorites().catch(() => []),
      api.playlists().catch(() => []),
      api.stats().catch(() => []),
    ]);
    const stats: Record<string, TrackStat> = {};
    statsArr.forEach((s) => { stats[s.trackId] = s; });
    set({ tracks, favorites, playlists, stats });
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
    au.src = streamUrl(id);
    au.playbackRate = state.playbackRate;
    void au.play().catch(() => {});
    api.recordPlay(id).then((st) => {
      set((s) => ({ stats: { ...s.stats, [id]: st } }));
    }).catch(() => {});
    const cv = track.hasCover ? coverUrl(id) : null;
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

/* Wiring del <audio> único hacia el store */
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
  sseSource.onerror = () => {
    // EventSource reconecta automáticamente
  };
}

export function fmtTime(sec: number | null | undefined): string {
  if (!sec || !isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}
