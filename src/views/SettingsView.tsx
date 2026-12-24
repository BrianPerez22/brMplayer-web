import { ServerTrash } from '../components/ServerTrash';
import { useEffect, useRef, useState } from 'react';
import { getAccentMode, setAccentMode, subscribeAccent, type AccentMode } from '../fx/accent';
import { isIdleFxEnabled, setIdleFxEnabled } from '../fx/idle';
import { api } from '../lib/api';
import { getPlatform } from '../platform/adapter';
import { useStore } from '../store/useStore';
import type { ThemeMode, ToolsStatus } from '../types';
import { Icon } from '../components/Icon';
import { Orb, Pearl } from '../components/Orb';

export function SettingsView() {
  const theme = useStore((s) => s.theme);
  const setTheme = useStore((s) => s.setTheme);
  const motionEnabled = useStore((s) => s.motionEnabled);
  const setMotionEnabled = useStore((s) => s.setMotionEnabled);
  const glassOpacity = useStore((s) => s.glassOpacity);
  const setGlassOpacity = useStore((s) => s.setGlassOpacity);
  const caps = useStore((s) => s.capabilities);
  const folders = useStore((s) => s.folders);
  const playbackRate = useStore((s) => s.playbackRate);
  const setPlaybackRate = useStore((s) => s.setPlaybackRate);
  const refreshLibrary = useStore((s) => s.refreshLibrary);
  const importLocalFiles = useStore((s) => s.importLocalFiles);
  const authenticated = useStore((s) => s.authenticated);
  const setAuthModalOpen = useStore((s) => s.setAuthModalOpen);
  const toast = useStore((s) => s.toast);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const folderRef = useRef<HTMLInputElement | null>(null);

  const [accMode, setLocalAcc] = useState<AccentMode>(getAccentMode());
  const [idleFx, setIdleFx] = useState(isIdleFxEnabled());
  const [newFolder, setNewFolder] = useState('');
  const [addingFolder, setAddingFolder] = useState(false);
  const [folderMsg, setFolderMsg] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);
  const [tools, setTools] = useState<ToolsStatus | null>(null);

  useEffect(() => subscribeAccent(() => setLocalAcc(getAccentMode())), []);
  useEffect(() => {
    if (!caps?.authRequired || authenticated) {
      api.dlStatus().then((r) => setTools(r.tools)).catch(() => {});
    }
  }, [caps, authenticated]);

  const addLocalFolder = async (rawPath: string) => {
    const clean = rawPath.trim();
    if (!clean) {
      setFolderMsg({ text: 'Escribe una ruta (ej: ~/Music o /home/usuario/Musica) o usa los botones de abajo.', tone: 'err' });
      return;
    }
    setAddingFolder(true);
    setFolderMsg(null);
    try {
      const res = await api.addFolder(clean);
      const updated = await api.folders();
      useStore.setState({ folders: updated });
      await refreshLibrary();
      setNewFolder('');
      setFolderMsg({ text: `Carpeta indexada: ${res.total} pistas totales en biblioteca.`, tone: 'ok' });
      toast(`Carpeta añadida (${res.total} pistas)`, 'ok');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'No se pudo añadir la carpeta';
      setFolderMsg({ text: msg, tone: 'err' });
      toast(msg, 'err');
    } finally {
      setAddingFolder(false);
    }
  };

  return (
    <div className="view-enter space-y-5 sm:space-y-6">
      <input
        ref={fileRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.flac,.m4a,.wav,.ogg,.opus,.aac"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) void importLocalFiles(e.target.files, true);
          e.target.value = '';
        }}
      />
      <input
        ref={folderRef}
        type="file"
        multiple
        // @ts-expect-error webkitdirectory es estándar en navegadores modernos
        webkitdirectory=""
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) void importLocalFiles(e.target.files, true);
          e.target.value = '';
        }}
      />

      <div>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Ajustes</h1>
        <p className="text-sm text-mut">Estilos, transparencias, rendimiento y biblioteca local.</p>
      </div>

      {/* Apariencia & Estilos */}
      <section className="glass space-y-5 rounded-[2rem] p-5 sm:p-6">
        <h2 className="text-base font-extrabold sm:text-lg">Apariencia y estilos</h2>

        <div className="flex flex-wrap items-center justify-between gap-3">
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
                className={`squish rounded-full px-3.5 py-1.5 ${theme === m ? 'bg-acc text-on-acc' : 'text-mut'}`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold">Estilo de color</div>
            <div className="text-xs text-mut">Dinámico (carátula), paleta manual o tema del sistema.</div>
          </div>
          <div className="flex gap-1 rounded-full bg-container-high p-1 text-xs font-bold">
            {([['cover', 'Dinámico'], ['orb', 'Paleta'], ['system', 'Sistema']] as Array<[AccentMode, string]>).map(([m, l]) => (
              <button
                key={m}
                type="button"
                onClick={() => setAccentMode(m)}
                className={`squish rounded-full px-3.5 py-1.5 ${accMode === m ? 'bg-acc text-on-acc' : 'text-mut'}`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        <div className="max-w-xs">
          <Orb />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-fg">Transparencia (efecto cristal)</span>
            <span className="font-mono text-mut">{Math.round((1 - glassOpacity) * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.34}
            max={0.95}
            step={0.02}
            value={glassOpacity}
            onChange={(e) => setGlassOpacity(Number(e.target.value))}
            className="brm-range w-full"
            aria-label="Opacidad de paneles"
          />
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-white/10 pt-4">
          <div>
            <div className="text-sm font-bold">Quitar todas las animaciones</div>
            <div className="text-xs text-mut">Desactiva transiciones, degradados en movimiento, barra viva y efectos de inactividad.</div>
          </div>
          <button
            type="button"
            onClick={() => setMotionEnabled(!motionEnabled)}
            className={`squish inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold ${
              !motionEnabled ? 'bg-acc text-on-acc' : 'bg-container-high text-fg'
            }`}
          >
            <Icon name={motionEnabled ? 'zap' : 'zapOff'} size={14} />
            {motionEnabled ? 'Animaciones ON' : 'Sin animaciones'}
          </button>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-bold">Efectos extra</div>
            <div className="text-xs text-mut">Activa o desactiva los efectos ambientales.</div>
          </div>
          <button
            type="button"
            disabled={!motionEnabled}
            onClick={() => {
              const v = !idleFx;
              setIdleFxEnabled(v);
              setIdleFx(v);
            }}
            className={`squish shrink-0 rounded-full px-4 py-1.5 text-xs font-bold disabled:opacity-40 ${
              idleFx && motionEnabled ? 'bg-acc text-on-acc' : 'bg-container-high text-mut'
            }`}
          >
            {idleFx && motionEnabled ? 'Activo' : 'Desactivado'}
          </button>
        </div>
      </section>

      {/* Añadir música rápido (funciona en web sin backend!) */}
      <section className="glass space-y-4 rounded-[2rem] p-5 sm:p-6">
        <div>
          <h2 className="text-base font-extrabold sm:text-lg">Abrir audio local directo</h2>
          <p className="text-xs text-mut">Reproduce cualquier MP3, FLAC, M4A, WAV u OGG al instante sin configurar rutas.</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="squish inline-flex items-center gap-2 rounded-full bg-acc px-5 py-2.5 text-xs font-bold text-on-acc shadow-lg"
          >
            <Icon name="fileAudio" size={16} /> Añadir una pista (MP3…)
          </button>
          <button
            type="button"
            onClick={() => folderRef.current?.click()}
            className="squish inline-flex items-center gap-2 rounded-full bg-container-high px-5 py-2.5 text-xs font-bold text-fg"
          >
            <Icon name="folder" size={16} /> Elegir carpeta completa
          </button>
        </div>
      </section>

      {/* Carpetas persistentes del core (solo modo local) */}
      {caps?.localFoldersEditable && (
        <section className="glass space-y-4 rounded-[2rem] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold sm:text-lg">Carpetas indexadas en brMplayer</h2>
              <p className="text-xs text-mut">Vigiladas automáticamente por el servicio local (acepta ~/Music o ruta absoluta).</p>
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
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void addLocalFolder(newFolder);
            }}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <input
              value={newFolder}
              onChange={(e) => setNewFolder(e.target.value)}
              placeholder="~/Music o /home/usuario/Musica"
              className="min-w-0 flex-1 rounded-full border border-white/10 bg-surface/65 px-4 py-2.5 text-sm outline-none focus:border-acc"
            />
            <div className="flex gap-2">
              {getPlatform().pickFolder && (
                <button
                  type="button"
                  onClick={async () => {
                    const p = await getPlatform().pickFolder?.();
                    if (p) void addLocalFolder(p);
                  }}
                  className="squish rounded-full bg-container-high px-4 py-2.5 text-xs font-bold"
                >
                  Examinar
                </button>
              )}
              <button
                type="submit"
                disabled={addingFolder}
                className="squish flex-1 rounded-full bg-acc px-5 py-2.5 text-xs font-bold text-on-acc disabled:opacity-50 sm:flex-none"
              >
                {addingFolder ? 'Indexando…' : 'Añadir ruta'}
              </button>
            </div>
          </form>
          {folderMsg && (
            <div
              className={`rounded-2xl px-4 py-2 text-xs font-semibold ${
                folderMsg.tone === 'ok' ? 'bg-ok/15 text-ok' : 'bg-err/15 text-err'
              }`}
            >
              {folderMsg.text}
            </div>
          )}
          <div className="space-y-2">
            {folders.map((f) => (
              <div key={f.id} className="flex items-center justify-between gap-3 rounded-2xl bg-container-high/55 px-4 py-2.5">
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

      {/* Velocidad */}
      <section className="glass space-y-3 rounded-[2rem] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-bold">Velocidad de reproducción</span>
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

      {/* Estado del core */}
      <section className="glass space-y-3 rounded-[2rem] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-extrabold sm:text-lg">Conexión con brMplayer</h2>
        </div>
        {caps && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[1.4rem] border border-white/10 bg-acc-soft p-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="text-acc"><Pearl size={30} /></span>
              <div>
                <div className="text-sm font-extrabold">Cuenta del servidor</div>
                <div className="text-xs text-mut">
                  {caps.authRequired ? (authenticated ? 'Sesión activa' : 'Sesión cerrada') : 'Acceso local'}
                </div>
              </div>
            </div>
            {caps.authRequired && (
              <button type="button"
                onClick={() => {
                  if (!authenticated) {
                    setAuthModalOpen(true);
                    return;
                  }
                  void api.logout().then(() => useStore.setState({ authenticated: false }))
                    .catch(() => toast('No se pudo cerrar la sesión', 'err'));
                }}
                className="squish min-h-11 rounded-full bg-acc px-4 text-sm font-bold text-on-acc">
                {authenticated ? 'Cerrar sesión' : 'Iniciar sesión'}
              </button>
            )}
          </div>
        )}
        {caps?.authRequired && <ServerTrash />}
        <div className="grid gap-2 text-xs text-mut sm:grid-cols-2">
          <div>Modo: <b className="text-fg">{caps?.mode || 'Solo navegador (offline)'}</b></div>
          <div>Versión core: <b className="font-mono text-fg">{caps?.version || '—'}</b></div>
          <div>yt-dlp: <b className={tools?.ytdlp ? 'text-ok' : 'text-warn'}>{tools?.ytdlp ? 'Listo' : 'No verificado'}</b></div>
          <div>FFmpeg: <b className={tools?.ffmpeg ? 'text-ok' : 'text-warn'}>{tools?.ffmpeg ? 'Listo' : 'No verificado'}</b></div>
        </div>
      </section>
    </div>
  );
}
