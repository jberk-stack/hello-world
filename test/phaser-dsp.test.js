import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PhaserDSP } from '../src/phaser-dsp.js';

const SR = 48000;
const base = { rate: 0.5, depth: 0, feedback: 0, mix: 1, stages: 4 };

function run(input, params) {
  const dsp = new PhaserDSP(SR);
  const l = new Float32Array(input.length);
  const r = new Float32Array(input.length);
  dsp.process(input, l, r, input.length, params);
  return { l, r };
}

function sine(f, seconds, amp = 1) {
  const x = new Float32Array(Math.floor(SR * seconds));
  for (let i = 0; i < x.length; i++) x[i] = amp * Math.sin((2 * Math.PI * f * i) / SR);
  return x;
}

const rms = (x, from = 0) => {
  let s = 0;
  for (let i = from; i < x.length; i++) s += x[i] * x[i];
  return Math.sqrt(s / (x.length - from));
};

// Gain of the effect at frequency f, measured after the filters settle.
function gainAt(f, params) {
  const x = sine(f, 0.4);
  const { l } = run(x, params);
  const skip = Math.floor(SR * 0.1);
  return rms(l, skip) / rms(x, skip);
}

const sweep = Array.from({ length: 120 }, (_, i) => 40 * Math.pow(12000 / 40, i / 119));

test('mix = 0 passes the signal through unchanged', () => {
  for (const f of [100, 700, 3000]) {
    assert.ok(Math.abs(gainAt(f, { ...base, mix: 0 }) - 1) < 1e-3);
  }
});

test('a static phaser notches the spectrum but leaves lows and highs alone', () => {
  const gains = sweep.map((f) => gainAt(f, base));
  assert.ok(Math.min(...gains) < 0.05, `deepest notch ${Math.min(...gains)}`);
  assert.ok(gainAt(40, base) > 0.95, 'low end should be unity');
  assert.ok(gainAt(11000, base) < 1.05);
});

test('more stages create more notches', () => {
  const notches = (stages) => {
    const gains = sweep.map((f) => gainAt(f, { ...base, stages }));
    let count = 0;
    for (let i = 1; i < gains.length - 1; i++) {
      if (gains[i] < gains[i - 1] && gains[i] < gains[i + 1] && gains[i] < 0.5) count++;
    }
    return count;
  };
  const n4 = notches(4);
  const n8 = notches(8);
  assert.ok(n4 >= 1, `4 stages -> ${n4} notches`);
  assert.ok(n8 > n4, `8 stages (${n8}) should beat 4 stages (${n4})`);
});

test('the LFO sweeps the notches, modulating a fixed tone', () => {
  const x = sine(1000, 4);
  const envelope = (params) => {
    const { l } = run(x, params);
    const win = 2400;
    const vals = [];
    for (let i = SR; i + win < l.length; i += win) vals.push(rms(l.subarray(i, i + win)));
    return Math.max(...vals) / Math.min(...vals);
  };
  assert.ok(envelope({ ...base, depth: 0 }) < 1.05);
  assert.ok(envelope({ ...base, depth: 1, rate: 1 }) > 2);
});

test('left and right channels sweep out of phase', () => {
  const { l, r } = run(sine(1000, 2), { ...base, depth: 1, rate: 1 });
  let diff = 0;
  for (let i = SR; i < l.length; i++) diff += Math.abs(l[i] - r[i]);
  assert.ok(diff / (l.length - SR) > 0.05);
});

test('maximum resonance on noise stays finite and bounded', () => {
  const n = SR * 3;
  const x = new Float32Array(n);
  let seed = 1;
  for (let i = 0; i < n; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    x[i] = ((seed / 0xffffffff) * 2 - 1) * 0.5;
  }
  const { l, r } = run(x, { rate: 5, depth: 1, feedback: 0.95, mix: 1, stages: 8 });
  for (const ch of [l, r]) {
    for (let i = 0; i < n; i++) assert.ok(Number.isFinite(ch[i]) && Math.abs(ch[i]) < 20);
  }
});

test('resonance deepens the notches', () => {
  const peak = (feedback) => Math.max(...sweep.map((f) => gainAt(f, { ...base, feedback })));
  assert.ok(peak(0.9) > peak(0) + 0.3);
});
