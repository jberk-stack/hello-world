import { Phaser, PARAMS, DEFAULT_STAGES } from './phaser.js';
import { createDemoBuffer } from './demo.js';

const $ = (sel) => document.querySelector(sel);
const statusEl = $('#status');
const powerBtn = $('#power');
const sourceSel = $('#source');
const footBtn = $('#foot');
const led = $('#led');
const scope = $('#scope');

const state = {
  ctx: null,
  phaser: null,
  analyser: null,
  source: null,
  stream: null,
  values: Object.fromEntries(Object.entries(PARAMS).map(([k, p]) => [k, p.def])),
  stages: DEFAULT_STAGES,
  active: true,
};

function setStatus(msg, isError = false) {
  statusEl.textContent = msg;
  statusEl.classList.toggle('error', isError);
}

// ---- Knobs ---------------------------------------------------------------

const toNorm = (p, v) => (p.log ? Math.log(v / p.min) / Math.log(p.max / p.min) : (v - p.min) / (p.max - p.min));
const fromNorm = (p, n) => (p.log ? p.min * Math.pow(p.max / p.min, n) : p.min + n * (p.max - p.min));

function format(name, v) {
  if (name === 'rate') return `${v.toFixed(2)} Hz`;
  return `${Math.round(v * 100)}%`;
}

function renderKnob(el, name) {
  const norm = toNorm(PARAMS[name], state.values[name]);
  el.style.setProperty('--angle', `${-135 + norm * 270}deg`);
  el.setAttribute('aria-valuemin', '0');
  el.setAttribute('aria-valuemax', '100');
  el.setAttribute('aria-valuenow', String(Math.round(norm * 100)));
  el.setAttribute('aria-valuetext', format(name, state.values[name]));
  document.querySelector(`output[data-for="${name}"]`).textContent = format(name, state.values[name]);
}

function setParam(el, name, norm) {
  const clamped = Math.min(1, Math.max(0, norm));
  state.values[name] = fromNorm(PARAMS[name], clamped);
  renderKnob(el, name);
  state.phaser?.set(name, state.values[name]);
}

for (const el of document.querySelectorAll('.knob')) {
  const name = el.dataset.param;
  renderKnob(el, name);

  let startY = 0;
  let startNorm = 0;
  el.addEventListener('pointerdown', (e) => {
    el.setPointerCapture(e.pointerId);
    startY = e.clientY;
    startNorm = toNorm(PARAMS[name], state.values[name]);
  });
  el.addEventListener('pointermove', (e) => {
    if (!el.hasPointerCapture(e.pointerId)) return;
    setParam(el, name, startNorm + (startY - e.clientY) / 160);
  });
  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    setParam(el, name, toNorm(PARAMS[name], state.values[name]) - Math.sign(e.deltaY) * 0.03);
  }, { passive: false });
  el.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 0.1 : 0.02;
    const cur = toNorm(PARAMS[name], state.values[name]);
    const moves = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step, PageUp: 0.1, PageDown: -0.1, Home: -1, End: 1 };
    if (!(e.key in moves)) return;
    e.preventDefault();
    setParam(el, name, cur + moves[e.key]);
  });
  el.addEventListener('dblclick', () => setParam(el, name, toNorm(PARAMS[name], PARAMS[name].def)));
}

for (const btn of document.querySelectorAll('[data-stages]')) {
  btn.addEventListener('click', () => {
    state.stages = Number(btn.dataset.stages);
    for (const b of document.querySelectorAll('[data-stages]')) {
      b.setAttribute('aria-checked', String(b === btn));
    }
    state.phaser?.setStages(state.stages);
  });
}

// ---- Footswitch ----------------------------------------------------------

function renderFoot() {
  led.classList.toggle('on', state.active);
  footBtn.setAttribute('aria-pressed', String(state.active));
}
footBtn.addEventListener('click', () => {
  state.active = !state.active;
  renderFoot();
  state.phaser?.setBypass(!state.active);
});
renderFoot();

// ---- Audio engine --------------------------------------------------------

async function connectSource() {
  state.source?.stop?.();
  state.source?.disconnect();
  state.stream?.getTracks().forEach((t) => t.stop());
  state.source = null;
  state.stream = null;

  if (sourceSel.value === 'demo') {
    const src = state.ctx.createBufferSource();
    src.buffer = createDemoBuffer(state.ctx);
    src.loop = true;
    src.connect(state.phaser.input);
    src.start();
    state.source = src;
    setStatus('Playing the demo guitar loop. Turn the knobs, or click the footswitch to compare.');
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
    });
    const src = state.ctx.createMediaStreamSource(stream);
    src.connect(state.phaser.input);
    state.source = src;
    state.stream = stream;
    setStatus('Live input connected. Use headphones to avoid feedback.');
  } catch (err) {
    sourceSel.value = 'demo';
    setStatus(`Could not open the input device (${err.message}). Falling back to the demo loop.`, true);
    await connectSource();
  }
}

async function power() {
  if (state.ctx) {
    if (state.ctx.state === 'running') {
      await state.ctx.suspend();
      powerBtn.textContent = 'Power on';
      powerBtn.setAttribute('aria-pressed', 'false');
    } else {
      await state.ctx.resume();
      powerBtn.textContent = 'Power off';
      powerBtn.setAttribute('aria-pressed', 'true');
    }
    return;
  }

  try {
    state.ctx = new AudioContext({ latencyHint: 'interactive' });
    state.phaser = await Phaser.create(state.ctx);
    for (const [k, v] of Object.entries(state.values)) state.phaser.set(k, v);
    state.phaser.setStages(state.stages);
    state.phaser.setBypass(!state.active);

    state.analyser = state.ctx.createAnalyser();
    state.analyser.fftSize = 4096;
    state.analyser.smoothingTimeConstant = 0.8;
    state.phaser.connect(state.analyser);
    state.analyser.connect(state.ctx.destination);

    await connectSource();
    await state.ctx.resume();
    powerBtn.textContent = 'Power off';
    powerBtn.setAttribute('aria-pressed', 'true');
    requestAnimationFrame(draw);
  } catch (err) {
    state.ctx = null;
    setStatus(`Audio engine failed to start: ${err.message}`, true);
  }
}

powerBtn.addEventListener('click', power);
sourceSel.addEventListener('change', () => state.ctx && connectSource());

// ---- Spectrum display ----------------------------------------------------

const g = scope.getContext('2d');
function draw() {
  requestAnimationFrame(draw);
  const { width: W, height: H } = scope;
  g.fillStyle = '#0e0e12';
  g.fillRect(0, 0, W, H);
  if (!state.analyser) return;

  const bins = new Float32Array(state.analyser.frequencyBinCount);
  state.analyser.getFloatFrequencyData(bins);
  const nyq = state.ctx.sampleRate / 2;
  const fMin = 40;
  const fMax = 12000;

  g.strokeStyle = '#2a2a33';
  g.fillStyle = '#6f6f7c';
  g.font = '11px system-ui';
  for (const f of [100, 500, 1000, 5000, 10000]) {
    const x = (Math.log(f / fMin) / Math.log(fMax / fMin)) * W;
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, H);
    g.stroke();
    g.fillText(f >= 1000 ? `${f / 1000}k` : String(f), x + 3, H - 4);
  }

  g.beginPath();
  g.strokeStyle = '#f08a1d';
  g.lineWidth = 2;
  for (let x = 0; x < W; x++) {
    const f = fMin * Math.pow(fMax / fMin, x / W);
    const bin = Math.min(bins.length - 1, Math.round((f / nyq) * bins.length));
    const db = Math.max(-100, Math.min(-10, bins[bin]));
    const y = H - ((db + 100) / 90) * (H - 16) - 16;
    if (x === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  g.lineWidth = 1;
}
