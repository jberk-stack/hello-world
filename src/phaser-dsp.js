// Phaser DSP core. Pure JS with no Web Audio dependencies so the same code runs
// in an AudioWorklet and in Node tests.
//
// Each channel is a chain of up to 8 first-order all-pass filters whose corner
// frequencies are swept by a sine LFO. The chain output is fed back to its
// input (resonance) and summed with the dry signal, which carves moving notches
// into the spectrum. The right channel uses an LFO 90 degrees ahead of the left
// for a wide stereo sweep.

export const MAX_STAGES = 8;

export const PARAMS = {
  rate: { min: 0.05, max: 10, def: 0.5, log: true, unit: 'Hz' },
  depth: { min: 0, max: 1, def: 0.8, unit: '' },
  feedback: { min: 0, max: 0.95, def: 0.4, unit: '' },
  mix: { min: 0, max: 1, def: 1, unit: '' },
};

export const DEFAULT_STAGES = 4;
export const CENTER_HZ = 700;
const SWEEP_OCTAVES = 2; // +/- octaves around CENTER_HZ at depth = 1
const COEF_INTERVAL = 8; // samples between all-pass coefficient updates

// Staggering the corner frequencies spreads the notches apart. Without it every
// stage lands on the same frequency and the effect collapses into one deep dip.
const STAGE_RATIOS = [1, 1.35, 1.8, 2.4, 3.2, 4.3, 5.7, 7.6];

class Chain {
  constructor() {
    this.x1 = new Float64Array(MAX_STAGES);
    this.y1 = new Float64Array(MAX_STAGES);
    this.coef = new Float64Array(MAX_STAGES);
    this.fb = 0;
  }

  process(input, stages) {
    let s = input;
    for (let i = 0; i < stages; i++) {
      const a = this.coef[i];
      const y = a * s + this.x1[i] - a * this.y1[i];
      this.x1[i] = s;
      this.y1[i] = y;
      s = y;
    }
    return s;
  }
}

export class PhaserDSP {
  constructor(sampleRate) {
    this.sampleRate = sampleRate;
    this.phase = 0;
    this.left = new Chain();
    this.right = new Chain();
    this.counter = 0;
    this.lfoL = 0;
    this.lfoR = 0;
    this.updateCoefficients(0, 0);
  }

  updateCoefficients(depth, lfoL, lfoR = lfoL) {
    const nyquistLimit = this.sampleRate * 0.45;
    for (const [chain, lfo] of [
      [this.left, lfoL],
      [this.right, lfoR],
    ]) {
      const base = CENTER_HZ * Math.pow(2, lfo * depth * SWEEP_OCTAVES);
      for (let i = 0; i < MAX_STAGES; i++) {
        const f = Math.min(base * STAGE_RATIOS[i], nyquistLimit);
        const t = Math.tan((Math.PI * f) / this.sampleRate);
        chain.coef[i] = (t - 1) / (t + 1);
      }
    }
  }

  // Processes `length` samples of mono `input` into `outL` / `outR`.
  // `p` holds { rate, depth, feedback, mix, stages }.
  process(input, outL, outR, length, p) {
    const stages = Math.max(2, Math.min(MAX_STAGES, Math.round(p.stages) & ~1));
    const fbAmount = Math.max(0, Math.min(0.97, p.feedback));
    const mix = Math.max(0, Math.min(1, p.mix));
    const wetGain = 0.5 * mix;
    const dryGain = 1 - wetGain;
    const inc = (2 * Math.PI * p.rate) / this.sampleRate;

    for (let n = 0; n < length; n++) {
      if (this.counter === 0) {
        this.lfoL = Math.sin(this.phase);
        this.lfoR = Math.sin(this.phase + Math.PI / 2);
        this.updateCoefficients(p.depth, this.lfoL, this.lfoR);
      }
      this.counter = (this.counter + 1) % COEF_INTERVAL;
      this.phase += inc;
      if (this.phase > 2 * Math.PI) this.phase -= 2 * Math.PI;

      const x = input[n];
      // tanh keeps the resonant loop bounded instead of blowing up.
      const l = this.left.process(x + Math.tanh(this.left.fb * fbAmount), stages);
      const r = this.right.process(x + Math.tanh(this.right.fb * fbAmount), stages);
      this.left.fb = l;
      this.right.fb = r;

      outL[n] = x * dryGain + l * wetGain;
      outR[n] = x * dryGain + r * wetGain;
    }
  }
}
