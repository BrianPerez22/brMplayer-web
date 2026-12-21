/**
 * Visualizador imperativo de 14 modos (análisis real de audio con Web Audio AnalyserNode).
 */
import { au } from '../audio/element';
import { getAnalyser, initAudioEngine } from '../audio/engine';
import { rgbState } from '../fx/accent';

const TAU = Math.PI * 2;

export const VZ_MODES = [
  'Carátula',
  'Barras y ondas',
  'Ambiente',
  'Batería',
  'Alquimia',
  'Sol',
  'Osciloscopio',
  'Túnel',
  'Espectrograma',
  'Montañas',
  'Estrellas',
  'Fuegos',
  'Plasma',
  'Bola',
] as const;

export interface VzUi {
  mode: number;
  name: string;
  viz: boolean;
  crt: boolean;
}

let ui: VzUi = { mode: 0, name: VZ_MODES[0], viz: false, crt: false };
const subs = new Set<() => void>();
export const vzSubscribe = (fn: () => void): (() => void) => {
  subs.add(fn);
  return () => subs.delete(fn);
};
export const vzSnapshot = (): VzUi => ui;
const setUi = (p: Partial<VzUi>) => {
  ui = { ...ui, ...p };
  subs.forEach((f) => f());
};

let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let resizeObs: ResizeObserver | null = null;
let raf = 0;
let w = 0;
let h = 0;
let last = 0;
let F = new Uint8Array(1024);
let T = new Uint8Array(2048).fill(128);
let mi = 0;
let peaks = new Float32Array(64);
let rings: Float32Array[] = [];
let stars: Array<{ x: number; y: number; z: number; c: number }> = [];
let particles: Array<{ a: number; r: number; s: number; k: number }> = [];
let sparks: Array<{ x: number; y: number; vx: number; vy: number; l: number; h: number }> = [];
let drumA = new Float32Array(10);
let sunA = 0;
let mtnTimer = 0;

const S = { b: new Float32Array(96), bass: 0, mid: 0, hi: 0, lvl: 0, beat: 0, hit: 0, t: 0, dt: 0.016, hue: 340, avg: 0 };

const hs = (a: number, s: number, l: number, o = 1) => `hsla(${(((a % 360) + 360) % 360) | 0},${s}%,${l}%,${o})`;
const B = (x: number) => {
  const i = Math.max(0, Math.min(1, x)) * 95;
  const lo = i | 0;
  const f = i - lo;
  return S.b[lo] * (1 - f) + S.b[Math.min(95, lo + 1)] * f;
};
const fade = (a: number) => {
  if (!ctx) return;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = `rgba(0,0,0,${a})`;
  ctx.fillRect(0, 0, w, h);
};

function accentHue(): number {
  if (rgbState.hue != null) return rgbState.hue;
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--acc').trim();
  const m = /^#([0-9a-f]{6})$/i.exec(raw);
  if (!m) return 340;
  const r = parseInt(m[1].slice(0, 2), 16) / 255;
  const g = parseInt(m[1].slice(2, 4), 16) / 255;
  const b = parseInt(m[1].slice(4, 6), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (!d) return 340;
  const hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (hh * 60 + 360) % 360;
}

function initMode(m: number) {
  peaks = new Float32Array(64);
  rings = [];
  drumA = new Float32Array(10);
  sunA = 0;
  sparks = [];
  stars = Array.from({ length: 260 }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: 0.1 + Math.random() * 0.9, c: Math.random() * 70 }));
  particles = Array.from({ length: 160 }, () => ({ a: Math.random() * TAU, r: Math.random(), s: (Math.random() - 0.5) * 2, k: Math.random() }));
  if (ctx && (m === 7 || m === 8)) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
  }
}

function ring(cx: number, cy: number, r: number, amp: number, n: number, k: number) {
  if (!ctx) return;
  ctx.beginPath();
  for (let j = 0; j <= n; j++) {
    const a = (j / n) * TAU;
    const rr = r + ((T[(j * k) % 2048] - 128) / 128) * amp;
    if (j) ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    else ctx.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  ctx.stroke();
}

function drawFrame() {
  if (!ctx || w < 10 || h < 10 || mi === 0) return;
  const g = ctx;
  const eng = getAnalyser();
  if (eng) {
    eng.an.getByteFrequencyData(F);
    eng.an.getByteTimeDomainData(T);
    const maxB = Math.min(F.length - 1, 680);
    for (let i = 0; i < 96; i++) {
      const a = Math.floor(Math.pow(i / 96, 1.8) * maxB);
      const b = Math.max(a + 1, Math.floor(Math.pow((i + 1) / 96, 1.8) * maxB));
      let sum = 0;
      for (let j = a; j < b && j < F.length; j++) sum += F[j];
      const v = sum / Math.max(1, b - a) / 255;
      S.b[i] = S.b[i] * 0.55 + v * 0.45;
    }
    const bass = S.b.slice(0, 12).reduce((a, c) => a + c, 0) / 12;
    const mid = S.b.slice(12, 48).reduce((a, c) => a + c, 0) / 36;
    const hi = S.b.slice(48, 96).reduce((a, c) => a + c, 0) / 48;
    S.bass = bass;
    S.mid = mid;
    S.hi = hi;
    S.lvl = bass * 0.5 + mid * 0.35 + hi * 0.15;
    S.hit = bass > S.avg * 1.28 && bass > 0.25 ? 1 : 0;
    S.avg = S.avg * 0.94 + bass * 0.06;
    S.beat = S.hit ? 1 : S.beat * 0.88;
  } else {
    // Pulso suave de reserva si Web Audio aún no se ha desbloqueado
    for (let i = 0; i < 96; i++) S.b[i] = Math.max(0.05, Math.sin(S.t * 2 + i * 0.2) * 0.12 + 0.14);
    S.bass = 0.2; S.mid = 0.18; S.hi = 0.12; S.lvl = 0.18; S.beat *= 0.9; S.hit = 0;
  }
  S.hue = accentHue();

  const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.46;

  switch (mi) {
    case 1: {
      fade(1);
      const n = w < 520 ? 36 : 64, bw = w / n, gh = h * 0.78;
      const gr = g.createLinearGradient(0, h, 0, h * 0.1);
      gr.addColorStop(0, hs(S.hue, 90, 44)); gr.addColorStop(1, hs(S.hue + 68, 95, 64));
      for (let i = 0; i < n; i++) {
        const v = B(i / (n - 1));
        peaks[i] = Math.max(v, peaks[i] - S.dt * 0.45);
        g.fillStyle = gr; g.fillRect(i * bw + 1, h - v * gh, bw - 2, v * gh);
        g.fillStyle = '#fff'; g.fillRect(i * bw + 1, h - peaks[i] * gh - 4, bw - 2, 2.5);
      }
      g.globalCompositeOperation = 'lighter'; g.lineWidth = 2.5; g.strokeStyle = hs(S.hue + 170, 95, 68, 0.85);
      g.beginPath();
      for (let x = 0; x <= w; x += 4) {
        const y = h * 0.34 + ((T[((x / w) * 1024) | 0] - 128) / 128) * h * 0.2;
        if (x) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.stroke(); g.globalCompositeOperation = 'source-over';
      break;
    }
    case 2: {
      fade(0.2); g.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 8; k++) {
        const v = B((k / 8) * 0.8);
        const x = w * (0.5 + 0.38 * Math.sin(S.t * 0.15 * (k + 1) + k * 2));
        const y = h * (0.5 + 0.38 * Math.cos(S.t * 0.12 * (k + 2) + k * 1.7));
        const r = Math.min(w, h) * (0.18 + v * 0.48 + S.beat * 0.12);
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, hs(S.hue + k * 42, 90, 56, 0.3 + v * 0.42));
        gr.addColorStop(1, hs(S.hue + k * 42, 90, 50, 0));
        g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      g.globalCompositeOperation = 'source-over';
      break;
    }
    case 3: {
      fade(0.2); g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round';
      for (let k = 0; k < 9; k++) {
        const v = B((k / 9) * 0.85), n = 3 + (k % 5), r = R * (0.12 + k * 0.1) * (1 + v * 0.28 + S.beat * 0.12);
        drumA[k] += S.dt * (k % 2 ? 1 : -1) * (0.3 + k * 0.1 + v * 2.4);
        g.strokeStyle = hs(S.hue + k * 36, 95, 58, 0.38 + v * 0.6); g.lineWidth = 1.5 + v * 6.5; g.beginPath();
        for (let j = 0; j <= n; j++) {
          const a = drumA[k] + (j / n) * TAU, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
          if (j) g.lineTo(x, y); else g.moveTo(x, y);
        }
        g.stroke();
      }
      g.globalCompositeOperation = 'source-over';
      break;
    }
    case 4: {
      fade(0.14); g.globalCompositeOperation = 'lighter';
      for (const p of particles) {
        const v = B(p.k * 0.9);
        p.a += p.s * S.dt * (0.6 + S.hi * 4.5 + v * 2);
        const rad = R * (0.14 + 0.78 * p.r) * (1 + v * 0.55 + S.beat * 0.25);
        const x = cx + Math.cos(p.a) * rad * 1.1;
        const y = cy + Math.sin(p.a * 1.3 + p.k * 3) * rad * 0.85;
        g.fillStyle = hs(S.hue + p.k * 120, 95, 62, 0.35 + v * 0.65);
        g.beginPath(); g.arc(x, y, 1.3 + v * 4.5, 0, TAU); g.fill();
      }
      g.globalCompositeOperation = 'source-over';
      break;
    }
    case 5: {
      fade(0.26); sunA += S.dt * (0.16 + S.mid * 1.2); g.globalCompositeOperation = 'lighter';
      const r0 = R * 0.3 * (1 + S.beat * 0.14), n = 108;
      g.lineCap = 'round'; g.lineWidth = Math.max(2, (R * TAU * 0.3) / n);
      for (let i = 0; i < n; i++) {
        const m = i < n / 2 ? i / (n / 2) : (n - i) / (n / 2), v = B(m * 0.92);
        const a = sunA + (i / n) * TAU, c = Math.cos(a), s = Math.sin(a), l = v * R * 0.65 + 2;
        g.strokeStyle = hs(S.hue + m * 120, 95, 52 + v * 20, 0.85);
        g.beginPath(); g.moveTo(cx + c * r0, cy + s * r0); g.lineTo(cx + c * (r0 + l), cy + s * (r0 + l)); g.stroke();
      }
      g.lineWidth = 2; g.strokeStyle = hs(S.hue + 160, 100, 70, 0.9); ring(cx, cy, r0 * 0.8, r0 * 0.45, 96, 16);
      g.globalCompositeOperation = 'source-over';
      break;
    }
    case 6: {
      fade(0.22); g.globalCompositeOperation = 'lighter';
      g.strokeStyle = 'rgba(60,255,120,.08)'; g.lineWidth = 1; g.beginPath();
      for (let i = 1; i < 8; i++) { g.moveTo((w / 8) * i, 0); g.lineTo((w / 8) * i, h); g.moveTo(0, (h / 8) * i); g.lineTo(w, (h / 8) * i); }
      g.stroke();
      for (const [lw, al] of [[7, 0.12], [2, 0.9]]) {
        g.lineWidth = lw; g.strokeStyle = `rgba(90,255,140,${al})`; g.beginPath();
        for (let i = 0; i < 1024; i += 2) {
          const x = cx + ((T[i] - 128) / 128) * w * 0.46;
          const y = cy + ((T[i + 48] - 128) / 128) * h * 0.46;
          if (i) g.lineTo(x, y); else g.moveTo(x, y);
        }
        g.stroke();
      }
      g.globalCompositeOperation = 'source-over';
      break;
    }
    case 7: {
      g.globalCompositeOperation = 'source-over'; g.save(); g.globalAlpha = 0.9; g.translate(cx, cy);
      g.rotate(0.006 + Math.sin(S.t * 0.4) * 0.01);
      const z = 1.015 + S.bass * 0.032 + S.beat * 0.02;
      g.scale(z, z); g.drawImage(g.canvas, -cx, -cy, w, h); g.restore(); fade(0.04);
      g.globalCompositeOperation = 'lighter';
      g.lineWidth = 3; g.strokeStyle = hs(S.hue, 100, 62, 0.9); ring(cx, cy, R * 0.45 * (1 + S.beat * 0.3), R * 0.25, 96, 20);
      g.globalCompositeOperation = 'source-over';
      break;
    }
    case 8: {
      const dx = 2;
      g.globalCompositeOperation = 'source-over'; g.drawImage(g.canvas, -dx, 0, w, h);
      for (let y = 0; y < h; y += 3) {
        const v = B(1 - y / h);
        g.fillStyle = hs(270 - v * 250 + S.hue * 0.15, 100, Math.min(62, v * 72));
        g.fillRect(w - dx, y, dx, 3);
      }
      if (S.hit) { g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(w - dx, 0, dx, h); }
      break;
    }
    case 9: {
      mtnTimer += S.dt;
      if (mtnTimer > 0.07) {
        mtnTimer = 0;
        const a = new Float32Array(56);
        for (let i = 0; i < 56; i++) a[i] = B(i / 55);
        rings.unshift(a);
        if (rings.length > 28) rings.pop();
      }
      fade(1);
      const x0 = w * 0.1, ww = w * 0.8, top = h * 0.22, bot = h * 0.9;
      g.lineWidth = 1.6;
      for (let k = rings.length - 1; k >= 0; k--) {
        const y = bot - ((bot - top) * k) / 28, q = 1 - k / 28, r = rings[k];
        g.beginPath(); g.moveTo(x0, y);
        for (let i = 0; i < 56; i++) g.lineTo(x0 + (i / 55) * ww, y - r[i] * h * 0.26 * Math.pow(Math.sin((i / 55) * Math.PI), 0.7) * (1 - (k / 28) * 0.4));
        g.lineTo(x0 + ww, y); g.closePath(); g.fillStyle = '#000'; g.fill();
        g.strokeStyle = hs(S.hue + k * 3.5, 92, 48 + q * 28, 0.28 + q * 0.72); g.stroke();
      }
      break;
    }
    case 10: {
      fade(0.25); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
      const sp = (0.45 + S.bass * 1.8 + S.beat * 1.5) * S.dt, m = Math.max(w, h) * 0.32;
      for (const s of stars) {
        s.z -= sp;
        const x1 = cx + (s.x / s.z) * m, y1 = cy + (s.y / s.z) * m;
        if (!isFinite(x1 + y1 + s.z) || s.z < 0.04 || Math.abs(x1 - cx) > w * 0.8 || Math.abs(y1 - cy) > h * 0.8) {
          s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; s.z = 1; continue;
        }
        const q = 1 - s.z;
        g.strokeStyle = hs(S.hue + s.c, 92, 65, q);
        g.lineWidth = 1 + q * 2.5;
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 + (x1 - cx) * 0.08, y1 + (y1 - cy) * 0.08); g.stroke();
      }
      g.globalCompositeOperation = 'source-over';
      break;
    }
    case 11: {
      fade(0.18); g.globalCompositeOperation = 'lighter';
      if (S.hit || Math.random() < 0.03 + S.bass * 0.08) {
        const fx = Math.random() * w * 0.7 + w * 0.15, fy = Math.random() * h * 0.55 + h * 0.15, fh = S.hue + Math.random() * 140;
        for (let i = 0; i < 28; i++) {
          const a = Math.random() * TAU, sp = 60 + Math.random() * 160;
          sparks.push({ x: fx, y: fy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, l: 1, h: fh });
        }
        if (sparks.length > 260) sparks.splice(0, sparks.length - 260);
      }
      for (const sp of sparks) {
        sp.x += sp.vx * S.dt; sp.y += sp.vy * S.dt; sp.vy += 80 * S.dt; sp.l -= S.dt * 1.1;
        if (sp.l <= 0) continue;
        g.fillStyle = hs(sp.h, 95, 62, sp.l);
        g.beginPath(); g.arc(sp.x, sp.y, 1.5 + sp.l * 2.5, 0, TAU); g.fill();
      }
      sparks = sparks.filter((sp) => sp.l > 0);
      g.globalCompositeOperation = 'source-over';
      break;
    }
    case 12: {
      fade(0.24);
      const step = 16;
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const v = Math.sin(x * 0.014 + S.t * 1.4) + Math.cos(y * 0.016 - S.t * 1.2) + Math.sin((x + y) * 0.008 + S.bass * 3);
          const hue = S.hue + v * 58;
          g.fillStyle = hs(hue, 92, 46 + S.lvl * 22, 0.78);
          g.fillRect(x, y, step - 1, step - 1);
        }
      }
      break;
    }
    default: {
      fade(0.22); g.globalCompositeOperation = 'lighter';
      const r = R * (0.42 + S.bass * 0.34 + S.beat * 0.16);
      const gr = g.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 1.3);
      gr.addColorStop(0, hs(S.hue + 40, 100, 74, 0.92));
      gr.addColorStop(0.55, hs(S.hue, 95, 56, 0.55));
      gr.addColorStop(1, hs(S.hue - 40, 95, 42, 0));
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r * 1.3, 0, TAU); g.fill();
      g.lineWidth = 2.5; g.strokeStyle = hs(S.hue + 140, 100, 74, 0.85);
      ring(cx, cy, r * 0.92, r * 0.35, 96, 18);
      g.globalCompositeOperation = 'source-over';
    }
  }
}

function loop(now: number) {
  if (!canvas || mi === 0 || document.documentElement.dataset.motion === 'off') { raf = 0; return; }
  const dt = Math.min(0.05, Math.max(0.001, (now - (last || now)) / 1000));
  last = now;
  S.dt = dt;
  S.t += dt;
  drawFrame();
  raf = requestAnimationFrame(loop);
}

export const vz = {
  attach(c: HTMLCanvasElement | null) {
    resizeObs?.disconnect();
    resizeObs = null;
    canvas = c;
    ctx = c ? c.getContext('2d') : null;
    if (c) {
      resizeObs = new ResizeObserver(() => {
        this.resize();
      });
      resizeObs.observe(c);
      this.resize();
      if (mi > 0 && !raf && document.documentElement.dataset.motion !== 'off') {
        initAudioEngine();
        last = 0;
        raf = requestAnimationFrame(loop);
      }
    } else if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  },
  resize() {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const dpr = Math.min(devicePixelRatio || 1, 1.75);
    w = Math.max(1, Math.round(r.width));
    h = Math.max(1, Math.round(r.height));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  },
  setMode(m: number) {
    mi = ((m % VZ_MODES.length) + VZ_MODES.length) % VZ_MODES.length;
    setUi({ mode: mi, name: VZ_MODES[mi], viz: mi !== 0, crt: mi === 6 });
    requestAnimationFrame(() => {
      this.resize();
      initMode(mi);
      if (mi > 0 && canvas && document.documentElement.dataset.motion !== 'off') {
        initAudioEngine();
        if (!raf) {
          last = 0;
          raf = requestAnimationFrame(loop);
        }
      } else if (mi === 0 && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    });
    if (!au.paused) initAudioEngine();
  },
  step(delta: number) {
    this.setMode(mi + delta);
  },
};
