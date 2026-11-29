// Module 3 (thermo-equilibrium) textbook diagram suite — svg-asset-craft rules.
// Explicit hex/RGBA fills, #231f20 technical ink, round caps/joins, no CSS vars in SVG attributes.
// Each export returns a COMPLETE, standalone <svg> string. Wire into THERMO_VISUALS as:
//   { caption: '...', draw: systemsDiagram }   (or draw: () => systemsDiagram())
// Call signatures are documented beside each export and in the final report.

const INK = '#231f20';
const PAPER = '#fdfbf5';
const PAPER_2 = '#f6f1e6';
const TEAL = '#0f766e';
const COBALT = '#0B6E75';
const AMBER = '#b45309';
const CRIMSON = '#D55F2A';
const HAIR = '#c9bda8';
const META = '#5c554a';
const AQUA = 'rgba(185, 228, 238, 0.45)';

const SANS = 'system-ui, -apple-system, sans-serif';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

const text = (x, y, s, o = {}) => {
  const size = o.size || 12;
  const fill = o.fill || INK;
  const anchor = o.anchor || 'middle';
  const weight = o.weight || '400';
  const family = o.mono ? MONO : SANS;
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${fill}">${s}</text>`;
};

// Solid shaft + filled triangular head; dashed option marks the heat/energy channel.
const arrow = (x1, y1, x2, y2, color, o = {}) => {
  const sw = o.sw || 3;
  const head = o.head || 9;
  const a = Math.atan2(y2 - y1, x2 - x1);
  const bx = x2 - head * Math.cos(a);
  const by = y2 - head * Math.sin(a);
  const p1 = [x2 - head * Math.cos(a - 0.45), y2 - head * Math.sin(a - 0.45)];
  const p2 = [x2 - head * Math.cos(a + 0.45), y2 - head * Math.sin(a + 0.45)];
  const dash = o.dashed ? ' stroke-dasharray="7 5"' : '';
  const shaft = `<path d="M${x1} ${y1}L${bx.toFixed(1)} ${by.toFixed(1)}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round"${dash}/>`;
  const tip = `<polygon points="${p1[0].toFixed(1)},${p1[1].toFixed(1)} ${x2},${y2} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}" fill="${color}"/>`;
  return shaft + tip;
};

const blocked = (cx, cy) =>
  `<circle cx="${cx}" cy="${cy}" r="9" fill="${PAPER}" stroke="${CRIMSON}" stroke-width="2"/>` +
  `<path d="M${cx - 4} ${cy - 4}l8 8" fill="none" stroke="${CRIMSON}" stroke-width="2" stroke-linecap="round"/>`;

const shell = (h, label) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 ${h}" role="img" aria-label="${label}" class="lab-svg thermo-svg">` +
  `<rect x="1" y="1" width="638" height="${h - 2}" rx="6" fill="${PAPER}" stroke="${HAIR}"/>` +
  `<g stroke-linecap="round" stroke-linejoin="round">`;

/**
 * systemsDiagram() -> string
 * Lesson 1. Three panels on one 640x320 landmark grid: open (matter + energy cross
 * a dashed boundary), closed (only energy crosses; matter blocked), isolated
 * (neither crosses a double-wall boundary). Bottom legend defines both arrow
 * styles and both boundary styles. No arguments.
 */
export function systemsDiagram() {
  const H = 320;
  let s = shell(H, 'Three thermodynamic systems: open (matter and energy cross a dashed boundary), closed (only energy crosses), isolated (neither crosses a double-wall boundary), with a legend.');
  s += text(320, 26, 'Thermodynamic systems — what crosses the boundary?', { size: 15, weight: '700' });
  s += `<path d="M213 42v186M427 42v186" fill="none" stroke="${HAIR}" stroke-width="1"/>`;

  // Panel 1 — OPEN: dashed boundary, both matter and heat arrows cross it.
  s += `<rect x="34" y="56" width="152" height="140" rx="8" fill="none" stroke="${TEAL}" stroke-width="2" stroke-dasharray="6 5"/>`;
  s += `<path d="M74 92 L84 182 Q85 190 94 190 H126 Q135 190 136 182 L146 92" fill="${PAPER}" stroke="${INK}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  s += `<path d="M79 140 H141 L136 182 Q135 188 126 188 H94 Q85 188 84 182 Z" fill="${AQUA}"/>`;
  s += arrow(10, 106, 72, 106, TEAL);                          // matter enters
  s += arrow(104, 90, 104, 26, TEAL);                          // vapour leaves
  s += text(114, 34, 'vapour', { size: 10, fill: TEAL, anchor: 'start' });
  s += arrow(206, 132, 148, 132, AMBER, { dashed: true });     // heat enters
  s += text(204, 146, 'heat', { size: 10, fill: AMBER, anchor: 'end' });
  s += text(110, 214, 'OPEN', { size: 13, weight: '700', fill: TEAL });
  s += text(110, 230, 'matter + energy cross', { size: 11, fill: META });

  // Panel 2 — CLOSED: stoppered flask; only the dashed heat arrow crosses.
  s += `<rect x="244" y="56" width="152" height="140" rx="8" fill="none" stroke="${TEAL}" stroke-width="2" stroke-dasharray="6 5"/>`;
  s += `<rect x="311" y="70" width="18" height="16" rx="3" fill="${AMBER}" stroke="${INK}" stroke-width="2"/>`;
  s += `<path d="M314 86 V110 L276 176 Q272 186 284 186 H356 Q368 186 364 176 L326 110" fill="${PAPER}" stroke="${INK}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  s += `<path d="M279 150 H361 L364 176 Q366 184 356 184 H284 Q274 184 276 176 Z" fill="${AQUA}"/>`;
  s += arrow(420, 130, 372, 130, AMBER, { dashed: true });     // heat enters
  s += text(418, 144, 'heat', { size: 10, fill: AMBER, anchor: 'end' });
  s += arrow(300, 104, 252, 104, TEAL, { sw: 2 });             // matter tries to leave
  s += blocked(244, 104);
  s += text(320, 214, 'CLOSED', { size: 13, weight: '700', fill: COBALT });
  s += text(320, 230, 'energy only · no matter', { size: 11, fill: META });

  // Panel 3 — ISOLATED: double-walled insulation; neither arrow crosses.
  s += `<rect x="454" y="52" width="152" height="148" rx="9" fill="${PAPER_2}" stroke="${INK}" stroke-width="2.5"/>`;
  s += `<rect x="462" y="60" width="136" height="132" rx="6" fill="${PAPER}" stroke="${INK}" stroke-width="2.5"/>`;
  s += `<rect x="496" y="94" width="68" height="76" rx="8" fill="${AQUA}" stroke="${INK}" stroke-width="2"/>`;
  s += `<rect x="506" y="82" width="48" height="13" rx="3" fill="${AMBER}" stroke="${INK}" stroke-width="2"/>`;
  s += arrow(452, 108, 432, 108, TEAL, { sw: 2 });             // matter blocked outside
  s += blocked(442, 108);
  s += arrow(618, 150, 598, 150, AMBER, { sw: 2, dashed: true }); // heat blocked outside
  s += blocked(608, 150);
  s += text(530, 216, 'ISOLATED', { size: 13, weight: '700', fill: INK });
  s += text(530, 232, 'neither crosses · double wall', { size: 11, fill: META });

  // Legend — solid teal = matter, dashed amber = energy, dashed rect = boundary, nested rects = insulation.
  s += `<rect x="20" y="248" width="600" height="60" rx="6" fill="${PAPER}" stroke="${HAIR}"/>`;
  s += arrow(36, 270, 76, 270, TEAL, { sw: 2.5, head: 7 });
  s += text(84, 274, 'matter (solid teal arrow)', { size: 11, fill: INK, anchor: 'start' });
  s += arrow(250, 270, 290, 270, AMBER, { sw: 2.5, head: 7, dashed: true });
  s += text(298, 274, 'heat / energy (dashed amber arrow)', { size: 11, fill: INK, anchor: 'start' });
  s += `<rect x="36" y="288" width="40" height="14" fill="none" stroke="${TEAL}" stroke-width="2" stroke-dasharray="5 4"/>`;
  s += text(84, 300, 'dashed = system boundary', { size: 11, fill: META, anchor: 'start' });
  s += `<rect x="250" y="286" width="40" height="18" fill="${PAPER_2}" stroke="${INK}" stroke-width="2"/>`;
  s += `<rect x="254" y="290" width="32" height="10" fill="${PAPER}" stroke="${INK}" stroke-width="1.5"/>`;
  s += text(298, 300, 'double wall = insulation', { size: 11, fill: META, anchor: 'start' });

  return s + '</g></svg>';
}

/**
 * heatTransferDiagram() -> string
 * Lesson 2. Four mechanisms on one 640x360 grid, each labelled once next to its
 * feature: thermal equilibrium (net hot-to-cold flow with temperature readout),
 * conduction (colliding particles in a rod), convection (a rising/sinking loop),
 * radiation (EM waves crossing empty space, no medium). No arguments.
 */
export function heatTransferDiagram() {
  const H = 360;
  let s = shell(H, 'Four heat-transfer mechanisms: thermal equilibrium, conduction, convection and radiation.');
  s += text(320, 26, 'Heat transfer — four ways energy moves', { size: 15, weight: '700' });
  s += `<path d="M20 186h600" fill="none" stroke="${HAIR}" stroke-width="1"/>`;
  s += `<path d="M325 48v268" fill="none" stroke="${HAIR}" stroke-width="1"/>`;

  // 1 — Thermal equilibrium
  s += text(165, 62, 'Thermal equilibrium', { size: 13, weight: '700', fill: TEAL });
  s += `<rect x="44" y="80" width="84" height="60" rx="6" fill="rgba(213, 95, 42, 0.22)" stroke="${INK}" stroke-width="2"/>`;
  s += `<rect x="190" y="80" width="84" height="60" rx="6" fill="rgba(15, 118, 110, 0.18)" stroke="${INK}" stroke-width="2"/>`;
  s += text(86, 104, 'T hot', { size: 12, weight: '700', fill: CRIMSON });
  s += text(86, 124, '80 °C', { size: 11, fill: META, mono: true });
  s += text(232, 104, 'T cold', { size: 12, weight: '700', fill: COBALT });
  s += text(232, 124, '20 °C', { size: 11, fill: META, mono: true });
  s += arrow(134, 110, 186, 110, AMBER, { dashed: true });
  s += text(160, 100, 'net heat', { size: 10, fill: AMBER });
  s += text(165, 164, 'flows until T hot = T cold', { size: 11, fill: META });

  // 2 — Conduction
  s += text(475, 62, 'Conduction', { size: 13, weight: '700', fill: TEAL });
  s += `<rect x="356" y="92" width="238" height="44" rx="8" fill="${PAPER_2}" stroke="${INK}" stroke-width="2"/>`;
  const pxs = [376, 418, 460, 502, 544, 586];
  const fills = [CRIMSON, CRIMSON, AMBER, TEAL, COBALT, COBALT];
  for (let i = 0; i < pxs.length; i++) {
    s += `<circle cx="${pxs[i]}" cy="114" r="8" fill="${fills[i]}" stroke="${INK}" stroke-width="1.5"/>`;
  }
  for (let i = 0; i < pxs.length - 1; i++) {
    s += arrow(pxs[i] + 10, 114, pxs[i + 1] - 10, 114, AMBER, { sw: 1.5, head: 6 });
  }
  s += text(356, 84, 'hot', { size: 10, fill: CRIMSON, anchor: 'start' });
  s += text(594, 84, 'cold', { size: 10, fill: COBALT, anchor: 'end' });
  s += text(475, 164, 'energy passes by particle collisions', { size: 11, fill: META });

  // 3 — Convection
  s += text(165, 212, 'Convection', { size: 13, weight: '700', fill: TEAL });
  s += `<rect x="60" y="226" width="210" height="92" rx="6" fill="${AQUA}" stroke="${INK}" stroke-width="2"/>`;
  s += arrow(236, 300, 236, 240, CRIMSON);                    // warm rises
  s += arrow(236, 236, 94, 236, AMBER);                       // top flow
  s += arrow(94, 240, 94, 300, COBALT);                       // cool sinks
  s += arrow(94, 304, 236, 304, TEAL);                        // bottom flow
  s += text(244, 252, 'warm rises', { size: 10, fill: CRIMSON, anchor: 'start' });
  s += text(86, 276, 'cool sinks', { size: 10, fill: COBALT, anchor: 'end' });
  s += text(165, 338, 'circulating fluid carries heat', { size: 11, fill: META });

  // 4 — Radiation
  s += text(475, 212, 'Radiation', { size: 13, weight: '700', fill: TEAL });
  s += `<circle cx="372" cy="270" r="18" fill="${CRIMSON}" stroke="${INK}" stroke-width="2"/>`;
  s += `<path d="M372 244v-8M372 304v8M346 270h-8M398 270h8" fill="none" stroke="${AMBER}" stroke-width="2" stroke-linecap="round"/>`;
  for (const y of [250, 270, 290]) {
    s += `<path d="M400 ${y} q8 -9 16 0 t16 0 t16 0 t16 0 t16 0 t16 0" fill="none" stroke="${AMBER}" stroke-width="2.5" stroke-linecap="round"/>`;
    s += arrow(496, y, 520, y, AMBER, { sw: 2.5, head: 7 });
  }
  s += `<rect x="548" y="246" width="44" height="48" rx="6" fill="${AQUA}" stroke="${INK}" stroke-width="2"/>`;
  s += text(475, 338, 'EM waves cross empty space · no medium', { size: 11, fill: META });

  return s + '</g></svg>';
}

/**
 * enthalpyProfilesDiagram() -> string
 * Lesson 3. Two enthalpy-vs-coordinate profiles on one 640x270 grid: exothermic
 * (products lower, ΔH < 0) and endothermic (products higher, ΔH > 0), each with
 * reactant/product dashed levels and an activation-energy marker. No arguments.
 */
export function enthalpyProfilesDiagram() {
  const H = 270;
  let s = shell(H, 'Enthalpy profiles: exothermic products sit lower with a negative delta H, endothermic products sit higher with a positive delta H.');
  s += text(320, 24, 'Enthalpy profiles — ΔH = H(products) − H(reactants)', { size: 14, weight: '700' });
  s += `<path d="M320 36v210" fill="none" stroke="${HAIR}" stroke-width="1"/>`;

  // Shared axes
  s += `<path d="M50 56v160M50 216h250" fill="none" stroke="${INK}" stroke-width="2"/>`;
  s += `<path d="M340 56v160M340 216h250" fill="none" stroke="${INK}" stroke-width="2"/>`;
  s += text(56, 64, 'H', { size: 11, fill: META, anchor: 'start' });
  s += text(292, 232, 'reaction coordinate →', { size: 10, fill: META, anchor: 'end' });
  s += text(582, 232, 'reaction coordinate →', { size: 10, fill: META, anchor: 'end' });

  // Exothermic profile
  s += text(175, 50, 'Exothermic', { size: 13, weight: '700', fill: TEAL });
  s += `<path d="M70 96 C140 96 150 52 190 52 C230 52 240 156 280 156" fill="none" stroke="${TEAL}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
  s += `<path d="M70 96h212M70 156h212" fill="none" stroke="${HAIR}" stroke-width="1.5" stroke-dasharray="5 5"/>`;
  s += arrow(292, 96, 292, 156, CRIMSON, { sw: 2.5, head: 8 });
  s += text(300, 130, 'ΔH &lt; 0', { size: 12, fill: CRIMSON, mono: true, anchor: 'start' });
  s += arrow(160, 96, 160, 54, AMBER, { sw: 1.5, head: 6, dashed: true });
  s += text(166, 70, 'Ea', { size: 10, fill: AMBER, anchor: 'start' });
  s += text(68, 90, 'reactants', { size: 10, fill: META, anchor: 'start' });
  s += text(280, 172, 'products', { size: 10, fill: META, anchor: 'end' });

  // Endothermic profile
  s += text(465, 50, 'Endothermic', { size: 13, weight: '700', fill: AMBER });
  s += `<path d="M360 156 C430 156 440 44 480 44 C520 44 530 96 570 96" fill="none" stroke="${AMBER}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
  s += `<path d="M360 156h212M360 96h212" fill="none" stroke="${HAIR}" stroke-width="1.5" stroke-dasharray="5 5"/>`;
  s += arrow(582, 156, 582, 96, CRIMSON, { sw: 2.5, head: 8 });
  s += text(590, 130, 'ΔH &gt; 0', { size: 12, fill: CRIMSON, mono: true, anchor: 'end' });
  s += arrow(450, 156, 450, 46, TEAL, { sw: 1.5, head: 6, dashed: true });
  s += text(456, 70, 'Ea', { size: 10, fill: TEAL, anchor: 'start' });
  s += text(358, 172, 'reactants', { size: 10, fill: META, anchor: 'start' });
  s += text(570, 90, 'products', { size: 10, fill: META, anchor: 'end' });

  return s + '</g></svg>';
}

/**
 * bondEnergyDiagram() -> string
 * Lesson 4. Bond breaking (absorbs energy, endothermic) beside bond forming
 * (releases energy, exothermic) on one 640x280 grid, with the estimate
 * ΔH ≈ ΣE(broken) − ΣE(formed) in a paper band. No arguments.
 */
export function bondEnergyDiagram() {
  const H = 280;
  let s = shell(H, 'Bond breaking absorbs energy and bond forming releases energy; net enthalpy is estimated as broken bond energies minus formed bond energies.');
  s += text(160, 34, 'Bond breaking', { size: 14, weight: '700', fill: AMBER });
  s += text(480, 34, 'Bond forming', { size: 14, weight: '700', fill: CRIMSON });
  s += `<path d="M320 44v172" fill="none" stroke="${HAIR}" stroke-width="1"/>`;

  // Breaking: pull apart, energy arrow up (absorbed).
  s += `<circle cx="120" cy="150" r="14" fill="${TEAL}" stroke="${INK}" stroke-width="2"/>`;
  s += `<circle cx="180" cy="150" r="14" fill="${COBALT}" stroke="${INK}" stroke-width="2"/>`;
  s += `<path d="M134 150h32" fill="none" stroke="${AMBER}" stroke-width="3" stroke-dasharray="5 4" stroke-linecap="round"/>`;
  s += arrow(106, 150, 78, 150, TEAL, { sw: 2.5, head: 7 });
  s += arrow(194, 150, 222, 150, COBALT, { sw: 2.5, head: 7 });
  s += arrow(150, 122, 150, 74, AMBER, { sw: 3, head: 9, dashed: true });
  s += text(150, 66, 'energy absorbed', { size: 11, fill: AMBER });
  s += text(160, 194, 'bonds broken · endothermic', { size: 11, fill: META });

  // Forming: move together, energy arrow down (released).
  s += `<circle cx="460" cy="150" r="14" fill="${TEAL}" stroke="${INK}" stroke-width="2"/>`;
  s += `<circle cx="520" cy="150" r="14" fill="${COBALT}" stroke="${INK}" stroke-width="2"/>`;
  s += `<path d="M474 150h32" fill="none" stroke="${TEAL}" stroke-width="4" stroke-linecap="round"/>`;
  s += arrow(420, 150, 446, 150, TEAL, { sw: 2.5, head: 7 });
  s += arrow(560, 150, 534, 150, COBALT, { sw: 2.5, head: 7 });
  s += arrow(490, 74, 490, 122, CRIMSON, { sw: 3, head: 9 });
  s += text(490, 66, 'energy released', { size: 11, fill: CRIMSON });
  s += text(480, 194, 'bonds formed · exothermic', { size: 11, fill: META });

  // Estimate band
  s += `<rect x="40" y="226" width="560" height="40" rx="6" fill="${PAPER_2}" stroke="${HAIR}"/>`;
  s += text(320, 252, 'ΔH ≈ Σ E(broken) − Σ E(formed)', { size: 15, weight: '700', fill: INK, mono: true });

  return s + '</g></svg>';
}
