// Original ChemLab Electrochemistry simulations — compact paper-ledger views.
// Pure models: ./chemistry/electroModels.js. No external attribution or borrowed UI.
import {
  CELL_PRESETS, cellPreset, createCellState, stepCell, setCellTime, cellPhase, ease, CELL_DURATION,
  REDOX_PRESETS, redoxPreset, BALANCER_STEPS,
} from './chemistry/electroModels.js?v=20261130-sim-v24';

const $ = (r, s) => r.querySelector(s);
const $$ = (r, s) => [...r.querySelectorAll(s)];
const dpr = () => Math.min(2, window.devicePixelRatio || 1);
const reduce = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
// ASCII model notation -> HTML subscripts/superscripts. iOS-safe: no Unicode superscript glyphs.
function chem(s) {
  return String(s)
    .replace(/\^(\d*[+-])/g, '<sup>$1</sup>') // ^2- keeps a multi-digit charge attached to its atom
    .replace(/([A-Za-z0-9])([+-])(?=\s|$|\)|,|\|)/g, '$1<sup>$2</sup>')
    .replace(/(^|\s)(\d[+-])(?=\s|$|\)|,|\|)/g, '$1<sup>$2</sup>')
    .replace(/([A-Z][a-z]?)(\d+)/g, '$1<sub>$2</sub>');
}
function theme(cv) {
  const cs = getComputedStyle(cv), get = (k, fb) => (cs.getPropertyValue(`--${k}`) || '').trim() || fb;
  return { ink: get('ink-3', '#5A737A'), line: get('line', '#C9D8D5'), brand: get('brand', '#0B6E75'), accent: get('accent', '#D55F2A'), paper: get('surface', '#FFFFFF') };
}

/* ---------- sim-1: electrochemical cell lab — timeline + scrubber ---------- */
export function electrochemicalCellLab(host) {
  const W = 560, H = 260, D = dpr();
  let state = createCellState('zncu'), rafId = null, last = 0, io = null, mo = null;
  host.innerHTML = `<div class="wd-body sim-one-click cl-wd ec-lab">
    <div class="sim-presets" role="group" aria-label="Cell presets">
      ${CELL_PRESETS.map((p) => `<button type="button" class="btn sim-preset" data-cell="${p.id}"><span class="chem-formula">${chem(p.label)}</span></button>`).join('')}
    </div>
    <canvas class="cl-canvas" width="${W * D}" height="${H * D}" data-logical-w="${W}" data-logical-h="${H}" role="img" aria-label="Original ChemLab electrochemical cell with electrons, ions, dissolution and plating"></canvas>
    <div class="ec-transport">
      <div class="sim-runbar">
        <button type="button" class="btn btn-primary btn-sm" data-toggle>Play</button>
        <button type="button" class="btn btn-ghost btn-sm" data-reset-cell>Reset</button>
      </div>
      <label class="ec-scrub">Timeline <input type="range" min="0" max="100" value="0" data-scrub aria-label="Cell animation timeline"></label>
      <p class="ec-time"><span data-r="phase">Oxidation — metal dissolves at the anode</span> · <span data-r="time">0.0s / 4.0s</span></p>
    </div>
    <dl class="sim-readout"><div><dt>Cell potential</dt><dd data-r="e" aria-live="polite">+1.10 V</dd></div><div><dt>Electron flow</dt><dd data-r="flow">Anode -> Cathode</dd></div><div><dt>Ion flow</dt><dd data-r="ions">Anions -> anode · Cations -> cathode</dd></div></dl>
    <p class="sim-caption" data-r="note" role="status" aria-live="polite"></p>
  </div>`;
  const cv = $(host, 'canvas'), g = cv.getContext('2d'); g.setTransform(D, 0, 0, D, 0, 0);

  function sync() {
    const p = cellPreset(state.id), t = reduce() ? CELL_DURATION / 2 : state.time;
    $(host, '[data-r="e"]').textContent = `${p.E >= 0 ? '+' : '-'}${Math.abs(p.E).toFixed(2)} V`;
    $(host, '[data-r="flow"]').textContent = p.type === 'electrolytic' ? 'Power Supply -> Cathode' : 'Anode -> Cathode';
    $(host, '[data-r="ions"]').textContent = 'Anions -> anode · Cations -> cathode';
    $(host, '[data-r="note"]').innerHTML = chem(p.note);
    $(host, '[data-r="phase"]').textContent = cellPhase(t);
    $(host, '[data-r="time"]').textContent = `${t.toFixed(1)}s / ${CELL_DURATION.toFixed(1)}s`;
    $(host, '[data-toggle]').textContent = state.playing ? 'Pause' : 'Play';
    $(host, '[data-scrub]').value = String(Math.round((t / CELL_DURATION) * 100));
    $$(host, '[data-cell]').forEach((b) => { const on = b.dataset.cell === state.id; b.classList.toggle('is-current', on); b.setAttribute('aria-pressed', String(on)); });
  }
  function draw() {
    const t = theme(cv), p = cellPreset(state.id), u = (reduce() ? CELL_DURATION / 2 : state.time) / CELL_DURATION;
    const left = { x0: 70, x1: 250, y0: 92, y1: 230 }, right = { x0: 310, x1: 490, y0: 92, y1: 230 };
    const anodeX = 150, cathodeX = 410, wireY = 48;
    g.clearRect(0, 0, W, H); g.fillStyle = t.paper; g.fillRect(0, 0, W, H);
    g.strokeStyle = t.ink; g.lineWidth = 3;
    g.beginPath(); g.moveTo(anodeX, wireY); g.lineTo(245, wireY); g.moveTo(315, wireY); g.lineTo(cathodeX, wireY); g.stroke();
    g.beginPath(); g.moveTo(anodeX, wireY); g.lineTo(anodeX, 200); g.moveTo(cathodeX, wireY); g.lineTo(cathodeX, 200); g.stroke();
    g.strokeStyle = t.line; g.lineWidth = 2; g.strokeRect(245, 28, 70, 40);
    g.fillStyle = t.brand; g.font = '600 15px ui-monospace, monospace'; g.textAlign = 'center';
    g.fillText(`${p.E >= 0 ? '+' : '-'}${Math.abs(p.E).toFixed(2)} V`, 280, 54);
    if (p.type === 'electrolytic') { g.fillStyle = t.accent; g.font = '600 10px system-ui, sans-serif'; g.fillText('EXTERNAL POWER', 280, 22); }
    for (const b of [left, right]) {
      g.strokeStyle = t.line; g.lineWidth = 2;
      g.beginPath(); g.moveTo(b.x0, b.y0); g.lineTo(b.x0, b.y1); g.lineTo(b.x1, b.y1); g.lineTo(b.x1, b.y0); g.stroke();
      g.fillStyle = 'rgba(11,110,117,.08)'; g.fillRect(b.x0 + 2, 150, b.x1 - b.x0 - 4, b.y1 - 152);
    }
    // Anode dissolves: electrode top retreats, cations detach into the left solution.
    const dissolve = ease(Math.min(1, u * 4));
    g.fillStyle = t.ink; g.fillRect(anodeX - 7, 78 + dissolve * 12, 14 - dissolve * 4, 122 - dissolve * 12);
    const dot = (x, y, color, r = 4) => { g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fillStyle = color; g.fill(); };
    for (let i = 0; i < 4; i++) {
      const f = Math.max(0, Math.min(1, dissolve * 1.4 - i * 0.12));
      dot(anodeX + 4 + f * 38, 120 + i * 22, t.accent, 5);
    }
    // Cathode plating: Cu ions drift left onto the electrode, deposit grows.
    const plate = ease(Math.max(0, Math.min(1, (u - 0.5) * 2)));
    for (let i = 0; i < 4; i++) {
      const x = 470 - plate * (50 - i * 4);
      dot(x, 130 + i * 23, t.brand, 5);
    }
    g.fillStyle = t.accent; g.fillRect(cathodeX + 7, 80, plate * 9, 120);
    g.fillStyle = t.ink; g.fillRect(cathodeX - 7, 78, 14, 122);
    // Salt bridge: anions left, cations right.
    g.strokeStyle = t.line; g.lineWidth = 6;
    g.beginPath(); g.moveTo(250, 110); g.quadraticCurveTo(280, 70, 310, 110); g.stroke();
    const bridge = ease(Math.max(0, Math.min(1, (u - 0.5) * 2)));
    dot(280 - bridge * 38, 84, t.ink, 4);   // NO3- toward anode
    dot(280 + bridge * 38, 84, t.brand, 4); // K+ toward cathode
    // Electrons on the wire: galvanic anode->cathode; electrolytic source->cathode.
    g.fillStyle = t.accent;
    for (let i = 0; i < 7; i++) {
      let f = (i / 7 + u * 2) % 1;
      if (p.type === 'electrolytic') f = 0.5 + (f * 0.5);
      dot(150 + f * 260, wireY - 8, t.accent, 4);
    }
    if (reduce()) { g.font = '600 11px system-ui, sans-serif'; g.fillStyle = t.accent; g.fillText('e- ->', 200, 38); g.fillText('NO3- <-   K+ ->', 280, 78); }
    g.fillStyle = t.ink; g.font = '600 12px system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText(`ANODE (${p.type === 'electrolytic' ? '+' : '-'})`, 160, 248);
    g.fillText(`CATHODE (${p.type === 'electrolytic' ? '-' : '+'})`, 400, 248);
  }
  function loop(now) {
    if (!host.isConnected) { rafId = null; return; }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
    stepCell(state, dt); draw(); sync();
    rafId = state.playing ? requestAnimationFrame(loop) : null;
  }
  function start() { if (rafId == null && state.playing && !reduce()) { last = 0; rafId = requestAnimationFrame(loop); } }
  function stop() { if (rafId != null) cancelAnimationFrame(rafId); rafId = null; }
  function toggle() {
    state.playing = !state.playing;
    if (state.playing && !reduce()) start(); else stop();
    sync(); draw();
  }
  function select(id) {
    stop(); state = createCellState(id); sync(); draw();
  }
  $$(host, '[data-cell]').forEach((b) => b.addEventListener('click', () => select(b.dataset.cell)));
  $(host, '[data-toggle]').addEventListener('click', toggle);
  $(host, '[data-reset-cell]').addEventListener('click', () => { stop(); state = createCellState(state.id); sync(); draw(); });
  $(host, '[data-scrub]').addEventListener('input', (e) => { stop(); state.playing = false; setCellTime(state, (Number(e.target.value) / 100) * CELL_DURATION); sync(); draw(); });
  io = window.IntersectionObserver ? new IntersectionObserver((es) => { es[0].isIntersecting ? start() : stop(); }) : null; io?.observe(host);
  mo = window.MutationObserver ? new MutationObserver(() => { if (!host.isConnected) { stop(); io?.disconnect(); mo?.disconnect(); } }) : null; mo?.observe(document.body, { childList: true, subtree: true });
  sync(); draw();
}

/* ---------- sim-2: redox half-reaction balancer — all five stages at once ---------- */
export function redoxBalancer(host) {
  let state = createRedoxState();
  function createRedoxState(id = 'mno4fe') { return { id }; }
  const badge = (p) => p.medium === 'basic' ? 'Basic Solution' : 'Acidic Solution';
  host.innerHTML = `<div class="wd-body sim-one-click cl-wd ec-balancer">
    <div class="sim-presets" role="group" aria-label="Redox presets">
      ${REDOX_PRESETS.map((p) => `<button type="button" class="btn sim-preset" data-redox="${p.id}"><span class="chem-formula">${chem(p.label)}</span></button>`).join('')}
    </div>
    <div class="ec-worksheet" data-sheet></div>
    <aside class="ec-tutorial">
      <strong>How to Balance Any Redox Equation (Acidic vs. Basic Rules)</strong>
      <ol>
        <li>Split the reaction into oxidation and reduction half-reactions and label the oxidation-number changes.</li>
        <li>Balance every atom except O and H.</li>
        <li>Balance oxygen with <span data-c>H2O</span>, then hydrogen with <span data-c>H+</span>.</li>
        <li><strong>Basic only:</strong> add one <span data-c>OH-</span> to both sides for every <span data-c>H+</span>, combine into water and cancel. Acidic solutions skip this step.</li>
        <li>Equalize electrons, add the halves, cancel spectators and check atoms and charge.</li>
      </ol>
    </aside>
  </div>`;
  $$(host, '[data-c]').forEach((el) => { el.innerHTML = chem(el.textContent); });

  function render() {
    const p = redoxPreset(state.id);
    $$(host, '[data-redox]').forEach((b) => { const on = b.dataset.redox === state.id; b.classList.toggle('is-current', on); b.setAttribute('aria-pressed', String(on)); });
    const stages = p.stages.map((s, i) => `<section class="ec-stage-card">
      <h3>Step ${i + 1} — ${BALANCER_STEPS[i]}</h3>
      <div class="ec-halves">
        <div class="ec-half"><span class="ec-half-label">OXIDATION</span><p>${chem(s.ox)}</p></div>
        <div class="ec-half"><span class="ec-half-label">REDUCTION</span><p>${chem(s.red)}</p></div>
      </div>
      <p class="ec-rule">${chem(s.rule)}</p>
    </section>`).join('');
    $(host, '[data-sheet]').innerHTML = `<div class="ec-badge">${badge(p)} · ${p.n} electrons transferred</div>
      <p class="ec-prompt">${chem(p.label)}</p>${stages}
      <p class="ec-final"><span>Final balanced net ionic equation</span><strong>${chem(p.final)}</strong></p>`;
  }
  $$(host, '[data-redox]').forEach((b) => b.addEventListener('click', () => { state = createRedoxState(b.dataset.redox); render(); }));
  render();
}
