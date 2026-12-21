import { useEffect, useState } from 'react';
import { orbHold, subscribeAccent, tapBall } from '../fx/accent';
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

  const left = compact
    ? ['10px', '22px', '32px'][pos]
    : ['10px', 'calc(50% - 11px)', 'calc(100% - 32px)'][pos];

  return (
    <button
      type="button"
      className={`orb squish ${compact ? 'w-16' : 'w-full'} ${playing && motionEnabled ? 'play' : ''}`}
      aria-label="Color"
      onPointerDown={() => orbHold.down()}
      onPointerUp={() => orbHold.up()}
      onPointerLeave={() => orbHold.up()}
      onPointerCancel={() => orbHold.up()}
      onClick={() => tapBall()}
    >
      <span className="orb-dot" style={{ left }} />
    </button>
  );
}
