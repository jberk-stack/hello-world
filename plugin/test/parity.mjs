// Verifies the C++ DSP (plugin/Source/PhaserDSP.h) matches the JS DSP (src/phaser-dsp.js).
// usage: node plugin/test/parity.mjs <path-to-dsp_test-binary>
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PhaserDSP } from '../../src/phaser-dsp.js';

const bin = process.argv[2];
if (!bin) {
  console.error('usage: node parity.mjs <dsp_test binary>');
  process.exit(2);
}

const out = join(mkdtempSync(join(tmpdir(), 'phaser-parity-')), 'ref.bin');
execFileSync(bin, ['--dump', out]);
const ref = new Float32Array(new Uint8Array(readFileSync(out)).buffer);

const N = 8192;
const x = new Float32Array(N);
let seed = 1;
for (let i = 0; i < N; i++) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  x[i] = ((seed / 0xffffffff) * 2 - 1) * 0.5;
}

const sets = [
  { rate: 0.5, depth: 0.8, feedback: 0.4, mix: 1.0, stages: 4 },
  { rate: 4.0, depth: 1.0, feedback: 0.9, mix: 0.7, stages: 8 },
  { rate: 0.1, depth: 0.3, feedback: 0.0, mix: 0.5, stages: 6 },
];

let worst = 0;
sets.forEach((p, s) => {
  const dsp = new PhaserDSP(48000);
  const l = new Float32Array(N);
  const r = new Float32Array(N);
  dsp.process(x, l, r, N, p);
  const off = s * 2 * N;
  for (let i = 0; i < N; i++) {
    worst = Math.max(worst, Math.abs(l[i] - ref[off + i]), Math.abs(r[i] - ref[off + N + i]));
  }
});

console.log(`max |JS - C++| over ${sets.length * 2 * N} samples: ${worst.toExponential(3)}`);
if (!(worst < 1e-5)) {
  console.error('parity check FAILED');
  process.exit(1);
}
console.log('parity check passed');
