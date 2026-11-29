// Original ChemLab simulation models — authored from scratch for Engr. Rolando Sarmiento III's
// Chemistry for Engineers lessons. Pure math only: zero DOM, Canvas, or window references.
// Every step clamps dt <= 0.05 s so tab switching never explodes a layout.

export const clampDT = (dt) => (Number.isFinite(dt) ? Math.min(0.05, Math.max(0, dt)) : 0);
const num = (x, fallback = 0) => (Number.isFinite(x) ? x : fallback);

export function seeded(seed) {
  let s = (seed >>> 0) || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/* ---------- sim-1: original ChemLab beaker — deterministic state layouts ---------- */
export const VESSEL = { left: 44, right: 316, top: 26, floor: 246 };
export const GROUP_COUNT = 30;
export const PHASES = ['solid', 'liquid', 'gas'];
export const PHASE_K = { solid: 24, liquid: 120, gas: 320 }; // illustrative only; no thermometer in the view
export const PHASE_SUMMARY = {
  solid: 'Particles sit in a fixed, tightly packed crystal lattice and only vibrate in place — definite shape and volume.',
  liquid: 'Particles stay close together and slide past one another across the bottom of the vessel — they take its shape.',
  gas: 'Particles are far apart and travel in straight lines, bouncing off the walls — they fill the whole vessel.',
};

// A pure function of phase and substance: the same state always renders the same arrangement.
export function layoutParticles(phase, substance = 'Ne') {
  const { left, right, top, floor } = VESSEL;
  const rnd = seeded(917 + phase.length * 31 + substance.length * 7);
  const pts = [];
  if (phase === 'solid') {
    // Neat rows-and-columns crystal block resting squarely on the floor.
    const cols = 6, rows = 5, gapX = 20, gapY = 20, r = 8;
    const startX = (left + right) / 2 - ((cols - 1) * gapX) / 2;
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      pts.push({ x: startX + col * gapX, y: floor - r - (rows - 1 - row) * gapY, r, vx: 0, vy: 0 });
    }
  } else if (phase === 'liquid') {
    // Close-packed staggered rows confined to the bottom 45% of the vessel.
    const cols = 6, rows = 5, gapX = 36, gapY = 22, r = 8;
    const startX = (left + right) / 2 - ((cols - 1) * gapX) / 2;
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      pts.push({ x: startX + col * gapX + (row % 2 ? gapX / 2 : 0), y: floor - r - (rows - 1 - row) * gapY, r, vx: 0, vy: 0 });
    }
  } else {
    // Gas: seeded wide spacing across the entire vessel, with straight-line velocities.
    const placed = [], r = 8;
    let guard = 0;
    while (placed.length < GROUP_COUNT && guard++ < 4000) {
      const x = left + 18 + rnd() * (right - left - 36);
      const y = top + 18 + rnd() * (floor - top - 36);
      if (placed.every((p) => Math.hypot(p.x - x, p.y - y) > 30)) {
        const angle = rnd() * Math.PI * 2, speed = 42 + rnd() * 26;
        placed.push({ x, y, r, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed });
      }
    }
    while (placed.length < GROUP_COUNT) {
      const i = placed.length;
      placed.push({ x: left + 24 + (i % 6) * 44, y: top + 24 + Math.floor(i / 6) * 48, r, vx: 50, vy: 30 });
    }
    pts.push(...placed);
  }
  return pts;
}

export function createMatterState(phase = 'solid', substance = 'Ne') {
  return { phase, from: phase, to: phase, t: 1, substance, elapsed: 0,
    particles: layoutParticles(phase, substance).map((p) => ({ ...p })) };
}
export function retargetMatter(state, phase) {
  if (!PHASES.includes(phase)) return state;
  state.from = state.phase; state.to = phase; state.phase = phase;
  state.fromLayout = state.particles.map((p) => ({ ...p }));
  state.toLayout = layoutParticles(phase, state.substance);
  state.t = 0;
  return state;
}
export function stepMatter(state, dt) {
  const d = clampDT(dt);
  state.elapsed += d;
  if (state.t < 1) {
    state.t = Math.min(1, state.t + d / 2); // ~2 s smooth transition
    const e = state.t * state.t * (3 - 2 * state.t);
    state.particles = state.toLayout.map((p, i) => {
      const a = state.fromLayout[i];
      return { x: a.x + (p.x - a.x) * e, y: a.y + (p.y - a.y) * e, r: p.r, vx: p.vx, vy: p.vy };
    });
  } else if (state.phase === 'gas') {
    stepGas(state, d);
  }
  return state;
}
// Elastic wall bounces and equal-mass particle collisions for the gas state.
export function stepGas(state, dt) {
  const d = clampDT(dt), { left, right, top, floor } = VESSEL, ps = state.particles;
  for (const p of ps) {
    p.x += p.vx * d; p.y += p.vy * d;
    if (p.x - p.r < left) { p.x = left + p.r; p.vx = Math.abs(p.vx); }
    if (p.x + p.r > right) { p.x = right - p.r; p.vx = -Math.abs(p.vx); }
    if (p.y - p.r < top) { p.y = top + p.r; p.vy = Math.abs(p.vy); }
    if (p.y + p.r > floor) { p.y = floor - p.r; p.vy = -Math.abs(p.vy); }
  }
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
    const a = ps[i], b = ps[j], dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy), min = a.r + b.r;
    if (dist > 0 && dist < min) {
      const nx = dx / dist, ny = dy / dist, overlap = (min - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap; b.x += nx * overlap; b.y += ny * overlap;
      const va = a.vx * nx + a.vy * ny, vb = b.vx * nx + b.vy * ny;
      a.vx += (vb - va) * nx; a.vy += (vb - va) * ny;
      b.vx += (va - vb) * nx; b.vy += (va - vb) * ny;
    }
  }
  return state;
}
export const matterCaption = (phase) => PHASE_SUMMARY[phase] || '';

/* ---------- sim-2: original ChemLab microscopic classification workbench ---------- */
export const SAMPLES = [
  ['Copper wire (Cu)', 'element'], ['Neon gas (Ne)', 'element'],
  ['Water (H₂O)', 'compound'], ['Carbon dioxide (CO₂)', 'compound'],
  ['Saltwater', 'homogeneous'], ['Air', 'homogeneous'],
  ['Oil and water', 'heterogeneous'], ['Sand in water', 'heterogeneous'],
];
export const KIND_LABEL = {
  element: 'Element', compound: 'Compound',
  homogeneous: 'Homogeneous mixture', heterogeneous: 'Heterogeneous mixture',
};
export const KIND_EXPLAIN = {
  element: 'Every particle is the same unbonded atom — one kind of matter.',
  compound: 'Identical bonded multi-atom molecules make up the whole sample.',
  homogeneous: 'Two or more particle types are spread evenly at the microscopic level.',
  heterogeneous: 'Distinct layers or clumps stay separate instead of mixing evenly.',
};
// Slide 5 flowchart: mixtures separate physically; compounds chemically; elements cannot be split.
export const SEPARATION = {
  element: 'Cannot be split into simpler substances',
  compound: 'Separated by chemical methods',
  homogeneous: 'Separated by physical methods',
  heterogeneous: 'Separated by physical methods',
};
export function createSorterState(index = 0) {
  return { index: index % SAMPLES.length, t: 0, chosen: '', correct: false, score: 0, played: 0 };
}
export function stepSorter(state, dt) {
  state.t = Math.min(1, state.t + clampDT(dt)); // ~1 s sort animation
  return state;
}
export function gradeSort(state, kind) {
  const [, expected] = SAMPLES[state.index];
  state.chosen = kind; state.correct = kind === expected;
  if (state.correct) state.score++;
  state.t = 0; state.played++;
  return state.correct;
}

/* ---------- sim-3: original ChemLab four-target comparison ---------- */
export const VOLLEYS = [
  ['high-high', 'High Accuracy · High Precision'],
  ['low-high', 'Low Accuracy · High Precision'],
  ['high-low', 'High Accuracy · Low Precision'],
  ['low-low', 'Low Accuracy · Low Precision'],
];
export function createDartsState(scenario = 'high-high') {
  return { scenario, t: 0, shots: [], spread: null, mean: null, offset: null };
}
function seededDarts(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
export function stepDarts(state, dt) {
  if (state.t >= 1) return state;
  state.t = Math.min(1, state.t + clampDT(dt) / 1.5); // ~1.5 s five-dart volley
  return state;
}
export function fireVolley(state, scenario = state.scenario, seed = null) {
  const [acc, pre] = scenario.split('-');
  const rnd = seededDarts(seed == null ? scenario.split('').reduce((s, c) => s + c.charCodeAt(0), 7) : seed);
  let shots;
  if (scenario === 'low-low') {
    // Five anchors in all four quadrants and different rings, biased off-centre,
    // so both the mean offset and the group spread stay large.
    const anchors = [[80, 70], [-30, 80], [90, -40], [-20, -50], [100, 30]];
    shots = anchors.map(([x, y]) => [x + (rnd() - 0.5) * 16, y + (rnd() - 0.5) * 16]);
  } else {
    const cx = acc === 'high' ? 0 : 52, sd = pre === 'high' ? 4 : 26;
    shots = Array.from({ length: 5 }, () => [cx + (rnd() - 0.5) * 2 * sd, cx + (rnd() - 0.5) * 2 * sd]);
  }
  const mean = shots.reduce((s, p) => [s[0] + p[0] / 5, s[1] + p[1] / 5], [0, 0]);
  const offset = Math.hypot(mean[0], mean[1]);
  const spread = Math.max(...shots.map((p) => Math.hypot(p[0] - mean[0], p[1] - mean[1])));
  return { ...state, scenario, t: 0, shots, spread, mean, offset, visibleShots: 0 };
}
export const dartsCaption = (scenario) => ({
  'high-high': 'Close to the bullseye and tightly grouped — accurate and precise.',
  'low-high': 'Tightly grouped but off-centre — precise but inaccurate.',
  'high-low': 'Centred on average but scattered — accurate but imprecise.',
  'low-low': 'Scattered and off-centre — neither accurate nor precise.',
}[scenario] || '');

/* ---------- legacy solution maths (kept for simWidgets.js compatibility) ---------- */
export function createSolutionState(moles = 0.15, volumeL = 0.25) {
  return { moles: num(moles), volumeL: num(volumeL, 0.25), t: 1, fromM: 0, toM: molarity(moles, volumeL), crystals: 0 };
}
export const molarity = (moles, volumeL) => (num(volumeL) > 0 ? num(moles) / num(volumeL) : 0);
export function stepSolution(state, dt) {
  if (state.t >= 1) return state;
  state.t = Math.min(1, state.t + clampDT(dt) / 1.8);
  return state;
}
export function setSolution(state, moles, volumeL) {
  state.fromM = state.toM; state.toM = molarity(moles, volumeL);
  state.moles = num(moles); state.volumeL = num(volumeL, 0.25);
  state.t = 0; state.crystals = 1;
  return state;
}
export const solutionCaption = (M) => (M < 0.3 ? 'Dilute solution: few solute particles per litre.' : M < 0.9 ? 'Moderate solution: particles evenly dispersed.' : 'Concentrated solution: many solute particles per litre.');
