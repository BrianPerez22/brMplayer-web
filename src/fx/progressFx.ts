/**
 * Barra de progreso viva (6 efectos: agua, electricidad, fuego, burbujas, glitch y píxeles).
 * Funciona tanto en reproducción como en la barra de progreso de la cola de descargas.
 */
import { au } from '../audio/element';

const TAU = Math.PI * 2;
const NFX = 6;
export const PROGRESS_FX_NAMES = ['Agua', 'Electricidad', 'Fuego', 'Burbujas', 'Glitch', 'Píxeles'] as const;

const isCalm = () => {
  const m = document.documentElement.dataset.motion;
  if (m === 'off') return true;
  if (m === 'on') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};

interface Particle { x: number; y: number; vx?: number; vy: number; l: number; w?: number; ph?: number; r?: number }
interface Glitch { x: number; w: number; dy: number; dx: number; c: number }
class BarState {
  arc: Array<[number, number]> = [];
  at = 0;
  fire: Particle[] = [];
  bub: Particle[] = [];
  gl: Glitch[] = [];
  gt = 0;
  go = 0;
  px: Particle[] = [];
}
interface Bar { c: HTMLCanvasElement; read: () => number; s: BarState; w: number; h: number; d: number }

const bars = new Set<Bar>();
let fx = (Math.random() * NFX) | 0;
let raf = 0;
let last = 0;
let t = 0;
let popUntil = 0;

const hz = (a: number, b: number): number => {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

function drawBar(b: Bar, dt: number, acc: string, sec: string, mut: string, now: number): void {
  const { c, s: S } = b;
  const W = b.w, H = b.h;
  if (!(W >= 20)) return;
  const g = c.getContext('2d');
  if (!g) return;
  g.setTransform(b.d, 0, 0, b.d, 0, 0);
  g.clearRect(0, 0, W, H);
  const p = Math.min(1, Math.max(0, b.read() / 1000));
  const x0 = 8, x1 = W - 8, xh = x0 + (x1 - x0) * p, cy = H / 2, th = 3, L = xh - x0;

  if (fx !== 5) {
    g.lineCap = 'round';
    g.lineWidth = 6;
    g.globalAlpha = 0.25;
    g.strokeStyle = mut;
    g.beginPath();
    g.moveTo(x0, cy);
    g.lineTo(x1, cy);
    g.stroke();
    g.globalAlpha = 1;
  } else if (L < 1) {
    const q = 4, ty = Math.round(cy - 6);
    g.fillStyle = mut;
    g.globalAlpha = 0.26;
    for (let i = 0, n = Math.floor((x1 - x0) / q); i < n; i++) g.fillRect(x0 + i * q, ty + q, q - 1, q - 1);
    g.globalAlpha = 1;
  }

  if (now < popUntil) {
    const k = 1 - (popUntil - now) / 600;
    g.globalAlpha = (1 - k) * 0.7;
    g.strokeStyle = acc;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(xh, cy, 9 + k * 14, 0, TAU);
    g.stroke();
    g.globalAlpha = 1;
    g.lineWidth = 6;
  }
  if (L < 1) return;

  const grad = g.createLinearGradient(x0, 0, x1, 0);
  grad.addColorStop(0, acc);
  grad.addColorStop(1, sec);

  if (fx === 0) {
    g.fillStyle = grad;
    g.beginPath();
    const n = Math.max(2, (L / 3) | 0);
    for (let i = 0; i <= n; i++) {
      const x = x0 + (L * i) / n;
      g.lineTo(x, cy - th - Math.sin(x * 0.28 - t * 2.4) * 1.3 - Math.sin(x * 0.11 + t * 1.3) * 0.8);
    }
    for (let i = n; i >= 0; i--) {
      const x = x0 + (L * i) / n;
      g.lineTo(x, cy + th + Math.sin(x * 0.26 + t * 2 - 1) * 1.3 + Math.sin(x * 0.13 - t * 1.1) * 0.8);
    }
    g.closePath();
    g.fill();
    g.globalAlpha = 0.3;
    g.fillStyle = '#fff';
    for (let k = 0; k < 4; k++) {
      const x = x0 + ((t * 16 + (k * L) / 4) % L);
      g.fillRect(x, cy - 1.6 + Math.sin(t * 3 + k), 7, 1.2);
    }
  } else if (fx === 1) {
    g.strokeStyle = grad;
    g.beginPath(); g.moveTo(x0, cy); g.lineTo(xh, cy); g.stroke();
    if (now - S.at > 90) {
      S.at = now; S.arc = [];
      if (Math.random() < 0.72) {
        const n = Math.max(3, (L / 9) | 0);
        for (let i = 0; i <= n; i++) S.arc.push([x0 + (L * i) / n, cy + (i === 0 || i === n ? 0 : (Math.random() - 0.5) * 9)]);
      }
    }
    if (S.arc.length) {
      g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round';
      for (const [lw, al, col] of [[4, 0.25, acc], [1.2, 0.85, '#fff']] as Array<[number, number, string]>) {
        g.lineWidth = lw; g.globalAlpha = al; g.strokeStyle = col; g.beginPath();
        S.arc.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
        g.stroke();
      }
      g.globalCompositeOperation = 'source-over';
    }
  } else if (fx === 2) {
    g.strokeStyle = grad;
    g.beginPath(); g.moveTo(x0, cy); g.lineTo(xh, cy); g.stroke();
    if (dt > 0) {
      S.fire.push({ x: xh - Math.random() * 8, y: cy - th, vx: (Math.random() - 0.5) * 6, vy: -(14 + Math.random() * 16), l: 1, w: Math.random() });
      if (S.fire.length > 60) S.fire.splice(0, S.fire.length - 60);
    }
    g.globalCompositeOperation = 'lighter';
    for (const f of S.fire) {
      f.x += (f.vx || 0) * dt; f.y += f.vy * dt; f.l -= dt * 1.7;
      if (f.l <= 0) continue;
      const r = 1 + f.l * 2.2;
      g.globalAlpha = f.l * 0.4; g.fillStyle = acc; g.beginPath(); g.arc(f.x, f.y, r * 1.5, 0, TAU); g.fill();
      g.globalAlpha = f.l * 0.85; g.fillStyle = `hsl(${28 + (f.w || 0) * 20},100%,62%)`; g.beginPath(); g.arc(f.x, f.y, r * 0.6, 0, TAU); g.fill();
    }
    S.fire = S.fire.filter((f) => f.l > 0);
    g.globalCompositeOperation = 'source-over';
  } else if (fx === 3) {
    g.strokeStyle = grad;
    g.beginPath(); g.moveTo(x0, cy); g.lineTo(xh, cy); g.stroke();
    if (dt > 0 && Math.random() < 0.45) {
      S.bub.push({ x: x0 + Math.random() * L, y: cy, vy: -(10 + Math.random() * 12), ph: Math.random() * TAU, r: 1 + Math.random() * 2.2, l: 1 });
      if (S.bub.length > 36) S.bub.shift();
    }
    g.lineWidth = 1;
    for (const bu of S.bub) {
      bu.y += bu.vy * dt; bu.x += Math.sin(t * 3 + (bu.ph || 0)) * dt * 6; bu.l -= dt * 1.3;
      if (bu.l <= 0) continue;
      g.globalAlpha = Math.min(1, bu.l * 1.2) * 0.9; g.strokeStyle = sec;
      g.beginPath(); g.arc(bu.x, bu.y, bu.r || 1, 0, TAU); g.stroke();
    }
    S.bub = S.bub.filter((bu) => bu.l > 0);
  } else if (fx === 4) {
    if (now - S.gt > (S.go ? 75 : 260 + Math.random() * 520)) {
      S.gt = now; S.go = Math.random() < 0.55 ? 1 : 0; S.gl = [];
      if (S.go) {
        const n = 2 + ((Math.random() * 3) | 0);
        for (let i = 0; i < n; i++) S.gl.push({ x: x0 + Math.random() * L, w: 6 + Math.random() * 30, dy: (Math.random() - 0.5) * 10, dx: (Math.random() - 0.5) * 16, c: Math.random() });
      }
    }
    g.lineCap = 'butt'; g.strokeStyle = grad; g.lineWidth = 6;
    g.beginPath(); g.moveTo(x0, cy); g.lineTo(xh, cy); g.stroke();
    if (S.go) {
      g.globalCompositeOperation = 'lighter'; g.lineWidth = 3; g.globalAlpha = 0.75;
      g.strokeStyle = '#ff1744'; g.beginPath(); g.moveTo(x0 - 2, cy - 2); g.lineTo(xh - 2, cy - 2); g.stroke();
      g.strokeStyle = '#00e5ff'; g.beginPath(); g.moveTo(x0 + 2, cy + 2); g.lineTo(xh + 2, cy + 2); g.stroke();
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      for (const s of S.gl) {
        const a = Math.max(x0, s.x), bb = Math.min(xh + 12, s.x + s.w);
        if (bb <= a) continue;
        g.clearRect(a, cy - 5, bb - a, 10);
        g.fillStyle = s.c < 0.3 ? '#fff' : s.c < 0.6 ? sec : acc;
        g.fillRect(a + s.dx, cy - 3 + s.dy, bb - a, 5);
      }
    }
  } else {
    const q = 4, R = 3, ty = Math.round(cy - (R * q) / 2), ts = (t * 6) | 0;
    const pc = Math.max(0, Math.floor(L / q)), tot = Math.floor((x1 - x0) / q);
    g.fillStyle = mut; g.globalAlpha = 0.25;
    for (let i = pc; i < tot; i++) g.fillRect(x0 + i * q, ty + q, q - 1, q - 1);
    g.fillStyle = acc;
    for (let i = 0; i < pc; i++) {
      for (let r = 0; r < R; r++) {
        g.globalAlpha = r === 1 ? 1 : 0.45 + 0.5 * hz(i + r * 57, ts + (i % 4));
        g.fillRect(x0 + i * q, ty + r * q, q - 1, q - 1);
      }
    }
    if (dt > 0 && Math.random() < 0.45) {
      const up = Math.random() < 0.5;
      S.px.push({ x: x0 + Math.max(0, pc - ((Math.random() * 6) | 0)) * q, y: ty + (up ? -q : R * q), vy: up ? -1 : 1, l: 1 });
      if (S.px.length > 22) S.px.shift();
    }
    for (const p2 of S.px) {
      p2.y += p2.vy * dt * 18; p2.l -= dt * 1.4;
      if (p2.l <= 0) continue;
      g.globalAlpha = p2.l * 0.85; g.fillStyle = sec;
      g.fillRect(p2.x, ty + Math.round((p2.y - ty) / q) * q, q - 1, q - 1);
    }
    S.px = S.px.filter((p2) => p2.l > 0);
  }
  g.globalAlpha = 1;
}

function draw(dt: number): void {
  const cst = getComputedStyle(document.documentElement);
  const acc = cst.getPropertyValue('--acc').trim() || '#fb7185';
  const sec = cst.getPropertyValue('--sec').trim() || '#a78bfa';
  const mut = cst.getPropertyValue('--mut').trim() || '#a99db0';
  const now = performance.now();
  bars.forEach((b) => drawBar(b, dt, acc, sec, mut, now));
}

function loop(now: number): void {
  raf = 0;
  if (document.hidden || au.paused || isCalm()) return;
  const dt = Math.min(0.1, (now - last) / 1000);
  if (dt >= 0.032 || !last) {
    last = now;
    t += dt;
    draw(dt);
  }
  raf = requestAnimationFrame(loop);
}

function kick(): void {
  if (!raf && !isCalm() && !au.paused && !document.hidden) {
    last = 0;
    raf = requestAnimationFrame(loop);
  }
}
function once(): void {
  if (!raf) draw(0);
}

au.addEventListener('loadstart', () => {
  fx = (fx + 1 + ((Math.random() * (NFX - 1)) | 0)) % NFX;
  once();
});
au.addEventListener('play', kick);
['pause', 'timeupdate', 'seeked', 'loadedmetadata'].forEach((ev) => au.addEventListener(ev, once));
document.addEventListener('visibilitychange', () => { kick(); once(); });

function popLoop(): void {
  draw(0);
  if (performance.now() < popUntil) requestAnimationFrame(popLoop);
}

export const progressFx = {
  register(c: HTMLCanvasElement, read: () => number): () => void {
    const b: Bar = { c, read, s: new BarState(), w: 0, h: 0, d: 1 };
    const ro = new ResizeObserver(() => {
      const r = c.getBoundingClientRect();
      const d = Math.min(devicePixelRatio || 1, 2);
      b.w = r.width;
      b.h = r.height;
      b.d = d;
      c.width = Math.round(r.width * d);
      c.height = Math.round(r.height * d);
      once();
    });
    ro.observe(c);
    bars.add(b);
    once();
    kick();
    return () => { ro.disconnect(); bars.delete(b); };
  },
  once,
  kick,
  next(): void {
    fx = (fx + 1) % NFX;
    popUntil = performance.now() + 600;
    once();
    kick();
    if (!raf) popLoop();
  },
  get fx() {
    return fx;
  },
  get name() {
    return PROGRESS_FX_NAMES[fx];
  },
};
