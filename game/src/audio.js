// Twinlight Atelier — every sound is synthesized with WebAudio; no files.
// The context is created lazily on the first user gesture, as browsers ask.

let ctx = null;
let master = null;
let muted = false;
let padNodes = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return true;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  try {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    return true;
  } catch {
    return false;
  }
}

export const isMuted = () => muted;
export function setMuted(value) {
  muted = Boolean(value);
  if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.03);
  return muted;
}

function tone(freq, { at = 0, dur = 0.25, type = 'sine', gain = 0.22, slide = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + 0.015);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  click() { tone(660, { dur: 0.07, type: 'triangle', gain: 0.12 }); },
  hover() { tone(880, { dur: 0.05, type: 'sine', gain: 0.04 }); },
  // A little major arpeggio, brighter the longer the streak of finds.
  found(streak = 0) {
    const base = 523.25 * Math.pow(2, Math.min(streak, 6) / 12);
    [1, 1.25, 1.5, 2].forEach((m, i) =>
      tone(base * m, { at: i * 0.07, dur: 0.34, type: 'triangle', gain: 0.2 }));
    tone(base * 3, { at: 0.28, dur: 0.4, type: 'sine', gain: 0.08 });
  },
  wrong() {
    tone(146, { dur: 0.28, type: 'sine', gain: 0.3, slide: -70 });
    tone(98, { at: 0.02, dur: 0.32, type: 'triangle', gain: 0.18, slide: -30 });
  },
  hint() {
    [1568, 2093, 2637].forEach((f, i) =>
      tone(f, { at: i * 0.09, dur: 0.5, type: 'sine', gain: 0.07 }));
  },
  complete() {
    [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) =>
      tone(f, { at: i * 0.13, dur: 0.55, type: 'triangle', gain: 0.2 }));
    tone(261.63, { dur: 1.1, type: 'sine', gain: 0.14 });
    tone(392, { at: 0.13, dur: 1.0, type: 'sine', gain: 0.1 });
  },
  timeup() {
    [392, 329.63, 261.63].forEach((f, i) =>
      tone(f, { at: i * 0.22, dur: 0.5, type: 'triangle', gain: 0.18 }));
  },
  unlock() {
    [783.99, 1046.5].forEach((f, i) => tone(f, { at: i * 0.1, dur: 0.4, type: 'triangle', gain: 0.16 }));
  },
};

/** A soft two-oscillator pad under the gallery hush; toggleable, very quiet. */
export function setPad(on) {
  if (!ctx) return false;
  if (on && !padNodes) {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(0.035, ctx.currentTime, 1.2);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 640;
    const oscs = [130.81, 196, 261.63].map((f, i) => {
      const o = ctx.createOscillator();
      o.type = i === 2 ? 'sine' : 'triangle';
      o.frequency.value = f;
      o.detune.value = i * 4 - 4;
      o.connect(filter);
      o.start();
      return o;
    });
    filter.connect(gain).connect(master);
    padNodes = { oscs, gain };
  } else if (!on && padNodes) {
    const { oscs, gain } = padNodes;
    gain.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
    setTimeout(() => oscs.forEach((o) => { try { o.stop(); } catch { /* already still */ } }), 1400);
    padNodes = null;
  }
  return Boolean(padNodes);
}
export const padOn = () => Boolean(padNodes);
