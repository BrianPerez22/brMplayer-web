import { useEffect, useRef } from 'react';
import { progressFx } from '../fx/progressFx';
import { useStore } from '../store/useStore';

export function ProgressBar({ className = '' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const currentTime = useStore((s) => s.currentTime);
  const duration = useStore((s) => s.duration);
  const seek = useStore((s) => s.seek);
  const toast = useStore((s) => s.toast);

  const ratio = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    return progressFx.register(c, () => {
      const s = useStore.getState();
      return s.duration > 0 ? (s.currentTime / s.duration) * 1000 : 0;
    });
  }, []);

  const handlePointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(8, Math.min(rect.width - 8, e.clientX - rect.left));
    const p = (x - 8) / Math.max(1, rect.width - 16);
    const thumbX = 8 + ratio * Math.max(1, rect.width - 16);
    if (Math.abs(x - thumbX) < 12) {
      progressFx.next();
      toast(`Barra: ${progressFx.name}`, 'info');
      return;
    }
    seek(p * duration);
  };

  return (
    <div
      className={`sk-wrap ${className}`}
      onPointerDown={handlePointer}
      title="Clic para saltar · Toca el punto para cambiar estilo de barra"
      role="slider"
      aria-label="Progreso de reproducción"
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={Math.round(currentTime)}
    >
      <canvas ref={canvasRef} />
      <span className="sk-thumb" style={{ left: `calc(8px + (100% - 16px) * ${ratio})` }} />
    </div>
  );
}
