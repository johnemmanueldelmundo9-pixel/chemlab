// Thermochemistry Lab UI — one workbench, nine methods. All maths in chemistry/thermoEngine.js.
import {
  SPECIFIC_HEAT, SOLUTION, COMBUSTION, THERMO, BOND, HESS_PRESETS, BOMB,
  coffeeCup, reactionCalorimetry, predictReactionTemperature, bombCalorimeter,
  calibrateBomb, predictBenzoicDT, heatingCurve, energyProfile, formationEnthalpy,
  bondEnthalpy, spontaneity, gibbsFromTable, solveHessPreset,
} from './chemistry/thermoEngine.js';
import { CALORIMETER_SVG, BOMB_SVG, energyProfileMarkup, heatingCurveMarkup } from '../assets/calorimetryLabAssets.js';
import { reaction as parseReaction, quotient, leChatelier } from './chemistry/equilibrium.js';
import { markDone } from './progress.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const $ = (s, r) => r.querySelector(s);
const $$ = (s, r) => [...r.querySelectorAll(s)];
const MODULE_ID = 'thermo-equilibrium';

const paired = (k, label, value, min, max, step, unit) => `
  <label class="lab-field">${esc(label)}
    <span class="lab-pair"><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${value}">
    <input type="text" inputmode="decimal" data-num="${k}" value="${value}" aria-label="${esc(label)} value"></span><small>${esc(unit)}</small></label>`;
const field = (k, label, value, unit) => `<label class="lab-field">${esc(label)}<input type="text" inputmode="decimal" data-num="${k}" value="${value}"><small>${esc(unit)}</small></label>`;
const pick = (k, label, options, chosen) => `<label class="lab-field">${esc(label)}<select data-sel="${k}">${options.map(([v, t]) => `<option value="${esc(v)}"${v === chosen ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const read = (key, label) => `<div><dt>${esc(label)}</dt><dd data-r="${key}">—</dd></div>`;
const work = (rows) => `<details class="lab-work"><summary>Show the Work</summary><ol>${rows.map((r) => `<li>${esc(r)}</li>`).join('')}</ol></details>`;
const check = (question, options, answer, why) => `<div class="lab-check" data-answer="${answer}"><p><strong>Quick check.</strong> ${esc(question)}</p><div class="lab-options">${options.map((o, i) => `<button type="button" data-ans="${i}">${esc(o)}</button>`).join('')}</div><p class="lab-feedback" role="status" aria-live="polite" hidden>${esc(why)}</p></div>`;
const val = (host, k) => Number($(`[data-num="${k}"]`, host)?.value);
const sel = (host, k) => $(`[data-sel="${k}"]`, host)?.value;
const color = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * Math.max(0, Math.min(1, t)))).join(',')})`;
const waterColor = (T) => color([186, 230, 253], [252, 165, 165], (T + 10) / 110);

const MODES = [
  ['coffee', 'Coffee Cup Calorimetry'], ['heating', 'Heating Curve'],
  ['profile', 'Energy Profile'], ['equil', 'Le Chatelier Equilibrium'],
];

export function calorimetryLab(host) {
  let mode = 'coffee', frameId = null, done = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  host.innerHTML = `<div class="wd-body lab-wd">
    <div class="lab-banner"><strong>Sign convention:</strong> ΔH &lt; 0 = <em>Exothermic</em> (releases heat) · ΔH &gt; 0 = <em>Endothermic</em> (absorbs heat) · q_system = −q_surroundings</div>
    <div class="lab-tabs" role="tablist" aria-label="Thermochemistry Lab modes">${MODES.map(([k, t], i) => `<button type="button" class="lab-tab" role="tab" data-mode="${k}" aria-selected="${i === 0}">${t}</button>`).join('')}</div>
    <div class="lab-panel-host"></div><p class="lab-error" role="alert" hidden></p>
  </div>`;
  const panel = $('.lab-panel-host', host), err = $('.lab-error', host);
  const clear = () => { err.hidden = true; err.textContent = ''; };
  const fail = (m) => { err.hidden = false; err.textContent = m || ''; };
  const finish = () => { if (!done) { done = true; markDone(MODULE_ID, 'sim-1'); } };
  const actions = (label) => `<div class="lab-actions"><button type="button" class="btn btn-primary" data-go>${label}</button><button type="button" class="btn btn-ghost" data-reset>Reset</button></div>`;
  const out = (results, question, options, answer, why, steps) => {
    $('[data-work]', panel).innerHTML = work(steps || results.steps || []);
    $('[data-quiz]', panel).innerHTML = check(question, options, answer, why);
    finish();
  };
  const set = (key, text) => { const el = $(`[data-r="${key}"]`, panel); if (el) el.textContent = text; };
  const badge = (text) => { const b = $('[data-r="badge"]', panel); if (b) { b.hidden = false; b.textContent = text; } };

  function show(kind) {
    if (frameId) cancelAnimationFrame(frameId);
    frameId = null; mode = kind; done = false; clear();
    $$('.lab-tab', host).forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === kind)));
    ({ coffee, heating, profile, equil })[kind]();
  }

  /* 1 — coffee cup: live readouts and curve on load and on every input */
  function coffee() {
    panel.innerHTML = `<div class="lab-grid"><div class="lab-controls">
      ${paired('waterMass', 'Mass of water', 200, 10, 500, 10, 'g')}
      ${paired('waterT', 'Water start temperature', 20, -10, 90, 1, '°C')}
      ${paired('sampleMass', 'Mass of sample', 100, 5, 300, 5, 'g')}
      ${paired('sampleT', 'Sample start temperature', 100, -10, 300, 5, '°C')}
      ${pick('substance', 'Substance', Object.keys(SPECIFIC_HEAT).map((k) => [k, k]), 'Aluminum')}
      ${paired('cSample', 'Specific heat c', 0.897, 0.05, 4.2, 0.001, 'J/g·°C')}
      ${field('Ccal', 'Calorimeter constant C_cal', 0, 'J/°C')}${actions('Start')}
    </div><div class="lab-stage">${CALORIMETER_SVG}
      <svg class="lab-curve" viewBox="0 0 320 120" role="img" aria-label="Temperature against time"><path d="M10 110h300M10 10v100" fill="none" stroke="#231f20" stroke-width="1.5"/><polyline data-curve="water" fill="none" stroke="#0f766e" stroke-width="3" points=""/><polyline data-curve="sample" fill="none" stroke="#b45309" stroke-width="3" points=""/></svg>
      <dl class="lab-readouts">${read('tf', 'Final temperature Tf')}${read('lost', 'q lost')}${read('gained', 'q gained')}</dl><p class="lab-badge" data-r="badge" hidden></p>
    </div></div><div class="lab-bottom"><div data-work></div><div data-quiz></div></div>`;
    const update = (animate) => {
      clear();
      const r = coffeeCup({ waterMass: val(panel, 'waterMass'), waterT: val(panel, 'waterT'), sampleMass: val(panel, 'sampleMass'), sampleT: val(panel, 'sampleT'), cSample: val(panel, 'cSample'), Ccal: val(panel, 'Ccal') });
      if (!r.ok) { fail(r.error); return null; }
      set('tf', `${r.Tf.toFixed(1)} °C`); set('lost', `${r.qLost.toFixed(0)} J`); set('gained', `${r.qGained.toFixed(0)} J`); badge(r.badge);
      const lo = Math.min(val(panel, 'waterT'), val(panel, 'sampleT'), r.Tf), hi = Math.max(val(panel, 'waterT'), val(panel, 'sampleT'), r.Tf);
      const py = (t) => 108 - ((t - lo) / Math.max(1, hi - lo)) * 95;
      const draw = (p) => {
        const w = val(panel, 'waterT') + (r.Tf - val(panel, 'waterT')) * p, s = val(panel, 'sampleT') + (r.Tf - val(panel, 'sampleT')) * p;
        $('[data-curve="water"]', panel).setAttribute('points', `10,${py(val(panel, 'waterT')).toFixed(1)} ${(10 + 300 * p).toFixed(1)},${py(w).toFixed(1)}`);
        $('[data-curve="sample"]', panel).setAttribute('points', `10,${py(val(panel, 'sampleT')).toFixed(1)} ${(10 + 300 * p).toFixed(1)},${py(s).toFixed(1)}`);
        $('[data-liquid]', panel).setAttribute('fill', waterColor(w)); $('[data-thermo-bulb]', panel).setAttribute('fill', waterColor(s));
      };
      if (frameId) cancelAnimationFrame(frameId);
      frameId = null;
      if (!animate || reduced.matches) draw(1);
      else { const t0 = performance.now(); const tick = (now) => { const p = Math.min(1, (now - t0) / 1400); draw(p); if (p < 1) frameId = requestAnimationFrame(tick); }; frameId = requestAnimationFrame(tick); }
      return r;
    };
    $('[data-sel="substance"]', panel).addEventListener('change', (e) => { $('[data-num="cSample"]', panel).value = SPECIFIC_HEAT[e.target.value]; update(false); });
    $$('input', panel).forEach((i) => i.addEventListener('input', () => {
      if (i.type === 'range') $(`[data-num="${i.dataset.k}"]`, panel).value = i.value;
      update(false);
    }));
    $('[data-go]', panel).addEventListener('click', () => {
      const r = update(true);
      if (r) out({}, `Tf settles closer to the ${r.sampleHotter ? 'water' : 'sample'} side. Why?`, ['It has the larger heat capacity m×c', 'It started hotter', 'Heat ends at 0 °C', 'c does not matter'], 0, 'The larger m×c changes temperature less, so Tf lies closer to that starting temperature.', r.steps);
    });
    $('[data-reset]', panel).addEventListener('click', () => show('coffee'));
    update(false);
  }

  /* 2 — reaction calorimetry */
  function reaction() {
    const kinds = [...Object.keys(SOLUTION).map((k) => [k, k]), ...Object.keys(COMBUSTION).map((k) => [`burn:${k}`, `Combustion of ${k}`])];
    panel.innerHTML = `<div class="lab-grid"><div class="lab-controls">
      ${pick('kind', 'Reaction', kinds, 'Neutralization')}${field('volumeMl', 'Total solution volume', 100, 'mL')}${field('molarity', 'Molarity', 1, 'mol/L')}
      ${field('startT', 'Start temperature', 21, '°C')}${field('Ccal', 'C_cal (optional)', 0, 'J/°C')}${actions('Predict & calculate')}
    </div><div class="lab-stage"><p class="lab-hint">mL → L first. n = V(L) × M; q_rxn = −(q_solution + q_cal).</p>
      <dl class="lab-readouts">${read('n', 'Moles')}${read('dt', 'ΔT')}${read('q', 'q_rxn')}${read('dh', 'ΔH per mole')}</dl><p class="lab-badge" data-r="badge" hidden></p>
    </div></div><div class="lab-bottom"><div data-work></div><div data-quiz></div></div>`;
    $('[data-go]', panel).addEventListener('click', () => {
      clear();
      const kind = sel(panel, 'kind'), base = kind.startsWith('burn:') ? kind.slice(5) : kind;
      const predicted = predictReactionTemperature({ kind: base, volumeMl: val(panel, 'volumeMl'), molarity: val(panel, 'molarity'), startT: val(panel, 'startT'), Ccal: val(panel, 'Ccal') });
      if (!predicted.ok) return fail(predicted.error);
      const r = reactionCalorimetry({ kind: base, volumeMl: val(panel, 'volumeMl'), molarity: val(panel, 'molarity'), startT: val(panel, 'startT'), endT: predicted.endT, Ccal: val(panel, 'Ccal') });
      if (!r.ok) return fail(r.error);
      set('n', `${r.moles.toFixed(4)} mol`); set('dt', `${r.dT.toFixed(2)} °C`); set('q', `${r.qRxn.toFixed(0)} J`); set('dh', `${r.dH.toFixed(2)} kJ/mol`); badge(r.badge);
      out({}, 'Why convert mL to L before n = V × M?', ['M is mol per litre', 'mL are larger than L', 'Density converts mL to mol', 'Not necessary'], 0, 'Molarity multiplies litres: 100 mL = 0.100 L. Neutralization uses one of the two equal volumes for moles of water.', [...r.steps, `Predicted ΔT = ${predicted.dT.toFixed(2)} °C (from tabulated ΔH).`]);
    });
    $('[data-reset]', panel).addEventListener('click', () => show('reaction'));
  }

  /* 3 — bomb calorimeter */
  function bomb() {
    panel.innerHTML = `<div class="lab-grid"><div class="lab-controls">
      ${field('mass', 'Sample mass', 1, 'g')}${field('molarMass', 'Molar mass', 122.12, 'g/mol')}${field('dT', 'ΔT', 2.643, '°C')}
      ${field('dn', 'Δn_gas', 0, 'mol')}${field('T', 'Temperature', 298.15, 'K')}${field('Ccal', 'C_cal', 10, 'kJ/°C')}
      <div class="lab-step"><p><strong>Calibrate with benzoic acid.</strong> M = ${BOMB.benzoic.M} g/mol, combustion = ${BOMB.benzoic.combustionPerGram} kJ/g.</p>
        <button type="button" class="btn btn-sm" data-calibrate>Predict ΔT for this mass</button></div>${actions('Calculate')}
    </div><div class="lab-stage">${BOMB_SVG}<dl class="lab-readouts">${read('q', 'q_rxn')}${read('du', 'ΔU')}${read('dh', 'ΔH')}</dl><p class="lab-badge" data-r="badge" hidden></p>
    </div></div><div class="lab-bottom"><div data-work></div><div data-quiz></div></div>`;
    $('[data-calibrate]', panel).addEventListener('click', () => {
      clear(); const r = predictBenzoicDT({ mass: val(panel, 'mass'), Ccal: val(panel, 'Ccal') });
      if (!r.ok) return fail(r.error);
      $('[data-num="dT"]', panel).value = r.dT.toFixed(3);
    });
    $('[data-go]', panel).addEventListener('click', () => {
      clear();
      const r = bombCalorimeter({ sampleMass: val(panel, 'mass'), molarMass: val(panel, 'molarMass'), dT: val(panel, 'dT'), dnGas: val(panel, 'dn'), T: val(panel, 'T'), Ccal: val(panel, 'Ccal') });
      if (!r.ok) return fail(r.error);
      set('q', `${r.qRxn.toFixed(3)} kJ`); set('du', `${r.dU.toFixed(2)} kJ/mol`); set('dh', `${r.dH.toFixed(2)} kJ/mol`); badge(r.badge);
      out({}, 'In a bomb calorimeter, q_rxn equals which quantity?', ['−C_cal ΔT', '+C_cal ΔT', 'm c ΔT only', 'n ΔH'], 0, 'At constant volume the bomb absorbs the reaction heat, so q_rxn = −C_cal ΔT.', r.steps);
    });
    $('[data-reset]', panel).addEventListener('click', () => show('bomb'));
  }

  /* 4 — heating curve */
  function heating() {
    panel.innerHTML = `<div class="lab-grid"><div class="lab-controls">
      ${paired('mass', 'Sample mass', 10, 1, 200, 1, 'g')}${paired('T1', 'Start temperature', -10, -60, 0, 1, '°C')}${paired('T2', 'End temperature', 110, 0, 150, 1, '°C')}${actions('Plot curve')}
    </div><div class="lab-stage" data-heat-stage></div></div>
    <div class="lab-bottom"><div data-segments></div><div data-work></div><div data-quiz></div></div>`;
    $$('input[type="range"]', panel).forEach((i) => i.addEventListener('input', () => { $(`[data-num="${i.dataset.k}"]`, panel).value = i.value; }));
    $('[data-go]', panel).addEventListener('click', () => {
      clear(); const r = heatingCurve({ mass: val(panel, 'mass'), T1: val(panel, 'T1'), T2: val(panel, 'T2') });
      if (!r.ok) return fail(r.error);
      $('[data-heat-stage]', panel).innerHTML = heatingCurveMarkup(r.segments, 0, val(panel, 'T1'));
      $('[data-segments]', panel).innerHTML = `<table class="lab-table"><thead><tr><th>Segment</th><th>q (kJ)</th><th>Formula</th></tr></thead><tbody>${r.segments.map((s) => `<tr><td>${esc(s.name)}</td><td>${s.qKj.toFixed(2)}</td><td>${esc(s.formula)}</td></tr>`).join('')}</tbody></table>`;
      out({}, 'Why is temperature constant during melting?', ['Heat goes into the phase change, not kinetic energy', 'Thermometer breaks', 'Ice is below 0 °C', 'Heat is lost'], 0, 'Latent heat changes structure; average kinetic energy (temperature) stays constant.', r.steps);
    });
    $('[data-reset]', panel).addEventListener('click', () => show('heating'));
  }

  /* 5 — energy profile */
  function profile() {
    panel.innerHTML = `<div class="lab-grid"><div class="lab-controls">
      ${pick('kind', 'Reaction type', [['exo', 'Exothermic'], ['endo', 'Endothermic']], 'exo')}${paired('dH', 'Magnitude of ΔH', 120, 10, 400, 10, 'kJ/mol')}${paired('ea', 'Activation energy Ea', 80, 20, 300, 10, 'kJ/mol')}${actions('Draw profile')}
    </div><div class="lab-stage" data-profile-stage></div></div><div class="lab-bottom"><div data-work></div><div data-quiz></div></div>`;
    $('[data-go]', panel).addEventListener('click', () => {
      clear(); const r = energyProfile({ kind: sel(panel, 'kind'), dH: val(panel, 'dH'), ea: val(panel, 'ea') });
      if (!r.ok) return fail(r.error);
      $('[data-profile-stage]', panel).innerHTML = energyProfileMarkup(r);
      out({}, 'What does a catalyst change on this diagram?', ['Lowers Ea', 'Changes ΔH', 'Moves products', 'Changes the sign'], 0, 'A catalyst lowers the barrier in both directions; reactant and product levels stay fixed.', [`Products are ${Math.abs(r.products).toFixed(0)} kJ/mol from reactants.`, `Forward Ea = ${r.forwardEa.toFixed(0)} kJ/mol; reverse Ea = ${r.reverseEa.toFixed(0)} kJ/mol.`]);
    });
    $('[data-reset]', panel).addEventListener('click', () => show('profile'));
  }

  /* 6 — ΔH methods (formation + bond) */
  function dhf() {
    panel.innerHTML = `<div class="lab-grid"><div class="lab-controls">
      ${field('eq', 'Balanced equation', 'CH4(g) + 2O2(g) -> CO2(g) + 2H2O(l)', '')}
      <p class="lab-hint">ΔS° / ΔG° are unavailable for CH₃OH(l), C₈H₁₈(l), C₆H₆(l) and H₂O₂(l); those species are hidden from the spontaneity cross-check, never guessed.</p>
      ${actions('Calculate ΔH°')}
    </div><div class="lab-stage"><dl class="lab-readouts">${read('dhf', 'ΔH° from formation')}${read('bond', 'ΔH from bonds')}</dl>
      <div class="lab-step"><p><strong>Bond counts (broken → formed)</strong></p>
        <label class="lab-field">Broken C–H <input type="text" inputmode="numeric" data-bond-b="C–H" value="4"></label>
        <label class="lab-field">Broken O=O <input type="text" inputmode="numeric" data-bond-b="O=O" value="2"></label>
        <label class="lab-field">Formed C=O (CO2) <input type="text" inputmode="numeric" data-bond-f="C=O (CO2)" value="2"></label>
        <label class="lab-field">Formed O–H <input type="text" inputmode="numeric" data-bond-f="O–H" value="4"></label>
      </div></div></div><div class="lab-bottom"><div data-work></div><div data-quiz></div></div>`;
    $('[data-go]', panel).addEventListener('click', () => {
      clear(); const f = formationEnthalpy($('[data-num="eq"]', panel).value);
      if (!f.ok) return fail(f.error);
      const broken = {}, formed = {};
      $$('[data-bond-b]', panel).forEach((i) => { broken[i.dataset.bondB] = Number(i.value) || 0; });
      $$('[data-bond-f]', panel).forEach((i) => { formed[i.dataset.bondF] = Number(i.value) || 0; });
      let b; try { b = bondEnthalpy(broken, formed); } catch (e) { return fail(e.message); }
      set('dhf', `${f.dH.toFixed(1)} kJ/mol`); set('bond', `${b.dH.toFixed(0)} kJ/mol`);
      out({}, 'Why do formation and bond methods differ slightly?', ['Bond values are averages', 'Formation data is wrong', 'They use different units', 'They must always match'], 0, 'Average bond enthalpies approximate many molecular environments; formation enthalpies are measured for specific substances.', [...f.steps || [], `ΔH°f = ΣnΔHf(products) − ΣnΔHf(reactants) = ${f.dH.toFixed(1)} kJ/mol.`, ...b.steps, 'Difference is expected because bond enthalpies are averages.']);
    });
    $('[data-reset]', panel).addEventListener('click', () => show('dhf'));
  }

  /* 7 — spontaneity */
  function spont() {
    panel.innerHTML = `<div class="lab-grid"><div class="lab-controls">
      ${field('dH', 'ΔH°', -110.5, 'kJ/mol')}${field('dS', 'ΔS°', -100, 'J/mol·K')}${paired('T', 'Temperature', 298, 50, 1500, 5, 'K')}${actions('Check spontaneity')}
    </div><div class="lab-stage"><dl class="lab-readouts">${read('dg', 'ΔG°')}${read('tc', 'T_cross')}${read('verdict', 'Verdict')}</dl></div>
    </div><div class="lab-bottom"><div data-work></div><div data-quiz></div></div>`;
    $('[data-go]', panel).addEventListener('click', () => {
      clear(); const r = spontaneity({ dH: val(panel, 'dH'), dS: val(panel, 'dS'), T: val(panel, 'T') });
      if (!r.ok) return fail(r.error);
      set('dg', `${r.dG.toFixed(2)} kJ/mol`); set('tc', r.cross ? `${r.cross.toFixed(0)} K` : 'none'); set('verdict', r.spontaneous ? 'Spontaneous' : 'Nonspontaneous');
      const gf = gibbsFromTable('CH4(g) + 2O2(g) -> CO2(g) + 2H2O(l)');
      out({}, 'ΔG° < 0 means the reaction is:', ['Spontaneous at this temperature', 'Fast', 'At equilibrium', 'Endothermic'], 0, 'Negative ΔG means thermodynamically favoured; it says nothing about speed.', [...r.steps, gf.ok ? `Cross-check at 298 K: ΔG°f = ${gf.dG.toFixed(1)} kJ/mol.` : gf.error]);
    });
    $('[data-reset]', panel).addEventListener('click', () => show('spont'));
  }

  /* 8 — Hess presets */
  function hess() {
    panel.innerHTML = `<div class="lab-grid"><div class="lab-controls">
      ${pick('preset', 'Preset problem', HESS_PRESETS.map((p) => [p.id, `${p.id}. Target ΔH = ${p.dH} kJ/mol`]), 1)}${actions('Solve')}
    </div><div class="lab-stage"><dl class="lab-readouts">${read('target', 'Target ΔH')}${read('found', 'Steps sum to')}${read('mult', 'Multipliers')}</dl></div>
    </div><div class="lab-bottom"><div data-work></div><div data-quiz></div></div>`;
    $('[data-go]', panel).addEventListener('click', () => {
      clear(); const r = solveHessPreset(sel(panel, 'preset'));
      if (!r.ok) return fail(r.error);
      set('target', `${r.targetDH} kJ/mol`); set('found', `${r.dH.toFixed(1)} kJ/mol`); set('mult', r.mult.map((m) => `×${m}`).join(', '));
      out({}, 'When you reverse a thermochemical equation, ΔH:', ['Changes sign', 'Doubles', 'Becomes zero', 'Is unchanged'], 0, 'Reversing reverses heat flow, so ΔH changes sign but keeps its magnitude.', [`Target: ${r.target}`, ...r.preset.givens.map((g, i) => `Given ${i + 1}: ${g.text} (ΔH = ${g.dH}) × ${r.mult[i]}.`), `Sum ΔH = ${r.dH.toFixed(1)} kJ/mol — matches target: ${r.matches}.`]);
    });
    $('[data-reset]', panel).addEventListener('click', () => show('hess'));
  }

  /* 4 — Le Chatelier equilibrium (standalone sim-2 merged here) */
  function equil() {
    const rx = parseReaction('N2(g) + 3H2(g) <=> 2NH3(g)'), K = 0.50;
    const base = { N2: 0.50, H2: 0.50, NH3: 0.10 };
    panel.innerHTML = `<div class="lab-grid"><div class="lab-controls">
      <p class="lab-hint">N2(g) + 3H2(g) \u21cc 2NH3(g) · exothermic · K = 0.50 at 298 K</p>
      <div class="lab-stresses" role="group" aria-label="Stress the equilibrium">
        <button type="button" data-stress="add">Add N2</button>
        <button type="button" data-stress="remove">Remove NH3</button>
        <button type="button" data-stress="volume">Compress volume</button>
        <button type="button" data-stress="temperature">Heat the vessel</button>
      </div>${actions('Reset equilibrium')}
    </div><div class="lab-stage">
      <p class="ec-arrow" data-r="arrow" style="font-size:2.6rem;color:var(--brand)">\u2192</p>
      <dl class="lab-readouts">${read('q', 'Reaction quotient Q')}${read('k', 'Equilibrium constant K')}${read('verdict', 'Comparison')}</dl>
      <p class="lab-badge" data-r="badge" hidden></p><p class="ec-explain" data-r="explain"></p>
    </div></div><div class="lab-bottom"><div data-work></div><div data-quiz></div></div>`;
    set('k', K.toFixed(2));
    const render = (stress) => {
      clear();
      const amounts = { ...base };
      let ch = null, factor = 1;
      if (stress === 'add') { amounts.N2 += 0.20; ch = { type: 'add', species: 'N2' }; }
      if (stress === 'remove') { amounts.NH3 = Math.max(0.01, amounts.NH3 - 0.05); ch = { type: 'remove', species: 'NH3' }; }
      if (stress === 'volume') { factor = 1.5; Object.keys(amounts).forEach((k) => { amounts[k] *= factor; }); ch = { type: 'volume', direction: 'decrease' }; }
      if (stress === 'temperature') ch = { type: 'temperature', direction: 'increase', dH: -1 };
      const Q = quotient(rx, amounts), shift = Q < K ? 'right' : Q > K ? 'left' : 'none';
      set('q', Q.toFixed(3));
      set('verdict', shift === 'right' ? 'Q < K — shifts forward' : shift === 'left' ? 'Q > K — shifts backward' : 'Q = K — at equilibrium');
      $('[data-r="arrow"]', host).textContent = shift === 'right' ? '\u2192' : shift === 'left' ? '\u2190' : '\u21cc';
      const why = ch ? leChatelier(rx, ch).text : `Q (${Q.toFixed(3)}) is below K (${K.toFixed(2)}), so the forward reaction is favoured until Q = K.`;
      $('[data-r="explain"]', host).textContent = why;
      out({}, 'When Q < K, which direction does the reaction proceed?', ['Forward, toward products', 'Backward, toward reactants', 'It stops', 'K doubles'], 0, 'Q < K means too little product relative to reactants, so the system forms products until Q = K.', [`Write Q = [NH3]^2 / ([N2][H2]^3).`, `Substitute the stressed amounts: Q = ${Q.toFixed(3)}.`, `Compare with K = ${K.toFixed(2)}: ${shift === 'right' ? 'Q < K, forward.' : shift === 'left' ? 'Q > K, reverse.' : 'Q = K, no net change.'}`, why]);
    };
    $$('[data-stress]', panel).forEach((b) => b.addEventListener('click', () => render(b.dataset.stress)));
    $('[data-go]', panel).addEventListener('click', () => render(null));
    $('[data-reset]', panel).addEventListener('click', () => show('equil'));
    render(null);
  }

  host.addEventListener('click', (e) => {
    const tab = e.target.closest('.lab-tab');
    if (tab) { show(tab.dataset.mode); return; }
    const opt = e.target.closest('.lab-options button');
    if (!opt) return;
    const box = opt.closest('.lab-check'), answer = Number(box.dataset.answer), correct = Number(opt.dataset.ans) === answer;
    $$('.lab-options button', box).forEach((b) => { b.disabled = true; if (Number(b.dataset.ans) === answer) b.classList.add('is-correct'); });
    if (!correct) opt.classList.add('is-wrong');
    const fb = $('.lab-feedback', box); fb.hidden = false; fb.textContent = (correct ? 'Correct. ' : 'Not quite. ') + fb.textContent;
    finish();
  });

  show('coffee');
}
