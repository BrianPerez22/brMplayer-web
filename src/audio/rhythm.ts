import { getAnalyser } from './engine';
import { au } from './element';

type Beat = { strength: number; interval: number; side: number };
const listeners = new Set<(beat: Beat) => void>();
let frame = 0;
let disconnect: (() => void) | undefined;

// One read per frame for all visible orbs. Leave the visualizer's FFT settings intact.
function start() {
  const engine = getAnalyser();
  if (!engine) return;
  const { ac, an: source } = engine;
  // A shorter window catches quick attacks without changing the visualizer or audio output.
  const an = ac.createAnalyser();
  an.fftSize = 1024;
  an.smoothingTimeConstant = 0.18;
  source.connect(an);
  disconnect = () => source.disconnect(an);
  const bins = Math.min(an.frequencyBinCount, Math.ceil(3400 * an.fftSize / ac.sampleRate));
  const bassEnd = Math.ceil(180 * an.fftSize / ac.sampleRate);
  const spectrum = new Float32Array(bins);
  const prev = new Float32Array(bins);
  let average = 0, last = 0, hit = -Infinity, interval = 500, side = 1;

  function sample(now: number) {
    frame = requestAnimationFrame(sample);
    if (ac.state !== 'running' || au.paused || au.seeking || au.readyState < 2) return;
    const dt = now - last;
    last = now;
    if (dt > 500) {
      prev.fill(0);
      average = 0;
      hit = -Infinity;
    }
    an.getFloatFrequencyData(spectrum);
    // Spectral flux: a sustained loud note shouldn't trigger repeated jumps.
    let low = 0, mid = 0;
    for (let i = 1; i < bins; i++) {
      const level = Math.max(0, (spectrum[i] + 76) / 68);
      const rise = Math.max(0, level - prev[i]);
      if (i < bassEnd) low += rise;
      else mid += rise;
      prev[i] = level;
    }
    const flux = low / Math.max(1, bassEnd - 1) + 0.48 * mid / Math.max(1, bins - bassEnd);
    const threshold = Math.max(.022, average * 2.35);
    average += (flux - average) * (1 - Math.exp(-Math.min(dt, 80) / 430));
    const gap = now - hit;
    if (flux <= threshold || gap < 205) return;
    if (gap < 1100) interval += (gap - interval) * .55;
    hit = now;
    side *= -1;
    const strength = Math.min(1, .22 + (flux - threshold) * 5);
    const beat = { strength, interval, side };
    listeners.forEach((fn) => fn(beat));
  }
  frame = requestAnimationFrame(sample);
}

export function onBeat(fn: (beat: Beat) => void) {
  listeners.add(fn);
  // The play event can reach the store before the audio graph is connected.
  if (listeners.size === 1) frame = requestAnimationFrame(start);
  return () => {
    listeners.delete(fn);
    if (!listeners.size) {
      cancelAnimationFrame(frame);
      disconnect?.();
      disconnect = undefined;
    }
  };
}
