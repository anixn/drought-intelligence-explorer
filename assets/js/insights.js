/* ===========================================================================
 * insights.js — General-mode insight flashcard (Owner request 2026-12-13)
 * ---------------------------------------------------------------------------
 *  A rotating "Did you know" card on the General Overview. Every fact is
 *  either computed from the loaded record (counts over the shipped values —
 *  never invented, R3) or a standing guardrail (era honesty, the drought
 *  definition, "not an operational warning", R9/R2). The card exists only in
 *  General (data-x="general"); Scientific keeps the ask band.
 *
 *  Facts refresh on every rotation and on renderAll, so a changed district,
 *  month or indicator produces new numbers (R10: every number states its n).
 *  Wording goes through DIE.I18n.t(), so Hindi uses the same templates.
 * =========================================================================== */
(function () {
  'use strict';

  const DIE = (window.DIE = window.DIE || {});
  const ROTATE_MS = 8000;
  const THRESHOLD = -1.0;                 // the published moderate-class bound
  const $ = (id) => document.getElementById(id);
  const t = (key, vars) => (DIE.I18n && DIE.I18n.t ? DIE.I18n.t(key, vars) : key);

  let facts = [];
  let idx = 0;
  let timer = 0;
  let paused = false;
  let started = false;

  function ds() {
    return DIE.datasets ? DIE.datasets.get(DIE.state.indicator) : null;
  }
  function ym() {
    return DIE.Filters && DIE.Filters.dateYm ? DIE.Filters.dateYm() : null;
  }
  function districtId() {
    return DIE.state && DIE.state.districtId;
  }
  function districtName(id) {
    const reg = DIE.registry && DIE.registry.districts.get(id);
    return reg ? reg.name : id;
  }
  function monthLabel(m) {
    if (DIE.I18n && DIE.I18n.lang && DIE.I18n.lang() === 'hi') {
      return DIE.I18n.monthName(m);
    }
    return DIE.dates.monthsShort[m - 1];
  }

  /* ---- fact builders ----------------------------------------------------- */
  function factMonth() {
    const d = ds(); const y = ym();
    if (!d || !y) return null;
    const j = d.dateIndex.get(y);
    if (j === undefined) return null;
    let n = 0; let valid = 0;
    for (let i = 0; i < d.values.length; i++) {
      const v = d.values[i][j];
      if (Number.isFinite(v)) { valid++; if (v <= THRESHOLD) n++; }
    }
    if (!valid) return null;
    const [yy, mm] = y.split('-');
    return t('In {m} {y}, {n} of 724 districts were in drought.',
      { m: monthLabel(+mm), y: yy, n: n });
  }

  function factDistrict() {
    const d = ds(); const id = districtId();
    if (!d || !id || !d.districtIndex.has(id)) return null;
    const row = d.values[d.districtIndex.get(id)];
    let k = 0; let total = 0;
    for (let j = d.availableStartIndex; j <= d.availableEndIndex; j++) {
      const v = row[j];
      if (Number.isFinite(v)) { total++; if (v <= THRESHOLD) k++; }
    }
    if (!total || !k) return null;
    return t('{d} has spent {k} of the last {t} months in drought.',
      { d: districtName(id), k: k, t: total });
  }

  function factLongest() {
    const d = ds(); const id = districtId();
    if (!d || !id || !d.districtIndex.has(id)) return null;
    const row = d.values[d.districtIndex.get(id)];
    let best = 0; let bestEnd = -1; let run = 0;
    for (let j = d.availableStartIndex; j <= d.availableEndIndex; j++) {
      const v = row[j];
      if (Number.isFinite(v) && v <= THRESHOLD) {
        run++;
        if (run > best) { best = run; bestEnd = j; }
      } else {
        run = 0;
      }
    }
    if (best < 3) return null;   // shorter than the published minimum run
    return t('The longest drought here lasted {k} months (until {e}).',
      { k: best, e: d.dates[bestEnd] });
  }

  function factRecord() {
    const d = ds();
    const ind = DIE.indicatorById && DIE.indicatorById.get(DIE.state.indicator);
    if (!d || !ind) return null;
    return t('This explorer holds {n} monthly maps of 724 districts for {ind} since {s}.',
      { n: d.report.availableMonths, ind: ind.label, s: d.availableFrom });
  }

  const STATIC_FACTS = [
    function () {
      return t('A month counts as drought when the index reads −1.0 or lower — the moderate class or worse.');
    },
    function () {
      return t('This record runs 1901–2100 in three labelled eras — reconstruction, satellite-era observations, and model futures. They are never mixed.');
    },
    function () {
      return t('This is a research archive, not an operational warning. For live warnings, see IMD or the India Drought Monitor.');
    },
  ];

  function build() {
    const districtFirst = !!districtId();
    // A selected district leads with its own story; otherwise the month leads.
    const ordered = districtFirst
      ? [factDistrict, factLongest, factMonth, factRecord]
      : [factMonth, factRecord];
    facts = ordered.concat(STATIC_FACTS);
    if (idx >= facts.length) idx = 0;
  }

  /* ---- presentation ------------------------------------------------------ */
  function show(i) {
    const el = $('insightFact');
    if (!el || !facts.length) return;
    idx = ((i % facts.length) + facts.length) % facts.length;
    const fact = facts[idx];                 // evaluated at display time, so a
    el.classList.add('is-swapping');         // language switch re-translates
    window.setTimeout(function () {
      try { el.textContent = fact(); } catch (e) { console.error('[insights]', e); }
      el.classList.remove('is-swapping');
    }, prefersReduced() ? 0 : 160);
  }

  function prefersReduced() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function generalMode() {
    return document.documentElement.getAttribute('data-experience') === 'general';
  }

  function next() {
    if (!generalMode()) return;   // the card is Scientific-hidden; stay idle
    build();          // fresh numbers for the changed district/month/indicator
    show(idx + 1);
  }

  function start() {
    stop();
    if (prefersReduced()) return;   // static card; the next button still works
    timer = window.setInterval(function () {
      if (!paused) next();
    }, ROTATE_MS);
  }
  function stop() {
    if (timer) { window.clearTimeout(timer); window.clearInterval(timer); timer = 0; }
  }

  function init() {
    const card = $('insightCard');
    if (!card || started) return;
    started = true;
    build();
    show(0);
    const btn = $('insightNext');
    if (btn) btn.addEventListener('click', function () { next(); start(); });
    card.addEventListener('mouseenter', function () { paused = true; });
    card.addEventListener('mouseleave', function () { paused = false; });
    card.addEventListener('focusin', function () { paused = true; });
    card.addEventListener('focusout', function () { paused = false; });
    start();
    // A language switch must re-render the current fact in the new language.
    new MutationObserver(function () { if (facts[idx]) show(idx); }).observe(
      document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  /** Cheap refresh hook: recompute and repaint the current fact. */
  function refresh() {
    if (!started || !generalMode()) return;
    const keep = idx;
    build();
    show(keep);
  }

  DIE.Insights = { init: init, refresh: refresh, next: next };
})();
