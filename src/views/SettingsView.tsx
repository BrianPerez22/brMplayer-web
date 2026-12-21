import { useEffect, useState } from 'react';
import { getAccentMode, setAccentMode, subscribeAccent, type AccentMode } from '../fx/accent';
import { isIdleFxEnabled, setIdleFxEnabled } from '../fx/idle';
import { api } from '../lib/api';
import { getPlatform } from '../platform/adapter';
import { useStore } from '../store/useStore';
import type { ThemeMode, ToolsStatus } from '../types';
import { Icon } from '../components/Icon';
import { Orb } from '../components/Orb';

export function SettingsView() {
  const theme = useStore((s) => s.theme);
  const setTheme = useStore((s) => s.setTheme);
  const caps = useStore((s) => s.capabilities);
  const folders = useStore((s) => s.folders);
  const playbackRate = useStore((s) => s.playbackRate);
  const setPlaybackRate = useStore((s) => s.setPlaybackRate);
  const refreshLibrary = useStore((s) => s.refreshLibrary);
  const authenticated = useStore((s) => s.authenticated);
  const setAuthModalOpen = useStore((s) => s.setAuthModalOpen);
  const toast = useStore((s) => s.toast);

  const [accMode, setLocalAcc] = useState<AccentMode>(getAccentMode());
  const [idleFx, setIdleFx] = useState(isIdleFxEnabled());
  const [newFolder, setNewFolder] = useState('');
  const [tools, setTools] = useState<ToolsStatus | null>(null);

  useEffect(() => subscribeAccent(() => setLocalAcc(getAccentMode())), []);
  useEffect(() => {
    if (!caps?.authRequired || authenticated) {
      api.dlStatus().then((r) => setTools(r.tools)).catch(() => {});
    }
  }, [caps, authenticated]);

  const addLocalFolder = async (path: string) => {
    if (!path.trim()) return;
    try {
      const f = await api.addFolder(path.trim());
      useStore.setState((s) => ({ folders: [...s.folders, f] }));
      setNewFolder('');
      toast('Carpeta añadida y escaneando…', 'ok');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'No se pudo añadir la carpeta', 'err');
    }
  };

  return (
    <div className="view-enter space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Ajustes</h1>
        <p className="text-sm text-mut">Personalización visual Caelestia × brplayer y estado del core.</p>
      </div>

      {/* Apariencia */}
      <section className="glass space-y-5 rounded-[2rem] p-6">
        <h2 className="text-lg font-extrabold">Apariencia &amp; Color dinámico</h2>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-sm font-bold">Tema</div>
            <div className="text-xs text-mut">Claro, oscuro o automático del sistema.</div>
          </div>
          <div className="flex gap-1 rounded-full bg-container-high p-1 text-xs font-bold">
            {([['dark', 'Oscuro'], ['light', 'Claro'], ['auto', 'Auto']] as Array<[ThemeMode, string]>).map(([m, l]) => (
              <button
                key={m}
                type="button"
                onClick={() => setTheme(m)}
                className={`squish rounded-full px-4 py-1.5 ${theme === m ? 'bg-acc text-on-acc' : 'text-mut'}`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-sm font-bold">Origen de la paleta</div>
            <div className="text-xs text-mut">Carátula (Caelestia), bolita manual o sistema.</div>
          </div>
          <div className="flex gap-1 rounded-full bg-container-high p-1 text-xs font-bold">
            {([['cover', 'Carátula'], ['orb', 'Bolita'], ['system', 'Sistema']] as Array<[AccentMode, string]>).map(([m, l]) => (
              <button
                key={m}
                type="button"
                onClick={() => setAccentMode(m)}
                className={`squish rounded-full px-4 py-1.5 ${accMode === m ? 'bg-acc text-on-acc' : 'text-mut'}`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        <div className="max-w-xs">
          <div className="mb-1.5 text-xs font-bold text-mut">Bolita de color (mantén pulsada para RGB)</div>
          <Orb />
        </div>

        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-bold">Efectos de inactividad</div>
            <div className="text-xs text-mut">Sorpresas visuales tras 2 minutos sin interacción (melt, lsd, rgb).</div>
          </div>
          <button
            type="button"
            onClick={() => {
              const v = !idleFx;
              setIdleFxEnabled(v);
              setIdleFx(v);
            }}
            className={`squish rounded-full px-4 py-1.5 text-xs font-bold ${idleFx ? 'bg-acc text-on-acc' : 'bg-container-high text-mut'}`}
          >
            {idleFx ? 'Activo' : 'Desactivado'}
          </button>
        </div>
      </section>

      {/* Reproducción */}
      <section className="glass space-y-4 rounded-[2rem] p-6">
        <h2 className="text-lg font-extrabold">Reproducción</h2>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <span className="text-sm font-bold">Velocidad</span>
          <div className="flex flex-wrap gap-1.5">
            {[0.75, 1, 1.25, 1.5, 2].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setPlaybackRate(r)}
                className={`squish rounded-full px-3.5 py-1.5 font-mono text-xs font-bold ${
                  playbackRate === r ? 'bg-acc text-on-acc' : 'bg-container-high text-mut'
                }`}
              >
                {r}×
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Carpetas locales (solo modo local) */}
      {caps?.localFoldersEditable && (
        <section className="glass space-y-4 rounded-[2rem] p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold">Carpetas locales</h2>
              <p className="text-xs text-mut">Vigiladas automáticamente por brMplayer.</p>
            </div>
            <button
              type="button"
              onClick={() => {
                api.scanLibrary().then((r) => {
                  toast(`Escaneo completo: ${r.total} pistas`, 'ok');
                  void refreshLibrary();
                });
              }}
              className="squish inline-flex items-center gap-1.5 rounded-full bg-container-high px-3.5 py-2 text-xs font-bold"
            >
              <Icon name="refresh" size={14} /> Rebuscar
            </button>
          </div>
          <div className="flex gap-2">
            <input
              value={newFolder}
              onChange={(e) => setNewFolder(e.target.value)}
              placeholder="/home/usuario/Musica…"
              className="min-w-0 flex-1 rounded-full border border-white/10 bg-surface/70 px-4 py-2.5 text-sm outline-none focus:border-acc"
            />
            {getPlatform().pickFolder && (
              <button
                type="button"
                onClick={async () => {
                  const p = await getPlatform().pickFolder?.();
                  if (p) void addLocalFolder(p);
                }}
                className="squish rounded-full bg-container-high px-4 py-2 text-xs font-bold"
              >
                Examinar
              </button>
            )}
            <button
              type="button"
              onClick={() => void addLocalFolder(newFolder)}
              className="squish rounded-full bg-acc px-4 py-2 text-xs font-bold text-on-acc"
            >
              Añadir
            </button>
          </div>
          <div className="space-y-2">
            {folders.map((f) => (
              <div key={f.id} className="flex items-center justify-between gap-3 rounded-2xl bg-container-high/60 px-4 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Icon name="folder" size={17} className="shrink-0 text-acc" />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold">{f.label}</div>
                    <div className="truncate font-mono text-[11px] text-mut">{f.path}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    api.removeFolder(f.id).then(() => {
                      useStore.setState((s) => ({ folders: s.folders.filter((x) => x.id !== f.id) }));
                      void refreshLibrary();
                    });
                  }}
                  className="squish rounded-full p-2 text-mut hover:text-err"
                  aria-label="Eliminar carpeta"
                >
                  <Icon name="trash" size={15} />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Estado del core */}
      <section className="glass space-y-3 rounded-[2rem] p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold">Conexión con brMplayer</h2>
          {caps?.authRequired && (
            <button
              type="button"
              onClick={() => {
                if (authenticated) {
                  api.logout().then(() => useStore.setState({ authenticated: false }));
                } else {
                  setAuthModalOpen(true);
                }
              }}
              className="squish rounded-full bg-container-high px-4 py-1.5 text-xs font-bold"
            >
              {authenticated ? 'Cerrar sesión' : 'Iniciar sesión'}
            </button>
          )}
        </div>
        <div className="grid gap-2 text-xs text-mut sm:grid-cols-2">
          <div>Modo: <b className="text-fg">{caps?.mode || 'desconectado'}</b></div>
          <div>Versión core: <b className="font-mono text-fg">{caps?.version || '—'}</b></div>
          <div>yt-dlp: <b className={tools?.ytdlp ? 'text-ok' : 'text-warn'}>{tools?.ytdlp ? 'Listo' : 'No verificado'}</b></div>
          <div>FFmpeg: <b className={tools?.ffmpeg ? 'text-ok' : 'text-warn'}>{tools?.ffmpeg ? 'Listo' : 'No verificado'}</b></div>
        </div>
      </section>
    </div>
  );
}
