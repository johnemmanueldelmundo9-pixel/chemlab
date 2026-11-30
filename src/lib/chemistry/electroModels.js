// Original ChemLab electrochemistry models — pure state maths, no DOM/Canvas/window.
// Authored for Engr. Rolando Sarmiento III's Chemistry for Engineers Electrochemistry deck.
export const F = 96485; // C/mol
export const clampDT = (dt) => (Number.isFinite(dt) ? Math.min(0.05, Math.max(0, dt)) : 0);
export const ease = (t) => t * t * (3 - 2 * t);

/* ---------- sim-1: electrochemical cell lab ---------- */
export const CELL_PRESETS = [
  { id: 'zncu', label: 'Galvanic · Zn|Zn2+ || Cu2+|Cu', type: 'galvanic',
    anode: 'Zn', anodeIon: 'Zn2+', cathode: 'Cu', cathodeIon: 'Cu2+', E: 1.10, n: 2,
    note: 'Spontaneous: chemical energy -> electrical energy.' },
  { id: 'fecu', label: 'Galvanic · Fe|Fe2+ || Cu2+|Cu', type: 'galvanic',
    anode: 'Fe', anodeIon: 'Fe2+', cathode: 'Cu', cathodeIon: 'Cu2+', E: 0.78, n: 2,
    note: 'Spontaneous: iron dissolves, copper plates the cathode.' },
  { id: 'alcu', label: 'Galvanic · Al|Al3+ || Cu2+|Cu', type: 'galvanic',
    anode: 'Al', anodeIon: 'Al3+', cathode: 'Cu', cathodeIon: 'Cu2+', E: 2.00, n: 6,
    note: 'Spontaneous: three electrons per Al, six transferred overall.' },
  { id: 'nacl', label: 'Electrolytic · molten NaCl', type: 'electrolytic',
    anode: 'Cl-', anodeIon: 'Cl-', cathode: 'Na+', cathodeIon: 'Na+', E: -4.07, n: 2,
    note: 'Driven by an external power source: electrical -> chemical.' },
];
export const cellPreset = (id) => CELL_PRESETS.find((p) => p.id === id) || CELL_PRESETS[0];
export function createCellState(id = 'zncu') { return { id, t: 0, running: false, elapsed: 0 }; }
export function startCell(state) { state.t = 0; state.running = true; return state; }
export function stepCell(state, dt) {
  const d = clampDT(dt);
  state.elapsed += d;
  if (state.t < 1) state.t = Math.min(1, state.t + d / 2); // ~2 s run
  return state;
}

/* ---------- sim-2: redox half-reaction balancer ---------- */
export const REDOX_PRESETS = [
  { id: 'mno4fe', label: 'MnO4- + Fe2+ -> Mn2+ + Fe3+', medium: 'acidic', n: 5,
    split: ['Reduction: MnO4- -> Mn2+', 'Oxidation: Fe2+ -> Fe3+'],
    atoms: 'Mn and Fe each appear once on both sides — already balanced.',
    oxygen: 'MnO4- + 8H+ + 5e- -> Mn2+ + 4H2O   |   Fe2+ -> Fe3+ + e-',
    base: 'Acidic solution: no OH- step is needed.',
    electrons: 'Multiply the iron half-reaction by 5 so 5e- are lost and 5e- are gained.',
    final: 'MnO4- + 8H+ + 5Fe2+ -> Mn2+ + 4H2O + 5Fe3+' },
  { id: 'cr2o7i', label: 'Cr2O72- + I- -> Cr3+ + I2', medium: 'acidic', n: 6,
    split: ['Reduction: Cr2O72- -> Cr3+', 'Oxidation: I- -> I2'],
    atoms: 'Balance chromium first: Cr2O72- -> 2Cr3+; iodine needs 2I- -> I2.',
    oxygen: 'Cr2O72- + 14H+ + 6e- -> 2Cr3+ + 7H2O   |   2I- -> I2 + 2e-',
    base: 'Acidic solution: no OH- step is needed.',
    electrons: 'Multiply the iodide half-reaction by 3 so 6e- are lost and 6e- are gained.',
    final: 'Cr2O72- + 14H+ + 6I- -> 2Cr3+ + 3I2 + 7H2O' },
  { id: 'mno4i', label: 'MnO4- + I- -> MnO2 + I2', medium: 'basic', n: 6,
    split: ['Reduction: MnO4- -> MnO2', 'Oxidation: I- -> I2'],
    atoms: 'Mn and iodine already match; add water and H+ as in acid first.',
    oxygen: 'MnO4- + 4H+ + 3e- -> MnO2 + 2H2O   |   2I- -> I2 + 2e-',
    base: 'Add 4OH- to both sides of the reduction: 4H+ + 4OH- -> 4H2O, then cancel water.',
    electrons: 'Multiply the manganese half by 2 and the iodide half by 3: 6e- each.',
    final: '2MnO4- + 6I- + 4H2O -> 2MnO2 + 3I2 + 8OH-' },
  { id: 'mno4so3', label: 'MnO4- + SO32- -> MnO2 + SO42-', medium: 'basic', n: 6,
    split: ['Reduction: MnO4- -> MnO2', 'Oxidation: SO32- -> SO42-'],
    atoms: 'Sulfur and manganese are balanced one-for-one before oxygen and hydrogen.',
    oxygen: 'MnO4- + 4H+ + 3e- -> MnO2 + 2H2O   |   SO32- + H2O -> SO42- + 2H+ + 2e-',
    base: 'Add OH- to both sides for every H+, form water, then cancel water.',
    electrons: 'Multiply manganese by 2 and sulfite by 3 so 6e- are transferred.',
    final: '2MnO4- + 3SO32- + H2O -> 2MnO2 + 3SO42- + 2OH-' },
];
export const redoxPreset = (id) => REDOX_PRESETS.find((p) => p.id === id) || REDOX_PRESETS[0];
export const BALANCER_STEPS = ['Split half-reactions', 'Balance non-O/H atoms', 'Balance O with H2O, H with H+', 'Add OH- if basic', 'Equalize electrons & cancel'];
export function createBalancerState(id = 'mno4fe') { return { id, step: 0, t: 1, playing: false, elapsed: 0 }; }
export function nextBalancerStep(state) { state.step = Math.min(BALANCER_STEPS.length - 1, state.step + 1); state.t = 0; return state; }
export function playBalancer(state) { state.step = 0; state.t = 0; state.playing = true; state.elapsed = 0; return state; }
export function stepBalancer(state, dt) {
  const d = clampDT(dt);
  state.elapsed += d;
  if (state.t < 1) state.t = Math.min(1, state.t + d / 0.55);
  return state;
}
