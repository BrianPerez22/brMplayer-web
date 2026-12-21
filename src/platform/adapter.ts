/**
 * PlatformAdapter desacopla la UI única (brMplayer-web en Next.js) del entorno nativo de Arch Linux (brMplayer-linux).
 * En web funciona sin bridge; en desktop (Tauri v2) el shell inyecta `window.__BRM_PLATFORM__`.
 */
export interface PlatformAdapter {
  profile: 'web' | 'desktop-local';
  apiBase: string;
  pickFolder?: () => Promise<string | null>;
  notify?: (title: string, body: string) => void;
  getSystemPalette?: () => Promise<{ primary: string; secondary?: string } | null>;
  syncNowPlaying?: (meta: {
    title: string;
    artist: string;
    album: string;
    coverUrl: string | null;
    playing: boolean;
    durationSec: number;
    positionSec: number;
  }) => void;
}

declare global {
  interface Window {
    __BRM_PLATFORM__?: Partial<PlatformAdapter>;
  }
}

export function getPlatform(): PlatformAdapter {
  const injected = typeof window !== 'undefined' ? window.__BRM_PLATFORM__ || {} : {};
  const envProfile =
    process.env.NEXT_PUBLIC_BRM_PROFILE === 'desktop-local' ? 'desktop-local' : 'web';
  const profile = injected.profile || envProfile;
  const envBase = process.env.NEXT_PUBLIC_API_BASE || '';
  const apiBase =
    injected.apiBase ||
    envBase ||
    (profile === 'desktop-local' ? 'http://127.0.0.1:3010/api/v1' : '/api/v1');
  return {
    profile,
    apiBase: apiBase.replace(/\/$/, ''),
    pickFolder: injected.pickFolder,
    notify: injected.notify,
    getSystemPalette: injected.getSystemPalette,
    syncNowPlaying: injected.syncNowPlaying,
  };
}
