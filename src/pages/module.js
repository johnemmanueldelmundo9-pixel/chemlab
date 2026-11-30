// Module page: a hub for the module's parts, plus an in-page reader that opens lessons, tools and the quiz.
// Everything happens inside renderModule(el, id), so the router needs no changes.
// Item ids match lib/progress.js: "lesson-1", "sim-1", "calc-1", "quiz".
import { MODULES, getModule, totalItems } from '../data/modules.js?v=20261130-sim-v23';
import { CONTENT } from '../data/content.js?v=20261130-sim-v23';
import { icon } from '../lib/icons.js?v=20261130-sim-v23';
import { getAll, markDone, moduleProgress } from '../lib/progress.js?v=20261130-sim-v23';
import { mountWidget } from '../lib/widgets.js?v=20261130-sim-v23';
import { setTopic } from '../lib/chatContext.js?v=20261130-sim-v23';
import { lessonSwitcher, lessonNav, startQuizBar, lessonVisuals } from './lesson.js?v=20261130-sim-v23';
import { ghsSvg } from '../assets/ghsAssets.js?v=20261130-sim-v23';
import { normalizeQuestion, grade } from '../lib/chemistry/quizGrading.js?v=20261130-sim-v23';
import { renderQuestion } from '../lib/quizTypes.js?v=20261130-sim-v23';
import { mountLessonParticles } from '../lib/lessonParticles.js?v=20261130-sim-v23';

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const named = (list, n, label, prefix) =>
  Array.from({ length: n }, (_, i) => ({ id: `${prefix}-${i + 1}`, name: list?.[i] || `${label} ${i + 1}` }));
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

function parts(m) {
  const o = m.outline || {}, p = m.plan;
  return [
    { key: 'lessons', title: 'Lessons', icon: 'book', blurb: 'Short explanations with worked examples and checks.', items: named(o.lessons, p.lessons, 'Lesson', 'lesson') },
    { key: 'sims', title: 'Simulations', icon: 'sliders', blurb: 'Change a setting and watch the chemistry respond.', items: named(o.sims, p.sims, 'Simulation', 'sim') },
    { key: 'calcs', title: 'Calculators', icon: 'calc', blurb: 'Step-by-step working for the maths in this module.', items: named(o.calcs, p.calcs, 'Calculator', 'calc') },
    { key: 'quiz', title: 'Quiz', icon: 'check', blurb: 'Instant feedback, with a review of anything you miss.', items: [{ id: 'quiz', name: 'Module quiz' }] },
  ].filter((s) => s.items.length && !(m.noQuiz && s.key === 'quiz'));
}

// An item opens only when the module is ready and its content exists.
const has = (m, id) => {
  if (m.status !== 'ready') return false;
  const c = CONTENT[m.id] || {};
  if (id === 'quiz') return !!c.quiz?.length;
  if (id.startsWith('lesson-')) return !!c.lessons?.[+id.slice(7) - 1];
  return !!c.tools?.[id];
};
const firstItem = (m) => (m.plan.lessons ? 'lesson-1' : m.plan.sims ? 'sim-1' : m.plan.calcs ? 'calc-1' : 'quiz');

// One delegate: legacy MCQ markup is unchanged, every quiz type shares the same root.
const check = (q, label = 'Quick check') => renderQuestion(q, label, ghsSvg);

/* ---------- quiz responses (delegated through data-* on .chk) ------------- */
function readResponse(box) {
  switch (box.dataset.type) {
    case 'categorize': {
      const placed = {};
      box.querySelectorAll('[data-placed]').forEach((n) => { placed[n.dataset.placed] = +n.dataset.bucket; });
      return { placed };
    }
    case 'match': {
      const linked = {};
      box.querySelectorAll('.qz-right[data-linked-for]').forEach((n) => { linked[n.dataset.linkedFor] = n.dataset.value; });
      return { linked };
    }
    case 'sequence':
      return { order: [...box.querySelectorAll('.qz-seq > li')].map((li) => +li.dataset.stepIdx) };
    case 'numeric':
      return { value: box.querySelector('[data-num]')?.value ?? '', unit: box.querySelector('[data-unit]')?.value ?? '' };
    case 'visual':
      if (box.querySelector('.qz-regions')) {
        const placed = {};
        box.querySelectorAll('[data-region]').forEach((sel) => {
          const i = sel.selectedIndex - 1;
          if (i >= 0) placed[sel.dataset.region] = i;
        });
        return { placed };
      }
      return { index: +box.querySelector('.chk-opts button.right')?.dataset.i };
    default:
      return { index: +box.querySelector('.chk-opts button.right')?.dataset.i };
  }
}

function assignItem(box, id, bucketEl) {
  if (!id || !bucketEl || box.dataset.locked) return;
  [...box.querySelectorAll('[data-placed]')].forEach((n) => { if (n.dataset.placed === id) n.remove(); });
  const chip = document.createElement('span');
  chip.className = 'qz-chip';
  chip.dataset.placed = id;
  chip.dataset.bucket = bucketEl.dataset.bucket;
  chip.textContent = [...box.querySelectorAll('.qz-item')].find((b) => b.dataset.item === id)?.textContent || id;
  bucketEl.querySelector('.qz-bucket-slot')?.appendChild(chip);
  delete box.dataset.sel;
  box.querySelectorAll('.qz-item').forEach((b) => b.setAttribute('aria-pressed', 'false'));
}

function linkPair(box, leftId, rightBtn) {
  if (!leftId || !rightBtn || box.dataset.locked) return;
  box.querySelectorAll('.qz-right[data-linked-for]').forEach((r) => {
    if (r.dataset.linkedFor === leftId || r === rightBtn) {
      delete r.dataset.linkedFor;
      r.removeAttribute('data-matched');
    }
  });
  rightBtn.dataset.linkedFor = leftId;
  rightBtn.setAttribute('data-matched', '');
  [...box.querySelectorAll('.qz-left')].find((b) => b.dataset.left === leftId)?.setAttribute('aria-pressed', 'false');
  delete box.dataset.left;
}

function block([t, a, b, c, variant]) {
  switch (t) {
    case 'h': return `<h2>${a}</h2>`;
    case 'p': return `<p>${a}</p>`;
    case 'list': return `<ul>${a.map((x) => `<li>${x}</li>`).join('')}</ul>`;
    case 'note': return `<aside class="note">${a}</aside>`;
    case 'table': return `<div class="tbl"><table><thead><tr>${a.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${b.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    case 'check': return check(a);
    case 'w': return `<div class="wd" data-w="${a}"></div>`;
    case 'img': return `<figure class="rd-fig"><img src="${a}" alt="${b || ''}" loading="lazy" onerror="this.closest('.rd-fig').outerHTML='';"><figcaption>${c || ''}</figcaption></figure>`;
    case 'ex': return variant === 'thermo'
      ? `<div class="ex thermo-tutorial"><p class="ex-t thermo-equation"><strong>Worked example: ${a}.</strong> ${b}</p>
      <ol class="ex-steps" aria-live="polite">${c.map((s, i) => `<li hidden><span class="thermo-step"><span class="thermo-step-num">Step ${i + 1}</span><span class="thermo-step-body">${s}</span></span></li>`).join('')}</ol>
      <button type="button" class="btn btn-ghost btn-sm" data-step>Show first step</button></div>`
      : `<div class="ex"><p class="ex-t"><strong>Worked example: ${a}.</strong> ${b}</p>
      <ol class="ex-steps" aria-live="polite">${c.map((s) => `<li hidden>${s}</li>`).join('')}</ol>
      <button type="button" class="btn btn-ghost btn-sm" data-step>Show first step</button></div>`;
    default: return '';
  }
}

export function renderModule(el, id, openItem) {
  const m = getModule(id);
  if (!m) return renderNotFound(el);
  const c = CONTENT[m.id] || {};
  // No overview screen: a bare #/module/<id> always opens the first real item.
  const target = openItem && has(m, openItem) ? openItem : firstItem(m);
  let view = null;
  const allItems = () => parts(m).flatMap((s) => s.items);
  const doneSet = () => new Set(getAll()[m.id] || []);
  const nextItem = () => { const d = doneSet(); return allItems().find((it) => has(m, it.id) && !d.has(it.id)); };

  /* ---------- hub ---------- */
  function hub() {
    el.__chemParticleCleanup?.(); el.__chemParticleCleanup = null;
    const ready = m.status === 'ready', done = doneSet(), sections = parts(m), p = moduleProgress(m);
    const nx = nextItem(), started = done.size > 0;
    const missing = sections.some((s) => s.items.some((it) => !has(m, it.id)));
    const i = MODULES.findIndex((x) => x.id === m.id), prev = MODULES[i - 1], next = MODULES[i + 1];
    const { lessons, sims, calcs } = m.plan, ref = c.reference;
    const cta = nx
      ? `<button type="button" class="btn btn-primary" data-open="${nx.id}">${started ? 'Continue' : 'Start'}: ${nx.name}</button>`
      : ready ? '<p class="mod-done">All activities complete. Nicely done!</p>' : '';

    el.innerHTML = `
    <div class="mod-page" style="--h:${m.hue}">
      <section class="mod-hero"><div class="container">
        <a class="back" href="#/modules">\u2190 All modules</a>
        <div class="mod-hero-grid">
          <div class="mod-hero-text">
            <p class="eyebrow">Course module</p>
            <h1>${m.title}</h1>
            <p class="mod-lead">${m.blurb}</p>
            <div class="mod-topics" aria-label="Topics">${m.topics.map((t) => `<span class="chip">${t}</span>`).join('')}</div>
            ${cta ? `<div class="mod-cta">${cta}</div>` : ''}
          </div>
          <aside class="mod-summary" aria-label="Your progress in this module">
            <span class="mod-summary-icon">${icon(m.icon)}</span>
            <strong>${p.pct}% complete</strong>
            <div class="progress" role="progressbar" aria-label="${m.title} progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.pct}"><i style="width:${p.pct}%"></i></div>
            <span class="mod-summary-meta">${p.done} of ${totalItems(m)} activities</span>
            <span class="badge ${ready ? '' : 'badge-soon'}">${ready ? 'Open' : 'Coming soon'}</span>
          </aside>
        </div>
      </div></section>
      <section class="section mod-parts"><div class="container">
        ${missing ? `<div class="mod-coming">${icon('flask')}<p><strong>${ready ? 'Some parts are still being written.' : 'This module is being built.'}</strong> Planned: ${plural(lessons, 'lesson')}${sims ? `, ${plural(sims, 'simulation')}` : ''}${calcs ? `, ${plural(calcs, 'calculator')}` : ''} and a quiz.</p></div>` : ''}
        <div class="section-head"><h2>${ready ? 'What\u2019s in this module' : 'What will be in this module'}</h2><p>Work through the parts in order, or jump to the one you need.</p></div>
        <div class="mod-outline">${sections.map((s) => `
          <section class="mod-group" data-key="${s.key}" aria-labelledby="mc-${s.key}">
            <header class="mod-group-head">
              <span class="mod-group-icon">${icon(s.icon)}</span>
              <div><h3 id="mc-${s.key}">${s.title}</h3><p>${s.blurb}</p></div>
              <span class="mod-group-count">${s.items.filter((it) => done.has(it.id)).length}/${s.items.length}</span>
            </header>
            <ul class="mod-list">${s.items.map((it) => {
              const tick = done.has(it.id) ? `<span class="mi-state" data-done="1">${icon('check')}<span class="sr-only">Completed</span></span>` : '<span class="mi-state" aria-hidden="true"></span>';
              const meta = it.id === 'quiz' && c.quiz?.length ? `<span class="mi-meta">${c.quiz.length} questions</span>` : '';
              return has(m, it.id)
                ? `<li><button type="button" class="mod-item" data-open="${it.id}">${tick}<span class="mi-name">${it.name}</span>${meta}</button></li>`
                : `<li><span class="mod-item is-soon">${tick}<span class="mi-name">${it.name}</span><span class="badge badge-soon">Soon</span></span></li>`;
            }).join('')}</ul>
          </section>`).join('')}</div>
        ${ready && ref ? `
        <details class="ref"><summary>Quick reference: key terms and formulas</summary>
          <div class="ref-grid">
            <dl>${ref.terms.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl>
            <div class="tbl"><table><thead><tr><th scope="col">${ref.head?.[0] || 'Formula'}</th><th scope="col">${ref.head?.[1] || 'Rule'}</th></tr></thead><tbody>${ref.formulas.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table></div>
          </div>
        </details>` : ''}
      </div></section>
      <nav class="container mod-pager" aria-label="Other modules">
        ${prev ? `<a class="mod-pager-link" href="#/module/${prev.id}"><small>Previous module</small><span>${prev.title}</span></a>` : '<span></span>'}
        ${next ? `<a class="mod-pager-link is-next" href="#/module/${next.id}"><small>Next module</small><span>${next.title}</span></a>` : '<span></span>'}
      </nav>
    </div>`;
  }

  /* ---------- reader ---------- */
  function startQuiz() {
    view.i = 0; view.score = 0; view.saved = false; view.wrong = [];
    view.qs = shuffle(c.quiz).map((raw) => {
      const q = normalizeQuestion(raw);
      // Only MCQ (and visual:mcq) own an options array; every other type keeps its
      // authored order because its renderer owns its own ordering (spec §3.2).
      if (q.type === 'mcq' || (q.type === 'visual' && q.mode === 'mcq')) {
        const order = shuffle(q.options.map((_, k) => k));
        return { ...q, options: order.map((k) => q.options[k]), answer: order.indexOf(q.answer) };
      }
      return q;
    });
  }

  function quizBody() {
    const qs = view.qs;
    if (view.i >= qs.length) {
      const pct = Math.round((view.score / qs.length) * 100), pass = pct >= 70;
      if (pass && !view.saved) { markDone(m.id, 'quiz'); view.saved = true; }
      const review = view.wrong.length ? `<h2>Review your mistakes</h2>${view.wrong.map((w) => `
        <div class="rev"><p class="rev-q">${w.q}</p><p>Your answer: <span class="rev-bad">${w.picked}</span><br>Correct answer: <span class="rev-ok">${w.correct}</span></p><p>${w.why}</p></div>`).join('')}` : '<p>No mistakes. Perfect score!</p>';
      return `<div class="note"><p><strong>${view.score} of ${qs.length} correct (${pct}%).</strong> ${pass ? 'Quiz complete: it now counts toward your progress.' : 'Score 70% or more to complete the quiz. Review the answers below, revisit the lessons and try again.'}</p></div>${review}
        <div class="rd-actions"><button type="button" class="btn btn-ghost" data-retry>Try again</button><a class="btn btn-primary" href="#/">Back to home</a></div>`;
    }
    return `<p class="wd-label">Question ${view.i + 1} of ${qs.length}</p>
      <div class="progress rd-prog" role="progressbar" aria-label="Quiz progress" aria-valuemin="0" aria-valuemax="${qs.length}" aria-valuenow="${view.i}"><i style="width:${(view.i / qs.length) * 100}%"></i></div>
      ${check(qs[view.i], 'Choose one')}
      <div class="rd-actions"><button type="button" class="btn btn-primary" data-next hidden>${view.i === qs.length - 1 ? 'See score' : 'Next question'}</button></div>`;
  }

  // Binary score only; partial credit stays in feedback and never reaches view.score.
  function finishAnswer(box, q, g, isQuizQuestion) {
    box.dataset.locked = '1';
    const why = box.querySelector('.chk-why');
    if (why) {
      why.hidden = false;
      why.insertAdjacentText('afterbegin', g.correct ? 'Correct. ' : 'Not quite. ');
      if (g.detail?.message) why.insertAdjacentText('beforeend', ` ${g.detail.message}`);
      if (!g.correct && g.detail?.sigMessage) why.insertAdjacentText('beforeend', ` ${g.detail.sigMessage}`);
      if (!g.correct && g.detail?.total > 1) why.insertAdjacentText('beforeend', ` ${g.detail.hits} of ${g.detail.total} parts correct.`);
    }
    if (isQuizQuestion) {
      view.score += g.correct ? 1 : 0;
      if (!g.correct) view.wrong.push({ q: q.q, picked: g.picked, correct: g.correctLabel, why: g.why });
      const next = el.querySelector('[data-next]');
      if (next) { next.hidden = false; next.focus(); }
    }
  }

  /* ---------- desktop rail: the module's contents, always one click away ---------- */
  function rail(itemId) {
    const done = doneSet(), p = moduleProgress(m);
    const groups = parts(m).map((s) => {
      const rows = s.items.map((it, i) => {
        const open = has(m, it.id), cur = it.id === itemId;
        const tick = done.has(it.id)
          ? `<span class="mi-state" data-done="1">${icon('check')}<span class="sr-only">Completed</span></span>`
          : '';
        const n = `<span class="ri-n">${String(i + 1).padStart(2, '0')}</span>`;
        return open
          ? `<li><a class="rd-rail-item" href="#/module/${m.id}?item=${it.id}"${cur ? ' aria-current="page"' : ''}>${n}<span class="ri-name">${it.name}</span>${tick}</a></li>`
          : `<li><span class="rd-rail-item is-soon">${n}<span class="ri-name">${it.name}</span><span class="ri-soon">Soon</span></span></li>`;
      }).join('');
      return `<p class="rd-rail-group">${s.title}</p><ul class="rd-rail-list">${rows}</ul>`;
    }).join('');
    return `<aside class="rd-rail" aria-label="Contents of ${m.title}">
      <a class="rd-rail-back" href="#/">\u2190 All modules</a>
      <p class="eyebrow">Course module</p>
      <p class="rd-rail-title">${m.title}</p>
      <div class="rd-rail-prog">
        <div class="progress" role="progressbar" aria-label="${m.title} progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.pct}"><i style="width:${p.pct}%"></i></div>
        <span>${p.done} of ${totalItems(m)} activities done</span>
      </div>
      ${groups}
    </aside>`;
  }

  // Mobile activity navigator: the desktop rail is hidden below 1080px,
  // so expose every lesson / simulation / calculator / quiz as a compact bar.
  function mobileActivities(itemId) {
    const ready = m.status === 'ready';
    return `<nav class="mobile-activities" aria-label="Activities in ${m.title}">
      ${parts(m).map((s) => `<div class="ma-group">
        <p class="ma-label">${s.title}</p>
        <div class="ma-items">${s.items.map((it) => {
          const cur = it.id === itemId, ok = ready && has(m, it.id);
          return ok
            ? `<a class="ma-item${cur ? ' is-current' : ''}" href="#/module/${m.id}?item=${it.id}"${cur ? ' aria-current="page"' : ''}>${it.name}</a>`
            : `<span class="ma-item is-soon">${it.name} · soon</span>`;
        }).join('')}</div>
      </div>`).join('')}
    </nav>`;
  }

  function reader() {
    el.__chemParticleCleanup?.(); el.__chemParticleCleanup = null;
    const itemId = view.id, isQuiz = itemId === 'quiz', item = allItems().find((it) => it.id === itemId);
    const kind = isQuiz ? 'Quiz' : itemId.startsWith('lesson') ? 'Lesson' : itemId.startsWith('sim') ? 'Simulation' : 'Calculator';
    const idx = isQuiz ? '' : ` ${itemId.split('-')[1]} of ${m.plan[itemId.startsWith('lesson') ? 'lessons' : itemId.startsWith('sim') ? 'sims' : 'calcs']}`;
    let body = '', title = item.name, mins = 0;
    if (itemId.startsWith('lesson-')) {
      const li = +itemId.slice(7) - 1;
      const L = c.lessons[li]; title = L.title;
      const words = L.blocks.map((b) => b.slice(1).map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ')).join(' ').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
      mins = Math.max(1, Math.round(words / 200));
      const hasImg = L.blocks.some((b) => b[0] === 'img');
      const canQuiz = !m.noQuiz && !!c.quiz?.length;
      body = lessonSwitcher(m, li)
        + (hasImg ? '' : lessonVisuals(m, li))
        + L.blocks.map(block).join('')
        + startQuizBar(m, canQuiz)
        + lessonNav(m, li)
        + `<div class="rd-actions"><button type="button" class="btn btn-primary" data-finish="${itemId}">Mark complete and continue</button><a class="btn btn-ghost" href="#/">Back to home</a></div>`;
    } else if (isQuiz) {
      body = quizBody();
    } else {
      const t = c.tools[itemId]; title = t.title;
      body = `<p>${t.intro}</p><div class="wd" data-w="${t.widget}"${t.focus ? ` data-focus="${t.focus}"` : ''}></div><div class="rd-actions"><button type="button" class="btn btn-primary" data-finish="${itemId}">Mark as done</button><a class="btn btn-ghost" href="#/">Back to home</a></div>`;
    }
    const meta = [`${kind}${idx}`].concat(mins ? [`${mins} min read`] : []).map((x) => `<span>${x}</span>`).join(' <span class="rd-meta-sep">\u00b7</span> ');
    el.innerHTML = `
    <div class="mod-page" style="--h:${m.hue}">
      <div class="container rd-shell">
        ${rail(itemId)}
        <article class="rd rd-main">
          <a class="rd-back" href="#/">\u2190 All modules</a>
          ${mobileActivities(itemId)}
          <p class="eyebrow rd-meta">${meta}</p>
          <h1 tabindex="-1">${title}</h1>
          ${body}
          ${c.reference ? `<details class="ref"><summary>Quick reference: key terms and formulas</summary>
            <div class="ref-grid">
              <dl>${(c.reference.terms || []).map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl>
              <div class="tbl"><table><thead><tr><th scope="col">${c.reference.head?.[0] || 'Formula'}</th><th scope="col">${c.reference.head?.[1] || 'Rule'}</th></tr></thead><tbody>${(c.reference.formulas || []).map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table></div>
            </div>
          </details>` : ''}
        </article>
      </div>
    </div>`;
    el.querySelectorAll('.wd').forEach((n) => mountWidget(n.dataset.w, n));
    if (m.id === 'basic-concepts' && itemId === 'lesson-2') el.__chemParticleCleanup = mountLessonParticles(el);
    setTopic(isQuiz ? `Taking the quiz for ${m.title}` : `Studying ${title} in ${m.title}`);
  }

  const paint = () => reader();
  const top = () => { scrollTo(0, 0); el.querySelector('h1')?.focus({ preventScroll: true }); };

  function open(itemId, push) {
    view = { id: itemId, pushed: view?.pushed || false };
    if (itemId === 'quiz') startQuiz();
    if (push && !view.pushed) { history.pushState({ chemlabReader: 1 }, ''); view.pushed = true; }
    paint(); top();
  }
  function leave() { location.hash = '#/'; }

  /* One handler per event type; assigned (not added) so re-rendering never stacks listeners. */
  let dragId = null, dragKind = null;

  el.onclick = (e) => {
    const op = e.target.closest('[data-open]');
    if (op) { open(op.dataset.open, true); return; }
    if (e.target.closest('[data-back]')) { leave(); return; }
    const fin = e.target.closest('[data-finish]');
    if (fin) { markDone(m.id, fin.dataset.finish); const nx = nextItem(); if (nx) open(nx.id, false); else leave(); return; }
    if (e.target.closest('[data-retry]')) { startQuiz(); paint(); top(); return; }
    if (e.target.closest('[data-next]')) { view.i++; paint(); top(); return; }
    const st = e.target.closest('[data-step]');
    if (st) {
      const ex = st.closest('.ex'), li = ex.querySelector('li[hidden]');
      if (li) li.hidden = false;
      const left = ex.querySelectorAll('li[hidden]').length;
      if (left) st.textContent = 'Show next step'; else st.hidden = true;
      return;
    }

    const sub = e.target.closest('[data-submit]');
    if (sub) {
      const box = sub.closest('.chk');
      if (!box || box.dataset.locked) return;
      const isQuizQuestion = view?.id === 'quiz';
      const q = isQuizQuestion ? view.qs[view.i] : null;
      const fallback = { type: box.dataset.type, q: box.querySelector('.chk-q')?.textContent || '', why: box.querySelector('.chk-why')?.textContent || '' };
      finishAnswer(box, q || fallback, grade(q || fallback, readResponse(box)), isQuizQuestion);
      return;
    }

    const item = e.target.closest('.qz-item');
    if (item) {
      const box = item.closest('.chk');
      if (box.dataset.locked) return;
      const wasOn = item.getAttribute('aria-pressed') === 'true';
      box.querySelectorAll('.qz-item').forEach((b) => b.setAttribute('aria-pressed', 'false'));
      if (wasOn) delete box.dataset.sel;
      else { item.setAttribute('aria-pressed', 'true'); box.dataset.sel = item.dataset.item; }
      return;
    }
    const bucket = e.target.closest('.qz-bucket');
    if (bucket) { assignItem(bucket.closest('.chk'), bucket.closest('.chk')?.dataset.sel, bucket); return; }

    const left = e.target.closest('.qz-left');
    if (left) {
      const box = left.closest('.chk');
      if (box.dataset.locked) return;
      const wasOn = left.getAttribute('aria-pressed') === 'true';
      box.querySelectorAll('.qz-left').forEach((b) => b.setAttribute('aria-pressed', 'false'));
      if (wasOn) delete box.dataset.left;
      else { left.setAttribute('aria-pressed', 'true'); box.dataset.left = left.dataset.left; }
      return;
    }
    const right = e.target.closest('.qz-right');
    if (right) { linkPair(right.closest('.chk'), right.closest('.chk')?.dataset.left, right); return; }

    const mv = e.target.closest('[data-move]');
    if (mv) {
      const box = mv.closest('.chk');
      if (box.dataset.locked) return;
      const li = mv.closest('li'), list = li?.parentElement;
      if (!list) return;
      if (mv.dataset.move === 'up' && li.previousElementSibling) list.insertBefore(li, li.previousElementSibling);
      else if (mv.dataset.move === 'down' && li.nextElementSibling) list.insertBefore(li.nextElementSibling, li);
      return;
    }

    const opt = e.target.closest('.chk-opts button');
    if (opt) {
      const box = opt.closest('.chk');
      if (box.dataset.locked) return;
      const rightIdx = +box.dataset.ans;
      const isQuizQuestion = view?.id === 'quiz';
      const q = isQuizQuestion ? view.qs[view.i] : normalizeQuestion({
        q: box.querySelector('.chk-q')?.textContent || '',
        options: [...box.querySelectorAll('.chk-opts button')].map((b) => b.textContent),
        answer: rightIdx,
        why: box.querySelector('.chk-why')?.textContent || '',
      });
      const g = grade(q, { index: +opt.dataset.i });
      box.querySelectorAll('.chk-opts button').forEach((b) => { b.disabled = true; if (+b.dataset.i === rightIdx) b.classList.add('right'); });
      if (!g.correct) opt.classList.add('wrong');
      finishAnswer(box, q, g, isQuizQuestion);
    }
  };

  el.oninput = (e) => { const why = e.target.closest?.('.chk')?.querySelector('.chk-why'); if (why && !why.hidden) why.hidden = true; };
  el.onchange = () => {};
  el.onkeydown = (e) => {
    if (e.key === 'Enter' && e.target.matches?.('[data-num]')) {
      const btn = e.target.closest('.chk')?.querySelector('[data-submit]');
      if (btn) { e.preventDefault(); btn.click(); }
    }
  };
  el.ondragstart = (e) => {
    const item = e.target.closest?.('.qz-item, .qz-left');
    if (!item) return;
    const box = item.closest('.chk');
    if (box.dataset.locked) { e.preventDefault(); return; }
    dragKind = item.classList.contains('qz-left') ? 'left' : 'item';
    dragId = dragKind === 'left' ? item.dataset.left : item.dataset.item;
    e.dataTransfer?.setData('text/plain', dragId);
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
  };
  el.ondragover = (e) => {
    const target = e.target.closest?.('.qz-bucket, .qz-right');
    if (target && dragId && !target.closest('.chk')?.dataset.locked) e.preventDefault();
  };
  el.ondrop = (e) => {
    const target = e.target.closest?.('.qz-bucket, .qz-right');
    if (!target || !dragId) return;
    e.preventDefault();
    const box = target.closest('.chk');
    if (!box || box.dataset.locked) { dragId = null; return; }
    if (target.classList.contains('qz-bucket') && dragKind === 'item') assignItem(box, dragId, target);
    else if (target.classList.contains('qz-right') && dragKind === 'left') linkPair(box, dragId, target);
    dragId = null; dragKind = null;
  };

  open(target, false);
}

export function renderNotFound(el) {
  el.innerHTML = `<div class="container module-page"><h1>Page not found</h1><p><a href="#/">Back to home</a></p></div>`;
}
