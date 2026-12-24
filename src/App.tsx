'use client';

import { useEffect, useRef, useState } from 'react';
import { applySystemPalette, initAccent, orbHold, rgbStop, tapBall } from './fx/accent';
import { initIdleFx } from './fx/idle';
import { getPlatform } from './platform/adapter';
import { useStore } from './store/useStore';
import type { NavView } from './types';
import { vz } from './visualizer/vz';
import { AuthModal } from './components/AuthModal';
import { EqualizerModal } from './components/EqualizerModal';
import { FullScreen } from './components/FullScreen';
import { Icon, type IconName } from './components/Icon';
import { CircleBackdrop, Orb, Pearl } from './components/Orb';
import { PlayerBar } from './components/PlayerBar';
import { QuickLauncher } from './components/QuickLauncher';
import { DownloadsView } from './views/DownloadsView';
import { LibraryView } from './views/LibraryView';
import { RoomsView } from './views/RoomsView';
import { SettingsView } from './views/SettingsView';

const SIDE_NAV: Array<{ id: NavView; label: string; icon: IconName }> = [
  { id: 'home', label: 'Inicio', icon: 'home' },
  { id: 'library', label: 'Biblioteca', icon: 'library' },
  { id: 'favorites', label: 'Favoritas', icon: 'heart' },
  { id: 'playlists', label: 'Playlists', icon: 'list' },
  { id: 'queue', label: 'Cola', icon: 'queue' },
  { id: 'downloads', label: 'Descargas', icon: 'download' },
  { id: 'rooms', label: 'Salas', icon: 'users' },
  { id: 'settings', label: 'Ajustes', icon: 'sliders' },
];

const MOBILE_DOCK: Array<{ id: NavView; label: string; icon: IconName }> = [
  { id: 'home', label: 'Inicio', icon: 'home' },
  { id: 'library', label: 'Música', icon: 'library' },
  { id: 'downloads', label: 'Bajar', icon: 'download' },
  { id: 'rooms', label: 'Salas', icon: 'users' },
  { id: 'settings', label: 'Ajustes', icon: 'sliders' },
];

export default function App() {
  const bootstrap = useStore((s) => s.bootstrap);
  const view = useStore((s) => s.view);
  useEffect(() => {
    document.getElementById('brm-main')?.scrollTo(0, 0);
  }, [view]);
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
  const motionEnabled = useStore((s) => s.motionEnabled);
  const setMotionEnabled = useStore((s) => s.setMotionEnabled);
  const importLocalFiles = useStore((s) => s.importLocalFiles);

  const quickFileRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    initAccent();
    initIdleFx();
    getPlatform()
      .getSystemPalette?.()
      .then((pal) => {
        if (pal?.primary) applySystemPalette(pal.primary, pal.secondary);
      })
      .catch(() => {});
    // El worker se genera en postbuild y no existe durante next dev.
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator && location.protocol !== 'file:') {
      navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
        .then(() => navigator.serviceWorker.ready)
        .then(() => useStore.setState({ cacheReady: true }))
        .catch(() => useStore.getState().toast('No se pudo preparar la app sin conexión', 'err'));
    }
    void bootstrap();
    const disconnected = () => useStore.getState().goOffline();
    window.addEventListener('offline', disconnected);
    return () => window.removeEventListener('offline', disconnected);
  }, [bootstrap]);

  // Atajos globales de teclado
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
      if (typing || (e.code === 'Space' && target?.closest('button'))) return;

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
        if (target?.closest('button')) return;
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

  // Drag & Drop de MP3 / audio en cualquier lugar de la ventana
  useEffect(() => {
    let depth = 0;
    const onDragEnter = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      depth++;
      setDragging(true);
    };
    const onDragOver = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
    };
    const onDragLeave = () => {
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      depth = 0;
      setDragging(false);
      if (e.dataTransfer?.files?.length) {
        void importLocalFiles(e.dataTransfer.files, true);
      }
    };
    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [importLocalFiles]);

  return (
    <div className="app-shell lg:min-h-[100dvh] lg:flex lg:gap-4 lg:p-4 lg:pb-28">
      <CircleBackdrop />
      <input
        ref={quickFileRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.flac,.m4a,.wav,.ogg,.opus,.aac"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) void importLocalFiles(e.target.files, true);
          e.target.value = '';
        }}
      />

      {/* Overlay de Drag & Drop */}
      {dragging && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-surface/70 p-6 backdrop-blur-xl">
          <div className="hero-gradient flex flex-col items-center gap-3 rounded-[2.5rem] px-10 py-12 text-center">
            <Pearl size={64} />
            <div className="text-xl font-extrabold">Suelta tus pistas aquí</div>
            <div className="text-sm text-mut">MP3, FLAC, M4A, WAV, OGG u Opus — se reproducen al instante.</div>
          </div>
        </div>
      )}

      {/* Sidebar flotante escritorio */}
      <aside
        id="brm-sidebar"
        className="glass hidden h-[calc(100dvh-8.5rem)] w-64 shrink-0 flex-col rounded-[2rem] p-4 lg:sticky lg:top-4 lg:flex"
      >
        <div className="mb-5 flex items-center gap-3 px-1.5">
          <button
            type="button"
            onClick={tapBall}
            className="squish flex h-11 w-11 items-center justify-center rounded-2xl text-acc"
            aria-label="Cambiar el color de brMplayer"
          >
            <Pearl size={42} />
          </button>
          <div>
            <div className="text-lg font-extrabold leading-tight tracking-tight">brMplayer</div>
            <div className="flex items-center gap-1.5 text-[11px] text-mut">
              <span className={`h-2 w-2 rounded-full ${offlineError ? 'bg-warn' : 'bg-ok'}`} />
              {offlineError ? 'Sin conexión' : caps ? (caps.mode === 'local' ? 'Local' : 'Servidor') : 'Navegador'}
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto">
          {SIDE_NAV.map((item) => {
            const active = view === item.id;
            return (
              <button
                aria-current={active ? 'page' : undefined}
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`squish flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold ${
                  active ? 'bg-acc-soft text-acc' : 'text-mut hover:bg-container-high/65 hover:text-fg'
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
          <button
            type="button"
            onClick={() => quickFileRef.current?.click()}
            className="squish flex w-full items-center justify-center gap-2 rounded-full bg-acc-soft py-2 text-xs font-bold text-acc hover:bg-acc hover:text-on-acc"
          >
            <Icon name="fileAudio" size={15} /> Abrir MP3 local
          </button>
          <Orb />
          <div className="flex items-center justify-between px-1 text-[11px] text-mut">
            <button
              type="button"
              onClick={() => setLauncherOpen(true)}
              className="squish rounded-full bg-container-high px-2.5 py-1 font-mono hover:text-fg"
            >
              Ctrl+K
            </button>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMotionEnabled(!motionEnabled)}
                className={`squish rounded-full p-1.5 ${motionEnabled ? 'bg-container-high text-mut hover:text-acc' : 'bg-acc text-on-acc'}`}
                title={motionEnabled ? 'Quitar animaciones' : 'Activar animaciones'}
                aria-label="Alternar animaciones"
              >
                <Icon name={motionEnabled ? 'zap' : 'zapOff'} size={14} />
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
        </div>
      </aside>

      {/* Main Content */}
      <main id="brm-main" className="min-w-0 flex-1 px-3 pt-3 sm:px-4 sm:pt-4 lg:px-2 lg:pt-0">
        {/* Top bar adaptativa */}
        <header id="brm-topbar" className="mb-4 flex items-center gap-2 sm:mb-5 sm:gap-3">
          <button
            type="button"
            onClick={tapBall}
            className="squish flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-acc lg:hidden"
            aria-label="Cambiar el color de brMplayer"
          >
            <Pearl size={39} />
          </button>
          <div className="glass flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full px-3.5 sm:h-12 sm:px-4">
            <Icon name="search" size={17} className="shrink-0 text-mut" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Buscar música"
              placeholder="Buscar música…"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-mut"
            />
            {!search && (
              <button type="button" className="squish hidden shrink-0 bg-container-high px-3 py-1.5 text-xs font-medium text-mut hover:text-fg md:block" onClick={() => setLauncherOpen(true)}>
                Accesos rápidos · Ctrl K
              </button>
            )}
            {search && (
              <button type="button" aria-label="Borrar búsqueda" onClick={() => setSearch('')} className="text-mut hover:text-fg">
                <Icon name="close" size={15} />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => quickFileRef.current?.click()}
            className="glass squish inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-bold text-acc lg:hidden"
            title="Añadir MP3"
            aria-label="Añadir MP3"
          >
            <Icon name="fileAudio" size={17} />
          </button>
          <button
            type="button"
            onClick={() => setMotionEnabled(!motionEnabled)}
            className={`squish flex h-11 w-11 shrink-0 items-center justify-center rounded-full lg:hidden ${
              motionEnabled ? 'glass text-mut' : 'bg-acc text-on-acc'
            }`}
            title={motionEnabled ? 'Quitar animaciones' : 'Activar animaciones'}
            aria-label="Alternar animaciones"
          >
            <Icon name={motionEnabled ? 'zap' : 'zapOff'} size={17} />
          </button>
          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="glass squish flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-mut hover:text-acc lg:hidden"
            aria-label="Cambiar tema"
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={17} />
          </button>
        </header>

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

      <PlayerBar />
      {/* Bottom Dock exclusivo para pantallas verticales / móvil */}
      <nav
        aria-label="Navegación principal"
        className="glass-strong shrink-0 grid grid-cols-5 border-x-0 border-b-0 px-1 pb-[calc(0.45rem+var(--safe-bottom))] pt-1.5 lg:hidden"
      >
        {MOBILE_DOCK.map((item) => {
          const active =
            view === item.id ||
            (item.id === 'library' && (view === 'favorites' || view === 'playlists' || view === 'queue'));
          return (
            <button
              aria-current={active ? 'page' : undefined}
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`squish relative flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[10px] font-bold ${
                active ? 'text-acc' : 'text-mut'
              }`}
            >
              <Icon name={item.icon} size={19} />
              <span>{item.label}</span>
              {item.id === 'downloads' && jobsCount > 0 && (
                <span className="absolute right-3 top-1 h-2 w-2 rounded-full bg-acc" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Toasts */}
      <div className="pointer-events-none fixed right-3 top-[calc(0.75rem+env(safe-area-inset-top,0px))] z-[70] flex flex-col gap-2 sm:right-4 sm:top-4">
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

      <FullScreen />
      <EqualizerModal />
      <QuickLauncher />
      <AuthModal />
    </div>
  );
}
