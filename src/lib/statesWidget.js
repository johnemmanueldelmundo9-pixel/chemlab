// Original ChemLab States of Matter beaker — built from scratch for Engr. Rolando Sarmiento III's
// Chemistry for Engineers lessons. The pure deterministic layouts live in chemistry/simDemoModels.js;
// this file is only the lifecycle-safe paper-ledger view. No external attribution or borrowed UI.
import {
  VESSEL, PHASES, PHASE_SUMMARY, createMatterState, retargetMatter, stepMatter, stepGas,
} from './chemistry/simDemoModels.js?v=20261129-sim-v20';

const $ = (r, s) => r.querySelector(s);
const $$ = (r, s) => [...r.querySelectorAll(s)];
const TRANSITION_MS = 2000;

const SUBSTANCES = {
  Ne: { name: 'Neon (Ne)', formula: 'Ne' },
  Ar: { name: 'Argon (Ar)', formula: 'Ar' },
  O2: { name: 'Oxygen (O₂)', formula: 'O₂' },
  H2O: { name: 'Water (H₂O)', formula: 'H₂O' },
};
// Inline molecule icons: explicit fills, #231f20 ink, no external assets.
const SUB_ICONS = {
  Ne: `<svg class="sim-mol-icon" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="8" fill="#5A737A" stroke="#231f20" stroke-width="1.5"/></svg>`,
  Ar: `<svg class="sim-mol-icon" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="10" fill="#0B6E75" stroke="#231f20" stroke-width="1.5"/></svg>`,
  O2: `<svg class="sim-mol-icon" viewBox="0 0 32 32" aria-hidden="true"><path d="M10.5 16h11" fill="none" stroke="#231f20" stroke-width="2.4"/><circle cx="10.5" cy="16" r="5.6" fill="#D55F2A" stroke="#231f20" stroke-width="1.4"/><circle cx="21.5" cy="16" r="5.6" fill="#D55F2A" stroke="#231f20" stroke-width="1.4"/></svg>`,
  H2O: `<svg class="sim-mol-icon" viewBox="0 0 32 32" aria-hidden="true"><path d="M9 15L16 22L23 15" fill="none" stroke="#231f20" stroke-width="2"/><circle cx="9" cy="15" r="3.2" fill="#D55F2A" stroke="#231f20" stroke-width="1.2"/><circle cx="23" cy="15" r="3.2" fill="#D55F2A" stroke="#231f20" stroke-width="1.2"/><circle cx="16" cy="22" r="5.6" fill="#0B6E75" stroke="#231f20" stroke-width="1.4"/></svg>`,
};

function theme(cv) {
  const cs = getComputedStyle(cv), get = (k, fb) => (cs.getPropertyValue(`--${k}`) || '').trim() || fb;
  return {
    ink: get('ink-3', '#5A737A'), line: get('line', '#C9D8D5'), brand: get('brand', '#0B6E75'),
    accent: get('accent', '#D55F2A'), mod: get('mod', '#5A737A'), paper: get('surface', '#FFFFFF'),
  };
}

export function states(host) {
  let substanceKey = 'Ne', previous = 'gas';
  let demo = createMatterState('solid', substanceKey);
  let rafId = null, last = 0, io = null, mo = null;
  const reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const W = 360, H = 280;

  host.innerHTML = `<div class="wd-body sim-one-click cl-wd">
    <div class="sim-controls">
      <div class="sim-section"><span class="sim-section-label">Atoms &amp; Molecules</span>
        <div class="sim-substances" role="group" aria-label="Choose a substance">
          ${Object.entries(SUB_ICONS).map(([key, icon]) => `<button type="button" class="btn sim-substance" data-substance="${key}" aria-pressed="${key === substanceKey}">${icon}<span>${SUBSTANCES[key].name}</span></button>`).join('')}
        </div>
      </div>
      <div class="sim-section"><span class="sim-section-label">State of matter — one click plays the change</span>
        <div class="sim-presets" role="group" aria-label="Choose a state of matter">
          ${PHASES.map((k) => `<button type="button" class="btn sim-preset" data-preset="${k}" aria-pressed="${k === demo.phase}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}
        </div>
      </div>
      <div class="sim-section"><span class="sim-section-label">Playback</span>
        <div class="sim-runbar"><button type="button" class="btn btn-ghost sim-replay" data-replay>↻ Replay</button></div>
      </div>
    </div>
    <div class="cl-stage">
      <div class="cl-header" role="status" aria-live="polite">
        <span class="cl-substance" data-r="sub"></span>
        <span class="cl-badge" data-r="badge"></span>
        <p class="cl-summary" data-r="summary"></p>
      </div>
      <canvas class="cl-canvas" width="${W}" height="${H}" data-logical-w="${W}" data-logical-h="${H}" role="img" aria-label="Original ChemLab beaker showing the particle arrangement of the selected state of matter"></canvas>
    </div></div>`;

  const panel = host.firstElementChild, cv = $(panel, 'canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = W * dpr; cv.height = H * dpr;
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);

  function syncHeader() {
    $(panel, '[data-r="sub"]').textContent = SUBSTANCES[substanceKey].name;
    $(panel, '[data-r="badge"]').textContent = demo.phase.toUpperCase();
    $(panel, '[data-r="summary"]').textContent = PHASE_SUMMARY[demo.phase];
    $$(panel, '[data-preset]').forEach((b) => { const on = b.dataset.preset === demo.phase; b.classList.toggle('is-current', on); b.setAttribute('aria-pressed', String(on)); });
    $$(panel, '[data-substance]').forEach((b) => { const on = b.dataset.substance === substanceKey; b.classList.toggle('is-current', on); b.setAttribute('aria-pressed', String(on)); });
  }

  function draw() {
    const t = theme(cv), { left, right, top, floor } = VESSEL;
    g.clearRect(0, 0, W, H);
    g.fillStyle = t.paper; g.fillRect(0, 0, W, H);

    // One clean laboratory frame drawn directly on the paper-ledger card.
    g.strokeStyle = t.line; g.lineWidth = 2; g.beginPath();
    g.moveTo(left - 8, top); g.lineTo(right + 8, top);              // rim
    g.moveTo(left, top); g.lineTo(left, floor); g.lineTo(right, floor); g.lineTo(right, top);
    g.stroke();
    g.strokeStyle = t.line; g.globalAlpha = 0.5; g.lineWidth = 1;
    for (let i = 1; i <= 4; i++) { const y = floor - i * 50; g.beginPath(); g.moveTo(right - 12, y); g.lineTo(right - 2, y); g.stroke(); }
    g.globalAlpha = 1;

    const atoms = demo.particles;
    // Subtle lattice connectors make the ordered solid block unmistakable.
    if (demo.phase === 'solid') {
      g.strokeStyle = t.line; g.globalAlpha = 0.55; g.lineWidth = 1;
      for (let i = 0; i < atoms.length; i++) {
        const a = atoms[i];
        for (let j = i + 1; j < atoms.length; j++) {
          const b = atoms[j], dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y);
          if ((dx < 3 && dy > 16 && dy < 24) || (dy < 3 && dx > 16 && dx < 24)) {
            g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
          }
        }
      }
      g.globalAlpha = 1;
    }

    atoms.forEach((p, i) => {
      let x = p.x, y = p.y;
      if (demo.phase !== 'gas') {
        const amp = demo.phase === 'solid' ? 1.1 : 2.6;
        x += Math.sin(demo.elapsed * 6 + i * 1.7) * amp;
        y += Math.cos(demo.elapsed * 5 + i * 2.3) * amp;
      }
      const dot = (dx, dy, r, fill) => { g.beginPath(); g.arc(x + dx, y + dy, r, 0, 6.283); g.fillStyle = fill; g.fill(); g.strokeStyle = t.ink; g.lineWidth = 1.2; g.stroke(); };
      if (substanceKey === 'Ne') dot(0, 0, p.r, t.mod);
      else if (substanceKey === 'Ar') dot(0, 0, p.r + 1, t.brand);
      else if (substanceKey === 'O2') {
        g.strokeStyle = t.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x + 4, y); g.stroke();
        dot(-5, 0, p.r - 2, t.accent); dot(5, 0, p.r - 2, t.accent);
      } else {
        g.strokeStyle = t.ink; g.lineWidth = 1.6; g.beginPath();
        g.moveTo(x - 6, y - 5); g.lineTo(x, y + 1); g.lineTo(x + 6, y - 5); g.stroke();
        dot(0, 1, p.r - 1, t.brand); dot(-6, -5, p.r * 0.55, t.accent); dot(6, -5, p.r * 0.55, t.accent);
      }
    });
  }

  function loop(now) {
    if (!host.isConnected) { rafId = null; return; }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
    stepMatter(demo, dt); draw();
    rafId = requestAnimationFrame(loop);
  }
  function start() { if (rafId == null && !reduce?.matches) { last = 0; rafId = requestAnimationFrame(loop); } }
  function stop() { if (rafId != null) cancelAnimationFrame(rafId); rafId = null; }
  function play(next) {
    previous = demo.phase;
    retargetMatter(demo, next);
    syncHeader();
    if (reduce?.matches) { demo.t = 1; demo.particles = demo.toLayout.map((p) => ({ ...p })); draw(); return; }
    start();
  }
  function replay() {
    const target = demo.phase;
    const startPhase = previous === target ? (target === 'solid' ? 'gas' : 'solid') : previous;
    demo = createMatterState(startPhase, substanceKey);
    play(target); // re-triggers the same transition from the prior layout
  }

  $$(panel, '[data-preset]').forEach((b) => b.addEventListener('click', () => play(b.dataset.preset)));
  $(panel, '[data-replay]').addEventListener('click', replay);
  $$(panel, '[data-substance]').forEach((b) => b.addEventListener('click', () => {
    if (!SUBSTANCES[b.dataset.substance]) return;
    substanceKey = b.dataset.substance; demo.substance = substanceKey;
    syncHeader(); draw();
  }));
  reduce?.addEventListener?.('change', () => { stop(); if (reduce.matches && demo.t < 1) { demo.t = 1; demo.particles = demo.toLayout.map((p) => ({ ...p })); draw(); } else start(); });

  io = window.IntersectionObserver ? new IntersectionObserver((es) => { es[0].isIntersecting ? start() : stop(); }) : null; io?.observe(host);
  mo = window.MutationObserver ? new MutationObserver(() => { if (!host.isConnected) { stop(); io?.disconnect(); mo?.disconnect(); } }) : null; mo?.observe(document.body, { childList: true, subtree: true });

  syncHeader(); draw(); start();
}
