const MODES = [
  { id: "chorus", label: "CHO", name: "Chorus" },
  { id: "flanger", label: "FLA", name: "Flanger" },
  { id: "phaser", label: "PHA", name: "Phaser" },
  { id: "tremolo", label: "TRE", name: "Tremolo" },
  { id: "vibrato", label: "VIB", name: "Vibrato" },
  { id: "vibe", label: "VIBE", name: "Univibe" },
];

const WAVES = ["sine", "triangle", "square"];

const state = {
  rate: 0.42,
  depth: 0.62,
  mix: 0.55,
  feed: 0.22,
  tone: 0.64,
  mode: 0,
  wave: "sine",
  engaged: false,
  master: 0.72,
  playing: false,
  micOn: false,
};

const knobMap = {
  rate: { min: 0, max: 1, step: 0.01 },
  depth: { min: 0, max: 1, step: 0.01 },
  mix: { min: 0, max: 1, step: 0.01 },
  feed: { min: 0, max: 1, step: 0.01 },
  tone: { min: 0, max: 1, step: 0.01 },
};

function rateHz(v) {
  return 0.08 * Math.pow(16 / 0.08, v);
}

function toneHz(v) {
  return 420 * Math.pow(6200 / 420, v);
}

class PedalEngine {
  constructor() {
    this.ctx = null;
    this.nodes = {};
    this.fxNodes = [];
    this.riffTimer = 0;
    this.micStream = null;
    this.micSource = null;
  }

  async ensure() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") await this.ctx.resume();
      return;
    }
    const ctx = new AudioContext();
    this.ctx = ctx;

    const input = ctx.createGain();
    const dry = ctx.createGain();
    const wet = ctx.createGain();
    const fxIn = ctx.createGain();
    const fxOut = ctx.createGain();
    const tone = ctx.createBiquadFilter();
    const master = ctx.createGain();
    const merger = ctx.createChannelMerger(2);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;

    tone.type = "lowpass";
    tone.Q.value = 0.7;

    input.connect(dry);
    dry.connect(master);
    input.connect(tone);
    tone.connect(fxIn);
    fxOut.connect(wet);
    wet.connect(master);
    master.connect(analyser);
    master.connect(ctx.destination);

    this.nodes = { input, dry, wet, fxIn, fxOut, tone, master, merger, analyser };
    this.buildEffect();
    this.applyMix();
    this.setMaster(state.master);
  }

  clearEffect() {
    for (const node of this.fxNodes) {
      try {
        node.disconnect();
      } catch {
        /* already disconnected */
      }
      if (typeof node.stop === "function") {
        try {
          node.stop();
        } catch {
          /* already stopped */
        }
      }
    }
    this.fxNodes = [];
    try {
      this.nodes.fxIn.disconnect();
    } catch {
      /* first build */
    }
  }

  buildEffect() {
    if (!this.ctx) return;
    this.clearEffect();
    this.delayL = null;
    this.delayR = null;
    this.feedback = null;
    this.phaserFilters = null;
    this.trem = null;
    this.vibeFilters = null;
    this.stagger = null;
    const { ctx } = this;
    const { fxIn, fxOut } = this.nodes;
    const mode = MODES[state.mode].id;
    const lfo = ctx.createOscillator();
    lfo.type = state.wave;
    lfo.frequency.value = rateHz(state.rate);
    const lfoGain = ctx.createGain();
    lfo.connect(lfoGain);
    this.fxNodes.push(lfo, lfoGain);
    this.lfo = lfo;
    this.lfoGain = lfoGain;

    if (mode === "chorus" || mode === "flanger" || mode === "vibrato") {
      const delayL = ctx.createDelay(0.08);
      const delayR = ctx.createDelay(0.08);
      const fb = ctx.createGain();
      const inv = ctx.createGain();
      const split = ctx.createGain();
      inv.gain.value = -1;
      fxIn.connect(split);
      split.connect(delayL);
      split.connect(delayR);
      delayL.connect(fxOut);
      delayR.connect(fxOut);
      delayL.connect(fb);
      fb.connect(delayL);
      lfoGain.connect(delayL.delayTime);
      lfo.connect(inv);
      const lfoGainR = ctx.createGain();
      inv.connect(lfoGainR);
      lfoGainR.connect(delayR.delayTime);
      this.fxNodes.push(delayL, delayR, fb, inv, split, lfoGainR);
      this.delayL = delayL;
      this.delayR = delayR;
      this.feedback = fb;
    } else if (mode === "phaser") {
      let current = fxIn;
      const filters = [];
      for (let i = 0; i < 6; i += 1) {
        const ap = ctx.createBiquadFilter();
        ap.type = "allpass";
        ap.Q.value = 3.2;
        ap.frequency.value = 280 + i * 260;
        const g = ctx.createGain();
        lfo.connect(g);
        g.connect(ap.frequency);
        current.connect(ap);
        current = ap;
        filters.push(ap, g);
      }
      const fb = ctx.createGain();
      current.connect(fxOut);
      current.connect(fb);
      fb.connect(fxIn);
      this.fxNodes.push(...filters, fb);
      this.phaserFilters = filters.filter((n) => n.frequency);
      this.feedback = fb;
    } else if (mode === "tremolo") {
      const trem = ctx.createGain();
      trem.gain.value = 1;
      fxIn.connect(trem);
      trem.connect(fxOut);
      lfoGain.connect(trem.gain);
      this.fxNodes.push(trem);
      this.trem = trem;
    } else if (mode === "vibe") {
      const stages = [];
      let current = fxIn;
      const stagger = ctx.createDelay(1);
      lfo.connect(stagger);
      for (let i = 0; i < 4; i += 1) {
        const lp = ctx.createBiquadFilter();
        lp.type = i % 2 === 0 ? "lowpass" : "allpass";
        lp.Q.value = 2.4;
        lp.frequency.value = 480 + i * 420;
        const g = ctx.createGain();
        (i % 2 === 0 ? lfo : stagger).connect(g);
        g.connect(lp.frequency);
        current.connect(lp);
        current = lp;
        stages.push(lp, g);
      }
      const fb = ctx.createGain();
      current.connect(fxOut);
      current.connect(fb);
      fb.connect(fxIn);
      this.fxNodes.push(stagger, fb, ...stages);
      this.stagger = stagger;
      this.vibeFilters = stages.filter((n) => n.frequency);
      this.feedback = fb;
    }

    lfo.start();
    this.applyParams();
  }

  applyParams() {
    if (!this.ctx) return;
    const hz = rateHz(state.rate);
    if (this.lfo) this.lfo.frequency.setTargetAtTime(hz, this.ctx.currentTime, 0.04);
    if (this.lfo) this.lfo.type = state.wave;
    if (this.nodes.tone) {
      this.nodes.tone.frequency.setTargetAtTime(toneHz(state.tone), this.ctx.currentTime, 0.04);
    }
    if (this.stagger) {
      this.stagger.delayTime.setTargetAtTime(Math.min(0.9, 1 / (4 * hz)), this.ctx.currentTime, 0.05);
    }

    const mode = MODES[state.mode].id;
    const depth = state.depth;

    if (this.delayL && this.delayR) {
      const base = mode === "flanger" ? 0.0022 : mode === "vibrato" ? 0.006 : 0.013;
      const sweep = mode === "flanger" ? 0.0048 * depth : 0.0075 * depth;
      this.delayL.delayTime.setTargetAtTime(base, this.ctx.currentTime, 0.03);
      this.delayR.delayTime.setTargetAtTime(base + 0.0012, this.ctx.currentTime, 0.03);
      this.lfoGain.gain.setTargetAtTime(sweep, this.ctx.currentTime, 0.03);
      if (this.feedback) {
        const fb = mode === "flanger" ? state.feed * 0.72 : state.feed * 0.28;
        this.feedback.gain.setTargetAtTime(fb, this.ctx.currentTime, 0.03);
      }
    }

    if (this.phaserFilters) {
      this.lfoGain.gain.value = 0;
      this.phaserFilters.forEach((filter, i) => {
        filter.frequency.setTargetAtTime(240 + i * 240, this.ctx.currentTime, 0.04);
      });
      this.fxNodes.forEach((node) => {
        if (node.gain && node !== this.feedback && node !== this.lfoGain) {
          node.gain.setTargetAtTime(220 + depth * 720, this.ctx.currentTime, 0.04);
        }
      });
      if (this.feedback) this.feedback.gain.setTargetAtTime(state.feed * 0.55, this.ctx.currentTime, 0.04);
    }

    if (this.trem) {
      this.trem.gain.setTargetAtTime(1 - depth * 0.48, this.ctx.currentTime, 0.03);
      this.lfoGain.gain.setTargetAtTime(depth * 0.48, this.ctx.currentTime, 0.03);
    }

    if (this.vibeFilters) {
      this.fxNodes.forEach((node) => {
        if (node.gain && node !== this.feedback && node !== this.lfoGain) {
          node.gain.setTargetAtTime(180 + depth * 900, this.ctx.currentTime, 0.04);
        }
      });
      if (this.feedback) this.feedback.gain.setTargetAtTime(state.feed * 0.4, this.ctx.currentTime, 0.04);
    }

    this.applyMix();
  }

  applyMix() {
    if (!this.nodes.dry) return;
    const wet = state.engaged ? state.mix : 0;
    const dry = state.engaged ? 1 - state.mix * 0.85 : 1;
    const t = this.ctx.currentTime;
    this.nodes.wet.gain.setTargetAtTime(wet, t, 0.03);
    this.nodes.dry.gain.setTargetAtTime(dry, t, 0.03);
  }

  setMaster(v) {
    if (!this.nodes.master) return;
    this.nodes.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
  }

  setMode() {
    this.buildEffect();
  }

  setWave() {
    if (this.lfo) this.lfo.type = state.wave;
  }

  playPluck(midi, when, dur) {
    const { ctx } = this;
    const freq = 440 * 2 ** ((midi - 69) / 12);
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const noise = ctx.createBufferSource();
    const noiseGain = ctx.createGain();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.04), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;

    osc.type = "sawtooth";
    osc2.type = "triangle";
    osc.frequency.value = freq;
    osc2.frequency.value = freq * 2.002;
    filter.type = "lowpass";
    filter.frequency.value = 1400;
    filter.Q.value = 1.2;
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(0.22, when + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    noiseGain.gain.setValueAtTime(0.12, when);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.03);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.nodes.input);
    noise.buffer = buffer;
    noise.connect(noiseGain);
    noiseGain.connect(filter);

    osc.start(when);
    osc2.start(when);
    noise.start(when);
    osc.stop(when + dur + 0.02);
    osc2.stop(when + dur + 0.02);
    noise.stop(when + 0.04);
  }

  startRiff() {
    if (!this.ctx) return;
    this.stopRiff();
    const notes = [
      [52, 0.34],
      [55, 0.34],
      [59, 0.34],
      [64, 0.62],
      [62, 0.32],
      [59, 0.32],
      [57, 0.34],
      [55, 0.7],
      [59, 0.34],
      [64, 0.34],
      [67, 0.5],
      [64, 0.7],
    ];
    const loop = () => {
      if (!state.playing) return;
      let t = this.ctx.currentTime + 0.04;
      for (const [midi, dur] of notes) {
        this.playPluck(midi, t, dur);
        t += dur;
      }
      this.riffTimer = window.setTimeout(loop, (t - this.ctx.currentTime) * 1000);
    };
    loop();
  }

  stopRiff() {
    window.clearTimeout(this.riffTimer);
  }

  async toggleMic() {
    await this.ensure();
    if (state.micOn) {
      this.micStream?.getTracks().forEach((track) => track.stop());
      this.micSource?.disconnect();
      this.micSource = null;
      this.micStream = null;
      state.micOn = false;
      return;
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.micStream = stream;
    this.micSource = this.ctx.createMediaStreamSource(stream);
    this.micSource.connect(this.nodes.input);
    state.micOn = true;
  }
}

const engine = new PedalEngine();

function renderTicks() {
  document.querySelectorAll(".knob-ticks").forEach((el) => {
    el.innerHTML = "";
    for (let i = 0; i < 11; i += 1) {
      const tick = document.createElement("span");
      tick.style.transform = `rotate(${-135 + i * 27}deg)`;
      el.appendChild(tick);
    }
  });
}

function knobAngle(value) {
  return -135 + value * 270;
}

function modeAngle(index) {
  return -135 + index * 54;
}

function syncKnobs() {
  for (const param of Object.keys(knobMap)) {
    const root = document.querySelector(`.knob[data-param="${param}"]`);
    const cap = root.querySelector(".knob-cap");
    const dial = root.querySelector(".knob-dial");
    cap.style.transform = `rotate(${knobAngle(state[param])}deg)`;
    dial.setAttribute("aria-valuenow", String(Math.round(state[param] * 100)));
  }
  const modeCap = document.querySelector(".mode-cap");
  const modeDial = document.querySelector(".mode-dial");
  modeCap.style.transform = `rotate(${modeAngle(state.mode)}deg)`;
  modeDial.setAttribute("aria-valuenow", String(state.mode));
  modeDial.setAttribute("aria-valuetext", MODES[state.mode].name);
  document.querySelectorAll("#modeLegend [data-mode]").forEach((btn) => {
    btn.setAttribute("aria-selected", String(Number(btn.dataset.mode) === state.mode));
  });
  document.getElementById("waveToggle").dataset.wave = state.wave;
  document.getElementById("led").dataset.on = String(state.engaged);
  const fs = document.getElementById("footswitch");
  fs.setAttribute("aria-pressed", String(state.engaged));
  fs.setAttribute("aria-label", state.engaged ? "Bypass. Effect is on." : "Bypass. Effect is off.");
}

function statusText() {
  const silent = !state.playing && !state.micOn;
  const source = state.playing ? "riff" : state.micOn ? "mic" : "silent";
  const bypass = state.engaged ? "engaged" : "bypassed";
  return `${MODES[state.mode].name} · ${rateHz(state.rate).toFixed(2)} Hz · ${bypass} · ${source}`;
}

function refresh() {
  syncKnobs();
  document.getElementById("status").textContent = statusText();
  document.getElementById("scopeRate").textContent = `${rateHz(state.rate).toFixed(2)} Hz`;
  document.getElementById("playBtn").textContent = state.playing ? "Stop riff" : "Play riff";
  document.getElementById("micBtn").setAttribute("aria-pressed", String(state.micOn));
  document.getElementById("micBtn").textContent = state.micOn ? "Mic on" : "Use mic";
}

function attachKnob(root, param) {
  const dial = root.querySelector(".knob-dial");
  let dragging = false;
  let startY = 0;
  let startVal = 0;

  const apply = (next) => {
    const { min, max } = knobMap[param];
    state[param] = Math.min(max, Math.max(min, next));
    engine.applyParams();
    refresh();
  };

  dial.addEventListener("pointerdown", (event) => {
    dragging = true;
    startY = event.clientY;
    startVal = state[param];
    dial.setPointerCapture(event.pointerId);
  });
  dial.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    const delta = (startY - event.clientY) / 140;
    apply(startVal + delta);
  });
  dial.addEventListener("pointerup", () => {
    dragging = false;
  });
  dial.addEventListener("dblclick", () => apply(0.5));
  dial.addEventListener("keydown", (event) => {
    const step = event.shiftKey ? 0.08 : 0.03;
    if (event.key === "ArrowUp" || event.key === "ArrowRight") {
      event.preventDefault();
      apply(state[param] + step);
    }
    if (event.key === "ArrowDown" || event.key === "ArrowLeft") {
      event.preventDefault();
      apply(state[param] - step);
    }
  });
}

function attachMode() {
  const dial = document.querySelector(".mode-dial");
  let dragging = false;
  let moved = false;
  let startY = 0;
  let startMode = 0;
  const apply = (index) => {
    const next = Math.min(5, Math.max(0, Math.round(index)));
    if (next === state.mode) {
      refresh();
      return;
    }
    state.mode = next;
    engine.setMode();
    refresh();
  };
  dial.addEventListener("pointerdown", (event) => {
    dragging = true;
    moved = false;
    startY = event.clientY;
    startMode = state.mode;
    dial.setPointerCapture(event.pointerId);
  });
  dial.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    if (Math.abs(event.clientY - startY) > 4) moved = true;
    apply(startMode + (startY - event.clientY) / 28);
  });
  dial.addEventListener("pointerup", () => {
    dragging = false;
  });
  dial.addEventListener("click", () => {
    if (moved) return;
    apply((state.mode + 1) % 6);
  });
  dial.addEventListener("keydown", (event) => {
    if (event.key === "ArrowUp" || event.key === "ArrowRight") {
      event.preventDefault();
      apply(state.mode + 1);
    }
    if (event.key === "ArrowDown" || event.key === "ArrowLeft") {
      event.preventDefault();
      apply(state.mode - 1);
    }
  });
  document.getElementById("modeLegend").addEventListener("click", (event) => {
    const btn = event.target.closest("[data-mode]");
    if (!btn) return;
    apply(Number(btn.dataset.mode));
  });
}

function attachWave() {
  const toggle = document.getElementById("waveToggle");
  toggle.addEventListener("click", () => {
    const i = WAVES.indexOf(state.wave);
    state.wave = WAVES[(i + 1) % WAVES.length];
    engine.setWave();
    engine.applyParams();
    refresh();
  });
}

function attachFootswitch() {
  const btn = document.getElementById("footswitch");
  btn.addEventListener("pointerdown", () => btn.classList.add("is-down"));
  window.addEventListener("pointerup", () => btn.classList.remove("is-down"));
  btn.addEventListener("click", async () => {
    await engine.ensure();
    state.engaged = !state.engaged;
    engine.applyMix();
    refresh();
  });
}

async function toggleRiff() {
  await engine.ensure();
  state.playing = !state.playing;
  if (state.playing) engine.startRiff();
  else engine.stopRiff();
  refresh();
}

function drawScope() {
  const canvas = document.getElementById("scope");
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  let phase = 0;

  const paint = () => {
    const hz = rateHz(state.rate);
    phase += (hz * Math.PI * 2) / 60;
    ctx.fillStyle = "#070b08";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = state.engaged ? "#7dffa6" : "#2f5a40";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x < w; x += 1) {
      const t = phase + (x / w) * Math.PI * 4;
      let y;
      if (state.wave === "square") y = Math.sign(Math.sin(t));
      else if (state.wave === "triangle") y = (2 / Math.PI) * Math.asin(Math.sin(t));
      else y = Math.sin(t);
      const amp = 0.18 + state.depth * 0.28;
      const py = h / 2 - y * h * amp;
      if (x === 0) ctx.moveTo(x, py);
      else ctx.lineTo(x, py);
    }
    ctx.stroke();
    const led = document.getElementById("led");
    if (state.engaged) {
      const pulse = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(phase) * state.depth);
      led.style.filter = `brightness(${pulse})`;
    } else {
      led.style.filter = "none";
    }
    requestAnimationFrame(paint);
  };
  paint();
}

function bindTransport() {
  document.getElementById("playBtn").addEventListener("click", toggleRiff);
  document.getElementById("micBtn").addEventListener("click", async () => {
    try {
      await engine.toggleMic();
    } catch {
      document.getElementById("status").textContent = "Mic permission was blocked";
      return;
    }
    refresh();
  });
  document.getElementById("master").addEventListener("input", async (event) => {
    state.master = Number(event.target.value) / 100;
    await engine.ensure();
    engine.setMaster(state.master);
  });
  window.addEventListener("keydown", async (event) => {
    if (event.target.matches("input, textarea")) return;
    if (event.code === "Space") {
      event.preventDefault();
      document.getElementById("footswitch").click();
    }
    if (event.key >= "1" && event.key <= "6") {
      state.mode = Number(event.key) - 1;
      await engine.ensure();
      engine.setMode();
      refresh();
    }
  });
}

renderTicks();
document.querySelectorAll(".knob[data-param]").forEach((el) => attachKnob(el, el.dataset.param));
attachMode();
attachWave();
attachFootswitch();
bindTransport();
refresh();
drawScope();
