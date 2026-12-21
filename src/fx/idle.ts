/**
 * Sorpresas en inactividad (melt, lsd, rgb) tras 2 minutos sin interacción.
 * Solo anima transform y opacity (GPU) y respeta prefers-reduced-motion y el ajuste del usuario.
 */
import { rgbStart, rgbStop } from './accent';

type FxName = 'melt' | 'lsd' | 'rgb';
const NAMES: FxName[] = ['melt', 'lsd', 'rgb'];
const LS_IDLE = 'brm.idlefx';

const BLOBS: Record<'lsd' | 'rgb', { colors: string[]; alpha: number }> = {
  lsd: { colors: ['#ff008c', '#00d2ff', '#ffe600'], alpha: 0.34 },
  rgb: { colors: ['#ff2a2a', '#2aff5a', '#2a6bff'], alpha: 0.24 },
};

let timer = 0;
let prev: FxName | null = null;
let live: { name: FxName; anims: Animation[]; ov: HTMLElement | null } | null = null;
let started = false;

export const isIdleFxEnabled = (): boolean => localStorage.getItem(LS_IDLE) !== '0';
export const setIdleFxEnabled = (v: boolean): void => {
  localStorage.setItem(LS_IDLE, v ? '1' : '0');
  if (!v) stopIdleFx();
};

export function stopIdleFx(): void {
  if (!live) return;
  const l = live;
  live = null;
  if (l.name === 'rgb') rgbStop(false);
  l.anims.forEach((a) => a.cancel());
  l.ov?.remove();
}

function startRandom(): void {
  const m = document.documentElement.dataset.motion;
  const reduced = m === 'off' || (m !== 'on' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (live || !isIdleFxEnabled() || reduced || document.hidden) return;
  const pool = NAMES.filter((n) => n !== prev);
  const name = pool[(Math.random() * pool.length) | 0];
  prev = name;
  const anims: Animation[] = [];
  let ov: HTMLElement | null = null;

  if (name === 'melt' || name === 'lsd') {
    const blocks = ['brm-sidebar', 'brm-main'].map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
    blocks.forEach((el, i) => {
      const dir = i % 2 ? 1 : -1;
      const to = name === 'melt'
        ? `translateY(8px) scaleY(1.025) skewX(${dir}deg)`
        : `translate(${3 * dir}px, -2px) rotate(${0.45 * dir}deg) scale(1.012)`;
      anims.push(el.animate([{ transform: 'none' }, { transform: to }, { transform: 'none' }], {
        duration: 7500 + i * 1600,
        iterations: Infinity,
        easing: 'ease-in-out',
      }));
    });
  }

  if (name === 'lsd' || name === 'rgb') {
    const spec = BLOBS[name];
    ov = document.createElement('div');
    ov.id = 'fxo';
    spec.colors.forEach((c, i) => {
      const b = document.createElement('i');
      b.style.setProperty('--c', c);
      b.style.left = ['-12%', '42%', '16%'][i];
      b.style.top = ['-14%', '12%', '52%'][i];
      ov!.appendChild(b);
      const x = (i % 2 ? -1 : 1) * 28;
      const y = (i === 1 ? -1 : 1) * 22;
      anims.push(b.animate([{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${x}vw,${y}vh) scale(1.22)` }], {
        duration: 9000 + i * 2400,
        direction: 'alternate',
        iterations: Infinity,
        easing: 'ease-in-out',
      }));
    });
    document.body.appendChild(ov);
    anims.push(ov.animate([{ opacity: 0 }, { opacity: spec.alpha }], { duration: 4500, fill: 'forwards' }));
  }

  if (name === 'rgb') {
    rgbStart(1600, [document.getElementById('brm-sidebar'), document.getElementById('brm-topbar')]);
  }
  live = { name, anims, ov };
}

function bump(): void {
  stopIdleFx();
  clearTimeout(timer);
  timer = window.setTimeout(startRandom, 120_000);
}

export function initIdleFx(): void {
  if (started) return;
  started = true;
  ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'].forEach((ev) =>
    window.addEventListener(ev, bump, { passive: true })
  );
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopIdleFx();
    else bump();
  });
  bump();
}
