import { PhaserDSP, PARAMS, DEFAULT_STAGES, MAX_STAGES } from './phaser-dsp.js';

class PhaserProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    const k = (name, p) => ({
      name,
      defaultValue: p.def,
      minValue: p.min,
      maxValue: p.max,
      automationRate: 'k-rate',
    });
    return [
      k('rate', PARAMS.rate),
      k('depth', PARAMS.depth),
      k('feedback', PARAMS.feedback),
      k('mix', PARAMS.mix),
      {
        name: 'stages',
        defaultValue: DEFAULT_STAGES,
        minValue: 2,
        maxValue: MAX_STAGES,
        automationRate: 'k-rate',
      },
    ];
  }

  constructor() {
    super();
    this.dsp = new PhaserDSP(sampleRate);
    this.p = {};
  }

  process(inputs, outputs, parameters) {
    const out = outputs[0];
    const input = inputs[0]?.[0];
    const n = out[0].length;
    if (!input) {
      for (const ch of out) ch.fill(0);
      return true;
    }
    for (const name of ['rate', 'depth', 'feedback', 'mix', 'stages']) {
      this.p[name] = parameters[name][0];
    }
    this.dsp.process(input, out[0], out[1] ?? out[0], n, this.p);
    return true;
  }
}

registerProcessor('phaser', PhaserProcessor);
