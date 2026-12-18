/* ===========================================================================
 * i18n.js — language layer and General-mode wording (D28)
 * ---------------------------------------------------------------------------
 *  One engine, two dictionaries, both keyed by the exact rendered English
 *  string (or attribute value):
 *    · assets/i18n/hi.json        — Hindi (Devanagari) chrome;
 *    · assets/i18n/simple-en.json — plainer English wording for General mode.
 *
 *  Invariants:
 *    - numbers, dates in data, district/state names, indicator codes, units,
 *      chart internals, citation strings, export headers and code stay
 *      English — they are never dictionary keys and exports never touch the
 *      DOM (R2/R10/D15);
 *    - a missing key falls back to the English text by construction, so a
 *      partial dictionary can never blank the interface;
 *    - the original text is kept on the node, so switching back is lossless;
 *    - `scripts/i18n_audit.py --check` fails CI on any chrome string that is
 *      neither translated nor explicitly allow-listed as English.
 * =========================================================================== */
(function () {
  'use strict';

  const DIE = (window.DIE = window.DIE || {});
  const KEY = 'die.language';
  const LANGS = ['en', 'hi'];
  const ATTRS = ['title', 'label', 'aria-label', 'placeholder', 'data-tip-title', 'data-tip-body', 'data-tip-short'];
  const SKIP = 'script,style,svg,code,pre,kbd,samp,.mono,[data-i18n-skip]';
  const SCOPES = ['#topbar', '#sidebar', '#workspace', '#detailsDrawer', '#notePop', '#toastStack', '#navTip', '#expChooser', 'footer',
    // the boot / failure overlay is chrome too: its Retry, Diagnostics and
    // Copy diagnostics labels must read in the chosen language even when the
    // data failed to load (row 112)
    '#bootOverlay'];
  const MONTHS_HI = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून',
    'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
  const $ = (id) => document.getElementById(id);

  let lang = 'en';
  let hi = null;      // { text: {}, attrs: {}, meta: {} }
  let simple = null;  // { text: {}, attrs: {} }
  let applying = false;
  let scheduled = 0;
  let observer = null;
  let pendingNodes = [];

  function normalise(v) {
    v = String(v == null ? '' : v).toLowerCase();
    return LANGS.indexOf(v) >= 0 ? v : null;
  }

  function stored() {
    try { return normalise(localStorage.getItem(KEY)); } catch (e) { return null; }
  }

  function persist(v) {
    try { localStorage.setItem(KEY, v); } catch (e) { /* private mode */ }
  }

  function urlLang() {
    try {
      const q = new URLSearchParams(location.search);
      const h = String(location.hash || '').split('?')[1] || '';
      return normalise(q.get('lang')) || normalise(new URLSearchParams(h).get('lang'));
    } catch (e) { return null; }
  }

  function stripSearchLang() {
    try {
      const u = new URL(location.href);
      if (!u.searchParams.has('lang')) return;
      u.searchParams.delete('lang');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (e) { /* ignore */ }
  }

  function experienceMode() {
    return document.documentElement.getAttribute('data-experience') || 'scientific';
  }

  function versioned(path) {
    const v = (typeof window.ASSET_VERSION === 'string') ? window.ASSET_VERSION : null;
    return v ? path + '?v=' + v : path;
  }

  function loadJSON(path) {
    return fetch(versioned(path), { cache: 'force-cache' })
      .then(function (r) { if (!r.ok) throw new Error(path + ' -> ' + r.status); return r.json(); });
  }

  /* ---- dictionaries active right now ------------------------------------ */
  function textDict() {
    if (lang === 'hi') return hi && hi.text ? hi.text : null;
    if (experienceMode() === 'general') return simple && simple.text ? simple.text : null;
    return null;
  }

  function attrDict() {
    if (lang === 'hi') return hi && hi.attrs ? hi.attrs : null;
    if (experienceMode() === 'general') return simple && simple.attrs ? simple.attrs : null;
    return null;
  }

  /* ---- apply / restore --------------------------------------------------- */
  function walkText(root, dict) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let n;
    while ((n = walker.nextNode())) {
      const parent = n.parentElement;
      if (!parent || parent.closest(SKIP)) continue;
      const raw = n.nodeValue;
      if (!raw || !raw.trim()) continue;
      if (n.__dieI18n !== undefined) continue;           // already translated
      const key = raw.replace(/\s+/g, ' ').trim();
      const rep = dict[key];
      if (rep === undefined || rep === key) continue;
      const lead = raw.slice(0, raw.length - raw.replace(/^\s+/, '').length);
      const trail = raw.slice(raw.replace(/\s+$/, '').length);
      n.__dieI18n = raw;
      n.nodeValue = lead + rep + trail;
    }
  }

  function walkAttrs(root, dict) {
    let base = root;
    if (base.nodeType !== 1) {
      base = base.parentElement;   // a text node carries no attributes
      if (!base) return;
    }
    const els = [base].concat(Array.prototype.slice.call(base.querySelectorAll('*')));
    for (let i = 0; i < els.length; i++) {
      const el = els[i];
      for (let a = 0; a < ATTRS.length; a++) {
        const attr = ATTRS[a];
        const val = el.getAttribute(attr);
        if (!val) continue;
        // Track both sides per attribute: the English source and the value we
        // wrote. `out === val` means the attribute still holds our translation;
        // anything else (a JS writer put the English back, or never translated
        // it) must go through the dictionary again. A per-element guard cannot
        // work here — experience.js rewrites the mode toggle's aria-label on
        // every switch (row 113).
        const rec = el.__dieAttr && el.__dieAttr[attr];
        if (rec && rec.out === val) continue;
        // `dict` here is hi.attrs (the attribute-value dictionary). A value
        // written by JavaScript at runtime often exists only in hi.text —
        // experience.js builds `'Switch to ' + next + ' view'`, which is a text
        // key — so fall back to the text dictionary before giving up.
        let rep = dict[val];
        if (rep === undefined || rep === val) {
          const td = textDict();
          if (td) rep = td[val];
        }
        if (rep === undefined || rep === val) continue;
        el.__dieAttr = el.__dieAttr || {};
        el.__dieAttr[attr] = { src: val, out: rep };
        el.setAttribute(attr, rep);
      }
    }
  }

  function restore(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let n;
    while ((n = walker.nextNode())) {
      if (n.__dieI18n !== undefined) {
        n.nodeValue = n.__dieI18n;
        delete n.__dieI18n;
      }
    }
    let base = root;
    if (base.nodeType !== 1) {
      base = base.parentElement;
      if (!base) return;
    }
    const els = [base].concat(Array.prototype.slice.call(base.querySelectorAll('*')));
    els.forEach(function (el) {
      if (!el.__dieAttr) return;
      Object.keys(el.__dieAttr).forEach(function (attr) {
        const rec = el.__dieAttr[attr];
        // Only undo our own write. If JavaScript replaced the attribute after
        // us, that newer value is the truth and must not be clobbered.
        if (el.getAttribute(attr) === rec.out) el.setAttribute(attr, rec.src);
      });
      delete el.__dieAttr;
    });
  }

  /** Translate (or restore) one subtree under the currently active dicts. */
  function apply(root) {
    const target = root || document.body;
    if (!target) return;
    applying = true;
    try {
      restore(target);
      const dict = textDict();
      if (dict) walkText(target, dict);
      const attrs = attrDict();
      if (attrs) walkAttrs(target, attrs);
    } catch (e) { console.error('[i18n]', e); }
    applying = false;
  }

  function applyAll() {
    SCOPES.forEach(function (sel) {
      const el = document.querySelector(sel);
      if (el) apply(el);
    });
  }

  /* ---- observer for lazily rendered panels ------------------------------- */
  function schedule() {
    if (scheduled) return;
    scheduled = window.setTimeout(function () {
      scheduled = 0;
      // A mutation that lands while a translation pass is running must be
      // retried, never dropped: keep pendingNodes and reschedule next tick.
      if (applying) { schedule(); return; }
      const dict = textDict();
      const attrs = attrDict();
      if (!dict && !attrs) return;
      applying = true;
      try {
        // Only subtrees that changed since the last pass are walked; restore()
        // is skipped here so text an engine just wrote is not reverted first.
        const pending = pendingNodes;
        pendingNodes = [];
        pending.forEach(function (n) {
          if (dict) walkText(n, dict);
          if (attrs) walkAttrs(n, attrs);
        });
      } catch (e) { console.error('[i18n]', e); }
      applying = false;
    }, 60);
  }

  function observe() {
    if (observer || typeof MutationObserver === 'undefined') return;
    observer = new MutationObserver(function (records) {
      if (applying) return;
      for (let i = 0; i < records.length; i++) {
        const r = records[i];
        if (r.type === 'characterData') {
          if (r.target && r.target.parentElement && !r.target.parentElement.closest(SKIP)) {
            pendingNodes.push(r.target.parentElement);
          }
          continue;
        }
        if (r.type === 'attributes') {
          // A JS writer rewrote an aria-label / title / data-tip-* after boot
          // (mode toggle, language toggle, map export button). The value is
          // English again, so it has to go back through walkAttrs.
          if (r.target && !(r.target.closest && r.target.closest(SKIP))) {
            pendingNodes.push(r.target);
          }
          continue;
        }
        for (let j = 0; j < r.addedNodes.length; j++) {
          const n = r.addedNodes[j];
          // A text node cannot be a TreeWalker root (nextNode() would skip the
          // root itself), so a textContent replacement — e.g. experience.js
          // rewriting the mode button — must enqueue its parent element.
          if (n.nodeType === 3) {
            if (n.parentElement && !n.parentElement.closest(SKIP)) {
              pendingNodes.push(n.parentElement);
            }
            continue;
          }
          if (n.nodeType === 1 && n.closest && n.closest(SKIP)) continue;
          pendingNodes.push(n);
        }
      }
      if (pendingNodes.length) schedule();
    });
    SCOPES.forEach(function (sel) {
      const el = document.querySelector(sel);
      if (el) {
        observer.observe(el, {
          childList: true,
          subtree: true,
          characterData: true,
          attributes: true,
          attributeFilter: ATTRS
        });
      }
    });
  }

  /* ---- public surface ----------------------------------------------------- */
  function label() {
    const btn = $('langToggle');
    const label = $('langToggleLabel');
    if (!btn) return;
    const next = lang === 'en' ? 'हिंदी' : 'EN';
    if (label) label.textContent = next;
    btn.setAttribute('aria-label', lang === 'en' ? 'Switch language to Hindi' : 'Switch language to English');
    btn.setAttribute('data-tip-title', lang === 'en' ? 'Language / भाषा' : 'Language');
    btn.setAttribute('data-tip-body', lang === 'en'
      ? 'Switch the interface language. Numbers, charts, district names and downloads stay in English so the science never changes.'
      : 'Switch the interface language back to English.');
    btn.setAttribute('data-tip-short', lang === 'en'
      ? 'Switch language. Numbers and downloads stay in English.'
      : 'भाषा बदलें। आंकड़े और डाउनलोड अंग्रेज़ी में रहते हैं।');
  }

  /** Public setter. Loads the dictionary on first use, then repaints. */
  function set(v, opts) {
    opts = opts || {};
    const next = normalise(v);
    if (!next) return lang;
    const go = function () {
      lang = next;
      document.documentElement.setAttribute('lang', next);
      document.body.setAttribute('data-lang', next);
      persist(next);
      stripSearchLang();
      label();
      applyAll();
      // Composed panels re-render from this event (app.js); the dictionary
      // walk alone cannot reword t()-built panels.
      try { document.dispatchEvent(new CustomEvent('die:lang', { detail: { lang: next } })); } catch (e) { /* IE */ }
    };
    if (next === 'hi' && !hi) {
      return loadJSON('assets/i18n/hi.json').then(function (d) {
        hi = d;
        go();
        observe();
        return lang;
      }).catch(function (e) {
        console.error('[i18n] Hindi dictionary unavailable:', e);
        return lang;
      });
    }
    go();
    return Promise.resolve(lang);
  }

  /** General/Scientific hook: plainer English wording when mode changes. */
  function onMode() {
    if (lang !== 'en') return;   // Hindi is authored plainly; no second pass
    applyAll();
  }

  function init() {
    label();
    const load = Promise.all([
      loadJSON('assets/i18n/hi.json').then(function (d) { hi = d; })
        .catch(function (e) { console.error('[i18n] Hindi dictionary unavailable:', e); }),
      loadJSON('assets/i18n/simple-en.json').then(function (d) { simple = d; })
        .catch(function (e) { console.error('[i18n] General wording unavailable:', e); }),
    ]);
    const explicit = urlLang();
    // English is the default for every first visit. The browser's own locale
    // is not a choice the reader made (a Hindi reader may run an English
    // browser or share the screen), so it is never used as the starting
    // language. Hindi is entered deliberately — the topbar control, a stored
    // `die.language`, or an explicit `?lang=hi` link — and is remembered.
    const chosen = explicit || stored() || 'en';
    observe();
    // Dictionaries first, so the first paint (including the chooser) is in the
    // chosen language and General already carries its plainer wording.
    return load.then(function () {
      return set(chosen, { persist: true });
    }).then(function () { return lang; });
  }

  /** Dynamic template lookup: t('Updated · {v}', { v: 'Sep 2026' }). */
  function t(key, vars) {
    let out = null;
    if (lang === 'hi' && hi) {
      if (hi.text && hi.text[key] !== undefined) out = hi.text[key];
      else if (hi.html && hi.html[key] !== undefined) out = hi.html[key];
    }
    if (out === null) out = key;
    if (vars) Object.keys(vars).forEach(function (k) {
      out = out.replace(new RegExp('\\{' + k + '\\}', 'g'), String(vars[k]));
    });
    return out;
  }

  function monthName(m) { return MONTHS_HI[(m - 1 + 12) % 12]; }

  /** '2002-07' -> 'जुलाई 2002' (Latin digits keep the data readable). */
  function formatMonth(ym) {
    const m = /^(\d{4})-(\d{2})$/.exec(String(ym || ''));
    if (!m) return String(ym || '');
    return monthName(+m[2]) + ' ' + m[1];
  }

  function audit() {
    return {
      lang: lang,
      activeDict: textDict() ? (lang === 'hi' ? 'hi' : 'simple-en') : null,
      keys: hi ? Object.keys(hi.text || {}).length : 0,
      attrs: hi ? Object.keys(hi.attrs || {}).length : 0,
      simple: simple ? Object.keys(simple.text || {}).length : 0,
    };
  }

  /** Page-by-page coverage probe (M11.4): walk the VISIBLE chrome and list
   *  text that a Hindi reader still sees in English — prose the dictionaries
   *  do not handle. Hidden views, skip zones, pure numbers/codes, indicator
   *  labels and provenance/version strings are excluded by contract (D28).
   *  Returns {lang, unhandled: [{n, sample}]} sorted by count. */
  const COVERAGE_SKIP = 'script,style,svg,code,pre,kbd,samp,.mono,[data-i18n-skip],input,select,option,textarea,.js-plotly-plot,.leaflet-container,.ev-how,.fs-seg';
  const COVERAGE_ALLOW = [
    /^(research-|v\d|20\d\d-)/,                       // versions, snapshots
    /^(SPI|SPEI|VCI|NDVI|MODIS|CHIRPS|ERA5|IMD|CMIP)/, // codes and providers
    /^(Soil Moisture Anomaly|Vegetation Condition Index)/,
    /^(methodology|page revised|subset|status as of)/,
    /(page revised)/,
    /^(censored)$/,
    /^(Drought Intelligence Explorer)/,
    /^(Era [ABC])/,
    /^(India Drought Monitor|Google Earth Engine)/,
    /^(Complete record|archived snapshot|Zenodo|DOI|doi)/,
    // contact data: an e-mail address and the ORCID label stay Latin
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    /^ORCID iD$/,
    // statistic symbols stay Latin (D30)
    /^Pearson r$/,
    // data values: state, district and scenario names are proper nouns
    /^(SSP\d)/,
  ];
  function auditCoverage() {
    const out = [];
    if (lang !== 'hi') return { lang: lang, unhandled: out };
    const seen = new Map();
    const names = new Set();
    try {
      if (DIE.registry) {
        (DIE.registry.states || new Map()).forEach(function (s) { names.add(s.name); });
        (DIE.registry.districts || new Map()).forEach(function (d) { names.add(d.name); });
      }
    } catch (e) { /* probe only */ }
    SCOPES.forEach(function (sel) {
      const root = document.querySelector(sel);
      if (!root) return;
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      let n;
      while ((n = walker.nextNode())) {
        const p = n.parentElement;
        if (!p) continue;
        if (p.closest(COVERAGE_SKIP)) continue;
        if (p.closest('[hidden]')) continue;          // only what is on screen
        if (p.closest('.is-hidden')) continue;        // class-hidden chrome (boot overlay)
        const raw = (n.nodeValue || '').replace(/\s+/g, ' ').trim();
        if (raw.length < 4) continue;
        if (hi.text[raw] !== undefined) continue;
        if (!/[A-Za-z]{3,}/.test(raw)) continue;      // numbers/units are Latin
        if (/[\u0900-\u097F]/.test(raw)) continue;    // already Hindi
        if (COVERAGE_ALLOW.some(function (re) { return re.test(raw); })) continue;
        if (names.has(raw)) continue;                 // proper nouns (R3)
        const head = raw.slice(0, 48);
        if (!seen.has(head)) seen.set(head, 0);
        seen.set(head, seen.get(head) + 1);
      }
    });
    seen.forEach(function (count, head) { out.push({ n: count, sample: head }); });
    out.sort(function (a, b) { return b.n - a.n; });
    return { lang: lang, unhandled: out };
  }

  DIE.I18n = {
    init: init,
    set: set,
    t: t,
    apply: apply,
    applyAll: applyAll,
    onMode: onMode,
    monthName: monthName,
    formatMonth: formatMonth,
    lang: function () { return lang; },
    audit: audit,
    auditCoverage: auditCoverage,
  };

  function wire() {
    const btn = $('langToggle');
    if (btn && !btn.__dieLangWired) {
      btn.__dieLangWired = true;
      btn.addEventListener('click', function () {
        set(lang === 'en' ? 'hi' : 'en');
      });
    }
    label();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', wire);
  } else {
    wire();
  }
})();
