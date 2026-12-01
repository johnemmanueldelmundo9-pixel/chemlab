// Solver widgets for Module 7 (thermochemistry and equilibrium) and Module 8 (electrochemistry).
// Registered in widgets.js through SOLVER_WIDGETS. The maths is in ./chemistry/thermo.js, equilibrium.js and redox.js.
// Uses the .wd-* classes in lesson.css plus the "Solver widgets" block added at the end of that file.
import { parseSig, roundSig } from './chemistry/sigfigs.js';
import { SPECIFIC_HEAT, L_ATM_J, BOND_ENERGIES, solveHeat, heatCapacityQ, pvWork, firstLaw, bondEnergyEstimate, mixing, calorimeter, heatingCurve, parseEq, hess, HF, reactionEnthalpy, gibbs, KfromDG, DGfromK, R_J, molarity } from './chemistry/thermo.js?v=20261130-sim-v24';
import { reaction, expression, quotient, gasMoles, KpFromKc, KcFromKp, leChatelier } from './chemistry/equilibrium.js?v=20261130-sim-v24';
import { parseIon, oxidationNumbers, balanceRedox, POTENTIALS, potential, cell, cellQ, nernst, ELECTRODE, faraday, gasVolume } from './chemistry/redox.js';

const $ = (r, s) => r.querySelector(s);
const field = (label, inner, wide) => `<label class="wd-field"${wide ? ' style="grid-column:1/-1"' : ''}>${label}${inner}</label>`;
const warn = (t) => `<p class="wd-warn">${t}</p>`;
const sub = (f) => String(f).replace(/(\d+)/g, '<sub>$1</sub>');
const ion = (formula, charge) => `${sub(formula)}${charge ? `<sup>${Math.abs(charge) > 1 ? Math.abs(charge) : ''}${charge > 0 ? '+' : '\u2212'}</sup>` : ''}`;
const sp = (label) => { const p = parseIon(label); return p ? ion(p.formula, p.charge) : sub(label); };
const exp = (t) => { if (!t.includes('e')) return t; const [a, b] = t.split('e'); return `${a} \u00d7 10<sup>${+b}</sup>`; };
// Round to n significant figures (n from the typed inputs) and format.
const S = (x, n = 3) => (x === 0 ? '0' : Number.isFinite(x) ? exp(roundSig(x, n).text).replace(/-/g, '\u2212') : '\u2014');
const nsf = (raw, keys, dflt = 3) => { const c = keys.map((k) => (String(raw[k] ?? '').trim() ? parseSig(raw[k])?.n : null)).filter(Boolean); return c.length ? Math.min(...c) : dflt; };
const arrow = (s) => (s === 'right' ? '\u2192' : s === 'left' ? '\u2190' : '\u2194');
const f = (k, label, value, extra = {}) => ({ key: k, label, value, ...extra });
const fhtml = (d) => d.type === 'select'
  ? field(d.label, `<select data-k="${d.key}">${d.options.map(([v, l]) => `<option value="${v}"${String(v) === String(d.value) ? ' selected' : ''}>${l}</option>`).join('')}</select>`, d.wide)
  : field(d.label, `<input type="text" ${d.type === 'text' ? '' : 'inputmode="decimal"'} autocomplete="off" spellcheck="false" value="${d.value ?? ''}" data-k="${d.key}">`, d.wide);

/* Tabbed host for consolidated Module 3 tools. Reuses the existing .lab-tabs styling. */
function tabs(h, list, labelText = 'Calculator mode', first = 0) {
  h.innerHTML = `<div class="wd-body"><div class="lab-tabs" role="tablist" aria-label="${labelText}">${list.map(([k, t], i) => `<button type="button" class="lab-tab" role="tab" data-tab="${k}" aria-selected="${i === first}" tabindex="${i === first ? 0 : -1}">${t}</button>`).join('')}</div><div class="lab-panel-host" data-panel-host></div></div>`;
  const panel = $(h, '[data-panel-host]'), buttons = [...h.querySelectorAll('.lab-tab')];
  let current = null;
  const show = (key, focus = false) => {
    const item = list.find(([k]) => k === key); if (!item) return;
    current = key;
    buttons.forEach((b) => { const on = b.dataset.tab === key; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    panel.innerHTML = '';
    const holder = document.createElement('div');
    panel.append(holder);
    item[2](holder);
    if (focus) buttons.find((b) => b.dataset.tab === key)?.focus();
  };
  h.onclick = (e) => { const b = e.target.closest('.lab-tab'); if (b) { e.stopPropagation(); show(b.dataset.tab); } };
  h.onkeydown = (e) => {
    const b = e.target.closest('.lab-tab');
    if (!b || !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault(); e.stopPropagation();
    const i = buttons.indexOf(b);
    const next = e.key === 'ArrowRight' ? (i + 1) % buttons.length : e.key === 'ArrowLeft' ? (i - 1 + buttons.length) % buttons.length : e.key === 'Home' ? 0 : buttons.length - 1;
    show(buttons[next].dataset.tab, true);
  };
  show(list[first][0]);
  return { show, get current() { return current; } };
}

/* Written-solution worksheet shared by every Module 3 calculator. */
export const worksheet = ({ given = [], required = '', formula = [], steps = [], answer = '', meaning = '', tip = '' }) => `<div class="ws-sheet">
  <p class="ws-title">Written solution worksheet</p>
  <div class="ws-block"><p class="ws-label">Given</p><ul class="ws-list">${given.map(([symbol, value]) => `<li><strong>${symbol}</strong> ${value}</li>`).join('')}</ul></div>
  <div class="ws-block"><p class="ws-label">Required</p><p>${required || '—'}</p></div>
  <div class="ws-block"><p class="ws-label">Formula</p>${formula.map((line) => `<p class="ws-formula">${line}</p>`).join('')}</div>
  <div class="ws-block"><p class="ws-label">Solution — step by step</p><ol class="ws-steps">${steps.map((s) => `<li>${s}</li>`).join('')}</ol></div>
  <p class="ws-answer"><span>Final answer</span><strong>${answer || '—'}</strong></p>
  ${meaning ? `<p class="ws-meaning">${meaning}</p>` : ''}
  <details class="ws-tip"><summary>How to Write This on Paper</summary><p>${tip}</p></details>
</div>`;

const presetBar = (presets) => presets?.length ? `<div class="ws-presets" role="group" aria-label="Class problem presets">${presets.map(([id, label]) => `<button type="button" class="btn btn-ghost btn-sm" data-preset="${id}">${label}</button>`).join('')}</div>` : '';
function applyValues(root, values = {}) {
  Object.entries(values).forEach(([k, v]) => {
    const el = root.querySelector(`[data-k="${k}"]`) || root.querySelector(`[data-n="${k}"]`) || root.querySelector(`[data-${k}]`);
    if (!el) return;
    el.value = String(v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
}
function wirePresets(root, presets = []) {
  const bar = $(root, '.ws-presets'); if (!bar || !presets.length) return;
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('[data-preset]'); if (!b) return;
    const item = presets.find(([id]) => id === b.dataset.preset); if (!item) return;
    applyValues(root, item[2]);
  });
}
function formWithPresets(h, presets, spec) {
  form(h, { ...spec, top: presetBar(presets) + (spec.top || '') });
  wirePresets(h, presets);
}
const CLASS_TIPS = {
  heat: 'Write ΔT = T_final − T_initial first, keep the sign, then substitute with units. Cancel g and °C before converting J → kJ. Aluminum uses c = 0.900 J/(g·°C).',
  cup: 'Write q_soln = m c ΔT, then q_rxn = −q_soln. The reaction loses exactly what the solution gains; include the calorimeter term C_cal·ΔT when it is given.',
  work: 'Write ΔV = V_final − V_initial. Expansion gives ΔV > 0 and w < 0 (system does work); compression gives ΔV < 0 and w > 0. Convert L·atm to J with 101.3 J per L·atm, then use ΔU = q + w.',
  curve: 'Warm each phase with q = m c ΔT; at 0 °C and 100 °C use q = m ΔH with no temperature change. Add the five q values with their signs.',
  bond: 'Write ΔH ≈ ΣE(broken) − ΣE(formed). Breaking bonds absorbs energy (positive term); forming bonds releases it (subtracted). Bond energies are averages, so the result is an estimate.',
  formation: 'Write ΔH° = ΣnΔHf°(products) − ΣmΔHf°(reactants). Elements in their standard states have ΔHf° = 0. Multiply each ΔHf° by its coefficient before subtracting.',
  hess: 'Reverse a step: change the sign of ΔH. Multiply coefficients by k: multiply ΔH by k. Intermediates that appear on both sides cancel.',
  gibbs: 'Convert ΔS from J/K to kJ/K by dividing by 1000 before subtracting. ΔG < 0 is spontaneous; ΔG = 0 gives the crossover temperature T = ΔH/ΔS.',
  equilibrium: 'Leave pure solids and liquids out of K and Δn. For Kp = Kc(RT)^Δn use T in kelvin and R = 0.08206. For moles in a container, first find M = n/V.',
};

/* A simple form: fields on top, the answer underneath, updating as you type. */
function form(h, spec) {
  h.innerHTML = `<div class="wd-body">${spec.top || ''}<div class="wd-row">${spec.fields.map(fhtml).join('')}</div>${spec.note ? `<p class="wd-hint">${spec.note}</p>` : ''}<div class="wd-out-col" role="status" aria-live="polite"></div></div>`;
  const out = $(h, '.wd-out-col');
  const go = () => {
    const raw = {}; spec.fields.forEach((d) => { raw[d.key] = $(h, `[data-k="${d.key}"]`).value; });
    const num = (k) => { const t = String(raw[k]).trim().replace(/,/g, ''); if (!t) return null; const x = Number(t); return Number.isFinite(x) ? x : NaN; };
    try { out.innerHTML = spec.run({ raw, num }); } catch (e) { out.innerHTML = warn('Check the numbers and try again.'); }
  };
  h.oninput = go; h.onchange = go; go();
  return { go, out };
}
function modes(h, list, labelText = 'What do you want to do?', presets = []) {
  h.innerHTML = `<div class="wd-body">${presetBar(presets)}${field(labelText, `<select data-mode>${list.map(([id, l]) => `<option value="${id}">${l}</option>`).join('')}</select>`)}<div data-box></div></div>`;
  const box = $(h, '[data-box]'), sel = $(h, '[data-mode]');
  const draw = () => { const m = list.find(([id]) => id === sel.value); box.innerHTML = ''; const holder = document.createElement('div'); box.append(holder); form(holder, m[2]); };
  sel.addEventListener('change', (e) => { e.stopPropagation(); draw(); }); draw();
  wirePresets(h, presets);
}
const table = (head, rows) => `<div class="wd-scroll"><table class="wd-tbl"><thead><tr>${head.map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

/* ======================= MODULE 3 / thermo-equilibrium ======================= */

function heatTool(h) {
  const presets = [
    ['al', '175 g Al, 22 → 88 °C', { mode: 'mc', m: '175', c: '0.900', Ti: '22', Tf: '88', dT: '', q: '' }],
    ['water', '50 g water, ΔT = 20 °C', { mode: 'mc', m: '50.0', c: '4.184', Ti: '', Tf: '', dT: '20.0', q: '' }],
    ['object', 'C = 418 J/°C, ΔT = 5.0 °C', { mode: 'C', C: '418', Ti: '', Tf: '', dT: '5.0', q: '' }],
  ];
  formWithPresets(h, presets, {
    top: field('Heat equation', `<select data-mode><option value="mc">q = m c ΔT</option><option value="C">q = C ΔT</option></select>`),
    fields: [
      f('q', 'Heat q (J, blank to solve)', ''), f('m', 'Mass m (g)', '50.0'),
      f('c', 'Specific heat c (J/g·°C)', '4.184'), f('C', 'Heat capacity C (J/°C)', ''),
      f('dT', 'ΔT (°C, blank if Ti/Tf given)', '20.0'), f('Ti', 'Start T (°C)', ''), f('Tf', 'End T (°C)', ''),
    ],
    note: 'Leave the unknown box empty. Give ΔT directly or provide start and end temperatures.',
    run: ({ raw, num }) => {
      const mode = $(h, '[data-mode]')?.value || 'mc';
      let dT = num('dT'), Ti = num('Ti'), Tf = num('Tf');
      if (dT === null && Ti !== null && Tf !== null) dT = Tf - Ti;
      if ([num('q'), num('m'), num('c'), num('C'), dT].some(Number.isNaN)) return warn('Enter numbers only.');
      const sf = nsf(raw, ['q', 'm', 'c', 'dT']);
      let r, given, formula, steps, required, answer, meaning;
      if (mode === 'C') {
        r = heatCapacityQ({ q: num('q'), C: num('C'), dT });
        if (r.error) return warn(r.error);
        given = [['C', `${raw.C || '?'} J/°C`], ['ΔT', `${dT} °C`], ['q', `${raw.q || '?'} J`]];
        required = r.unknown === 'q' ? 'heat q in J and kJ' : r.unknown === 'C' ? 'heat capacity C in J/°C' : 'temperature change ΔT in °C';
        formula = ['q = C × ΔT', r.unknown === 'C' ? 'C = q ÷ ΔT' : r.unknown === 'dT' ? 'ΔT = q ÷ C' : 'q = C × ΔT (substitute)'];
        steps = [
          ...(Ti !== null && Tf !== null ? [`Auxiliary step: ΔT = ${Tf} − ${Ti} = ${dT} °C`] : []),
          `Substitute: q = (${raw.C}) J/°C × ${dT} °C = ${r.value} J`,
          `Convert: ${S(r.value, sf)} J = ${S(r.value / 1000, sf)} kJ (${sf} significant figures)`,
        ];
        answer = `${S(r.value, sf)} J = ${S(r.value / 1000, sf)} kJ`;
        meaning = r.value >= 0 ? 'Endothermic: heat is absorbed (q > 0).' : 'Exothermic: heat is released (q < 0).';
      } else {
        r = solveHeat({ q: num('q'), m: num('m'), c: num('c'), dT });
        if (r.error) return warn(r.error);
        given = [['m', `${raw.m || '?'} g`], ['c', `${raw.c || '?'} J/(g·°C)`], ['ΔT', `${dT} °C`], ['q', `${raw.q || '?'} J`]];
        required = r.unknown === 'q' ? 'heat q in J and kJ' : r.unknown === 'm' ? 'mass m in g' : r.unknown === 'c' ? 'specific heat c in J/(g·°C)' : 'temperature change ΔT in °C';
        formula = ['q = m × c × ΔT', r.unknown === 'm' ? 'm = q ÷ (c × ΔT)' : r.unknown === 'c' ? 'c = q ÷ (m × ΔT)' : r.unknown === 'dT' ? 'ΔT = q ÷ (m × c)' : 'q = m × c × ΔT (substitute)'];
        const subst = { q: `(${raw.m} g)(${raw.c} J/g·°C)(${dT} °C)`, m: `(${raw.q} J) ÷ [(${raw.c} J/g·°C)(${dT} °C)]`, c: `(${raw.q} J) ÷ [(${raw.m} g)(${dT} °C)]`, dT: `(${raw.q} J) ÷ [(${raw.m} g)(${raw.c} J/g·°C)]` }[r.unknown];
        steps = [`Auxiliary step: ΔT = ${Tf === null ? raw.dT : `${Tf} − ${Ti}`} = ${dT} °C`, `Substitute with units: ${subst} = ${r.value} ${ { q: 'J', m: 'g', c: 'J/(g·°C)', dT: '°C' }[r.unknown] }`, r.unknown === 'q' ? `Convert: ${S(r.value, sf)} J = ${S(r.value / 1000, sf)} kJ (${sf} sf)` : `Round to ${sf} significant figures`];
        answer = r.unknown === 'q' ? `${S(r.value, sf)} J = ${S(r.value / 1000, sf)} kJ` : `${S(r.value, sf)} ${ { m: 'g', c: 'J/(g·°C)', dT: '°C' }[r.unknown] }`;
        meaning = r.unknown === 'q' ? (r.value >= 0 ? 'Endothermic: heat is absorbed (q > 0).' : 'Exothermic: heat is released (q < 0).') : 'The missing quantity is found by rearranging q = m c ΔT.';
      }
      return worksheet({ given, required, formula, steps, answer, meaning, tip: CLASS_TIPS.heat });
    },
  });
}

function calorimetry(h) {
  const presets = [
    ['cup', '100.0 g coffee cup, 22.0 → 28.5 °C', { mode: 'cup', m: '100.0', c: '4.184', Ti: '22.0', Tf: '28.5', C: '0', n: '0.0500' }],
    ['mix', 'Two-body heat exchange', { mode: 'mix', m1: '100.0', c1: '4.184', T1: '22.0', m2: '50.0', c2: '', T2: '100.0', Tf: '24.0' }],
  ];
  modes(h, [
    ['cup', 'Coffee cup: q_rxn = −q_soln', {
      fields: [f('m', 'Mass of solution (g)', '100.0'), f('c', 'c of solution (J/g·°C)', '4.184'), f('Ti', 'Start T (°C)', '22.0'), f('Tf', 'End T (°C)', '28.5'), f('C', 'C_cal (J/°C, 0 if ignored)', '0'), f('n', 'Moles of reactant', '0.0500')],
      note: 'Assumes no heat escapes: q_reaction = −q_solution.',
      run: ({ raw, num }) => {
        const m = num('m'), c = num('c'), Ti = num('Ti'), Tf = num('Tf'), C = num('C') ?? 0, n = num('n');
        if ([m, c, Ti, Tf, C].some(Number.isNaN)) return warn('Enter numbers only.');
        const dT = Tf - Ti;
        const r = calorimeter({ massSol: m, cSol: c, dT, Ccal: C, moles: n });
        if (r.error) return warn(r.error);
        const sf = nsf(raw, ['m', 'c', 'Ti', 'Tf', 'n']);
        return worksheet({
          given: [['m_soln', `${raw.m} g`], ['c_soln', `${raw.c} J/(g·°C)`], ['T_i', `${raw.Ti} °C`], ['T_f', `${raw.Tf} °C`], ['C_cal', `${raw.C} J/°C`]],
          required: 'q_solution, q_reaction and ΔH per mole in kJ/mol',
          formula: ['Step 1: ΔT = T_f − T_i', 'Step 2: q_soln = m c ΔT (+ C_cal ΔT)', 'Step 3: q_rxn = −q_soln'],
          steps: [`Auxiliary: ΔT = ${raw.Tf} − ${raw.Ti} = ${dT} °C`, `Substitute: q_soln = (${raw.m} g)(${raw.c} J/g·°C)(${dT} °C) + (${raw.C} J/°C)(${dT} °C) = ${S(r.qSol + r.qCal, sf)} J`, `Convert: q_rxn = −${S(r.qRxn * -1, sf)} J = ${S(r.qRxn / 1000, sf)} kJ`, r.dHperMol !== undefined ? `Per mole: ΔH = q_rxn ÷ n = ${S(r.dHperMol, sf)} kJ/mol` : 'Omit per-mole result when moles are not given.'],
          answer: `q_rxn = ${S(r.qRxn / 1000, sf)} kJ${r.dHperMol !== undefined ? `; ΔH = ${S(r.dHperMol, sf)} kJ/mol` : ''}`,
          meaning: r.exothermic ? 'Exothermic: the solution warmed, so the reaction released heat (q < 0).' : 'Endothermic: the solution cooled, so the reaction absorbed heat (q > 0).',
          tip: CLASS_TIPS.cup,
        });
      },
    }],
    ['mix', 'Thermal equilibrium: two-body heat exchange', {
      fields: [f('m1', 'Cool object mass (g)', '100.0'), f('c1', 'Cool object c', '4.184'), f('T1', 'Cool object T (°C)', '22.0'), f('m2', 'Hot object mass (g)', '50.0'), f('c2', 'Hot object c (blank to solve)', ''), f('T2', 'Hot object T (°C)', '100.0'), f('Tf', 'Final T (°C, blank to solve)', '24.0')],
      note: 'Heat lost by the hot object equals heat gained by the cool one.',
      run: ({ raw, num }) => {
        const v = Object.fromEntries(['m1', 'c1', 'T1', 'm2', 'c2', 'T2', 'Tf'].map((k) => [k, num(k)]));
        if (Object.values(v).some(Number.isNaN)) return warn('Enter numbers only.');
        const r = mixing(v); if (r.error) return warn(r.error);
        const sf = nsf(raw, ['m1', 'c1', 'm2', 'c2'].filter((k) => raw[k].trim()));
        return worksheet({
          given: [['m₁', `${raw.m1} g`], ['c₁', `${raw.c1} J/(g·°C)`], ['T₁', `${raw.T1} °C`], ['m₂', `${raw.m2} g`], ['T₂', `${raw.T2} °C`], ['T_f', `${raw.Tf || '?'} °C`]],
          required: r.unknown === 'Tf' ? 'final temperature T_f in °C' : 'specific heat c₂ in J/(g·°C)',
          formula: ['m₁c₁(T_f − T₁) + m₂c₂(T_f − T₂) = 0', r.unknown === 'Tf' ? 'T_f = (m₁c₁T₁ + m₂c₂T₂) ÷ (m₁c₁ + m₂c₂)' : 'c₂ = −m₁c₁(T_f − T₁) ÷ [m₂(T_f − T₂)]'],
          steps: ['Auxiliary: heat lost + heat gained = 0 (signs included)', 'Substitute: m₁c₁(T_f−T₁) + m₂c₂(T_f−T₂) = 0', `Solve exactly: ${r.unknown === 'Tf' ? 'T_f = (m₁c₁T₁ + m₂c₂T₂)/(m₁c₁+m₂c₂)' : `c₂ = −m₁c₁(T_f−T₁)/[m₂(T_f−T₂)]`} = ${S(r.value, sf)}`],
          answer: `${S(r.value, sf)} ${r.unknown === 'Tf' ? '°C' : 'J/(g·°C)'}`,
          meaning: r.unknown === 'Tf' ? 'The final temperature lies between the two starting temperatures.' : 'Compare with the specific-heat table to identify the material.',
          tip: CLASS_TIPS.cup,
        });
      },
    }],
  ], 'Calorimetry mode', presets);
}

function workTool(h) {
  const presets = [
    ['compress', 'Gas compressed 8.0 → 3.5 L at 1.20 atm', { P: '1.20', Vi: '8.0', Vf: '3.5', q: '-150' }],
    ['expand', 'Expansion 2.0 → 6.0 L at 1.00 atm', { P: '1.00', Vi: '2.0', Vf: '6.0', q: '250' }],
  ];
  formWithPresets(h, presets, {
    fields: [f('q', 'Heat q (J, + absorbed)', '-150'), f('P', 'External pressure P (atm)', '1.20'), f('Vi', 'Initial volume (L)', '8.0'), f('Vf', 'Final volume (L)', '3.5')],
    note: 'Chemistry sign convention: w = −PΔV; ΔU = q + w; 1 L·atm = 101.3 J.',
    run: ({ raw, num }) => {
      const q = num('q'), P = num('P'), Vi = num('Vi'), Vf = num('Vf');
      if ([q, P, Vi, Vf].some((x) => x === null || Number.isNaN(x))) return warn('Enter q, P and both volumes.');
      const r = pvWork(P, Vi, Vf), u = firstLaw(q, r.wJ);
      return worksheet({
        given: [['q', `${raw.q} J`], ['P', `${raw.P} atm`], ['V_i', `${raw.Vi} L`], ['V_f', `${raw.Vf} L`], ['1 L·atm', '101.3 J']],
        required: 'work w in L·atm and J, and internal energy change ΔU in J',
        formula: ['Step 1: ΔV = V_f − V_i', 'Step 2: w = −PΔV (L·atm)', 'Step 3: w(J) = w(L·atm) × 101.3 J/(L·atm)', 'Step 4: ΔU = q + w'],
        steps: [`Auxiliary: ΔV = ${raw.Vf} − ${raw.Vi} = ${r.dV} L (${r.compression ? 'compression' : r.expansion ? 'expansion' : 'no change'})`, `Substitute: w = −(${raw.P} atm)(${r.dV} L) = ${S(r.wLatm, 3)} L·atm`, `Convert: ${S(r.wLatm, 3)} L·atm × 101.3 J/(L·atm) = ${S(r.wJ, 3)} J`, `First law: ΔU = (${raw.q} J) + (${S(r.wJ, 3)} J) = ${S(u.dU, 3)} J`],
        answer: `w = ${S(r.wLatm, 3)} L·atm = ${S(r.wJ, 3)} J; ΔU = ${S(u.dU, 3)} J`,
        meaning: r.compression ? 'Compression: ΔV < 0, so work is done on the gas and w > 0.' : r.expansion ? 'Expansion: ΔV > 0, so the gas does work on the surroundings and w < 0.' : 'No volume change, so no pressure–volume work.',
        tip: CLASS_TIPS.work,
      });
    },
  });
}

function heatcurve(h) {
  form(h, {
    fields: [f('m', 'Mass of water (g)', '10.0'), f('T1', 'Start T (°C)', '-10'), f('T2', 'End T (°C)', '110'), f('p1', 'Start state', '', { type: 'select', options: [['', 'Decide from temperature'], ['ice', 'Ice'], ['liquid', 'Liquid water'], ['steam', 'Steam']] }), f('p2', 'End state', '', { type: 'select', options: [['', 'Decide from temperature'], ['ice', 'Ice'], ['liquid', 'Liquid water'], ['steam', 'Steam']] })],
    note: 'c(ice)=2.09, c(water)=4.184, c(steam)=2.01 J/g·°C; ΔH_fus=334 J/g; ΔH_vap=2260 J/g.',
    run: ({ raw, num }) => {
      const m = num('m'), T1 = num('T1'), T2 = num('T2');
      if ([m, T1, T2].some((x) => x === null || Number.isNaN(x))) return warn('Enter mass and both temperatures.');
      const r = heatingCurve(m, T1, T2, raw.p1 || undefined, raw.p2 || undefined), sf = nsf(raw, ['m']);
      return worksheet({
        given: [['m', `${raw.m} g`], ['T₁', `${raw.T1} °C`], ['T₂', `${raw.T2} °C`], ['c', '2.09 / 4.184 / 2.01 J/(g·°C)'], ['ΔH_fus', '334 J/g'], ['ΔH_vap', '2260 J/g']],
        required: 'total heat q across the five segments, in kJ',
        formula: ['Sensible heating: q = m c ΔT', 'Phase change: q = m ΔH at constant T'],
        steps: r.steps.map((s) => `${s.label}: q = ${s.formula} J = ${S(s.q / 1000, sf)} kJ`),
        answer: `Total q = ${S(r.total / 1000, sf)} kJ, ${r.released ? 'released' : 'absorbed'}`,
        meaning: r.released ? 'Cooling releases heat (negative q).' : 'Heating absorbs heat (positive q); the plateaus use q = mΔH with no temperature change.',
        tip: CLASS_TIPS.curve,
      });
    },
  });
}

function bondTool(h) {
  const presets = [['ch4', 'CH₄ + 2O₂ → CO₂ + 2H₂O', {
    broken0: 'C–H', broken1: 'O=O', bcount0: '4', bcount1: '2',
    formed0: 'C=O', formed1: 'O–H', fcount0: '2', fcount1: '4',
  }]];
  // Default to the CH4 combustion preset bonds so the first paint is correct, not H–H.
  const defaults = { broken: ['C–H', 'O=O', ''], formed: ['C=O', 'O–H', ''] };
  const optsFor = (kind, i) => `<option value="">Choose a bond</option>${Object.keys(BOND_ENERGIES).map((b) => `<option value="${b}"${b === defaults[kind][i] ? ' selected' : ''}>${b} (${BOND_ENERGIES[b]})</option>`).join('')}`;
  const row = (kind, i) => `<div class="ws-bond-row" data-${kind}-row="${i}"><select data-k="${kind}${i}" aria-label="Bond">${optsFor(kind, i)}</select><input type="text" inputmode="decimal" data-k="${kind[0]}count${i}" value="${kind === 'broken' ? (i === 0 ? '4' : i === 1 ? '2' : '1') : (i === 0 ? '2' : i === 1 ? '4' : '1')}" aria-label="Count"><button type="button" class="btn btn-ghost btn-sm ws-remove" data-remove="${kind}" aria-label="Remove bond row" title="Remove bond row">×</button></div>`;
  h.innerHTML = `<div class="wd-body">${presetBar(presets)}<p class="wd-label">14-bond class table (kJ/mol)</p>${table(['Bond', 'E', 'Bond', 'E'], Object.entries(BOND_ENERGIES).reduce((rows, [b, e], i, arr) => { if (i % 2 === 0) rows.push([b, e, arr[i + 1]?.[0] || '', arr[i + 1]?.[1] || '']); return rows; }, []))}
    <p class="wd-label">Bonds broken (absorbed)</p><div data-broken>${[0, 1, 2].map((i) => row('broken', i)).join('')}</div><button type="button" class="btn btn-ghost btn-sm" data-add-broken>Add broken bond</button>
    <p class="wd-label">Bonds formed (released)</p><div data-formed>${[0, 1, 2].map((i) => row('formed', i)).join('')}</div><button type="button" class="btn btn-ghost btn-sm" data-add-formed>Add formed bond</button>
    <div class="wd-out-col" role="status" aria-live="polite"></div></div>`;
  const out = $(h, '.wd-out-col');
  let nextBroken = 3, nextFormed = 3;
  const collect = (kind) => {
    const rows = h.querySelectorAll(`[data-${kind}-row]`), counts = {};
    rows.forEach((r) => {
      const bond = $(r, 'select').value, n = Number($(r, 'input').value);
      if (bond && Number.isFinite(n) && n > 0) counts[bond] = (counts[bond] || 0) + n;
    });
    return counts;
  };
  const go = () => {
    const broken = collect('broken'), formed = collect('formed');
    const r = bondEnergyEstimate(broken, formed);
    const list = (counts) => Object.entries(counts).map(([b, n]) => `${n} × ${b} (${BOND_ENERGIES[b]} kJ/mol)`).join(', ') || 'none';
    out.innerHTML = worksheet({
      given: [['Broken', list(broken)], ['Formed', list(formed)]],
      required: 'estimated ΔH in kJ/mol',
      formula: ['ΔH ≈ ΣE(broken) − ΣE(formed)'],
      steps: [`Step 1: ΣE(broken) = ${Object.entries(broken).map(([b, n]) => `${n}(${BOND_ENERGIES[b]})`).join(' + ')} = ${r.broken} kJ/mol`, `Step 2: ΣE(formed) = ${Object.entries(formed).map(([b, n]) => `${n}(${BOND_ENERGIES[b]})`).join(' + ')} = ${r.formed} kJ/mol`, `Step 3: ΔH ≈ ${r.broken} − ${r.formed} = ${S(r.dH, 3)} kJ/mol (3 sf)`],
      answer: `ΔH ≈ ${S(r.dH, 3)} kJ/mol`,
      meaning: r.dH < 0 ? 'Exothermic: forming bonds releases more energy than breaking absorbs.' : 'Endothermic: breaking bonds absorbs more energy than forming releases.',
      tip: CLASS_TIPS.bond,
    });
  };
  h.addEventListener('input', go); h.addEventListener('change', go);
  $(h, '[data-add-broken]').addEventListener('click', () => { $(h, '[data-broken]').insertAdjacentHTML('beforeend', row('broken', nextBroken++)); go(); });
  $(h, '[data-add-formed]').addEventListener('click', () => { $(h, '[data-formed]').insertAdjacentHTML('beforeend', row('formed', nextFormed++)); go(); });
  h.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-remove]'); if (!btn) return;
    const kind = btn.dataset.remove, box = $(h, `[data-${kind}]`);
    if (!box || box.querySelectorAll(`[data-${kind}-row]`).length <= 1) return; // keep at least one row
    btn.closest(`[data-${kind}-row]`).remove(); go();
  });
  wirePresets(h, presets); go();
}

function enthalpyf(h) {
  form(h, {
    fields: [f('eq', 'Balanced equation', 'CH4(g) + 2O2(g) -> CO2(g) + 2H2O(l)', { type: 'text', wide: true }), f('extra', 'Extra ΔHf° values, like X(g)=-100', '', { type: 'text', wide: true })],
    note: 'ΔH° = ΣnΔHf°(products) − ΣmΔHf°(reactants). Elements in standard states have ΔHf° = 0.',
    run: ({ raw }) => {
      const ov = {}; String(raw.extra).split(',').forEach((p) => { const m = p.trim().match(/^(.+?)\s*=\s*(-?[\d.]+)$/); if (m) ov[m[1].replace(/\s/g, '')] = Number(m[2]); });
      const r = reactionEnthalpy(raw.eq, ov); if (!r.ok && !r.terms) return warn(r.error);
      const kj = (x) => String(+x.toFixed(2)).replace('-', '\u2212');
      const rows = r.terms.map((t) => [pretty(t.species), t.side, t.coef, t.hf === undefined ? '?' : kj(t.hf), t.hf === undefined ? '?' : kj(t.coef * t.hf)]);
      if (!r.ok) return table(['Substance', 'Side', 'n', 'ΔHf° (kJ/mol)', 'n × ΔHf°'], rows) + warn(r.error);
      return worksheet({
        given: r.terms.map((t) => [`${t.side} ${pretty(t.species)}`, `n=${t.coef}, ΔHf°=${kj(t.hf)} kJ/mol`]),
        required: 'standard reaction enthalpy ΔH° in kJ',
        formula: ['ΔH° = ΣnΔHf°(products) − ΣmΔHf°(reactants)'],
        steps: [`Step 1: multiply each ΔHf° by its coefficient (table above)`, `Step 2: Σ products = ${kj(r.products)} kJ; Σ reactants = ${kj(r.reactants)} kJ`, `Step 3: ΔH° = (${kj(r.products)}) − (${kj(r.reactants)}) = ${kj(r.dH)} kJ (3 sf)`],
        answer: `ΔH° = ${kj(r.dH)} kJ`,
        meaning: r.dH < 0 ? 'Exothermic: products are lower in enthalpy.' : 'Endothermic: products are higher in enthalpy.',
        tip: CLASS_TIPS.formation,
      });
    },
  });
}

const fmtCoef = (c) => { if (Math.abs(c - Math.round(c)) < 1e-9) return Math.round(c) === 1 ? '' : String(Math.round(c)); for (const d of [2, 3, 4]) if (Math.abs(c * d - Math.round(c * d)) < 1e-9) return `${Math.round(c * d)}/${d}`; return String(+c.toFixed(3)); };
const transform = (text, k) => { const eq = parseEq(text), arr = eq.reversible ? '⇌' : '→', side = (l) => l.map((x) => `${fmtCoef(x.coef * Math.abs(k))}${x.species}`).join(' + '); return k < 0 ? `${side(eq.right)} ${arr} ${side(eq.left)}` : `${side(eq.left)} ${arr} ${side(eq.right)}`; };
const pretty = (t) => t.replace(/([A-Za-z)])(\d+)/g, '$1<sub>$2</sub>');
const HESS_EX = { co: ['C(s) + 1/2O2(g) -> CO(g)', [['C(s) + O2(g) -> CO2(g)', '-393.5'], ['CO(g) + 1/2O2(g) -> CO2(g)', '-283.0'], ['', '']]], no2: ['N2(g) + 2O2(g) -> 2NO2(g)', [['N2(g) + O2(g) -> 2NO(g)', '180.6'], ['2NO(g) + O2(g) -> 2NO2(g)', '-114.2'], ['', '']]], dia: ['C(graphite) -> C(diamond)', [['C(graphite) + O2(g) -> CO2(g)', '-393.5'], ['C(diamond) + O2(g) -> CO2(g)', '-395.4'], ['', '']]] };
function hessTool(h) {
  h.innerHTML = `<div class="wd-body">${field('Example', '<select data-ex><option value="">Choose an example</option><option value="co">C → CO from two combustions</option><option value="no2">N₂ + O₂ → NO₂</option><option value="dia">graphite → diamond</option></select>')}
    ${field('Target reaction', '<input type="text" data-t autocomplete="off" spellcheck="false">', true)}
    <p class="wd-label">Given reactions and ΔH (kJ)</p><div data-rows></div><button type="button" class="btn btn-ghost btn-sm" data-add>Add another reaction</button>
    <p class="wd-hint">Write equations like C(s) + O2(g) -> CO2(g) with a space on each side of every +.</p><div class="wd-out-col" role="status" aria-live="polite"></div></div>`;
  const rows = $(h, '[data-rows]'), out = $(h, '.wd-out-col');
  const addRow = (eq = '', dh = '') => { const d = document.createElement('div'); d.className = 'wd-hrow'; d.innerHTML = `<input type="text" data-e value="${eq}" aria-label="Given reaction" autocomplete="off" spellcheck="false"><input type="text" inputmode="decimal" data-d value="${dh}" aria-label="ΔH in kJ" autocomplete="off">`; rows.append(d); };
  const load = (k) => { const [t, g] = HESS_EX[k]; $(h, '[data-t]').value = t; rows.innerHTML = ''; g.forEach(([e, d]) => addRow(e, d)); go(); };
  const go = () => {
    const target = $(h, '[data-t]').value, givens = [...rows.children].map((r) => ({ text: $(r, '[data-e]').value, dH: Number($(r, '[data-d]').value.replace(',', '.')), raw: $(r, '[data-d]').value })).filter((g) => g.text.trim());
    if (!target.trim() || !givens.length) { out.innerHTML = '<p>Enter the target and the given reactions.</p>'; return; }
    if (givens.some((g) => !Number.isFinite(g.dH) || !g.raw.trim())) { out.innerHTML = warn('Give a number for every ΔH.'); return; }
    const r = hess(target, givens); if (!r.ok) { out.innerHTML = warn(r.error); return; }
    const n = nsf({ a: givens.map((g) => g.raw).join(' ') && givens[0].raw }, ['a'], 4);
    const used = givens.map((g, i) => ({ ...g, m: r.mult[i] })).filter((g) => g.m !== 0);
    out.innerHTML = worksheet({
      given: givens.map((g, i) => [`Given ${i + 1}`, `${pretty(g.text)}, ΔH = ${g.raw} kJ`]),
      required: 'ΔH for the target reaction, in kJ',
      formula: ['ΔH_rxn = Σ ΔH_steps', 'Reverse a step → change sign; multiply by k → multiply ΔH by k'],
      steps: [
        ...used.map((g) => {
          const action = g.m === 1 ? 'Keep' : g.m === -1 ? 'Reverse' : g.m < 0 ? `Reverse and ×${fmtCoef(Math.abs(g.m))}` : `Multiply by ${fmtCoef(g.m)}`;
          return `${action}: ${pretty(g.text)} → ΔH = ${S(g.m * g.dH, n)} kJ`;
        }),
        `Add the steps: intermediates cancel, leaving ${pretty(transform(target, 1))}`,
        `Sum: ${used.map((g) => S(g.m * g.dH, n)).join(' + ').replace(/\+ -/g, '\u2212 ')} = ${S(r.dH, n)} kJ`,
      ],
      answer: `ΔH = ${S(r.dH, n)} kJ (${r.dH < 0 ? 'exothermic' : 'endothermic'})`,
      meaning: r.dH < 0 ? 'Exothermic: the combined steps release heat overall.' : 'Endothermic: the combined steps absorb heat overall.',
      tip: CLASS_TIPS.hess,
    });
  };
  $(h, '[data-ex]').addEventListener('change', (e) => { if (e.target.value) load(e.target.value); });
  $(h, '[data-add]').addEventListener('click', () => addRow());
  h.oninput = go; h.onchange = go; load('co');
}

function gibbsTool(h) {
  form(h, {
    fields: [f('dH', 'ΔH (kJ)', '-92.2'), f('dS', 'ΔS (J/K)', '-198.7'), f('T', 'Temperature T (K)', '298')],
    note: 'ΔG = ΔH − TΔS with ΔS converted from J/K to kJ/K. T = ΔH/ΔS at the crossover.',
    run: ({ raw, num }) => {
      const dH = num('dH'), dS = num('dS'), T = num('T');
      if ([dH, dS, T].some((x) => x === null || Number.isNaN(x))) return warn('Enter ΔH, ΔS and T.');
      const g = gibbs({ dH, dS, T }), sf = nsf(raw, ['dH', 'dS']), K = KfromDG(g.dG, T);
      const regimes = [
        ['ΔH < 0, ΔS > 0', 'Spontaneous at every T'], ['ΔH > 0, ΔS < 0', 'Not spontaneous at any T'],
        ['ΔH < 0, ΔS < 0', 'Spontaneous at low T'], ['ΔH > 0, ΔS > 0', 'Spontaneous at high T'],
      ];
      return worksheet({
        given: [['ΔH', `${raw.dH} kJ`], ['ΔS', `${raw.dS} J/K`], ['T', `${raw.T} K`]],
        required: 'ΔG in kJ, spontaneity, crossover temperature and K',
        formula: ['ΔG = ΔH − TΔS', 'Convert: ΔS(kJ/K) = ΔS(J/K) ÷ 1000', 'Crossover: T = ΔH ÷ ΔS'],
        steps: [`Auxiliary: ΔS = ${raw.dS} J/K ÷ 1000 = ${S(dS / 1000, sf)} kJ/K`, `Substitute: ΔG = (${raw.dH} kJ) − (${raw.T} K)(${S(dS / 1000, sf)} kJ/K) = ${S(g.dG, sf)} kJ`, g.crossover ? `Crossover: T = ${raw.dH} ÷ ${S(dS / 1000, sf)} = ${S(g.crossover, sf)} K` : 'Crossover: none for this sign combination', `K = e^(−ΔG/RT) = ${S(K, sf)} (R = 8.314 J/mol·K)`],
        answer: `ΔG = ${S(g.dG, sf)} kJ — ${g.atEquilibrium ? 'at equilibrium' : g.spontaneous ? 'spontaneous' : 'not spontaneous'}${g.crossover ? `; crossover T = ${S(g.crossover, sf)} K` : ''}`,
        meaning: `${g.kind} Temperature regimes: ${table(['Signs', 'Spontaneity'], regimes)}`,
        tip: CLASS_TIPS.gibbs,
      });
    },
  });
}

/* ---- equilibrium: tools that build a box for each species ---- */
const inKind = (rx, kind) => rx.names.filter((n) => (kind === 'p' ? rx.state[n] === 'g' : rx.state[n] !== 's' && rx.state[n] !== 'l'));
function dynamic(h, { eq, top, extra, boxesLabel, run, kindDefault = 'c', modeList, presets = [] }) {
  h.innerHTML = `<div class="wd-body">${presetBar(presets)}${field('Equation (use <=> and write states)', `<input type="text" value="${eq}" data-eq autocomplete="off" spellcheck="false">`, true)}
    ${field('Constant', `<select data-kind><option value="c"${kindDefault === 'c' ? ' selected' : ''}>Kc (concentrations)</option><option value="p"${kindDefault === 'p' ? ' selected' : ''}>Kp (pressures)</option></select>`)}
    ${modeList ? field('Mode', `<select data-mode>${modeList.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>`) : ''}
    <p class="wd-label" data-lab>${boxesLabel}</p><div class="wd-row" data-boxes></div><div class="wd-row" data-extra></div>
    <div class="wd-out-col" role="status" aria-live="polite"></div></div>`;
  const out = $(h, '.wd-out-col'), boxes = $(h, '[data-boxes]'), ex = $(h, '[data-extra]');
  let sig = '', vals = {}, exVals = {};
  const rxOf = () => reaction($(h, '[data-eq]').value);
  const rebuild = () => {
    const rx = rxOf(), kind = $(h, '[data-kind]').value, mode = $(h, '[data-mode]')?.value;
    if (!rx) { boxes.innerHTML = ''; ex.innerHTML = ''; sig = ''; return null; }
    const names = inKind(rx, kind), s = `${names.join()}|${kind}|${mode}`;
    if (s !== sig) {
      boxes.querySelectorAll('input').forEach((i) => { vals[i.dataset.n] = i.value; }); ex.querySelectorAll('input,select').forEach((i) => { exVals[i.dataset.k] = i.value; });
      boxes.innerHTML = names.map((n) => field(`${sub(n)} (${kind === 'p' ? 'atm' : mode === 'moles' ? 'mol' : 'M'})`, `<input type="text" inputmode="decimal" data-n="${n}" value="${vals[n] ?? (top?.defaults?.[n] ?? '')}" autocomplete="off">`)).join('');
      ex.innerHTML = extra({ rx, kind, mode, names, vals: exVals });
      sig = s;
    }
    return rx;
  };
  const go = () => {
    const rx = rebuild(); if (!rx) { out.innerHTML = warn('Write the reaction like N2(g) + 3H2(g) <=> 2NH3(g).'); return; }
    const kind = $(h, '[data-kind]').value, mode = $(h, '[data-mode]')?.value, amounts = {}, raw = {};
    boxes.querySelectorAll('input').forEach((i) => { const t = i.value.trim(); amounts[i.dataset.n] = t === '' ? null : Number(t); raw[i.dataset.n] = t; });
    const e = {}; ex.querySelectorAll('input,select').forEach((i) => { e[i.dataset.k] = i.value; });
    try { out.innerHTML = run({ rx, kind, mode, amounts, raw, e, expr: expression(rx, kind) }); } catch (err) { out.innerHTML = warn('Check the numbers and the equation.'); }
  };
  h.oninput = go; h.onchange = go; go(); wirePresets(h, presets);
}

function kq(h) {
  const presets = [
    ['hi', 'H₂ + I₂ ⇌ 2HI, moles in 2.00 L (Kc = 8.0)', { eq: 'H2(g) + I2(g) <=> 2HI(g)', mode: 'moles', kind: 'c', H2: '0.200', I2: '0.200', HI: '0.566', V: '2.00' }],
    ['n2o4', 'N₂O₄ ⇌ 2NO₂, Kc = 0.50 at 298 K → Kp = 12.2', { eq: 'N2O4(g) <=> 2NO2(g)', mode: 'conv', kind: 'c', K: '0.50', T: '298', dir: 'kc2kp' }],
    ['nh3', 'N₂ + 3H₂ ⇌ 2NH₃, Kp = 0.020 at 500 K → Kc = 33.7', { eq: 'N2(g) + 3H2(g) <=> 2NH3(g)', mode: 'conv', kind: 'p', K: '0.020', T: '500', dir: 'kp2kc' }],
  ];
  dynamic(h, {
    eq: 'N2(g) + 3H2(g) <=> 2NH3(g)', boxesLabel: 'Amounts of each substance (leave out solids/liquids)',
    modeList: [['K', 'Find K from equilibrium amounts'], ['moles', 'Use moles + container V'], ['Q', 'Compare Q with K'], ['conv', 'Convert Kp ↔ Kc']],
    top: { defaults: { N2: '0.50', H2: '0.50', NH3: '0.10' } },
    presets,
    extra: ({ mode, vals }) => (mode === 'moles' ? field('Container volume V (L)', `<input type="text" inputmode="decimal" data-k="V" value="${vals.V ?? '2.00'}">`) : mode === 'Q' ? field('K (equilibrium constant)', `<input type="text" inputmode="decimal" data-k="K" value="${vals.K ?? '0.50'}">`) : mode === 'conv' ? field('Known K', `<input type="text" inputmode="decimal" data-k="K" value="${vals.K ?? '0.0500'}">`) + field('Temperature (K)', `<input type="text" inputmode="decimal" data-k="T" value="${vals.T ?? '700'}">`) + field('Convert', `<select data-k="dir"><option value="kc2kp">Kc → Kp</option><option value="kp2kc">Kp → Kc</option></select>`) : ''),
    run: ({ rx, kind, mode, amounts, raw, e, expr }) => {
      const dn = gasMoles(rx);
      if (mode === 'conv') {
        const K = Number(e.K), T = Number(e.T);
        if (!(K > 0) || !(T > 0)) return warn('Give positive K and T in kelvin.');
        const r = e.dir === 'kc2kp' ? KpFromKc(K, T, dn) : KcFromKp(K, T, dn);
        return worksheet({
          given: [['K', `${e.K}`], ['T', `${e.T} K`], ['Δn', `${dn} (gas products − reactants)`], ['R', '0.08206 L·atm/(mol·K)']],
          required: e.dir === 'kc2kp' ? 'Kp' : 'Kc',
          formula: ['Kp = Kc(RT)^Δn', 'Kc = Kp ÷ (RT)^Δn', 'Δn = Σn(gas products) − Σn(gas reactants)'],
          steps: [`Auxiliary: Δn = ${dn}; RT = 0.08206 × ${e.T} = ${S(0.08206 * T, 4)} L·atm/mol`, `Substitute: ${e.dir === 'kc2kp' ? `Kp = ${e.K}(${S(0.08206 * T, 4)})^${dn}` : `Kc = ${e.K} ÷ (${S(0.08206 * T, 4)})^${dn}`}`, `Result: ${S(r, 3)} (3 sf)`],
          answer: `${e.dir === 'kc2kp' ? 'Kp' : 'Kc'} = ${S(r, 3)}`,
          meaning: r > 1 ? 'Equilibrium favors products (K > 1).' : 'Equilibrium favors reactants (K < 1).',
          tip: CLASS_TIPS.equilibrium,
        });
      }
      const names = inKind(rx, kind);
      if (mode === 'moles') {
        const V = Number(e.V); if (!(V > 0)) return warn('Volume must be positive.');
        if (kind === 'p') return warn('Moles + V gives molarity; choose Kc, not Kp.');
        const missing = names.filter((n) => amounts[n] === null || Number.isNaN(amounts[n]) || amounts[n] < 0);
        if (missing.length) return warn(`Enter moles for ${missing.map(sub).join(', ')}.`);
        const molar = Object.fromEntries(names.map((n) => [n, molarity(amounts[n], V)])), K = quotient(rx, molar, 'c');
        return worksheet({
          given: names.map((n) => [`n(${sub(n)})`, `${raw[n]} mol`]).concat([['V', `${e.V} L`]]),
          required: 'Kc from equilibrium moles and container volume',
          formula: ['M = n ÷ V (mol/L)', `Kc = ${expr.html.replace('K<sub>c</sub> = ', '')}`],
          steps: [`Auxiliary: ${names.map((n) => `[${n}] = ${raw[n]} mol ÷ ${e.V} L = ${S(molar[n], 4)} M`).join('; ')}`, `Substitute: Kc = ${expr.html.replace('K<sub>c</sub> = ', '')} = ${S(K, 4)}`, `Round: ${S(K, 3)} (3 sf)`],
          answer: `Kc = ${S(K, 3)}`,
          meaning: K > 1 ? 'Kc > 1: equilibrium favors products.' : 'Kc < 1: equilibrium favors reactants.',
          tip: CLASS_TIPS.equilibrium,
        });
      }
      const missing = names.filter((n) => amounts[n] === null || Number.isNaN(amounts[n]) || amounts[n] < 0);
      if (missing.length) return warn(`Enter a number for ${missing.map(sub).join(', ')}.`);
      const Q = quotient(rx, amounts, kind), sf = nsf(raw, names.filter((n) => raw[n]));
      if (!Number.isFinite(Q)) return warn('Q cannot be calculated: a reactant amount is zero.');
      let meaning = `Q = ${S(Q, sf)}`, answer = mode === 'K' ? `${mode === 'K' ? `K${kind}` : 'Q'} = ${S(Q, sf)}` : `Q = ${S(Q, sf)}`;
      if (mode === 'Q') {
        const K = Number(e.K); if (!(K > 0)) return warn('Give K as a positive number.');
        const shift = Q < K * 0.9999 ? 'right (products form)' : Q > K * 1.0001 ? 'left (reactants form)' : 'no net change';
        answer = `Q = ${S(Q, sf)} ${Q < K ? '<' : Q > K ? '>' : '='} K = ${e.K}; shifts ${shift}`;
        meaning = `Q ${Q < K ? '<' : Q > K ? '>' : '='} K, so the reaction proceeds ${shift} until Q = K.`;
      }
      return worksheet({
        given: names.map((n) => [`${n} (${kind === 'p' ? 'atm' : 'M'})`, `${raw[n]}`]).concat(dn ? [['Δn', `${dn}`]] : []),
        required: mode === 'K' ? `K${kind}` : 'Q and the direction of shift',
        formula: [`K = ${expr.html.replace(/K<sub>[cp]<\/sub> = /, '')}`, 'Δn = Σn(gas products) − Σn(gas reactants)'],
        steps: [`Auxiliary: Δn = ${dn} (pure solids and liquids omitted)`, `Substitute: ${sym(mode, kind)} = ${expr.html.replace(/K<sub>[cp]<\/sub> = /, '')} = ${S(Q, sf)}`, `Compare: ${mode === 'Q' ? `Q ${Q < Number(e.K) ? '<' : Q > Number(e.K) ? '>' : '='} K = ${e.K}` : `K = ${S(Q, sf)}`}`],
        answer, meaning, tip: CLASS_TIPS.equilibrium,
      });
    },
  });
}
const sym = (mode, kind) => (mode === 'K' ? `K<sub>${kind}</sub>` : 'Q');

function lechat(h) { /* retained for the simulation; see simWidgets.js for the visual Le Chatelier widget */ }

/* ---- consolidated Module 3 calculators (4 tool IDs) ---- */
function heatWorkbench(h) {
  tabs(h, [
    ['q', 'Heat (q = mcΔT & q = CΔT)', heatTool],
    ['calorimetry', 'Calorimetry (q_rxn = −q_soln)', calorimetry],
    ['work', 'First Law & PV Work', workTool],
    ['curve', 'Water Heating Curve', heatcurve],
  ], 'Heat & calorimetry modes');
}

function enthalpyWorkbench(h) {
  tabs(h, [
    ['bond', 'Bond Energies', bondTool],
    ['formation', 'Formation Enthalpies', enthalpyf],
    ['hess', 'Hess’s Law Step Combiner', hessTool],
  ], 'Reaction enthalpy modes');
}

// Calculator 04 is a single clean view — no unused tab bar.
function equilibriumWorkbench(h) { kq(h); }

/* ======================= MODULE 8: electrochemistry ======================= */

function oxnum(h) {
  form(h, {
    fields: [f('s', 'Species, separated by commas', 'MnO4-, Cr2O7 2-, H2O2, Fe3O4, NH4+, S2O3 2-', { type: 'text', wide: true })],
    note: 'Write charges like Fe3+, MnO4- or Cr2O7 2-. Rules used: elements are 0; O is \u22122 (peroxides \u22121); H is +1 (hydrides \u22121); group 1 is +1, group 2 is +2, F is \u22121; the numbers add up to the charge.',
    run: ({ raw }) => {
      const items = raw.s.split(',').map((x) => x.trim()).filter(Boolean), rows = [];
      for (const t of items) {
        const p = parseIon(t); if (!p) { rows.push([escape(t), warn('not understood'), '']); continue; }
        const on = oxidationNumbers(p);
        if (!on) { rows.push([sp(t), '<span class="wd-warn">cannot be decided automatically (write the ions separately)</span>', '']); continue; }
        const fmtN = (x) => (Number.isInteger(x) ? (x > 0 ? `+${x}` : x < 0 ? `\u2212${-x}` : '0') : `${x > 0 ? '+' : '\u2212'}${Math.abs(x).toFixed(2)} (average)`);
        rows.push([sp(t), Object.keys(p.counts).map((el) => `${el}: <strong>${fmtN(on[el])}</strong>`).join(', '), p.charge ? `charge ${p.charge > 0 ? '+' : '\u2212'}${Math.abs(p.charge)}` : 'neutral']);
      }
      return table(['Species', 'Oxidation numbers', ''], rows) + '<p class="wd-hint">An increase in oxidation number means oxidation (loss of electrons); a decrease means reduction (gain).</p>';
    },
  });
}
function escape(t) { return t.replace(/[<>&]/g, ''); }

function redoxbal(h) {
  const EX = [['MnO4- + Fe2+ -> Mn2+ + Fe3+', 'acidic'], ['Cr2O7 2- + I- -> Cr3+ + I2', 'acidic'], ['Cu + NO3- -> Cu2+ + NO', 'acidic'], ['MnO4- + I- -> MnO2 + I2', 'basic'], ['Cl2 -> Cl- + ClO-', 'basic'], ['MnO4- + C2O4 2- -> Mn2+ + CO2', 'acidic']];
  form(h, {
    top: field('Example', `<select data-ex><option value="">Choose an example</option>${EX.map(([e, m], i) => `<option value="${i}">${e.replace('->', '\u2192')} (${m})</option>`).join('')}</select>`),
    fields: [f('eq', 'Unbalanced equation (net ionic, a space on each side of every +)', EX[0][0], { type: 'text', wide: true }), f('med', 'Solution is', 'acidic', { type: 'select', options: [['acidic', 'Acidic'], ['basic', 'Basic']] })],
    note: 'Half-reaction method. Include only the species that change (spectator ions are left out) and do not add H\u2082O, H\u207a or OH\u207b: the tool adds them. Works when one species is oxidized and one is reduced.',
    run: ({ raw }) => {
      const r = balanceRedox(raw.eq, raw.med); if (!r.ok) return warn(r.error);
      const side = (list) => list.map((x) => `${x.coef > 1 ? x.coef : ''}${ion(x.sp.formula, x.sp.charge)}`).join(' + ');
      const half = (hf) => { const e = `${hf.e > 1 ? hf.e : ''}e\u207b`; return hf.kind === 'reduction' ? `${side(hf.left)} + ${e} \u2192 ${side(hf.right)}` : `${side(hf.left)} \u2192 ${side(hf.right)} + ${e}`; };
      const ch = (c) => `${c.e}: ${c.r.label.replace(/(\d+)/g, '$1')}`;
      void ch;
      const s = r.steps, on = (c) => { const e = c.e, a = r.on[c.r.label][e], b = r.on[c.p.label][e], f2 = (x) => (Number.isInteger(x) ? (x > 0 ? `+${x}` : x < 0 ? `\u2212${-x}` : '0') : x.toFixed(2)); return `${e} goes from ${f2(a)} to ${f2(b)}`; };
      return `<p class="wd-label">Balanced equation (${r.medium})</p><p class="wd-big">${side(r.left)} \u2192 ${side(r.right)}</p>
        <ol class="wd-steps"><li><strong>Oxidation numbers:</strong> ${on(r.oxidized)} (oxidized, loses electrons); ${on(r.reduced)} (reduced, gains electrons).</li>
        <li><strong>Oxidation half-reaction</strong> (balance atoms other than O and H, then O with H\u2082O, then H with H\u207a, then charge with e\u207b): ${half(s.ox)}</li>
        <li><strong>Reduction half-reaction:</strong> ${half(s.red)}</li>
        <li><strong>Equalize the electrons:</strong> multiply the oxidation half by ${s.mo} and the reduction half by ${s.mr} so that ${s.electrons} electrons are lost and gained.</li>
        <li><strong>Add the halves</strong> and cancel what appears on both sides (the electrons, and some H\u207a and H\u2082O).${r.g > 1 ? ` Divide everything by ${r.g}.` : ''}</li>
        ${r.medium === 'basic' ? `<li><strong>Basic solution:</strong> add ${s.hydroxide || 'the same number of'} OH\u207b to both sides for every H\u207a. Each H\u207a + OH\u207b becomes H\u2082O, and any H\u2082O on both sides cancels.</li>` : ''}
        <li><strong>Check:</strong> the atoms of every element and the total charge are the same on both sides.</li></ol>`;
    },
  });
  $(h, '[data-ex]').addEventListener('change', (e) => { if (e.target.value === '') return; const [eq, m] = EX[+e.target.value]; $(h, '[data-k="eq"]').value = eq; $(h, '[data-k="med"]').value = m; $(h, '[data-k="eq"]').dispatchEvent(new Event('input', { bubbles: true })); });
}

const potOptions = (sel) => POTENTIALS.map((p) => [p.id, `${p.label}  (${p.E >= 0 ? '+' : '\u2212'}${Math.abs(p.E).toFixed(2)} V)`]).map(([v, l]) => `<option value="${v}"${v === sel ? ' selected' : ''}>${l}</option>`).join('');
const halfCellText = (p, side) => { const sp0 = (side === 'ox' ? p.right : p.left).map(([n, c, st]) => ({ n, c, st })); return sp0; };
function cellNotation(c) {
  const hc = (p, anode) => { const red = p.right.find(([, , st]) => st === 's' || st === 'l' || st === 'g'), oxi = p.left.find(([, , st]) => st === 'aq'); const solid = anode ? p.right[0] : p.right[0]; void solid; const ionPart = anode ? p.left.filter(([, , st]) => st === 'aq').map(([n]) => sp(n)).join(', ') : p.left.filter(([, , st]) => st === 'aq').map(([n]) => sp(n)).join(', '); void red; void oxi; return ionPart; };
  const metal = (p) => { const m = p.right.find(([, , st]) => st === 's' || st === 'l'); return m ? `${sub(m[0])}(${m[2]})` : 'Pt(s)'; };
  const aq = (p, rev) => (rev ? p.right : p.left).filter(([, , st]) => st === 'aq' || st === 'g').map(([n]) => `${sp(n)}`).join(', ');
  void hc; void halfCellText;
  return `${metal(c.anode)} | ${[aq(c.anode, false), aq(c.anode, true)].filter(Boolean).join(', ') || '\u2014'} (1 M) || ${aq(c.cathode, false) || '\u2014'} (1 M) | ${metal(c.cathode)}`;
}
const netText = (species) => { const L = species.filter((x) => x.nu < 0), R = species.filter((x) => x.nu > 0); const t = (l) => l.map((x) => `${Math.abs(x.nu) > 1 ? Math.abs(x.nu) : ''}${sp(x.sp)}<small>(${x.st})</small>`).join(' + '); return `${t(L)} \u2192 ${t(R)}`; };

function cellpot(h) {
  form(h, {
    fields: [f('a', 'Half-reaction 1', 'Zn', { type: 'select', options: POTENTIALS.map((p) => [p.id, `${p.label}  (${p.E >= 0 ? '+' : '\u2212'}${Math.abs(p.E).toFixed(2)} V)`]) }), f('b', 'Half-reaction 2', 'Cu', { type: 'select', options: POTENTIALS.map((p) => [p.id, `${p.label}  (${p.E >= 0 ? '+' : '\u2212'}${Math.abs(p.E).toFixed(2)} V)`]) }), f('T', 'Temperature (K)', '298.15')],
    note: 'The half-reaction with the larger (more positive) E\u00b0 is the cathode (reduction). E\u00b0cell = E\u00b0cathode \u2212 E\u00b0anode. \u0394G\u00b0 = \u2212nFE\u00b0 and K = e^(nFE\u00b0/RT), with F = 96 485 C/mol and R = 8.314 J/(mol\u00b7K). Standard conditions: 1 M, 1 atm, 25 \u00b0C.',
    run: ({ raw, num }) => {
      const T = num('T') ?? 298.15, c = cell(raw.a, raw.b, T); if (!c.ok) return warn(c.error);
      return `<dl class="wd-grid"><div><dt>Cathode (reduction)</dt><dd>${c.cathode.label}</dd></div><div><dt>Anode (oxidation)</dt><dd>${c.anode.label.replace(/\u2192/, '\u2190')}</dd></div></dl>
        <p class="wd-label">Overall reaction (${c.n} electrons)</p><p class="wd-big">${netText(c.species)}</p>
        <p>E\u00b0cell = E\u00b0cathode \u2212 E\u00b0anode = ${c.cathode.E.toFixed(2)} \u2212 (${c.anode.E.toFixed(2)}) = <strong class="wd-num">${c.E0.toFixed(2)} V</strong></p>
        <p>\u0394G\u00b0 = \u2212nFE\u00b0 = \u2212(${c.n})(96485)(${c.E0.toFixed(2)}) \u00f7 1000 = <strong>${S(c.dG0, 3)} kJ</strong></p><p>K = e<sup>nFE\u00b0/RT</sup> = <strong>${S(c.K, 3)}</strong></p>
        <p><strong>${c.spontaneous ? 'E\u00b0 is positive: the reaction is spontaneous as a galvanic (voltaic) cell.' : 'E\u00b0 is negative: not spontaneous.'}</strong></p><p class="wd-hint">Cell notation: ${cellNotation(c)}</p>`;
    },
  });
}

function nernstTool(h) {
  h.innerHTML = `<div class="wd-body"><div class="wd-row">${field('Half-reaction 1', `<select data-a>${potOptions('Zn')}</select>`)}${field('Half-reaction 2', `<select data-b>${potOptions('Cu')}</select>`)}${field('Temperature (K)', '<input type="text" inputmode="decimal" value="298.15" data-T>')}</div>
    <p class="wd-label">Concentrations (M) and pressures (atm)</p><div class="wd-row" data-conc></div>
    <p class="wd-hint">E = E\u00b0 \u2212 (RT/nF) ln Q. Solids and liquids are left out of Q. Boxes left empty count as 1.</p><div class="wd-out-col" role="status" aria-live="polite"></div></div>`;
  const out = $(h, '.wd-out-col'), conc = $(h, '[data-conc]'), keep = {};
  let sig = '';
  const go = () => {
    const T = Number($(h, '[data-T]').value) || 298.15, c = cell($(h, '[data-a]').value, $(h, '[data-b]').value, T);
    if (!c.ok) { out.innerHTML = warn(c.error); return; }
    const aq = c.species.filter((x) => x.st === 'aq' || x.st === 'g'), s = aq.map((x) => x.sp).join();
    if (s !== sig) { conc.querySelectorAll('input').forEach((i) => { keep[i.dataset.sp] = i.value; }); conc.innerHTML = aq.map((x) => field(`${sp(x.sp)} (${x.st === 'g' ? 'atm' : 'M'})`, `<input type="text" inputmode="decimal" data-sp="${x.sp}" value="${keep[x.sp] ?? (x.sp === 'Zn2+' ? '0.010' : '1.0')}" autocomplete="off">`)).join(''); sig = s; }
    const amounts = {}; let bad = false; conc.querySelectorAll('input').forEach((i) => { const t = i.value.trim(), v = t === '' ? 1 : Number(t); if (!(v > 0)) bad = true; amounts[i.dataset.sp] = v; });
    if (bad) { out.innerHTML = warn('Concentrations must be positive numbers.'); return; }
    const Q = cellQ(c.species, amounts), E = nernst(c.E0, c.n, Q, T), n = 3;
    out.innerHTML = `<p class="wd-label">Overall reaction (${c.n} electrons)</p><p class="wd-big">${netText(c.species)}</p><p>E\u00b0 = ${c.E0.toFixed(2)} V, n = ${c.n}</p><p>Q = ${S(Q, n)}</p><p>E = ${c.E0.toFixed(2)} \u2212 (${R(T)} \u00d7 ${T}) \u00f7 (${c.n} \u00d7 96485) \u00d7 ln(${S(Q, n)}) = <strong class="wd-num">${S(E, n)} V</strong></p><p>\u0394G = \u2212nFE = <strong>${S((-c.n * 96485 * E) / 1000, n)} kJ</strong></p><p><strong>${E > 1e-6 ? 'The cell is spontaneous as written (E > 0).' : E < -1e-6 ? 'The reverse reaction is spontaneous (E < 0).' : 'The cell is at equilibrium (E = 0): it is a dead battery.'}</strong> ${E > c.E0 ? 'E is larger than E\u00b0 because Q < 1 (more reactant than product).' : E < c.E0 ? 'E is smaller than E\u00b0 because Q > 1 (more product than reactant).' : ''}</p>`;
  };
  h.oninput = go; h.onchange = go; go();
}
const R = () => '8.314';

function electrolysis(h) {
  const T = [['s', 'seconds'], ['min', 'minutes'], ['h', 'hours']];
  form(h, {
    fields: [f('sub', 'Substance deposited or released', 'Cu', { type: 'select', options: ELECTRODE.map((e) => [e.id, e.label]) }), f('I', 'Current I (A)', '2.50'), f('t', 'Time t', '30.0'), f('u', 'Time unit', 'min', { type: 'select', options: T }), f('mass', 'Mass (g)', ''), f('T', 'Gas temperature (K)', '273.15'), f('P', 'Gas pressure (atm)', '1.00')],
    note: 'mass = I \u00d7 t \u00d7 M \u00f7 (n \u00d7 F), with F = 96 485 C/mol and n the electrons per atom or molecule formed. Leave current, time or mass empty to find it. For gases the volume is worked out from the ideal gas law (default: STP).',
    run: ({ raw, num }) => {
      const e = ELECTRODE.find((x) => x.id === raw.sub), mult = { s: 1, min: 60, h: 3600 }[raw.u], I = num('I'), tt = num('t'), mass = num('mass');
      if ([I, tt, mass].some(Number.isNaN)) return warn('Enter numbers only.');
      const r = faraday({ I: I ?? NaN, t: tt === null ? NaN : tt * mult, mass: mass ?? NaN, n: e.n, M: e.M }); if (r.error) return warn(r.error);
      const n = nsf(raw, ['I', 't', 'mass'].filter((k) => raw[k].trim()), 3), tShown = r.t / mult;
      const find = r.unknown === 'mass' ? `${S(r.mass, n)} g` : r.unknown === 'I' ? `${S(r.I, n)} A` : `${S(tShown, n)} ${raw.u} (${S(r.t, n)} s)`;
      const gas = e.gas ? (() => { const Tk = Number(raw.T) || 273.15, P = Number(raw.P) || 1; return `<p>Volume of gas at ${Tk} K and ${P} atm: V = nRT/P = <strong>${S(gasVolume(r.molProduct, Tk, P), n)} L</strong></p>`; })() : '';
      return `<p>Charge Q = I \u00d7 t = ${S(r.I, n)} A \u00d7 ${S(r.t, n)} s = ${S(r.charge, n)} C</p><p>Moles of electrons = Q \u00f7 F = ${S(r.molElectrons, n)} mol</p><p>Moles of product = mol e\u207b \u00f7 ${e.n} = ${S(r.molProduct, n)} mol</p><p>Mass = mol \u00d7 ${e.M} g/mol = ${S(r.mass, n)} g</p>${gas}<p><strong>${r.unknown === 'mass' ? 'Mass' : r.unknown === 'I' ? 'Current needed' : 'Time needed'} = <span class="wd-num">${find}</span></strong></p>`;
    },
  });
}

export const SOLVER_WIDGETS = {
  // Consolidated Module 7 tools (4 calculator IDs).
  heatWorkbench, enthalpyWorkbench, gibbs: gibbsTool, equilibriumWorkbench,
  // Original maths widgets remain registered so lesson-2's inline calorimetry block still mounts.
  // heatq is now the Heat tab of heatWorkbench; calorimetry stays for Module 1 inline lessons.
  calorimetry, heatcurve, hess: hessTool, enthalpyf, kq, lechat,
  // Module 8 electrochemistry.
  oxnum, redoxbal, cellpot, nernst: nernstTool, electrolysis,
};
