import { useEffect, useRef, useState } from 'react';
import { Pearl } from './Orb';

const HOLD_MS = 950;

export function HoldButton({ label, disabled, onConfirm }: {
  label: string;
  disabled?: boolean;
  onConfirm: () => void;
}) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  function cancel() {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    setHolding(false);
  }

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (disabled) cancel();
  }, [disabled]);

  function start() {
    if (disabled || timer.current !== undefined) return;
    setHolding(true);
    timer.current = window.setTimeout(() => {
      cancel();
      onConfirm();
    }, HOLD_MS);
  }

  return (
    <button
      type="button"
      className="liquid-hold"
      data-holding={holding}
      disabled={disabled}
      onContextMenu={event => event.preventDefault()}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        start();
      }}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
      onPointerMove={event => {
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
            event.clientY < bounds.top || event.clientY > bounds.bottom) cancel();
      }}
      onBlur={cancel}
      onKeyDown={event => {
        if (event.key === ' ' || event.key === 'Enter') {
          event.preventDefault();
          if (!event.repeat) start();
        }
      }}
      onKeyUp={cancel}
      style={{ animationDuration: `${HOLD_MS}ms` }}
    >
      <span className="liquid-hold-fill" aria-hidden="true" />
      <span className="liquid-hold-drop"><Pearl size={22} /></span>
      <span className="relative">Mantén para {label}</span>
    </button>
  );
}
