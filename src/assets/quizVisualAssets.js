// Quiz diagram assets. House SVG idiom (lesson.js / calorimetryLabAssets.js):
// closed paths, explicit hex fills, #231f20 ink, role="img", aria-label, viewBox.
// Sizing lives in reskin.css via .qz-diagram (width:100%; max-width:100%; height:auto).

const svg = (label, inner, w = 640, h = 180) =>
  `<svg class="qz-diagram" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${inner}</svg>`;

const ink = '#231f20', paper = '#fffdf7', line = '#c9bda8', teal = '#0f766e', amber = '#b45309';
const panel = (x, title) =>
  `<rect x="${x}" y="14" width="180" height="132" rx="6" fill="${paper}" stroke="${line}"/>` +
  `<text x="${x + 90}" y="158" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="650" fill="${ink}">${title}</text>`;
const dot = (x, y, fill = teal, r = 6) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${ink}" stroke-width="1.5"/>`;

// Three particle clusters: ordered lattice / close but mobile / far apart.
const states = svg('Particle diagrams of a solid, a liquid and a gas in three containers', `
  ${panel(8, 'Solid · ordered')}${panel(230, 'Liquid · flowing')}${panel(452, 'Gas · spread out')}
  <g stroke="${line}" stroke-width="1" fill="none">
    ${[48, 72, 96, 120].map((y) => `<path d="M50 ${y}h84"/>`).join('')}
    ${[50, 78, 106, 134].map((x) => `<path d="M${x} 48v72"/>`).join('')}
  </g>
  <g>
    ${[0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => dot(50 + c * 28, 48 + r * 24)).join('')).join('')}
  </g>
  <g>
    ${dot(272, 104)}${dot(302, 98)}${dot(332, 106)}${dot(362, 99)}${dot(392, 105)}
    ${dot(286, 76)}${dot(318, 73)}${dot(350, 78)}${dot(382, 74)}
    ${dot(276, 128)}${dot(310, 130)}${dot(344, 126)}${dot(378, 129)}
  </g>
  <g>
    ${dot(484, 44, amber, 5)}${dot(598, 62, amber, 5)}${dot(528, 118, amber, 5)}
    ${dot(620, 130, amber, 5)}${dot(556, 82, amber, 5)}${dot(474, 132, amber, 5)}
    ${dot(586, 34, amber, 5)}
  </g>
  <path d="M232 112q14-8 28 0t28 0t28 0t28 0" fill="none" stroke="${teal}" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M248 138h80m0 0l-7-4m7 4l-7 4" fill="none" stroke="${teal}" stroke-width="2" stroke-linecap="round"/>
  <path d="M500 70l18-10M540 96l20 8M578 68l18-12M600 108l16 6" fill="none" stroke="${amber}" stroke-width="2" stroke-linecap="round"/>
`);

// Accuracy / precision target for the optional visual form of the darts item.
const darts = svg('Two dartboards, one precisely grouped off-centre and one scattered around the bullseye', `
  ${panel(8, 'Precise, not accurate')}${panel(452, 'Accurate and precise')}
  ${[8, 452].map((x) => `<path d="M${x + 38} 84h104M${x + 90} 32v104" fill="none" stroke="${line}" stroke-width="1"/>
    <circle cx="${x + 90}" cy="84" r="52" fill="none" stroke="${line}"/>
    <circle cx="${x + 90}" cy="84" r="30" fill="none" stroke="${line}"/>
    <circle cx="${x + 90}" cy="84" r="9" fill="${amber}" stroke="${ink}"/>`).join('')}
  ${[[62, 58], [86, 50], [74, 70], [96, 66]].map(([x, y]) => dot(x, y, teal, 4)).join('')}
  ${[[506, 78], [524, 92], [538, 80], [548, 96], [520, 68]].map(([x, y]) => dot(x, y, teal, 4)).join('')}
`);

export const QUIZ_DIAGRAMS = {
  states,
  darts,
  // GHS items keep their ghs index and render through the shared ghsSvg slot in module.js.
  ghs: '',
};
