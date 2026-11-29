// Calorimetry Lab visuals — svg-asset-craft rules.
// Explicit hex/RGBA fills, #231f20 ink, round caps/joins, no CSS variables in SVG attributes.
const INK = '#231f20';
const PAPER = '#fdfbf5';
const TEAL = '#0f766e';
const AMBER = '#b45309';

export const CALORIMETER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240" role="img" aria-label="Coffee-cup calorimeter" class="lab-svg">
  <g stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none">
    <path d="M74 66h172l-14 126q-3 18-22 18H110q-19 0-22-18z" fill="${PAPER}"/>
    <path d="M74 66h172" stroke-width="3"/>
    <path d="M86 116h148l-10 70q-2 14-16 14H112q-14 0-16-14z" fill="rgba(185, 228, 238, 0.45)" data-liquid/>
    <path d="M246 96q28 0 28 22t-28 22" />
    <rect x="200" y="30" width="10" height="62" rx="4" fill="#f6f4ee" data-thermo-stem/>
    <circle cx="205" cy="98" r="8" fill="${AMBER}" data-thermo-bulb/>
    <rect x="40" y="150" width="34" height="34" rx="5" fill="#c9c2b2" data-sample-block/>
    <path d="M78 158h26M78 176h26" stroke="${TEAL}" stroke-width="3"/>
    <path d="M96 52q-16-18-34-14M214 52q16-18 34-14" stroke="${INK}" stroke-width="1.5" stroke-dasharray="4 4"/>
  </g>
  <text x="160" y="232" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" fill="#5c554a" data-stage-label>Coffee-cup calorimeter</text>
</svg>`;

export const BOMB_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220" role="img" aria-label="Bomb calorimeter" class="lab-svg">
  <g stroke="#231f20" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none">
    <rect x="70" y="34" width="180" height="150" rx="12" fill="#f6f4ee"/>
    <rect x="86" y="54" width="148" height="112" rx="8" fill="rgba(185, 228, 238, 0.45)"/>
    <rect x="128" y="70" width="64" height="72" rx="6" fill="#c9c2b2"/>
    <path d="M160 70V44M132 44h56" stroke-width="3"/>
    <path d="M86 150h148" stroke="#0f766e" stroke-width="3" stroke-dasharray="6 5"/>
    <path d="M250 80q30 12 0 44" stroke="#b45309" stroke-width="2"/>
  </g>
  <text x="160" y="210" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" fill="#5c554a">Oxygen bomb in a water bath · C_cal × ΔT</text>
</svg>`;

const mapY = (v, min, max) => 200 - ((v - min) / (max - min)) * 155;

export function energyProfileMarkup({ reactants = 0, products = -120, transition = 80 }) {
  const values = [reactants, products, transition];
  const min = Math.min(...values) - 30, max = Math.max(...values) + 30;
  const yR = mapY(reactants, min, max).toFixed(1);
  const yP = mapY(products, min, max).toFixed(1);
  const yT = mapY(transition, min, max).toFixed(1);
  const path = `M70 ${yR} C180 ${yR} 210 ${yT} 320 ${yT} C430 ${yT} 460 ${yP} 570 ${yP}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 240" role="img" aria-label="Reaction coordinate energy profile" class="lab-svg">
    <g stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="M50 20v180M50 200h560"/>
      <path d="${path}" stroke="${TEAL}" stroke-width="4"/>
      <path d="M70 ${yR}h500" stroke="#c9bda8" stroke-dasharray="5 5" stroke-width="1.5"/>
      <path d="M70 ${yP}h500" stroke="#c9bda8" stroke-dasharray="5 5" stroke-width="1.5"/>
      <circle cx="320" cy="${yT}" r="6" fill="${AMBER}"/>
      <path d="M320 ${yT}l-90 0" stroke="${AMBER}" stroke-width="2" stroke-dasharray="4 4"/>
    </g>
    <g font-family="system-ui, sans-serif" font-size="13" fill="${INK}">
      <text x="58" y="222">Reaction coordinate →</text>
      <text x="18" y="30">Energy</text>
      <text x="70" y="${Number(yR) - 10}">Reactants</text>
      <text x="500" y="${Number(yP) - 10}">Products</text>
      <text x="326" y="${Number(yT) - 10}" fill="${AMBER}">Transition state (Ea)</text>
    </g>
  </svg>`;
}

export function heatingCurveMarkup(segments, currentIndex = 0, temperature = -20) {
  const total = segments.length ? segments[segments.length - 1].endKj : 1;
  const px = (q) => 60 + (q / (total || 1)) * 520;
  const py = (t) => 220 - ((t + 20) / 140) * 170;
  const pts = [[0, -20]];
  for (const s of segments) pts.push([s.endKj, s.to]);
  const polyline = pts.map(([q, t]) => `${px(q).toFixed(1)},${py(t).toFixed(1)}`).join(' ');
  const cur = segments[currentIndex];
  const cx = cur ? px((cur.startKj + cur.endKj) / 2) : 60;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 260" role="img" aria-label="Heating curve for water" class="lab-svg">
    <g stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="M50 20v200M50 220h560"/>
      <polyline points="${polyline}" stroke="${TEAL}" stroke-width="4"/>
      <path d="M${cx.toFixed(1)} 20v200" stroke="${AMBER}" stroke-width="2" stroke-dasharray="5 5"/>
    </g>
    <g font-family="system-ui, sans-serif" font-size="13" fill="${INK}">
      <text x="56" y="252">Heat added (kJ) →</text>
      <text x="14" y="30">°C</text>
      <text x="${cx.toFixed(1)}" y="34" text-anchor="middle" fill="${AMBER}">${Number(temperature).toFixed(1)} °C</text>
      <text x="500" y="${py(0).toFixed(1)}">0 °C plateau</text>
      <text x="500" y="${py(100).toFixed(1)}">100 °C plateau</text>
    </g>
  </svg>`;
}
