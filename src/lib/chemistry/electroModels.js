// Original ChemLab electrochemistry models — pure state maths, no DOM/Canvas/window.
// Authored for Engr. Rolando Sarmiento III's Chemistry for Engineers Electrochemistry deck.
export const F = 96485; // C/mol
export const clampDT = (dt) => (Number.isFinite(dt) ? Math.min(0.05, Math.max(0, dt)) : 0);
export const ease = (t) => t * t * (3 - 2 * t);

/* ---------- sim-1: electrochemical cell lab ---------- */
export const CELL_PRESETS = [
  { id: 'zncu', label: 'Galvanic · Zn|Zn²⁺ ‖ Cu²⁺|Cu', type: 'galvanic',
    anode: 'Zn', anodeIon: 'Zn²⁺', cathode: 'Cu', cathodeIon: 'Cu²⁺', E: 1.10, n: 2,
    note: 'Spontaneous: chemical energy → electrical energy.' },
  { id: 'fecu', label: 'Galvanic · Fe|Fe²⁺ ‖ Cu²⁺|Cu', type: 'galvanic',
    anode: 'Fe', anodeIon: 'Fe²⁺', cathode: 'Cu', cathodeIon: 'Cu²⁺', E: 0.78, n: 2,
    note: 'Spontaneous: iron dissolves, copper plates the cathode.' },
  { id: 'alcu', label: 'Galvanic · Al|Al³⁺ ‖ Cu²⁺|Cu', type: 'galvanic',
    anode: 'Al', anodeIon: 'Al³⁺', cathode: 'Cu', cathodeIon: 'Cu²⁺', E: 2.00, n: 6,
    note: 'Spontaneous: three electrons per Al, six transferred overall.' },
  { id: 'nacl', label: 'Electrolytic · molten NaCl', type: 'electrolytic',
    anode: 'Cl⁻', anodeIon: 'Cl⁻', cathode: 'Na⁺', cathodeIon: 'Na⁺', E: -4.07, n: 2,
    note: 'Driven by an external power source: electrical → chemical.' },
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
  { id: 'mno4fe', label: 'MnO₄⁻ + Fe²⁺ → Mn²⁺ + Fe³⁺', medium: 'acidic', n: 5,
    split: ['Reduction: MnO₄⁻ → Mn²⁺', 'Oxidation: Fe²⁺ → Fe³⁺'],
    atoms: 'Mn and Fe each appear once on both sides — already balanced.',
    oxygen: 'MnO₄⁻ + 8H⁺ + 5e⁻ → Mn²⁺ + 4H₂O   |   Fe²⁺ → Fe³⁺ + e⁻',
    base: 'Acidic solution: no OH⁻ step is needed.',
    electrons: 'Multiply the iron half-reaction by 5 so 5e⁻ are lost and 5e⁻ are gained.',
    final: 'MnO₄⁻ + 8H⁺ + 5Fe²⁺ → Mn²⁺ + 4H₂O + 5Fe³⁺' },
  { id: 'cr2o7i', label: 'Cr₂O₇²⁻ + I⁻ → Cr³⁺ + I₂', medium: 'acidic', n: 6,
    split: ['Reduction: Cr₂O₇²⁻ → Cr³⁺', 'Oxidation: I⁻ → I₂'],
    atoms: 'Balance chromium first: Cr₂O₇²⁻ → 2Cr³⁺; iodine needs 2I⁻ → I₂.',
    oxygen: 'Cr₂O₇²⁻ + 14H⁺ + 6e⁻ → 2Cr³⁺ + 7H₂O   |   2I⁻ → I₂ + 2e⁻',
    base: 'Acidic solution: no OH⁻ step is needed.',
    electrons: 'Multiply the iodide half-reaction by 3 so 6e⁻ are lost and 6e⁻ are gained.',
    final: 'Cr₂O₇²⁻ + 14H⁺ + 6I⁻ → 2Cr³⁺ + 3I₂ + 7H₂O' },
  { id: 'mno4i', label: 'MnO₄⁻ + I⁻ → MnO₂ + I₂', medium: 'basic', n: 6,
    split: ['Reduction: MnO₄⁻ → MnO₂', 'Oxidation: I⁻ → I₂'],
    atoms: 'Mn and iodine already match; add water and H⁺ as in acid first.',
    oxygen: 'MnO₄⁻ + 4H⁺ + 3e⁻ → MnO₂ + 2H₂O   |   2I⁻ → I₂ + 2e⁻',
    base: 'Add 4OH⁻ to both sides of the reduction: 4H⁺ + 4OH⁻ → 4H₂O, then cancel water.',
    electrons: 'Multiply the manganese half by 2 and the iodide half by 3: 6e⁻ each.',
    final: '2MnO₄⁻ + 6I⁻ + 4H₂O → 2MnO₂ + 3I₂ + 8OH⁻' },
  { id: 'mno4so3', label: 'MnO₄⁻ + SO₃²⁻ → MnO₂ + SO₄²⁻', medium: 'basic', n: 6,
    split: ['Reduction: MnO₄⁻ → MnO₂', 'Oxidation: SO₃²⁻ → SO₄²⁻'],
    atoms: 'Sulfur and manganese are balanced one-for-one before oxygen and hydrogen.',
    oxygen: 'MnO₄⁻ + 4H⁺ + 3e⁻ → MnO₂ + 2H₂O   |   SO₃²⁻ + H₂O → SO₄²⁻ + 2H⁺ + 2e⁻',
    base: 'Add OH⁻ to both sides for every H⁺, form water, then cancel water.',
    electrons: 'Multiply manganese by 2 and sulfite by 3 so 6e⁻ are transferred.',
    final: '2MnO₄⁻ + 3SO₃²⁻ + H₂O → 2MnO₂ + 3SO₄²⁻ + 2OH⁻' },
];
export const redoxPreset = (id) => REDOX_PRESETS.find((p) => p.id === id) || REDOX_PRESETS[0];
export const BALANCER_STEPS = ['Split half-reactions', 'Balance non-O/H atoms', 'Balance O with H₂O, H with H⁺', 'Add OH⁻ if basic', 'Equalize electrons & cancel'];
export function createBalancerState(id = 'mno4fe') { return { id, step: 0, t: 1, playing: false, elapsed: 0 }; }
export function nextBalancerStep(state) { state.step = Math.min(BALANCER_STEPS.length - 1, state.step + 1); state.t = 0; return state; }
export function playBalancer(state) { state.step = 0; state.t = 0; state.playing = true; state.elapsed = 0; return state; }
export function stepBalancer(state, dt) {
  const d = clampDT(dt);
  state.elapsed += d;
  if (state.t < 1) state.t = Math.min(1, state.t + d / 0.55);
  return state;
}
