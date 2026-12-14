/* ===========================================================================
 * experience.js — General / Scientific experience (D27)
 * ---------------------------------------------------------------------------
 *  Two presentations of one record, never two datasets:
 *    · scientific — the published interface, every lens and export;
 *    · general    — one or two answer panels per view, declared in markup
 *                   with data-x="scientific" on the panels/chrome to hide.
 *
 *  Invariants:
 *    - the mode hides markup and re-renders; it never removes a node, changes
 *      a value or touches the data store (R1/R2/R10);
 *    - the choice is asked once, then stored in localStorage' die.experience;
 *      an explicit ?exp= / #…?exp= wins (D27);
 *    - a direct link to an analytical route opens Scientific, because the
 *      link is an explicit request;
 *    - switching re-renders the active view so Plotly/Leaflet measure visible
 *      containers; the survivor of a D25 half-width pair is promoted to full.
 * =========================================================================== */
(function () {
  'use strict';

  const DIE = (window.DIE = window.DIE || {});
  const KEY = 'die.experience';
  const MODES = ['general', 'scientific'];
  const ADVANCED = { historical: 1, propagation: 1, crossval: 1, engine: 1, projections: 1, summary: 1, atlas: 1 };
  const SHARED = ['ind', 'date', 'ext', 'state', 'dist', 'from', 'to', 'season'];
  const $ = (id) => document.getElementById(id);

  let mode = 'scientific';
  let resolver = null;
  let chooserKey = null;
  let lastFocus = null;

  function normalise(v) {
    v = String(v == null ? '' : v).toLowerCase();
    return MODES.indexOf(v) >= 0 ? v : null;
  }

  function stored() {
    try { return normalise(localStorage.getItem(KEY)); } catch (e) { return null; }
  }

  function persist(v) {
    try { localStorage.setItem(KEY, v); } catch (e) { /* private mode */ }
  }

  /** Hash route + its query, parsed without depending on permalink.js. */
  function hashInfo() {
    const raw = String(location.hash || '').replace(/^#/, '');
    const q = raw.indexOf('?');
    const path = q >= 0 ? raw.slice(0, q) : raw;
    const params = new URLSearchParams(q >= 0 ? raw.slice(q + 1) : '');
    const dm = /^\/district\/([^?/]+)/.exec(path);
    const tab = dm ? 'district' : (path.split('/')[0] || '');
    return { tab, params, district: !!dm };
  }

  function urlMode() {
    try {
      const h = normalise(hashInfo().params.get('exp'));
      if (h) return h;   // the current view's hash wins over a stale query
      const q = new URLSearchParams(location.search);
      return normalise(q.get('exp'));
    } catch (e) { return null; }
  }

  /** Remove the one-shot `?exp=` after it has been read, so the hash stays the
   *  single source of truth and a reload cannot disagree with the address bar. */
  function stripSearchMode() {
    try {
      const u = new URL(location.href);
      if (!u.searchParams.has('exp')) return;
      u.searchParams.delete('exp');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (e) { /* ignore */ }
  }

  function toggleLabel() {
    const btn = $('expToggle');
    const label = $('expToggleLabel');
    if (!btn) return;
    const next = mode === 'general' ? 'Scientific' : 'General';
    if (label) label.textContent = next;
    btn.setAttribute('aria-label', 'Switch to ' + next + ' view');
    btn.setAttribute(
      'data-tip-title',
      mode === 'general'
        ? 'Currently: General view'
        : 'Currently: Scientific view'
    );
    btn.setAttribute(
      'data-tip-body',
      mode === 'general'
        ? 'General keeps the essential answer. Switch here for every lens, method, uncertainty note and export.'
        : 'Scientific is the full research instrument. Switch here for the short answer: map, headline numbers and one trend.'
    );
    btn.setAttribute(
      'data-tip-short',
      mode === 'general'
        ? 'Switch to Scientific for every lens, method and export.'
        : 'Switch to General for the short answer.'
    );
  }

  /** Apply the mode to the document without notifying the app. */
  function apply(v) {
    mode = normalise(v) || 'scientific';
    document.documentElement.setAttribute('data-experience', mode);
    toggleLabel();
    // D28: the plainer-English wording follows the mode in English.
    if (DIE.I18n && DIE.I18n.onMode) {
      try { DIE.I18n.onMode(); } catch (e) { console.error(e); }
    }
  }

  /** The survivor of a declared half-width pair takes the whole row. */
  function syncPairs(view) {
    try {
      if (!view) return;
      const grids = view.querySelectorAll('.panel-grid');
      for (let g = 0; g < grids.length; g++) {
        const cards = Array.prototype.filter.call(grids[g].children, function (el) {
          return el.classList && el.classList.contains('panel') &&
            (el.dataset.span === 'half' || el.dataset.promoted === '1');
        });
        const visible = cards.filter(function (el) {
          return !el.hidden && getComputedStyle(el).display !== 'none';
        });
        if (mode === 'general' && visible.length === 1 &&
            visible[0].dataset.span === 'half') {
          visible[0].dataset.span = 'full';
          visible[0].dataset.promoted = '1';
        } else {
          cards.forEach(function (el) {
            if (el.dataset.promoted === '1') {
              el.dataset.span = 'half';
              delete el.dataset.promoted;
            }
          });
        }
      }
    } catch (e) { console.error('[experience]', e); }
  }

  /** Keep the active view honest after a mode switch or a tab entry. */
  function applyView(tabId) {
    const view = $('view' + tabId.charAt(0).toUpperCase() + tabId.slice(1));
    syncPairs(view || document);
    if (mode === 'general' && ADVANCED[tabId]) {
      // A link or a hash change asked for an analytical surface.
      set('scientific', { persist: false, notify: true });
      return false;
    }
    return true;
  }

  function notify() {
    if (typeof DIE.Experience.onChange === 'function') {
      try { DIE.Experience.onChange(mode); } catch (e) { console.error(e); }
    }
  }

  /** Public setter: user control, chooser, deep-link upgrade. */
  function set(v, opts) {
    opts = opts || {};
    const next = normalise(v);
    if (!next) return mode;
    const changed = next !== mode;
    apply(next);
    if (opts.persist !== false) persist(next);
    closeChooser();
    if (changed && opts.notify !== false) notify();
    return mode;
  }

  /* ------------------------------------------------------------- chooser -- */
  function closeChooser() {
    const wrap = $('expChooser');
    if (!wrap || wrap.hidden) return;
    wrap.hidden = true;
    document.body.classList.remove('exp-choosing');
    ["topbar", "layout"].forEach(function (id) {
      const el = $(id);
      if (el) el.removeAttribute("inert");
    });
    const foot = document.querySelector("footer");
    if (foot) foot.removeAttribute("inert");
    if (chooserKey) document.removeEventListener('keydown', chooserKey);
    chooserKey = null;
    if (lastFocus && lastFocus.focus && lastFocus !== document.body) lastFocus.focus();
    else { const btn = $('expToggle'); if (btn) btn.focus(); }
    lastFocus = null;
    if (resolver) { const done = resolver; resolver = null; done(); }
  }

  function finishChoice(v) {
    apply(v);
    persist(v);
    closeChooser();
  }

  function openChooser(done) {
    const wrap = $('expChooser');
    if (!wrap) { apply('scientific'); done(); return; }
    resolver = done;
    lastFocus = document.activeElement;
    wrap.hidden = false;
    document.body.classList.add('exp-choosing');
    ["topbar", "layout"].forEach(function (id) {
      const el = $(id);
      if (el) el.setAttribute("inert", "");
    });
    const foot = document.querySelector("footer");
    if (foot) foot.setAttribute("inert", "");

    const focusables = Array.prototype.slice.call(
      wrap.querySelectorAll('button, [href], [tabindex]:not([tabindex="-1"])')
    ).filter(function (el) { return el.offsetParent !== null; });

    const first = wrap.querySelector('[data-exp-choice]');
    (first || focusables[0] || wrap).focus();

    chooserKey = function (e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        finishChoice('scientific');
        return;
      }
      if (e.key !== 'Tab' || !focusables.length) return;
      const i = focusables.indexOf(document.activeElement);
      if (e.shiftKey && (i <= 0)) {
        e.preventDefault();
        focusables[focusables.length - 1].focus();
      } else if (!e.shiftKey && i === focusables.length - 1) {
        e.preventDefault();
        focusables[0].focus();
      }
    };
    document.addEventListener('keydown', chooserKey);
  }

  function wireChooser() {
    const wrap = $('expChooser');
    if (!wrap) return;
    wrap.querySelectorAll('[data-exp-choice]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        finishChoice(btn.getAttribute('data-exp-choice'));
      });
    });
    const close = $('expChooserClose');
    if (close) close.addEventListener('click', function () { finishChoice('scientific'); });
  }

  /* ----------------------------------------------------------------- init -- */
  function init() {
    return new Promise(function (resolve) {
      const explicit = urlMode();
      const h = hashInfo();
      const hasShared = SHARED.some(function (k) { return h.params.has(k); });

      if (explicit) {
        // A shared link states its experience; it also becomes the stored one.
        apply(explicit);
        persist(explicit);
        stripSearchMode();
        resolve();
        return;
      }

      const remembered = stored();
      if (remembered) {
        apply(remembered);
        resolve();
        return;
      }

      // Any explicit route, shared study context or analytical surface is a
      // deliberate entry: never interrupt it with the chooser.
      if (h.tab && h.tab !== 'overview') {
        apply('scientific');
        resolve();
        return;
      }
      if (hasShared || h.district) {
        apply('scientific');
        resolve();
        return;
      }

      openChooser(resolve);
    });
  }

  /** Read ?exp= from a later hash change without re-running the chooser. */
  function applyUrl() {
    const explicit = urlMode();
    if (explicit && explicit !== mode) {
      set(explicit, { persist: true, notify: true });
      stripSearchMode();
    }
    return explicit;
  }

  function audit() {
    const hidden = document.querySelectorAll('[data-x="scientific"]');
    const panels = document.querySelectorAll('#workspace .panel');
    const promoted = document.querySelectorAll('[data-promoted="1"]');
    return {
      mode: mode,
      advancedVisible: Array.prototype.filter.call(hidden, function (el) {
        return !el.hidden && getComputedStyle(el).display !== 'none';
      }).length,
      panels: panels.length,
      hiddenDeclared: hidden.length,
      promoted: promoted.length,
    };
  }

  DIE.Experience = {
    init: init,
    set: set,
    apply: apply,
    applyView: applyView,
    applyUrl: applyUrl,
    isAdvanced: function (tab) { return !!ADVANCED[tab]; },
    mode: function () { return mode; },
    audit: audit,
    onChange: null,
  };

  // The control is wired as soon as the module loads; the chooser is owned by
  // init(), which the boot sequence awaits before the first render.
  function wire() {
    const btn = $('expToggle');
    if (btn && !btn.__dieExpWired) {
      btn.__dieExpWired = true;
      btn.addEventListener('click', function () {
        set(mode === 'general' ? 'scientific' : 'general', { notify: true });
      });
    }
    wireChooser();
    apply(document.documentElement.getAttribute('data-experience'));
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', wire);
  } else {
    wire();
  }
})();
