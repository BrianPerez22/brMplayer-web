import { useSyncExternalStore } from 'react';
import { eqActions, eqState, eqSubscribe, eqVersion, LB, MODES, PRESETS, type SpatialMode } from '../audio/engine';
import { useStore } from '../store/useStore';
import { Icon } from './Icon';

export function EqualizerModal() {
  const open = useStore((s) => s.eqOpen);
  const setEqOpen = useStore((s) => s.setEqOpen);
  useSyncExternalStore(eqSubscribe, eqVersion);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-md md:items-center md:p-6"
      onClick={() => setEqOpen(false)}
    >
      <div
        className="modal-card glass-strong max-h-[88dvh] w-full max-w-2xl overflow-y-auto rounded-t-[2rem] p-5 md:rounded-[2rem] md:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight">Ecualizador &amp; Sonido 3D</h2>
            <p className="text-xs text-mut">10 bandas · Preset: {eqState.pre}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => eqActions.setOn(!eqState.on)}
              className={`squish rounded-full px-3.5 py-1.5 text-xs font-bold ${
                eqState.on ? 'bg-acc text-on-acc' : 'bg-container-high text-mut'
              }`}
            >
              {eqState.on ? 'Activo' : 'Apagado'}
            </button>
            <button
              type="button"
              onClick={() => setEqOpen(false)}
              className="squish rounded-full bg-container-high p-2 text-mut hover:text-fg"
              aria-label="Cerrar"
            >
              <Icon name="close" size={18} />
            </button>
          </div>
        </div>

        <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1">
          {Object.keys(PRESETS).map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => eqActions.setPreset(name)}
              className={`squish shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold ${
                eqState.pre === name && eqState.on
                  ? 'bg-acc text-on-acc shadow-md'
                  : 'bg-container-high text-mut hover:text-fg'
              }`}
            >
              {name}
            </button>
          ))}
        </div>

        {/* 5 columnas en vertical/móvil, 10 en escritorio */}
        <div className="mb-5 grid grid-cols-5 gap-y-4 gap-x-1 rounded-3xl bg-surface/45 p-3 sm:grid-cols-10 sm:p-4">
          {LB.map((label, i) => {
            const val = eqState.g[i];
            return (
              <div key={label} className="flex flex-col items-center gap-2">
                <span className="font-mono text-[10px] text-mut">{val > 0 ? `+${val}` : val}</span>
                <div className="flex h-24 items-center justify-center sm:h-32">
                  <input
                    type="range"
                    min={-12}
                    max={12}
                    step={0.5}
                    value={val}
                    onChange={(e) => eqActions.setBand(i, Number(e.target.value))}
                    className="brm-range w-20 -rotate-90 sm:w-28"
                    aria-label={`${label} Hz`}
                  />
                </div>
                <span className="font-mono text-[11px] font-semibold text-fg/80">{label}</span>
              </div>
            );
          })}
        </div>

        <div className="rounded-3xl bg-surface/45 p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-bold">Sonido espacial 3D</span>
            <button
              type="button"
              onClick={() => eqActions.setSpatialOn(!eqState.sp.on)}
              className={`squish rounded-full px-3 py-1 text-xs font-bold ${
                eqState.sp.on ? 'bg-acc text-on-acc' : 'bg-container-high text-mut'
              }`}
            >
              {eqState.sp.on ? 'ON' : 'OFF'}
            </button>
          </div>
          <div className="mb-3 flex flex-wrap gap-2">
            {(Object.keys(MODES) as SpatialMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => eqActions.setSpatialMode(m)}
                className={`squish rounded-full px-3.5 py-1.5 text-xs font-bold ${
                  eqState.sp.on && eqState.sp.m === m
                    ? 'bg-sec text-on-acc'
                    : 'bg-container-high text-mut hover:text-fg'
                }`}
              >
                {MODES[m].n}
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex items-center gap-3 text-xs text-mut">
              <span className="w-16 shrink-0">Sala</span>
              <input
                type="range"
                min={0}
                max={0.85}
                step={0.05}
                value={eqState.sp.r}
                onChange={(e) => eqActions.setSpatialReverb(Number(e.target.value))}
                className="brm-range flex-1"
              />
            </label>
            <label className="flex items-center gap-3 text-xs text-mut">
              <span className="w-16 shrink-0">Giro 8D</span>
              <input
                type="range"
                min={0.04}
                max={0.35}
                step={0.02}
                value={eqState.sp.v}
                onChange={(e) => eqActions.setSpatialSpeed(Number(e.target.value))}
                className="brm-range flex-1"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
