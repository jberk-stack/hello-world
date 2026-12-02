# Phase Shifter - a phaser pedal for electric guitar

A browser-based phaser pedal built on the Web Audio API and an AudioWorklet. It has
a built-in demo guitar loop, or you can plug a guitar into an audio interface and use it live.

## Run

```bash
npm start        # serves http://127.0.0.1:8000
npm test         # DSP unit tests (Node 20+)
```

Open the page, click **Power on**, and pick a source. For live playing use headphones and a
low-latency audio interface; echo cancellation, noise suppression and AGC are disabled on the input.

## Use it in Logic Pro

The same phaser is also available as an Audio Unit / VST3 plugin: see [plugin/README.md](plugin/README.md).

## Controls

| Control | Effect |
| --- | --- |
| Rate | LFO speed, 0.05 - 10 Hz |
| Depth | How far (up to +/- 2 octaves around 700 Hz) the all-pass corner frequencies sweep |
| Resonance | Feedback around the all-pass chain; deepens and sharpens the notches |
| Mix | Blends the phase-shifted signal with the dry signal (100% = full notches) |
| Stages | 4, 6 or 8 all-pass stages (2, 3 or 4 notches) |
| Footswitch | Effect on/off with click-free crossfade; the LED shows the state |

Knobs: drag vertically, scroll, or use arrow / PageUp / PageDown / Home / End keys. Double-click resets.

## How it works

`src/phaser-dsp.js` holds the DSP: per channel, a chain of first-order all-pass filters with staggered
corner frequencies, swept by a sine LFO (right channel 90 degrees ahead for stereo width), with a
`tanh`-limited feedback loop. It is summed with the dry signal to produce moving notches.
`src/phaser-processor.js` runs it in an AudioWorklet, and `src/phaser.js` adds the bypass path.
