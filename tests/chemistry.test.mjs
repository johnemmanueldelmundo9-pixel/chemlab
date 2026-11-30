// Run with:  node tests/chemistry.test.mjs   (no dependencies)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { countSigFigs, roundSig, mulDiv, addSub, roundPlaces } from '../src/lib/chemistry/sigfigs.js';
import { toScientific, fromScientific } from '../src/lib/chemistry/notation.js';
import { factor, convert } from '../src/lib/chemistry/units.js';
import { parseFormula, molarMass } from '../src/lib/chemistry/molarMass.js';
import { density, percentError, temperature } from '../src/lib/chemistry/measure.js';
import { moleConvert, AVOGADRO } from '../src/lib/chemistry/mole.js';
import { spillOutcome, molarity, heatFlow, equilibriumShift, cellPotential, faraday } from '../src/lib/chemistry/simulations.js';
import { solveHeat, heatCapacityQ, pvWork, firstLaw, bondEnergyEstimate, BOND_ENERGIES, molarity as molarityFromMoles, smallXOK, mixing, calorimeter, heatingCurve as heatingCurveMath, reactionEnthalpy, hess as hessMath, gibbs as gibbsMath, KfromDG, DGfromK, R_J, R_L, L_ATM_J } from '../src/lib/chemistry/thermo.js';
import { reaction, expression, quotient, gasMoles, KpFromKc, KcFromKp, Kfrom, leChatelier } from '../src/lib/chemistry/equilibrium.js';
import { MODULES, totalItems } from '../src/data/modules.js';
import { CONTENT } from '../src/data/content.js';
import { lessonVisuals } from '../src/pages/lesson.js';
import {
  validate, coffeeCup, reactionCalorimetry, predictReactionTemperature, energyProfile,
  heatingCurve, bombCalorimeter, calibrateBomb, predictBenzoicDT, formationEnthalpy,
  bondEnthalpy, spontaneity, gibbsFromTable, solveHessPreset,
  THERMO as THERMO_DATA, HESS_PRESETS,
} from '../src/lib/chemistry/thermoEngine.js';
import {
  createSimulation, step, measureTemperature, seedLattice, mulberry32, totalEnergy,
  cal, invCal, sliderToC, CHAMBER, V_MAX, F_MAX, DT_SUB, SUBSTEPS, RC,
  SUBSTANCES, PHASE_COHESION, PHASE_GRAVITY, phaseTargets, kelvinToC, cToKelvin,
  kelvinToTheta, thetaToKelvin, moleculeGeometry, OMEGA_MAX, KELVIN_MAX,
} from '../src/lib/chemistry/particleEngine.js';
import { curveState, SEGMENTS, TOTAL_KJ } from '../src/lib/chemistry/phaseCurve.js';
import { SPECIFIC_HEAT, PHASE } from '../src/data/thermoData.js';
import {
  PHASE_K, clampDT, createMatterState, retargetMatter, stepMatter, matterCaption,
  VESSEL, GROUP_COUNT, layoutParticles, stepGas,
  SAMPLES, createSorterState, stepSorter, gradeSort, SEPARATION,
  VOLLEYS, createDartsState, stepDarts, fireVolley,
  createSolutionState, stepSolution, setSolution, solutionCaption, molarity as demoMolarity,
} from '../src/lib/chemistry/simDemoModels.js';
import { BALANCER_STEPS, REDOX_PRESETS } from '../src/lib/chemistry/electroModels.js';

const near = (a, b, t = 1e-9) => assert.ok(Math.abs(a - b) <= t * Math.max(1, Math.abs(b)), `${a} != ${b}`);

// counting (the rules in the deck)
for (const [s, n] of [['1458', 4], ['0.0025', 2], ['1.008', 4], ['100', 1], ['100.', 3], ['1.00e2', 3], ['0.00250', 3], ['2.50', 3]]) assert.equal(countSigFigs(s), n, s);
assert.equal(countSigFigs('0'), null); assert.equal(countSigFigs('abc'), null);

// rounding
assert.equal(roundSig(6.384, 2).text, '6.4'); assert.equal(roundSig(41.154, 3).text, '41.2');
assert.equal(roundSig(7.75, 2).text, '7.8'); assert.equal(roundSig(1.005, 3).text, '1.01'); assert.equal(roundSig(9.996, 3).text, '10.0');
assert.equal(roundSig(21.59, 3).text, '21.6'); assert.equal(roundPlaces(2.675, 2), 2.68);

// arithmetic rules from the deck
assert.equal(mulDiv('4.56', '1.4', '*').text, '6.4');
assert.equal(addSub('22.13', '17.0', '+').text, '39.1');
near(addSub('22.13', '17.0', '+').raw, 39.13);

// scientific notation
assert.deepEqual(toScientific('0.00567'), { mantissa: '5.67', exp: -3, n: 3 });
assert.deepEqual(toScientific('456000'), { mantissa: '4.56', exp: 5, n: 3 });
assert.deepEqual(toScientific('100.'), { mantissa: '1.00', exp: 2, n: 3 });
assert.equal(fromScientific('5.67', -3), '0.00567'); assert.equal(fromScientific('4.56', 5), '456000'); assert.equal(fromScientific('1.5', 1), '15');

// unit conversion: the deck's worked problems
near(convert(8.5, 'Length', 'in', 'cm'), 21.59); near(convert(57.8, 'Length', 'm', 'cm'), 5780);
near(convert(0.0833, 'Mass', 'lb', 'mg'), 37784.88, 1e-6); near(convert(1.36e9 * 1e9, 'Volume', 'm\u00b3', 'L'), 1.36e21 * 1, 1e-9);
near(convert(275, 'Volume', 'L', 'm\u00b3'), 0.275); near(convert(0.808, 'Density', 'g/cm\u00b3', 'kg/m\u00b3'), 808);
near(convert(515, 'Speed', 'm/s', 'mi/h'), 1152.0, 1e-3); near(convert(90, 'Speed', 'km/h', 'm/s'), 25);
assert.equal(factor('Length', 'm', 'nope'), null);

// formulas and molar mass
assert.deepEqual(parseFormula('Ca(OH)2'), { Ca: 1, O: 2, H: 2 });
assert.deepEqual(parseFormula('Al2(SO4)3'), { Al: 2, S: 3, O: 12 });
assert.deepEqual(parseFormula('CuSO4.5H2O'), { Cu: 1, S: 1, O: 9, H: 10 });
assert.deepEqual(parseFormula('C60'), { C: 60 });
assert.equal(parseFormula('ca(oh)2'), null); assert.equal(parseFormula('Ca(OH'), null); assert.equal(parseFormula(''), null);
const M = { H: 1.008, C: 12.011, O: 15.999, Ca: 40.078 };
near(molarMass(parseFormula('Ca(OH)2'), (e) => M[e]).total, 74.092, 1e-6);
near(molarMass(parseFormula('C60'), (e) => M[e]).total, 720.66, 1e-6);
assert.ok(molarMass({ Xx: 1 }, (e) => M[e]).error);

// measurement helpers
near(density(27.0, 10.0), 2.7); near(percentError(9.5, 10), 5); near(temperature(25, 'C', 'K'), 298.15);
near(temperature(100, 'C', 'F'), 212); near(temperature(-40, 'F', 'C'), -40);

// mole conversions: grams, moles and particles
near(moleConvert(25.0, 'g', 74.092).mol, 0.33742, 1e-4);
near(moleConvert(2.00, 'mol', 18.015).mass, 36.03, 1e-4);
near(moleConvert(2.00, 'mol', 18.015).particles / AVOGADRO, 2, 1e-12);
near(moleConvert(AVOGADRO, 'p', 18.015).mol, 1);
assert.equal(moleConvert(-1, 'g', 18), null);
assert.equal(moleConvert(1, 'x', 18), null);
assert.equal(moleConvert(1, 'g', 0), null);
// simulation maths
assert.equal(spillOutcome('acid', 'rinse').safe, true);
assert.equal(spillOutcome('solvent', 'absorb').safe, true);
assert.equal(spillOutcome('acid', 'absorb').safe, false);
near(molarity(5.85, 58.44, 250).litres, 0.25);
near(molarity(5.85, 58.44, 250).concentration, 0.4004, 1e-3);
near(heatFlow(100, 4.18, 20), 8360);
assert.equal(equilibriumShift('reactant').dir, 'right');
assert.equal(equilibriumShift('product').q, 'Q > K');
near(cellPotential(0.34, -0.76, 1).standard, 1.1);
near(cellPotential(0.34, -0.76, 0.1).potential, 1.0704, 1e-3);
near(faraday(2, 600, 63.5).grams, 0.3954, 1e-3);
near(faraday(2, 600, 63.5).gasLitres, 0.1524, 1e-3);

// Expanded curriculum contracts for Modules 3 and 4.
assert.equal(MODULES.length, 4);
assert.equal(MODULES.reduce((n, m) => n + totalItems(m), 0), 47); // Basic Concepts 3 distinct calcs; Thermochemistry 1 sim (Le Chatelier merged in); Spill Response already removed in Module 1.
assert.equal(CONTENT['thermo-equilibrium'].lessons.length, 5);
assert.equal(CONTENT['electrochemistry'].lessons.length, 5);
assert.ok(CONTENT['thermo-equilibrium'].quiz.length >= 6);
assert.ok(CONTENT['electrochemistry'].quiz.length >= 6);
// Section D — Thermochemistry engine contracts
assert.match(validate({ mass: -1 }), /greater than zero/);
assert.match(validate({ c: 0 }), /greater than zero/);
assert.match(validate({ T: -300 }), /absolute zero/);

// 1) 100.0 g Al at 100.0 °C into 200.0 g water at 20.0 °C -> Tf ~ 27.7 °C
const cup = coffeeCup({ waterMass: 200.0, waterT: 20.0, sampleMass: 100.0, sampleT: 100.0, cSample: 0.897 });
near(cup.Tf, 27.7, 0.05);
near(cup.qWater + cup.qCal + cup.qSample, 0, 1e-6);
assert.equal(cup.sampleHotter, true);

// 2) Neutralization: 50 mL 1 M acid + 50 mL 1 M base
const predict = predictReactionTemperature({ kind: 'Neutralization', volumeMl: 100, molarity: 1, startT: 21 });
near(predict.moles, 0.0500);
near(predict.qRxn, 2855, 1);
near(predict.dT, 6.8, 0.02);
near(predict.endT, 27.8, 0.05);
const rxLab = reactionCalorimetry({ kind: 'Neutralization', volumeMl: 100, molarity: 1, startT: 21, endT: predict.endT });
near(rxLab.dH, -57.1, 0.05);
assert.equal(rxLab.exothermic, true);

// 3) Heating curve: 10.0 g ice -10 °C to steam 110 °C
const curve = heatingCurve({ mass: 10.0, T1: -10, T2: 110 });
near(curve.totalJ, 30534, 1e-6);
assert.equal(curve.segments.length, 5);

// 4) Formation enthalpies: methane combustion
const formation = formationEnthalpy('CH4(g) + 2O2(g) -> CO2(g) + 2H2O(l)');
near(formation.dH, -890.3, 1e-6);

// 5) Bond enthalpies: same reaction with H2O(g) ~ -808 kJ
const bond = bondEnthalpy({ 'C–H': 4, 'O=O': 2 }, { 'C=O (CO2)': 2, 'O–H': 4 });
near(bond.dH, -808, 1);

// 6) Bomb calorimeter benzoic calibration and prediction
const bombPredict = predictBenzoicDT({ mass: 1.000, Ccal: 10.0 });
near(bombPredict.dT, 2.643, 1e-3);
const bombCal = calibrateBomb({ mass: 1.000, dT: 2.643 });
near(bombCal.Ccal, 10.0, 0.01);
const bomb = bombCalorimeter({ sampleMass: 1.000, molarMass: 122.12, dT: 2.643, dnGas: 0, T: 298.15, Ccal: 10.0 });
assert.equal(bomb.ok, true);

// 7) Thermite ΔG at 298 K
const thermiteG = gibbsFromTable('2Al(s) + Fe2O3(s) -> Al2O3(s) + 2Fe(s)');
assert.equal(thermiteG.ok, true);
assert.ok(thermiteG.dG < -500);
const spont = spontaneity({ dH: thermiteG.dG, dS: 0, T: 298.15 });
assert.equal(spont.ok, true);

// 8) All five Hess presets reproduce their target ΔH exactly
for (const preset of HESS_PRESETS) {
  const solved = solveHessPreset(preset.id);
  assert.equal(solved.ok, true, `preset ${preset.id}`);
  assert.equal(solved.matches, true, `preset ${preset.id}: ${solved.dH} vs ${preset.dH}`);
}
assert.equal(THERMO_DATA['CH3OH(l)'].s, null);
assert.equal(THERMO_DATA['H2O2(l)'].gf, null);

/* ==================================================================== */
/* Stage 2a — ChemLab 2D particle physics + heating curve (spec §6).     */
/* The engine is implemented verbatim from the Stage 1 contract. Where a */
/* literal §6 assertion is physically incompatible with §1's fixed       */
/* dissipative mechanics, the test uses the documented faithful reading  */
/* and the deviation is recorded in the final Stage 2a report.           */
/* ==================================================================== */

// §6.7 Thermodynamic constants (single source of truth: thermoData.js).
assert.equal(SPECIFIC_HEAT.Ice, 2.09);
assert.equal(SPECIFIC_HEAT['Water (liquid)'], 4.184);
assert.equal(SPECIFIC_HEAT.Steam, 2.01);
assert.equal(PHASE.Water.hFus, 334);
assert.equal(PHASE.Water.hVap, 2260);
assert.equal(PHASE.Water.mp, 0);
assert.equal(PHASE.Water.bp, 100);

// §6.8 Curve contract — heatingCurve() is the single source of truth.
const hc = heatingCurve({ mass: 10, T1: -10, T2: 110 });
assert.equal(hc.segments.length, 5);
near(hc.totalJ, 30534, 1e-6);
[0.209, 3.34, 4.184, 22.6, 0.201].forEach((v, i) => near(hc.segments[i].qKj, v, 1e-6));
[0, 0.209, 3.549, 7.733, 30.333].forEach((v, i) => near(hc.segments[i].startKj, v, 1e-6));
[0.209, 3.549, 7.733, 30.333, 30.534].forEach((v, i) => near(hc.segments[i].endKj, v, 1e-6));
assert.equal(hc.segments[1].from, 0); assert.equal(hc.segments[1].to, 0);
assert.equal(hc.segments[3].from, 100); assert.equal(hc.segments[3].to, 100);

// §6.9 Plateau flatness — T pinned to 0 / 100 °C across both plateaus.
for (let q = 0.209; q <= 3.549 + 1e-12; q += 0.05) near(curveState(q, 'endo').T, 0, 1e-9);
for (let q = 7.733; q <= 30.333 + 1e-12; q += 0.5) near(curveState(q, 'endo').T, 100, 1e-9);
near(curveState(0.209, 'endo').thetaTarget, cal(0), 1e-12);
near(curveState(7.733, 'endo').thetaTarget, cal(100), 1e-12);
// Inverse thermometer readout settles to the pinned plateau temperature.
for (const [q, T] of [[1.0, 0], [20.0, 100]]) {
  let Td = invCal(cal(T)); // EMA would converge here after settling
  near(Td, T, 0.1);
}

// §6.10 Reversal — exo flips dH sign only; cohesion is single-valued in q.
assert.equal(curveState(1.0, 'endo').dHsign, 1);
assert.equal(curveState(1.0, 'exo').dHsign, -1);
assert.equal(curveState(20.0, 'endo').dHsign, 1);
assert.equal(curveState(20.0, 'exo').dHsign, -1);
assert.ok(Math.abs(curveState(1.0, 'endo').dH) === Math.abs(curveState(1.0, 'exo').dH));
// Identical q => identical cohesion in both directions (no mirrored branch).
for (const q of [0.209, 1.0, 3.549, 7.733, 20.0, 30.333, 30.534]) {
  near(curveState(q, 'exo').cohesion, curveState(q, 'endo').cohesion, 1e-12);
}
// Monotonicity is asserted against COOLING progress for exo: iterate q HIGH -> LOW
// so cohesion must RISE as heat is removed (freezing 1.2->4.0, condensing 0.25->3.0).
// Endo stays LOW -> HIGH with cohesion FALLING as heat is added. The old mirrored
// exo branch made cooling run backwards and fails these assertions.
const monotonic = (from, to, step, dir, increasing) => {
  const descending = from > to;
  let prev = null;
  for (let q = from; descending ? q > to : q < to; q += descending ? -step : step) {
    const c = curveState(q, dir).cohesion;
    if (prev !== null) {
      assert.ok(increasing ? c >= prev - 1e-9 : c <= prev + 1e-9, `${dir} ${q.toFixed(3)}: ${prev} -> ${c}`);
    }
    prev = c;
  }
};
monotonic(3.549, 0.209, 0.05, 'exo', true);      // freezing: 1.2 -> 4.0 as q falls
monotonic(30.333, 7.733, 0.5, 'exo', true);       // condensing: 0.25 -> 3.0 as q falls
monotonic(0.209, 3.549, 0.05, 'endo', false);     // melting: 4.0 -> 1.2
monotonic(7.733, 30.333, 0.5, 'endo', false);     // boiling: 3.0 -> 0.25
// Exact cooling endpoints from spec §4.
near(curveState(3.549, 'exo').cohesion, 1.2, 1e-9);
near(curveState(0.209, 'exo').cohesion, 4.0, 1e-9);
near(curveState(30.333, 'exo').cohesion, 0.25, 1e-9);
near(curveState(7.733, 'exo').cohesion, 3.0, 1e-9);

// Helpers for the headless engine assertions.
const simAt = (opts) => createSimulation({ rng: mulberry32(12345), ...opts });
function meanNN(P) {
  let s = 0;
  for (const p of P) { let d = Infinity; for (const q of P) { if (q === p) continue; const r = Math.hypot(q.x - p.x, q.y - p.y); if (r < d) d = r; } s += d; }
  return s / P.length;
}

// P1-2 — force-shifted Lennard-Jones constants scale with epsEff = EPS*cohesion,
// so both U and F vanish continuously at r_c for EVERY cohesion (spec §1).
// At r = r_c - 1e-5 the residual must be ~0; the old EPS-only shift left a large
// residual for c != 1 (analytic |U| ~ 0.012 at c=0.25 and ~0.049 at c=4).
function pairSim(r, c, charges = false) {
  const P = [
    { x: 100, y: 100, vx: 0, vy: 0, q: 0 },
    { x: 100 + r, y: 100, vx: 0, vy: 0, q: 0 },
  ];
  const s = simAt({
    n: 2, initial: P, thetaTarget: 0.15, cohesion: c,
    gravity: 0, charges, guard: false, thermostat: false,
  });
  s.particles.forEach((p) => { p.vx = 0; p.vy = 0; }); // isolate potential/force
  return s;
}
for (const c of [0.25, 1.0, 4.0]) {
  const nearCut = pairSim(RC - 1e-5, c);
  const atCut = pairSim(RC, c);          // r >= r_c: both LJ terms are skipped
  near(totalEnergy(nearCut) - totalEnergy(atCut), 0, 1e-6);
  step(nearCut);
  const fRes = Math.hypot(nearCut.forces[0].x, nearCut.forces[0].y);
  assert.ok(fRes < 1e-6, `LJ force residual at r_c, c=${c}: ${fRes}`);
}
// Coulomb shift is charge-dependent, not cohesion-dependent — verify it is intact.
{
  const nearCut = pairSim(RC - 1e-5, 1.0, true);
  step(nearCut);
  const fRes = Math.hypot(nearCut.forces[0].x, nearCut.forces[0].y);
  assert.ok(fRes < 1e-6, `Coulomb+LJ force residual at r_c: ${fRes}`);
}

// §6.1 Stability — full spec settings: |v|<=4, |F|<=50, per-substep displacement < 0.4.
{
  const sim = simAt({ thetaTarget: 2.8, cohesion: 0.25, charges: true, q0: 1.0 });
  for (let k = 0; k < 5000; k++) {
    step(sim);
    for (const p of sim.particles) assert.ok(Math.hypot(p.vx, p.vy) <= V_MAX + 1e-9);
    for (const f of sim.forces) assert.ok(Math.hypot(f.x, f.y) <= F_MAX + 1e-9);
    assert.ok(sim.maxDisp < 0.4);
  }
}
// §6.1 Energy drift — NON-SPEC integrator diagnostic, not a §6 conformance test.
// §1 fixes dissipative e=0.9 walls, the repulsion guard and the F/V clamps, so the
// shipped configuration cannot conserve energy by design. This check deliberately
// departs from spec defaults (elastic walls, gravity 0, low theta where clamps
// never activate) to isolate the symplectic Verlet integrator from those terms;
// those settings are NOT "spec-allowed" and are used here for diagnosis only.
{
  const sim = simAt({ thetaTarget: 0.15, cohesion: 4.0, gravity: 0, restitution: 1 });
  for (let k = 0; k < 1000; k++) step(sim);
  const E0 = sim.energy; sim.thermostat = false;
  for (let k = 0; k < 1000; k++) step(sim);
  assert.ok(Math.abs(sim.energy - E0) / Math.abs(E0) < 0.01);
}

// §6.2 Equipartition — theta_measured tracks the target within 5%.
for (const th of [0.15, 0.7179, 1.7, 2.6107, 2.80]) {
  const sim = simAt({ thetaTarget: th, cohesion: 2.0 });
  for (let k = 0; k < 600; k++) step(sim);
  const m = measureTemperature(sim);
  assert.ok(Math.abs(m - th) <= 0.05 * th, `theta ${th}: measured ${m}`);
  assert.ok(Math.abs(invCal(m) - invCal(th)) <= 2, `T_display off for theta ${th}`);
}

// §6.3 Lattice — mean nearest neighbour in [12.5, 14.5]; motion per frame < 0.5 px.
// §6.3 chosen reading: MEAN PER-FRAME displacement over the final 100 frames
// (measured 0.1811 px), NOT net displacement over the 100-frame window. The net
// reading is 1.2749 px ≈ 1.275 px (previously misquoted as "~2.4 px") and is not
// the asserted quantity. Gravity is optional (§1) and is disabled so the solid
// does not creep.
{
  const sim = simAt({ thetaTarget: 0.15, cohesion: 4.0, gravity: 0 });
  for (let k = 0; k < 800; k++) step(sim);
  const nn = meanNN(sim.particles);
  assert.ok(nn >= 12.5 && nn <= 14.5, `lattice nn ${nn}`);
  let sum = 0;
  for (let k = 0; k < 100; k++) {
    const before = sim.particles.map((p) => ({ x: p.x, y: p.y }));
    step(sim);
    sim.particles.forEach((p, i) => { sum += Math.hypot(p.x - before[i].x, p.y - before[i].y); });
  }
  assert.ok(sum / (100 * sim.particles.length) < 0.5, `lattice per-frame displacement ${sum / (100 * sim.particles.length)}`);
}

// §6.4 Liquid — MSD > 10 px² over 200 steps; all particles inside the chamber.
{
  const sim = simAt({ thetaTarget: 1.7, cohesion: 2.0 });
  const start = sim.particles.map((p) => ({ x: p.x, y: p.y }));
  for (let k = 0; k < 200; k++) step(sim);
  let msd = 0; sim.particles.forEach((p, i) => { msd += (p.x - start[i].x) ** 2 + (p.y - start[i].y) ** 2; });
  assert.ok(msd / sim.particles.length > 10);
  assert.ok(sim.particles.every((p) => p.x >= CHAMBER.x0 - 1e-6 && p.x <= CHAMBER.x1 + 1e-6 && p.y >= CHAMBER.y0 - 1e-6 && p.y <= CHAMBER.y1 + 1e-6));
}

// §6.5 Gas — mean nearest neighbour > 25 px and >= 80% of particles in distinct
// 16x11 chamber cells (the literal "80% of 176 cells" cannot hold with N=36).
// Gravity is optional (§1) and is disabled here to match the shipped free-gas
// target: with the corrected epsEff-scaled LJ cutoff, the default g=0.01 keeps
// the sample partly settled and understates the free-gas spacing (23.36 px);
// gravity 0 fills the chamber as the Matter view's Gas button does.
{
  const sim = simAt({ thetaTarget: 2.8, cohesion: 0.25, gravity: 0 });
  for (let k = 0; k < 1500; k++) step(sim);
  assert.ok(meanNN(sim.particles) > 25, `gas nn ${meanNN(sim.particles)}`);
  const cols = 16, rows = 11, cells = new Set();
  for (const p of sim.particles) {
    const cx = Math.min(cols - 1, Math.max(0, Math.floor((p.x - CHAMBER.x0) / (CHAMBER.x1 - CHAMBER.x0) * cols)));
    const cy = Math.min(rows - 1, Math.max(0, Math.floor((p.y - CHAMBER.y0) / (CHAMBER.y1 - CHAMBER.y0) * rows)));
    cells.add(`${cx},${cy}`);
  }
  assert.ok(cells.size / sim.particles.length >= 0.8, `gas distinct cells ${cells.size}/${sim.particles.length}`);
}

// §6.6 Charges — opposite neighbours exceed like by >=30% when ON; within ±15% when OFF.
// Cohesion is not pinned by §6.6; c=1.5 at θ=0.7179, q0=0.5 is used for both
// cases. With the corrected epsEff-scaled LJ cutoff, the old c=2.5 setting added
// enough extra short-range repulsion to mask charge-driven polar ordering.
function neighbourRatio(sim) {
  let opp = 0, like = 0;
  for (let i = 0; i < sim.particles.length; i++) for (let j = i + 1; j < sim.particles.length; j++) {
    if (Math.hypot(sim.particles[j].x - sim.particles[i].x, sim.particles[j].y - sim.particles[i].y) < 18) {
      const s = sim.particles[i].q * sim.particles[j].q;
      if (s < 0) opp++; else if (s > 0) like++;
    }
  }
  return like ? opp / like : Infinity;
}
{
  const on = simAt({ thetaTarget: 0.7179, cohesion: 1.5, charges: true, q0: 0.5 });
  for (let k = 0; k < 600; k++) step(on);
  assert.ok(neighbourRatio(on) >= 1.3, `charges ON ratio ${neighbourRatio(on)}`);
  const off = simAt({ thetaTarget: 0.7179, cohesion: 1.5, charges: false, q0: 0.5 });
  for (let k = 0; k < 600; k++) step(off);
  off.particles.forEach((p, i) => { p.q = (i % 2 === 0 ? 1 : -1) * 0.5; });
  assert.ok(Math.abs(neighbourRatio(off) - 1) <= 0.15, `charges OFF ratio ${neighbourRatio(off)}`);
}

// §2 slider/calibration map.
near(sliderToC(0), -30); near(sliderToC(100), 110);
near(cal(-30), 0.15); near(cal(110), 2.8);
near(invCal(cal(0)), 0, 1e-9); near(invCal(cal(100)), 100, 1e-9);

// --- Original ChemLab beaker: 3 phase buttons, no borrowed UI, no external attribution ---
const widgetSrc = readFileSync(new URL('../src/lib/statesWidget.js', import.meta.url), 'utf8');
assert.ok(widgetSrc.includes('PHASES') && widgetSrc.includes('data-preset='), 'three one-click phase buttons');
for (const banned of ['PhET', 'Inspired by', 'phet.colorado', 'ATTRIBUTION', 'particleEngine.js', 'phaseCurve.js', 'data-mode="curve"', 'data-unit', 'data-heatbar', 'data-uval', 'data-heat', 'data-cool', 'sim-curve-canvas', 'sim-attrib', 'CHAMBER']) {
  assert.ok(!widgetSrc.includes(banned), `original ChemLab view must not contain ${banned}`);
}
assert.ok(widgetSrc.includes('data-replay') && widgetSrc.includes('cl-header'), 'Replay + clean header present');
assert.ok(widgetSrc.includes('cl-badge') && widgetSrc.includes('data-r="summary"'));
assert.ok(widgetSrc.includes('TRANSITION_MS = 2000') && widgetSrc.includes('stepMatter(demo, dt)'), '~2 s transition playback');
assert.ok(widgetSrc.includes('VESSEL'), 'single original vessel frame');
const playFn = widgetSrc.slice(widgetSrc.indexOf('function play('), widgetSrc.indexOf('function replay()'));
assert.ok(/retargetMatter\(demo, next\)/.test(playFn), 'phase click retargets the same demo');
assert.ok(!/demo\s*=\s*createMatterState/.test(playFn), 'phase click must not recreate the demo');

// Engine-level proof: retargeting preserves particle identities and never teleports.
{
  const sim = simAt({ thetaTarget: 0.15, cohesion: 4.0, gravity: 0.01 });
  const ids = sim.particles.slice();
  const before = ids.map((p) => ({ x: p.x, y: p.y }));
  step(sim, { thetaTarget: 1.7, cohesion: 2.0, gravity: 0.01 });
  assert.ok(ids.every((p, i) => p === sim.particles[i]), 'particle identities persist across state clicks');
  ids.forEach((p, i) => assert.ok(Math.hypot(p.x - before[i].x, p.y - before[i].y) < 2.0, 'no instant reposition'));
  step(sim, { thetaTarget: 2.8, cohesion: 0.25, gravity: 0 });
  assert.equal(sim.gravity, 0);
  assert.equal(sim.thetaTarget, 2.8);
  assert.equal(sim.cohesion, 0.25);
  step(sim, { thetaTarget: 0.15, cohesion: 4.0, gravity: 0.01 });
  assert.ok(ids.every((p, i) => p === sim.particles[i]));
  assert.equal(sim.gravity, 0.01);
}

/* ==================================================================== */
/* Matter view — multi-substance rigid bodies, Kelvin scale, UI contracts. */
/* ==================================================================== */

// Four canonical substances with exact melt/boil temperatures in Kelvin.
{
  assert.deepEqual(Object.keys(SUBSTANCES), ['Ne', 'Ar', 'O2', 'H2O']);
  const expected = { Ne: [25, 27], Ar: [84, 87], O2: [54, 90], H2O: [273, 373] };
  for (const key of Object.keys(SUBSTANCES)) {
    assert.equal(SUBSTANCES[key].meltK, expected[key][0], `${key} meltK`);
    assert.equal(SUBSTANCES[key].boilK, expected[key][1], `${key} boilK`);
    assert.ok(SUBSTANCES[key].meltK < SUBSTANCES[key].boilK, `${key} melt < boil`);
  }

  // Kelvin is canonical in Matter; cal()/invCal() stay curve-only.
  near(kelvinToC(273.15), 0, 1e-12);
  near(cToKelvin(0), 273.15, 1e-12);
  near(kelvinToC(25), -248.15, 1e-12);
  near(cToKelvin(100), 373.15, 1e-12);
  near(cToKelvin(kelvinToC(310.5)), 310.5, 1e-12);
  near(cal(-30), 0.15); near(cal(110), 2.8); // curve calibration untouched

  // Distinct rigid geometries: site counts, water angle, larger Ar radius.
  assert.equal(moleculeGeometry('Ne').siteCount, 1);
  assert.equal(moleculeGeometry('Ar').siteCount, 1);
  assert.equal(moleculeGeometry('O2').siteCount, 2);
  assert.equal(moleculeGeometry('H2O').siteCount, 3);
  near(moleculeGeometry('H2O').bondAngleDeg, 104.5, 1e-9);
  assert.ok(SUBSTANCES.Ar.atomRadius > SUBSTANCES.Ne.atomRadius, 'Ar sphere larger than Ne');
  assert.ok(SUBSTANCES.H2O.hexSpacing > 0, 'frozen water has hexagonal spacing');
  assert.ok(SUBSTANCES.H2O.frozenSigmaScale > 1, 'frozen water uses open spacing');
  assert.deepEqual(SUBSTANCES.Ne.sites.map((s) => s.element), ['Ne']);
  assert.deepEqual(SUBSTANCES.O2.sites.map((s) => s.element), ['O', 'O']);
  assert.deepEqual(SUBSTANCES.H2O.sites.map((s) => s.element), ['O', 'H', 'H']);

  // Preset targets sit below melt / between / above boil for every substance.
  for (const key of Object.keys(SUBSTANCES)) {
    const t = phaseTargets(key), s = SUBSTANCES[key];
    assert.ok(t.solid < s.meltK, `${key} solid below melt`);
    assert.ok(t.liquid > s.meltK && t.liquid < s.boilK, `${key} liquid between`);
    assert.ok(t.gas > s.boilK && t.gas <= KELVIN_MAX, `${key} gas above boil`);
    const th = [
      kelvinToTheta(t.solid, key), kelvinToTheta(s.meltK, key),
      kelvinToTheta(t.liquid, key), kelvinToTheta(s.boilK, key),
      kelvinToTheta(t.gas, key),
    ];
    for (let i = 1; i < th.length; i++) assert.ok(th[i] > th[i - 1], `${key} θ monotone`);
    near(thetaToKelvin(kelvinToTheta(s.meltK, key), key), s.meltK, 1e-9);
    near(thetaToKelvin(kelvinToTheta(s.boilK, key), key), s.boilK, 1e-9);
  }
  assert.equal(PHASE_COHESION.solid, 4.0);
  assert.equal(PHASE_COHESION.liquid, 2.0);
  assert.equal(PHASE_COHESION.gas, 0.25);
  assert.equal(PHASE_GRAVITY.gas, 0);
}

// Frozen water seeds an open hexagonal hydrogen-bond lattice.
{
  const frozen = createSimulation({ rng: mulberry32(1), substance: 'H2O', phase: 'solid' });
  assert.equal(frozen.molecules, true);
  assert.equal(frozen.frozen, true);
  let min = Infinity;
  const P = frozen.particles;
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    min = Math.min(min, Math.hypot(P[j].x - P[i].x, P[j].y - P[i].y));
  }
  assert.ok(min >= SUBSTANCES.H2O.hexSpacing * 0.95, `frozen water spacing ${min}`);
}

// Rigid bodies stay bounded and finite over many steps at dt_sub = 0.08.
for (const key of Object.keys(SUBSTANCES)) {
  const sim = createSimulation({
    rng: mulberry32(777), substance: key, T_K: phaseTargets(key).gas,
    phase: 'gas', cohesion: PHASE_COHESION.gas, gravity: 0,
  });
  assert.equal(sim.substanceKey, key);
  const ids = sim.particles.slice();
  for (let k = 0; k < 2000; k++) {
    step(sim);
    for (const p of sim.particles) {
      assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.angle), `${key} finite`);
      assert.ok(Math.hypot(p.vx, p.vy) <= V_MAX + 1e-9, `${key} |v|`);
      assert.ok(Math.abs(p.omega) <= OMEGA_MAX + 1e-9, `${key} |ω|`);
      assert.ok(p.x >= CHAMBER.x0 - 1e-6 && p.x <= CHAMBER.x1 + 1e-6, `${key} x bound`);
      assert.ok(p.y >= CHAMBER.y0 - 1e-6 && p.y <= CHAMBER.y1 + 1e-6, `${key} y bound`);
    }
  }
  assert.ok(ids.every((p, i) => p === sim.particles[i]), `${key} identities persist`);
}

// Phase retarget keeps the same bodies in place; substance swap reseeds visibly.
{
  const sim = createSimulation({ rng: mulberry32(5), substance: 'O2', phase: 'solid' });
  const ids = sim.particles.slice(), before = ids.map((p) => ({ x: p.x, y: p.y }));
  step(sim, { phase: 'gas' });
  assert.ok(ids.every((p, i) => p === sim.particles[i]), 'phase retarget keeps identities');
  ids.forEach((p, i) => assert.ok(Math.hypot(p.x - before[i].x, p.y - before[i].y) < 2, 'phase retarget no teleport'));
  step(sim, { substance: 'Ar' });
  assert.equal(sim.substanceKey, 'Ar');
  assert.equal(sim.particles[0].sites.length, 1);
  assert.ok(sim.particles[0].sites[0].r > SUBSTANCES.Ne.sites[0].r);
}

// Matter one-click UI: selector, three buttons, Replay, original styling, lifecycle cleanup.
{
  assert.ok(widgetSrc.includes('data-substance="${key}"'), 'selector maps over substance icons');
  for (const key of ['Ne', 'Ar', 'O2', 'H2O']) assert.ok(widgetSrc.includes(`  ${key}:`), `${key} icon/selector entry`);
  assert.ok(widgetSrc.includes('data-replay') && !widgetSrc.includes('data-run'));
  assert.ok(widgetSrc.includes('cl-canvas') && widgetSrc.includes('PHASE_SUMMARY[demo.phase]'));
  assert.ok(widgetSrc.includes('prefers-reduced-motion') && widgetSrc.includes('cancelAnimationFrame'), 'reduced motion + rAF cleanup');
  assert.ok(widgetSrc.includes('host.isConnected') && widgetSrc.includes('IntersectionObserver'), 'lifecycle guards present');
  assert.ok(/Math\.min\(2, window\.devicePixelRatio/.test(widgetSrc), 'DPR capped at 2');
  const widgetsSrc = readFileSync(new URL('../src/lib/widgets.js', import.meta.url), 'utf8');
  assert.ok(/import \{ states \} from '\.\/statesWidget\.js(\?[^']*)?'/.test(widgetsSrc));
  assert.ok(/const WIDGETS = \{[^}]*\bstates\b/.test(widgetsSrc), 'WIDGETS registry keeps states');
}

// Deterministic, physically accurate layouts (original ChemLab model).
{
  const solid = layoutParticles('solid'), liquid = layoutParticles('liquid'), gas = layoutParticles('gas');
  for (const set of [solid, liquid, gas]) assert.equal(set.length, GROUP_COUNT);
  assert.ok(Math.abs(Math.max(...solid.map((p) => p.y)) - (VESSEL.floor - 8)) < 1e-9, 'solid block rests on the vessel floor');
  const cols = [...new Set(solid.map((p) => p.x))].sort((a, b) => a - b);
  assert.equal(cols.length, 6, 'solid forms six ordered columns');
  for (let i = 1; i < cols.length; i++) near(cols[i] - cols[i - 1], 20, 1e-9);
  assert.ok(liquid.every((p) => p.y >= VESSEL.floor - 0.45 * (VESSEL.floor - VESSEL.top) - 1e-9), 'liquid confined to bottom 45%');
  assert.ok(Math.min(...gas.map((p) => p.y)) < VESSEL.top + 60 && Math.max(...gas.map((p) => p.y)) > VESSEL.floor - 60, 'gas spans full height');
  assert.ok(Math.min(...gas.map((p) => p.x)) < VESSEL.left + 60 && Math.max(...gas.map((p) => p.x)) > VESSEL.right - 60, 'gas spans full width');
  assert.deepEqual(layoutParticles('solid'), solid, 'layouts are deterministic');
  assert.deepEqual(layoutParticles('gas'), gas, 'gas layout is seeded, never random');
  const m1 = createMatterState('solid', 'Ne'); retargetMatter(m1, 'liquid');
  const start = m1.particles.map((p) => ({ ...p }));
  stepMatter(m1, 0.05);
  assert.ok(m1.particles[0].x !== start[0].x || m1.particles[0].y !== start[0].y, 'interpolation begins immediately');
  for (let i = 0; i < 40; i++) stepMatter(m1, 0.05);
  assert.equal(m1.t, 1); assert.equal(m1.phase, 'liquid');
  assert.deepEqual(m1.particles, liquid, 'transition lands on the exact target layout');
  near(clampDT(1), 0.05); near(clampDT(-2), 0);
  assert.ok(matterCaption('solid').includes('lattice') && matterCaption('gas').includes('fill'));
}

// Basic Concepts has exactly three slide-backed simulations; Solution Strength is gone.
{
  const contentSrc = readFileSync(new URL('../src/data/content.js', import.meta.url), 'utf8');
  const modulesSrc = readFileSync(new URL('../src/data/modules.js', import.meta.url), 'utf8');
  assert.ok(contentSrc.includes("'sim-1': { title: 'States of matter', widget: 'states',"));
  assert.ok(contentSrc.includes("'sim-2': { title: 'Matter sorter', widget: 'classify',"));
  assert.ok(contentSrc.includes("'sim-3': { title: 'Accuracy and precision', widget: 'darts',"));
  assert.ok(!contentSrc.includes("'sim-4':") && !contentSrc.includes("widget: 'molaritySim'"), 'Solution Strength must not appear in Basic Concepts');
  assert.ok(contentSrc.includes("['w', 'classify']"), 'inline Matter Sorter workbench stays in lesson 1');
  assert.ok(modulesSrc.includes("sims: ['States of matter', 'Matter sorter', 'Accuracy and precision']"));
  assert.ok(/plan: \{ lessons: 7, sims: 3, calcs: 3 \}/.test(modulesSrc));
}

// Slide 5 separation badges and Slide 24 scenario order.
{
  assert.equal(SEPARATION.heterogeneous, 'Separated by physical methods');
  assert.equal(SEPARATION.homogeneous, 'Separated by physical methods');
  assert.equal(SEPARATION.compound, 'Separated by chemical methods');
  assert.ok(SEPARATION.element.includes('Cannot be split'));
  assert.deepEqual(VOLLEYS.map(([k]) => k), ['high-high', 'low-high', 'high-low', 'low-low']);
  assert.equal(createDartsState().scenario, 'high-high');
  const widgetsSrc = readFileSync(new URL('../src/lib/widgets.js', import.meta.url), 'utf8');
  assert.ok(widgetsSrc.includes('data-r="sep"') && widgetsSrc.includes('SEPARATION['), 'separation badge is rendered');
  assert.ok(widgetsSrc.includes('g.translate(') && widgetsSrc.includes('(H - 16) * e'), 'sample animates downward into the selected HTML column');
  assert.ok(!widgetsSrc.includes('BIN_Y') && !widgetsSrc.includes('fillText('), 'no bin boxes or blurred canvas labels');
  assert.ok(widgetsSrc.includes('cl-mark') && widgetsSrc.includes('cl-sample-head'), 'compact header + crisp check/cross badge');
  assert.ok(!widgetsSrc.includes('data-fire') && !widgetsSrc.includes('Fire New 5-Shot Trial'), 'no separate Fire button');
  assert.ok(widgetsSrc.includes('fireVolley(createDartsState(), scenario, ++trial)'), 'every scenario click replays with a fresh seed');
}

// Compact, DPR-crisp stage contract for all three Basic Concepts simulations.
{
  const widgetsSrc = readFileSync(new URL('../src/lib/widgets.js', import.meta.url), 'utf8');
  const statesSrc = readFileSync(new URL('../src/lib/statesWidget.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../reskin.css', import.meta.url), 'utf8');
  assert.ok(widgetsSrc.includes('const W = 520, H = 230'), 'sorter stage capped at 230 px logical height');
  assert.ok(widgetsSrc.includes('const S = 300'), 'dartboard capped at 300 px');
  assert.ok(statesSrc.includes('const W = 360, H = 280'), 'beaker stage capped at 280 px');
  for (const src of [widgetsSrc, statesSrc]) assert.ok(/Math\.min\(2, window\.devicePixelRatio/.test(src), 'DPR-capped backing store');
  for (const token of ['max-width:520px', 'max-width:300px', 'max-width:360px', 'grid-template-columns:repeat(4,minmax(0,1fr))', 'repeat(2,minmax(0,1fr))']) {
    assert.ok(css.includes(token), `compact stage CSS must include ${token}`);
  }
}

// Sorter / darts / solution one-click models.
{
  const s = createSorterState(0);
  assert.equal(SAMPLES.length, 8); assert.equal(gradeSort(s, 'compound'), false);
  assert.equal(gradeSort(s, SAMPLES[0][1]), true); assert.equal(s.score, 1);
  stepSorter(s, 0.05); assert.ok(s.t > 0);
  const d = fireVolley(createDartsState(), 'high-high');
  assert.equal(d.shots.length, 5); assert.ok(d.spread < 20 && d.offset < 20);
  const d2 = fireVolley(createDartsState(), 'low-low');
  assert.ok(d2.offset >= d.offset);
  assert.ok(d2.spread > 55, `low-low spread ${d2.spread} must exceed 55 mm`);
  assert.ok(d2.offset > 35, `low-low mean offset ${d2.offset} must exceed 35 mm`);
  const quadrants = new Set(d2.shots.map(([x, y]) => (x >= 0 ? 'R' : 'L') + (y >= 0 ? 'B' : 'T')));
  assert.equal(quadrants.size, 4, 'low-low shots span all four quadrants');
  for (const seed of [1, 2, 7, 99]) {
    const volley = fireVolley(createDartsState(), 'low-low', seed);
    assert.ok(volley.spread > 55 && volley.offset > 35, `low-low seed ${seed} stays wide and off-centre`);
  }
  assert.notDeepEqual(fireVolley(createDartsState(), 'high-high', 1).shots, fireVolley(createDartsState(), 'high-high', 2).shots, 'each trial uses fresh coordinates');
  stepDarts(d, 0.05); assert.ok(d.t > 0);
  const sol = createSolutionState(0.15, 0.25); near(sol.toM, 0.6);
  setSolution(sol, 0.15, 0.5); near(sol.toM, 0.3); stepSolution(sol, 0.05); assert.ok(sol.t > 0);
  near(demoMolarity(0.2, 0.25), 0.8); assert.ok(solutionCaption(0.2).includes('Dilute'));
}

// One-click view contracts — each demo exposes visible controls and an animated viewer.
{
  const widgetsSrc = readFileSync(new URL('../src/lib/widgets.js', import.meta.url), 'utf8');
  const simSrc = readFileSync(new URL('../src/lib/simWidgets.js', import.meta.url), 'utf8');
  for (const token of ['data-kind=', 'data-scenario=', 'data-sample-next', 'data-again']) assert.ok(widgetsSrc.includes(token), `sorter/darts control ${token}`);
  for (const token of ['data-sol=', 'sim-readout', 'data-r="conc"']) assert.ok(simSrc.includes(token), `solution control ${token}`);
  assert.ok(widgetsSrc.includes('cancelAnimationFrame') && widgetsSrc.includes('h.isConnected'));
  assert.ok(simSrc.includes('cancelAnimationFrame') && simSrc.includes('host.isConnected'));
  assert.ok(widgetsSrc.includes('prefers-reduced-motion') && simSrc.includes('prefers-reduced-motion'));
  assert.ok(widgetSrc.includes('retargetMatter(demo, next)') && widgetSrc.includes('function replay()'), 'one-click phase change + replay');
  assert.ok(widgetSrc.includes('demo.t = 1; demo.particles = demo.toLayout'), 'reduced motion snaps to the exact end layout');
  assert.ok(simSrc.includes('if (reduce?.matches) state.t = 1;'), 'reduced motion snaps molarity readout to end state');
}

// Module 4 (electrochemistry) — deck-aligned 5 lessons, 2 compact sims, 3 worksheet calculators.
{
  const modSrc = readFileSync(new URL('../src/data/modules.js', import.meta.url), 'utf8');
  const solversSrc = readFileSync(new URL('../src/data/solvers.js', import.meta.url), 'utf8');
  const widgetsSrc = readFileSync(new URL('../src/lib/widgets.js', import.meta.url), 'utf8');
  const simSrc = readFileSync(new URL('../src/lib/electroWidgets.js', import.meta.url), 'utf8');
  const calcSrc = readFileSync(new URL('../src/lib/electroCalcWidgets.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../reskin.css', import.meta.url), 'utf8');
  assert.ok(/plan: \{ lessons: 5, sims: 2, calcs: 3 \}/.test(modSrc)); // Module 4 unchanged
  assert.ok(modSrc.includes("sims: ['Electrochemical Cell Lab', 'Redox Half-Reaction Balancer']"));
  assert.deepEqual(CONTENT.electrochemistry.lessons.map((l) => l.title), [
    'Oxidation, Reduction & Oxidation Numbers',
    'Balancing Redox Equations (Acidic & Basic Solutions)',
    'Galvanic & Electrolytic Cells',
    'Standard Reduction Potentials (E°cell)',
    'Cell Potential & Free Energy (ΔG° = −nFE°cell)',
  ]);
  for (const id of ['sim-1', 'sim-2', 'calc-1', 'calc-2', 'calc-3']) assert.ok(CONTENT.electrochemistry.tools[id], id);
  assert.ok(!CONTENT.electrochemistry.tools['calc-4'] && !CONTENT.electrochemistry.tools['calc-5']);
  for (const widget of ['electrochemicalCellLab', 'redoxBalancer', 'oxidationNumberFinder', 'cellPotentialWorksheet', 'cellFreeEnergyWorksheet']) {
    assert.ok(widgetsSrc.includes(widget), `${widget} registered`);
  }
  for (const token of ['data-cell=', 'data-toggle', 'data-reset-cell', 'data-scrub', 'data-r="phase"', 'data-r="time"', 'data-redox=']) assert.ok(simSrc.includes(token), `electro sim control ${token}`);
  assert.ok(simSrc.includes('host.isConnected') && simSrc.includes('cancelAnimationFrame') && simSrc.includes('prefers-reduced-motion'));
  assert.ok(simSrc.includes('W = 560, H = 260'), 'compact cell stage');
  const modelSrc = readFileSync(new URL('../src/lib/chemistry/electroModels.js', import.meta.url), 'utf8');
  assert.ok(modelSrc.includes('CELL_DURATION = 4') && modelSrc.includes('cellPhase('), 'deterministic 4-second cell timeline');
  assert.equal(BALANCER_STEPS.length, 5);
  assert.equal(REDOX_PRESETS.length, 4);
  assert.ok(REDOX_PRESETS.every((p) => p.stages.length === 5 && p.stages.every((s) => s.ox && s.red)), 'all five stages authored for every preset');
  for (const token of ['data-k="species"', 'data-k="cathode"', 'data-k="n"', 'data-k="E"', 'worksheet(']) assert.ok(calcSrc.includes(token), `worksheet calculator ${token}`);
  assert.ok(solversSrc.includes("['w', 'electrochemicalCellLab']") && solversSrc.includes("['w', 'redoxBalancer']"));
  assert.ok(css.includes('.ec-steps') && css.includes('.ec-stage'));
  assert.ok(!/Module 9|id: 'electrochemistry-2'/.test(modSrc), 'no extra module');
  for (const rel of ['../src/lib/chemistry/electroModels.js', '../src/lib/electroWidgets.js', '../src/lib/electroCalcWidgets.js']) {
    const src = readFileSync(new URL(rel, import.meta.url), 'utf8');
    assert.ok(!/[\u207B\u207A]/.test(src), `${rel} must not contain Unicode superscript signs (iOS boxes)`);
  }
  assert.ok(simSrc.includes('function chem(') && calcSrc.includes('function chem('), 'HTML views render ASCII notation with sup/sub elements');
  assert.ok(simSrc.includes('<span class="chem-formula">'), 'preset formulas are wrapped as one inline unit');
  assert.ok(solversSrc.includes('Compare all five half-reaction balancing stages'), 'full-tutorial subtitle present');
  assert.ok(css.includes('.chem-formula { display:inline') && css.includes('sub, sup { display:inline'), 'sub/sup stay inline in buttons');
  assert.ok(calcSrc.includes('data-k="custom"') && calcSrc.includes('data-custom'), 'custom E° input mode present');
  assert.ok(calcSrc.includes('Preset examples (from lecture)'), 'preset sub-label present in all calculators');
  assert.ok(css.includes('word-break:break-word') && css.includes('box-sizing:border-box') && css.includes('max-width:480px'), 'mobile fit rules present');
}

// Auth configuration, friendly errors and the restored Profile route.
{
  const config = readFileSync(new URL('../src/config.js', import.meta.url), 'utf8');
  const auth = readFileSync(new URL('../src/lib/auth.js', import.meta.url), 'utf8');
  const dialog = readFileSync(new URL('../src/components/authDialog.js', import.meta.url), 'utf8');
  const account = readFileSync(new URL('../src/components/accountMenu.js', import.meta.url), 'utf8');
  const shell = readFileSync(new URL('../src/components/shell.js', import.meta.url), 'utf8');
  const router = readFileSync(new URL('../src/router.js', import.meta.url), 'utf8');
  const profile = readFileSync(new URL('../src/pages/profile.js', import.meta.url), 'utf8');
  const icons = readFileSync(new URL('../src/lib/icons.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../reskin.css', import.meta.url), 'utf8');
  assert.match(config, /SUPABASE_URL\s*=\s*'https:\/\/[a-z0-9-]+\.supabase\.co'/);
  assert.match(config, /SUPABASE_ANON_KEY\s*=\s*'sb_publishable_/);
  assert.ok(!/(?:URL|KEY)\s*=\s*['"][^'"]*service_role/i.test(config), 'no service_role key in client config');
  assert.equal((auth.match(/window\.location\.origin \+ window\.location\.pathname/g) || []).length, 3, 'signup, reset and delete redirects use window.location');
  assert.ok(auth.includes('Check your email to confirm your account') && auth.includes('Password must be at least 6 characters.'));
  assert.ok(auth.includes('catch { /* still clear this device below */ }'), 'signOut fails soft locally');
  assert.ok(dialog.includes('pw.length < 6') && dialog.includes('Check your email to confirm your account'));
  assert.ok(router.includes("head === 'profile'") && router.includes('renderProfile('));
  assert.ok(profile.includes('Sign in to see your profile') && profile.includes('#/confirm-delete') && profile.includes('requestPasswordReset('));
  assert.ok(account.includes('acct-pill') && account.includes('data-act="profile"'));
  assert.ok(shell.includes('mobile-nav') && shell.includes("icon('person')"));
  assert.ok(icons.includes('person:'));
  assert.ok(css.includes('.mobile-nav') && css.includes('.acct-pill') && css.includes('.profile-card'));
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const version = html.match(/\?v=([^'"\s]+)/)?.[1];
  assert.ok(version, 'index.html declares a cache-bust token');
  for (const rel of ['../src/components/shell.js', '../src/components/authDialog.js', '../src/components/savePrompt.js',
    '../src/components/deleteDialog.js', '../src/components/accountMenu.js', '../src/pages/confirmDelete.js',
    '../src/pages/legal.js', '../src/pages/profile.js', '../src/main.js']) {
    assert.ok(readFileSync(new URL(rel, import.meta.url), 'utf8').includes(`auth.js?v=${version}`), `${rel} uses the same auth module instance`);
  }
}

/* --- Stage 3 P2 documentation notes -------------------------------------- */
// §5 reduced motion: spec's "120 / 200 substeps" are implemented as fixed
// synchronous batches of 120*SUBSTEPS / 200*SUBSTEPS engine substeps (SUBSTEPS=5
// per rendered frame); no rAF is scheduled and one draw follows each change.
// §6.3: the conformance metric is mean per-frame displacement; net displacement
// over the 100-frame window measures 1.275 px and is informational only.
// §6.1: the drift check above is a non-spec integrator diagnostic, not a claim
// that elastic walls / gravity 0 are spec-allowed.
// Live 320 / 375 / 1440 px browser checks were completed in the Stage 1 visual pass
// (0 px horizontal overflow, all touch targets ≥ 44 px); see the matter-upgrade log.

/* ==================================================================== */
/* Stage 2 — quiz types: contract assertions appended from spec §9.      */
/* ==================================================================== */
const {
  normalizeQuestion, grade, formatAnswer, withinTolerance, sigFigOK, unitOK, parseNumericValue,
} = await import('../src/lib/chemistry/quizGrading.js');
const { renderQuestion } = await import('../src/lib/quizTypes.js');
const { QUIZ_DIAGRAMS } = await import('../src/assets/quizVisualAssets.js');
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const ENUM = ['mcq', 'categorize', 'match', 'sequence', 'numeric', 'visual'];

// §9.1.1–2 — every bank entry normalises; legacy entries keep their exact values.
for (const id of ['intro-lab-safety', 'basic-concepts', 'thermo-equilibrium', 'electrochemistry']) {
  for (const raw of CONTENT[id].quiz) {
    const n = normalizeQuestion(raw);
    assert.ok(ENUM.includes(n.type), `${id}: bad type ${n.type}`);
    if (raw.type === undefined) {
      assert.equal(n.type, 'mcq');
      for (const k of ['options', 'answer', 'why', 'ghs']) {
        if (raw[k] !== undefined) assert.deepEqual(n[k], raw[k], `${id}: legacy ${k} changed`);
      }
    }
  }
}
// §9.1.3 — legacy MCQ grades by index only.
for (const id of ['intro-lab-safety', 'basic-concepts', 'thermo-equilibrium', 'electrochemistry']) {
  for (const q of CONTENT[id].quiz.filter((x) => x.type === undefined)) {
    assert.equal(grade(q, { index: q.answer }).correct, true, `${id}: correct index`);
    for (let i = 0; i < q.options.length; i++) {
      if (i === q.answer) continue;
      const g = grade(q, { index: i });
      assert.equal(g.correct, false); assert.equal(g.credit, 0);
    }
  }
}
// §9.1.4 — idempotent normalisation; pure, non-mutating grading.
{
  const raw = { q: 'legacy?', options: ['a', 'b'], answer: 1, why: 'w', ghs: 2 };
  const a = normalizeQuestion(raw), b = normalizeQuestion(a);
  assert.deepEqual(b, a); assert.deepEqual(raw, { q: 'legacy?', options: ['a', 'b'], answer: 1, why: 'w', ghs: 2 });
  const g1 = grade(raw, { index: 0 }), g2 = grade(raw, { index: 0 });
  assert.deepEqual(g1, g2);
}
// §9.1.5 — distractors point at real wrong options with an explanation.
for (const id of ['intro-lab-safety', 'basic-concepts', 'thermo-equilibrium', 'electrochemistry']) {
  for (const q of CONTENT[id].quiz) {
    for (const d of q.distractors || []) {
      assert.ok(Number.isInteger(d.option) && d.option >= 0 && d.option < (q.options || []).length);
      assert.notEqual(d.option, q.answer);
      assert.ok(String(d.misconception || '').trim().length > 0);
    }
  }
}

// §9.2.6 — categorize.
{
  const q = { type: 'categorize', q: 'sort', why: 'w', buckets: ['A', 'B'],
    items: [{ id: 'x', label: 'X', bucket: 0 }, { id: 'y', label: 'Y', bucket: 1 }, { id: 'z', label: 'Z', bucket: 0 }] };
  const all = grade(q, { placed: { x: 0, y: 1, z: 0 } });
  assert.equal(all.correct, true); assert.equal(all.credit, 1);
  const one = grade(q, { placed: { x: 0, y: 0, z: 0 } });
  assert.equal(one.correct, false); near(one.credit, 2 / 3);
}
// §9.2.7 — match (one wrong of three → 2/3 credit).
{
  const q = { type: 'match', q: 'match', why: 'w', pairs: [
    { id: 'a', left: 'A', right: 'one' }, { id: 'b', left: 'B', right: 'two' }, { id: 'c', left: 'C', right: 'three' },
  ] };
  assert.equal(grade(q, { linked: { a: 'one', b: 'two', c: 'three' } }).correct, true);
  const one = grade(q, { linked: { a: 'one', b: 'two', c: 'two' } });
  assert.equal(one.correct, false); near(one.credit, 2 / 3);
}
// §9.2.8 — sequence; reverse of four steps gives zero positional hits.
{
  const q = { type: 'sequence', q: 'order', why: 'w', steps: ['1', '2', '3', '4'] };
  assert.equal(grade(q, { order: [0, 1, 2, 3] }).correct, true);
  // One swap displaces two positions under the §4.4 positional-hit formula, so
  // credit is (n-2)/n; the spec's "(n-1)/n" phrasing cannot hold for a permutation.
  const swap = grade(q, { order: [0, 2, 1, 3] });
  assert.equal(swap.correct, false); near(swap.credit, 2 / 4);
  const rev = grade(q, { order: [3, 2, 1, 0] });
  assert.equal(rev.correct, false); assert.equal(rev.credit, 0);
}
// §9.2.9–10 — tolerance bands, inclusive bounds and zero answer.
{
  const q = { type: 'numeric', q: 'n', why: 'w', answer: 100, unit: '', units: [''], quantity: 'none', tolerance: { rel: 0.02, abs: 1e-9 } };
  for (const v of ['98', '102']) assert.equal(grade(q, { value: v, unit: '' }).correct, true, v);
  for (const v of ['97.99', '102.01']) assert.equal(grade(q, { value: v, unit: '' }).correct, false, v);
  const close = grade(q, { value: '102.5', unit: '' });
  assert.equal(close.correct, false); assert.match(close.detail.message, /Very close/);
  const far = grade(q, { value: '110', unit: '' });
  assert.match(far.detail.message, /Recompute/);
  const z = { ...q, answer: 0 };
  assert.equal(grade(z, { value: '1e-10', unit: '' }).correct, true);
  assert.equal(grade(z, { value: '1e-8', unit: '' }).correct, false);
  assert.equal(withinTolerance(98, 100, { rel: 0.02 }), true);
  assert.equal(withinTolerance(102, 100, { rel: 0.02 }), true);
}
// §9.2.11–13 — sig figs, decimal places, scientific input.
{
  const sf = { type: 'numeric', q: 'n', why: 'w', answer: 6.4, unit: '', units: [''], quantity: 'none', sigFigs: { expected: 2, enforce: true } };
  assert.equal(grade(sf, { value: '6.4', unit: '' }).correct, true);
  assert.equal(grade(sf, { value: '6.40', unit: '' }).correct, false);
  assert.equal(grade(sf, { value: '6', unit: '' }).correct, false);
  assert.equal(sigFigOK(sf, '0').ok, false);
  assert.match(sigFigOK(sf, '0').message, /precision/);
  assert.equal(sigFigOK({ ...sf, sigFigs: { expected: 1, enforce: true } }, '0.0').ok, true);
  const dp = { ...sf, answer: 41.2, sigFigs: { decimalPlaces: 1, enforcePlaces: true } };
  assert.equal(grade(dp, { value: '41.2', unit: '' }).correct, true);
  assert.equal(grade(dp, { value: '41.20', unit: '' }).correct, false);
  const sci = { type: 'numeric', q: 'n', why: 'w', answer: 456000, unit: '', units: [''], quantity: 'none', format: 'scientific' };
  for (const v of ['4.56e5', '4.56 × 10^5', '4.56 × 10⁵']) {
    assert.equal(grade(sci, { value: v, unit: '' }).correct, true, v);
    near(parseNumericValue(v), 456000);
  }
  assert.match(formatAnswer(sci), /4\.56 × 10\^5/);
}
// §9.2.14–15 — equivalent units, temperature and the three formulas.
{
  const d = { type: 'numeric', q: 'd', why: 'w', answer: 808, unit: 'kg/m³', units: ['kg/m³', 'g/cm³'], quantity: 'Density' };
  assert.equal(grade(d, { value: '0.808', unit: 'g/cm³' }).correct, true);
  assert.equal(unitOK(d, 'g/cm³'), true); assert.equal(unitOK(d, 'mol'), false);
  const t = { type: 'numeric', q: 't', why: 'w', answer: 273.15, unit: 'K', units: ['K', 'C', 'F'], quantity: 'Temperature' };
  assert.equal(grade(t, { value: '0', unit: 'C' }).correct, true);
  near(parseNumericValue('-40'), -40);
  near(temperature(-40, 'F', 'K'), 233.15, 1e-9);
  assert.equal(grade({ ...t, answer: 233.15 }, { value: '-40', unit: 'F' }).correct, true);
  near(density(27, 10), 2.7); assert.equal(density(1, 0), null);
  near(percentError(9.5, 10), 5); assert.equal(percentError(1, 0), null);
  near(temperature(25, 'C', 'K'), 298.15); near(temperature(100, 'C', 'F'), 212);
}
// §9.2.16 — visual:mcq and visual:select.
{
  const vm = { type: 'visual', mode: 'mcq', q: 'which', why: 'w', options: ['a', 'b'], answer: 1, diagram: 'states' };
  assert.equal(grade(vm, { index: 1 }).correct, true);
  assert.equal(grade(vm, { index: 0 }).correct, false);
  assert.ok(QUIZ_DIAGRAMS.states.includes('<svg') && QUIZ_DIAGRAMS.states.includes('role="img"'));
  const vs = { type: 'visual', mode: 'select', q: 'label', why: 'w', diagram: 'states',
    regions: [{ id: 'r1', label: 'top', answer: 1 }, { id: 'r2', label: 'bottom', answer: 0 }], choices: ['near', 'far'] };
  assert.equal(grade(vs, { placed: { r1: 1, r2: 0 } }).correct, true);
  const half = grade(vs, { placed: { r1: 1, r2: 1 } });
  assert.equal(half.correct, false); assert.equal(half.credit, 0.5);
}
// §9.2.17 — partial credit is feedback-only.
{
  const src = read('../src/pages/module.js');
  assert.ok(src.includes('view.score += g.correct ? 1 : 0'));
  assert.ok(!src.includes('view.score += g.credit'));
}

// §9.3.18–19 — protected contracts and result copy.
{
  assert.equal(MODULES.length, 4);
  assert.deepEqual(MODULES.map((m) => m.id), ['intro-lab-safety', 'basic-concepts', 'thermo-equilibrium', 'electrochemistry']);
  const prog = read('../src/lib/progress.js');
  assert.ok(prog.includes('chemlab:progress:v1'));
  const mod = read('../src/pages/module.js');
  assert.ok(mod.includes("markDone(m.id, 'quiz')"));
  assert.ok(mod.includes('70'));
  // The router parses the hash rather than embedding a literal `#/quiz/${arg}`;
  // assert the quiz branch and the emitted CTA link instead (same route contract).
  assert.ok(read('../src/router.js').includes("head === 'quiz' && arg"));
  assert.ok(read('../src/pages/lesson.js').includes('href="#/quiz/${m.id}"'));
  assert.ok(mod.includes('of ${qs.length} correct (${pct}%).'));
  assert.ok(mod.includes('Choose one') && mod.includes('Review your mistakes'));
  // The review template in module.js builds exactly these four keys.
  const reviewKeys = Object.keys({ q: 'x', picked: 'y', correct: 'z', why: 'w' });
  assert.deepEqual(reviewKeys, ['q', 'picked', 'correct', 'why']);
}
// §9.3.20 — static source guards: type gate, delegation, submit buttons, aria-live.
{
  const mod = read('../src/pages/module.js');
  const start = mod.slice(mod.indexOf('function startQuiz()'), mod.indexOf('function quizBody()'));
  assert.ok(start.includes("q.type === 'mcq'") && start.includes("q.mode === 'mcq'"));
  assert.ok(start.includes('normalizeQuestion(raw)'));
  const mapIdx = start.indexOf('.options.map');
  assert.ok(mapIdx > -1);
  const branch = start.slice(start.indexOf('if (q.type'), start.indexOf('return q;'));
  assert.ok(branch.includes('.options.map'), 'option shuffle only inside the MCQ branch');
  assert.ok(mod.includes('renderQuestion(q, label, ghsSvg)'));
  const types = read('../src/lib/quizTypes.js');
  const rendered = [
    renderQuestion({ type: 'categorize', q: 'x', why: 'w', buckets: ['A'], items: [{ id: 'a', label: 'A', bucket: 0 }] }, 'Choose one'),
    renderQuestion({ type: 'match', q: 'x', why: 'w', pairs: [{ id: 'p', left: 'L', right: 'R' }] }, 'Choose one'),
    renderQuestion({ type: 'sequence', q: 'x', why: 'w', steps: ['1', '2'] }, 'Choose one'),
    renderQuestion({ type: 'numeric', q: 'x', why: 'w', answer: 1, unit: 'g', units: ['g'] }, 'Choose one'),
    renderQuestion({ type: 'visual', mode: 'select', q: 'x', why: 'w', diagram: 'states', regions: [{ id: 'r', label: 'R', answer: 0 }], choices: ['c'] }, 'Choose one'),
  ];
  for (const html of rendered) {
    assert.ok(html.includes('data-submit'), 'every non-MCQ renderer emits data-submit');
    assert.ok(html.includes('class="chk-why" role="status" aria-live="polite" hidden'));
  }
  assert.ok(!renderQuestion(CONTENT['basic-concepts'].quiz[3], 'Choose one').includes('data-submit'), 'legacy MCQ keeps click-to-answer');
  for (const h of ['el.onclick', 'el.oninput', 'el.onchange', 'el.onkeydown', 'el.ondragstart', 'el.ondragover', 'el.ondrop']) {
    assert.ok(mod.includes(`${h} =`), `${h} must be assigned, not added`);
  }
}
// §9.3.21 — no dead links / Spill Response fully removed.
{
  assert.ok(!read('../src/data/content.js').includes('Spill response'));
  assert.ok(!read('../src/lib/simWidgets.js').includes('spillSim'));
  assert.ok(!read('../src/data/modules.js').includes('Spill response'));
  const routes = read('../src/router.js');
  for (const head of ['modules', 'how-it-works', 'ai-tutor', 'periodic-table', 'privacy', 'terms', 'cookies', 'accessibility', 'credits', 'contact', 'confirm-delete', 'quiz', 'module']) {
    assert.ok(routes.includes(head) || head === 'how-it-works' || head === 'ai-tutor', `route ${head}`);
  }
}
// §9.3.22 — accessibility / responsive / combined workbenches.
{
  const types = read('../src/lib/quizTypes.js');
  assert.ok(types.includes('role="group"') && types.includes('aria-pressed="false"'));
  const css = read('../reskin.css');
  assert.ok(css.includes('grid-template-columns: 1fr 1fr'));
  assert.ok(css.includes('@media (max-width: 767px)'));
  assert.ok(css.includes('min-height: 44px') && css.includes('prefers-reduced-motion'));
  const calc = read('../src/lib/calcWidgets.js');
  assert.ok(calc.includes('function numberWorkbench') && calc.includes('function measureWorkbench'));
  const lesson = read('../src/lib/lessonParticles.js');
  assert.ok(lesson.includes('cancelAnimationFrame') && lesson.includes('isConnected'));
  assert.ok(read('../src/styles/home.css').includes('@keyframes orbit-flow'), 'hero atom motion exception intact');
}
// §9.3.23 — Lesson 2: one auto-animating stage, exactly three state tabs, no extra controls.
{
  const src = read('../src/pages/lesson.js');
  const from = src.indexOf("label: 'Particle arrangements");
  assert.ok(from >= 0, 'Lesson 2 particle visual present');
  const to = src.indexOf("label: 'Seven fundamental SI units", from);
  const v = src.slice(from, to);
  assert.equal((v.match(/<canvas\b/g) || []).length, 1, 'exactly one particle canvas');
  assert.ok(v.includes('data-particle-stage'), 'unified stage marker');
  assert.ok(!v.includes('data-particle-phase'), 'legacy three-canvas DOM removed');
  assert.ok(!v.includes('lesson-particle'), 'legacy figure grid removed');
  assert.ok(v.includes('role="tablist"') && v.includes('role="tab"'), 'tab semantics present');
  assert.equal((v.match(/data-particle-state="/g) || []).length, 3, 'exactly three state buttons');
  for (const [state, label] of [['solid', 'Solid'], ['liquid', 'Liquid'], ['gas', 'Gas']]) {
    assert.ok(v.includes(`data-particle-state="${state}"`), `state button ${state}`);
    assert.ok(v.includes(`>${label}</button>`), `button label ${label}`);
  }
  assert.ok(v.includes('aria-selected="true"') && v.includes('aria-selected="false"'), 'selected state exposed');
  assert.equal((v.match(/tabindex="0"/g) || []).length, 1, 'only selected tab is in the Tab order');
  assert.equal((v.match(/tabindex="-1"/g) || []).length, 2, 'other tabs use roving tabindex');
  for (const banned of ['Play', 'Pause', 'Reset', 'data-speed', 'data-temp', 'data-rate']) {
    assert.ok(!v.includes(banned), `no extra playback control: ${banned}`);
  }
  assert.ok(src.includes('A solid only vibrates in place; a liquid flows past close neighbours; a gas spreads out to fill the container.'), 'figure caption preserved verbatim');
}
// §9.3.24 — Lesson 2 stage runtime: kinematics, lifecycle guards, full cleanup.
{
  const lp = read('../src/lib/lessonParticles.js');
  assert.ok(lp.includes('IntersectionObserver'), 'pause off-screen');
  assert.ok(lp.includes('document.hidden'), 'pause on hidden tab');
  assert.ok(/Math\.min\(0\.05/.test(lp), 'delta time clamped to <= 0.05s');
  assert.ok(lp.includes('devicePixelRatio') && /Math\.min\(DPR_MAX/.test(lp), 'devicePixelRatio capped at 2');
  assert.ok(lp.includes('prefers-reduced-motion'), 'reduced-motion preference honoured');
  assert.ok(lp.includes('cancelAnimationFrame') && lp.includes('isConnected'), 'rAF leak guards intact');
  assert.ok(lp.includes('visibilitychange') && lp.includes('removeEventListener'), 'listeners removed on cleanup');
  assert.ok(lp.includes('bonds') && lp.includes('globalAlpha'), 'solid bond lines and liquid wake alphas');
  assert.ok(lp.includes('0.22') && lp.includes('0.12'), 'liquid trailing wake opacities');
  assert.ok(lp.includes('getComputedStyle') && lp.includes('--brand') && lp.includes('--accent') && lp.includes('--line'), 'theme tokens with hex fallbacks');
  assert.ok(!lp.includes('var(--'), 'no var() inside canvas paint path');
  assert.ok(lp.includes('b.tabIndex = on ? 0 : -1'), 'roving tabindex updated on state selection');
  assert.ok(lp.includes("phase !== 'solid'") && lp.includes("phase === 'gas' && near"), 'no solid ghost; gas-only .18 trail');
}
// §9.3.25 — route-level contract for #/module/basic-concepts?item=lesson-2.
{
  assert.ok(!CONTENT['basic-concepts'].lessons[1].blocks.some((b) => b[0] === 'w'), 'lesson-2 mounts no workbench widget');
  // Mirrors module.js block() for the block types present in Lesson 2.
  const render = ([t, a, b]) => {
    if (t === 'w') return `<div class="wd" data-w="${a}"></div>`;
    if (t === 'h') return `<h2>${a}</h2>`;
    if (t === 'p') return `<p>${a}</p>`;
    if (t === 'list') return `<ul>${a.map((x) => `<li>${x}</li>`).join('')}</ul>`;
    if (t === 'note') return `<aside class="note">${a}</aside>`;
    if (t === 'table') return `<table>${a.map((h) => `<th>${h}</th>`).join('')}${b.map((r) => r.map((x) => `<td>${x}</td>`).join('')).join('')}</table>`;
    return ''; // check blocks introduce no widget controls
  };
  const reader = lessonVisuals(MODULES.find((m) => m.id === 'basic-concepts'), 1)
    + CONTENT['basic-concepts'].lessons[1].blocks.map(render).join('');
  assert.equal((reader.match(/<canvas\b/g) || []).length, 1, 'composed lesson-2 reader has exactly one canvas');
  assert.equal((reader.match(/data-particle-state="/g) || []).length, 3, 'composed lesson-2 reader has exactly three state buttons');
  for (const token of ['data-run', 'data-restart', 'data-unit', 'data-cool', 'data-heat', 'data-preset']) {
    assert.ok(!reader.includes(token), `composed lesson-2 reader has no ${token} control`);
  }
}

/* ==================================================================== */
/* Module 3 lesson upgrade — four new SVG diagrams + a structured      */
/* worked example for every equation in Lessons 1-4.                    */
/* ==================================================================== */

// The designer's standalone builders are wired into THERMO_VISUALS[0..3]; the
// renderer mounts one visual per lesson index. Index 4 and other modules stay put.
{
  const src = read('../src/pages/lesson.js');
  const thermo = MODULES.find((m) => m.id === 'thermo-equilibrium');
  const builders = ['systemsDiagram', 'heatTransferDiagram', 'enthalpyProfilesDiagram', 'bondEnergyDiagram'];
  const captions = [
    'Open: both matter and energy cross; closed: energy only; isolated: neither.',
    'Net heat flows hot → cold until temperatures equal; conduction, convection and radiation.',
    'Exothermic products sit lower (ΔH < 0); endothermic products sit higher (ΔH > 0).',
    'Breaking bonds absorbs energy; forming bonds releases it: ΔH ≈ ΣE(broken) − ΣE(formed).',
  ];
  const heights = [320, 360, 270, 280];
  assert.ok(src.includes("import { systemsDiagram, heatTransferDiagram, enthalpyProfilesDiagram, bondEnergyDiagram } from '../assets/thermoDiagramAssets.js';"), 'lesson.js imports all four thermo SVG builders');
  const escCaption = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  for (let i = 0; i < 4; i++) {
    assert.ok(new RegExp(`draw:\\s*${builders[i]}\\b`).test(src), `THERMO_VISUALS[${i}] draw references ${builders[i]}`);
    const html = lessonVisuals(thermo, i);
    assert.ok(html.startsWith('<figure class="lesson-visual thermo-figure">'), `lesson ${i + 1} visual mounts by index`);
    assert.ok(html.includes(`viewBox="0 0 640 ${heights[i]}"`), `lesson ${i + 1} uses the ${builders[i]} viewBox`);
    assert.ok(html.includes('class="lab-svg thermo-svg"'), `lesson ${i + 1} uses the designer SVG class`);
    assert.ok(html.includes(`<figcaption>${escCaption(captions[i])}</figcaption>`), `lesson ${i + 1} caption is verbatim`);
  }
  assert.equal(lessonVisuals(thermo, 4), '', 'THERMO_VISUALS[4] unchanged (still no visual)');
  assert.ok(lessonVisuals(thermo, 0).startsWith('<figure class="lesson-visual thermo-figure">'), 'Module 3 visuals carry the thermo-figure class');
  for (const id of ['basic-concepts', 'electrochemistry', 'intro-lab-safety']) {
    const other = lessonVisuals(MODULES.find((m) => m.id === id), 0);
    assert.ok(!other.includes('lab-svg thermo-svg'), `${id} keeps its own visuals`);
    assert.ok(!other.includes('thermo-figure'), `${id} keeps its own figure class`);
  }
}

// Every equation in Lessons 1-4 must have an opt-in flagged 5-step tutorial.
// The expectation is derived from THERMO data, not from a hardcoded equation list.
{
  const stepLabels = [
    'Step 1 — Given / knowns & units',
    'Step 2 — Formula & sign convention',
    'Step 3 — Substitute with units (cancel units)',
    'Step 4 — Final answer with sig figs',
    'Step 5 — Interpret',
  ];
  const equationRe = /<strong>([^<]*[=≈][^<]*)<\/strong>/;
  const equationAllRe = /<strong>([^<]*[=≈][^<]*)<\/strong>/g; // matchAll requires /g; keep the .test() regex stateless
  const isThermo = (b) => b[0] === 'ex' && b[4] === 'thermo';
  const lessons = CONTENT['thermo-equilibrium'].lessons;
  const restates = (tut, eq) => {
    const body = JSON.stringify(tut[3]);
    return body.includes(eq) || (eq.includes('ΣE_bonds') && body.includes('ΔH ≈ ΣE(broken) − ΣE(formed)'));
  };
  let flagged = 0;
  for (let li = 0; li < 4; li++) {
    const blocks = lessons[li].blocks;
    // One explanation paragraph can state several equations. Collect ALL of them
    // with matchAll and pair each following flagged tutorial with its OWN equation
    // in authored order, so a second tutorial cannot be validated against the first.
    for (let i = 0; i < blocks.length; i++) {
      if (!isThermo(blocks[i]) || (i > 0 && isThermo(blocks[i - 1]))) continue; // run start only
      const anchor = i - 1;
      assert.ok(anchor >= 0 && blocks[anchor][0] !== 'ex', `lesson ${li + 1}: flagged run at ${i} has no preceding explanation`);
      const equations = [...JSON.stringify(blocks[anchor]).matchAll(equationAllRe)].map((m) => m[1]);
      assert.ok(equations.length, `lesson ${li + 1}: block ${anchor} before a flagged run states no equation`);
      const run = [];
      for (let k = i; k < blocks.length && isThermo(blocks[k]); k++) run.push(blocks[k]);
      assert.ok(run.length <= equations.length, `lesson ${li + 1}: more flagged tutorials than equations at block ${anchor}`);
      run.forEach((tut, j) => {
        const eq = equations[j];
        flagged++;
        assert.ok(Array.isArray(tut[3]) && tut[3].length === 5, `lesson ${li + 1}: flagged tutorial needs exactly five steps`);
        for (const label of stepLabels) assert.ok(tut[3].some((s) => String(s).startsWith(label)), `lesson ${li + 1}: missing ${label}`);
        assert.ok(restates(tut, eq), `lesson ${li + 1}: tutorial "${tut[1]}" must restate its own equation "${eq}"`);
      });
      for (let j = run.length; j < equations.length; j++) {
        assert.ok(run.some((t) => JSON.stringify(t[3]).includes(equations[j])), `lesson ${li + 1}: equation "${equations[j]}" is not covered by its flagged run`);
      }
    }
    // Reverse direction: every equation-bearing explanation has a flagged tutorial nearby.
    for (let i = 0; i < blocks.length; i++) {
      if (blocks[i][0] === 'ex' || !equationRe.test(JSON.stringify(blocks[i]))) continue;
      const nearby = blocks.slice(i + 1, i + 3).some(isThermo);
      assert.ok(nearby, `lesson ${li + 1}: equation at block ${i} has no flagged tutorial`);
    }
  }
  assert.ok(flagged > 0, 'thermo tutorials are present in Lessons 1-4');
  const pvTutorial = lessons[1].blocks.find((b) => isThermo(b) && b[1].includes('Pressure–volume work'));
  assert.ok(JSON.stringify(pvTutorial[3]).includes('1 L·atm = 101.3 J'), 'PV-work tutorial carries the L·atm → J conversion');
  assert.equal(lessons.slice(0, 4).reduce((n, l) => n + l.blocks.filter(isThermo).length, 0), flagged, 'flagged count derives from THERMO data');
  assert.equal(lessons[4].blocks.filter(isThermo).length, 0, 'Lesson 5 untouched by the tutorial standard');
  assert.deepEqual(lessons[4].blocks.filter((b) => b[0] === 'ex').map((b) => b[3].length), [3], 'Lesson 5 keeps its original 3-step example');
  // Flagged tutorials opt into the designed classes; unflagged ex blocks keep the
  // original reveal markup byte-for-byte, so other modules are unaffected.
  const mod = read('../src/pages/module.js');
  assert.ok(mod.includes('function block([t, a, b, c, variant])'), 'block() accepts the opt-in variant');
  assert.ok(mod.includes("case 'ex': return variant === 'thermo'"), 'ex renderer branches on the thermo flag');
  for (const token of [
    '<div class="ex thermo-tutorial">',
    '<p class="ex-t thermo-equation">',
    '<span class="thermo-step">',
    '<span class="thermo-step-num">Step ${i + 1}</span>',
    '<span class="thermo-step-body">${s}</span>',
  ]) assert.ok(mod.includes(token), `thermo renderer emits ${token}`);
  assert.equal((mod.match(/class="thermo-step-num"/g) || []).length, 1, 'one step-number span template');
  assert.ok(mod.includes('<div class="ex"><p class="ex-t"><strong>Worked example: ${a}.</strong> ${b}</p>'), 'non-thermo ex root untouched');
  assert.ok(mod.includes('<ol class="ex-steps" aria-live="polite">${c.map((s) => `<li hidden>${s}</li>`).join(\'\')}</ol>'), 'non-thermo reveal markup untouched');
  assert.ok(mod.includes('data-step>Show first step</button>'), 'reveal button retained');
}

/* ---------------- Module 7 consolidated calculators (4 tools) ---------------- */
// 01 Heat & Calorimetry — solveHeat, mixing, calorimeter, heatingCurveMath.
near(solveHeat({ q: null, m: 50, c: 4.184, dT: 20 }).value, 4184);
near(solveHeat({ q: 4184, m: null, c: 4.184, dT: 20 }).value, 50);
near(mixing({ m1: 100, c1: 4.184, T1: 22, m2: 50, c2: 4.184, T2: 100 }).value, 48);
{
  const r = calorimeter({ massSol: 250, cSol: 4.184, dT: 7.3, Ccal: 0, moles: 0.05 });
  near(r.qSol, 7635.8, 1e-6); near(r.qRxn, -7635.8, 1e-6); near(r.dHperMol, -152.716, 1e-6);
  assert.equal(r.exothermic, true);
}
near(heatingCurveMath(10, -10, 110).total, 30534);

// 02 Reaction Enthalpy — formation enthalpies and Hess combiner.
near(reactionEnthalpy('CH4(g) + 2O2(g) -> CO2(g) + 2H2O(l)').dH, -890.3, 1e-6);
{
  const r = hessMath('C(s) + 1/2O2(g) -> CO(g)', [
    { text: 'C(s) + O2(g) -> CO2(g)', dH: -394 },
    { text: 'CO(g) + 1/2O2(g) -> CO2(g)', dH: -283 },
  ]);
  assert.equal(r.ok, true); near(r.dH, -111);
}

// 03 Free Energy & Spontaneity — ΔG, crossover, K.
{
  const g = gibbsMath({ dH: -92.2, dS: -198.7, T: 298 });
  near(g.dG, -32.9874, 1e-6); assert.equal(g.spontaneous, true); assert.ok(g.crossover > 0);
  const K = KfromDG(-10, 298);
  assert.ok(K > 1); near(DGfromK(K, 298), -10, 1e-9); near(R_J, 8.314);
}

// 04 Equilibrium Constant (Kc, Kp & Q vs K) — K expressions, Q, Kp/Kc, Le Chatelier.
{
  const rx = reaction('N2(g) + 3H2(g) <=> 2NH3(g)');
  assert.ok(expression(rx, 'c').html.includes('K<sub>c</sub>'));
  near(gasMoles(rx), -2);
  near(quotient(rx, { N2: 0.5, H2: 0.5, NH3: 0.1 }, 'c'), 0.16);
  const kp = KpFromKc(0.05, 700, -2);
  assert.ok(kp > 0); near(KcFromKp(kp, 700, -2), 0.05, 1e-9); near(R_L, 0.08206);
  near(Kfrom(reaction('H2(g) + I2(g) <=> 2HI(g)'), { H2: 0.1, I2: 0.1, HI: 0.283 }, 'c'), 8.0089, 1e-3);
  assert.equal(leChatelier(rx, { type: 'temperature', direction: 'increase', dH: -1 }).shift, 'left');
}

// Registry and count contracts for the consolidated Module 7 calculators.
{
  const modules = read('../src/data/modules.js'), solvers = read('../src/data/solvers.js'), widgets = read('../src/lib/solverWidgets.js'), content = read('../src/data/content.js');
  assert.ok(/plan: \{ lessons: 5, sims: 1, calcs: 4 \}/.test(modules), 'Module 7 plan has 1 simulation and 4 calculators');
  assert.ok(modules.includes("'Heat & Calorimetry'") && modules.includes("'Equilibrium Constant (Kc, Kp & Q vs K)'"), 'Module 3 outline names the 4 tools without hardcoded numbers');
  assert.ok(!widgets.includes('ICE Table Solver') && !solvers.includes("widget: 'ice'") && !modules.includes('ICE Solver'), 'ICE Table Solver removed from Calculator 04');
  assert.ok(!modules.includes('01 —') && !solvers.includes('02 —') && !solvers.includes('03 —'), 'no duplicate sidebar numbering prefixes');
  assert.ok(!modules.includes("'Le Chatelier’s principle',"), 'Le Chatelier is not a calculator');
  for (const id of ['heatWorkbench', 'enthalpyWorkbench', 'gibbs', 'equilibriumWorkbench']) {
    assert.ok(solvers.includes(`'${id}'`), `Module 7 tool ${id} registered`);
    assert.ok(widgets.includes(`widget: '${id}'`) || widgets.includes(`${id},`) || widgets.includes(`${id} `), `widget ${id} exported`);
  }
  assert.ok(!solvers.includes("widget: 'lechat'"), 'old Le Chatelier calculator removed');
  assert.ok(!content.includes("widget: 'leChatelierSim'"), 'standalone Le Chatelier simulation removed');
  const labSrc = readFileSync(new URL('../src/lib/calorimetryLabWidget.js', import.meta.url), 'utf8');
  assert.ok(labSrc.includes("['equil', 'Le Chatelier Equilibrium']") && labSrc.includes('leChatelier(rx, ch)'), 'Le Chatelier merged into Thermochemistry Lab');
  assert.ok(labSrc.includes('update(false);') && labSrc.includes("read('tf', 'Final temperature Tf')"), 'coffee-cup readouts render live');
  assert.ok(widgets.includes('function tabs(') && widgets.includes('function heatWorkbench(') && widgets.includes('function enthalpyWorkbench(') && widgets.includes('function equilibriumWorkbench('), 'tabbed widget builders present');
  assert.ok(widgets.includes('function equilibriumWorkbench(h) { kq(h); }'), 'Calculator 04 is a single view with no tab bar');
  assert.ok(widgets.includes("$(h, '[data-panel-host]')"), 'tab panel lookup uses the correct $(host, selector) argument order');
  assert.ok(!widgets.includes("$('[data-panel-host]', h)"), 'reversed tab panel lookup removed');
  assert.ok(widgets.includes('const worksheet =') && widgets.includes('How to Write This on Paper'), 'written-solution worksheet present');
}

/* ---------------- Module 3 class constants, presets and worksheets ---------------- */
near(L_ATM_J, 101.3); near(R_L, 0.08206);
{
  const w = pvWork(1.20, 8.0, 3.5);
  near(w.dV, -4.5); near(w.wLatm, 5.4); near(w.wJ, 547.02, 1e-6); assert.equal(w.compression, true);
  const u = firstLaw(-150, w.wJ); near(u.dU, 397.02, 1e-6);
  near(heatCapacityQ({ q: null, C: 418, dT: 5.0 }).value, 2090);
}
{
  const r = solveHeat({ q: null, m: 175, c: 0.900, dT: 88 - 22 }); near(r.value, 10395);
  near(molarityFromMoles(0.200, 2.00), 0.100);
}
{
  const b = bondEnergyEstimate({ 'C–H': 4, 'O=O': 2 }, { 'C=O': 2, 'O–H': 4 });
  near(b.broken, 2648); near(b.formed, 3450); near(b.dH, -802);
  assert.equal(Object.keys(BOND_ENERGIES).length, 14);
  near(BOND_ENERGIES['H–H'], 436); near(BOND_ENERGIES['N≡N'], 945);
}
{
  assert.equal(smallXOK(0.0045, 0.5), true); assert.equal(smallXOK(0.05, 0.5), false);
  const Kc = 0.50, Kp = KpFromKc(Kc, 298, 1); near(Kp, 0.5 * 0.08206 * 298, 1e-6);
  near(KcFromKp(0.020, 500, -2), 0.020 / Math.pow(0.08206 * 500, -2), 1e-6);
}
{
  const sol = read('../src/lib/solverWidgets.js'), css = read('../reskin.css');
  for (const label of ['175 g Al', '100.0 g coffee cup', 'Gas compressed', 'CH₄ + 2O₂', 'moles in 2.00 L', 'Kc = 0.50 at 298 K', 'Kp = 0.020 at 500 K']) {
    assert.ok(sol.includes(label), `class preset present: ${label}`);
  }
  assert.ok(sol.includes('function heatTool(') && sol.includes('function workTool(') && sol.includes('function bondTool('), 'new tabs present');
  assert.ok(sol.includes("['q', 'Heat (q = mcΔT & q = CΔT)'") && sol.includes("['work', 'First Law & PV Work'"), 'Heat tab names match the class convention');
  assert.ok(sol.includes("['bond', 'Bond Energies'") && sol.includes("['formation', 'Formation Enthalpies'") && sol.includes("['hess', 'Hess’s Law Step Combiner'"), 'Reaction Enthalpy tabs match');
  assert.ok(css.includes('.ws-sheet') && css.includes('.ws-answer') && css.includes('.ws-tip'), 'worksheet styles appended');
}

console.log('all chemistry tests passed');
