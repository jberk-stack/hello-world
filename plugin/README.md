# Phase Shifter - Audio Unit / VST3 plugin

The phaser from the web app as a real plugin, built with [JUCE](https://juce.com). On macOS it builds an
**Audio Unit** (what Logic Pro loads), plus VST3 and a standalone app. On Linux/Windows it builds VST3 and standalone.

## Install in Logic Pro (macOS)

You need Xcode command line tools (`xcode-select --install`) and CMake (`brew install cmake`).

```bash
cmake -S plugin -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release -j 8
```

The first configure downloads JUCE 8.0.8, so it needs internet access. The build copies the plugin to
`~/Library/Audio/Plug-Ins/Components/Phase Shifter.component` (and the VST3 to `~/Library/Audio/Plug-Ins/VST3`).

Then:

1. Validate it (optional but recommended): `auval -v aufx Phsr Pdlb`
2. Open Logic Pro. It scans new Audio Units on launch (or use *Logic Pro > Settings > Plug-in Manager > Reset & Rescan Selection*).
3. On a guitar track, click an empty Audio FX slot, then pick **AU Effects > PhaseShifter > Phase Shifter**
   (mono -> stereo, mono, or stereo).

The CI workflow (`.github/workflows/plugin.yml`) builds the universal (arm64 + x86_64) plugin on a macOS runner, runs
`auval`, and uploads a zip as a build artifact if you would rather download than compile.

If Logic does not show the plugin, check *Plug-in Manager* for a failed validation, and run `auval -v aufx Phsr Pdlb` to see why.

## Parameters

| Parameter | Range | Notes |
| --- | --- | --- |
| Rate | 0.05 - 10 Hz (log) | LFO speed |
| Depth | 0 - 100% | Sweep width, up to +/- 2 octaves around 700 Hz |
| Resonance | 0 - 100% | Feedback around the all-pass chain |
| Mix | 0 - 100% | Dry / phase-shifted blend |
| Stages | 4, 6, 8 | Number of all-pass stages |
| Bypass | on/off | Host-linked bypass with a 10 ms crossfade |

All parameters are automatable from Logic. Mono input is spread to stereo (the right LFO runs 90 degrees ahead);
stereo input processes each side independently.

## Tests

```bash
cmake -S plugin -B build -DCMAKE_BUILD_TYPE=Release   # add -DPHASER_BUILD_PLUGIN=OFF to skip JUCE
cmake --build build
ctest --test-dir build --output-on-failure
```

- `dsp_unit`: notches, stages, LFO, stereo, stability and block-size invariance of `Source/PhaserDSP.h`
- `dsp_js_parity`: the C++ DSP is compared sample-for-sample with the web app's `src/phaser-dsp.js` (needs Node)
- `processor_host_less`: runs the real plugin processor (bypass, layouts, state save/restore, output vs the DSP core)

## Layout

- `Source/PhaserDSP.h` - JUCE-free DSP, a port of `src/phaser-dsp.js`
- `Source/PluginProcessor.*` - parameters, bus layouts, smoothing, bypass crossfade
- `Source/PluginEditor.*` - orange pedal UI
