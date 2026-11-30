// Original ChemLab Electrochemistry simulations — compact paper-ledger views.
// Pure models: ./chemistry/electroModels.js. No external attribution or borrowed UI.
import {
  CELL_PRESETS, cellPreset, createCellState, startCell, stepCell, ease,
  REDOX_PRESETS, redoxPreset, BALANCER_STEPS, createBalancerState, nextBalancerStep,
  playBalancer, stepBalancer,
} from './chemistry/electroModels.js?v=20261129-sim-v22';

const $ = (r, s) => r.querySelector(s);
const $$ = (r, s) => [...r.querySelectorAll(s)];
const dpr = () => Math.min(2, window.devicePixelRatio || 1);
const reduce = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
// ASCII model notation -> HTML subscripts/superscripts. iOS-safe: no Unicode superscript glyphs.
function chem(s) {
  return String(s)
    .replace(/([A-Za-z0-9])([+-])(?=\s|$|\)|,|\|)/g, '$1<sup>$2</sup>')
    .replace(/(^|\s)(\d[+-])(?=\s|$|\)|,|\|)/g, '$1<sup>$2</sup>')
    .replace(/([A-Z][a-z]?)(\d+)/g, '$1<sub>$2</sub>');
}
function theme(cv) {
  const cs = getComputedStyle(cv), get = (k, fb) => (cs.getPropertyValue(`--${k}`) || '').trim() || fb;
  return { ink: get('ink-3', '#5A737A'), line: get('line', '#C9D8D5'), brand: get('brand', '#0B6E75'), accent: get('accent', '#D55F2A'), paper: get('surface', '#FFFFFF') };
}

/* ---------- sim-1: electrochemical cell lab ---------- */
export function electrochemicalCellLab(host) {
  const W = 560, H = 260, D = dpr();
  let state = createCellState('zncu'), rafId = null, last = 0, io = null, mo = null;
  host.innerHTML = `<div class="wd-body sim-one-click cl-wd ec-lab">
    <div class="sim-presets" role="group" aria-label="Cell presets">
      ${CELL_PRESETS.map((p) => `<button type="button" class="btn sim-preset" data-cell="${p.id}">${chem(p.label)}</button>`).join('')}
    </div>
    <div class="sim-runbar"><button type="button" class="btn btn-primary btn-sm" data-run>Run Cell Animation</button></div>
    <canvas class="cl-canvas" width="${W * D}" height="${H * D}" data-logical-w="${W}" data-logical-h="${H}" role="img" aria-label="Original ChemLab electrochemical cell showing electrons in the wire, ions in the salt bridge and metal plating"></canvas>
    <dl class="sim-readout"><div><dt>Cell potential</dt><dd data-r="e" aria-live="polite">+1.10 V</dd></div><div><dt>Electron flow</dt><dd data-r="flow">Anode -> Cathode</dd></div><div><dt>Ion flow</dt><dd data-r="ions">Anions -> anode · Cations -> cathode</dd></div></dl>
    <p class="sim-caption" data-r="note" role="status" aria-live="polite"></p>
  </div>`;
  const cv = $(host, 'canvas'), g = cv.getContext('2d'); g.setTransform(D, 0, 0, D, 0, 0);

  function sync() {
    const p = cellPreset(state.id);
    $(host, '[data-r="e"]').textContent = `${p.E >= 0 ? '+' : '-'}${Math.abs(p.E).toFixed(2)} V`;
    $(host, '[data-r="flow"]').textContent = p.type === 'electrolytic' ? 'Power source -> cathode' : 'Anode -> Cathode';
    $(host, '[data-r="ions"]').textContent = 'Anions -> anode · Cations -> cathode';
    $(host, '[data-r="note"]').innerHTML = chem(p.note);
    $$(host, '[data-cell]').forEach((b) => { const on = b.dataset.cell === state.id; b.classList.toggle('is-current', on); b.setAttribute('aria-pressed', String(on)); });
  }
  function draw() {
    const t = theme(cv), p = cellPreset(state.id), e = ease(state.t);
    const left = { x0: 70, x1: 250, y0: 92, y1: 230 }, right = { x0: 310, x1: 490, y0: 92, y1: 230 };
    const anodeX = 150, cathodeX = 410, wireY = 48;
    g.clearRect(0, 0, W, H); g.fillStyle = t.paper; g.fillRect(0, 0, W, H);
    // top wire + meter
    g.strokeStyle = t.ink; g.lineWidth = 3;
    g.beginPath(); g.moveTo(anodeX, wireY); g.lineTo(245, wireY); g.moveTo(315, wireY); g.lineTo(cathodeX, wireY); g.stroke();
    g.beginPath(); g.moveTo(anodeX, wireY); g.lineTo(anodeX, 200); g.moveTo(cathodeX, wireY); g.lineTo(cathodeX, 200); g.stroke();
    g.strokeStyle = t.line; g.lineWidth = 2; g.strokeRect(245, 28, 70, 40);
    g.fillStyle = t.brand; g.font = '600 15px ui-monospace, monospace'; g.textAlign = 'center';
    g.fillText(`${p.E >= 0 ? '+' : '-'}${Math.abs(p.E).toFixed(2)} V`, 280, 54);
    if (p.type === 'electrolytic') { g.fillStyle = t.accent; g.font = '600 10px system-ui, sans-serif'; g.fillText('EXTERNAL POWER', 280, 22); }
    // beakers: one frame each
    for (const b of [left, right]) {
      g.strokeStyle = t.line; g.lineWidth = 2;
      g.beginPath(); g.moveTo(b.x0, b.y0); g.lineTo(b.x0, b.y1); g.lineTo(b.x1, b.y1); g.lineTo(b.x1, b.y0); g.stroke();
      g.fillStyle = 'rgba(11,110,117,.08)'; g.fillRect(b.x0 + 2, 150, b.x1 - b.x0 - 4, b.y1 - 152);
    }
    // electrodes: anode dissolves, cathode plates
    g.fillStyle = t.ink;
    g.fillRect(anodeX - 7, 78 - e * 8, 14, 122 + e * 8);
    g.fillRect(cathodeX - 7, 78, 14, 122 + e * 10);
    // salt bridge
    g.strokeStyle = t.line; g.lineWidth = 6;
    g.beginPath(); g.moveTo(250, 110); g.quadraticCurveTo(280, 70, 310, 110); g.stroke();
    // electrons along the wire
    const n = 7, shift = reduce() ? 0.35 : (state.elapsed * 0.45) % 1;
    g.fillStyle = t.accent;
    for (let i = 0; i < n; i++) {
      const f = (i / n + shift) % 1, x = 150 + f * 260;
      g.beginPath(); g.arc(x, wireY - 8, 4, 0, 6.283); g.fill();
    }
    // ions in solution: anions to anode, cations to cathode
    const dot = (x, y, c, r) => { g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fillStyle = c; g.fill(); };
    const anim = reduce() ? 0.6 : (state.elapsed * 0.3) % 1;
    for (let i = 0; i < 8; i++) {
      dot(85 + i * 20, 168 + ((i * 17) % 48), t.brand, 4);
      dot(325 + i * 20, 168 + ((i * 13) % 48), t.ink, 3);
    }
    dot(250 - 12 * anim, 94 - 12 * anim, t.ink, 3);   // anion toward anode
    dot(310 + 12 * anim, 94 - 12 * anim, t.brand, 3); // cation toward cathode
    // electrode labels
    g.fillStyle = t.ink; g.font = '600 12px system-ui, sans-serif';
    g.fillText(`ANODE (${p.type === 'electrolytic' ? '+' : '-'})`, 160, 248);
    g.fillText(`CATHODE (${p.type === 'electrolytic' ? '-' : '+'})`, 400, 248);
    g.fillStyle = t.mod || t.ink; g.font = '11px ui-monospace, monospace';
    g.fillText(p.anodeIon, 160, 172); g.fillText(p.cathodeIon, 400, 172);
  }
  function loop(now) {
    if (!host.isConnected) { rafId = null; return; }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
    stepCell(state, dt); draw();
    rafId = requestAnimationFrame(loop);
  }
  function start() { if (rafId == null && !reduce()) { last = 0; rafId = requestAnimationFrame(loop); } }
  function stop() { if (rafId != null) cancelAnimationFrame(rafId); rafId = null; }
  function run(id) {
    if (id) state.id = id;
    startCell(state); sync();
    if (reduce()) { state.t = 1; draw(); return; }
    start();
  }
  $$(host, '[data-cell]').forEach((b) => b.addEventListener('click', () => run(b.dataset.cell)));
  $(host, '[data-run]').addEventListener('click', () => run());
  io = window.IntersectionObserver ? new IntersectionObserver((es) => { es[0].isIntersecting ? start() : stop(); }) : null; io?.observe(host);
  mo = window.MutationObserver ? new MutationObserver(() => { if (!host.isConnected) { stop(); io?.disconnect(); mo?.disconnect(); } }) : null; mo?.observe(document.body, { childList: true, subtree: true });
  sync(); draw();
}

/* ---------- sim-2: redox half-reaction balancer ---------- */
export function redoxBalancer(host) {
  const W = 520, H = 150, D = dpr();
  let state = createBalancerState('mno4fe'), rafId = null, last = 0, io = null, mo = null;
  host.innerHTML = `<div class="wd-body sim-one-click cl-wd ec-balancer">
    <div class="sim-presets" role="group" aria-label="Redox presets">
      ${REDOX_PRESETS.map((p) => `<button type="button" class="btn sim-preset" data-redox="${p.id}">${chem(p.label)}</button>`).join('')}
    </div>
    <div class="sim-runbar"><button type="button" class="btn btn-ghost btn-sm" data-next-step>Next Step</button><button type="button" class="btn btn-primary btn-sm" data-play>Play Full Balance</button></div>
    <canvas class="cl-canvas" width="${W * D}" height="${H * D}" data-logical-w="${W}" data-logical-h="${H}" role="img" aria-label="Original ChemLab half-reaction visualizer with step highlight"></canvas>
    <ol class="ec-steps">${BALANCER_STEPS.map((s, i) => `<li data-step="${i}">${i + 1}. ${s}</li>`).join('')}</ol>
    <p class="wd-label ec-stage" data-r="stage" aria-live="polite"></p>
    <p class="wd-big ec-final" data-r="final"></p>
    <p class="sim-caption" data-r="caption" role="status" aria-live="polite"></p>
  </div>`;
  const cv = $(host, 'canvas'), g = cv.getContext('2d'); g.setTransform(D, 0, 0, D, 0, 0);
  const stages = (p) => [p.split.join('  ·  '), p.atoms, p.oxygen, p.base, p.electrons];

  function sync() {
    const p = redoxPreset(state.id);
    $$(host, '[data-redox]').forEach((b) => { const on = b.dataset.redox === state.id; b.classList.toggle('is-current', on); b.setAttribute('aria-pressed', String(on)); });
    $$(host, '[data-step]').forEach((li) => li.classList.toggle('is-current', Number(li.dataset.step) === state.step));
    $(host, '[data-r="stage"]').innerHTML = chem(`Step ${state.step + 1} — ${BALANCER_STEPS[state.step]}: ${stages(p)[state.step]}`);
    $(host, '[data-r="final"]').innerHTML = state.step === BALANCER_STEPS.length - 1 ? chem(p.final) : '';
    $(host, '[data-r="caption"]').textContent = `${p.medium === 'basic' ? 'Basic' : 'Acidic'} solution · ${p.n} electrons transferred`;
    draw();
  }
  function draw() {
    const t = theme(cv), p = redoxPreset(state.id), e = ease(state.t);
    g.clearRect(0, 0, W, H); g.fillStyle = t.paper; g.fillRect(0, 0, W, H);
    g.strokeStyle = t.line; g.lineWidth = 1; g.strokeRect(2, 2, W - 4, H - 4);
    // five step pips
    for (let i = 0; i < BALANCER_STEPS.length; i++) {
      const x = 40 + i * 110, on = i === state.step;
      g.fillStyle = on ? t.brand : t.paper; g.strokeStyle = on ? t.brand : t.line; g.lineWidth = 1.5;
      g.beginPath(); g.arc(x, 42, 14, 0, 6.283); g.fill(); g.stroke();
      g.fillStyle = on ? t.paper : t.ink; g.font = '700 12px ui-monospace, monospace'; g.textAlign = 'center';
      g.fillText(String(i + 1), x, 47);
      if (i < BALANCER_STEPS.length - 1) { g.strokeStyle = t.line; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 16, 42); g.lineTo(x + 94, 42); g.stroke(); }
    }
    // two half-reaction wells; particles brighten as their step activates
    const well = (x, label, color) => {
      g.strokeStyle = t.line; g.lineWidth = 2; g.strokeRect(x - 80, 80, 160, 54);
      g.fillStyle = color; g.globalAlpha = 0.25 + 0.6 * e;
      for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(x - 60 + i * 28, 108 + Math.sin(state.elapsed * 4 + i) * 4, 7, 0, 6.283); g.fill(); }
      g.globalAlpha = 1; g.fillStyle = t.ink; g.font = '600 11px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(label, x, 150);
    };
    well(130, 'OXIDATION', t.accent);
    well(390, 'REDUCTION', t.brand);
  }
  function loop(now) {
    if (!host.isConnected) { rafId = null; return; }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
    stepBalancer(state, dt);
    if (state.playing && state.t >= 1) {
      if (state.step < BALANCER_STEPS.length - 1) { nextBalancerStep(state); sync(); }
      else { state.playing = false; rafId = null; return; }
    }
    draw();
    if (!state.playing && state.t >= 1) { rafId = null; return; }
    rafId = requestAnimationFrame(loop);
  }
  function start() { if (rafId == null && !reduce()) { last = 0; rafId = requestAnimationFrame(loop); } }
  function stop() { if (rafId != null) cancelAnimationFrame(rafId); rafId = null; }
  function advance(auto) {
    stop();
    if (auto) { playBalancer(state); } else { nextBalancerStep(state); }
    if (reduce()) {
      state.t = 1;
      if (auto) state.step = BALANCER_STEPS.length - 1;
    } else start();
    sync();
  }
  $$(host, '[data-redox]').forEach((b) => b.addEventListener('click', () => { stop(); state = createBalancerState(b.dataset.redox); sync(); }));
  $(host, '[data-next-step]').addEventListener('click', () => advance(false));
  $(host, '[data-play]').addEventListener('click', () => advance(true));
  io = window.IntersectionObserver ? new IntersectionObserver((es) => { es[0].isIntersecting ? start() : stop(); }) : null; io?.observe(host);
  mo = window.MutationObserver ? new MutationObserver(() => { if (!host.isConnected) { stop(); io?.disconnect(); mo?.disconnect(); } }) : null; mo?.observe(document.body, { childList: true, subtree: true });
  sync();
}
