// Original ChemLab Electrochemistry calculators — "ballpoint pen on exam paper" worksheets.
// Shared written-solution layout from solverWidgets.js; pure redox maths from chemistry/redox.js.
import { worksheet } from './solverWidgets.js?v=20261130-sim-v24';
import { parseIon, oxidationNumbers, POTENTIALS, potential } from './chemistry/redox.js';
import { F } from './chemistry/electroModels.js?v=20261130-sim-v24';

const $ = (r, s) => r.querySelector(s);
const $$ = (r, s) => [...r.querySelectorAll(s)];
const fmt = (x) => (x > 0 ? `+${x}` : x < 0 ? `-${Math.abs(x)}` : '0');
const fmt2 = (x) => `${x >= 0 ? '+' : '-'}${Math.abs(x).toFixed(2)}`;
const sub = (s) => String(s).replace(/(\d+)/g, '<sub>$1</sub>');
// ASCII model notation -> HTML subscripts/superscripts. iOS-safe: no Unicode superscript glyphs.
function chem(s) {
  return String(s)
    .replace(/([A-Za-z0-9])([+-])(?=\s|$|\)|,|\|)/g, '$1<sup>$2</sup>')
    .replace(/(^|\s)(\d[+-])(?=\s|$|\)|,|\|)/g, '$1<sup>$2</sup>')
    .replace(/([A-Z][a-z]?)(\d+)/g, '$1<sub>$2</sub>');
}
const W = (o) => worksheet(Object.fromEntries(Object.entries(o).map(([k, v]) => [k,
  Array.isArray(v) ? v.map((pair) => Array.isArray(pair) ? pair.map((x) => chem(x)) : chem(pair)) : chem(v)])));
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const lcm = (a, b) => (a * b) / gcd(a, b);

function shell(h, { intro, controls, presets = '', solveLabel = 'Solve on paper' }) {
  h.innerHTML = `<div class="wd-body ws-calc"><p class="wd-hint">${intro}</p>
    <p class="ec-preset-hint">Preset examples (from lecture) — or enter your own values below:</p>
    ${presets}
    <div class="wd-row">${controls}</div>
    <div class="sim-runbar"><button type="button" class="btn btn-primary btn-sm" data-solve>${solveLabel}</button></div>
    <div class="wd-out" role="status" aria-live="polite"></div></div>`;
}
const input = (key, label, value, type = 'number', extra = '') =>
  `<label class="wd-field">${label}<input type="${type}" inputmode="decimal" data-k="${key}" value="${value}" ${extra}></label>`;
const select = (key, label, options) =>
  `<label class="wd-field">${label}<select data-k="${key}">${options.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></label>`;

/* ---------- calc-1: oxidation number finder ---------- */
const OX_PRESETS = [
  ['H2O', 'H2O'], ['CO2', 'CO2'], ['NH3', 'NH3'], ['Fe2O3', 'Fe2O3'],
  ['H2SO4', 'H2SO4'], ['NO3-', 'NO3-'], ['MnO4-', 'MnO4-'], ['Cr2O7 2-', 'Cr2O7 2-'],
  ['H2O2', 'H2O2'], ['OF2', 'OF2'], ['Ca3N2', 'Ca3N2'], ['SF6', 'SF6'],
];
const OX_EQUATION = {
  H2O: ['2(+1) + x = 0', 'x = -2 for O'], CO2: ['x + 2(-2) = 0', 'x = +4 for C'],
  NH3: ['x + 3(+1) = 0', 'x = -3 for N'], Fe2O3: ['2x + 3(-2) = 0', 'x = +3 for Fe'],
  H2SO4: ['2(+1) + x + 4(-2) = 0', 'x = +6 for S'], 'NO3-': ['x + 3(-2) = -1', 'x = +5 for N'],
  'MnO4-': ['x + 4(-2) = -1', 'x = +7 for Mn'], 'Cr2O7 2-': ['2x + 7(-2) = -2', 'x = +6 for Cr'],
  H2O2: ['2(+1) + 2x = 0', 'x = -1 for O (peroxide)'], OF2: ['x + 2(-1) = 0', 'x = +2 for O (OF2)'],
  Ca3N2: ['3(+2) + 2x = 0', 'x = -3 for N'], SF6: ['x + 6(-1) = 0', 'x = +6 for S'],
};
export function oxidationNumberFinder(h) {
  shell(h, {
    intro: 'Assign oxidation numbers with the class rules, then show the algebraic equation exactly as it is written on the exam.',
    presets: `<div class="ws-presets" role="group" aria-label="Class substances">${OX_PRESETS.map(([v, l]) => `<button type="button" class="btn btn-ghost btn-sm" data-ox="${v}">${chem(l)}</button>`).join('')}</div>`,
    controls: select('species', 'Class substance', [['custom', 'Custom species — write counts and charge'], ...OX_PRESETS]) +
      input('counts', 'Atom counts (e.g. Mn1 O4)', 'Mn1 O4', 'text', 'style="grid-column:1/-1"') +
      input('charge', 'Overall charge', '-1'),
    solveLabel: 'Write oxidation numbers',
  });
  const out = $(h, '.wd-out');
  const solve = () => {
    const key = $(h, '[data-k="species"]').value;
    let sp, equation;
    if (key && key !== 'custom') {
      sp = parseIon(key); equation = OX_EQUATION[key];
    } else {
      const raw = $(h, '[data-k="counts"]').value.trim(), counts = {};
      for (const m of raw.matchAll(/([A-Z][a-z]?)(\d*)/g)) if (m[1]) counts[m[1]] = Number(m[2] || 1);
      const charge = Number($(h, '[data-k="charge"]').value) || 0;
      sp = Object.keys(counts).length ? { counts, charge } : null;
      equation = null;
    }
    if (!sp) { out.innerHTML = '<p class="wd-warn">Write a species such as Mn1 O4 with a charge of -1.</p>'; return; }
    const on = oxidationNumbers(sp);
    if (!on) { out.innerHTML = '<p class="wd-warn">These rules cannot decide a unique oxidation number; enter the ions separately.</p>'; return; }
    if (!equation) {
      const els = Object.keys(sp.counts), base = { O: -2, H: 1, F: -1 };
      const unknown = els.find((e) => !(e in base)) || els[0];
      const terms = els.map((e) => e === unknown ? (sp.counts[e] > 1 ? `${sp.counts[e]}x` : 'x') : `${sp.counts[e]}(${fmt(base[e] ?? 0)})`).join(' + ');
      equation = [`${terms} = ${sp.charge}`, `x = ${fmt(on[unknown])} for ${unknown}`];
    }
    const rows = Object.entries(on).map(([e, v]) => `<li>${e}: <strong>${fmt(v)}</strong></li>`).join('');
    out.innerHTML = W({
      given: [['Species', sub(sp.formula || Object.keys(sp.counts).join(''))], ['Overall charge', fmt(sp.charge)]],
      required: 'Oxidation number of every element in the species.',
      formula: ['Free element = 0 · monatomic ion = charge · O = -2 (peroxide -1, OF2 +2) · H = +1 (hydride -1)', 'Algebraic sum of all oxidation numbers = species charge.'],
      steps: [
        `List the counts: ${Object.entries(sp.counts).map(([e, n]) => `${e}${n > 1 ? `<sub>${n}</sub>` : ''}`).join(' + ')}.`,
        `Apply the fixed rules and leave the unknown as x: <strong>${equation[0]}</strong>.`,
        `Solve the algebra: <strong>${equation[1]}</strong>.`,
        `Check the sum: ${Object.entries(on).map(([e, v]) => `${sp.counts[e]}(${fmt(v)})`).join(' + ')} = ${fmt(sp.charge)}.`,
      ],
      answer: Object.entries(on).map(([e, v]) => `${e} = ${fmt(v)}`).join(', '),
      meaning: 'An increase means oxidation (loss of electrons); a decrease means reduction (gain).',
      tip: 'Write the equation first, then solve for x. In MnO4-: x + 4(-2) = -1, so x = +7.',
    });
  };
  $$(h, '[data-ox]').forEach((b) => b.addEventListener('click', () => {
    $(h, '[data-k="species"]').value = b.dataset.ox;
    const sp = parseIon(b.dataset.ox);
    $(h, '[data-k="counts"]').value = Object.entries(sp.counts).map(([e, n]) => `${e}${n}`).join(' ');
    $(h, '[data-k="charge"]').value = String(sp.charge);
    solve();
  }));
  $(h, '[data-solve]').addEventListener('click', solve);
  $(h, '[data-k="species"]').addEventListener('change', () => {
    const v = $(h, '[data-k="species"]').value; if (v === 'custom') return;
    const sp = parseIon(v); if (!sp) return;
    $(h, '[data-k="counts"]').value = Object.entries(sp.counts).map(([e, n]) => `${e}${n}`).join(' ');
    $(h, '[data-k="charge"]').value = String(sp.charge);
  });
  solve();
}

/* ---------- calc-2: standard cell potential ---------- */
const CLASS_POTS = [['Ag', 'Ag+ + e- -> Ag', 0.80, 1], ['Cu', 'Cu2+ + 2e- -> Cu', 0.34, 2],
  ['H', '2H+ + 2e- -> H2', 0.00, 2], ['Fe', 'Fe2+ + 2e- -> Fe', -0.44, 2],
  ['Zn', 'Zn2+ + 2e- -> Zn', -0.76, 2], ['Al', 'Al3+ + 3e- -> Al', -1.66, 3]];
export function cellPotentialWorksheet(h) {
  shell(h, {
    intro: 'E°cell = E°cathode - E°anode. The more positive reduction potential is the cathode. E° is intensive — never multiply it when balancing electrons.',
    presets: `<div class="ws-presets" role="group" aria-label="Class cells">${[['zncu', 'Zn / Cu'], ['fecu', 'Fe / Cu'], ['alcu', 'Al / Cu'], ['cuag', 'Cu / Ag']].map(([v, l]) => `<button type="button" class="btn btn-ghost btn-sm" data-cp="${v}">${l}</button>`).join('')}</div>`,
    controls: `<label class="wd-field ec-custom-toggle"><span>Custom E° values (any half-cells)</span><input type="checkbox" data-k="custom"></label>` +
      select('cathode', 'Cathode (reduction)', CLASS_POTS.map(([id, l, E]) => [id, `${l} (${fmt(E)} V)`])) +
      select('anode', 'Anode (oxidation)', CLASS_POTS.map(([id, l, E]) => [id, `${l} (${fmt(E)} V)`])) +
      `<div class="ec-custom" data-custom hidden style="grid-column:1/-1">` +
        input('ecustom', 'Custom E° cathode (V)', '0.80') +
        input('eacustom', 'Custom E° anode (V)', '0.34') +
        input('ncustom', 'Electrons transferred n', '2') +
      `</div>`,
    solveLabel: 'Write cell potential',
  });
  const out = $(h, '.wd-out');
  const customOn = () => $(h, '[data-k="custom"]').checked;
  const solve = () => {
    let cLabel, aLabel, oxLabel, E, n, cE, aE, cN, aN;
    if (customOn()) {
      cE = Number($(h, '[data-k="ecustom"]').value);
      aE = Number($(h, '[data-k="eacustom"]').value);
      n = Math.max(1, Math.round(Number($(h, '[data-k="ncustom"]').value) || 2));
      if (!Number.isFinite(cE) || !Number.isFinite(aE)) { out.innerHTML = '<p class="wd-warn">Enter numeric E° values for both half-cells.</p>'; return; }
      E = cE - aE; cN = n; aN = n;
      cLabel = `Custom cathode reduction (E° = ${fmt2(cE)} V)`;
      aLabel = `Custom anode reduction (E° = ${fmt2(aE)} V)`;
      oxLabel = 'Custom anode oxidation (the reverse of its tabulated reduction)';
    } else {
      const cId = $(h, '[data-k="cathode"]').value, aId = $(h, '[data-k="anode"]').value;
      if (cId === aId) { out.innerHTML = '<p class="wd-warn">Pick two different half-cells, or enable custom E° values.</p>'; return; }
      const c = potential(cId), a = potential(aId);
      cE = c.E; aE = a.E; E = c.E - a.E; n = lcm(c.n, a.n); cN = c.n; aN = a.n;
      cLabel = c.label; aLabel = a.label; oxLabel = a.label.replace('->', '<-');
    }
    out.innerHTML = W({
      given: [['E° cathode', `${fmt2(cE)} V (${cLabel})`], ['E° anode', `${fmt2(aE)} V (${aLabel})`]],
      required: 'E°cell, the electron count n and the spontaneity call.',
      formula: ['E°cell = E°cathode - E°anode', 'n = LCM(e- lost, e- gained); for custom values n is the electrons given in the problem.'],
      steps: [
        `Reduction at cathode: ${cLabel}.`,
        `Oxidation at anode: ${oxLabel}.`,
        `Electrons: LCM(${cN}, ${aN}) = ${n}; multiply halves by ${n / cN} and ${n / aN}. E° is <strong>not</strong> multiplied.`,
        `E°cell = ${fmt2(cE)} - (${fmt2(aE)}) = <strong>${fmt2(E)} V</strong>.`,
      ],
      answer: `${fmt2(E)} V · n = ${n} · ${E > 0 ? 'spontaneous galvanic cell' : 'nonspontaneous as written'}`,
      meaning: 'A more positive E°red takes electrons and becomes the cathode.',
      tip: 'Scale the half-reactions to find n, but leave each E° value untouched — voltage is intensive (J/C), not extensive.',
    });
  };
  const pairs = { zncu: ['Cu', 'Zn'], fecu: ['Cu', 'Fe'], alcu: ['Cu', 'Al'], cuag: ['Ag', 'Cu'] };
  const syncMode = () => {
    const on = customOn();
    $(h, '[data-custom]').hidden = !on;
    $$(h, 'select').forEach((s) => { s.disabled = on; });
  };
  $(h, '[data-k="custom"]').addEventListener('change', () => { syncMode(); solve(); });
  ['ecustom', 'eacustom', 'ncustom'].forEach((k) => $(h, `[data-k="${k}"]`).addEventListener('input', () => { if (customOn()) solve(); }));
  $$(h, '[data-cp]').forEach((b) => b.addEventListener('click', () => {
    const [c, a] = pairs[b.dataset.cp];
    $(h, '[data-k="custom"]').checked = false; syncMode();
    $(h, '[data-k="cathode"]').value = c; $(h, '[data-k="anode"]').value = a; solve();
  }));
  $$(h, 'select').forEach((s) => s.addEventListener('change', () => { if (!customOn()) solve(); }));
  syncMode(); solve();
}

/* ---------- calc-3: cell free energy ---------- */
const DG_PRESETS = [
  ['zncu', 'Zn/Cu · n=2, +1.10 V', 2, 1.10],
  ['fecu', 'Fe/Cu · n=2, +0.78 V', 2, 0.78],
  ['alcu', 'Al/Cu · n=6, +2.00 V', 6, 2.00],
];
export function cellFreeEnergyWorksheet(h) {
  shell(h, {
    intro: 'ΔG° = -nFE°cell with F = 96,485 C/mol. One volt is one joule per coulomb, so C × V = J; divide by 1000 for kJ/mol.',
    presets: `<div class="ws-presets" role="group" aria-label="Class cells">${DG_PRESETS.map(([id, l]) => `<button type="button" class="btn btn-ghost btn-sm" data-dg="${id}">${l}</button>`).join('')}</div>`,
    controls: input('n', 'Electrons transferred n', '2') + input('E', 'E°cell (V)', '1.10'),
    solveLabel: 'Write free energy',
  });
  const out = $(h, '.wd-out');
  const solve = () => {
    const n = Number($(h, '[data-k="n"]').value), E = Number($(h, '[data-k="E"]').value);
    if (!(n > 0) || !Number.isFinite(E)) { out.innerHTML = '<p class="wd-warn">Enter a positive electron count and a numeric voltage.</p>'; return; }
    const joules = -n * F * E, kj = joules / 1000;
    out.innerHTML = W({
      given: [['n', `${n} mol e- per mol reaction`], ['E°cell', `${fmt(E)} V (= ${fmt(E)} J/C)`], ['F', '96,485 C/mol']],
      required: 'ΔG° in kJ/mol and the spontaneity call.',
      formula: ['ΔG° = -n F E°cell', '1 V = 1 J/C, so (mol e-)(C/mol)(J/C) = J/mol; divide by 1000 -> kJ/mol.'],
      steps: [
        `Substitute: ΔG° = -(${n})(96,485 C/mol)(${fmt(E)} J/C).`,
        `Unit cancellation: C·V = J, so the product is ${Math.abs(joules).toLocaleString(undefined, { maximumFractionDigits: 0 })} J/mol before the sign.`,
        `Apply the minus sign: ΔG° = ${joules.toLocaleString(undefined, { maximumFractionDigits: 2 })} J/mol.`,
        `Convert: ΔG° = ${kj.toLocaleString(undefined, { maximumFractionDigits: 2 })} kJ/mol.`,
      ],
      answer: `ΔG° = ${kj.toLocaleString(undefined, { maximumFractionDigits: 2 })} kJ/mol · ${E > 0 ? 'spontaneous (E° > 0, ΔG° < 0)' : E < 0 ? 'nonspontaneous as written' : 'at equilibrium'}`,
      meaning: 'Positive E°cell and negative ΔG° mean the forward reaction is spontaneous.',
      tip: 'Keep F = 96,485 C/mol exact. Write the C·V = J cancellation before dividing by 1000.',
    });
  };
  const byId = Object.fromEntries(DG_PRESETS.map(([id, , n, E]) => [id, [n, E]]));
  $$(h, '[data-dg]').forEach((b) => b.addEventListener('click', () => {
    const [n, E] = byId[b.dataset.dg];
    $(h, '[data-k="n"]').value = String(n); $(h, '[data-k="E"]').value = String(E); solve();
  }));
  $(h, '[data-k="n"]').addEventListener('input', solve);
  $(h, '[data-k="E"]').addEventListener('input', solve);
  solve();
}
