export type ProviderId = 'youtube' | 'youtube-music' | 'soundcloud' | 'bandcamp';
export type LinkKind = 'track' | 'album' | 'playlist' | 'radio';
export type JobState =
  | 'pending'
  | 'queued'
  | 'downloading'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'needs_decision'
  | 'ready';
export type JobTarget = 'server' | 'device';
export type NavView =
  | 'home'
  | 'library'
  | 'favorites'
  | 'playlists'
  | 'queue'
  | 'downloads'
  | 'rooms'
  | 'settings';
export type ThemeMode = 'auto' | 'dark' | 'light';
export type RepeatMode = 'off' | 'all' | 'one';

export interface Capabilities {
  version: string;
  mode: 'local' | 'server';
  modeReason: string;
  authRequired: boolean;
  deviceDownloads: boolean;
  localFoldersEditable: boolean;
  roomsEnabled: boolean;
  downloaderEnabled: boolean;
  providers: ProviderId[];
}

export interface Track {
  id: string;
  folderId: string;
  path: string;
  filename: string;
  title: string;
  artist: string;
  album: string;
  trackNo: number | null;
  discNo: number | null;
  year: number | null;
  durationSec: number | null;
  bitrateKbps: number | null;
  sampleRate: number | null;
  format: string;
  size: number;
  mtimeMs: number;
  hasCover: boolean;
  coverHash: string | null;
  /** Presente cuando el archivo se importó directo en el navegador (MP3/audio local sin servidor). */
  blobUrl?: string;
  localCoverUrl?: string;
  isLocalImport?: boolean;
}

export interface Playlist {
  id: string;
  name: string;
  trackIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface Folder {
  id: string;
  path: string;
  label: string;
  enabled: boolean;
  addedAt: number;
}

export interface TrackStat {
  trackId: string;
  plays: number;
  lastPlayedAt: number | null;
}

export interface JobProgress {
  percent: number | null;
  stage: 'waiting' | 'downloading' | 'converting' | 'publishing' | null;
}

export interface JobCollision {
  type: 'exact_name' | 'similar_name' | 'same_content';
  name: string;
}

export interface JobDto {
  id: string;
  provider: ProviderId;
  sourceKind: LinkKind;
  displayUrl: string;
  title: string | null;
  artist: string | null;
  durationSec: number | null;
  state: JobState;
  createdAt: number;
  startedAt: number | null;
  finishedAt: number | null;
  progress: JobProgress;
  resultName: string | null;
  error: { code: string; message: string } | null;
  group: { id: string; title: string | null; position: number; size: number } | null;
  collisions: JobCollision[];
  resolution: 'skipped' | 'kept_both' | null;
  target: JobTarget;
  expiresAt: number | null;
  downloadUrl?: string;
}

export interface AnalysisEntry {
  id: string;
  title: string;
  artist: string | null;
  durationSec: number | null;
  selectedByDefault: boolean;
}

export interface AnalysisDto {
  analysisId: string;
  provider: ProviderId;
  kind: LinkKind;
  displayUrl: string;
  title: string | null;
  entries: AnalysisEntry[];
  truncated: boolean;
  requiresRadioAck: boolean;
  warnings: string[];
  related: { kind: LinkKind; label: string } | null;
}

export interface ToolsStatus {
  ytdlp: string | null;
  ffmpeg: string | null;
  deno: string | null;
  ready: boolean;
}

export interface RoomMember {
  id: string;
  name: string;
  host: boolean;
}

export interface RoomPlaybackState {
  trackId: string | null;
  positionSec: number;
  playing: boolean;
  startAtMs: number;
  queue: string[];
  look: unknown;
  updatedAtMs: number;
}
