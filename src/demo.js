// Generates a looping clean "guitar" arpeggio/strum progression with
// Karplus-Strong plucked strings, so the pedal can be tried without a guitar.

const CHORDS = [
  ['A2', 'E3', 'A3', 'C4', 'E4'],
  ['F2', 'C3', 'F3', 'A3', 'C4', 'F4'],
  ['C3', 'G3', 'C4', 'E4', 'G4'],
  ['G2', 'D3', 'G3', 'B3', 'D4'],
];

function freq(name) {
  const m = /^([A-G])(\d)/.exec(name);
  const semis = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 }[m[1]] + (Number(m[2]) - 4) * 12;
  return 440 * Math.pow(2, semis / 12);
}

function pluck(out, start, f, sr, amp, seconds) {
  const period = Math.round(sr / f);
  const buf = new Float32Array(period);
  let seed = (f * 1000) | 0;
  for (let i = 0; i < period; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    buf[i] = (seed / 0xffffffff) * 2 - 1;
  }
  const len = Math.min(out.length - start, Math.floor(seconds * sr));
  let idx = 0;
  for (let n = 0; n < len; n++) {
    const cur = buf[idx];
    const next = buf[(idx + 1) % period];
    buf[idx] = 0.4985 * (cur + next); // slight loss => natural decay
    out[start + n] += cur * amp;
    idx = (idx + 1) % period;
  }
}

export function createDemoBuffer(ctx, { bpm = 84, bars = CHORDS.length } = {}) {
  const sr = ctx.sampleRate;
  const barSec = (60 / bpm) * 4;
  const length = Math.floor(barSec * bars * sr);
  const data = new Float32Array(length);

  CHORDS.slice(0, bars).forEach((chord, bar) => {
    const t0 = bar * barSec;
    chord.forEach((name, s) => {
      const f = freq(name);
      const strumDelay = s * 0.03;
      pluck(data, Math.floor((t0 + strumDelay) * sr), f, sr, 0.22, barSec * 0.95);
    });
    // Arpeggiated notes over the sustained strum.
    const arp = chord.slice(1).map((n) => freq(n));
    for (let i = 0; i < 6; i++) {
      const f = arp[i % arp.length] * (i >= arp.length ? 2 : 1);
      pluck(data, Math.floor((t0 + barSec * 0.5 + i * (barSec / 12)) * sr), f, sr, 0.18, 1.2);
    }
  });

  let peak = 0;
  for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(data[i]));
  const gain = peak > 0 ? 0.6 / peak : 1;
  for (let i = 0; i < length; i++) data[i] *= gain;

  const buffer = ctx.createBuffer(1, length, sr);
  buffer.copyToChannel(data, 0);
  return buffer;
}
