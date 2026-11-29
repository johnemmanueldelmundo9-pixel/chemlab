// Lesson 2 particle stage: ONE auto-animating canvas that switches between the
// three states of matter. No dependencies and no playback controls. Reduced
// motion paints a single clean frame per state; rAF is cancelled on disconnect,
// scroll, tab-hide, motion-preference change, or route change.

const W = 480, H = 270, DPR_MAX = 2, TAU = Math.PI * 2;
const PAD = 12;
const CH = { x0: PAD + 2, y0: PAD + 2, x1: W - PAD - 2, y1: H - PAD - 2 };
const SURF = CH.y0 + (CH.y1 - CH.y0) * 0.42; // liquid fills the lower ~58%
const KX = (TAU * 2) / (CH.x1 - CH.x0);       // two convective eddies across
const KY = Math.PI / (CH.y1 - SURF);
const STATES = ['solid', 'liquid', 'gas'];
const LABELS = {
  solid: 'Particle model: solid — a vibrating crystal lattice with a fixed shape and volume.',
  liquid: 'Particle model: liquid — close particles flowing past one another below an undulating surface.',
  gas: 'Particle model: gas — widely spaced particles filling the chamber and bouncing off its walls.',
};

// Deterministic RNG keeps the static reduced-motion frame identical on every visit.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Theme colours come from CSS tokens with explicit hex fallbacks. The sentinel
// check rejects token syntax a given canvas implementation cannot paint with.
function theme(root, ctx) {
  const cs = getComputedStyle(root);
  const pick = (name, fb) => {
    const v = cs.getPropertyValue(name).trim();
    if (!v) return fb;
    ctx.fillStyle = '#000000';
    ctx.fillStyle = v;
    return ctx.fillStyle === '#000000' ? fb : v;
  };
  return {
    brand: pick('--brand', '#0f766e'),
    accent: pick('--accent', '#b45309'),
    line: pick('--line', '#c9bda8'),
    ink: pick('--ink-3', pick('--ink-muted', '#5c554a')),
    paper: pick('--surface', '#fdfbf5'),
  };
}

function makeParticles(phase) {
  const rand = rng(phase === 'solid' ? 11 : phase === 'liquid' ? 23 : 37);
  if (phase === 'solid') {
    const cols = 20, rows = 11;
    const gx = (CH.x1 - CH.x0) / (cols + 1);
    const gy = (CH.y1 - CH.y0) / (rows + 1);
    const ps = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const hx = CH.x0 + gx * (i + 1), hy = CH.y0 + gy * (j + 1);
      ps.push({ hx, hy, x: hx, y: hy, ph: (i * 7 + j * 11) * 0.6, trail: [] });
    }
    const bonds = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const k = j * cols + i;
      if (i + 1 < cols) bonds.push([k, k + 1]);
      if (j + 1 < rows) bonds.push([k, k + cols]);
    }
    return { ps, bonds };
  }
  if (phase === 'liquid') {
    const ps = [];
    for (let j = 0; j < 8; j++) for (let i = 0; i < 20; i++) {
      const x = CH.x0 + 14 + i * 22 + (j % 2 ? 11 : 0);
      const y = SURF + 12 + j * 16;
      ps.push({ x, y, vx: 0, vy: 0, trail: [] });
    }
    return { ps, bonds: [] };
  }
  const ps = [];
  for (let i = 0; i < 18; i++) {
    const a = rand() * TAU, speed = 55 + rand() * 40;
    ps.push({
      x: CH.x0 + 14 + rand() * (CH.x1 - CH.x0 - 28),
      y: CH.y0 + 14 + rand() * (CH.y1 - CH.y0 - 28),
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, trail: [],
    });
  }
  return { ps, bonds: [] };
}

const surfaceY = (x, t) => SURF + Math.sin(x * 0.026 + t * 0.9) * 5 + Math.sin(x * 0.011 - t * 0.5) * 3;

function step(phase, model, dt, t) {
  const ps = model.ps;
  if (phase === 'solid') {
    for (const p of ps) {
      p.x = p.hx + Math.sin(t * 1.6 + p.ph) * 2.1;
      p.y = p.hy + Math.cos(t * 1.9 + p.ph) * 2.1;
    }
    return;
  }
  if (phase === 'liquid') {
    const R2 = 30 * 30;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      let cx = 0, cy = 0;
      // Short-range cohesion: neighbours attract at a distance and repel on contact.
      for (let j = 0; j < ps.length; j++) {
        if (i === j) continue;
        const q = ps[j], dx = q.x - p.x, dy = q.y - p.y, d2 = dx * dx + dy * dy;
        if (d2 > R2 || d2 < 1e-6) continue;
        const d = Math.sqrt(d2), pull = d > 13 ? (d - 13) / 17 : -(13 - d) / 13;
        cx += (dx / d) * pull * 26;
        cy += (dy / d) * pull * 26;
      }
      const fx = Math.sin(p.x * KX + t * 0.3) * Math.cos(p.y * KY - t * 0.4) * 46;
      const fy = -Math.cos(p.x * KX + t * 0.3) * Math.sin(p.y * KY - t * 0.4) * 28 + 18;
      const ease = Math.min(1, dt * 2.6);
      p.vx += (fx + cx - p.vx) * ease;
      p.vy += (fy + cy - p.vy) * ease;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const surf = surfaceY(p.x, t) + 6;
      if (p.y < surf) { p.y = surf; p.vy = Math.abs(p.vy) * 0.5; }
      if (p.x < CH.x0 + 6) { p.x = CH.x0 + 6; p.vx = Math.abs(p.vx); }
      if (p.x > CH.x1 - 6) { p.x = CH.x1 - 6; p.vx = -Math.abs(p.vx); }
      if (p.y > CH.y1 - 6) { p.y = CH.y1 - 6; p.vy = -Math.abs(p.vy); }
    }
  } else {
    const min = 3.6 * 2, min2 = min * min;
    for (const p of ps) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.x < CH.x0 + 4) { p.x = CH.x0 + 4; p.vx = Math.abs(p.vx); }
      if (p.x > CH.x1 - 4) { p.x = CH.x1 - 4; p.vx = -Math.abs(p.vx); }
      if (p.y < CH.y0 + 4) { p.y = CH.y0 + 4; p.vy = Math.abs(p.vy); }
      if (p.y > CH.y1 - 4) { p.y = CH.y1 - 4; p.vy = -Math.abs(p.vy); }
    }
    // Equal-mass elastic collisions: separate overlap, swap normal velocities.
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], b = ps[j], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 >= min2 || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, half = (min - d) * 0.5;
      a.x -= nx * half; a.y -= ny * half;
      b.x += nx * half; b.y += ny * half;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const imp = -rel;
        a.vx -= imp * nx; a.vy -= imp * ny;
        b.vx += imp * nx; b.vy += imp * ny;
      }
    }
  }
  if (phase !== 'solid') {                     // solid stays a fixed, vibrating lattice
    for (const p of ps) {
      p.trail.unshift({ x: p.x, y: p.y });
      if (p.trail.length > 9) p.trail.pop();
    }
  }
}

function draw(ctx, phase, model, t, C) {
  const ps = model.ps;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = C.paper;                     // paper plate
  ctx.fillRect(0, 0, W, H);
  ctx.lineWidth = 1;
  ctx.strokeStyle = C.line;                    // hairline ledger frame
  ctx.strokeRect(10.5, 10.5, W - 21, H - 21);

  if (phase === 'solid') {
    ctx.globalAlpha = 0.28;                    // faint inter-particle bonds
    ctx.strokeStyle = C.line;
    ctx.beginPath();
    for (const [a, b] of model.bonds) {
      const pa = ps[a], pb = ps[b];
      ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (phase === 'liquid') {
    ctx.globalAlpha = 0.1;                     // faint body wash below the surface
    ctx.fillStyle = C.brand;
    ctx.fillRect(CH.x0, SURF, CH.x1 - CH.x0, CH.y1 - SURF);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = C.ink;                   // undulating free surface
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let x = CH.x0; x <= CH.x1; x += 4) {
      const y = surfaceY(x, t);
      if (x === CH.x0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const r = phase === 'solid' ? 5 : phase === 'liquid' ? 6 : 3.6;
  const fill = phase === 'gas' ? C.accent : C.brand;
  for (const p of ps) {
    ctx.fillStyle = fill;
    if (p.trail.length) {
      const near = p.trail[3], far = p.trail[6];
      if (phase === 'liquid') {
        if (far) { ctx.globalAlpha = 0.12; ctx.beginPath(); ctx.arc(far.x, far.y, r * 0.82, 0, TAU); ctx.fill(); }
        if (near) { ctx.globalAlpha = 0.22; ctx.beginPath(); ctx.arc(near.x, near.y, r * 0.92, 0, TAU); ctx.fill(); }
      } else if (phase === 'gas' && near) {
        ctx.globalAlpha = 0.18;                // subtle gas motion trail
        ctx.beginPath(); ctx.arc(near.x, near.y, r * 0.8, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = '#231f20';               // ledger ink outline
    ctx.stroke();
  }
}

export function mountLessonParticles(root) {
  const cv = root.querySelector('canvas[data-particle-stage]');
  const tabs = root.querySelector('[data-particle-tabs][role="tablist"]');
  if (!cv || !tabs || !cv.getContext) return () => {};
  const ctx = cv.getContext('2d');
  if (!ctx) return () => {};

  const C = theme(document.documentElement, ctx);
  const dpr = Math.min(DPR_MAX, window.devicePixelRatio || 1);
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const buttons = [...tabs.querySelectorAll('[data-particle-state]')];
  const mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  let phase = 'solid', model = makeParticles(phase);
  let raf = 0, last = 0, t = 0, visible = true;

  const paint = () => draw(ctx, phase, model, t, C);
  const loop = (now) => {
    if (!cv.isConnected || (mq && mq.matches) || document.hidden || !visible) { raf = 0; last = 0; return; }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; // dt <= 0.05s
    last = now;
    t += dt;
    step(phase, model, dt, t);
    paint();
    raf = requestAnimationFrame(loop);
  };
  const start = () => {
    if (raf || !cv.isConnected || !visible || document.hidden || (mq && mq.matches)) return;
    last = 0;
    raf = requestAnimationFrame(loop);
  };
  const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; };

  function select(next) {
    if (!STATES.includes(next) || next === phase) return;
    phase = next;
    model = makeParticles(phase);
    t = 0;
    last = 0;
    for (const b of buttons) {
      const on = b.dataset.particleState === phase;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;                // APG roving tabindex
    }
    cv.setAttribute('aria-label', LABELS[phase]);
    if (mq && mq.matches) { paint(); return; }  // one clean static frame per state
    start();
  }

  const onClick = (e) => {
    const b = e.target.closest?.('[data-particle-state]');
    if (b) select(b.dataset.particleState);
  };
  const onKey = (e) => {
    const b = e.target.closest?.('[data-particle-state]');
    if (!b) return;
    const i = buttons.indexOf(b);
    let next = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % buttons.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + buttons.length) % buttons.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = buttons.length - 1;
    else return;
    e.preventDefault();
    buttons[next].focus();
    select(buttons[next].dataset.particleState);
  };
  const onVisibility = () => { if (document.hidden) stop(); else start(); };
  const onMotion = () => {
    if (mq.matches) { stop(); t = 0; model = makeParticles(phase); paint(); }
    else start();
  };

  let io = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? true;
      if (visible) start(); else stop();
    }, { threshold: 0.01 });
    io.observe(cv);
  }
  tabs.addEventListener('click', onClick);
  tabs.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVisibility);
  if (mq && mq.addEventListener) mq.addEventListener('change', onMotion);
  else if (mq && mq.addListener) mq.addListener(onMotion);

  cv.setAttribute('aria-label', LABELS[phase]);
  paint();                                     // immediate frame before first rAF
  start();

  return () => {
    stop();                                    // cancelAnimationFrame on route change
    io?.disconnect();
    tabs.removeEventListener('click', onClick);
    tabs.removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onVisibility);
    if (mq && mq.removeEventListener) mq.removeEventListener('change', onMotion);
    else if (mq && mq.removeListener) mq.removeListener('change', onMotion);
  };
}
