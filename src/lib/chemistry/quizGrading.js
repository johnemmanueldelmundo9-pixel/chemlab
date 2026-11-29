// Pure quiz grading. No DOM, no globals, no Math.random — safe to import in Node tests.
// Stage 2 contract: Brain/Sources/chemlab-quiz-types-spec.md §3–§4.
import { parseSig, countSigFigs, roundSig } from './sigfigs.js';
import { toScientific } from './notation.js';
import { UNITS, convert } from './units.js';
import { temperature } from './measure.js';

export const QUIZ_TYPES = ['mcq', 'categorize', 'match', 'sequence', 'numeric', 'visual'];

/* ---------- schema ------------------------------------------------------- */

export function normalizeQuestion(raw) {
  const q = raw && typeof raw === 'object' ? raw : {};
  const type = QUIZ_TYPES.includes(q.type) ? q.type : 'mcq';
  const n = { ...q, type };
  if (n.type === 'visual' && n.mode !== 'mcq' && n.mode !== 'select') n.mode = 'mcq';
  return n;
}

/* ---------- numeric input helpers --------------------------------------- */

const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };

// Accept 4.56e5, 4.56 × 10^5, 4.56 × 10⁵, 4.56 x 10^5 — all become "4.56e5".
export function normalizeSciText(raw) {
  return String(raw ?? '').trim()
    .replace(/[×x]/gi, '*')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]/g, (c) => SUP[c] ?? c)
    .replace(/\s+/g, '')
    .replace(/\*10\^?/g, 'e');
}

export function parseNumericValue(raw) {
  const s = normalizeSciText(raw);
  const m = s.match(/^([+-]?(?:\d+\.?\d*|\.\d+))(?:e([+-]?\d+))?$/i);
  if (!m) return null;
  const x = parseFloat(m[1]) * (m[2] === undefined ? 1 : 10 ** +m[2]);
  return Number.isFinite(x) ? x : null;
}

export function withinTolerance(x, a, tolerance = {}) {
  if (x === null || !Number.isFinite(x) || !Number.isFinite(a)) return false;
  const rel = tolerance.rel ?? 0.02;
  const abs = tolerance.abs ?? 1e-9;
  return Math.abs(x - a) <= Math.max(rel * Math.abs(a), abs);
}

// Quiz convention: bare '0' has no stated precision, but '0.0' states one
// significant figure. sigfigs.js intentionally returns null for both; this
// local reading keeps that pure helper untouched while honouring spec §4.5.
function quizSigCount(s) {
  const n = countSigFigs(s);
  if (n !== null) return n;
  if (/^0\.0+$/.test(s)) return s.split('.')[1].length;
  return null;
}

export function sigFigOK(q, raw) {
  const sf = q.sigFigs || {};
  const s = normalizeSciText(raw);
  if (sf.enforce) {
    const count = quizSigCount(s);
    if (count === null) return { ok: false, count: null, message: 'Show the precision (e.g. 0.0)' };
    const ok = count === sf.expected;
    return { ok, count, message: ok ? '' : `Use ${sf.expected} significant figures (you typed ${count}).` };
  }
  if (sf.enforcePlaces) {
    const p = parseSig(s);
    const places = p ? p.places : null;
    const ok = places === sf.decimalPlaces;
    return { ok, places, message: ok ? '' : `Use ${sf.decimalPlaces} decimal places (you typed ${places ?? 'none'}).` };
  }
  return { ok: true, count: quizSigCount(s), message: '' };
}

export function unitOK(q, unit) {
  const quantity = q.quantity || 'none';
  const canonical = q.unit ?? '';
  const chosen = String(unit ?? '');
  if (quantity === 'Temperature') return ['C', 'F', 'K'].includes(chosen) && ['C', 'F', 'K'].includes(canonical);
  if (quantity !== 'none' && UNITS[quantity]) return chosen in UNITS[quantity] && canonical in UNITS[quantity];
  return chosen === canonical;
}

export function formatAnswer(q) {
  const a = Number(q.answer);
  if (!Number.isFinite(a)) return String(q.answer ?? '');
  if (q.format === 'scientific') {
    const s = toScientific(String(a));
    if (s) return `${s.mantissa} × 10^${s.exp}`;
  }
  if (q.sigFigs?.expected != null) return roundSig(a, q.sigFigs.expected).text;
  if (q.sigFigs?.decimalPlaces != null) return a.toFixed(q.sigFigs.decimalPlaces);
  return String(a);
}

const join = (...parts) => parts.filter((x) => x !== '' && x != null).join(' ');

/* ---------- grading ------------------------------------------------------ */

function gradeChoice(q, response) {
  const options = q.options || [];
  const answer = q.answer;
  const index = response?.index;
  const correct = index === answer;
  const picked = options[index] ?? '';
  const correctLabel = options[answer] ?? '';
  const d = (q.distractors || []).find((x) => x.option === index && x.option !== answer);
  return {
    correct, credit: correct ? 1 : 0, picked, correctLabel, why: q.why || '',
    detail: { index, answer, misconception: d?.misconception || '' },
  };
}

function gradeCategorize(q, response, items, buckets) {
  const placed = response?.placed || {};
  const hits = items.filter((i) => placed[i.id] === i.bucket).length;
  const total = items.length;
  return {
    correct: total > 0 && hits === total,
    credit: total ? hits / total : 1,
    picked: items.map((i) => `${i.label} → ${buckets[placed[i.id]] ?? '—'}`).join('; '),
    correctLabel: items.map((i) => `${i.label} → ${buckets[i.bucket]}`).join('; '),
    why: q.why || '',
    detail: { hits, total, sort: items.map((i) => ({ label: i.label, placed: buckets[placed[i.id]] ?? '—', correct: buckets[i.bucket] })) },
  };
}

function gradeMatch(q, response) {
  const pairs = q.pairs || [];
  const linked = response?.linked || {};
  const hits = pairs.filter((p) => linked[p.id] === p.right).length;
  return {
    correct: pairs.length > 0 && hits === pairs.length,
    credit: pairs.length ? hits / pairs.length : 1,
    picked: pairs.map((p) => `${p.left} → ${linked[p.id] ?? '—'}`).join('; '),
    correctLabel: pairs.map((p) => `${p.left} → ${p.right}`).join('; '),
    why: q.why || '',
    detail: { hits, total: pairs.length },
  };
}

function gradeSequence(q, response) {
  const steps = q.steps || [];
  const order = Array.isArray(response?.order) ? response.order : [];
  const hits = order.filter((stepIndex, pos) => stepIndex === pos).length;
  const authored = steps.map((_, i) => i).join(',');
  return {
    correct: order.join(',') === authored && steps.length > 0,
    credit: steps.length ? hits / steps.length : 1,
    picked: order.map((i) => steps[i] ?? '—').join(' → '),
    correctLabel: steps.join(' → '),
    why: q.why || '',
    detail: { hits, total: steps.length, order },
  };
}

function gradeNumeric(q, response) {
  const raw = String(response?.value ?? '');
  const chosen = String(response?.unit ?? q.unit ?? '');
  const x = parseNumericValue(raw);
  const u = unitOK(q, chosen);
  let conv = x;
  if (x !== null && u) {
    if (q.quantity === 'Temperature') conv = temperature(x, chosen, q.unit);
    else if (q.quantity && q.quantity !== 'none' && UNITS[q.quantity]) conv = convert(x, q.quantity, chosen, q.unit);
  }
  const a = withinTolerance(conv, Number(q.answer), q.tolerance);
  const sig = sigFigOK(q, raw);
  const hasRule = !!(q.sigFigs?.enforce || q.sigFigs?.enforcePlaces);
  const correct = a && u && (!hasRule || sig.ok);
  const credit = hasRule
    ? 0.6 * (a ? 1 : 0) + 0.25 * (u ? 1 : 0) + 0.15 * (sig.ok ? 1 : 0)
    : 0.8 * (a ? 1 : 0) + 0.2 * (u ? 1 : 0);

  const rel = q.tolerance?.rel ?? 0.02;
  const abs = q.tolerance?.abs ?? 1e-9;
  const ratio = conv === null ? Infinity : Math.abs(conv - Number(q.answer)) / Math.max(Math.abs(Number(q.answer)), abs);
  const message = a
    ? ''
    : ratio <= 2 * rel
      ? 'Very close — check rounding and significant figures'
      : 'Recompute; carry full precision and round once at the end';
  const formula = q.quantity === 'Density' ? 'ρ = m ÷ V'
    : q.quantity === 'Temperature' ? 'K = °C + 273.15; °F = 1.8 × °C + 32'
      : q.formula || '';

  return {
    correct, credit,
    picked: join(raw.trim(), chosen),
    correctLabel: join(formatAnswer(q), q.unit),
    why: q.why || '',
    detail: { numericOK: a, unitOK: u, sigOK: sig.ok, hasRule, ratio, message, formula, sigMessage: sig.message },
  };
}

export function grade(rawQ, response = {}) {
  const q = normalizeQuestion(rawQ);
  switch (q.type) {
    case 'categorize': return gradeCategorize(q, response, q.items || [], q.buckets || []);
    case 'match': return gradeMatch(q, response);
    case 'sequence': return gradeSequence(q, response);
    case 'numeric': return gradeNumeric(q, response);
    case 'visual':
      return q.mode === 'select'
        ? gradeCategorize(q, response,
          (q.regions || []).map((r) => ({ id: r.id, label: r.label, bucket: r.answer })),
          q.choices || [])
        : gradeChoice(q, response);
    case 'mcq':
    default: return gradeChoice(q, response);
  }
}
