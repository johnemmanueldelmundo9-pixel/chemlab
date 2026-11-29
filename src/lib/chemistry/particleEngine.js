// Pure 2D particle engine for the states-of-matter simulation. No DOM, no globals.
// All constants and algorithms are fixed by the Stage 1 spec (§1–§3); tests inject a seeded RNG.
// Reduced units: length 1 px, mass 1, epsilon 1 EU, k_B 1, time 1 tau.

export const DT_SUB = 0.08;          // tau, fixed substep
export const SUBSTEPS = 5;           // substeps per rendered frame -> dt_frame = 0.40 tau
export const DT_FRAME = DT_SUB * SUBSTEPS;
export const N = 36;
export const R = 6;                  // render radius
export const W = 320;                // logical canvas width
export const H = 220;                // logical canvas height
export const CHAMBER = { x0: R, y0: R, x1: 290, y1: 214 };
export const SIGMA = 12;
export const EPS = 1.0;
export const RC = 2.5 * SIGMA;       // 30 px
export const R_GUARD = 0.6 * SIGMA;  // 7.2 px repulsion guard
export const KE = 12;                // Coulomb constant EU px / charge^2
export const SOFT = 3;               // Coulomb softening px
export const F_MAX = 50;             // force clamp EU/px
export const V_MAX = 4;              // velocity clamp px/tau
export const TAU_T = 0.4;            // Berendsen thermostat time constant tau
export const LAMBDA_MIN = 0.95;
export const LAMBDA_MAX = 1.05;
export const RESTITUTION = 0.9;      // wall restitution
export const G = 0.01;               // default gravity EU/px downward

/* --- Matter view: rigid multisite molecules and Kelvin temperature -------- */
/* Additive layer only. Every legacy point-particle export above and every
   existing function below keeps its original behavior when `substance` is
   absent, so §6 tests and the thermochemistry wrapper are untouched. */
export const OMEGA_MAX = 0.25;        // rad/tau, angular-velocity clamp
export const TORQUE_MAX = 200;        // EU, torque clamp
export const KELVIN_MIN = 0;
export const KELVIN_MAX = 500;
export const THETA_COLD = 0.15;       // θ at 0 K
export const THETA_MELT = 0.85;       // θ at the substance's melting point
export const THETA_BOIL = 1.85;       // θ at the substance's boiling point
export const THETA_HOT = 2.8;         // θ at the top of the Matter range

const HALF_1045 = (104.5 / 2) * Math.PI / 180;
const H_BOND = 6.2;
const NE_SITES = [{ dx: 0, dy: 0, r: R, element: 'Ne' }];
const AR_SITES = [{ dx: 0, dy: 0, r: R * 1.5, element: 'Ar' }];
const O2_SITES = [
  { dx: -2.75, dy: 0, r: 4.2, element: 'O' },
  { dx: 2.75, dy: 0, r: 4.2, element: 'O' },
];
// The two O–H bonds are ±52.25° from the +y axis, so the included angle is 104.5°.
const H2O_SITES = [
  { dx: 0, dy: 0, r: 6.2, element: 'O' },
  { dx: H_BOND * Math.sin(HALF_1045), dy: H_BOND * Math.cos(HALF_1045), r: 3.0, element: 'H' },
  { dx: -H_BOND * Math.sin(HALF_1045), dy: H_BOND * Math.cos(HALF_1045), r: 3.0, element: 'H' },
];
const inertiaOf = (sites) => Math.max(1e-6, sites.reduce((s, q) => s + q.dx * q.dx + q.dy * q.dy, 0));

// Canonical substance table for the Matter view. Exactly four entries.
export const SUBSTANCES = {
  Ne: {
    key: 'Ne', name: 'Neon', formula: 'Ne', kind: 'monatomic',
    meltK: 25, boilK: 27, atomRadius: R, sites: NE_SITES,
    inertia: inertiaOf(NE_SITES), seedSpacing: 36, hexSpacing: 0,
    frozenSigmaScale: 1,
  },
  Ar: {
    key: 'Ar', name: 'Argon', formula: 'Ar', kind: 'monatomic',
    meltK: 84, boilK: 87, atomRadius: R * 1.5, sites: AR_SITES,
    inertia: inertiaOf(AR_SITES), seedSpacing: 36, hexSpacing: 0,
    frozenSigmaScale: 1,
  },
  O2: {
    key: 'O2', name: 'Oxygen', formula: 'O\u2082', kind: 'diatomic',
    meltK: 54, boilK: 90, atomRadius: 4.2, sites: O2_SITES,
    inertia: inertiaOf(O2_SITES), seedSpacing: 32, hexSpacing: 0,
    frozenSigmaScale: 1,
  },
  H2O: {
    key: 'H2O', name: 'Water', formula: 'H\u2082O', kind: 'triatomic',
    meltK: 273, boilK: 373, atomRadius: 6.2, sites: H2O_SITES,
    inertia: inertiaOf(H2O_SITES), seedSpacing: 30, hexSpacing: 26,
    frozenSigmaScale: 1.35, bondAngleDeg: 104.5,
  },
};

// Kelvin is canonical in the Matter view. cal()/invCal() below are left
// untouched — they belong exclusively to the thermochemistry curve.
export const kelvinToC = (T_K) => T_K - 273.15;
export const cToKelvin = (T_C) => T_C + 273.15;

export const PHASE_COHESION = { solid: 4.0, liquid: 2.0, gas: 0.25 };
export const PHASE_GRAVITY = { solid: G, liquid: G, gas: 0 };

export function phaseTargets(substanceKey) {
  const s = SUBSTANCES[substanceKey] || SUBSTANCES.Ne;
  const span = Math.max(1, s.boilK - s.meltK);
  return {
    solid: Math.max(1, s.meltK - Math.max(2, 0.2 * s.meltK)),
    liquid: s.meltK + 0.5 * span,
    gas: s.boilK + Math.max(3, 0.3 * s.boilK),
  };
}

// Monotonic θ ↔ Kelvin map anchored at each substance's melt and boil points.
export function kelvinToTheta(T_K, substanceKey = 'Ne') {
  const s = SUBSTANCES[substanceKey] || SUBSTANCES.Ne;
  const t = clamp(T_K, KELVIN_MIN, KELVIN_MAX);
  if (t <= s.meltK) return THETA_COLD + (THETA_MELT - THETA_COLD) * (t / Math.max(1, s.meltK));
  if (t < s.boilK) return THETA_MELT + (THETA_BOIL - THETA_MELT) * ((t - s.meltK) / Math.max(1, s.boilK - s.meltK));
  return THETA_BOIL + (THETA_HOT - THETA_BOIL) * clamp((t - s.boilK) / Math.max(1, s.boilK), 0, 1);
}

export function thetaToKelvin(theta, substanceKey = 'Ne') {
  const s = SUBSTANCES[substanceKey] || SUBSTANCES.Ne;
  const th = clamp(theta, THETA_COLD, THETA_HOT);
  if (th <= THETA_MELT) return s.meltK * (th - THETA_COLD) / (THETA_MELT - THETA_COLD);
  if (th <= THETA_BOIL) return s.meltK + (s.boilK - s.meltK) * (th - THETA_MELT) / (THETA_BOIL - THETA_MELT);
  return s.boilK * (1 + (th - THETA_BOIL) / (THETA_HOT - THETA_BOIL));
}

// Geometry helper exported for headless verification of sites/angle/radius.
export function moleculeGeometry(substanceKey) {
  const s = SUBSTANCES[substanceKey];
  if (!s) return null;
  const [a, b] = s.sites.length >= 3 ? [s.sites[1], s.sites[2]] : [null, null];
  let angleDeg = s.bondAngleDeg ?? null;
  if (a && b) {
    const aa = Math.atan2(a.dy, a.dx), bb = Math.atan2(b.dy, b.dx);
    const d = Math.abs(aa - bb) % (2 * Math.PI);
    angleDeg = Math.min(d, 2 * Math.PI - d) * 180 / Math.PI;
  }
  return {
    key: s.key, name: s.name, kind: s.kind, siteCount: s.sites.length,
    bondAngleDeg: angleDeg, atomRadius: s.atomRadius, meltK: s.meltK, boilK: s.boilK,
  };
}

// Cutoff reference values for the force-shifted potential (spec §1).
const SR6_C = Math.pow(SIGMA / RC, 6);
const SR12_C = SR6_C * SR6_C;
// The shift constants must use the SAME effective well depth as the raw terms:
// epsEff = EPS * cohesion. Computing them once with EPS alone left a residual at
// r_c for every c != 1. Recompute per force/energy call (never mutate globals).
function ljCutoff(epsEff) {
  return {
    u: 4 * epsEff * (SR12_C - SR6_C),
    f: (24 * epsEff / RC) * (2 * SR12_C - SR6_C), // along r-hat; negative at cutoff
  };
}

// --- seeded RNG -----------------------------------------------------------
// mulberry32: small, deterministic, injectable. Returns a function in [0,1).
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- temperature scaling (spec §2) ---------------------------------------
export const sliderToC = (s) => -30 + 1.4 * s;
export const cal = (T_C) => 0.15 + 2.65 * (T_C + 30) / 140;
export const invCal = (theta) => 140 * (theta - 0.15) / 2.65 - 30;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// --- lattice seeding ------------------------------------------------------
// 6 columns x 6 rows, spacing 36 x 18 px inside the chamber, home sites for the lattice test.
export function seedLattice({ n = N, rng = Math.random } = {}) {
  const particles = [];
  for (let i = 0; i < n; i++) {
    const col = i % 6, row = Math.floor(i / 6);
    const hx = 70 + col * 36;
    const hy = (H - 20) - row * 18;
    const a = rng() * Math.PI * 2;
    particles.push({ x: hx, y: hy, hx, hy, vx: Math.cos(a), vy: Math.sin(a), q: 0 });
  }
  return particles;
}

/* --- rigid-body seeding and integration ---------------------------------- */
// Frozen water uses an open hexagonal hydrogen-bond lattice (rows offset by half).
function hexLatticePoints(n, spacing) {
  const pts = [];
  const cols = 6, rowH = spacing * Math.sqrt(3) / 2;
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / cols), col = i % cols;
    pts.push({
      x: 70 + col * spacing + (row % 2) * spacing / 2,
      y: (H - 24) - row * rowH,
    });
  }
  return pts;
}

function makeMolecule(def, pt, rng) {
  const a = rng() * Math.PI * 2;
  const mono = def.kind === 'monatomic';
  return {
    x: pt.x, y: pt.y, hx: pt.x, hy: pt.y,
    vx: Math.cos(a), vy: Math.sin(a),
    angle: mono ? 0 : a,
    omega: mono ? 0 : (rng() * 2 - 1) * OMEGA_MAX * 0.3,
    q: 0, key: def.key, sites: def.sites, mono,
    inertia: def.inertia, mass: 1,
  };
}

export function seedMolecules({ n = N, rng = Math.random, substance = 'Ne', phase = 'solid' } = {}) {
  const def = SUBSTANCES[substance] || SUBSTANCES.Ne;
  const pts = (def.key === 'H2O' && phase === 'solid')
    ? hexLatticePoints(n, def.hexSpacing)
    : (() => {
      const out = [];
      for (let i = 0; i < n; i++) {
        const col = i % 6, row = Math.floor(i / 6);
        out.push({ x: 70 + col * def.seedSpacing, y: (H - 20) - row * 18 });
      }
      return out;
    })();
  return pts.map((pt) => makeMolecule(def, pt, rng));
}

function siteWorld(p, out) {
  const c = Math.cos(p.angle), s = Math.sin(p.angle);
  for (let k = 0; k < p.sites.length; k++) {
    const q = p.sites[k];
    out[k].x = p.x + q.dx * c - q.dy * s;
    out[k].y = p.y + q.dx * s + q.dy * c;
  }
  return out;
}

// Pair force evaluated at every site of every molecule; net force and torque
// are accumulated about each centre. Uses the same force-shifted LJ and
// Coulomb construction as pairForce, with σ and r_c scaled together for the
// frozen-water open lattice so SR6_C/SR12_C stay valid.
function pairForceMolecules(sim) {
  const P = sim.particles;
  const f = new Array(P.length);
  for (let i = 0; i < P.length; i++) f[i] = { x: 0, y: 0, t: 0 };
  const epsEff = EPS * sim.cohesion;
  const scale = (sim.molecules && sim.frozen && sim.substanceDef) ? (sim.substanceDef.frozenSigmaScale || 1) : 1;
  const sigEff = SIGMA * scale, rcEff = RC * scale;
  const fCutLJ = (24 * epsEff / rcEff) * (2 * SR12_C - SR6_C);
  const guard = R_GUARD * scale;
  const coulombOn = sim.charges && sim.q0 > 0;
  const world = new Array(P.length);
  for (let i = 0; i < P.length; i++) {
    world[i] = P[i].sites.map(() => ({ x: 0, y: 0 }));
    siteWorld(P[i], world[i]);
  }
  for (let i = 0; i < P.length; i++) {
    for (let j = i + 1; j < P.length; j++) {
      const pi = P[i], pj = P[j], wi = world[i], wj = world[j];
      for (let a = 0; a < wi.length; a++) {
        const wa = wi[a];
        for (let b = 0; b < wj.length; b++) {
          const wb = wj[b];
          const dx = wb.x - wa.x, dy = wb.y - wa.y;
          let r = Math.hypot(dx, dy); if (r < 1e-9) r = 1e-9;
          if (r >= rcEff) continue;
          const nx = dx / r, ny = dy / r, rr = Math.max(r, guard);
          const sr6 = Math.pow(sigEff / rr, 6), sr12 = sr6 * sr6;
          let fmag = (24 * epsEff / rr) * (2 * sr12 - sr6) - fCutLJ;
          if (coulombOn) {
            const s2 = SOFT * SOFT, qq = KE * pi.q * pj.q;
            fmag += qq / (r * r + s2) - qq / (rcEff * rcEff + s2);
          }
          // Positive fmag = repulsion: force on i is -fmag*n, on j is +fmag*n.
          const fix = -fmag * nx, fiy = -fmag * ny;
          f[i].x += fix; f[i].y += fiy;
          f[j].x -= fix; f[j].y -= fiy;
          if (!pi.mono) { const rx = wa.x - pi.x, ry = wa.y - pi.y; f[i].t += rx * fiy - ry * fix; }
          if (!pj.mono) { const rx = wb.x - pj.x, ry = wb.y - pj.y; f[j].t -= rx * fiy - ry * fix; }
          if (sim.guard !== false && r < guard) {
            const push = (guard - r) * 0.5;
            pi.x -= nx * push; pi.y -= ny * push;
            pj.x += nx * push; pj.y += ny * push;
          }
        }
      }
    }
  }
  for (let i = 0; i < P.length; i++) {
    f[i].y += sim.gravity;
    const mag = Math.hypot(f[i].x, f[i].y);
    if (mag > F_MAX) { f[i].x = f[i].x / mag * F_MAX; f[i].y = f[i].y / mag * F_MAX; }
    if (f[i].t > TORQUE_MAX) f[i].t = TORQUE_MAX;
    else if (f[i].t < -TORQUE_MAX) f[i].t = -TORQUE_MAX;
  }
  return f;
}

function reflectMolecule(p, sim) {
  const { x0, y0, x1, y1 } = CHAMBER;
  const inset = Math.min(sim.inset, (x1 - x0) / 2, (y1 - y0) / 2);
  const loX = x0 + inset, hiX = x1 - inset, loY = y0 + inset, hiY = y1 - inset;
  const e = sim.restitution;
  if (p.x < loX) { p.x = loX; if (p.vx < 0) p.vx = -e * p.vx; }
  else if (p.x > hiX) { p.x = hiX; if (p.vx > 0) p.vx = -e * p.vx; }
  if (p.y < loY) { p.y = loY; if (p.vy < 0) p.vy = -e * p.vy; }
  else if (p.y > hiY) { p.y = hiY; if (p.vy > 0) p.vy = -e * p.vy; }
}

// Velocity-Verlet for rigid multisite bodies: translate + rotate on the old
// force, recompute site forces, then correct velocity and angular velocity.
function verletSubstepMolecules(sim, f) {
  const P = sim.particles, half = 0.5 * DT_SUB * DT_SUB;
  for (let i = 0; i < P.length; i++) {
    const p = P[i];
    p.x += p.vx * DT_SUB + half * f[i].x;
    p.y += p.vy * DT_SUB + half * f[i].y;
    if (!p.mono) p.angle += p.omega * DT_SUB + half * f[i].t / p.inertia;
  }
  const f2 = pairForceMolecules(sim);
  let maxDisp = 0;
  for (let i = 0; i < P.length; i++) {
    const p = P[i];
    p.vx += 0.5 * DT_SUB * (f[i].x + f2[i].x);
    p.vy += 0.5 * DT_SUB * (f[i].y + f2[i].y);
    if (!p.mono) {
      p.omega += 0.5 * DT_SUB * (f[i].t + f2[i].t) / p.inertia;
      if (p.omega > OMEGA_MAX) p.omega = OMEGA_MAX;
      else if (p.omega < -OMEGA_MAX) p.omega = -OMEGA_MAX;
      p.angle = ((p.angle + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    }
    clampVelocity(p);
    reflectMolecule(p, sim);
    const d = Math.hypot(p.vx * DT_SUB, p.vy * DT_SUB);
    if (d > maxDisp) maxDisp = d;
  }
  sim.maxDisp = Math.max(sim.maxDisp, maxDisp);
  return f2;
}

function totalEnergyMolecules(sim) {
  const P = sim.particles;
  let E = 0;
  for (const p of P) {
    E += 0.5 * (p.vx * p.vx + p.vy * p.vy) + sim.gravity * p.y;
    if (!p.mono) E += 0.5 * p.inertia * p.omega * p.omega;
  }
  const epsEff = EPS * sim.cohesion;
  const scale = (sim.molecules && sim.frozen && sim.substanceDef) ? (sim.substanceDef.frozenSigmaScale || 1) : 1;
  const sigEff = SIGMA * scale, rcEff = RC * scale;
  const { u: uCut, f: fCut } = ljCutoff(epsEff);
  // u_cut depends only on (σ/r_c)=0.4; f_cut scales as 1/r_c.
  const uC = uCut, fC = fCut / scale;
  const world = new Array(P.length);
  for (let i = 0; i < P.length; i++) { world[i] = P[i].sites.map(() => ({ x: 0, y: 0 })); siteWorld(P[i], world[i]); }
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    for (let a = 0; a < world[i].length; a++) for (let b = 0; b < world[j].length; b++) {
      const dx = world[j][b].x - world[i][a].x, dy = world[j][b].y - world[i][a].y;
      const r = Math.max(Math.hypot(dx, dy), 1e-9);
      if (r < rcEff) {
        const rr = Math.max(r, R_GUARD * scale);
        const sr6 = Math.pow(sigEff / rr, 6), sr12 = sr6 * sr6;
        E += 4 * epsEff * (sr12 - sr6) - uC - (rr - rcEff) * fC;
      }
      if (sim.charges && sim.q0 > 0 && r < rcEff) E += KE * P[i].q * P[j].q / Math.sqrt(r * r + SOFT * SOFT);
    }
  }
  return E;
}

// Sample a 2D Maxwell–Boltzmann velocity: each component ~ Normal(0, sqrt(theta)).
function maxwell(vx, vy, theta, rng) {
  const s = Math.sqrt(Math.max(theta, 1e-12));
  const box = () => {
    let u = 0, v = 0;
    while (u === 0) u = rng();
    while (v === 0) v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  vx.x = box() * s;
  vy.x = box() * s;
}

// --- simulation object ----------------------------------------------------
export function createSimulation(opts = {}) {
  const {
    seed = 12345,
    rng = mulberry32(seed),
    n = N,
    thetaTarget = 0.15,
    cohesion = 4.0,
    charges = false,
    q0 = 0.5,
    gravity = G,
    thermostat = true,
    restitution = RESTITUTION,
    guard = true,
    initial = null,
    substance = null,
    T_K = null,
    phase = null,
  } = opts;
  const def = SUBSTANCES[substance] || null;
  const molecules = !!def;
  let theta0 = thetaTarget;
  if (molecules) {
    if (phase && PHASE_COHESION[phase]) theta0 = kelvinToTheta(phaseTargets(substance)[phase], substance);
    else if (T_K !== null) theta0 = kelvinToTheta(T_K, substance);
  }
  const particles = initial || (molecules
    ? seedMolecules({ n, rng, substance: def.key, phase: phase || 'solid' })
    : seedLattice({ n, rng }));
  if (charges) {
    for (let i = 0; i < particles.length; i++) particles[i].q = (i % 2 === 0 ? 1 : -1) * q0;
  } else {
    for (const p of particles) p.q = 0;
  }
  const sim = {
    particles, rng, n: particles.length,
    thetaTarget: theta0, cohesion, gravity, thermostat, restitution, guard,
    charges, q0,
    measured: theta0,   // set once on reset so the thermometer responds immediately
    Tdisplay: invCal(theta0),
    frame: 0,
    maxDisp: 0,              // largest per-substep displacement (diagnostic)
    energy: null,
    forces: [],
    // Additive Matter-view state. Legacy point-particle sims keep molecules=false.
    molecules,
    substanceKey: molecules ? def.key : null,
    substanceDef: def,
    phase: molecules ? (phase || null) : null,
    inset: molecules ? Math.max(...def.sites.map((s) => Math.hypot(s.dx, s.dy) + s.r)) + 1 : R,
    frozen: molecules && thetaToKelvin(theta0, def.key) <= def.meltK,
    T_K_display: molecules ? thetaToKelvin(theta0, def.key) : null,
  };
  // Normalise initial speed so the thermostat starts from the requested temperature.
  const m = measureTemperature(sim);
  if (m < 1e-12) {
    const comp = { x: 0 }, comp2 = { x: 0 };
    for (const p of particles) {
      maxwell(comp, comp2, theta0, rng);
      p.vx = comp.x; p.vy = comp2.x;
    }
    sim.measured = theta0;
  }
  sim.energy = totalEnergy(sim);
  return sim;
}

// --- forces ---------------------------------------------------------------
function pairForce(sim) {
  if (sim.molecules) return pairForceMolecules(sim);
  const P = sim.particles, f = new Array(P.length);
  for (let i = 0; i < P.length; i++) f[i] = { x: 0, y: 0 };
  const epsEff = EPS * sim.cohesion;
  const { f: fCutLJ } = ljCutoff(epsEff);
  const coulombOn = sim.charges && sim.q0 > 0;
  for (let i = 0; i < P.length; i++) {
    for (let j = i + 1; j < P.length; j++) {
      const dx = P[j].x - P[i].x, dy = P[j].y - P[i].y;
      let r = Math.hypot(dx, dy);
      if (r < 1e-9) r = 1e-9;
      const nx = dx / r, ny = dy / r;
      const rr = Math.max(r, R_GUARD);

      // Lennard-Jones, force-shifted at r_c.
      let fLJ = 0;
      if (rr < RC) {
        const sr6 = Math.pow(SIGMA / rr, 6);
        const sr12 = sr6 * sr6;
        const fRaw = (24 * epsEff / rr) * (2 * sr12 - sr6);
        fLJ = fRaw - fCutLJ; // subtract epsEff-scaled cutoff force (constant, along r-hat)
      }
      // Softened Coulomb, force-shifted at r_c using the same construction.
      let fC = 0;
      if (coulombOn && r < RC) {
        const s2 = SOFT * SOFT;
        const qq = KE * P[i].q * P[j].q;
        const fRaw = qq / (r * r + s2);
        const fCut = qq / (RC * RC + s2);
        fC = fRaw - fCut;
      }
      // Positive f = repulsion (force on i away from j). LJ fRaw is positive for r < r0.
      // Coulomb with like charges (qq>0) is repulsive (positive), opposite attractive (negative).
      const fmag = fLJ + fC;
      f[i].x -= fmag * nx; f[i].y -= fmag * ny;
      f[j].x += fmag * nx; f[j].y += fmag * ny;

      // Repulsion guard: separate overlapping pair to 7.2 px and cancel approaching radial velocity.
      if (sim.guard !== false && r < R_GUARD) {
        const push = (R_GUARD - r) * 0.5;
        P[i].x -= nx * push; P[i].y -= ny * push;
        P[j].x += nx * push; P[j].y += ny * push;
        const vr = (P[j].vx - P[i].vx) * nx + (P[j].vy - P[i].vy) * ny;
        if (vr < 0) {
          P[i].vx += vr * nx; P[i].vy += vr * ny;
          P[j].vx -= vr * nx; P[j].vy -= vr * ny;
        }
      }
    }
  }
  // Gravity + global force clamp.
  for (let i = 0; i < P.length; i++) {
    f[i].y += sim.gravity; // m = 1
    const mag = Math.hypot(f[i].x, f[i].y);
    if (mag > F_MAX) { f[i].x = f[i].x / mag * F_MAX; f[i].y = f[i].y / mag * F_MAX; }
  }
  return f;
}

function clampVelocity(p) {
  const s = Math.hypot(p.vx, p.vy);
  if (s > V_MAX) { p.vx = p.vx / s * V_MAX; p.vy = p.vy / s * V_MAX; }
}

function reflect(p, sim) {
  const { x0, y0, x1, y1 } = CHAMBER;
  const e = sim.restitution;
  if (p.x < x0) { p.x = x0; if (p.vx < 0) p.vx = -e * p.vx; }
  else if (p.x > x1) { p.x = x1; if (p.vx > 0) p.vx = -e * p.vx; }
  if (p.y < y0) { p.y = y0; if (p.vy < 0) p.vy = -e * p.vy; }
  else if (p.y > y1) { p.y = y1; if (p.vy > 0) p.vy = -e * p.vy; }
}

// One velocity-Verlet substep: a(t) -> half-kick, drift, recompute a(t+dt), half-kick.
function verletSubstep(sim, f) {
  if (sim.molecules) return verletSubstepMolecules(sim, f);
  const P = sim.particles;
  const half = 0.5 * DT_SUB * DT_SUB;
  for (let i = 0; i < P.length; i++) {
    const p = P[i];
    p.x += p.vx * DT_SUB + half * f[i].x;
    p.y += p.vy * DT_SUB + half * f[i].y;
  }
  const f2 = pairForce(sim);
  let maxDisp = 0;
  for (let i = 0; i < P.length; i++) {
    const p = P[i];
    p.vx += 0.5 * DT_SUB * (f[i].x + f2[i].x);
    p.vy += 0.5 * DT_SUB * (f[i].y + f2[i].y);
    clampVelocity(p);
    reflect(p, sim);
    const d = Math.hypot(p.vx * DT_SUB, p.vy * DT_SUB);
    if (d > maxDisp) maxDisp = d;
  }
  sim.maxDisp = Math.max(sim.maxDisp, maxDisp);
  return f2;
}

export function measureTemperature(sim) {
  const P = sim.particles;
  if (!P.length) return 0;
  let sum = 0;
  for (const p of P) sum += p.vx * p.vx + p.vy * p.vy;
  return sum / (2 * P.length); // theta = <v^2>/2
}

export function totalEnergy(sim) {
  if (sim.molecules) return totalEnergyMolecules(sim);
  const P = sim.particles;
  let E = 0;
  for (const p of P) E += 0.5 * (p.vx * p.vx + p.vy * p.vy) + sim.gravity * p.y;
  const epsEff = EPS * sim.cohesion;
  const { u: uCutLJ, f: fCutLJ } = ljCutoff(epsEff);
  for (let i = 0; i < P.length; i++) {
    for (let j = i + 1; j < P.length; j++) {
      const dx = P[j].x - P[i].x, dy = P[j].y - P[i].y;
      const r = Math.max(Math.hypot(dx, dy), 1e-9);
      if (r < RC) {
        const rr = Math.max(r, R_GUARD);
        const sr6 = Math.pow(SIGMA / rr, 6), sr12 = sr6 * sr6;
        const uLJ = 4 * epsEff * (sr12 - sr6) - uCutLJ - (rr - RC) * fCutLJ;
        E += uLJ;
      }
      if (sim.charges && sim.q0 > 0 && r < RC) {
        const qq = KE * P[i].q * P[j].q;
        E += qq / Math.sqrt(r * r + SOFT * SOFT);
      }
    }
  }
  return E;
}

function thermostat(sim) {
  sim.measured = measureTemperature(sim);
  if (!sim.thermostat) return;
  if (sim.measured < 1e-6) {
    const comp = { x: 0 }, comp2 = { x: 0 };
    for (const p of sim.particles) {
      maxwell(comp, comp2, sim.thetaTarget, sim.rng);
      p.vx = comp.x; p.vy = comp2.x;
      if (sim.molecules && !p.mono) p.omega = (sim.rng() * 2 - 1) * OMEGA_MAX * 0.3;
    }
    sim.measured = sim.thetaTarget;
    return;
  }
  const arg = 1 + (DT_FRAME / TAU_T) * (sim.thetaTarget / sim.measured - 1);
  const lambda = clamp(Math.sqrt(Math.max(arg, 1e-9)), LAMBDA_MIN, LAMBDA_MAX);
  for (const p of sim.particles) {
    p.vx *= lambda; p.vy *= lambda; clampVelocity(p);
    if (sim.molecules && !p.mono) {
      p.omega *= lambda;
      if (p.omega > OMEGA_MAX) p.omega = OMEGA_MAX;
      else if (p.omega < -OMEGA_MAX) p.omega = -OMEGA_MAX;
    }
  }
  sim.measured = measureTemperature(sim);
}

// Advance one rendered frame: SUBSTEPS Verlet substeps then one thermostat application.
export function step(sim, params = {}) {
  // A substance change is a reseed (new site geometry); a phase change is NOT —
  // it only retargets the existing bodies via the same Verlet/thermostat path.
  if (params.substance !== undefined && SUBSTANCES[params.substance]) {
    const key = SUBSTANCES[params.substance].key;
    if (key !== sim.substanceKey) {
      const def = SUBSTANCES[key];
      const nextPhase = params.phase && PHASE_COHESION[params.phase] ? params.phase : (sim.phase || 'solid');
      sim.particles = seedMolecules({ n: sim.n, rng: sim.rng, substance: key, phase: nextPhase });
      sim.n = sim.particles.length;
      sim.substanceKey = key;
      sim.substanceDef = def;
      sim.molecules = true;
      sim.phase = nextPhase;
      sim.inset = Math.max(...def.sites.map((s) => Math.hypot(s.dx, s.dy) + s.r)) + 1;
      sim.T_K_display = thetaToKelvin(sim.thetaTarget, key);
      sim.frozen = sim.T_K_display <= def.meltK;
    }
  }
  if (params.phase !== undefined && PHASE_COHESION[params.phase]) {
    sim.phase = params.phase;
    if (sim.molecules) sim.thetaTarget = kelvinToTheta(phaseTargets(sim.substanceKey)[params.phase], sim.substanceKey);
    if (params.cohesion === undefined) sim.cohesion = PHASE_COHESION[params.phase];
    if (params.gravity === undefined) sim.gravity = PHASE_GRAVITY[params.phase];
  }
  if (params.T_K !== undefined && sim.molecules) sim.thetaTarget = kelvinToTheta(params.T_K, sim.substanceKey);
  if (params.thetaTarget !== undefined) sim.thetaTarget = params.thetaTarget;
  if (params.cohesion !== undefined) sim.cohesion = params.cohesion;
  if (params.charges !== undefined) {
    sim.charges = !!params.charges;
    for (let i = 0; i < sim.particles.length; i++) {
      sim.particles[i].q = sim.charges ? (i % 2 === 0 ? 1 : -1) * (params.q0 ?? sim.q0) : 0;
    }
  }
  if (params.q0 !== undefined) {
    sim.q0 = clamp(params.q0, 0.1, 1.0);
    if (sim.charges) for (let i = 0; i < sim.particles.length; i++) sim.particles[i].q = (i % 2 === 0 ? 1 : -1) * sim.q0;
  }
  if (params.gravity !== undefined) sim.gravity = params.gravity;
  if (params.thermostat !== undefined) sim.thermostat = !!params.thermostat;
  if (params.resetTemperature) {
    sim.measured = sim.thetaTarget; sim.Tdisplay = invCal(sim.thetaTarget);
    if (sim.molecules) {
      sim.T_K_display = thetaToKelvin(sim.thetaTarget, sim.substanceKey);
      sim.frozen = sim.T_K_display <= sim.substanceDef.meltK;
    }
  }

  let f = pairForce(sim);
  sim.maxDisp = 0;
  for (let s = 0; s < SUBSTEPS; s++) f = verletSubstep(sim, f);
  thermostat(sim);

  // EMA display temperature (spec §2: alpha = 0.15). The legacy °C display is
  // untouched; the Matter view reads its own Kelvin EMA from the same θ.
  if (sim.molecules) {
    const kTarget = thetaToKelvin(sim.measured, sim.substanceKey);
    sim.T_K_display += 0.15 * (kTarget - sim.T_K_display);
    sim.frozen = sim.T_K_display <= sim.substanceDef.meltK;
  } else {
    const target = clamp(invCal(sim.measured), -30, 110);
    sim.Tdisplay += 0.15 * (target - sim.Tdisplay);
  }
  sim.frame++;
  sim.energy = totalEnergy(sim);
  sim.forces = f;
  return sim;
}
