// Quiz question renderers. Shared root keeps legacy CSS/JS selectors (.chk, .chk-q,
// .chk-opts, .chk-why) working; every non-MCQ body adds one [data-submit] button.
// No DOM work at import time — renderQuestion() only returns HTML strings.
import { normalizeQuestion } from './chemistry/quizGrading.js';
import { QUIZ_DIAGRAMS } from '../assets/quizVisualAssets.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const submit = '<button type="button" class="qz-submit" data-submit>Submit answer</button>';

function diagram(q, ghs) {
  let out = QUIZ_DIAGRAMS[q.diagram] || '';
  if (q.ghs !== undefined) {
    if (typeof ghs === 'function') out += ghs(q.ghs) || '';
    else if (typeof ghs === 'string') out += ghs;
  }
  return out;
}

function shell(q, label, ghs, body, ans = '') {
  return `<div class="chk" data-type="${q.type}" data-ans="${ans}">
    <p class="chk-q"><strong>${esc(label)}.</strong> ${diagram(q, ghs)}${q.q}</p>
    ${body}
    <p class="chk-why" role="status" aria-live="polite" hidden>${q.why || ''}</p>
  </div>`;
}

function renderMcq(q, label, ghs) {
  const body = `<div class="chk-opts">${(q.options || []).map((o, i) => `<button type="button" data-i="${i}">${o}</button>`).join('')}</div>`;
  return shell(q, label, ghs, body, q.answer);
}

function renderCategorize(q, label, ghs) {
  const items = q.items || [], buckets = q.buckets || [];
  const body = `<div class="qz-sort" role="group" aria-label="Sort the items into buckets">
    <div class="qz-items">${items.map((i) => `<button type="button" class="qz-item" data-item="${esc(i.id)}" aria-pressed="false" draggable="true">${i.label}</button>`).join('')}</div>
    <div class="qz-buckets">${buckets.map((b, i) => `<div class="qz-bucket" role="group" aria-label="${esc(b)}" data-bucket="${i}"><span class="qz-bucket-name">${b}</span><div class="qz-bucket-slot" data-slot="${i}"></div></div>`).join('')}</div>
  </div>${submit}`;
  return shell(q, label, ghs, body);
}

function renderMatch(q, label, ghs) {
  const pairs = q.pairs || [];
  // Deterministic non-identity order so the answer is not simply left[i] → right[i].
  const rights = pairs.length > 1 ? [...pairs].reverse() : pairs;
  const body = `<div class="qz-match" role="group" aria-label="Match each item on the left with its partner">
    <div class="qz-col qz-lefts">${pairs.map((p) => `<button type="button" class="qz-left" data-left="${esc(p.id)}" aria-pressed="false" draggable="true">${p.left}</button>`).join('')}</div>
    <div class="qz-col qz-rights">${rights.map((p) => `<button type="button" class="qz-right" data-right="${esc(p.id)}" data-value="${esc(p.right)}">${p.right}</button>`).join('')}</div>
  </div>${submit}`;
  return shell(q, label, ghs, body);
}

function renderSequence(q, label, ghs) {
  const steps = q.steps || [];
  const order = Array.isArray(q.displayOrder) && q.displayOrder.length === steps.length
    ? q.displayOrder : steps.map((_, i) => i);
  const body = `<ol class="qz-seq" role="group" aria-label="Steps in the correct order" data-seq>
    ${order.map((i) => `<li data-step-idx="${i}"><span class="qz-step-text">${steps[i] ?? ''}</span><span class="qz-seq-btns"><button type="button" data-move="up" aria-label="Move this step up">↑</button><button type="button" data-move="down" aria-label="Move this step down">↓</button></span></li>`).join('')}
  </ol>${submit}`;
  return shell(q, label, ghs, body);
}

function renderNumeric(q, label, ghs) {
  const units = q.units?.length ? q.units : [q.unit ?? ''];
  const body = `<div class="qz-numeric" role="group" aria-label="Enter a value and its unit">
    <label class="qz-field">Value<input type="text" inputmode="decimal" autocomplete="off" spellcheck="false" class="qz-num" data-num aria-label="Numeric answer"></label>
    <label class="qz-field">Unit<select class="qz-unit" data-unit>${units.map((u) => `<option value="${esc(u)}">${esc(u) || '—'}</option>`).join('')}</select></label>
  </div>${submit}`;
  return shell(q, label, ghs, body);
}

function renderVisualSelect(q, label, ghs) {
  const choices = q.choices || [];
  const body = `<div class="qz-regions" role="group" aria-label="Assign a choice to each labelled region">
    ${(q.regions || []).map((r) => `<label class="qz-region"><span>${r.label}</span><select data-region="${esc(r.id)}"><option value="">— choose —</option>${choices.map((c, i) => `<option value="${i}">${c}</option>`).join('')}</select></label>`).join('')}
  </div>${submit}`;
  return shell(q, label, ghs, body);
}

export function renderQuestion(raw, label = 'Quick check', ghs) {
  const q = normalizeQuestion(raw);
  switch (q.type) {
    case 'categorize': return renderCategorize(q, label, ghs);
    case 'match': return renderMatch(q, label, ghs);
    case 'sequence': return renderSequence(q, label, ghs);
    case 'numeric': return renderNumeric(q, label, ghs);
    case 'visual': return q.mode === 'select' ? renderVisualSelect(q, label, ghs) : renderMcq(q, label, ghs);
    case 'mcq':
    default: return renderMcq(q, label, ghs);
  }
}
