// Teaching simulations. Controls -> live visual -> readout -> one "what to notice" line.
import { molarity, equilibriumShift, cellPotential, faraday } from './chemistry/simulations.js';
import * as SOLUTION_MODEL from './chemistry/simDemoModels.js?v=20261129-sim-v22';

const $ = (s, r) => r.querySelector(s), $$ = (s, r) => [...r.querySelectorAll(s)];
const frame = (id, controls, stage, readout, notice) => `
  <div class="sim-grid" data-sim="${id}">
    <div class="sim-controls">${controls}</div>
    <div>
      <div class="sim-stage">${stage}</div>
      <dl class="sim-readout">${readout}</dl>
      <p class="sim-notice">${notice}</p>
    </div>
  </div>`;
const range = (name, label, value, min, max, step) =>
  `<label class="wd-field">${label}<input type="range" data-k="${name}" min="${min}" max="${max}" step="${step}" value="${value}"><output data-o="${name}">${value}</output></label>`;
const buttons = (name, items, first) =>
  `<div class="wd-field"><span>${name}</span><div class="wd-btns">${items.map((x, i) => `<button type="button" class="sim-token" data-k="${name}" data-v="${x}" aria-pressed="${i === 0}">${x}</button>`).join('')}</div></div>`;
const val = (r, k) => Number($(`[data-k="${k}"]`, r)?.value || 0);
const selected = (r, k) => $$(`[data-k="${k}"]`, r).find((b) => b.getAttribute('aria-pressed') === 'true')?.dataset.v || '';
const wireTokens = (r, fn) => {
  $$('.sim-token', r).forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.k;
    $$('.sim-token', r).filter((x) => x.dataset.k === k).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    fn();
  }));
};
const wireRanges = (r, fn) => {
  $$('input[type="range"]', r).forEach((i) => i.addEventListener('input', () => {
    const out = $(`[data-o="${i.dataset.k}"]`, r);
    if (out) out.textContent = i.value;
    fn();
  }));
};

export function molaritySim(host) {
  const { createSolutionState, stepSolution, setSolution, solutionCaption } = SOLUTION_MODEL;
  const W = 300, H = 300, dpr = Math.min(2, window.devicePixelRatio || 1);
  let state = createSolutionState(0.15, 0.25), rafId = null, last = 0, io = null, mo = null;
  const reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const presets = [
    ['dilute', 'Dilute (0.20 M)', () => setSolution(state, 0.05, 0.25)],
    ['moderate', 'Moderate (0.60 M)', () => setSolution(state, 0.15, 0.25)],
    ['concentrated', 'Concentrated (1.20 M)', () => setSolution(state, 0.30, 0.25)],
    ['solute', 'Add Solute (+0.20 mol)', () => setSolution(state, state.moles + 0.20, state.volumeL)],
    ['water', 'Add Water (+0.25 L)', () => setSolution(state, state.moles, state.volumeL + 0.25)],
    ['reset', 'Reset', () => { state = createSolutionState(0.15, 0.25); return state; }],
  ];
  host.innerHTML = `<div class="wd-body sim-one-click"><div class="sim-presets" role="group" aria-label="Solution presets">
      ${presets.map(([id, label]) => `<button type="button" class="btn sim-preset" data-sol="${id}">${label}</button>`).join('')}
    </div>
    <canvas width="${W * dpr}" height="${H * dpr}" style="width:100%;height:auto;max-width:100%" role="img" aria-label="Graduated beaker animating solute dissolving into solution"></canvas>
    <dl class="sim-readout"><div><dt>Moles n</dt><dd data-r="moles">–</dd></div><div><dt>Volume V</dt><dd data-r="vol">–</dd></div><div><dt>Molarity M = n/V</dt><dd data-r="conc">–</dd></div></dl>
    <p class="sim-caption" data-r="caption" role="status" aria-live="polite"></p></div>`;
  const cv = $('canvas', host), g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  function M() { const e = state.t * state.t * (3 - 2 * state.t); return state.fromM + (state.toM - state.fromM) * e; }
  function draw() {
    const m = M(), fill = Math.min(0.78, 0.25 + m * 0.28), top = H - 20 - fill * H;
    g.clearRect(0, 0, W, H); g.fillStyle = '#FDFBF5'; g.fillRect(0, 0, W, H);
    // beaker
    g.strokeStyle = '#231f20'; g.lineWidth = 2; g.beginPath(); g.moveTo(70, 30); g.lineTo(82, H - 20); g.lineTo(W - 82, H - 20); g.lineTo(W - 70, 30); g.stroke();
    // solution tint deepens with concentration
    g.fillStyle = `rgba(11, 110, 117, ${Math.min(0.5, 0.12 + m * 0.22)})`; g.fillRect(84, top, W - 168, H - 20 - top);
    g.strokeStyle = '#5A737A'; g.lineWidth = 1; g.beginPath(); g.moveTo(84, top); g.lineTo(W - 84, top); g.stroke();
    // graduation marks
    g.strokeStyle = '#C9D8D5'; for (let i = 1; i <= 4; i++) { const y = H - 20 - (i / 5) * H; g.beginPath(); g.moveTo(W - 92, y); g.lineTo(W - 82, y); g.stroke(); }
    // solute particles dispersed in liquid
    const e = state.t, count = Math.min(26, Math.round(6 + m * 12));
    g.fillStyle = '#D55F2A';
    for (let i = 0; i < count; i++) {
      const fall = Math.min(1, e * 2), x = 100 + ((i * 43) % (W - 200)), y = (top + 8 + ((i * 29) % Math.max(12, H - 30 - top))) * fall + 30 * (1 - fall);
      g.beginPath(); g.arc(x, y, 4, 0, 6.283); g.fill();
    }
  }
  function sync() {
    $('[data-r="moles"]', host).textContent = state.moles.toFixed(2) + ' mol';
    $('[data-r="vol"]', host).textContent = state.volumeL.toFixed(2) + ' L';
    $('[data-r="conc"]', host).textContent = M().toFixed(2) + ' M';
    $('[data-r="caption"]', host).textContent = solutionCaption(M());
    draw();
  }
  function loop(now) {
    if (!host.isConnected) { rafId = null; return; }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
    stepSolution(state, dt); draw(); $('[data-r="conc"]', host).textContent = M().toFixed(2) + ' M';
    if (state.t < 1) rafId = requestAnimationFrame(loop); else { rafId = null; sync(); }
  }
  function play() {
    if (reduce?.matches) state.t = 1; // reduced motion: snap readout/visual to end state
    sync();
    if (reduce?.matches) return;
    if (rafId != null) cancelAnimationFrame(rafId);
    last = 0; rafId = requestAnimationFrame(loop);
  }
  $$('[data-sol]', host).forEach((b) => b.addEventListener('click', () => {
    const item = presets.find(([id]) => id === b.dataset.sol); if (!item) return;
    item[2](); play();
  }));
  io = window.IntersectionObserver ? new IntersectionObserver((es) => { if (!es[0].isIntersecting && rafId != null) { cancelAnimationFrame(rafId); rafId = null; } }) : null; io?.observe(host);
  mo = window.MutationObserver ? new MutationObserver(() => { if (!host.isConnected) { if (rafId != null) cancelAnimationFrame(rafId); io?.disconnect(); mo?.disconnect(); } }) : null; mo?.observe(document.body, { childList: true, subtree: true });
  sync();
}

export function leChatelierSim(host) {
  host.innerHTML = frame('lechat',
    buttons('stress', ['reactant', 'product', 'cool', 'heat'], 0),
    '<div class="sim-stage-arrow" data-r="arrow" style="font-size:2.4rem">⇌</div><p>Exothermic equilibrium</p>',
    '<div><dt>Comparison</dt><dd data-r="q">–</dd></div>',
    '<span data-r="notice">Choose a stress to see the shift.</span>');
  const run = () => {
    const r = equilibriumShift(selected(host, 'stress'));
    $('[data-r="q"]', host).textContent = r.q;
    $('[data-r="arrow"]', host).textContent = r.dir === 'right' ? '→' : r.dir === 'left' ? '←' : '⇌';
    $('[data-r="notice"]', host).textContent = r.notice;
  };
  wireTokens(host, run); run();
}

export function galvanicSim(host) {
  host.innerHTML = frame('galvanic',
    `<label class="wd-field">Cathode<select data-k="cathode"><option value="0.34">Cu²⁺/Cu</option><option value="0.80">Ag⁺/Ag</option><option value="-0.76">Zn²⁺/Zn</option></select></label>
     <label class="wd-field">Anode<select data-k="anode"><option value="-0.76">Zn²⁺/Zn</option><option value="-0.44">Fe²⁺/Fe</option><option value="0.34">Cu²⁺/Cu</option></select></label>
     ${range('conc', 'Cathode ion concentration', 1, 0.01, 2, 0.01)}`,
    '<div class="sim-bar"><i style="width:60%"></i></div><p>Two half-cells joined by a salt bridge</p>',
    '<div><dt>E° (V)</dt><dd data-r="standard">–</dd></div><div><dt>E (V)</dt><dd data-r="potential">–</dd></div>',
    '<span data-r="notice">Changing concentration changes the cell voltage.</span>');
  const run = () => {
    const c = cellPotential(Number(val(host, 'cathode')), Number(val(host, 'anode')), val(host, 'conc') || 1);
    $('[data-r="standard"]', host).textContent = c.standard.toFixed(2);
    $('[data-r="potential"]', host).textContent = c.potential.toFixed(2);
    $('[data-r="notice"]', host).textContent = `At ${val(host, 'conc')} mol/L the voltage is ${c.potential.toFixed(2)} V. The Nernst term shifts it from E°.`;
    $('.sim-bar i', host).style.width = `${Math.min(100, Math.max(4, Math.round(c.potential * 40)))}%`;
  };
  $$('select', host).forEach((s) => s.addEventListener('change', run));
  wireRanges(host, run); run();
}

export function electrolysisSim(host) {
  host.innerHTML = frame('electrolysis',
    range('current', 'Current (A)', 2, 0.1, 10, 0.1) + range('time', 'Time (s)', 600, 60, 3600, 60) + range('mm', 'Metal molar mass (g/mol)', 63.5, 20, 200, 0.5),
    '<div class="sim-bar"><i style="width:20%"></i></div><p>Metal plating onto the cathode</p>',
    '<div><dt>grams plated</dt><dd data-r="grams">–</dd></div><div><dt>gas (L)</dt><dd data-r="gas">–</dd></div>',
    '<span data-r="notice">Faraday: charge decides how much deposits.</span>');
  const run = () => {
    const r = faraday(val(host, 'current'), val(host, 'time'), val(host, 'mm'));
    $('[data-r="grams"]', host).textContent = r.grams.toFixed(3);
    $('[data-r="gas"]', host).textContent = r.gasLitres.toFixed(2);
    $('.sim-bar i', host).style.width = `${Math.min(100, Math.round(r.grams * 40))}%`;
    $('[data-r="notice"]', host).textContent = `${r.coulombs.toFixed(0)} C of charge plates ${r.grams.toFixed(3)} g and releases ${r.gasLitres.toFixed(2)} L of gas.`;
  };
  wireRanges(host, run); run();
}

export const SIM_WIDGETS = { molaritySim, leChatelierSim, galvanicSim, electrolysisSim };
