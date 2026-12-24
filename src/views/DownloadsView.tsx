import { HoldButton } from '../components/HoldButton';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { fmtTime, useStore } from '../store/useStore';
import type { AnalysisDto, JobDto, JobTarget } from '../types';
import { Icon } from '../components/Icon';

const STATE_LABEL: Record<JobDto['state'], { label: string; cls: string }> = {
  pending: { label: 'Pendiente', cls: 'bg-container-high text-mut' },
  queued: { label: 'En cola', cls: 'bg-container-high text-mut' },
  downloading: { label: 'Descargando', cls: 'bg-acc-soft text-acc' },
  processing: { label: 'Convirtiendo', cls: 'bg-acc-soft text-acc' },
  ready: { label: 'Listo para guardar', cls: 'bg-acc text-on-acc' },
  completed: { label: 'Completado', cls: 'bg-ok/15 text-ok' },
  failed: { label: 'Error', cls: 'bg-err/15 text-err' },
  cancelled: { label: 'Cancelado', cls: 'bg-container-high text-mut' },
  needs_decision: { label: 'Duplicado', cls: 'bg-warn/15 text-warn' },
};

export function DownloadsView() {
  const caps = useStore((s) => s.capabilities);
  const authenticated = useStore((s) => s.authenticated);
  const setAuthModalOpen = useStore((s) => s.setAuthModalOpen);
  const jobs = useStore((s) => s.jobs);
  const history = useStore((s) => s.history);
  const refreshDownloader = useStore((s) => s.refreshDownloader);
  const toast = useStore((s) => s.toast);

  const canDevice = !!caps?.deviceDownloads;
  const canServer = !caps?.authRequired || authenticated;

  const [target, setTarget] = useState<JobTarget>(canServer ? 'server' : 'device');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [analysisTarget, setAnalysisTarget] = useState<JobTarget | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisDto | null>(null);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [ackRadio, setAckRadio] = useState(false);
  const [tab, setTab] = useState<'queue' | 'history'>('queue');

  useEffect(() => {
    void refreshDownloader();
  }, [authenticated, refreshDownloader]);

  const activeTarget: JobTarget = canServer ? target : 'device';

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    if (activeTarget === 'server' && caps?.authRequired && !authenticated) {
      setAuthModalOpen(true);
      return;
    }
    setBusy(true);
    try {
      const res = await api.dlAnalyze(activeTarget, url.trim());
      setAnalysisTarget(activeTarget);
      setAnalysis(res);
      const sel: Record<string, boolean> = {};
      res.entries.forEach((en) => { sel[en.id] = en.selectedByDefault; });
      setSelected(sel);
      setAckRadio(false);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'No se pudo analizar el enlace', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async () => {
    if (!analysis || busy || analysisTarget !== activeTarget) return;
    const ids = Object.entries(selected).filter(([, v]) => v).map(([k]) => k);
    if (!ids.length) {
      toast('Selecciona al menos una canción', 'err');
      return;
    }
    setBusy(true);
    try {
      const res = await api.dlCreateJobs(activeTarget, analysis.analysisId, ids, ackRadio);
      toast(`${res.jobs.length} descarga(s) enviada(s) a la cola`, 'ok');
      setAnalysis(null);
      setUrl('');
      await refreshDownloader();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'No se pudieron crear las descargas', 'err');
    } finally {
      setBusy(false);
    }
  };

  const list = tab === 'queue' ? jobs : history;

  return (
    <div className="view-enter space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Descargas</h1>
          <p className="text-sm text-mut">
            YouTube, YouTube Music, SoundCloud y Bandcamp · gestionado por brMplayer en Rust.
          </p>
        </div>
        {canDevice && (
          <div className="flex gap-1 rounded-full bg-container-high p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => { setAnalysis(null); setTarget('device'); }}
              className={`squish rounded-full px-3.5 py-1.5 ${activeTarget === 'device' ? 'bg-acc text-on-acc' : 'text-mut'}`}
            >
              A mi dispositivo
            </button>
            <button
              type="button"
              onClick={() => {
                if (caps?.authRequired && !authenticated) setAuthModalOpen(true);
                else { setAnalysis(null); setTarget('server'); }
              }}
              className={`squish rounded-full px-3.5 py-1.5 ${activeTarget === 'server' ? 'bg-acc text-on-acc' : 'text-mut'}`}
            >
              Al servidor
            </button>
          </div>
        )}
      </div>

      {/* Formulario de análisis */}
      <form onSubmit={(e) => void handleAnalyze(e)} className="hero-gradient rounded-[2rem] p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Pega un enlace https:// (canción, álbum o playlist)…"
            className="min-w-0 flex-1 rounded-full border border-white/10 bg-surface/70 px-5 py-3.5 text-sm outline-none backdrop-blur placeholder:text-mut focus:border-acc"
          />
          <button
            type="submit"
            disabled={busy || !url.trim()}
            className="squish inline-flex items-center justify-center gap-2 rounded-full bg-acc px-6 py-3.5 text-sm font-bold text-on-acc shadow-lg disabled:opacity-50"
          >
            <Icon name={busy ? 'refresh' : 'download'} size={17} className={busy ? 'animate-spin' : ''} />
            {busy ? 'Analizando…' : 'Analizar'}
          </button>
        </div>
      </form>

      {/* Vista previa del análisis */}
      {analysis && analysisTarget === activeTarget && (
        <div className="glass-strong space-y-4 rounded-[2rem] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold">{analysis.title || 'Vista previa'}</h2>
              <p className="text-xs text-mut">
                {analysis.provider} · {analysis.entries.length} elemento(s)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAnalysis(null)}
              className="squish rounded-full bg-container-high p-2 text-mut"
              aria-label="Cerrar vista previa"
            >
              <Icon name="close" size={16} />
            </button>
          </div>
          {analysis.warnings.map((w, i) => (
            <div key={i} className="flex items-center gap-2 rounded-2xl bg-warn/15 px-3.5 py-2 text-xs text-warn">
              <Icon name="alert" size={15} /> {w}
            </div>
          ))}
          <div className="max-h-72 space-y-1 overflow-y-auto pr-1">
            {analysis.entries.map((en) => (
              <label
                key={en.id}
                className="flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-2 hover:bg-container-high/70"
              >
                <input
                  type="checkbox"
                  checked={!!selected[en.id]}
                  onChange={(e) => setSelected((s) => ({ ...s, [en.id]: e.target.checked }))}
                  className="h-4 w-4 accent-[var(--acc)]"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{en.title}</div>
                  <div className="truncate text-xs text-mut">{en.artist || '—'}</div>
                </div>
                <span className="font-mono text-xs text-mut">{fmtTime(en.durationSec)}</span>
              </label>
            ))}
          </div>
          {analysis.requiresRadioAck && (
            <label className="flex items-center gap-2 text-xs text-warn">
              <input type="checkbox" checked={ackRadio} onChange={(e) => setAckRadio(e.target.checked)} />
              Entiendo que esto es un Mix/radio y confirmo la selección.
            </label>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAnalysis(null)} className="squish rounded-full bg-container-high px-4 py-2 text-xs font-bold">
              Cancelar
            </button>
            {activeTarget === 'server' ? (
              <HoldButton label="descargar" onConfirm={() => void handleConfirm()}
                disabled={busy || !Object.values(selected).some(Boolean) || (analysis.requiresRadioAck && !ackRadio)} />
            ) : (
              <button type="button" onClick={() => void handleConfirm()}
                disabled={busy || (analysis.requiresRadioAck && !ackRadio)}
                className="squish rounded-full bg-acc px-5 py-2 text-xs font-bold text-on-acc disabled:opacity-45">
                Descargar selección
              </button>
            )}
          </div>
        </div>
      )}

      {/* Pestañas cola / historial */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTab('queue')}
          className={`squish rounded-full px-4 py-2 text-sm font-bold ${tab === 'queue' ? 'bg-acc text-on-acc' : 'bg-container-high text-mut'}`}
        >
          Cola ({jobs.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`squish rounded-full px-4 py-2 text-sm font-bold ${tab === 'history' ? 'bg-acc text-on-acc' : 'bg-container-high text-mut'}`}
        >
          Historial ({history.length})
        </button>
      </div>

      <div className="glass space-y-2 rounded-[2rem] p-3">
        {!list.length ? (
          <div className="py-12 text-center text-sm text-mut">
            {tab === 'queue' ? 'No hay descargas activas.' : 'El historial está vacío.'}
          </div>
        ) : (
          list.map((j) => {
            const st = STATE_LABEL[j.state];
            const pct = j.progress.percent ?? 0;
            return (
              <div key={j.id} className="space-y-2.5 rounded-3xl bg-container-high/55 p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold">{j.resultName || j.title || j.displayUrl}</div>
                    <div className="truncate text-xs text-mut">
                      {j.artist || j.provider}
                      {j.error ? ` · ${j.error.message}` : ''}
                    </div>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${st.cls}`}>
                    {st.label}{j.state === 'downloading' && j.progress.percent != null ? ` ${Math.round(pct)}%` : ''}
                  </span>
                </div>

                {(j.state === 'downloading' || j.state === 'processing') && (
                  <div className="h-2 overflow-hidden rounded-full bg-surface/80">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${j.state === 'processing' ? 100 : Math.max(4, pct)}%`,
                        background: 'linear-gradient(90deg, var(--acc), var(--sec))',
                      }}
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {j.state === 'needs_decision' && (
                    <>
                      <button
                        type="button"
                        onClick={() => api.dlDecision(j.id, 'keep_both').then(() => refreshDownloader())}
                        className="squish rounded-full bg-acc px-3.5 py-1 text-xs font-bold text-on-acc"
                      >
                        Conservar ambas
                      </button>
                      <button
                        type="button"
                        onClick={() => api.dlDecision(j.id, 'skip').then(() => refreshDownloader())}
                        className="squish rounded-full bg-container px-3.5 py-1 text-xs font-bold text-mut"
                      >
                        Omitir
                      </button>
                    </>
                  )}
                  {j.state === 'ready' && j.downloadUrl && (
                    <a
                      href={j.downloadUrl}
                      className="squish inline-flex items-center gap-1.5 rounded-full bg-acc px-3.5 py-1 text-xs font-bold text-on-acc"
                    >
                      <Icon name="download" size={14} /> Guardar MP3
                    </a>
                  )}
                  {tab === 'queue' && j.state !== 'needs_decision' && (
                    <button
                      type="button"
                      onClick={() => api.dlCancel(j.target, j.id).then(() => refreshDownloader())}
                      className="squish rounded-full bg-err/15 px-3 py-1 text-xs font-bold text-err"
                    >
                      Cancelar
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
