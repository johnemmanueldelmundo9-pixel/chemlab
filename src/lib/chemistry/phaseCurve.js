// Heating-curve phase-change wrapper. Pure; the single source of truth is heatingCurve()
// in thermoEngine.js. Implements spec §4: q -> { T, thetaTarget, cohesion, segmentIndex, xi, dHsign }.
import { heatingCurve } from './thermoEngine.js';
import { cal } from './particleEngine.js';

// Pin the mode to the spec defaults so verification is deterministic.
const CURVE = heatingCurve({ mass: 10, T1: -10, T2: 110 });
export const SEGMENTS = CURVE.segments;
export const TOTAL_KJ = CURVE.totalKj; // 30.534

// Cohesion c multipliers per segment at xi = 0 and xi = 1 (spec §4 table).
const COHESION = [
  [4.0, 4.0],  // 0 warm ice
  [4.0, 1.2],  // 1 melt plateau
  [1.2, 3.0],  // 2 warm liquid
  [3.0, 0.25], // 3 boil plateau
  [0.25, 0.25],// 4 warm steam
];

const clamp01 = (x) => Math.max(0, Math.min(1, x));

// q is in kJ, direction is 'endo' (0->4) or 'exo' (4->0).
export function curveState(q, direction = 'endo') {
  const total = TOTAL_KJ;
  const qc = Math.max(0, Math.min(total, Number.isFinite(q) ? q : 0));
  const endo = direction !== 'exo';

  // Locate segment from the cumulative kJ breakpoints.
  let i = SEGMENTS.findIndex((s) => qc <= s.endKj);
  if (i < 0) i = SEGMENTS.length - 1;
  const s = SEGMENTS[i];
  const span = s.endKj - s.startKj;
  let xi = span > 0 ? (qc - s.startKj) / span : 0;
  xi = clamp01(xi);

  // Plateaus are flat: T fixed at 0 or 100 regardless of xi.
  const isPlateau = Math.abs(s.from - s.to) < 1e-12;
  const T = isPlateau ? s.from : s.from + xi * (s.to - s.from);

  // Cohesion is a SINGLE-VALUED function of q — it does not branch on direction.
  // Cooling simply traverses q in reverse, so the same table gives 0.25->3.0
  // condensing (boil plateau read right-to-left) and 1.2->4.0 freezing (melt
  // plateau read right-to-left). Mirroring c on exo made cooling run backwards.
  const [c0, c1] = COHESION[i];
  const cohesion = c0 + xi * (c1 - c0);

  // The reversal flips ΔH sign only; |ΔH| and the cohesion mapping are unchanged.
  const dHsign = endo ? 1 : -1;

  return {
    T,
    thetaTarget: cal(T),
    cohesion,
    segmentIndex: i,
    xi,
    dHsign,
    name: s.name,
    isPlateau,
    qKj: qc,
    totalKj: total,
    dH: s.q, // magnitude in J, identical in both directions
  };
}
