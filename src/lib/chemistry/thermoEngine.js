// Pure thermochemistry engine — no DOM, no libraries. Imported by UI and tests.
// Every constant comes from src/data/thermoData.js.
import { parseEq, eqVector } from './thermo.js';
import { hess as solveLinear } from './thermo.js';
import { roundSig } from './sigfigs.js';
import {
  CONSTANTS, SPECIFIC_HEAT, PHASE, THERMO, COMBUSTION, SOLUTION,
  BOMB, BOND, HESS_PRESETS,
} from '../../data/thermoData.js';

export {
  CONSTANTS, SPECIFIC_HEAT, PHASE, THERMO, COMBUSTION, SOLUTION, BOMB, BOND, HESS_PRESETS,
};

const ok = (x) => typeof x === 'number' && Number.isFinite(x);
export const fmt = (x, n = 3) => (ok(x) ? roundSig(x, n).text : '—');

export function validate({ mass, c, T, molarity }) {
  if (mass !== undefined && (!ok(mass) || mass <= 0)) return 'Mass must be greater than zero.';
  if (c !== undefined && (!ok(c) || c <= 0)) return 'Specific heat capacity must be greater than zero.';
  if (T !== undefined && (!ok(T) || T < CONSTANTS.ZERO_C)) return 'Temperature cannot be below absolute zero (−273.15 °C).';
  if (molarity !== undefined && (!ok(molarity) || molarity < 0)) return 'Molarity cannot be negative.';
  return null;
}

/* ---------- 1. Coffee-cup calorimeter (optional C_cal) ---------- */
export function coffeeCup({ waterMass, waterT, sampleMass, sampleT, cWater = CONSTANTS.WATER_C, cSample, Ccal = 0 }) {
  for (const check of [
    validate({ mass: waterMass, c: cWater, T: waterT }),
    validate({ mass: sampleMass, c: cSample, T: sampleT }),
    validate({ c: Ccal < 0 ? -1 : 1 }),
  ]) if (check) return { ok: false, error: check };
  if (!ok(Ccal) || Ccal < 0) return { ok: false, error: 'Calorimeter constant cannot be negative.' };
  const hw = waterMass * cWater + Ccal, hs = sampleMass * cSample;
  const Tf = (hw * waterT + hs * sampleT) / (hw + hs);
  const qWater = waterMass * cWater * (Tf - waterT);
  const qCal = Ccal * (Tf - waterT);
  const qSample = sampleMass * cSample * (Tf - sampleT);
  const sampleHotter = sampleT > waterT;
  return {
    ok: true, Tf, qWater, qCal, qSample,
    qLost: Math.abs(qSample), qGained: Math.abs(qWater + qCal),
    sampleHotter,
    badge: sampleHotter ? 'Exothermic — sample releases heat' : 'Endothermic — sample absorbs heat',
    steps: [
      `(m_w c_w + C_cal)(Tf − T_w) + m_s c_s(Tf − T_s) = 0`,
      `Tf = (${fmt(waterMass)}×${fmt(cWater)}×${fmt(waterT)} + ${fmt(Ccal)}×${fmt(waterT)} + ${fmt(sampleMass)}×${fmt(cSample)}×${fmt(sampleT)}) / (${fmt(waterMass * cWater + Ccal)} + ${fmt(sampleMass * cSample)}) = ${fmt(Tf)} °C`,
      `q_water = ${fmt(qWater, 4)} J; q_cal = ${fmt(qCal, 4)} J; q_sample = ${fmt(qSample, 4)} J (sum ≈ 0)`,
    ],
  };
}

/* ---------- 2. Reaction calorimetry ---------- */
export function reactionInfo(kind) {
  if (SOLUTION[kind]) return { label: kind, dH: SOLUTION[kind].dH, M: SOLUTION[kind].M, note: SOLUTION[kind].note };
  if (COMBUSTION[kind]) return { label: `${kind} combustion`, dH: COMBUSTION[kind], M: THERMO[`${kind}(g)`]?.M || null };
  return null;
}
export function reactionCalorimetry({ kind = 'Neutralization', volumeMl, molarity, startT, endT, Ccal = 0, massSolOverride = null }) {
  const info = reactionInfo(kind);
  if (!info) return { ok: false, error: 'Choose a preset reaction from Tables 4 and 5.' };
  for (const check of [validate({ mass: volumeMl, c: CONSTANTS.WATER_C, T: startT }), validate({ molarity, T: endT })]) if (check) return { ok: false, error: check };
  if (!ok(endT) || !ok(startT)) return { ok: false, error: 'Enter both start and end temperatures.' };
  const litres = volumeMl / 1000;
  // Neutralization pairs equal volumes of acid and base; moles of H₂O come from one of them.
  const moles = (kind === 'Neutralization' ? litres / 2 : litres) * molarity;
  const massSol = massSolOverride ?? volumeMl * CONSTANTS.WATER_DENSITY;
  const dT = endT - startT;
  const qSolution = massSol * CONSTANTS.WATER_C * dT;
  const qCal = Ccal * dT;
  const qRxn = -(qSolution + qCal);
  const dH = moles > 0 ? qRxn / moles / 1000 : null;
  return {
    ok: true, litres, moles, massSol, dT, qSolution, qCal, qRxn, dH,
    expectedDH: info.dH,
    exothermic: dH < 0,
    badge: dH < 0 ? 'Exothermic (ΔH < 0)' : 'Endothermic (ΔH > 0)',
    steps: [
      `${fmt(volumeMl)} mL ÷ 1000 = ${fmt(litres)} L (never use mmol)`,
      `n = V(L) × M = ${fmt(litres)} × ${fmt(molarity)} = ${fmt(moles)} mol`,
      `q_solution = m c ΔT = ${fmt(massSol)} × ${fmt(CONSTANTS.WATER_C)} × ${fmt(dT)} = ${fmt(qSolution, 4)} J; q_cal = ${fmt(qCal, 4)} J`,
      `q_rxn = −(q_solution + q_cal) = ${fmt(qRxn, 4)} J; ΔH = q_rxn / n = ${fmt(dH, 4)} kJ/mol`,
      ...(info.note ? [info.note] : []),
    ],
  };
}
export function predictReactionTemperature({ kind = 'Neutralization', volumeMl, molarity, startT, Ccal = 0 }) {
  const info = reactionInfo(kind);
  if (!info || !ok(volumeMl) || !ok(molarity) || !ok(startT)) return { ok: false, error: 'Check the reaction and inputs.' };
  const moles = (kind === 'Neutralization' ? volumeMl / 2000 : volumeMl / 1000) * molarity;
  const qRxn = moles * info.dH * 1000;
  const massSol = volumeMl * CONSTANTS.WATER_DENSITY;
  const dT = -qRxn / (massSol * CONSTANTS.WATER_C + Ccal);
  return { ok: true, moles, qRxn: Math.abs(qRxn), dT, endT: startT + dT, expectedDH: info.dH };
}

/* ---------- 3. Bomb calorimeter ---------- */
export function calibrateBomb({ mass, dT }) {
  if (!ok(mass) || mass <= 0 || !ok(dT) || dT <= 0) return { ok: false, error: 'Mass and ΔT must be positive.' };
  const Ccal = (Math.abs(BOMB.benzoic.combustionPerGram) * mass) / dT;
  return { ok: true, Ccal, dTPredicted: (Math.abs(BOMB.benzoic.combustionPerGram) * mass) / (Ccal || 1) };
}
export function predictBenzoicDT({ mass, Ccal }) {
  if (!ok(mass) || mass <= 0 || !ok(Ccal) || Ccal <= 0) return { ok: false, error: 'Mass and C_cal must be positive.' };
  return { ok: true, dT: (Math.abs(BOMB.benzoic.combustionPerGram) * mass) / Ccal };
}
export function bombCalorimeter({ sampleMass, molarMass, dT, dnGas = 0, T, Ccal }) {
  for (const check of [validate({ mass: sampleMass }), validate({ mass: molarMass }), validate({ c: Ccal < 0 ? -1 : 1 })]) if (check) return { ok: false, error: check };
  if (!ok(dT) || !ok(T) || T < 0 || !ok(dnGas)) return { ok: false, error: 'ΔT, T (K) and Δn_gas must be numbers.' };
  const qCal = Ccal * dT;
  const qRxn = -qCal;
  const moles = sampleMass / molarMass;
  const dU = qRxn / moles;
  const dH = dU + (dnGas * CONSTANTS.R_J * T) / 1000;
  return {
    ok: true, qCal, qRxn, moles, dU, dH,
    badge: dH < 0 ? 'Exothermic (ΔH < 0)' : 'Endothermic (ΔH > 0)',
    steps: [
      `q_rxn = −C_cal ΔT = −${fmt(Ccal)} kJ/°C × ${fmt(dT)} °C = ${fmt(qRxn, 4)} kJ`,
      `n = mass / M = ${fmt(sampleMass)} / ${fmt(molarMass)} = ${fmt(moles)} mol`,
      `ΔU = q_rxn / n = ${fmt(dU, 4)} kJ/mol`,
      `ΔH = ΔU + Δn_gas·R·T = ${fmt(dU, 4)} + (${fmt(dnGas)} × 8.314 × ${fmt(T)})/1000 = ${fmt(dH, 4)} kJ/mol`,
    ],
  };
}

/* ---------- 4. Heating curve (water, multi-segment) ---------- */
export function heatingCurve({ mass = 10, T1 = -10, T2 = 110 }) {
  for (const check of [validate({ mass, T: T1 }), validate({ T: T2 })]) if (check) return { ok: false, error: check };
  const ph = PHASE.Water;
  const defs = [
    { name: 'Warm ice', q: mass * SPECIFIC_HEAT.Ice * Math.max(0, 0 - T1), from: Math.min(T1, 0), to: 0, formula: `${fmt(mass)} × ${SPECIFIC_HEAT.Ice} × ${fmt(0 - T1)}` },
    { name: 'Melt ice at 0 °C', q: mass * ph.hFus, from: 0, to: 0, formula: `${fmt(mass)} × ${ph.hFus} J/g` },
    { name: 'Warm liquid water', q: mass * SPECIFIC_HEAT['Water (liquid)'] * 100, from: 0, to: 100, formula: `${fmt(mass)} × ${SPECIFIC_HEAT['Water (liquid)']} × 100` },
    { name: 'Boil water at 100 °C', q: mass * ph.hVap, from: 100, to: 100, formula: `${fmt(mass)} × ${ph.hVap} J/g` },
    { name: 'Warm steam', q: mass * SPECIFIC_HEAT.Steam * Math.max(0, T2 - 100), from: 100, to: Math.max(T2, 100), formula: `${fmt(mass)} × ${SPECIFIC_HEAT.Steam} × ${fmt(T2 - 100)}` },
  ];
  let cumulative = 0;
  const segments = defs.map((s) => {
    const start = cumulative; cumulative += s.q;
    return { ...s, qKj: s.q / 1000, startKj: start / 1000, endKj: cumulative / 1000 };
  });
  return {
    ok: true, segments, totalJ: cumulative, totalKj: cumulative / 1000,
    steps: [...segments.map((s) => `${s.name}: ${s.formula} = ${fmt(s.q, 4)} J`), `Total = ${fmt(cumulative, 5)} J ≈ ${fmt(cumulative / 1000)} kJ`],
  };
}

/* ---------- 5. Energy profile ---------- */
export function energyProfile({ kind = 'exo', dH = 120, ea = 80 }) {
  if (!ok(dH) || !ok(ea) || ea <= 0) return { ok: false, error: 'ΔH and activation energy must be numbers; Ea must be positive.' };
  const products = kind === 'endo' ? Math.abs(dH) : -Math.abs(dH);
  return { ok: true, reactants: 0, products, transition: ea, forwardEa: ea, reverseEa: Math.abs(ea - products), badge: products < 0 ? 'Exothermic (ΔH < 0)' : 'Endothermic (ΔH > 0)' };
}

/* ---------- 6a. Formation enthalpies, entropies, free energies ---------- */
export function formationEnthalpy(text) {
  const eq = parseEq(text);
  if (!eq) return { ok: false, error: 'Write the equation like "CH4(g) + 2O2(g) -> CO2(g) + 2H2O(l)".' };
  const terms = [...eq.left.map((x) => ({ ...x, side: 'reactant' })), ...eq.right.map((x) => ({ ...x, side: 'product' }))].map((x) => ({ ...x, data: THERMO[x.species] }));
  const missing = terms.filter((x) => !x.data).map((x) => x.species);
  if (missing.length) return { ok: false, missing, error: `No thermodynamic data for ${[...new Set(missing)].join(', ')}.` };
  const sum = (side, field) => terms.filter((x) => x.side === (side === 'products' ? 'product' : 'reactant')).reduce((s, x) => s + x.coef * x.data[field], 0);
  const products = sum('products', 'hf'), reactants = sum('reactants', 'hf');
  return { ok: true, products, reactants, dH: products - reactants, terms };
}
export function gibbsFromTable(text) {
  const eq = parseEq(text);
  if (!eq) return { ok: false, error: 'Write a balanced equation with species states.' };
  const terms = [...eq.left.map((x) => ({ ...x, side: 'reactant' })), ...eq.right.map((x) => ({ ...x, side: 'product' }))].map((x) => ({ ...x, data: THERMO[x.species] }));
  const unusable = terms.filter((x) => !x.data || x.data.gf === null).map((x) => x.species);
  if (unusable.length) return { ok: false, unusable, error: `ΔGf° is unavailable for ${[...new Set(unusable)].join(', ')}. Use ΔG = ΔH − TΔS instead.` };
  const sum = (side) => terms.filter((x) => x.side === (side === 'products' ? 'product' : 'reactant')).reduce((s, x) => s + x.coef * x.data.gf, 0);
  return { ok: true, dG: sum('products') - sum('reactants') };
}

/* ---------- 6b. Bond enthalpies ---------- */
export function bondEnthalpy(broken = {}, formed = {}) {
  const calc = (obj) => Object.entries(obj).reduce((s, [bond, count]) => {
    const e = BOND[bond];
    if (e === undefined) throw new Error(`Unknown bond: ${bond}`);
    return s + count * e;
  }, 0);
  const b = calc(broken), f = calc(formed);
  return { ok: true, brokenTotal: b, formedTotal: f, dH: b - f, steps: [`Bonds broken = ${fmt(b, 4)} kJ`, `Bonds formed = ${fmt(f, 4)} kJ`, `ΔH ≈ ${fmt(b, 4)} − ${fmt(f, 4)} = ${fmt(b - f, 4)} kJ (average bond enthalpies)`] };
}

/* ---------- 7. Spontaneity ---------- */
export function spontaneity({ dH, dS, T = 298.15 }) {
  if (!ok(dH) || !ok(dS) || !ok(T) || T <= 0) return { ok: false, error: 'ΔH (kJ/mol), ΔS (J/mol·K) and T (K > 0) are required.' };
  const dSKj = dS / 1000;
  const dG = dH - T * dSKj;
  const cross = dS !== 0 ? dH / dSKj : null;
  const sameSign = Math.sign(dH) === Math.sign(dS);
  const verdict = !sameSign
    ? (dH < 0 && dS > 0 ? 'Spontaneous at all temperatures.' : 'Nonspontaneous at all temperatures.')
    : (cross > 0 ? `Crossover at T = ${fmt(cross)} K.` : 'No positive crossover temperature.');
  return { ok: true, dSKj, dG, cross: cross > 0 ? cross : null, sameSign, spontaneous: dG < 0, verdict, steps: [`ΔS = ${fmt(dS)} J/mol·K = ${fmt(dSKj, 4)} kJ/mol·K`, `ΔG = ΔH − TΔS = ${fmt(dH)} − ${fmt(T)} × ${fmt(dSKj, 4)} = ${fmt(dG, 4)} kJ/mol`, verdict] };
}

/* ---------- 8. Hess's law presets ---------- */
export function hessPreset(id) { return HESS_PRESETS.find((p) => p.id === Number(id)) || null; }
export function solveHessPreset(id) {
  const p = hessPreset(id);
  if (!p) return { ok: false, error: 'Unknown Hess preset.' };
  const r = solveLinear(p.target, p.givens);
  if (!r.ok) return r;
  return { ...r, target: p.target, targetDH: p.dH, matches: Math.abs(r.dH - p.dH) < 0.05, preset: p };
}
