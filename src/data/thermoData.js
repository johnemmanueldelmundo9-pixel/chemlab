// Thermochemistry master data for Modules 3 (single editable source).
// "—" in the printed tables is represented by null; never guess those values.
export const CONSTANTS = {
  R_J: 8.314,
  R_L: 0.08206,
  F: 96485,
  CAL_TO_J: 4.184,
  ZERO_C: -273.15,
  WATER_DENSITY: 1.00,       // g/mL for dilute solutions
  WATER_C: 4.184,            // J/g·°C
};

// TABLE 1 — specific heat capacities (J/g·°C)
export const SPECIFIC_HEAT = {
  'Water (liquid)': 4.184, 'Ice': 2.09, 'Steam': 2.01,
  'Aluminum': 0.900, 'Copper': 0.385, 'Iron': 0.449, 'Zinc': 0.388,
  'Lead': 0.129, 'Silver': 0.235, 'Gold': 0.129, 'Magnesium': 1.02,
  'Nickel': 0.444, 'Tin': 0.228, 'Mercury': 0.140, 'Brass': 0.380,
  'Ethanol (liquid)': 2.44, 'Glass': 0.84, 'Granite': 0.79, 'Concrete': 0.88,
};

// TABLE 2 — phase-change data
export const PHASE = {
  Water: { mp: 0, bp: 100, hFus: 334, hFusMol: 6.01, hVap: 2260, hVapMol: 40.7 },
  Ethanol: { mp: -114, bp: 78.4, hFusMol: 4.93, hVapMol: 38.6 },
};

// TABLE 3 — thermodynamic data at 298 K. hf, s, gf in kJ/mol, J/mol·K, kJ/mol; M in g/mol.
export const THERMO = {
  'H2(g)': { hf: 0, s: 130.7, gf: 0, M: 2.016 },
  'O2(g)': { hf: 0, s: 205.0, gf: 0, M: 32.00 },
  'N2(g)': { hf: 0, s: 191.6, gf: 0, M: 28.02 },
  'C(graphite)': { hf: 0, s: 5.7, gf: 0, M: 12.01 },
  'Fe(s)': { hf: 0, s: 27.3, gf: 0, M: 55.85 },
  'Al(s)': { hf: 0, s: 28.3, gf: 0, M: 26.98 },
  'H2O(l)': { hf: -285.8, s: 69.9, gf: -237.1, M: 18.02 },
  'H2O(g)': { hf: -241.8, s: 188.8, gf: -228.6, M: 18.02 },
  'CO(g)': { hf: -110.5, s: 197.7, gf: -137.2, M: 28.01 },
  'CO2(g)': { hf: -393.5, s: 213.8, gf: -394.4, M: 44.01 },
  'CH4(g)': { hf: -74.8, s: 186.3, gf: -50.8, M: 16.04 },
  'C2H6(g)': { hf: -84.7, s: 229.5, gf: -32.9, M: 30.07 },
  'C3H8(g)': { hf: -103.8, s: 270.3, gf: -23.5, M: 44.10 },
  'C2H4(g)': { hf: 52.4, s: 219.3, gf: 68.4, M: 28.05 },
  'C2H2(g)': { hf: 227.4, s: 200.9, gf: 209.2, M: 26.04 },
  'C2H5OH(l)': { hf: -277.7, s: 160.7, gf: -174.8, M: 46.07 },
  'CH3OH(l)': { hf: -238.7, s: null, gf: null, M: 32.04 },
  'C6H12O6(s)': { hf: -1273.3, s: 212.1, gf: -910.4, M: 180.16 },
  'C8H18(l)': { hf: -249.9, s: null, gf: null, M: 114.23 },
  'C6H6(l)': { hf: 49.0, s: null, gf: null, M: 78.11 },
  'NH3(g)': { hf: -45.9, s: 192.5, gf: -16.4, M: 17.03 },
  'NO(g)': { hf: 90.3, s: 210.8, gf: 86.6, M: 30.01 },
  'NO2(g)': { hf: 33.2, s: 240.1, gf: 51.3, M: 46.01 },
  'N2O4(g)': { hf: 9.2, s: 304.3, gf: 97.8, M: 92.01 },
  'SO2(g)': { hf: -296.8, s: 248.2, gf: -300.1, M: 64.07 },
  'SO3(g)': { hf: -395.7, s: 256.8, gf: -371.1, M: 80.07 },
  'H2S(g)': { hf: -20.6, s: 205.8, gf: -33.4, M: 34.08 },
  'HCl(g)': { hf: -92.3, s: 186.8, gf: -95.3, M: 36.46 },
  'CaO(s)': { hf: -635.1, s: 38.2, gf: -604.0, M: 56.08 },
  'CaCO3(s)': { hf: -1206.9, s: 92.9, gf: -1128.8, M: 100.09 },
  'Ca(OH)2(s)': { hf: -986.1, s: 83.4, gf: -898.5, M: 74.09 },
  'MgO(s)': { hf: -601.6, s: 26.9, gf: -569.3, M: 40.30 },
  'Fe2O3(s)': { hf: -824.2, s: 87.4, gf: -742.2, M: 159.69 },
  'Al2O3(s)': { hf: -1675.7, s: 50.9, gf: -1582.3, M: 101.96 },
  'NaCl(s)': { hf: -411.1, s: 72.1, gf: -384.1, M: 58.44 },
  'NaOH(s)': { hf: -425.6, s: 64.5, gf: -379.5, M: 40.00 },
  'NH4Cl(s)': { hf: -314.4, s: 94.6, gf: -202.9, M: 53.49 },
  'NH4NO3(s)': { hf: -365.6, s: 151.1, gf: -183.9, M: 80.04 },
  'H2O2(l)': { hf: -187.8, s: null, gf: null, M: 34.01 },
};

// TABLE 4 — standard combustion enthalpies (kJ/mol) to CO2(g) + H2O(l)
export const COMBUSTION = {
  'H2': -285.8, 'C(graphite)': -393.5, 'CO': -283.0, 'CH4': -890.3,
  'C2H6': -1559.7, 'C3H8': -2220, 'C4H10': -2877, 'C8H18': -5471,
  'C2H2': -1300, 'C6H6': -3267, 'CH3OH': -726, 'C2H5OH': -1367, 'C6H12O6': -2803,
};

// TABLE 5 — heats of solution (kJ/mol) and neutralization
export const SOLUTION = {
  'NaOH(s)': { dH: -44.5, M: 40.00 },
  'CaCl2(s)': { dH: -82.8, M: 110.98 },
  'LiCl(s)': { dH: -37.0, M: 42.39 },
  'KOH(s)': { dH: -57.6, M: 56.11 },
  'MgSO4(s)': { dH: -91.2, M: 120.37 },
  'CuSO4(s)': { dH: -66.5, M: 159.61 },
  'NH4NO3(s)': { dH: 25.7, M: 80.04 },
  'NH4Cl(s)': { dH: 14.8, M: 53.49 },
  'NaCl(s)': { dH: 3.9, M: 58.44 },
  'KCl(s)': { dH: 17.2, M: 74.55 },
  'KNO3(s)': { dH: 34.9, M: 101.10 },
  'NaNO3(s)': { dH: 20.5, M: 85.00 },
  'Neutralization': { dH: -57.1, M: null, note: 'Strong acid + strong base per mol H₂O; real student results are typically −55 to −57 kJ/mol.' },
};

// TABLE 6 — bomb calorimeter defaults
export const BOMB = {
  benzoic: { M: 122.12, combustionPerGram: -26.43 },
  defaultCcal: 10.0,
};

// TABLE 7 — average bond enthalpies (kJ/mol)
export const BOND = {
  'H–H': 436, 'C–H': 413, 'C–C': 348, 'C=C': 614, 'C≡C': 839,
  'C–O': 358, 'C=O (CO2)': 799, 'C=O (other)': 745,
  'O–H': 463, 'O=O': 495, 'O–O': 146,
  'N–H': 391, 'N–N': 163, 'N=N': 418, 'N≡N': 941,
  'C–N': 293, 'C=N': 615, 'C≡N': 891,
  'H–F': 567, 'F–F': 155, 'C–F': 485,
  'H–Cl': 431, 'Cl–Cl': 242, 'C–Cl': 328,
  'H–Br': 366, 'Br–Br': 193, 'H–I': 299, 'I–I': 151,
};

// TABLE 8 — preset Hess's law problems. Equations use 0.5 for ½ so parsers accept them.
export const HESS_PRESETS = [
  {
    id: 1, target: 'C(graphite) + 0.5O2(g) -> CO(g)', dH: -110.5,
    givens: [
      { text: 'C(graphite) + O2(g) -> CO2(g)', dH: -393.5 },
      { text: 'CO(g) + 0.5O2(g) -> CO2(g)', dH: -283.0 },
    ],
  },
  {
    id: 2, target: 'N2(g) + 2O2(g) -> 2NO2(g)', dH: 66.4,
    givens: [
      { text: 'N2(g) + O2(g) -> 2NO(g)', dH: 180.6 },
      { text: '2NO(g) + O2(g) -> 2NO2(g)', dH: -114.2 },
    ],
  },
  {
    id: 3, target: 'C(graphite) + 2H2(g) -> CH4(g)', dH: -74.8,
    givens: [
      { text: 'CH4(g) + 2O2(g) -> CO2(g) + 2H2O(l)', dH: -890.3 },
      { text: 'C(graphite) + O2(g) -> CO2(g)', dH: -393.5 },
      { text: 'H2(g) + 0.5O2(g) -> H2O(l)', dH: -285.8 },
    ],
  },
  {
    id: 4, target: '2C(graphite) + 3H2(g) -> C2H6(g)', dH: -84.7,
    givens: [
      { text: 'C(graphite) + O2(g) -> CO2(g)', dH: -393.5 },
      { text: 'H2(g) + 0.5O2(g) -> H2O(l)', dH: -285.8 },
      { text: '2CO2(g) + 3H2O(l) -> C2H6(g) + 3.5O2(g)', dH: 1559.7 },
    ],
  },
  {
    id: 5, target: '2Al(s) + Fe2O3(s) -> Al2O3(s) + 2Fe(s)', dH: -851.5,
    givens: [
      { text: '2Al(s) + 1.5O2(g) -> Al2O3(s)', dH: -1675.7 },
      { text: '2Fe(s) + 1.5O2(g) -> Fe2O3(s)', dH: -824.2 },
    ],
  },
];
