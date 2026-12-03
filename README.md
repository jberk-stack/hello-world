# MIRAGE

A boutique analog-style **modulation pedal** you can play in the browser.

Open `index.html` (or any static server) and you get a die-cast enclosure with working knobs, a mode rotary, an LFO wave switch, a jewel LED, and a footswitch. The audio engine is Web Audio — no samples, no backend.

## Effects

| Mode | What it does |
| --- | --- |
| **Chorus** | Dual modulated delays, mild feedback |
| **Flanger** | Short delay with stronger regeneration |
| **Phaser** | Six all-pass stages |
| **Tremolo** | Amplitude LFO |
| **Vibrato** | Pitch wobble, mostly wet |
| **Univibe** | Staggered filter throb |

Knobs: **Rate**, **Depth**, **Mix**, **Feed**, **Tone**. Wave cycles sine / triangle / square.

## Play it

1. Click **Play riff** for a plucked line through the pedal, or **Use mic** to run your guitar or voice in.
2. Stomp the footswitch (or press Space) to engage.
3. Drag knobs vertically, or focus a knob and use the arrow keys.
4. Keys `1`–`6` jump modes.

Master volume lives on the bench panel; the green trace is the LFO.

## Run locally

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open `http://127.0.0.1:8000`.
