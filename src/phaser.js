import { PARAMS, DEFAULT_STAGES } from './phaser-dsp.js';

export { PARAMS };

// Wraps the phaser AudioWorklet with a true-bypass-style footswitch path.
export class Phaser {
  static async create(ctx) {
    await ctx.audioWorklet.addModule(new URL('./phaser-processor.js', import.meta.url));
    return new Phaser(ctx);
  }

  constructor(ctx) {
    this.ctx = ctx;
    this.bypassed = false;
    this.input = ctx.createGain();
    this.output = ctx.createGain();

    this.node = new AudioWorkletNode(ctx, 'phaser', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [2],
    });
    this.effectPath = ctx.createGain();
    this.bypassPath = ctx.createGain();
    this.bypassPath.gain.value = 0;

    // Force a mono mix into the worklet and a stereo spread of the bypass.
    this.input.channelCount = 1;
    this.input.channelCountMode = 'explicit';
    this.input.connect(this.node).connect(this.effectPath).connect(this.output);
    this.input.connect(this.bypassPath).connect(this.output);
  }

  set(name, value) {
    const param = this.node.parameters.get(name);
    if (!param) throw new Error(`Unknown phaser parameter: ${name}`);
    param.setTargetAtTime(value, this.ctx.currentTime, 0.02);
  }

  setStages(n) {
    this.node.parameters.get('stages').value = n;
  }

  setBypass(bypassed) {
    this.bypassed = bypassed;
    const t = this.ctx.currentTime;
    this.effectPath.gain.setTargetAtTime(bypassed ? 0 : 1, t, 0.008);
    this.bypassPath.gain.setTargetAtTime(bypassed ? 1 : 0, t, 0.008);
  }

  connect(dest) {
    this.output.connect(dest);
  }
}

export { DEFAULT_STAGES };
