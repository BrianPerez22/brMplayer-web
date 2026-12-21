/**
 * Motor Web Audio: volumen maestro, EQ de 10 bandas (9 presets), sonido 3D (Envolvente, Sala, 8D giratorio)
 * y analizador FFT para el visualizador de 14 modos.
 */
import { au } from './element';

export const F0 = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const;
export const LB = ['32', '64', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'] as const;

export const PRESETS: Record<string, number[]> = {
  Plano: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  'Graves+': [6, 5, 4, 2, 0, 0, 0, 0, 0, 0],
  'Agudos+': [0, 0, 0, 0, 0, 1, 3, 5, 6, 6],
  Vocal: [-2, -2, -1, 1, 3, 4, 3, 1, 0, -1],
  Rock: [5, 4, 2, -1, -2, -1, 2, 4, 5, 5],
  Pop: [-1, 1, 3, 4, 3, 0, -1, -1, 1, 2],
  Electrónica: [6, 5, 2, 0, -2, 2, 1, 3, 5, 5],
  Clásica: [0, 0, 0, 0, 0, 0, -2, -2, -2, -4],
  Jazz: [3, 2, 1, 2, -2, -2, 0, 1, 2, 3],
};

export type SpatialMode = 'env' | 'sala' | 'o8';
export const MODES: Record<SpatialMode, { n: string; w: number; r: number }> = {
  env: { n: 'Envolvente', w: 1.7, r: 0.2 },
  sala: { n: 'Sala', w: 1.3, r: 0.5 },
  o8: { n: '8D giratorio', w: 1, r: 0.15 },
};

export interface EqState {
  vol: number;
  on: boolean;
  g: number[];
  pre: string;
  sp: { on: boolean; m: SpatialMode; w: number; r: number; v: number; d: number };
}

const LS_EQ = 'brm.eq';
const defState = (): EqState => ({
  vol: 1,
  on: false,
  g: F0.map(() => 0),
  pre: 'Plano',
  sp: { on: false, m: 'env', w: 1.7, r: 0.2, v: 0.12, d: 3 },
});

function loadState(): EqState {
  try {
    const raw = localStorage.getItem(LS_EQ);
    if (!raw) return defState();
    const p = JSON.parse(raw) as Partial<EqState>;
    const d = defState();
    return {
      ...d,
      ...p,
      vol: typeof p.vol === 'number' && isFinite(p.vol) ? Math.min(1, Math.max(0, p.vol)) : 1,
      g: Array.isArray(p.g) && p.g.length === F0.length ? p.g : d.g,
      sp: { ...d.sp, ...(p.sp || {}) },
    };
  } catch {
    return defState();
  }
}

export const eqState: EqState = loadState();
const save = () => localStorage.setItem(LS_EQ, JSON.stringify(eqState));

const listeners = new Set<() => void>();
let ver = 0;
export const eqSubscribe = (fn: () => void): (() => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const eqVersion = () => ver;
const emit = () => {
  ver++;
  save();
  listeners.forEach((f) => f());
};

let ac: AudioContext | null = null;
let an: AnalyserNode | null = null;
let preGain: GainNode | null = null;
let volGain: GainNode | null = null;
let dryGain: GainNode | null = null;
let wetGain: GainNode | null = null;
let panner: PannerNode | null = null;
let filters: BiquadFilterNode[] = [];
let panTimer = 0;
let angle = 0;

function createImpulse(ctx: AudioContext): AudioBuffer {
  const n = (ctx.sampleRate * 2.1) | 0;
  const buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      lp += (Math.random() * 2 - 1 - lp) * (0.9 - 0.7 * t);
      d[i] = lp * Math.pow(1 - t, 2.3);
    }
  }
  return buf;
}

export function initAudioEngine(): boolean {
  if (an) return true;
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return false;
    ac = new Ctx();
    const src = ac.createMediaElementSource(au);
    preGain = ac.createGain();
    filters = F0.map((freq, i) => {
      const f = ac!.createBiquadFilter();
      f.type = i === 0 ? 'lowshelf' : i === F0.length - 1 ? 'highshelf' : 'peaking';
      f.frequency.value = freq;
      f.Q.value = 1.1;
      return f;
    });

    src.connect(preGain);
    let node: AudioNode = preGain;
    filters.forEach((f) => {
      node.connect(f);
      node = f;
    });

    dryGain = ac.createGain();
    wetGain = ac.createGain();
    const convolver = ac.createConvolver();
    convolver.buffer = createImpulse(ac);
    panner = ac.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'linear';

    an = ac.createAnalyser();
    an.fftSize = 2048;
    an.smoothingTimeConstant = 0.8;

    volGain = ac.createGain();

    node.connect(dryGain);
    node.connect(convolver);
    convolver.connect(wetGain);
    dryGain.connect(panner);
    wetGain.connect(panner);
    panner.connect(an);
    an.connect(volGain);
    volGain.connect(ac.destination);

    applyNodes();
    if (!panTimer) {
      panTimer = window.setInterval(() => {
        if (!ac || !panner) return;
        if (eqState.sp.on && eqState.sp.m === 'o8' && !au.paused) {
          angle += 0.05 * (eqState.sp.v / 0.12);
          panner.positionX.value = Math.sin(angle) * eqState.sp.d;
          panner.positionZ.value = Math.cos(angle) * eqState.sp.d;
        } else {
          panner.positionX.value = 0;
          panner.positionZ.value = 0;
        }
      }, 45);
    }
    return true;
  } catch {
    return false;
  }
}

export function resumeAudioEngine(): void {
  if (ac && ac.state === 'suspended') void ac.resume().catch(() => {});
}

export function getAnalyser(): { ac: AudioContext; an: AnalyserNode } | null {
  if (!ac || !an) return null;
  return { ac, an };
}

function applyNodes(): void {
  if (!ac || !volGain || !preGain || !dryGain || !wetGain) return;
  volGain.gain.value = eqState.vol;
  const maxGain = eqState.on ? Math.max(0, ...eqState.g) : 0;
  preGain.gain.value = Math.pow(10, (-maxGain * 0.45) / 20);
  filters.forEach((f, i) => {
    f.gain.value = eqState.on ? eqState.g[i] : 0;
  });
  const reverbMix = eqState.sp.on ? eqState.sp.r : 0;
  dryGain.gain.value = 1 - reverbMix * 0.4;
  wetGain.gain.value = reverbMix * 0.9;
}

export const eqActions = {
  setVol(v: number) {
    eqState.vol = Math.min(1, Math.max(0, v));
    au.volume = eqState.vol;
    applyNodes();
    emit();
  },
  setOn(on: boolean) {
    initAudioEngine();
    eqState.on = on;
    applyNodes();
    emit();
  },
  setBand(i: number, db: number) {
    initAudioEngine();
    eqState.on = true;
    eqState.g[i] = Math.min(12, Math.max(-12, Math.round(db * 2) / 2));
    eqState.pre = 'Personalizado';
    applyNodes();
    emit();
  },
  setPreset(name: string) {
    const p = PRESETS[name];
    if (!p) return;
    initAudioEngine();
    eqState.on = true;
    eqState.pre = name;
    eqState.g = [...p];
    applyNodes();
    emit();
  },
  setSpatialOn(on: boolean) {
    initAudioEngine();
    eqState.sp.on = on;
    applyNodes();
    emit();
  },
  setSpatialMode(m: SpatialMode) {
    initAudioEngine();
    eqState.sp.on = true;
    eqState.sp.m = m;
    eqState.sp.w = MODES[m].w;
    eqState.sp.r = MODES[m].r;
    applyNodes();
    emit();
  },
  setSpatialSpeed(v: number) {
    eqState.sp.v = v;
    emit();
  },
  setSpatialReverb(r: number) {
    eqState.sp.r = r;
    applyNodes();
    emit();
  },
};

au.addEventListener('play', () => {
  initAudioEngine();
  resumeAudioEngine();
});
