import { getPlatform } from '../platform/adapter';
import type {
  AnalysisDto,
  Capabilities,
  Folder,
  JobDto,
  JobTarget,
  Playlist,
  ToolsStatus,
  Track,
  TrackStat,
} from '../types';

const LS_CLIENT = 'brm.deviceClientId';

export function getClientId(): string {
  let id = localStorage.getItem(LS_CLIENT);
  if (!id || !/^[0-9a-f]{32}$/.test(id)) {
    const arr = crypto.getRandomValues(new Uint8Array(16));
    id = Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(LS_CLIENT, id);
  }
  return id;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

async function req<T>(path: string, init: RequestInit = {}, extraHeaders: Record<string, string> = {}): Promise<T> {
  const base = getPlatform().apiBase;
  const headers: Record<string, string> = {
    ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    ...extraHeaders,
    ...((init.headers as Record<string, string>) || {}),
  };
  const res = await fetch(`${base}${path}`, {
    ...init,
    credentials: 'include',
    headers,
  });
  if (!res.ok) {
    let code = `http_${res.status}`;
    let msg = `Error HTTP ${res.status}`;
    try {
      const body = await res.json();
      if (body?.error?.code) code = body.error.code;
      if (body?.error?.message) msg = body.error.message;
    } catch {
      // keep default
    }
    throw new ApiError(res.status, code, msg);
  }
  return res.json() as Promise<T>;
}

export const streamUrl = (trackId: string): string => `${getPlatform().apiBase}/stream/${encodeURIComponent(trackId)}`;
export const coverUrl = (trackId: string): string => `${getPlatform().apiBase}/cover/${encodeURIComponent(trackId)}`;
export const trackCoverUrl = (track: Track) =>
  track.localCoverUrl ?? (track.hasCover && !track.isLocalImport ? coverUrl(track.id) : null);

export const wsRoomsUrl = (): string => {
  const base = getPlatform().apiBase;
  if (base.startsWith('http://') || base.startsWith('https://')) {
    return `${base.replace(/^http/, 'ws')}/rooms/ws`;
  }
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${location.host}${base}/rooms/ws`;
};

export const api = {
  capabilities: () => req<Capabilities>('/capabilities'),
  session: () => req<{ authenticated: boolean; authRequired: boolean; mode: string }>('/auth/session'),
  login: (username: string, password: string) =>
    req<{ authenticated: boolean }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  logout: () => req<{ authenticated: boolean }>('/auth/logout', { method: 'POST' }),

  trash: () => req<{ id: string; track: Track; deletedAtMs: number }[]>('/trash'),
  restoreTrack: (id: string) => req<{ ok: boolean }>(`/trash/${encodeURIComponent(id)}/restore`, { method: 'POST' }),
  renameTrack: (id: string, title: string) => req<{ ok: boolean }>(`/tracks/${encodeURIComponent(id)}`, {
    method: 'PATCH', body: JSON.stringify({ title }),
  }),
  deleteTrack: (id: string) => req<{ ok: boolean }>(`/tracks/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  tracks: (q?: string) => req<Track[]>(`/tracks${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  scanLibrary: () => req<{ ok: boolean; total: number }>('/library/scan', { method: 'POST' }),

  folders: () => req<Folder[]>('/folders'),
  addFolder: (path: string, label?: string) =>
    req<{ folder: Folder; total: number }>('/folders', { method: 'POST', body: JSON.stringify({ path, label }) }),
  removeFolder: (id: string) => req<{ ok: boolean }>(`/folders/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  playlists: () => req<Playlist[]>('/playlists'),
  savePlaylist: (p: { id?: string; name: string; trackIds: string[] }) =>
    req<Playlist>('/playlists', { method: 'POST', body: JSON.stringify(p) }),
  deletePlaylist: (id: string) => req<{ ok: boolean }>(`/playlists/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  favorites: () => req<string[]>('/favorites'),
  setFavorite: (trackId: string, favorite: boolean) =>
    req<{ ok: boolean }>('/favorites', { method: 'POST', body: JSON.stringify({ trackId, favorite }) }),

  stats: () => req<TrackStat[]>('/stats'),
  recordPlay: (trackId: string) =>
    req<TrackStat>(`/stats/${encodeURIComponent(trackId)}/play`, { method: 'POST' }),

  async downloadTracks(ids: string[], filename = 'brmplayer-seleccion.zip'): Promise<void> {
    const base = getPlatform().apiBase;
    const res = await fetch(`${base}/download`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids }),
    });
    if (!res.ok) throw new ApiError(res.status, 'download_failed', 'No se pudo descargar.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  },

  /* Downloader */
  dlStatus: () => req<{ ok: boolean; tools: ToolsStatus; queueLength: number }>('/downloader/status'),
  dlAnalyze: (target: JobTarget, url?: string, relatedTo?: string) => {
    const prefix = target === 'device' ? '/downloader/device' : '/downloader';
    const headers: Record<string, string> = target === 'device' ? { 'X-Brdl-Client': getClientId() } : {};
    return req<AnalysisDto>(`${prefix}/analyze`, {
      method: 'POST',
      body: JSON.stringify(relatedTo ? { relatedTo } : { url }),
    }, headers);
  },
  dlCreateJobs: (target: JobTarget, analysisId: string, entryIds: string[], acknowledgeRadio = false) => {
    const prefix = target === 'device' ? '/downloader/device' : '/downloader';
    const headers: Record<string, string> = target === 'device' ? { 'X-Brdl-Client': getClientId() } : {};
    return req<{ jobs: JobDto[] }>(`${prefix}/jobs`, {
      method: 'POST',
      body: JSON.stringify({ analysisId, entryIds, acknowledgeRadio }),
    }, headers);
  },
  dlQueue: (target: JobTarget) => {
    const prefix = target === 'device' ? '/downloader/device' : '/downloader';
    const headers: Record<string, string> = target === 'device' ? { 'X-Brdl-Client': getClientId() } : {};
    return req<{ jobs: JobDto[] }>(`${prefix}/queue`, {}, headers);
  },
  dlHistory: (target: JobTarget, limit = 50) => {
    const prefix = target === 'device' ? '/downloader/device' : '/downloader';
    const headers: Record<string, string> = target === 'device' ? { 'X-Brdl-Client': getClientId() } : {};
    return req<{ jobs: JobDto[] }>(`${prefix}/history?limit=${limit}`, {}, headers);
  },
  dlCancel: (target: JobTarget, id: string) => {
    const prefix = target === 'device' ? '/downloader/device' : '/downloader';
    const headers: Record<string, string> = target === 'device' ? { 'X-Brdl-Client': getClientId() } : {};
    return req<{ ok: boolean }>(`${prefix}/jobs/${encodeURIComponent(id)}`, { method: 'DELETE' }, headers);
  },
  dlDecision: (id: string, action: 'skip' | 'keep_both') =>
    req<JobDto>(`/downloader/jobs/${encodeURIComponent(id)}/decision`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),
};
