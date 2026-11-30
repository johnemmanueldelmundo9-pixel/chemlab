// Interactive widgets used inside lessons and as the module's calculators/simulations.
// mountWidget(name, hostElement) fills the host and wires its events. All maths lives in ./chemistry/*.js.
// Calculator UI lives in ./calcWidgets.js (CALC_WIDGETS) so the calcu and module sides can work apart.
import { LAB_WIDGETS } from './labWidgets.js';
import { CALC_WIDGETS } from './calcWidgets.js';
import { SOLVER_WIDGETS } from './solverWidgets.js?v=20261130-sim-v24';
import { SIM_WIDGETS } from './simWidgets.js?v=20261130-sim-v24';
import { calorimetryLab } from './calorimetryLabWidget.js?v=20261130-sim-v24';
import { states } from './statesWidget.js?v=20261130-sim-v24';
import { electrochemicalCellLab, redoxBalancer } from './electroWidgets.js?v=20261130-sim-v24';
import { oxidationNumberFinder, cellPotentialWorksheet, cellFreeEnergyWorksheet } from './electroCalcWidgets.js?v=20261130-sim-v24';
import * as SORT_MODEL from './chemistry/simDemoModels.js?v=20261130-sim-v24';
import * as DARTS_MODEL from './chemistry/simDemoModels.js?v=20261130-sim-v24';

const $ = (r, s) => r.querySelector(s);
const $$ = (r, s) => [...r.querySelectorAll(s)];
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const field = (label, inner) => `<label class="wd-field">${label}${inner}</label>`;
const num = (v, attr = '') => `<input type="text" inputmode="decimal" autocomplete="off" spellcheck="false" value="${v}" ${attr}>`;

/* ---------- classify matter ---------- */
const ITEMS = [
  ['Gold (Au)', 'element', 'Gold is an element: it cannot be split into simpler substances.'],
  ['Water (H\u2082O)', 'compound', 'Two elements chemically united. Only a chemical reaction can split it.'],
  ['Salt dissolved in water', 'homogeneous', 'Uniform throughout, and evaporation (a physical method) recovers the salt.'],
  ['Sand and water', 'heterogeneous', 'You can see the sand: the composition is not uniform.'],
  ['Oxygen gas (O\u2082)', 'element', 'Made of one kind of atom only, even though the atoms are joined in pairs.'],
  ['Brass (copper + zinc)', 'homogeneous', 'An alloy is a uniform mixture of metals.'],
  ['Table sugar (C\u2081\u2082H\u2082\u2082O\u2081\u2081)', 'compound', 'Fixed composition of carbon, hydrogen and oxygen.'],
  ['Concrete', 'heterogeneous', 'Gravel, sand and cement stay visibly distinct.'],
  ['Air (filtered, no dust)', 'homogeneous', 'Gases mix evenly, and the parts can be separated physically (by cooling and distilling).'],
  ['Carbon dioxide (CO\u2082)', 'compound', 'Carbon and oxygen chemically united in a fixed ratio.'],
  ['Pizza', 'heterogeneous', 'Different parts with visibly different composition.'],
  ['Iron (Fe)', 'element', 'One kind of atom only.'],
];
const KINDS = [['element', 'Element'], ['compound', 'Compound'], ['homogeneous', 'Homogeneous mixture'], ['heterogeneous', 'Heterogeneous mixture']];

function classify(h) {
  // Original ChemLab Microscopic Sample & Classification Workbench (Slides 4-6).
  // Compact, DPR-crisp stage; classification bins are HTML buttons, never drawn in the canvas.
  const { SAMPLES, KIND_LABEL, KIND_EXPLAIN, SEPARATION, createSorterState, stepSorter, gradeSort } = SORT_MODEL;
  const W = 520, H = 230;
  let state = createSorterState(0), rafId = null, last = 0, io = null, mo = null;
  const reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  h.innerHTML = `<div class="wd-body sim-one-click cl-wd">
    <p class="wd-label">Sample <span data-r="idx">1</span> of 8 · Microscopic viewer</p>
    <div class="cl-sample-head" role="status" aria-live="polite">
      <span class="cl-sample-name" data-r="sample"></span>
      <span class="cl-sep" data-r="sep" aria-live="polite"></span>
    </div>
    <canvas class="cl-canvas" width="${W * dpr}" height="${H * dpr}" data-logical-w="${W}" data-logical-h="${H}" role="img" aria-label="Original ChemLab microscopic sample showing the particle arrangement of this substance"></canvas>
    <div class="sim-presets" role="group" aria-label="Classification columns">
      ${Object.entries(KIND_LABEL).map(([k, l]) => `<button type="button" class="btn sim-preset" data-kind="${k}">${l}</button>`).join('')}
    </div>
    <p class="wd-fb" role="status" aria-live="polite"></p>
    <div class="sim-runbar"><button type="button" class="btn btn-ghost btn-sm" data-sample-next>Next sample →</button><button type="button" class="btn btn-ghost btn-sm" data-again>New round</button></div>
  </div>`;
  const cv = $(h, 'canvas'), g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const atom = (x, y, r, fill) => { g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fillStyle = fill; g.fill(); g.strokeStyle = '#231f20'; g.lineWidth = 1.25; g.stroke(); };

  function draw() {
    const kind = SAMPLES[state.index][1], e = state.t * state.t * (3 - 2 * state.t);
    const keys = Object.keys(KIND_LABEL), binIndex = keys.indexOf(state.chosen);
    g.clearRect(0, 0, W, H); g.fillStyle = '#FDFBF5'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#C9D8D5'; g.lineWidth = 1; g.strokeRect(2, 2, W - 4, H - 4);
    g.save();
    if (state.chosen && binIndex >= 0) { // ~1 s: slide the sample down into its HTML column
      const targetX = ((binIndex + 0.5) / 4) * W;
      g.translate((targetX - W / 2) * e, (H - 16) * e);
      g.scale(1 - 0.45 * e, 1 - 0.45 * e);
      g.globalAlpha = 1 - 0.2 * e;
    }
    if (kind === 'element') {
      for (let i = 0; i < 18; i++) atom(50 + (i % 6) * 82, 32 + Math.floor(i / 6) * 58, 9, '#0B6E75');
    } else if (kind === 'compound') {
      for (let i = 0; i < 10; i++) {
        const x = 60 + (i % 5) * 100, y = 46 + Math.floor(i / 5) * 110;
        g.strokeStyle = '#231f20'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 7, y); g.lineTo(x + 7, y); g.stroke();
        atom(x - 14, y, 7, '#D55F2A'); atom(x + 14, y, 7, '#D55F2A');
      }
    } else if (kind === 'homogeneous') {
      for (let i = 0; i < 24; i++) {
        const odd = i % 2 === 1;
        atom(44 + (i % 8) * 58 + (odd ? 8 : 0), 28 + Math.floor(i / 8) * 62, odd ? 6 : 8, odd ? '#D55F2A' : '#0B6E75');
      }
    } else {
      g.fillStyle = 'rgba(180, 83, 9, .16)'; g.fillRect(10, H - 86, W - 20, 78);
      g.strokeStyle = '#B45309'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(10, H - 86); g.lineTo(W - 10, H - 86); g.stroke();
      for (let i = 0; i < 16; i++) atom(36 + (i % 8) * 60, H - 70 + Math.floor(i / 8) * 34, 7, '#B45309');
      for (let i = 0; i < 8; i++) atom(56 + i * 55, 36, 6, '#0B6E75');
    }
    g.restore();
  }
  function loop(now) {
    if (!h.isConnected) { rafId = null; return; }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
    stepSorter(state, dt); draw();
    rafId = state.t < 1 ? requestAnimationFrame(loop) : null;
  }
  function start() { if (rafId == null && !reduce?.matches) { last = 0; rafId = requestAnimationFrame(loop); } }
  function stop() { if (rafId != null) cancelAnimationFrame(rafId); rafId = null; }
  function sync() {
    $(h, '[data-r="idx"]').textContent = String(state.index + 1);
    $(h, '[data-r="sample"]').textContent = SAMPLES[state.index][0];
    $(h, '[data-r="sep"]').textContent = SEPARATION[SAMPLES[state.index][1]];
    $$(h, '[data-kind]').forEach((b) => {
      b.classList.toggle('is-current', state.chosen === b.dataset.kind);
      const mark = $(b, '.cl-mark'); if (mark) mark.remove();
    });
    draw();
  }
  $$(h, '[data-kind]').forEach((b) => b.addEventListener('click', () => {
    if (state.chosen) return;
    const ok = gradeSort(state, b.dataset.kind);
    state.t = reduce?.matches ? 1 : 0;
    const [, expected] = SAMPLES[state.index];
    $$(h, '[data-kind]').forEach((x) => { x.classList.toggle('is-current', x === b); const m = $(x, '.cl-mark'); if (m) m.remove(); });
    b.insertAdjacentHTML('beforeend', `<span class="cl-mark ${ok ? 'ok' : 'no'}">${ok ? '✓' : '✕'}</span>`);
    $(h, '.wd-fb').innerHTML = `<strong>${ok ? '✓ Correct.' : '✕ Not quite.'}</strong> ${KIND_EXPLAIN[expected]} <button type="button" class="btn btn-primary btn-sm" data-sample-next>${state.index === 7 ? 'See score' : 'Next sample →'}</button>`;
    if (reduce?.matches) draw(); else start();
  }));
  h.addEventListener('click', (e) => {
    if (e.target.closest('[data-sample-next]')) {
      state.index = (state.index + 1) % 8;
      state = createSorterState(state.index);
      $(h, '.wd-fb').textContent = '';
      sync();
    }
    if (e.target.closest('[data-again]')) { state = createSorterState(0); $(h, '.wd-fb').textContent = ''; sync(); }
  });
  io = window.IntersectionObserver ? new IntersectionObserver((es) => { es[0].isIntersecting ? start() : stop(); }) : null; io?.observe(h);
  mo = window.MutationObserver ? new MutationObserver(() => { if (!h.isConnected) { stop(); io?.disconnect(); mo?.disconnect(); } }) : null; mo?.observe(document.body, { childList: true, subtree: true });
  sync(); start();
}

/* ---------- accuracy vs precision darts ---------- */
function darts(h) {
  // Original ChemLab four-target comparison lab (Slide 24). Pure model in chemistry/simDemoModels.js.
  const { VOLLEYS, createDartsState, stepDarts, fireVolley, dartsCaption } = DARTS_MODEL;
  const S = 300, dpr = Math.min(2, window.devicePixelRatio || 1);
  let trial = 0;
  let state = fireVolley(createDartsState(), 'high-high', ++trial), rafId = null, last = 0, io = null, mo = null;
  const reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  h.innerHTML = `<div class="wd-body sim-one-click cl-wd">
    <div class="sim-presets" role="group" aria-label="Accuracy and precision targets">
      ${VOLLEYS.map(([k, label]) => `<button type="button" class="btn sim-preset" data-scenario="${k}" aria-pressed="${k === state.scenario}">${label}</button>`).join('')}
    </div>
    <p class="sim-caption" data-r="caption" role="status" aria-live="polite"></p>
    <canvas class="cl-canvas" width="${S * dpr}" height="${S * dpr}" data-logical-w="${S}" data-logical-h="${S}" role="img" aria-label="Original ChemLab target board with five impacts, spread ring and mean point of impact"></canvas>
    <dl class="sim-readout"><div><dt>Mean offset from bullseye</dt><dd data-r="mean" aria-live="polite">–</dd></div><div><dt>Group spread (precision)</dt><dd data-r="spread">–</dd></div></dl>
  </div>`;
  const cv = $(h, 'canvas'), g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);

  function draw() {
    g.clearRect(0, 0, S, S); g.fillStyle = '#FDFBF5'; g.fillRect(0, 0, S, S);
    g.strokeStyle = '#C9D8D5'; g.lineWidth = 1;
    [128, 92, 56, 20].forEach((r) => { g.beginPath(); g.arc(S / 2, S / 2, r, 0, 6.283); g.stroke(); });
    g.strokeStyle = '#D55F2A'; g.lineWidth = 1.5; g.beginPath(); g.arc(S / 2, S / 2, 6, 0, 6.283); g.stroke();
    const visible = reduce?.matches ? 5 : Math.floor(state.t * 5);
    const xy = (p) => [S / 2 + p[0], S / 2 + p[1]];
    if (visible > 0 && state.t < 1 && !reduce?.matches) {
      const [x, y] = xy(state.shots[visible - 1]);
      g.strokeStyle = '#D55F2A'; g.globalAlpha = 0.45;
      g.beginPath(); g.arc(x, y, 8 + ((state.t * 5) % 1) * 12, 0, 6.283); g.stroke(); g.globalAlpha = 1;
    }
    g.fillStyle = '#0B6E75';
    for (let i = 0; i < visible; i++) { const [x, y] = xy(state.shots[i]); g.beginPath(); g.arc(x, y, 5, 0, 6.283); g.fill(); }
    if (state.t >= 1 || reduce?.matches) {
      const [mx, my] = xy(state.mean);
      g.strokeStyle = '#D55F2A'; g.setLineDash([5, 4]); g.lineWidth = 1.5;
      g.beginPath(); g.arc(mx, my, Math.max(6, state.spread), 0, 6.283); g.stroke(); g.setLineDash([]);
      g.strokeStyle = '#231f20'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(mx - 11, my); g.lineTo(mx + 11, my); g.moveTo(mx, my - 11); g.lineTo(mx, my + 11); g.stroke();
    }
  }
  function sync() {
    $(h, '[data-r="mean"]').textContent = state.offset.toFixed(1) + ' mm';
    $(h, '[data-r="spread"]').textContent = state.spread.toFixed(1) + ' mm';
    $(h, '[data-r="caption"]').textContent = dartsCaption(state.scenario);
    $$(h, '[data-scenario]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.scenario === state.scenario)));
    draw();
  }
  function loop(now) {
    if (!h.isConnected) { rafId = null; return; }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
    stepDarts(state, dt); draw();
    if (state.t < 1) rafId = requestAnimationFrame(loop); else { rafId = null; sync(); }
  }
  function stop() { if (rafId != null) cancelAnimationFrame(rafId); rafId = null; }
  function play(scenario) {
    stop();
    state = fireVolley(createDartsState(), scenario, ++trial); // fresh trial even on the same scenario
    sync();
    if (reduce?.matches) return;
    last = 0; rafId = requestAnimationFrame(loop);
  }
  $$(h, '[data-scenario]').forEach((b) => b.addEventListener('click', () => play(b.dataset.scenario)));
  io = window.IntersectionObserver ? new IntersectionObserver((es) => { if (!es[0].isIntersecting) stop(); }) : null; io?.observe(h);
  mo = window.MutationObserver ? new MutationObserver(() => { if (!h.isConnected) { stop(); io?.disconnect(); mo?.disconnect(); } }) : null; mo?.observe(document.body, { childList: true, subtree: true });
  sync();
}

/* ---------- states of matter simulation: now in ./statesWidget.js ---------- */

/* ---------- Module 3: isotopes ---------- */
function isotope(h) {
  let rows = [[75.78, 34.969], [24.22, 36.966]];
  const draw = () => {
    h.innerHTML = `<div class="wd-body"><div class="wd-scroll"><table class="wd-tbl"><thead><tr><th>Abundance (%)</th><th>Mass (amu)</th><th></th></tr></thead><tbody>
      ${rows.map((r, i) => `<tr><td><input type="text" inputmode="decimal" value="${r[0]}" data-i="${i}" data-j="0" aria-label="Abundance ${i + 1}"></td>
      <td><input type="text" inputmode="decimal" value="${r[1]}" data-i="${i}" data-j="1" aria-label="Mass ${i + 1}"></td>
      <td><button type="button" class="wd-x" data-del="${i}" aria-label="Remove isotope ${i + 1}">\u00d7</button></td></tr>`).join('')}</tbody></table></div>
      <div><button type="button" class="btn btn-ghost btn-sm" data-add>Add isotope</button></div>
      <p class="wd-out" role="status" aria-live="polite"></p></div>`;
    calc();
  };
  const calc = () => {
    const tot = rows.reduce((s, r) => s + (+r[0] || 0), 0), avg = rows.reduce((s, r) => s + ((+r[0] || 0) / 100) * (+r[1] || 0), 0);
    $(h, '.wd-out').innerHTML = `Average atomic mass = <strong>${avg.toFixed(3)} amu</strong>` + (Math.abs(tot - 100) > 0.05 ? `<br><span class="wd-warn">Abundances add up to ${+tot.toFixed(2)}%, not 100%.</span>` : '');
  };
  h.oninput = (e) => { const i = e.target.dataset.i; if (i === undefined) return; rows[+i][+e.target.dataset.j] = e.target.value; calc(); };
  h.onclick = (e) => {
    if (e.target.closest('[data-add]')) { rows.push(['', '']); draw(); }
    const d = e.target.closest('[data-del]'); if (d && rows.length > 1) { rows.splice(+d.dataset.del, 1); draw(); }
  };
  draw();
}

function quantum(h) {
  h.innerHTML = `<div class="wd-body">${field('Principal quantum number n', `<select data-n>${[1, 2, 3, 4, 5, 6].map((n) => `<option>${n}</option>`).join('')}</select>`)}
    <div class="wd-scroll"><table class="wd-tbl"><thead><tr><th>l</th><th>Subshell</th><th>m\u2097 values</th><th>Orbitals</th><th>Max electrons</th></tr></thead><tbody></tbody></table></div>
    <p class="wd-out" role="status" aria-live="polite"></p></div>`;
  const sel = $(h, '[data-n]'); sel.value = 3;
  const run = () => {
    const n = +sel.value; let rows = '';
    for (let l = 0; l < n; l++) {
      const ml = Array.from({ length: 2 * l + 1 }, (_, k) => k - l).map((x) => (x > 0 ? `+${x}` : x)).join(', ');
      rows += `<tr><td>${l}</td><td>${n}${'spdfgh'[l]}</td><td>${ml}</td><td>${2 * l + 1}</td><td>${2 * (2 * l + 1)}</td></tr>`;
    }
    $(h, 'tbody').innerHTML = rows;
    $(h, '.wd-out').innerHTML = `Shell n = ${n}: <strong>${n}\u00b2 = ${n * n} orbitals</strong>, holding up to <strong>${2 * n * n} electrons</strong>.`;
  };
  sel.addEventListener('input', run); run();
}

const WIDGETS = { ...LAB_WIDGETS, ...SOLVER_WIDGETS, ...CALC_WIDGETS, ...SIM_WIDGETS, calorimetryLab, classify, darts, states, isotope, quantum, electrochemicalCellLab, redoxBalancer, oxidationNumberFinder, cellPotentialWorksheet, cellFreeEnergyWorksheet };
export function mountWidget(name, host) { WIDGETS[name]?.(host); }
