import { useEffect, useState } from 'react';
import { getAccentMode, isRgb, orbHold, subscribeAccent, tapBall } from '../fx/accent';
import { useStore } from '../store/useStore';

export function Orb({ compact = false }: { compact?: boolean }) {
  const playing = useStore((s) => s.playing);
  const motionEnabled = useStore((s) => s.motionEnabled);
  const [pos, setPos] = useState(0);
  const [, bump] = useState(0);

  useEffect(() => subscribeAccent(() => bump((x) => x + 1)), []);

  useEffect(() => {
    if (!playing || !motionEnabled) return;
    const id = window.setInterval(() => setPos((p) => (p + 1) % 3), 900);
    return () => clearInterval(id);
  }, [playing, motionEnabled]);

  const mode = getAccentMode();
  const rgb = isRgb();
  const left = compact ? ['10px', '22px', '32px'][pos] : ['10px', 'calc(50% - 11px)', 'calc(100% - 32px)'][pos];
  const label = rgb ? 'RGB' : mode === 'cover' ? 'Dinámico' : mode === 'system' ? 'Sistema' : 'Estilo';

  return (
    <button
      type="button"
      className={`orb squish ${compact ? 'w-16' : 'w-full'} ${playing && motionEnabled ? 'play' : ''}`}
      title="Toca para cambiar estilo · Mantén pulsado para RGB"
      aria-label="Cambiar estilo de color"
      onPointerDown={() => orbHold.down()}
      onPointerUp={() => orbHold.up()}
      onPointerLeave={() => orbHold.up()}
      onPointerCancel={() => orbHold.up()}
      onClick={() => tapBall()}
    >
      <span className="orb-dot" style={{ left }} />
      {!compact && (
        <span className="relative z-10 flex h-full w-full items-center justify-end pr-3 text-[11px] font-bold uppercase tracking-wider text-fg/80">
          {label}
        </span>
      )}
    </button>
  );
}
