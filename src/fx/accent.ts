/**
 * Motor de color tonal Caelestia × brplayer:
 * - Soporta modo 'cover' (extracción dinámica desde carátula), 'orb' (paleta manual), y 'system' (paleta Caelestia/desktop).
 * - Incluye la bolita RGB y sincronización del favicon SVG.
 */
import { progressFx } from './progressFx';

export type AccentMode = 'cover' | 'orb' | 'system';

const PAL: Array<[string, string]> = [
  ['#fb7185', '#a78bfa'],
  ['#60a5fa', '#2dd4bf'],
  ['#4ade80', '#38bdf8'],
  ['#fbbf24', '#fb7185'],
  ['#c084fc', '#f472b6'],
  ['#22d3ee', '#818cf8'],
  ['#f472b6', '#fb923c'],
  ['#f43f5e', '#8b5cf6'],
];

const LS_MODE = 'brm.accMode';
const LS_IDX = 'brm.accIdx';
const LS_CUSTOM = 'brm.accCustom';

export const rgbState: { hue: number | null } = { hue: null };

let accMode: AccentMode = (localStorage.getItem(LS_MODE) as AccentMode) || 'cover';
let accIdx = Number(localStorage.getItem(LS_IDX) || 0) % PAL.length;
let customHex = localStorage.getItem(LS_CUSTOM) || '';
let systemPalette: { primary: string; secondary?: string } | null = null;
let held = false;
let lp = 0;
let rgbRAF = 0;
let prevAcc = '';
let prevSec = '';
let rgbCol = '';
let rgbSec = '';
let rgbScopes: Array<HTMLElement | null> | null = null;
let lastFavicon = '';

const subs = new Set<() => void>();
export const subscribeAccent = (fn: () => void): (() => void) => {
  subs.add(fn);
  return () => subs.delete(fn);
};
const notify = () => subs.forEach((f) => f());

export const getAccentMode = (): AccentMode => accMode;

function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  return [
    parseInt(m[1].slice(0, 2), 16),
    parseInt(m[1].slice(2, 4), 16),
    parseInt(m[1].slice(4, 6), 16),
  ];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  const l = (max + min) / 2;
  if (!d) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0));
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [(h * 60) % 360, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toH = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${toH(r)}${toH(g)}${toH(b)}`;
}

function lum(c: string): number {
  const rgb = hexToRgb(c);
  if (!rgb) return 0.3;
  const f = rgb.map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2];
}

function applyColors(primary: string, secondary?: string): void {
  const rs = document.documentElement.style;
  const sec = secondary || shiftHue(primary, 52);
  rs.setProperty('--acc', primary);
  rs.setProperty('--sec', sec);
  rs.setProperty('--on-acc', lum(primary) > 0.42 ? '#1a0c14' : '#ffffff');
  syncFavicon(primary);
  progressFx.once();
}

function shiftHue(hex: string, deg: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return '#a78bfa';
  const [h, s, l] = rgbToHsl(rgb[0], rgb[1], rgb[2]);
  return hslToHex(h + deg, Math.max(0.55, Math.min(0.85, s)), Math.max(0.56, Math.min(0.72, l)));
}

export function syncFavicon(color?: string): void {
  const c = color || getComputedStyle(document.documentElement).getPropertyValue('--acc').trim() || '#fb7185';
  if (c === lastFavicon) return;
  lastFavicon = c;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="18" fill="${c}"/><path d="M17 15L26.5 24.5H37.5L47 15L50 32.5L32 51L14 32.5L17 15Z" fill="#FFFFFF"/><circle cx="25.5" cy="32" r="2.1" fill="${c}"/><circle cx="38.5" cy="32" r="2.1" fill="${c}"/><path d="M29.5 42.5H34.5L32 45.8L29.5 42.5Z" fill="${c}"/></svg>`;
  let link = document.querySelector<HTMLLinkElement>('link[rel~="icon"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.type = 'image/svg+xml';
  link.href = `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function initAccent(): void {
  if (accMode === 'system' && systemPalette) {
    applyColors(systemPalette.primary, systemPalette.secondary);
    return;
  }
  if (customHex) {
    applyColors(customHex);
  } else {
    const [p, s] = PAL[accIdx];
    applyColors(p, s);
  }
}

export function setAccentMode(mode: AccentMode): void {
  accMode = mode;
  localStorage.setItem(LS_MODE, mode);
  if (mode === 'system' && systemPalette) {
    applyColors(systemPalette.primary, systemPalette.secondary);
  } else if (mode === 'orb') {
    const [p, s] = PAL[accIdx];
    applyColors(customHex || p, customHex ? undefined : s);
  }
  notify();
}

export function applySystemPalette(primary: string, secondary?: string): void {
  systemPalette = { primary, secondary };
  if (accMode === 'system' && !rgbRAF) {
    applyColors(primary, secondary);
  }
}

/** Extrae color dominante de una carátula (estilo Caelestia wallpaper theming). */
export async function applyCoverPalette(url: string | null): Promise<void> {
  if (accMode !== 'cover' || rgbRAF || !url) return;
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error('img'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = 24;
    canvas.height = 24;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, 24, 24);
    const data = ctx.getImageData(0, 0, 24, 24).data;
    let bestH = 345, bestS = 0.72, bestScore = -1;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 180) continue;
      const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
      if (l < 0.14 || l > 0.88 || s < 0.2) continue;
      const score = s * (1 - Math.abs(l - 0.52) * 1.4);
      if (score > bestScore) {
        bestScore = score;
        bestH = h;
        bestS = Math.min(0.88, Math.max(0.55, s));
      }
    }
    const isLight = document.documentElement.dataset.theme === 'light' ||
      (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: light)').matches);
    const primary = hslToHex(bestH, bestS, isLight ? 0.46 : 0.67);
    const secondary = hslToHex(bestH + 46, Math.max(0.52, bestS * 0.85), isLight ? 0.5 : 0.72);
    applyColors(primary, secondary);
  } catch {
    // conservar color actual si CORS o imagen falla
  }
}

export function tapBall(): void {
  if (held) {
    held = false;
    return;
  }
  accMode = 'orb';
  localStorage.setItem(LS_MODE, 'orb');
  accIdx = (accIdx + 1) % PAL.length;
  customHex = '';
  localStorage.setItem(LS_IDX, String(accIdx));
  localStorage.removeItem(LS_CUSTOM);
  const [p, s] = PAL[accIdx];
  applyColors(p, s);
  notify();
}

export function rgbStart(per = 580, scopes?: Array<HTMLElement | null>): void {
  if (rgbRAF) return;
  rgbScopes = scopes || null;
  const rs = document.documentElement.style;
  prevAcc = rs.getPropertyValue('--acc');
  prevSec = rs.getPropertyValue('--sec');
  const t0 = performance.now();
  document.documentElement.classList.add('rgb');
  const step = (now: number) => {
    const hue = ((now - t0) / per * 60) % 360;
    rgbCol = hslToHex(hue, 0.86, 0.64);
    rgbSec = hslToHex(hue + 56, 0.82, 0.68);
    if (!rgbScopes) rgbState.hue = hue;
    if (rgbScopes) {
      rgbScopes.forEach((el) => {
        if (!el) return;
        el.style.setProperty('--acc', rgbCol);
        el.style.setProperty('--sec', rgbSec);
      });
    } else {
      rs.setProperty('--acc', rgbCol);
      rs.setProperty('--sec', rgbSec);
      syncFavicon(rgbCol);
    }
    progressFx.once();
    rgbRAF = requestAnimationFrame(step);
  };
  rgbRAF = requestAnimationFrame(step);
}

export function rgbStop(keep = true): void {
  clearTimeout(lp);
  if (!rgbRAF) return;
  cancelAnimationFrame(rgbRAF);
  rgbRAF = 0;
  rgbState.hue = null;
  document.documentElement.classList.remove('rgb');
  if (rgbScopes) {
    rgbScopes.forEach((el) => {
      el?.style.removeProperty('--acc');
      el?.style.removeProperty('--sec');
    });
    rgbScopes = null;
    progressFx.once();
    return;
  }
  if (keep && rgbCol) {
    customHex = rgbCol;
    localStorage.setItem(LS_CUSTOM, rgbCol);
    accMode = 'orb';
    localStorage.setItem(LS_MODE, 'orb');
    applyColors(rgbCol, rgbSec);
  } else if (prevAcc) {
    applyColors(prevAcc, prevSec || undefined);
  }
  notify();
}

export const isRgb = () => !!rgbRAF;

export const orbHold = {
  down(): void {
    held = false;
    clearTimeout(lp);
    lp = window.setTimeout(() => {
      held = true;
      rgbStart();
    }, 420);
  },
  up(): void {
    rgbStop(true);
  },
};
