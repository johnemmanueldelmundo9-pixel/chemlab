// Original ChemLab electrochemistry models — pure state maths, no DOM/Canvas/window.
// Authored for Engr. Rolando Sarmiento III's Chemistry for Engineers Electrochemistry deck.
export const F = 96485; // C/mol
export const clampDT = (dt) => (Number.isFinite(dt) ? Math.min(0.05, Math.max(0, dt)) : 0);
export const ease = (t) => t * t * (3 - 2 * t);

/* ---------- sim-1: electrochemical cell lab — deterministic 4-second timeline ---------- */
export const CELL_DURATION = 4;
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
export function createCellState(id = 'zncu') { return { id, time: 0, playing: false }; }
export function stepCell(state, dt) {
  if (!state.playing) return state;
  state.time = (state.time + clampDT(dt)) % CELL_DURATION;
  return state;
}
export function setCellTime(state, t) {
  const n = Number(t);
  state.time = Number.isFinite(n) ? Math.max(0, Math.min(CELL_DURATION, n)) : 0;
  return state;
}
export function cellPhase(t) {
  if (t < 1) return 'Oxidation — metal dissolves at the anode';
  if (t < 2) return 'Electron transport through the top wire';
  if (t < 3) return 'Salt bridge — ions restore neutrality';
  return 'Reduction — metal plates the cathode';
}

/* ---------- sim-2: redox half-reaction balancer — all five stages ---------- */
export const BALANCER_STEPS = [
  'Split into Oxidation & Reduction Half-Reactions',
  'Balance All Atoms Except O and H',
  'Balance O with H2O and H with H+',
  'Neutralize H+ with OH- (Basic Medium Only)',
  'Equalize Electrons, Cancel Spectators & Final Equation',
];
export const REDOX_PRESETS = [
  { id: 'mno4fe', label: 'MnO4- + Fe2+ -> Mn2+ + Fe3+', medium: 'acidic', n: 5,
    stages: [
      { ox: 'Fe2+ -> Fe3+', red: 'MnO4- -> Mn2+', rule: 'Fe: +2 -> +3 (loses e-); Mn: +7 -> +2 (gains e-).' },
      { ox: 'Fe2+ -> Fe3+', red: 'MnO4- -> Mn2+', rule: 'Mn and Fe already match: one atom of each per side.' },
      { ox: 'Fe2+ -> Fe3+', red: 'MnO4- + 8H+ -> Mn2+ + 4H2O', rule: 'Balance oxygen with 4H2O, then hydrogen with 8H+.' },
      { ox: '— acidic medium —', red: '— acidic medium —', rule: 'Acidic solution: no OH- step is needed. Skip to electron balance.' },
      { ox: '5Fe2+ -> 5Fe3+ + 5e-', red: 'MnO4- + 8H+ + 5e- -> Mn2+ + 4H2O', rule: 'Multiply the iron half by 5 so 5 electrons cancel.' },
    ],
    final: 'MnO4- + 8H+ + 5Fe2+ -> Mn2+ + 4H2O + 5Fe3+' },
  { id: 'cr2o7i', label: 'Cr2O7 2- + I- -> Cr3+ + I2', medium: 'acidic', n: 6,
    stages: [
      { ox: 'I- -> I2', red: 'Cr2O7 2- -> Cr3+', rule: 'I: -1 -> 0; Cr: +6 -> +3.' },
      { ox: '2I- -> I2', red: 'Cr2O7 2- -> 2Cr3+', rule: 'Balance chromium and iodine before O and H.' },
      { ox: '2I- -> I2', red: 'Cr2O7 2- + 14H+ -> 2Cr3+ + 7H2O', rule: 'Seven H2O balance oxygen; fourteen H+ balance hydrogen.' },
      { ox: '— acidic medium —', red: '— acidic medium —', rule: 'Acidic solution: no OH- neutralization step.' },
      { ox: '6I- -> 3I2 + 6e-', red: 'Cr2O7 2- + 14H+ + 6e- -> 2Cr3+ + 7H2O', rule: 'Multiply iodide by 3; six electrons cancel.' },
    ],
    final: 'Cr2O7 2- + 14H+ + 6I- -> 2Cr3+ + 3I2 + 7H2O' },
  { id: 'mno4i', label: 'MnO4- + I- -> MnO2 + I2', medium: 'basic', n: 6,
    stages: [
      { ox: 'I- -> I2', red: 'MnO4- -> MnO2', rule: 'Mn: +7 -> +4; I: -1 -> 0.' },
      { ox: '2I- -> I2', red: 'MnO4- -> MnO2', rule: 'One Mn each side; iodine needs two iodide ions.' },
      { ox: '2I- -> I2', red: 'MnO4- + 4H+ -> MnO2 + 2H2O', rule: 'Balance as if acidic first: H2O for O, H+ for H.' },
      { ox: '2I- -> I2', red: 'MnO4- + 2H2O -> MnO2 + 4OH-', rule: 'Add 4OH- to both sides; 4H+ + 4OH- becomes 4H2O, then cancel.' },
      { ox: '6I- -> 3I2 + 6e-', red: '2MnO4- + 4H2O + 6e- -> 2MnO2 + 8OH-', rule: 'Multiply manganese by 2 and iodide by 3: six electrons each.' },
    ],
    final: '2MnO4- + 6I- + 4H2O -> 2MnO2 + 3I2 + 8OH-' },
  { id: 'mno4so3', label: 'MnO4- + SO3 2- -> MnO2 + SO4 2-', medium: 'basic', n: 6,
    stages: [
      { ox: 'SO3 2- -> SO4 2-', red: 'MnO4- -> MnO2', rule: 'Sulfur: +4 -> +6; manganese: +7 -> +4.' },
      { ox: 'SO3 2- -> SO4 2-', red: 'MnO4- -> MnO2', rule: 'Sulfur and manganese are balanced one-for-one.' },
      { ox: 'SO3 2- + H2O -> SO4 2- + 2H+', red: 'MnO4- + 4H+ -> MnO2 + 2H2O', rule: 'Balance oxygen and hydrogen in acid first.' },
      { ox: 'SO3 2- + 2OH- -> SO4 2- + H2O', red: 'MnO4- + 2H2O -> MnO2 + 4OH-', rule: 'Add OH- for every H+, form water and cancel common water.' },
      { ox: '3SO3 2- + 6OH- -> 3SO4 2- + 3H2O + 6e-', red: '2MnO4- + 4H2O + 6e- -> 2MnO2 + 8OH-', rule: 'Multiply manganese by 2 and sulfite by 3; cancel water and OH-.' },
    ],
    final: '2MnO4- + 3SO3 2- + H2O -> 2MnO2 + 3SO4 2- + 2OH-' },
];
export const redoxPreset = (id) => REDOX_PRESETS.find((p) => p.id === id) || REDOX_PRESETS[0];
