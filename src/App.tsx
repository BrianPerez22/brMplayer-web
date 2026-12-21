import { useEffect } from 'react';
import { initAccent, orbHold, rgbStop, tapBall } from './fx/accent';
import { initIdleFx } from './fx/idle';
import { getPlatform } from './platform/adapter';
import { applySystemPalette } from './fx/accent';
import { useStore } from './store/useStore';
import type { NavView } from './types';
import { vz } from './visualizer/vz';
import { AuthModal } from './components/AuthModal';
import { EqualizerModal } from './components/EqualizerModal';
import { FullScreen } from './components/FullScreen';
import { Icon, type IconName } from './components/Icon';
import { Orb } from './components/Orb';
import { PlayerBar } from './components/PlayerBar';
import { QuickLauncher } from './components/QuickLauncher';
import { DownloadsView } from './views/DownloadsView';
import { LibraryView } from './views/LibraryView';
import { RoomsView } from './views/RoomsView';
import { SettingsView } from './views/SettingsView';

const NAV: Array<{ id: NavView; label: string; icon: IconName }> = [
  { id: 'home', label: 'Inicio', icon: 'home' },
  { id: 'library', label: 'Biblioteca', icon: 'library' },
  { id: 'favorites', label: 'Favoritas', icon: 'heart' },
  { id: 'playlists', label: 'Playlists', icon: 'list' },
  { id: 'queue', label: 'Cola', icon: 'queue' },
  { id: 'downloads', label: 'Descargas', icon: 'download' },
  { id: 'rooms', label: 'Salas', icon: 'users' },
  { id: 'settings', label: 'Ajustes', icon: 'sliders' },
];

export default function App() {
  const bootstrap = useStore((s) => s.bootstrap);
  const view = useStore((s) => s.view);
  const setView = useStore((s) => s.setView);
  const search = useStore((s) => s.search);
  const setSearch = useStore((s) => s.setSearch);
  const caps = useStore((s) => s.capabilities);
  const loading = useStore((s) => s.loading);
  const offlineError = useStore((s) => s.offlineError);
  const jobsCount = useStore((s) => s.jobs.length);
  const toasts = useStore((s) => s.toasts);
  const setLauncherOpen = useStore((s) => s.setLauncherOpen);
  const setFsOpen = useStore((s) => s.setFsOpen);
  const setEqOpen = useStore((s) => s.setEqOpen);
  const theme = useStore((s) => s.theme);
  const setTheme = useStore((s) => s.setTheme);

  useEffect(() => {
    initAccent();
    initIdleFx();
    getPlatform()
      .getSystemPalette?.()
      .then((pal) => {
        if (pal?.primary) applySystemPalette(pal.primary, pal.secondary);
      })
      .catch(() => {});
    void bootstrap();
  }, [bootstrap]);

  // Atajos globales de teclado (brplayer + launcher Caelestia Ctrl+K)
  useEffect(() => {
    let spaceTimer = 0;
    let spaceRgb = false;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setLauncherOpen(!useStore.getState().launcherOpen);
        return;
      }
      if (e.key === 'Escape') {
        setLauncherOpen(false);
        setEqOpen(false);
        setFsOpen(false);
        return;
      }
      if (typing) return;

      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        spaceRgb = false;
        spaceTimer = window.setTimeout(() => {
          spaceRgb = true;
          orbHold.down();
        }, 280);
      } else if (e.key === 'ArrowRight') {
        vz.step(1);
      } else if (e.key === 'ArrowLeft') {
        vz.step(-1);
      } else if (e.key.toLowerCase() === 'f') {
        setFsOpen(!useStore.getState().fsOpen);
      } else if (e.key.toLowerCase() === 'v') {
        setFsOpen(true);
        vz.step(1);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      clearTimeout(spaceTimer);
      if (spaceRgb) {
        rgbStop(true);
        spaceRgb = false;
      } else {
        const target = e.target as HTMLElement | null;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
        useStore.getState().togglePlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [setEqOpen, setFsOpen, setLauncherOpen]);

  return (
    <div className="min-h-[100dvh] pb-32 lg:flex lg:gap-4 lg:p-4 lg:pb-28">
      {/* Sidebar flotante estilo Caelestia */}
      <aside
        id="brm-sidebar"
        className="glass hidden h-[calc(100dvh-8.5rem)] w-64 shrink-0 flex-col rounded-[2rem] p-4 lg:sticky lg:top-4 lg:flex"
      >
        <div className="mb-5 flex items-center gap-3 px-2">
          <button
            type="button"
            onClick={tapBall}
            className="squish h-10 w-10 rounded-2xl shadow-lg"
            style={{ background: 'linear-gradient(135deg, var(--acc), var(--sec))' }}
            aria-label="Cambiar acento"
          />
          <div>
            <div className="text-lg font-extrabold leading-tight tracking-tight">brMplayer</div>
            <div className="flex items-center gap-1.5 text-[11px] text-mut">
              <span className={`h-2 w-2 rounded-full ${offlineError ? 'bg-warn' : 'bg-ok'}`} />
              {caps ? (caps.mode === 'local' ? 'Local' : 'Servidor') : 'Conectando…'}
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto">
          {NAV.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`squish flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold ${
                  active
                    ? 'bg-acc-soft text-acc'
                    : 'text-mut hover:bg-container-high/70 hover:text-fg'
                }`}
              >
                <Icon name={item.icon} size={18} />
                <span className="flex-1 text-left">{item.label}</span>
                {item.id === 'downloads' && jobsCount > 0 && (
                  <span className="rounded-full bg-acc px-2 py-0.5 font-mono text-[10px] font-bold text-on-acc">
                    {jobsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-3 space-y-2.5 border-t border-white/10 pt-3">
          <Orb />
          <div className="flex items-center justify-between px-1 text-[11px] text-mut">
            <button
              type="button"
              onClick={() => setLauncherOpen(true)}
              className="squish inline-flex items-center gap-1.5 rounded-full bg-container-high px-2.5 py-1 font-mono hover:text-fg"
            >
              Ctrl+K
            </button>
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="squish rounded-full bg-container-high p-1.5 hover:text-acc"
              aria-label="Cambiar tema"
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={14} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main id="brm-main" className="min-w-0 flex-1 px-4 pt-4 lg:px-2 lg:pt-0">
        {/* Top pill bar */}
        <header id="brm-topbar" className="mb-5 flex items-center gap-3">
          <div className="glass flex h-12 flex-1 items-center gap-2.5 rounded-full px-4">
            <Icon name="search" size={18} className="text-mut" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar canciones, artistas o álbumes…"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-mut"
            />
            {search && (
              <button type="button" onClick={() => setSearch('')} className="text-mut hover:text-fg">
                <Icon name="close" size={16} />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="glass squish rounded-full p-3 text-mut hover:text-acc lg:hidden"
            aria-label="Tema"
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
          </button>
        </header>

        {/* Mobile nav pills */}
        <nav className="mb-5 flex gap-1.5 overflow-x-auto pb-1 lg:hidden">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`squish inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold ${
                view === item.id ? 'bg-acc text-on-acc' : 'glass text-mut'
              }`}
            >
              <Icon name={item.icon} size={15} />
              {item.label}
            </button>
          ))}
        </nav>

        {offlineError && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-warn/30 bg-warn/10 px-5 py-3.5 text-sm text-warn">
            <span>No se pudo conectar con <b>brMplayer</b>: {offlineError}</span>
            <button
              type="button"
              onClick={() => void bootstrap()}
              className="squish rounded-full bg-warn/20 px-3.5 py-1 text-xs font-bold"
            >
              Reintentar
            </button>
          </div>
        )}

        {loading ? (
          <div className="glass flex items-center justify-center rounded-[2rem] py-20 text-sm text-mut">
            Conectando con brMplayer…
          </div>
        ) : view === 'downloads' ? (
          <DownloadsView />
        ) : view === 'rooms' ? (
          <RoomsView />
        ) : view === 'settings' ? (
          <SettingsView />
        ) : (
          <LibraryView />
        )}
      </main>

      {/* Toasts */}
      <div className="pointer-events-none fixed right-4 top-4 z-[70] flex flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="modal-card glass-strong inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold shadow-xl"
          >
            <Icon
              name={t.tone === 'ok' ? 'check' : t.tone === 'err' ? 'alert' : 'sparkle'}
              size={14}
              className={t.tone === 'ok' ? 'text-ok' : t.tone === 'err' ? 'text-err' : 'text-acc'}
            />
            {t.text}
          </div>
        ))}
      </div>

      <PlayerBar />
      <FullScreen />
      <EqualizerModal />
      <QuickLauncher />
      <AuthModal />
    </div>
  );
}
