/* ===========================================================================
 * app.js — application orchestration (five-tab edition)
 * ---------------------------------------------------------------------------
 *  - Boot sequence (metadata -> boundaries -> registry -> indicator).
 *  - Hash-based tab routing (#overview|#historical|#events|#propagation|#data);
 *    geography/indicator/period state is shared across tabs (single DIE.state).
 *  - View controllers:
 *      Overview      — date controls, KPI snapshot, map, time series,
 *                      district ranking, historical-context timeline.
 *      Historical    — frequency/duration/severity (existing engine), spatial
 *                      statistic maps, Mann-Kendall + Sen trends, recurrence,
 *                      district-wise ranking table.
 *      Events        — catalogue (runs analysis per district), onset timeline,
 *                      duration/severity distribution, event detail view,
 *                      definition sensitivity scenarios.
 *      Propagation   — lagged cross-correlation with block-bootstrap CI,
 *                      correlation heatmap, district optimal-lag map, the
 *                      migrated single-date spatial comparison, and a clearly
 *                      marked unavailable hydrological-drought section.
 *      Data & Methods— metadata tables, data quality, methodology,
 *                      reproducible downloads.
 *  - Doc navigation (Data & Methods sections), fullscreen, mobile drawer,
 *    toasts, keyboard accessibility.
 * =========================================================================== */
(function () {
  'use strict';

  const DIE = (window.DIE = window.DIE || {});
  const $ = (id) => document.getElementById(id);
  const A = () => DIE.Analytics;
  const S = () => DIE.Stats;
  /** D28: message lookup — the English template is the key; a missing
   *  translation falls back to it, so a partial dictionary can never blank
   *  the interface. */
  const t = (key, vars) =>
    (DIE.I18n && DIE.I18n.t) ? DIE.I18n.t(key, vars) :
      (vars ? key.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m)) : key);

  const TABS = [
    { id: 'overview', btn: 'tabOverview', view: 'viewOverview' },
    { id: 'historical', btn: 'tabHistorical', view: 'viewHistorical' },
    { id: 'events', btn: 'tabEvents', view: 'viewEvents' },
    { id: 'propagation', btn: 'tabPropagation', view: 'viewPropagation' },
    { id: 'crossval', btn: 'tabCrossval', view: 'viewCrossval' },
    { id: 'district', btn: 'tabDistrict', view: 'viewDistrict' },
    { id: 'engine', btn: 'tabEngine', view: 'viewEngine' },
    { id: 'projections', btn: 'tabProjections', view: 'viewProjections' },
    { id: 'summary', btn: 'tabSummary', view: 'viewSummary' },
    { id: 'atlas', btn: 'tabAtlas', view: 'viewAtlas' },
    { id: 'data', btn: 'tabData', view: 'viewData' }
  ];
  const TAB_LABELS = {
    overview: 'Overview',
    historical: 'Historical',
    events: 'Events',
    propagation: 'Propagation',
    crossval: 'Cross-validation',
    district: 'District profile',
    engine: 'Engine Lab',
    projections: 'Projections',
    summary: 'Drought to 2100',
    atlas: 'Atlas 1901–2025',
    data: 'Documentation'
  };
  // Product-first navigation (M10.3c): one top-level destination per
  // era/product; its analytical lenses are the existing tab buttons beneath.
  const TAB_GROUP = {
    overview: 'record',
    historical: 'record',
    events: 'record',
    propagation: 'record',
    crossval: 'record',
    district: 'record',
    projections: 'projections',
    summary: 'projections',
    atlas: 'atlas',
    data: 'docs',
    engine: 'tools'
  };
  // D55: every destination keeps the same two-row title bar (product group +
  // its lens row). Single-lens products (Atlas, Engine Lab, Documentation)
  // show their one lens instead of collapsing the row and shifting the page.
  const GROUP_WITH_LENSES = { record: true, projections: true, atlas: true, tools: true, docs: true };
  let currentTab = 'overview';
  // Tabs are marked dirty on state changes while hidden and re-render only
  // when entered. This avoids updating 5 workspaces on every slider tick.
  const DIRTY = { overview: true, historical: true, events: true, propagation: true, crossval: true, district: true, engine: true, projections: true, summary: true, atlas: true, data: true };
  const markDirty = (tab) => { DIRTY[tab] = true; };

  /** Run work when the browser is idle (never blocks interaction). */
  function idle(fn) {
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(() => run(fn), { timeout: 2500 });
    } else {
      setTimeout(() => run(fn), 900);
    }
  }

  /* ------------------------------------------------------------ helpers -- */
  function setBoot(msg, pct) {
    const s = $('bootStatus'), f = $('bootBarFill');
    if (s) s.textContent = msg;
    if (f && pct !== undefined) f.style.width = pct + '%';
  }
  function fatal(title, body, diag) {
    const ov = $('bootOverlay');
    ov.classList.remove('is-hidden');
    setBoot('');
    const card = ov.querySelector('.boot-card');
    card.innerHTML =
      '<div class="boot-title" style="color:#B94747">' + title + '</div>' +
      '<p class="boot-error" style="white-space:pre-line">' + body + '</p>' +
      '<button class="btn btn-solid" style="margin-top:14px" onclick="location.reload()">Retry</button>' +
      (diag
        ? '<details class="boot-diag"><summary>Diagnostics</summary><pre></pre></details>' +
          '<button type="button" class="btn boot-copy" style="margin-top:8px">Copy diagnostics</button>'
        : '');
    if (diag) {
      card.querySelector('.boot-diag pre').textContent = diag;
      const copy = card.querySelector('.boot-copy');
      copy.addEventListener('click', () => {
        const done = () => { copy.textContent = 'Copied'; };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(diag).then(done, () => {});
        } else {
          const ta = document.createElement('textarea');
          ta.value = diag;
          card.appendChild(ta);
          ta.select();
          try { document.execCommand('copy'); done(); } catch (e) { /* leave it selectable */ }
          ta.remove();
        }
      });
    }
  }

  function toast(title, body, type) {
    const stack = $('toastStack');
    if (!stack) return;
    const t = document.createElement('div');
    t.className = 'toast' + (type ? ' ' + type : '');
    t.innerHTML = '<div><div class="t-title">' + title + '</div>' +
      (body ? '<div class="t-body">' + body + '</div>' : '') + '</div>' +
      '<button aria-label="Dismiss">&times;</button>';
    t.querySelector('button').onclick = () => t.remove();
    stack.appendChild(t);
    setTimeout(() => t.remove(), 7000);
  }
  DIE.toast = toast;   // shared with permalink.js (copy confirmation)

  function currentDataset() { return DIE.datasets.get(DIE.state.indicator); }
  function ids() { return DIE.Filters.regionIds(); }
  function isDemo() { return /synthetic|demonstration/i.test(String(DIE.meta.data_mode || '')); }
  /* The maps used to carry a permanent "GEE-derived research data" stamp.
   * Provenance is documented in section B and in the rail's source line, so
   * the stamp is now reserved for the one case where it is a warning rather
   * than a label: synthetic demonstration data (R3). */
  function stampMapTag(el, demo) {
    if (!el) return;
    el.textContent = demo ? 'synthetic demonstration data' : '';
    el.hidden = !demo;
  }
  function run(fn) { try { return fn(); } catch (e) { console.error(e); } }
  function debounce(fn, ms) {
    let t;
    return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  }
  // Exposed for sibling modules (filters.js): shows the progress cursor for
  // one paint, then runs the (synchronous) recompute, then restores it.
  DIE.deferBusy = deferBusy;

  /* ----------------------------- telemetry helpers (deep instrumentation) */
  /** Debounced table-search tracking: one event per typing burst. */
  const trackSearch = debounce((table) => {
    if (DIE.Telemetry) DIE.Telemetry.track('table_search', { table: table });
  }, 1500);
  function trackPropPair() {
    if (DIE.Telemetry) DIE.Telemetry.track('propagation_pair',
      { a: $('propIndA').value, b: $('propIndB').value });
  }
  function trackCmp() {
    if (DIE.Telemetry) DIE.Telemetry.track('comparison_change', {
      a: $('cmpIndA').value, b: $('cmpIndB').value,
      view: (document.querySelector('input[name="cmpView"]:checked') || {}).value || 'b'
    });
  }
  const periodLabel = () => {
    const st = DIE.state;
    const sel = $('seasonSelect');
    const opt = sel && Array.from(sel.options).find((o) => o.value === st.period.season);
    return st.period.from + '–' + st.period.to +
      (st.period.season === 'all' || !opt ? '' : ' · ' + opt.textContent);
  };

  /* ------------------------------------------------- busy cursor state --
   * `body.is-busy` shows the progress (waiting) cursor on every element so
   * long loads and heavy computations signal that work is in progress.
   * A counter supports overlapping async operations; deferBusy() yields one
   * paint before a synchronous block so the cursor actually appears. */
  let busyCount = 0;
  function busy(on) {
    busyCount = Math.max(0, busyCount + (on ? 1 : -1));
    document.body.classList.toggle('is-busy', busyCount > 0);
  }
  function deferBusy(fn) {
    busy(true);
    setTimeout(() => {
      try { fn(); } finally { busy(false); }
    }, 30);
  }

  /* ============================================================== BOOT == */
  /* ==================================================== TOPBAR HEIGHT ======
   * `--topbar-h` is a static design token, but the topbar's real height moves:
   * on phones it wraps into two or three rows, and at any width browser zoom,
   * a large-text preference, a longer translated brand or a wrapped chip can
   * change it. The sticky stack (product bar, drawer, map panels, doc anchors)
   * is positioned from this token, so a stale value either overlaps the header
   * or leaves a dead band. Publish the measured height at every width; the
   * stylesheet value stays as the pre-JS fallback and the check is idempotent,
   * so the observer below cannot loop. */
  let topbarH = 0;
  let topbarObserver = null;
  function syncTopbarHeight() {
    const bar = document.querySelector('.topbar');
    if (!bar) return;
    const root = document.documentElement;
    // getBoundingClientRect() includes any CSS `zoom` on the root, while the
    // token is consumed as an unzoomed CSS length; divide the measured height
    // by the zoom factor so the feedback through `.topbar { min-height:
    // var(--topbar-h) }` is a fixed point instead of a doubling loop. Real
    // browser zoom leaves the computed value at 1 (the rect is already CSS px).
    const z = parseFloat(getComputedStyle(root).zoom);
    const zoom = Number.isFinite(z) && z > 0 ? z : 1;
    const h = Math.ceil(bar.getBoundingClientRect().height / zoom);
    if (!h) return;                        // hidden (print, transitional paint)
    if (h === topbarH) return;
    topbarH = h;
    root.style.setProperty('--topbar-h', h + 'px');
  }
  function watchTopbarHeight() {
    syncTopbarHeight();
    if (topbarObserver || typeof ResizeObserver === 'undefined') return;
    const bar = document.querySelector('.topbar');
    if (!bar) return;
    topbarObserver = new ResizeObserver(syncTopbarHeight);
    topbarObserver.observe(bar);
  }

  /** Read one shared study-context parameter from the current URL hash.
   *  Used at boot, before the permalink module has initialised. */
  function urlShared(key) {
    if (!DIE.Permalink) return null;
    try {
      const p = DIE.Permalink.parse(location.hash).params;
      return p ? p.get(key) : null;
    } catch (e) { return null; }
  }

  async function init() {
    try {
      if (!window.L || !window.Papa) {
        fatal('Required libraries failed to load',
          'Leaflet and/or PapaParse could not be loaded from the bundled copy or the CDN fallback.\n\n' +
          'Check your network connection, or serve the application over HTTP (see README).');
        return;
      }
      if (DIE.isLocalFile) {
        toast('Running from the file system',
          'Browsers block fetch() on file:// — start a local server, e.g. python3 -m http.server', 'warn');
      }

      // D27: resolve the experience before the first render. On a bare first
      // visit this is the one-time chooser; otherwise it applies the stored
      // preference or the URL. The data loads behind the dialog.
      if (DIE.I18n) {
        await DIE.I18n.init();
      }
      if (DIE.Experience) {
        DIE.Experience.onChange = function (next) {
          Object.keys(DIRTY).forEach(function (k) { DIRTY[k] = true; });
          if (!DIE.App || !DIE.App.ready) return;   // boot renders with the mode already set
          if (next === 'general' && DIE.Experience.isAdvanced(currentTab)) {
            switchTab('overview', true);
          } else {
            renderAll();
            DIE.Experience.applyView(currentTab);
            if (DIE.Permalink) DIE.Permalink.sync(currentTab);
            // Mode identity: re-tint chart chrome to the active mode hue.
            if (DIE.Charts && DIE.Charts.applyAccent) run(() => DIE.Charts.applyAccent());
          }
          // v3 shell: sidebar policy and control moves follow the mode.
          if (DIE.Layout) DIE.Layout.sync(currentTab);
        };
        await DIE.Experience.init();
      }

      setBoot('Loading dataset metadata…', 12);
      await DIE.loader.metadata();

      // Restore the remembered study context before the first indicator is
      // fetched, so a returning visit loads the indicator the user last used.
      // An explicit `ind` in the URL still wins; an unknown id is ignored and
      // the documented default stands (D12, R3).
      const saved = DIE.Filters.savedContext ? DIE.Filters.savedContext() : null;
      const linkedInd = urlShared('ind');
      DIE.state.indicator =
        (linkedInd && DIE.indicatorById.has(linkedInd)) ? linkedInd
          : (saved && saved.indicator && DIE.indicatorById.has(saved.indicator))
            ? saved.indicator : DIE.state.indicator;

      // Boundaries, registries and the current indicator CSV all load in
      // parallel; only parsing waits for the registry (browser-cache hit).
      setBoot('Loading boundaries, registries and indicator data…', 38);
      const indLabel = DIE.indicatorById.get(DIE.state.indicator).label;
      await Promise.all([
        DIE.loader.boundaries(),
        DIE.loader.registry(),
        DIE.loader.prefetchIndicator(DIE.state.indicator)
      ]);

      setBoot('Parsing ' + indLabel + '…', 66);
      await DIE.loader.indicator(DIE.state.indicator);

      const ds0 = currentDataset();
      // Remembered context first (every value validated), then the documented
      // default anchor. The permalink's shared parameters are applied later in
      // routeFromHash() and therefore override anything restored here.
      const restored = saved ? DIE.Filters.applySaved(saved) : false;
      if (!restored) {
        DIE.state.dateIdx = DIE.Filters.defaultDateIdx(ds0);
        DIE.state.period.from = +(ds0.availableFrom || DIE.meta.period.start).slice(0, 4);
        DIE.state.period.to = +(ds0.availableTo || DIE.meta.period.end).slice(0, 4);
      }
      if (DIE.state.dateIdx < 0) {
        DIE.state.dateIdx = DIE.Filters.defaultDateIdx(ds0);
      }

      setBoot('Building interface…', 84);
      DIE.Filters.renderIndicators();
      DIE.Filters.wire();
      DIE.Filters.render();
      DIE.MapView.init();
      DIE.MapView.fitRegion();

      wireShell();
      wireChrome();
      wireNavTips();
      wireRailConsoles();
      watchTopbarHeight();
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(syncTopbarHeight).catch(() => {});
      }
      // Deep event instrumentation (GTM dataLayer). Never throws into the
      // boot path; wire() only subscribes listeners.
      if (DIE.Telemetry) run(() => DIE.Telemetry.wire());
      renderStaticText();
      // The era pill and currency chips describe the whole record, not one
      // tab: paint them once at boot so a deep link to Documentation or the
      // Engine Lab does not show empty "—" chips until Overview is opened.
      renderTopbar();
      // The chips inside the phone status row are painted above; remeasure so
      // the drawer and sticky offsets use the final three-row height.
      syncTopbarHeight();
      // v3 shell: indicator proxy, receipt chips, drawer wiring. The per-view
      // control moves follow the first switchTab inside routeFromHash().
      if (DIE.Layout) DIE.Layout.init();
      await routeFromHash();
      if (DIE.Permalink) DIE.Permalink.init();
      DIE.App.ready = true;
      // General-only insight card: first facts once the record is on screen.
      if (DIE.Insights) run(() => DIE.Insights.init());

      setBoot('Ready', 100);
      setTimeout(() => { $('bootOverlay').classList.add('is-hidden'); busy(false); }, 250);
      // Warm the next likely indicators while the main thread is idle; CSV
      // text is cached without parsing until the user actually switches.
      idle(() => {
        renderImdValidation();
        ['spei_3', 'spi_6', 'vci'].forEach((id) => {
          if (id !== DIE.state.indicator) DIE.loader.prefetchIndicator(id);
        });
      });
      console.info('[DIE] ready · base path: ' + DIE.base, DIE_DIAG);
    } catch (err) {
      console.error(err);
      busy(false);
      // Quote the request that actually failed: "Failed to fetch" on its own
      // sends the reader to metadata.json, which is usually fine. (The bulk
      // snapshot host, not the code folder, is the common culprit.)
      const req = DIE.lastRequestError;
      let hint = '';
      if (req) {
        const where = req.status ? 'HTTP ' + req.status : 'network error';
        hint = '\n\nLast failed request: ' + req.url + ' (' + where + ')';
        if (req.remote) {
          hint += '\nThat request went to the bulk-data snapshot named in data/data-source.json. ' +
            'If this checkout runs locally, that host must allow this origin (CORS) — ' +
            'or set "base": null in data/data-source.json to read the committed same-origin data.';
        }
      }
      const diag = [
        'DIE diagnostics',
        'when: ' + new Date().toISOString(),
        'page: ' + location.href,
        'build: ' + (window.ASSET_VERSION || 'unknown'),
        'snapshot: ' + ((DIE.dataSource && DIE.dataSource.snapshot) || 'same-origin'),
        'data base: ' + (DIE.dataBase || '(same-origin)'),
        'last failed request: ' + (req ? req.url + ' (' + (req.status ? 'HTTP ' + req.status : 'network error') + ')' : 'none recorded'),
        'error: ' + String(err && err.message || err),
        'user agent: ' + navigator.userAgent
      ].concat((window.DIE_DIAG && window.DIE_DIAG.errors) || []).join('\n');
      fatal('Failed to initialise',
        String(err && err.message || err) + hint +
        '\n\nTroubleshooting: serve the folder over HTTP and confirm data/metadata.json is reachable at ' + DIE.base + 'data/metadata.json',
        diag);
    }
  }

  /* ============================================================== ROUTER == */
  function switchTab(which, push) {
    const tab = TABS.find((t) => t.id === which) || TABS[0];
    currentTab = tab.id;
    DIE.currentTab = tab.id;
    // D27: an analytical surface is a Scientific surface. A link/hash change
    // to one upgrades silently; the control label follows.
    if (DIE.Experience && DIE.Experience.mode() === 'general' &&
        DIE.Experience.isAdvanced(tab.id)) {
      DIE.Experience.set('scientific', { persist: false, notify: false });
    }
    TABS.forEach((t) => {
      const view = $(t.view), btn = $(t.btn);
      const active = t.id === tab.id;
      view.hidden = !active;
      // The documentation workspace has no primary tab button (it opens from
      // the sidebar footer), so btn can be null.
      if (btn) {
        btn.setAttribute('aria-selected', String(active));
        btn.tabIndex = active ? 0 : -1;
      }
    });
    if (push !== false && DIE.Permalink) {
      // M10.4: the address bar carries the restorable view, not just the tab.
      DIE.Permalink.sync(tab.id);
    } else if (push !== false && location.hash !== '#' + tab.id) {
      history.replaceState(null, '', '#' + tab.id);
    }
    // D27: promote the survivor of a declared half-width panel pair when the
    // General view hides its partner (D25 R3), and re-check on every entry.
    if (DIE.Experience) DIE.Experience.applyView(tab.id);
    // Lazy init + render only when the tab needs it. DIRTY starts true for
    // every tab and is set on state changes while the tab is hidden.
    if (DIRTY[tab.id]) {
      const pending = run(() => Views[tab.id] && Views[tab.id]());
      DIRTY[tab.id] = false;
      // The product consoles mirror controls that a lazily-initialised module
      // fills in (scenario list, month list, variable list), so refresh the
      // rail once that first render settles too (M7.4).
      if (pending && typeof pending.then === "function") {
        pending.then(syncRailConsoles, syncRailConsoles);
      }
    }
    // Leaflet needs a size recalculation after its container becomes visible.
    setTimeout(() => {
      if (tab.id === 'overview') {
        if (DIE.MapView.main) DIE.MapView.main.invalidateSize();
        if (DIE.MapView.evoMap) DIE.MapView.evoMap.invalidateSize();
      } else if (tab.id === 'historical') {
        ['durMap', 'sevMap'].forEach((id) => DIE.MapView[id] && DIE.MapView[id].invalidateSize());
      } else if (tab.id === 'propagation') {
        if (DIE.MapView.propMap) DIE.MapView.propMap.invalidateSize();
        if (Propagation.mapA) Propagation.mapA.invalidateSize();
        if (Propagation.mapB) Propagation.mapB.invalidateSize();
      } else if (tab.id === 'events' && DIE.MapView.evtDetailMap) {
        DIE.MapView.evtDetailMap.invalidateSize();
      } else if (tab.id === 'projections' && DIE.Projections) {
        // v2: the Plotly band chart and the Leaflet choropleth need a
        // laid-out container; re-querying is near-free (engine query cache)
        DIE.Projections.invalidate();
      } else if (tab.id === 'summary' && DIE.Summary) {
        DIE.Summary.invalidate();
      } else if (tab.id === 'atlas' && DIE.AtlasView) {
        DIE.AtlasView.invalidate();
      } else if (tab.id === 'crossval' && DIE.CrossvalView) {
        DIE.CrossvalView.invalidate();
      }
    }, 60);
    document.body.dataset.tab = tab.id;
    // D22: the chrome colour follows the surface. Re-tint any chart that is
    // already drawn (hover card, range controls) without re-querying data.
    if (DIE.Charts && DIE.Charts.applyAccent) DIE.Charts.applyAccent();
    syncNavGroup(tab.id);
    syncSidebar(tab.id);
    syncRailConsoles();
    if (DIE.Layout) DIE.Layout.sync(tab.id);
    if (DIE.Telemetry) DIE.Telemetry.track('tab_view', { tab: tab.id });
  }

  /** Open the dedicated district profile route (#/district/<id>, M10.6). */
  function openDistrict(id) {
    const did = id || DIE.state.districtId || 'gujarat-ahmedabad';
    const next = '#/district/' + did;
    if (location.hash === next) {
      routeFromHash();
      return;
    }
    location.hash = '/district/' + did;   // hashchange routes + keeps Back working
  }

  /** Product-first navigation state: mark the owning era/product destination
   *  and reveal only that product's lenses. Every group shows a lens row (D55)
   *  — single-lens products display their one lens so the title bar height
   *  never changes when switching products. */
  function syncNavGroup(tabId) {
    const group = TAB_GROUP[tabId] || 'record';
    document.querySelectorAll('.tab-group').forEach((a) => {
      if (a.dataset.group === group) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    // Documentation left the product bar in M7.4 (it is reference material,
    // not a data product): its topbar utility carries the current state.
    const docsLink = $('topDocsLink');
    if (docsLink) {
      if (group === 'docs') docsLink.setAttribute('aria-current', 'page');
      else docsLink.removeAttribute('aria-current');
    }
    const hasLenses = !!GROUP_WITH_LENSES[group];
    // The whole navigation band runs in the active product's hue, so the line
    // it draws above the panels belongs to the workspace below it rather than
    // to the white header above it.
    const bar = document.querySelector('.tab-nav');
    if (bar) bar.dataset.group = group;
    const wrap = $('tabLenses');
    if (wrap) {
      wrap.hidden = !hasLenses;
      // The lens row paints itself from the owning product's palette, so the
      // parent/child colour hierarchy is a property of the DOM state rather
      // than a coincidence of which tab happens to be selected.
      if (hasLenses) wrap.dataset.group = group;
      else delete wrap.dataset.group;
    }
    document.querySelectorAll('[data-group-panel]').forEach((panel) => {
      panel.hidden = !hasLenses || panel.dataset.groupPanel !== group;
    });
    // A deep link can open a lens that sits outside the phone-width scroll
    // strip, so the reader cannot see which lens is open (and N5 reports it).
    // Centre the selected lens in its own strip — never the page — and only
    // when it is actually clipped, so a manual strip scroll is never fought.
    const row = wrap && !wrap.hidden
      ? wrap.querySelector('[role="tablist"]:not([hidden])') : null;
    if (row && row.scrollWidth > row.clientWidth + 1) {
      const chosen = row.querySelector('[aria-selected="true"]');
      if (chosen) {
        const rr = row.getBoundingClientRect();
        const cr = chosen.getBoundingClientRect();
        if (cr.left < rr.left || cr.right > rr.right) {
          row.scrollLeft += (cr.left - rr.left) - (rr.width - cr.width) / 2;
        }
      }
    }
  }

  /** Contextual sidebar sync: badge, footer export label, and keeping the
   *  active tab visible on scrollable (mobile) tab bars. Section visibility
   *  itself is pure CSS (body[data-tab] selectors), so nothing to toggle. */
  function syncSidebar(tabId) {
    const badge = $('sidebarTabBadge');
    if (badge) badge.textContent = TAB_LABELS[tabId] || 'Filters';
    const entry = TABS.find((t) => t.id === tabId);
    const btn = entry && $(entry.btn);
    if (btn && btn.scrollIntoView && btn.offsetParent !== null) {
      try { btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); }
      catch (e) { /* older browsers: leave the tab bar as-is */ }
    }
    // The footer export button triggers the active workspace's primary
    // export. Keep the visible label short and stable ("Export") so the
    // five-across rail stays even at the 10.5 px floor; the workspace name
    // moves into the tooltip and accessible name.
    const titles = {
      overview: 'map PNG', historical: 'ranking CSV',
      events: 'events CSV', propagation: 'downloads', engine: 'results CSV',
      projections: 'downloads', summary: 'summary CSV',
      crossval: 'comparison CSV', district: 'district CSV', data: 'downloads'
    };
    const exportName = titles[tabId] || 'Export';
    const lbl = $('footExportLabel');
    if (lbl) lbl.textContent = (DIE.I18n && DIE.I18n.t) ? DIE.I18n.t('Export') : 'Export';
    const exp = $('footExportBtn');
    if (exp) {
      exp.title = 'Export — ' + exportName;
      exp.setAttribute('aria-label', 'Export ' + exportName);
    }
    renderEraPill(tabId);
  }

  /* ================================================ SURFACE COLOUR (D22) ==
   * Colour is a location, not a preference: the CSS derives every chrome
   * accent from `--ws`, which is set by `body[data-tab]`. There is no theme
   * picker and nothing to persist — switching surface is the only control.
   * Charts already on screen are re-tinted by DIE.Charts.applyAccent() from
   * switchTab(), so hover and range chrome follow without touching data. */

  /* ======================================================== ERA PILL =====
   * A standing, honest statement of which record the current surface reads.
   * Era A (reconstruction), B (gridded product) and C (projections) are never
   * silently spliced; the pill is the always-visible receipt for that rule. */
  const ERA_BY_TAB = { atlas: 'a', projections: 'c', summary: 'c' };
  /* The Era-B span is extended by the monthly refresh, so every year range is
   * read from the contract (metadata.period) instead of being hard-coded: a
   * stale year in the nav or the pill would be an era-honesty defect (R2) the
   * moment the record moves on. consistency-check: allow */
  function recordSpan() {
    return DIE.recordSpan ? DIE.recordSpan() : '';
  }
  /** The span as it reads inside a sentence; before metadata has loaded the
   *  honest wording is "full", never a guessed year. */
  function recordSpanWords() {
    return recordSpan() || 'full';
  }
  const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
  function monthYear(ym) {
    const m = /^(\d{4})-(\d{2})$/.exec(String(ym || ''));
    return m ? MONTH_LONG[+m[2] - 1] + ' ' + m[1] : String(ym || '');
  }
  const ERA_COPY = {
    a: {
      short: 'Era <b>A</b> &middot; Atlas 1901&ndash;2025',
      long:
        'Era A — Drought Atlas of India reconstruction (SPEI), 1901–2025. ' +
        'A reconstruction, served at district level; never spliced with the ' +
        '%SPAN% gridded product.'
    },
    b: {
      short: 'Era <b>B</b> &middot; Gridded Product',
      long:
        'Era B — Gridded Multi-Source Product (CHIRPS, ERA5-Land, MODIS), ' +
        '%SPAN%. Observation-based gridded sources; each indicator family ' +
        'reads its own source and they are never merged.'
    },
    c: {
      short: 'Era <b>C</b> &middot; Projections',
      long:
        'Era C — Bias-corrected CMIP6 projections under SSP2-4.5 and ' +
        'SSP5-8.5. Simulations, never forecasts; never spliced with Era B.'
    },
    'c-minus-b': {
      short: 'Era <b>C</b> &minus; B &middot; Delta to 2100',
      long:
        'A per-era delta: Era-C projections compared against the Era-B ' +
        '1981–2014 baseline. Two eras are computed separately and shown ' +
        'side by side — never as one continuous series.'
    },
    'a-vs-b': {
      short: 'Era <b>A</b> &harr; B &middot; Compared',
      long:
        'Era A (Drought Atlas reconstruction, station-based SPEI) and Era B ' +
        '(Gridded Multi-Source Product, CHIRPS precipitation with ERA5-Land ' +
        'PET) compared over their 1981–2014 overlap. Two independent records ' +
        'read side by side — never merged, never spliced into one series.'
    }
  };
  function renderEraPill(tabId) {
    const pill = $('eraPill');
    if (!pill) return;
    const key = tabId === 'summary' ? 'c-minus-b'
      : tabId === 'crossval' ? 'a-vs-b' : ERA_BY_TAB[tabId] || 'b';
    const copy = ERA_COPY[key];
    const long = copy.long.replace(/%SPAN%/g, recordSpanWords());
    pill.dataset.era = key === 'c-minus-b' ? 'c'
      : key === 'a-vs-b' ? 'ab' : key;
    pill.innerHTML = '<span class="era-dot" aria-hidden="true"></span>' + copy.short;
    pill.title = long;
    pill.setAttribute('aria-label', long);
  }

  /* ===================================================== ASK THE RECORD ==
   * Depth-1 answers: the question cards route to the workspace that holds the
   * evidence. "latest" additionally snaps the shared date cursor to the most
   * recent available month, so the answer describes now rather than wherever
   * the slider was left. */
  function runAsk(which) {
    const target = {
      latest: 'overview',
      historical: 'historical',
      events: 'events',
      projections: 'projections',
      atlas: 'atlas'
    }[which] || 'overview';
    switchTab(target);
    if (which === 'latest') {
      const ds = currentDataset();
      if (ds) {
        const idx = ds.availableEndIndex >= 0
          ? ds.availableEndIndex
          : ds.dates.length - 1;
        if (idx !== DIE.state.dateIdx) {
          DIE.Filters.set({ dateIdx: idx });
        }
      }
      const mapPanel = $('mapPanel');
      if (mapPanel && mapPanel.scrollIntoView) {
        const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        mapPanel.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
      }
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    if (DIE.Telemetry) DIE.Telemetry.track('ask_open', { question: which, tab: target });
  }

  async function routeFromHash() {
    if (DIE.Permalink) DIE.Permalink.beginRoute();
    try {
      const parsed = DIE.Permalink
        ? DIE.Permalink.parse(location.hash)
        : { tab: (location.hash || '').replace('#', ''), doc: null, params: null };
      const h = parsed.tab || '';
      const slash = h.indexOf('/');
      const tab = slash > 0 ? h.slice(0, slash) : h;
      const doc = parsed.doc || (slash > 0 ? h.slice(slash + 1) : null);
      // '#docs' and '#documentation' are friendly aliases for the
      // Documentation & Resources workspace (whose router id stays 'data').
      const routed = { docs: 'data', documentation: 'data' }[tab] || tab;
      // Shared study-context state is applied BEFORE the tab renders, so the
      // first paint of a permalink is already the linked view.
      if (parsed.params && DIE.Permalink) {
        try { await DIE.Permalink.applyShared(parsed.params); }
        catch (err) { console.warn('[permalink] shared state not applied:', err); }
      }
      // District profile route (#/district/<id>). The path id is authoritative
      // after shared params, so a crafted link cannot land on the wrong district.
      if (parsed.district) {
        const d = DIE.registry && DIE.registry.districts.get(parsed.district);
        if (d) {
          DIE.Filters.set({ extent: 'district', stateId: d.sid, districtId: d.id });
          switchTab('district', false);
          if (DIE.DistrictProfile) DIE.DistrictProfile.refresh();
          return;
        }
        switchTab('overview', false);
        return;
      }
      if (routed === 'district') {
        const id = DIE.state.districtId || 'gujarat-ahmedabad';
        const d = DIE.registry &&
          (DIE.registry.districts.get(id) ||
           DIE.registry.districts.get('gujarat-ahmedabad'));
        if (d) {
          DIE.Filters.set({ extent: 'district', stateId: d.sid, districtId: d.id });
        }
        switchTab('district', false);
        if (DIE.DistrictProfile) DIE.DistrictProfile.refresh();
        return;
      }
      switchTab(TABS.some((t) => t.id === routed) ? routed : 'overview', false);
      if (parsed.params && DIE.Permalink) {
        try { await DIE.Permalink.applyTab(routed, parsed.params); }
        catch (err) { console.warn('[permalink] tab state not applied:', err); }
      }
      // deep link to a documentation section (optionally a method anchor):
      // #data/k-methodology/method-events
      if (routed === 'data' && doc) {
        const parts = String(doc).split('/');
        const sec = parts[0];
        const anchor = parts[1];
        if (DOC_SECTIONS.includes('doc-' + sec)) {
          goDoc('doc-' + sec, anchor);
        }
      }
    } finally {
      if (DIE.Permalink) DIE.Permalink.endRoute();
    }
  }

  /* ==================================================== DOCS NAVIGATION ==
   * Data & Methods is the single documentation centre (sections A-G).
   * Every "help" control in the app carries data-doc="..." and jumps to
   * the relevant section instead of opening a duplicated dialog. */
  const DOC_SECTIONS = [
    'doc-a-about', 'doc-b-dataset', 'doc-c-methods', 'doc-d-quality',
    'doc-e-limits', 'doc-f-repro', 'doc-g-downloads',
    'doc-k-methodology', 'doc-l-governance', 'doc-m-reality',
    'doc-n-status', 'doc-p-sql',
    'doc-h-versions', 'doc-i-guide', 'doc-j-glossary'
  ];
  function goDoc(sec, anchor) {
    if (DIE.Telemetry) DIE.Telemetry.track('docs_open', { section: sec });
    switchTab('data');
    // Applied immediately (deep links must work even in an unfocused tab,
    // where rAF is throttled) and again after a frame so the scroll measures
    // the fresh layout of a just-revealed tab. Both runs are idempotent.
    const apply = () => {
      if (sec === 'doc-top') {
        $('viewData').scrollIntoView({ behavior: 'instant', block: 'start' });
        return;
      }
      const el = $(sec);
      if (!el) return;
      el.open = true;
      const target = (anchor && /^[a-z0-9-]+$/i.test(anchor))
        ? (document.getElementById(anchor) || el) : el;
      // instant landing: smooth page-scroll would race the measurement and
      // feel laggy for anchor-style navigation
      target.scrollIntoView({ behavior: 'instant', block: 'start' });
      target.classList.remove('doc-flash');
      // restart the highlight animation
      void target.offsetWidth;
      target.classList.add('doc-flash');
      setTimeout(() => target.classList.remove('doc-flash'), 1800);
      if (target !== el) {
        target.setAttribute('tabindex', '-1');
        try { target.focus({ preventScroll: true }); } catch (e) {}
      }
    };
    apply();
    requestAnimationFrame(apply);
  }

  /* =========================================================== SHELL UI == */
  function wireShell() {
    // documentation navigation (Data & Methods is the single doc centre)
    document.querySelectorAll('[data-doc]').forEach((btn) => {
      btn.addEventListener('click', () => goDoc(btn.dataset.doc));
    });

    // Living methodology anchors (M10.7): jump + copy a citable sub-anchor.
    document.querySelectorAll('[data-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const el = document.getElementById(btn.dataset.jump);
        if (!el) return;
        el.scrollIntoView({ behavior: 'instant', block: 'start' });
        el.classList.remove('doc-flash');
        void el.offsetWidth;
        el.classList.add('doc-flash');
        setTimeout(() => el.classList.remove('doc-flash'), 1800);
      });
    });
    document.querySelectorAll('[data-anchor]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const anchor = btn.dataset.anchor;
        const url = location.href.split('#')[0] + '#data/k-methodology/' + anchor;
        try {
          await navigator.clipboard.writeText(url);
          toast('Anchor copied', 'Citable method link is on your clipboard.');
        } catch (err) {
          toast('Could not copy automatically', url, 'warn');
        }
        if (DIE.Telemetry) {
          try { DIE.Telemetry.track('method_anchor_copy', { anchor }); } catch (e) {}
        }
      });
    });
    document.addEventListener('keydown', (e) => {
      // "?" jumps to the user guide section unless the user is typing.
      const typing = /^(INPUT|SELECT|TEXTAREA)$/.test((document.activeElement || {}).tagName || '');
      if (e.key === '?' && !typing && e.target === document.body) {
        goDoc('doc-i-guide');
        e.preventDefault();
      }
      // arrow-key tab navigation stays inside the active product's lens row
      // (the Documentation group has no lens button, and single-surface
      // products hide their lens strip entirely)
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const group = TAB_GROUP[currentTab];
        const navTabs = TABS.filter((t) => {
          const b = $(t.btn);
          return b && TAB_GROUP[t.id] === group && b.offsetParent !== null;
        });
        const idx = navTabs.findIndex((t) => t.id === currentTab);
        if (idx >= 0 && document.activeElement && document.activeElement.role === 'tab') {
          const next = navTabs[(idx + (e.key === 'ArrowRight' ? 1 : navTabs.length - 1)) % navTabs.length];
          $(next.btn).focus();
          switchTab(next.id);
          e.preventDefault();
        }
      }
    });

    /* --------------------------------------- sidebar footer actions ------- */
    // Documentation & Resources entry (book icon): opens the documentation
    // workspace at the top and is tracked by goDoc() as docs_open.
    $('footDocsBtn').addEventListener('click', () => goDoc('doc-top'));
    // Contextual export: triggers the active workspace's primary export
    // (reusing the existing, already-instrumented controls).
    $('footExportBtn').addEventListener('click', () => {
      const map = { overview: 'mapPngBtn', historical: 'tableCsvBtn', events: 'evtCsvBtn', engine: 'elResultCsv', summary: 'sumCsvBtn', crossval: 'cvCsvBtn' };
      const target = map[currentTab];
      if (target && $(target)) { $(target).click(); return; }
      goDoc('doc-g-downloads'); // propagation + docs: export centre
    });
    // Copy a state-encoding deep link (M10.4): owned by DIE.Permalink, which
    // serialises indicator + geography + period + date + panel settings.
    // Collapse the panel on desktop (drawer mode ignores this; same code
    // path as the chevron in the sidebar head).
    $('footCollapseBtn').addEventListener('click', () => {
      if (DIE.Telemetry) DIE.Telemetry.track('panel_toggle', { control: 'sidebar_footer', collapsed: true });
      setFiltersCollapsed(true, true);
    });
    // Collapsed-rail quick actions mirror the footer controls. Route each one
    // to its canonical button so the existing handlers, telemetry and
    // permalink wiring stay the single source of truth. (data-share buttons
    // are wired directly by permalink.js.)
    document.querySelectorAll('[data-mini-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const map = {
          docs: 'footDocsBtn',
          reset: 'resetBtn',
          export: 'footExportBtn',
          expand: 'sidebarExpand'
        };
        const target = $(map[btn.dataset.miniAction]);
        if (target) target.click();
      });
    });

    // lens tabs (the Documentation group has no lens button - it opens from
    // the product row or the sidebar footer - so btn can be null)
    TABS.forEach((t) => {
      const btn = $(t.btn);
      if (btn) btn.addEventListener('click', () => {
        if (t.id === 'district') {
          // dedicated path route: #/district/<id>
          openDistrict(DIE.state.districtId);
          return;
        }
        switchTab(t.id);
      });
    });
    window.addEventListener('hashchange', routeFromHash);

    /* Language switch re-renders the current route: composed panels (district
     * profile headline, chart feet, pager infos) are built at render time via
     * t(), so the dictionary walk alone cannot reword them (M11.5, Owner:
     * "people will read this"). The event is dispatched by i18n.set(); the
     * re-render is the same path a hashchange takes. Coalesced: a rapid
     * toggle queues one trailing re-render instead of stacking runs. */
    let langRerenderBusy = false;
    let langRerenderQueued = false;
    document.addEventListener('die:lang', () => {
      if (langRerenderBusy) { langRerenderQueued = true; return; }
      langRerenderBusy = true;
      Promise.resolve(routeFromHash()).catch((e) => console.error(e)).finally(() => {
        langRerenderBusy = false;
        if (langRerenderQueued) {
          langRerenderQueued = false;
          document.dispatchEvent(new CustomEvent('die:lang'));
        }
      });
    });

    /* --------------------------------------- "Ask the record" entry ------ */
    // Each card is a question, not a chart title. The handler routes to the
    // surface that holds the evidence; "latest" also snaps to the most recent
    // available month so the answer is about now, not about a stale cursor.
    document.querySelectorAll('[data-ask]').forEach((btn) => {
      btn.addEventListener('click', () => runAsk(btn.dataset.ask));
    });

    // fullscreen
    $('fullscreenBtn').addEventListener('click', () => {
      if (DIE.Telemetry) DIE.Telemetry.track('fullscreen', { entering: !document.fullscreenElement });
      if (!document.fullscreenElement) {
        (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen || function () {}).call(document.documentElement);
      } else {
        (document.exitFullscreen || document.webkitExitFullscreen || function () {}).call(document);
      }
    });

    // mobile drawer
    $('navToggle').addEventListener('click', () => {
      if (!drawerMq.matches) return;
      const open = $('sidebar').classList.toggle('is-open');
      $('navToggle').setAttribute('aria-expanded', String(open));
      $('scrim').hidden = !open;
      if (DIE.Telemetry) DIE.Telemetry.track('drawer_toggle', { open: open });
    });
    $('sidebarClose').addEventListener('click', closeDrawer);
    $('scrim').addEventListener('click', closeDrawer);

    /* -------------------------- minimisable per-workspace introductions */
    document.querySelectorAll('.vi-toggle').forEach((btn) => {
      const intro = btn.closest('.view-intro');
      if (!intro) return;
      const key = 'die.introCompact.' + (btn.dataset.intro || currentTab);
      /* Default: collapsed (the strip is one line; the detail expands on
         demand). Only an explicit stored '0' reopens a workspace. */
      let compact = true;
      try {
        if (sessionStorage.getItem(key) === '0') compact = false;
      } catch (e) {}
      const syncBtn = () => {
        const isCompact = intro.classList.contains('is-compact');
        btn.setAttribute('aria-expanded', String(!isCompact));
        btn.setAttribute('aria-label', isCompact
          ? 'Expand workspace introduction'
          : 'Minimise workspace introduction');
      };
      // Mirror the stored state instead of only adding it: the HTML marks every
      // strip is-compact by default, so an explicit '0' must REMOVE the class.
      intro.classList.toggle('is-compact', compact);
      syncBtn();
      btn.addEventListener('click', () => {
        const now = intro.classList.toggle('is-compact');
        try { sessionStorage.setItem(key, now ? '1' : '0'); } catch (e) {}
        syncBtn();
      });
    });

    /* --------------------------------------- collapsible filter sidebar --- */
    $('sidebarCollapse').addEventListener('click', () =>
      setFiltersCollapsed(true, true));
    $('sidebarExpand').addEventListener('click', () =>
      setFiltersCollapsed(false, true));
    $('sidebarCollapse').addEventListener('click', () => {
      if (DIE.Telemetry) DIE.Telemetry.track('panel_toggle', { control: 'sidebar', collapsed: true });
    });
    $('sidebarExpand').addEventListener('click', () => {
      if (DIE.Telemetry) DIE.Telemetry.track('panel_toggle', { control: 'sidebar', collapsed: false });
    });
    const storedCollapsed = (() => {
      try { return localStorage.getItem(FILTERS_KEY) === '1'; } catch (e) { return false; }
    })();
    if (storedCollapsed && !drawerMq.matches) setFiltersCollapsed(true, false);
    // Entering drawer mode always clears the desktop collapsed rail.
    if (drawerMq.matches) setFiltersCollapsed(false, false);

    // Data & Methods accordions: clicking a button/link inside the summary
    // must not toggle the panel.
    document.querySelectorAll('details.acc-panel > summary').forEach((sum) => {
      sum.addEventListener('click', (e) => {
        if (e.target.closest('button, a, input, select, label')) {
          e.preventDefault();
        }
      });
    });

    // clear district selection
    $('clearSelectionBtn').addEventListener('click', () => {
      DIE.Filters.set({
        extent: DIE.state.stateId ? 'state' : 'india',
        districtId: null
      });
    });

    // Overview contextual controls
    $('tsTrendChk').addEventListener('change', () => renderTimeSeries());
    $('mapPngBtn').addEventListener('click', () => DIE.MapView.exportPNG());
    document.querySelectorAll('input[name="rankBy"]').forEach((r) =>
      r.addEventListener('change', () => renderRanking()));

    // Historical controls
    document.querySelectorAll('input[name="trendGran"]').forEach((r) =>
      r.addEventListener('change', () => Historical.renderTrend()));

    // Events controls (definition changes re-run detection — show the
    // progress cursor; the strip sits on the workspace so the wait is visible)
    const slowEvt = (fn) => { if (DIE.deferBusy) DIE.deferBusy(fn); else fn(); };
    $('evtMinDur').addEventListener('change', () => slowEvt(() => EventsView.refresh()));
    $('evtThreshold').addEventListener('change', () => slowEvt(() => EventsView.refresh()));
    $('evtSearch').addEventListener('input', () => { trackSearch('events'); EventsView.renderTable(); });
    $('evtYear').addEventListener('change', () => EventsView.renderTable());
    $('evtCsvBtn').addEventListener('click', () => EventsView.exportCSV());
    document.querySelectorAll('#evtTable th.sortable').forEach((th) => {
      th.addEventListener('click', () => {
        const key = th.dataset.key;
        if (EventsView.sortKey === key) EventsView.sortDir *= -1;
        else { EventsView.sortKey = key; EventsView.sortDir = key === 'district' || key === 'state' || key === 'start' || key === 'end' ? 1 : -1; }
        if (DIE.Telemetry) DIE.Telemetry.track('table_sort', { table: 'events', key: key });
        EventsView.renderTable();
      });
    });
    $('evtDetailClose').addEventListener('click', () => { $('evtDetailPanel').hidden = true; });
    document.querySelectorAll('input[name="sensMode"]').forEach((r) =>
      r.addEventListener('change', () => EventsView.renderSensitivity()));

    // Propagation controls (pair change recomputes correlations + bootstrap)
    const slowProp = (fn) => { if (DIE.deferBusy) DIE.deferBusy(fn); else fn(); };
    $('propIndA').addEventListener('change', () => {
      trackPropPair();
      slowProp(() => { Propagation.renderMain(); Propagation.renderDistrictLagMap(); });
    });
    $('propIndB').addEventListener('change', () => {
      trackPropPair();
      slowProp(() => { Propagation.renderMain(); Propagation.renderDistrictLagMap(); });
    });
    // Single-date comparison module (Propagation tab)
    ['cmpIndA', 'cmpIndB', 'cmpDate'].forEach((id) =>
      $(id).addEventListener('change', () => trackCmp()));
    document.querySelectorAll('input[name="cmpView"]').forEach((r) =>
      r.addEventListener('change', () => trackCmp()));

    // Data tab
    $('methDocBtn').addEventListener('click', async () => {
      try {
        const text = await DIE.loader.fetchText('docs/methodology.md');
        A().toText('methodology.md', text, 'text/markdown;charset=utf-8');
      } catch (err) { toast('Export failed', String(err.message || err), 'error'); }
    });
    if ($('validateAllBtn')) {
      $('validateAllBtn').addEventListener('click', () => {
        if (DIE.Telemetry) DIE.Telemetry.track('validate_all', {});
        DataView.validateAll();
      });
    }
    // User-guide download buttons live outside #downloadsTab (guide panel).
    document.addEventListener('click', async (e) => {
      const btn = e.target.closest && e.target.closest('[data-dl="sqlguide"]');
      if (!btn || btn.closest('#downloadsTab')) return;
      try {
        const text = await DIE.loader.fetchText('docs/sql-guide.md');
        A().toText('sql-guide.md', text, 'text/markdown;charset=utf-8');
        toast('SQL guide saved', 'docs/sql-guide.md');
      } catch (err) { toast('Export failed', String(err.message || err), 'error'); }
    });

    // User-guide download buttons live outside #downloadsTab (guide panel).
    document.addEventListener('click', async (e) => {
      const btn = e.target.closest && e.target.closest('[data-dl="userguide"]');
      if (!btn || btn.closest('#downloadsTab')) return;
      try {
        const text = await DIE.loader.fetchText('docs/user-guide.md');
        A().toText('user-guide.md', text, 'text/markdown;charset=utf-8');
        toast('User guide saved', 'docs/user-guide.md');
      } catch (err) { toast('Export failed', String(err.message || err), 'error'); }
    });

    // comparison table controls (Historical tab)
    document.querySelectorAll('#compTable th.sortable').forEach((th) => {
      th.addEventListener('click', () => {
        const key = th.dataset.key;
        if (Table.sortKey === key) Table.sortDir *= -1;
        else { Table.sortKey = key; Table.sortDir = key === 'name' ? 1 : -1; }
        if (DIE.Telemetry) DIE.Telemetry.track('table_sort', { table: 'comparison', key: key });
        renderTable();
      });
    });
    $('tableSearch').addEventListener('input', () => { Table.page = 0; trackSearch('comparison'); renderTable(); });
    $('tableLevel').addEventListener('change', () => {
      Table.page = 0;
      if (DIE.Telemetry) DIE.Telemetry.track('table_level', { level: $('tableLevel').value });
      renderTable();
    });
    $('tableCsvBtn').addEventListener('click', exportTableCSV);

    // state changes — recompute only what the change affects, only for the
    // visible view. Hidden tabs are marked dirty and refresh on entry.
    DIE.bus.on('state', ({ changed, transient }) => {
      const needsData = changed.includes('indicator');
      const needsGeo = changed.some((k) => ['extent', 'stateId', 'districtId'].includes(k));
      const needsDate = changed.includes('dateIdx');
      const needsPeriod = changed.includes('period');
      const needsMapCfg = changed.some((k) => ['map', 'colourMode', 'basemap'].includes(k));
      const onOverview = currentTab === 'overview';

      if (needsData) {
        busy(true);
        $('bootOverlay').classList.remove('is-hidden');
        setBoot('Loading indicator ' + DIE.indicatorById.get(DIE.state.indicator).label + '…', 60);
        DIE.loader.indicator(DIE.state.indicator)
          .then(() => {
            if (DIE.state.dateIdx < 0) DIE.state.dateIdx = currentDataset().dates.length - 1;
            setBoot('Ready', 100);
            // Every tab depends on the indicator, so all become stale.
            Object.keys(DIRTY).forEach(markDirty);
            renderAll();
            setTimeout(() => { $('bootOverlay').classList.add('is-hidden'); busy(false); }, 200);
          })
          .catch((err) => {
            $('bootOverlay').classList.add('is-hidden');
            busy(false);
            toast('Could not load indicator', String(err.message || err), 'error');
          });
        return;
      }

      // Slider drag: update only the cheap layers (map colours, KPI text,
      // selection and the animation frame). Charts wait for the final change.
      if (transient) {
        if (onOverview) {
          run(renderTopbar);
          if (needsDate) {
            run(() => DIE.MapView.refresh());
            run(renderKPIs);
            run(renderSelectedInfo);
            run(renderRegionSummary);
            if (Evo.ready) run(() => { Evo.frame = DIE.state.dateIdx; Evo.drawFrame(); });
          }
        }
        return;
      }

      if (needsMapCfg || needsGeo) {
        if (onOverview) run(() => { if (needsGeo) DIE.MapView.fitRegion(); DIE.MapView.refresh(); });
        else markDirty('overview');
      } else if (needsDate && onOverview) {
        run(() => DIE.MapView.refresh());
      }

      if (onOverview) {
        run(renderTopbar);
        if (needsGeo || needsDate) {
          run(renderKPIs);
          run(renderDistChart);
          run(renderSelectedInfo);
          run(renderRegionSummary);
        }
        if (needsGeo || needsPeriod || needsDate) run(renderTimeSeries);
        if (needsGeo || needsDate || needsPeriod) run(renderRanking);
        if (needsGeo || needsPeriod) run(() => Evo.render(true));
        else if (needsDate && Evo.ready) run(() => { Evo.frame = DIE.state.dateIdx; Evo.drawFrame(); });
      } else {
        markDirty('overview');
      }

      // Hidden analytical tabs: flag stale instead of computing off-screen.
      if (needsGeo || needsPeriod) {
        if (Historical.ready) {
          if (currentTab === 'historical') run(() => Historical.renderAll());
          else markDirty('historical');
        }
        if (EventsView.ready) {
          if (currentTab === 'events') run(() => EventsView.refresh());
          else markDirty('events');
        }
      }
      // Propagation analyses are date-independent (period/geography only).
      if (needsGeo || needsPeriod) {
        if (Propagation.ready) {
          if (currentTab === 'propagation') run(() => Propagation.refresh());
          else markDirty('propagation');
        }
      }

      // District profile follows the selected district, indicator, date and
      // analysis period (M10.6).
      if (needsGeo || needsDate || needsPeriod) {
        if (currentTab === 'district' && DIE.DistrictProfile) {
          run(() => DIE.DistrictProfile.refresh());
        } else {
          markDirty('district');
        }
      }

      if (window.innerWidth <= 1024) closeDrawer();
    });

    DIE.bus.on('dataset:loaded', () => run(renderTopbar));

    // Plotly starts in the background. When it finishes, redraw the visible
    // workspace so the "engine loading" placeholders are replaced.
    DIE.bus.on('lib:ready', (name) => {
      if (name !== 'Plotly' || !window.Plotly) return;
      if (Views[currentTab]) {
        DIRTY[currentTab] = false;
        run(() => Views[currentTab]());
      }
    });
    DIE.bus.on('lib:failed', (name) => {
      if (name !== 'Plotly') return;
      toast('Chart engine unavailable',
        'Charts cannot render, but maps, statistics, tables and exports remain fully functional.', 'warn');
      if (Views[currentTab]) run(() => Views[currentTab]());
    });

    window.addEventListener('resize', debounce(() => {
      syncTopbarHeight();
      if (drawerMq.matches) {
        // entering drawer mode clears the desktop collapsed rail
        if ($('sidebar').classList.contains('is-collapsed')) setFiltersCollapsed(false, false);
      } else {
        closeDrawer();
      }
      if (DIE.MapView.main) DIE.MapView.main.invalidateSize();
      ['durMap', 'sevMap', 'propMap', 'evtDetailMap', 'evoMap'].forEach((id) => {
        if (DIE.MapView[id]) DIE.MapView[id].invalidateSize();
      });
      if (Propagation.mapA) Propagation.mapA.invalidateSize();
      if (Propagation.mapB) Propagation.mapB.invalidateSize();
      if (DIE.Projections && DIE.Projections.mapSize) DIE.Projections.mapSize();
    }, 250));
  }

  function closeDrawer() {
    $('sidebar').classList.remove('is-open');
    $('navToggle').setAttribute('aria-expanded', 'false');
    $('scrim').hidden = true;
  }

  /* ---- chrome behaviour (M7.4) ----------------------------------------- *
   * The product bar reads as a child row of the topbar: flush under it and
   * full-bleed across the content column (CSS). Behaviourally it steps out
   * of the way while the reader scrolls down and returns on the first
   * upward scroll, on focus, or near the top — never while a link inside it
   * has keyboard focus, and never when the reader asked for reduced motion
   * (the transform is instant then, which is still correct). */
  function wireChrome() {
    const nav = document.querySelector('.tab-nav');
    if (!nav) return;
    let last = window.scrollY;
    let frame = 0;

    const step = () => {
      frame = 0;
      const y = window.scrollY;
      const dy = y - last;
      if (Math.abs(dy) < 6) return;                 // ignore jitter
      last = y;
      if (dy > 0 && y > 220 && !nav.contains(document.activeElement)) {
        nav.classList.add('is-collapsed');
      } else if (dy < 0 || y < 140) {
        nav.classList.remove('is-collapsed');
      }
    };

    window.addEventListener('scroll', () => {
      if (!frame) frame = requestAnimationFrame(step);
    }, { passive: true });
    nav.addEventListener('focusin', () => nav.classList.remove('is-collapsed'));
  }

  /* ============================================= NAV EXPLAINERS (M7.4) ===
   * A short, delayed explanation for every product, lens and topbar utility.
   * The copy lives on the control itself (data-tip-title / data-tip-body) so a
   * description sits beside the label it explains; this only places one shared
   * card. Delayed (~450 ms) so sweeping the pointer across the bar never
   * flashes it; keyboard focus shows it at once, Escape always dismisses. */
  function wireNavTips() {
    const tip = $('navTip');
    const titleEl = $('navTipTitle');
    const bodyEl = $('navTipBody');
    if (!tip || !titleEl || !bodyEl) return;
    const triggers = Array.prototype.slice.call(
      document.querySelectorAll('[data-tip-title]')
    );
    let timer = 0;
    let current = null;

    const hide = () => {
      if (timer) { clearTimeout(timer); timer = 0; }
      if (current) {
        current.removeAttribute('aria-describedby');
        current = null;
      }
      tip.classList.remove('is-shown');
      // keep it out of the a11y tree and any hit-testing once faded out
      setTimeout(() => {
        if (!tip.classList.contains('is-shown')) tip.hidden = true;
      }, 160);
    };

    const place = (el) => {
      const r = el.getBoundingClientRect();
      tip.hidden = false;
      tip.classList.remove('is-shown');
      const tw = tip.offsetWidth;
      const th = tip.offsetHeight;
      let left = r.left + r.width / 2 - tw / 2;
      left = Math.max(10, Math.min(left, window.innerWidth - tw - 10));
      let top = r.bottom + 8;
      if (top + th > window.innerHeight - 8) top = Math.max(8, r.top - th - 8);
      tip.style.left = Math.round(left) + 'px';
      tip.style.top = Math.round(top) + 'px';
      // one frame from the hidden state so the fade/rise actually runs
      requestAnimationFrame(() => tip.classList.add('is-shown'));
    };

    const show = (el) => {
      if (!el.dataset.tipTitle) return;
      current = el;
      el.setAttribute('aria-describedby', 'navTip');
      titleEl.textContent = el.dataset.tipTitle;
      // General keeps the tip card compact (Owner 2026-12-14: the General tip
      // was extra tall): when a control carries a short one-line body for the
      // simple view, show that instead of the full research description. The
      // attribute is translated like any other (i18n.js ATTRS), so the short
      // body works in Hindi too.
      const general = (document.documentElement.dataset.experience === 'general');
      const body = (general && el.dataset.tipShort) ? el.dataset.tipShort : el.dataset.tipBody;
      bodyEl.textContent = body || '';
      place(el);
    };

    triggers.forEach((el) => {
      el.addEventListener('pointerenter', () => {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => show(el), 450);
      });
      el.addEventListener('pointerleave', hide);
      el.addEventListener('focus', () => {
        if (timer) clearTimeout(timer);
        show(el);
      });
      el.addEventListener('blur', hide);
      // clicking means the reader has chosen a destination — get out of the way
      el.addEventListener('click', hide);
    });
    window.addEventListener('scroll', hide, { passive: true });
    window.addEventListener('resize', hide);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') hide();
    });
  }

  /* ================================================ RAIL CONSOLES (M7.4) ==
   * Read-outs that mirror the Era-C and Era-A panel controls, plus quick
   * presets that drive those same controls through their own change events.
   * The panel select stays the single source of truth, so no analytic code is
   * duplicated and a permalink restores both the panel and the rail. */
  function optionLabel(sel, fallback) {
    if (!sel || sel.selectedIndex < 0) return fallback;
    const opt = sel.options[sel.selectedIndex];
    return opt ? opt.textContent.trim().replace(/\s*\(.*$/, "") : fallback;
  }

  function syncRailConsoles() {
    const pv = $('projVariable'), ps = $('projStatistic'), pw = $('projWindow');
    if (pv && $('railProjVariable')) $('railProjVariable').textContent = optionLabel(pv, '—');
    if (ps && $('railProjStat')) $('railProjStat').textContent = optionLabel(ps, '—');
    if (pw && $('railProjWindow')) $('railProjWindow').textContent = optionLabel(pw, '—');
    const sc = document.querySelector('input[name="projScenario"]:checked');
    if (sc && $('railProjScenario')) {
      $('railProjScenario').textContent =
        sc.value === 'ssp585' ? 'SSP5-8.5' : 'SSP2-4.5';
    }
    document.querySelectorAll('[data-proj-stat]').forEach((b) => {
      b.setAttribute('aria-pressed',
        String(!!ps && ps.value === b.dataset.projStat));
    });
    document.querySelectorAll('[data-proj-window]').forEach((b) => {
      b.setAttribute('aria-pressed',
        String(!!pw && pw.value === b.dataset.projWindow));
    });

    const av = $('atlasVariable'), am = $('atlasMonth'), ay = $('atlasYear');
    if (av && $('railAtlasVariable')) $('railAtlasVariable').textContent = optionLabel(av, '—');
    if (am && $('railAtlasMonth')) $('railAtlasMonth').textContent = optionLabel(am, '—');
    if (ay && $('railAtlasYear')) $('railAtlasYear').textContent = ay.value;
    document.querySelectorAll('[data-atlas-year]').forEach((b) => {
      b.setAttribute('aria-pressed',
        String(!!ay && ay.value === b.dataset.atlasYear));
    });
  }

  function wireRailConsoles() {
    ['projVariable', 'projStatistic', 'projWindow',
      'atlasVariable', 'atlasMonth', 'atlasYear'].forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('change', syncRailConsoles);
      if (id === 'atlasYear') el.addEventListener('input', syncRailConsoles);
    });
    document.querySelectorAll('input[name="projScenario"]').forEach((r) => {
      r.addEventListener('change', syncRailConsoles);
    });

    const applyProj = (selectId, value) => {
      const sel = $(selectId);
      if (!sel) return;
      const commit = () => {
        sel.value = value;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        syncRailConsoles();
      };
      // never fight the module's first render: wait for it, then apply
      if (DIE.Projections && DIE.Projections.whenReady) {
        DIE.Projections.whenReady().then(commit, commit);
      } else {
        commit();
      }
    };
    document.querySelectorAll('[data-proj-stat]').forEach((btn) => {
      btn.addEventListener('click', () => applyProj('projStatistic', btn.dataset.projStat));
    });
    document.querySelectorAll('[data-proj-window]').forEach((btn) => {
      btn.addEventListener('click', () => applyProj('projWindow', btn.dataset.projWindow));
    });

    document.querySelectorAll('[data-atlas-year]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const go = () => {
          // reuse the panel's own anchor button: one implementation of
          // "jump to 1918", not a second copy of the state change
          const src = document.querySelector(
            '.atlas-anchor[data-year="' + btn.dataset.atlasYear + '"]'
          );
          if (src) {
            src.click();
            // the panel handler updates the slider synchronously; mirror it
            syncRailConsoles();
            return;
          }
          const y = $('atlasYear');
          if (y) {
            y.value = btn.dataset.atlasYear;
            y.dispatchEvent(new Event('change', { bubbles: true }));
          }
        };
        if (DIE.AtlasView && DIE.AtlasView.whenReady) {
          DIE.AtlasView.whenReady().then(go, go);
        } else {
          go();
        }
      });
    });

    // The Era-C/Era-A modules fill some option lists during their first
    // render (projection indicators, atlas months). Mirror them whenever the
    // list changes so the rail can never show a stale "—".
    if (window.MutationObserver) {
      const mo = new MutationObserver(syncRailConsoles);
      ['projVariable', 'atlasMonth'].forEach((id) => {
        const el = $(id);
        if (el) mo.observe(el, { childList: true });
      });
    }
    syncRailConsoles();
  }

  /* Drawer mode (= mobile/tablet) owns the sidebar entirely; on desktop the
     sidebar can be collapsed to a narrow toggle. State is in localStorage. */
  const drawerMq = window.matchMedia('(max-width: 1024px)');
  const FILTERS_KEY = 'die.filtersCollapsed';

  function setFiltersCollapsed(collapsed, persist) {
    if (drawerMq.matches) collapsed = false; // drawer mode owns the sidebar
    $('sidebar').classList.toggle('is-collapsed', collapsed);
    document.body.classList.toggle('filters-collapsed', collapsed);
    $('sidebarCollapse').setAttribute('aria-expanded', String(!collapsed));
    $('sidebarExpand').setAttribute('aria-expanded', String(collapsed));
    if (persist) {
      try { localStorage.setItem(FILTERS_KEY, collapsed ? '1' : '0'); } catch (e) {}
    }
    // Nudge Leaflet + Plotly (responsive) after the layout has changed.
    setTimeout(() => window.dispatchEvent(new Event('resize')), 260);
  }

  /* ===================================================== STATIC TEXTS === */
  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  /** IMD benchmark table (M4, built 2026-11-22) — from data/imd_validation.json,
   * written by validation-studies/imd/99_memo.py from the Owner's local archive.
   * No numbers are typed here; if the artifact is absent the section says so. */
  async function renderImdValidation() {
    const el = $('imdValidation');
    if (!el || el.dataset.loaded === '1') return;
    let d;
    try {
      d = JSON.parse(await DIE.loader.fetchText('data/imd_validation.json'));
    } catch (err) {
      console.warn('[validation] IMD artifact unavailable:', err);
      el.innerHTML = '<p class="table-help">The IMD benchmark artifact is not ' +
        'available in this checkout, so no comparison numbers are shown (R3). ' +
        'Re-run <code>python validation-studies/imd/99_memo.py</code>.</p>';
      return;
    }
    el.dataset.loaded = '1';
    const pct = (v) => (Number.isFinite(v) ? (100 * v).toFixed(1) + ' %' : '—');
    const num = (v, nd = 3, sign = false) => (Number.isFinite(v)
      ? (sign && v >= 0 ? '+' : '') + v.toFixed(nd).replace('-', '−') : '—');
    const rows = (d.indicators || []).map((i) =>
      '<tr><td>' + escHtml(i.label) + '</td>' +
      '<td class="num">' + i.districts + '</td>' +
      '<td class="num">' + Number(i.pairs).toLocaleString('en-GB') + '</td>' +
      '<td class="num">' + num(i.r_median) + '</td>' +
      '<td class="num">' + num(i.bias, 3, true) + '</td>' +
      '<td class="num">' + num(i.rmsd) + '</td>' +
      '<td class="num">' + pct(i.state) + '</td>' +
      '<td class="num">' + pct(i.class_exact) + '</td></tr>').join('');
    const trends = (d.trends || []).map((t) =>
      '<tr><td>' + escHtml(t.label) + '</td>' +
      '<td class="num">' + t.imd_fdr + '</td>' +
      '<td class="num">' + t.era_b_fdr + '</td>' +
      '<td class="num">' + t.both_fdr + '</td>' +
      '<td class="num">' + pct(t.sign_agree) + '</td></tr>').join('');

    el.innerHTML =
      '<div class="table-scroll"><table class="comp-table"><thead><tr>' +
      '<th>Indicator</th><th class="num">Districts</th><th class="num">Pairs</th>' +
      '<th class="num">Median r</th><th class="num">Bias (IMD − Era B)</th>' +
      '<th class="num">RMSD</th><th class="num">State</th><th class="num">Class</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="table-help">Window ' + d.period[0] + '–' + d.period[1] +
      ', base ' + d.base[0] + '–' + d.base[1] +
      '. Bias is mean(IMD − Era B): a negative value means the independent IMD ' +
      'reference is drier. “State” is agreement on which side of −1.00 a month ' +
      'falls; “class” is exact McKee-class agreement (the near-normal bin ' +
      'dominates it, as expected).</p>' +
      (trends
        ? '<h3 class="gov-h">Trend detection — Mann–Kendall + Sen, BH-FDR q = 0.05</h3>' +
          '<div class="table-scroll"><table class="comp-table"><thead><tr>' +
          '<th>Indicator</th><th class="num">IMD significant</th>' +
          '<th class="num">Era B significant</th><th class="num">Both</th>' +
          '<th class="num">Sign agreement</th></tr></thead><tbody>' + trends +
          '</tbody></table></div>' +
          '<p class="table-help">Detection power differs (the records differ in ' +
          'input, length and, for SPEI, PET method), but among districts that ' +
          'trend significantly in both, the direction agrees — a discrepancy in ' +
          'detection, not a contradiction in sign.</p>'
        : '');
  }

  /** Reality-check boxes (M10.7) — rendered from the committed JSON so the
   * numbers cannot drift from the shipped record. */
  async function renderRealityChecks() {
    const el = $('realityBoxes');
    if (!el || el.dataset.loaded === '1') return;
    let data;
    try {
      const text = await DIE.loader.fetchText('data/reality_checks.json');
      data = JSON.parse(text);
    } catch (err) {
      console.warn('[evidence] reality checks unavailable:', err);
      el.innerHTML = '<p class="table-help">Reality checks are unavailable in this ' +
        'checkout; no placeholder numbers are shown (R3). Re-run ' +
        '<code>python scripts/verify_reality_checks.py</code>.</p>';
      return;
    }
    const n2 = (v) => (Number.isFinite(v) ? v.toFixed(2).replace('-', '−') : '—');
    const n1 = (v) => (Number.isFinite(v) ? v.toFixed(1).replace('-', '−') : '—');
    const pct = (v) => (Number.isFinite(v) ? Math.round(v * 100) + '%' : '—');
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthLabel = (ym) => MON[Number(ym.slice(5, 7)) - 1] || ym;
    const boxes = (data.checks || []).map((c) => {
      let nums = '';
      if (c.id === 'rajasthan-2002') {
        const m = c.numbers.months;
        nums = m.map((x) => monthLabel(x.date) + ': ' + x.n_drought + '/' + x.n +
          ' districts ≤ −1.00 (mean ' + n2(x.mean_area_weighted) + ')').join(' · ');
      } else if (c.id === 'all-india-spi3') {
        nums = c.numbers.n_at_or_below + ' of ' + c.numbers.n_months +
          ' months ≤ −1.00 — ' + c.numbers.months.map((x) =>
            monthLabel(x.date) + ' ' + x.date.slice(0, 4) + ' (' +
            n2(x.value) + ')').join(', ') + '.';
      } else if (c.id === 'marathwada-2015') {
        const n = c.numbers;
        nums = 'Sep 2015 SPI-3 mean ' + n2(n.spi3_2015_09.mean) + ' (' +
          pct(n.spi3_2015_09.share_le_minus1) + ' ≤ −1.00); ' +
          'Nov 2015 VCI mean ' + n1(n.vci_2015_11.mean) + ' (' +
          pct(n.vci_2015_11.share_below_30) + ' < 30); ' +
          'Jan 2016 mean ' + n1(n.vci_2016_01.mean) + ' (' +
          pct(n.vci_2016_01.share_below_30) + ' < 30).';
      }
      return '<article class="reality-box"><h3>' + escHtml(c.title) + '</h3>' +
        '<p>' + escHtml(c.claim) + '</p>' +
        '<div class="reality-num">' + escHtml(nums) + '</div>' +
        '<p class="reality-src"><b>Window:</b> ' + escHtml(c.window) +
        ' · <b>Checked against:</b> ' + escHtml(c.checked_against) + '</p>' +
        '<p class="reality-src"><b>Source:</b> <span class="mono">' +
        escHtml(c.source) + '</span></p></article>';
    }).join('');
    el.innerHTML = boxes;
    el.dataset.loaded = '1';
    if ($('realityMeta')) {
      $('realityMeta').textContent = 'external consistency · data v' +
        (data.data_version || '?') + ' · methodology ' +
        (data.methodology_version || '?') + ' · ' +
        (data.checks || []).length + ' checks';
    }
  }

  /** Public data-status panel (M3.2), rendered from data/status.json. */
  async function renderStatusPanel() {
    const cards = $('statusCards');
    if (!cards || cards.dataset.loaded === '1') return;
    let st;
    try {
      st = JSON.parse(await DIE.loader.fetchText('data/status.json'));
    } catch (err) {
      console.warn('[status] unavailable:', err);
      cards.innerHTML = '<p class="table-help">Status record unavailable in this ' +
        'checkout; rebuild it with <code>python scripts/build_status.py</code>.</p>';
      return;
    }
    const d = st.data || {};
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const ym = (s) => {
      if (!s) return '—';
      const m = /^(\d{4})-(\d{2})$/.exec(s);
      return m ? MON[+m[2] - 1] + ' ' + m[1] : s;
    };
    const era = d.eras || {};
    const eraList = ['observed', 'atlas', 'projections']
      .map((k) => era[k] && era[k].available ? (k === 'observed' ? 'B'
        : k === 'atlas' ? 'A' : 'C') : null)
      .filter(Boolean).join(' · ') || '—';
    const lagCls = d.lag_status === 'amber' ? ' is-amber' : ' is-ok';
    cards.innerHTML =
      '<div class="status-card"><div class="k">Data current to</div>' +
        '<div class="v">' + escHtml(ym(d.data_month)) + '</div>' +
        '<div class="s' + lagCls + '">' + (Number.isFinite(d.lag_days)
          ? d.lag_days + ' days behind · target ≤ ' + d.lag_threshold_days
          : 'lag unknown') + '</div></div>' +
      '<div class="status-card"><div class="k">Record</div>' +
        '<div class="v">' + escHtml(ym(d.period && d.period.start)) + ' – ' +
        escHtml(ym(d.period && d.period.end)) + '</div>' +
        '<div class="s">' + (d.indicators ? d.indicators.length : 0) +
        ' indicators · one fix per calendar month</div></div>' +
      '<div class="status-card"><div class="k">Version</div>' +
        '<div class="v">data v' + escHtml(d.version || '?') + '</div>' +
        '<div class="s">' + escHtml(d.methodology_version || '') +
        ' · pipeline ' + escHtml(d.pipeline_version || '?') + '</div></div>' +
      '<div class="status-card"><div class="k">Last pipeline run</div>' +
        '<div class="v">' + escHtml(st.run && st.run.last_run || '—') + '</div>' +
        '<div class="s">data updated ' + escHtml(d.updated || '—') + '</div></div>' +
      '<div class="status-card"><div class="k">Eras available</div>' +
        '<div class="v">' + escHtml(eraList) + '</div>' +
        '<div class="s">labelled, never spliced</div></div>';

    const indBody = $('statusIndicators').querySelector('tbody');
    indBody.innerHTML = (d.indicators || []).map((i) => (
      '<tr><td>' + escHtml(i.label || i.id) + '</td><td>' + escHtml(i.from) +
      '</td><td>' + escHtml(i.to) + '</td><td class="num">' + (i.months || '—') +
      '</td><td class="num">' + (Number.isFinite(i.completeness_pct)
        ? i.completeness_pct.toFixed(2) + '%' : '—') + '</td></tr>'
    )).join('');

    $('statusIssues').innerHTML = (st.known_issues || []).map((it) => (
      '<li><span class="issue-sev issue-' + escHtml(it.severity || 'info') +
      '">' + escHtml(it.severity || 'info') + '</span> ' + escHtml(it.text) + '</li>'
    )).join('') || '<li>No known issues recorded.</li>';

    const checkBody = $('statusChecks').querySelector('tbody');
    checkBody.innerHTML = (st.verification || []).map((c) => (
      '<tr><td>' + escHtml(c.label) + '</td><td>' + escHtml(c.detail) +
      '</td><td><code>' + escHtml(c.command) + '</code></td></tr>'
    )).join('');

    if ($('statusAsOf')) {
      $('statusAsOf').textContent = 'status as of ' + (st.as_of || '—') +
        ' · lag ' + (d.lag_days ?? '—') + ' d';
    }
    // M3.3 currency chip: data month + lag on every page, amber >45 days.
    const chip = $('chipUpdated');
    if (chip) {
      chip.textContent = t('Data · {m}', { m: ym(d.data_month) }) +
        (Number.isFinite(d.lag_days)
          ? t(' · {lag} d lag', { lag: d.lag_days })
          : t(' · lag unknown'));
      chip.classList.toggle('chip-warn', d.lag_status === 'amber');
      chip.title = 'Data current to ' + (d.data_month || '—') +
        ' · ' + (Number.isFinite(d.lag_days) ? d.lag_days + ' days behind' : 'lag unknown') +
        ' (target ≤ ' + (d.lag_threshold_days || 45) + ' days) · build updated ' +
        (d.updated || '—');
    }
    cards.dataset.loaded = '1';
  }

  /** Footer data-source line: all sources actually shipped, read from the
   *  data contract (never hand-typed years or model counts beyond metadata). */
  function footerSourcesText() {
    const meta = DIE.meta || {};
    const src = meta.sources || [];
    const has = (id) => src.some((x) => x.id === id);
    const parts = [];
    if (has('chirps-gee')) parts.push('CHIRPS v2.0 precipitation');
    if (has('era5-land-gee')) parts.push('ERA5-Land PET & soil moisture');
    if (has('modis-ndvi-gee')) parts.push('MODIS MOD13A3 NDVI');
    if (meta.era_a) parts.push('Drought Atlas of India v2 (SPEI reconstruction)');
    const ec = meta.era_c || {};
    const ens = ec.ensemble || ec.models;
    if (ens && ens.n) {
      parts.push('CMIP6 ensemble (' + ens.n + ' models)');
    }
    parts.push('IMD gridded benchmark (validation)');
    if (has('boundaries')) parts.push('India district boundaries');
    return t('Sources: {v}', { v: parts.join(' \u00b7 ') + '.' });
  }

  function renderStaticText() {
    $('chipUpdated').textContent = t('Updated · {v}', { v: DIE.meta.last_updated });

    const demo = isDemo();
    stampMapTag($('mapTag'), demo);
    // Single data-source label (previously repeated on every KPI card).
    const dpm = $('datePanelMeta');
    dpm.textContent = demo
      ? t('Source · synthetic demonstration dataset')
      : t('Source · GEE-derived research dataset');
    dpm.title = demo
      ? 'All values are generated by a seeded stochastic model and must not be cited as hydroclimatic evidence.'
      : 'Indicators derived from CHIRPS, ERA5-Land and MODIS with Google Earth Engine — research estimates, not operational products.';

    $('aboutDataMode').innerHTML = demo
      ? '<strong>This build ships a synthetic demonstration dataset</strong> (seeded stochastic generator, seed ' +
        DIE.meta.random_seed + ') processed end-to-end by the reference pipeline to validate the indicator ' +
        'computations, event identification and export chain. Values are not observed measurements. The data layer ' +
        'remains a documented, swappable contract: the static CSVs under <span class="mono">data/drought/</span> can ' +
        'be replaced with a real Earth-Engine extract without code changes (see README and ' +
        '<span class="mono">data-pipeline/docs/gee-update-guide.md</span>).'
      : '<strong>This build ships a historical research dataset</strong> derived with Google Earth Engine from CHIRPS, ERA5-Land and MODIS MOD13A3. SPI, SPEI and the soil-moisture anomaly cover ' +
        monthYear(DIE.meta.period.start) + ' to ' + monthYear(DIE.meta.period.end) +
        '; the Vegetation Condition Index starts in February 2000 (MODIS record). The data layer is a documented, swappable contract.';

    // The product bar and its explainer quote the record span, which the
    // monthly refresh moves: keep both in step with metadata.period (R2).
    const span = recordSpan();
    const recLink = document.querySelector('.tab-group[data-group="record"]');
    const recYears = $('recordYears');
    if (recYears) recYears.textContent = span;
    if (recLink) recLink.setAttribute('data-tip-title', 'Record · ' + span);

    if ($('chipDataMode')) {
      $('chipDataMode').textContent = t('Data mode · {v}', {
        v: DIE.meta.data_mode === 'static-research' ? t('Static research data')
          : DIE.meta.data_mode === 'static-demonstration' ? t('Static demonstration data (synthetic)')
          : DIE.meta.data_mode,
      });
    }

    let versionText = 'Methodology version ' + DIE.meta.methodology_version +
      ' · data mode: ' + DIE.meta.data_mode + ' · generated ' + DIE.meta.last_updated;
    if (DIE.meta.random_seed !== null && DIE.meta.random_seed !== undefined) {
      versionText += ' (numpy default_rng, seed ' + DIE.meta.random_seed + ')';
    }
    $('methVersion').textContent = versionText;
    $('methCitation').textContent = DIE.meta.citation;
    $('methReferencePeriod').textContent = DIE.meta.reference_period;
    $('aboutCitation').textContent = DIE.meta.citation;

    // Living evidence surfaces (M10.7). Version/date come from metadata; the
    // page revision is this build's date, stated explicitly.
    const mv = DIE.meta.methodology_version || '—';
    document.querySelectorAll('[data-method-version]').forEach((el) => {
      el.textContent = mv;
    });
    if ($('methodReference')) $('methodReference').textContent = DIE.meta.reference_period;
    if ($('methodRevision')) {
      $('methodRevision').textContent = 'methodology ' + mv + ' · page revised 2026-11-21';
    }
    if ($('govRevision')) {
      $('govRevision').textContent = 'methodology ' + mv + ' · register current to 2026-11-21';
    }
    $('govDisclaimer') && ($('govDisclaimer').textContent = t(DIE.meta.disclaimer));
    renderRealityChecks();
    renderStatusPanel();
    // footer provenance is a COMPACT pointer; the full data_provenance text
    // stays in data/metadata.json and renders live in Docs section B
    $('footerDisclaimer').textContent = t(DIE.meta.disclaimer);
    if ($('footerProvenance')) $('footerProvenance').textContent = footerSourcesText();
    $('footerVersion').textContent = 'v' + DIE.meta.version + ' · methodology ' + DIE.meta.methodology_version +
      ' · ' + (demo ? 'demonstration build (synthetic data)' : 'historical research build (GEE-derived data)');
    // Version history section (Documentation & Resources)
    if ($('versionMeta')) {
      $('versionMeta').textContent = 'Application v' + DIE.meta.version +
        ' · methodology ' + DIE.meta.methodology_version +
        ' · dataset built ' + DIE.meta.last_updated +
        ' · data mode ' + DIE.meta.data_mode;
    }

    // methodology classification table
    const spi = DIE.indicatorById.get('spi_3');
    const rowsHtml = spi.classes.map((c) =>
      '<tr><td><span class="sw" style="background:' + c.color + '"></span>' + c.label + '</td>' +
      '<td class="mono">' + fmtRangeLoose(c, spi) + '</td></tr>').join('');
    $('methClassTable').innerHTML =
      '<thead><tr><th>SPI / SPEI class</th><th>Value range (z-score)</th></tr></thead><tbody>' + rowsHtml + '</tbody>' +
      '<tbody>' + ['sma', 'vci'].map((k) => {
        const ind = DIE.indicatorById.get(k);
        return '<tr><td colspan="2" style="background:#FAFBFC"><b>' + ind.label + '</b> (' + ind.units +
          '): ' + ind.classes.map((c) => c.label + ' ' + fmtRangeLoose(c, ind)).join(' · ') + '</td></tr>';
      }).join('') + '</tbody>';

    $('sidebarFootMeta') && ($('sidebarFootMeta').textContent = '');
    // Composed through the message layer with a stable template key: the span
    // moves every month, so a dictionary key that embedded the dates would go
    // stale on the next refresh (the Hindi line would silently revert to
    // English). Numbers stay Latin by contract (D28).
    const footSpan = DIE.meta.period.start + ' \u2013 ' + DIE.meta.period.end;
    $('footPeriod').textContent = t('Gridded Multi-Source Product {span}', { span: footSpan });
    $('footRes').textContent = t(DIE.meta.temporal_resolution) + ' · ' + t(DIE.meta.spatial_units);
    $('footMode').textContent = isDemo()
      ? t('Demonstration dataset (synthetic · seed {s})', { s: DIE.meta.random_seed })
      : t('Data mode: {v}', { v: t(DIE.meta.data_mode === 'static-research' ? 'Static research data' : DIE.meta.data_mode) });
  }

  function fmtRangeLoose(c, ind) {
    const dec = ind.family === 'land' ? 0 : 2;
    const f = (v) => (v === null || v === undefined ? '' : v.toFixed(dec).replace('-', '−'));
    if (c.min === null || c.min === undefined) return '≤ ' + f(c.max);
    if (c.max === null || c.max === undefined) return '≥ ' + f(c.min);
    return f(c.min) + ' to ' + f(c.max);
  }

  /* ====================================================== TOPBAR CHIPS == */
  function renderTopbar() {
    const ds = currentDataset();
    const ym = DIE.Filters.dateYm();
    if ($('chipDate')) $('chipDate').textContent = t('View · {v}', { v: ym ? DIE.dates.label(ym) : '—' });
    if ($('chipAvail')) $('chipAvail').textContent = t('Availability · {p} valid', { p: ds
      ? (ds.report.completeness * 100).toFixed(1) : '—' });

    const note = $('indicatorAvailability');
    if (ds && note) {
      const from = ds.availableFrom || DIE.meta.period.start;
      const to = ds.availableTo || DIE.meta.period.end;
      const fullRecord = from.slice(0, 4) <= DIE.meta.period.start.slice(0, 4);
      note.textContent = fullRecord
        ? t('Available {a} – {b} (full record)', { a: DIE.dates.label(from), b: DIE.dates.label(to) })
        : t('Available {a} – {b} · source record begins {y}', { a: DIE.dates.label(from), b: DIE.dates.label(to), y: from.slice(0, 4) });
      if ($('chipAvail')) $('chipAvail').title = ds.indicator.label + ' has valid values from ' +
        DIE.dates.label(from) + ' to ' + DIE.dates.label(to) + '.';
    }
  }

  /* ============================================== VIEW 1 · OVERVIEW ===== */
  function renderKPIs() {
    const ds = currentDataset();
    if (!ds) return;
    const regionIds = ids();
    const s = A().regionStats(ds, DIE.state.dateIdx, regionIds);

    const ind = ds.indicator;
    const ymLabel = DIE.dates.label(DIE.Filters.dateYm() || '');

    setKpi('kpiArea', {
      value: Number.isFinite(s.affectedArea) ? DIE.fmt.area(s.affectedArea) : 'N/A',
      share: t('of {a} km² · {p}', { a: DIE.fmt.area(s.totalArea), p: DIE.fmt.pct(s.affectedPct) }),
      delta: deltaHtml(s),
      foot: t('Mild drought or worse · {d}', { d: ymLabel })
    });

    setKpi('kpiSevere', {
      value: Number.isFinite(s.severeArea) ? DIE.fmt.area(s.severeArea) : 'N/A',
      share: t('of {a} km² · {p}', { a: DIE.fmt.area(s.totalArea), p: DIE.fmt.pct(s.severePct) }),
      foot: t('Severe + extreme classes · {d}', { d: ymLabel })
    });

    const c = s.meanClass;
    $('kpiIntensity').querySelector('[data-value]').textContent = DIE.fmt.val(s.mean, ind);
    $('kpiIntensity').querySelector('[data-value]').classList.toggle('is-na', !Number.isFinite(s.mean));
    $('kpiIntensity').querySelector('[data-class]').innerHTML =
      (c
        ? '<span class="cat-chip" style="background:' + c.color +
          ';color:' + DIE.inkOn(c.color) + '">' + c.label + '</span>'
        : '—') +
      ' <span class="small">(' + ind.label + ', ' + ind.units + ')</span>';
    $('kpiIntensity').querySelector('[data-agg]').textContent =
      t('Area-weighted mean · {n}/{t} districts with data · {d}', {
        n: Number.isFinite(s.n) ? Math.round(s.n) : 0, t: s.districtsTotal, d: ymLabel
      });

    const dVal = $('kpiDistricts');
    dVal.querySelector('[data-value]').textContent =
      (Number.isFinite(s.nDrought) ? Math.round(s.nDrought) : 'N/A') + ' / ' + s.districtsTotal;
    dVal.querySelector('[data-severe]').innerHTML =
      '<b style="color:var(--danger)">' + (Number.isFinite(s.nSevere) ? Math.round(s.nSevere) : 'N/A') +
      '</b> ' + t('{k} districts under severe or extreme drought', { k: Number.isFinite(s.nSevere) ? Math.round(s.nSevere) : 'N/A' });
    dVal.querySelector('[data-coverage]').textContent =
      t('districts in drought · {d}', { d: ymLabel });

    $('mapPanelMeta').textContent = ind.label + ' · ' + DIE.Filters.regionLabel() + ' · ' + ymLabel;
    renderEvidence(s, ind);
  }

  /* ===================================================== EVIDENCE LINE ===
   * Every quoted number needs its receipt: which era, which product, which
   * window, which baseline, how many districts actually carry data. Values
   * come from the loaded metadata and the computed region statistics — the
   * line is never hand-typed and reports n = 0 honestly. */
  const PRODUCT_BY_INDICATOR = [
    { test: /^spi_/, label: 'CHIRPS v2.0 precipitation' },
    { test: /^spei_/, label: 'CHIRPS + ERA5-Land PET' },
    { test: /^soil_moisture/, label: 'ERA5-Land 0–100 cm soil water' },
    { test: /^vci/, label: 'MODIS MOD13A3 NDVI' }
  ];
  function productLabel(indicator) {
    const id = (indicator && indicator.id) || '';
    const hit = PRODUCT_BY_INDICATOR.find((p) => p.test.test(id));
    return hit ? hit.label : 'Gridded Multi-Source Product';
  }
  function baselineLabel(indicator) {
    if (indicator && /^vci/.test(indicator.id || '')) return 'VCI 2000–present';
    const text = (DIE.meta && DIE.meta.reference_period) || '';
    const m = text.match(/(\d{4})\D{1,6}(\d{4})/);
    return m ? m[1] + '–' + m[2] : '1981–2020';
  }
  function renderEvidence(s, ind) {
    const box = $('evidenceLine');
    if (!box) return;
    const st = DIE.state;
    const season = st.period && st.period.season && st.period.season !== 'all'
      ? ' · ' + st.period.season
      : '';
    const windowText = st.period && st.period.from && st.period.to
      ? st.period.from + '–' + st.period.to + season
      : (DIE.meta && DIE.meta.period
        ? DIE.meta.period.start + ' to ' + DIE.meta.period.end : '—');
    const n = Number.isFinite(s.n) ? Math.round(s.n) : 0;
    const nText = t('{n} of {t} districts with data', { n: n, t: s.districtsTotal });
    const chip = (k, v) =>
      '<span class="ev"><b>' + k + '</b><i class="ev-sep" aria-hidden="true">&middot;</i>' + v + '</span>';
    box.innerHTML =
      '<span class="ev-k">' + t('Receipts') + '</span>' +
      chip(t('Era B'), t('Gridded Multi-Source Product')) +
      chip(t('Source'), t(productLabel(ind))) +
      chip(t('Window'), windowText) +
      chip(t('Baseline'), baselineLabel(ind)) +
      chip(t('n'), nText) +
      '<a class="ev-how" href="#data/k-methodology/method-indicators">' + t('How this is made →') + '</a>';
  }

  function setKpi(id, o) {
    const card = $(id);
    const v = card.querySelector('[data-value]');
    v.textContent = o.value;
    v.classList.toggle('is-na', o.value === 'N/A');
    card.querySelector('[data-share]').textContent = o.share || '';
    if (o.delta !== undefined) card.querySelector('[data-delta]').innerHTML = o.delta;
    if (o.foot) card.querySelector('.kpi-foot').textContent = o.foot;
  }

  function deltaHtml(s) {
    if (!s.prev) return '<span class="flat">— first available observation</span>';
    const dArea = s.affectedArea - s.prev.affectedArea;
    const dPct = (s.affectedPct || 0) - (s.prev.affectedPct || 0);
    if (!Number.isFinite(dArea) || Math.abs(dArea) < 1) {
      return '<span class="flat">' + t('no change vs {d}', { d: DIE.dates.label(currentDataset().dates[s.prevDateIdx]) }) + '</span>';
    }
    const up = dArea > 0;
    return '<span class="' + (up ? 'up' : 'down') + '">' + (up ? '▲ +' : '▼ ') +
      DIE.fmt.int.format(Math.round(Math.abs(dArea))) + ' km² (' +
      (up ? '+' : '−') + Math.abs(dPct).toFixed(1) + ' pp)</span>' +
      '<span class="flat">' + t('vs {d}', { d: DIE.dates.label(currentDataset().dates[s.prevDateIdx]) }) + '</span>';
  }

  function renderSelectedInfo() {
    const ds = currentDataset();
    const box = $('selectedInfo');
    const btn = $('clearSelectionBtn');
    const id = DIE.state.districtId;
    if (!id || !ds) {
      box.innerHTML = '<p class="side-note">Click a district on the map, or choose one in the filter panel.</p>';
      btn.hidden = true;
      return;
    }
    const d = DIE.registry.districts.get(id);
    const i = ds.districtIndex.get(id);
    const v = (i === undefined) ? NaN : ds.values[i][DIE.state.dateIdx];
    const c = DIE.classify(v, ds.indicator);
    const comp = DIE.MapView.districtCompleteness(ds, id);
    box.innerHTML =
      '<div class="sel-name">' + d.name + '</div>' +
      '<div class="sel-state">' + d.state + '</div>' +
      '<div class="sel-grid">' +
      '<div><div class="k">' + ds.indicator.label + '</div><div class="v">' + DIE.fmt.val(v, ds.indicator) + '</div></div>' +
      '<div><div class="k">' + t('Class') + '</div><div class="v">' + (c ? c.label : t('No data')) + '</div></div>' +
      '<div><div class="k">' + t('District area') + '</div><div class="v">' + DIE.fmt.int.format(Math.round(d.area)) + ' km²</div></div>' +
      '<div><div class="k">' + t('Availability') + '</div><div class="v">' + (comp * 100).toFixed(0) + '%</div></div>' +
      '</div>' +
      '<p class="rail-note">' + t('All tabs now focus on this district.') + '</p>' +
      '<a class="btn btn-ghost sel-profile-link" href="#/district/' + id + '">' + t('Open district profile →') + '</a>';
    btn.hidden = false;
  }

  function renderRegionSummary() {
    const ds = currentDataset();
    if (!ds) return;
    const regionIds = ids();
    const s = A().regionStats(ds, DIE.state.dateIdx, regionIds);
    const label = DIE.Filters.regionLabel();
    const c = s.meanClass;

    $('regionSummary').innerHTML =
      '<div class="rs-row"><span class="rs-k">' + t('Region') + '</span><span class="rs-v">' + label + '</span></div>' +
      '<div class="rs-row"><span class="rs-k">' + t('Districts with data') + '</span><span class="rs-v">' +
      s.n + ' / ' + s.districtsTotal + '</span></div>' +
      '<div class="rs-row"><span class="rs-k">' + t('Region area') + '</span><span class="rs-v">' + DIE.fmt.area(s.totalArea) + '</span></div>' +
      '<div class="rs-row"><span class="rs-k">' + t('Area-weighted mean') + '</span><span class="rs-v">' +
      DIE.fmt.val(s.mean, ds.indicator) + ' ' + (c ? '· ' + c.label : '') + '</span></div>' +
      '<div class="rs-row"><span class="rs-k">' + t('Affected area') + '</span><span class="rs-v">' +
      DIE.fmt.pct(s.affectedPct) + ' · ' + DIE.fmt.int.format(Math.round(s.affectedArea)) + ' km²</span></div>' +
      '<div class="rs-row"><span class="rs-k">' + t('Severe + extreme') + '</span><span class="rs-v">' +
      DIE.fmt.pct(s.severePct) + ' · ' + DIE.fmt.int.format(Math.round(s.severeArea)) + ' km²</span></div>' +
      '<p class="rail-note">' + t('Full ranking: see the Most-affected-districts panel below and the Historical tab.') + '</p>';
  }

  function renderTimeSeries() {
    const ds = currentDataset();
    if (!ds) return;
    const regionIds = ids();
    const isDistrict = !!DIE.state.districtId;
    const series = isDistrict
      ? A().districtSeries(ds, DIE.state.districtId)
      : A().regionSeries(ds, regionIds);
    const label = DIE.Filters.regionLabel() + (isDistrict ? '' : ' (area-weighted mean)');

    let trend = null;
    const chk = $('tsTrendChk');
    const validN = series.pts.filter((p) => p.v !== null).length;
    chk.disabled = validN < 120;
    chk.parentElement.title = validN < 120
      ? 'Requires ≥ 120 valid observations (currently ' + validN + ')'
      : 'Ordinary least squares fit over valid months';
    if (chk.checked && validN >= 120) {
      const xs = [], ys = [];
      series.pts.forEach((p, j) => { if (p.v !== null) { xs.push(j); ys.push(p.v); } });
      const fit = A().ols(xs, ys);
      if (fit) trend = { ...fit, intercept: fit.intercept + fit.slope * xs[0], n: fit.n };
    }

    DIE.Charts.timeSeries($('tsChart'), { series, indicator: ds.indicator, regionLabel: label, trend });
    $('tsMeta').textContent = ds.indicator.label + ' · ' + label + ' · ' +
      (ds.availableFrom || DIE.meta.period.start) + '–' +
      (ds.availableTo || DIE.meta.period.end);
    $('tsFoot').textContent = t(
      isDistrict
        ? 'Solid grey: zero reference. Dotted red: drought-class thresholds ({bins}). Gaps are missing observations (never interpolated). {trendNote}Spatial unit: district. Source: {source}.'
        : 'Solid grey: zero reference. Dotted red: drought-class thresholds ({bins}). Gaps are missing observations (never interpolated). {trendNote}Spatial unit: districts, area-weighted. Source: {source}.',
      {
        bins: DIE.Charts.DIST_BINS.filter((b) => /drought/.test(b.key)).map((b) => b.label).join(', '),
        trendNote: trend
          ? t('Dashed red: OLS trend, slope {slope} units/month over {n} valid months (descriptive; inferential tests live in the Historical tab). ',
              { slope: trend.slope.toFixed(4), n: trend.n })
          : '',
        source: isDemo() ? t('demonstration dataset (synthetic)') : t('GEE-derived historical dataset'),
      });
  }

  function renderDistChart() {
    const ds = currentDataset();
    if (!ds) return;
    const regionIds = ids();
    const dist = A().severityDistribution(ds, DIE.state.dateIdx, regionIds);
    DIE.Charts.severityBars($('distChart'), { ...dist, indicator: ds.indicator });
    $('distMeta').textContent = DIE.Filters.regionLabel() + ' · ' + DIE.dates.label(DIE.Filters.dateYm() || '');
    $('distFoot').textContent =
      t('Share of region area per severity class ({area} total). Wet conditions aggregate all wet classes. Source: {source}.', {
        area: DIE.fmt.area(dist.regionArea),
        source: isDemo() ? t('demonstration data (synthetic)') : t('GEE-derived historical data'),
      });
  }

  /** Top-10 drought-affected districts at the current date. */
  function renderRanking() {
    const ds = currentDataset();
    if (!ds) return;
    const regionIds = ids();
    const byArea = (document.querySelector('input[name="rankBy"]:checked') || {}).value === 'area';
    const rows = regionIds.map((id) => {
      const d = DIE.registry.districts.get(id);
      const i = ds.districtIndex.get(id);
      const v = (i === undefined) ? NaN : ds.values[i][DIE.state.dateIdx];
      return { id, v, d };
    }).filter((r) => r.d && Number.isFinite(r.v));

    let top;
    if (byArea) {
      // sort districts in drought (mild or worse) by area descending
      top = rows.filter((r) => DIE.isDroughtClass(DIE.classify(r.v, ds.indicator)))
        .sort((a, b) => b.d.area - a.d.area).slice(0, 8);
    } else {
      top = rows.sort((a, b) => a.v - b.v).slice(0, 8);
    }

    const chartRows = top.map((r) => {
      const c = DIE.classify(r.v, ds.indicator);
      return {
        name: r.d.name, value: r.v, area: r.d.area,
        color: c ? c.color : '#968A74',
        classLabel: c ? c.label : 'no data'
      };
    });
    DIE.Charts.rankingBars($('rankChart'), { rows: chartRows, byArea, indicator: ds.indicator });
    $('rankMeta').textContent = ds.indicator.label + ' · ' + DIE.Filters.regionLabel() + ' · ' +
      DIE.dates.label(DIE.Filters.dateYm() || '');
    $('rankFoot').textContent = byArea
      ? 'Largest districts currently in mild-or-worse drought (equal-area km²).'
      : 'Lowest indicator values (most severe conditions) at the selected date; colour = drought class.';
  }

  /* ------------------------------------- Drought evolution (map + play) -- */
  /**
   * Animated drought evolution: dedicated choropleth (separate from the main
   * map so its zoom/pan state is untouched), area-in-drought timeline, frame
   * statistics and playback (play/pause, step, speed). The animation drives
   * only the evolution view — the global observation date stays put until the
   * user scrubs the evolution slider, which then syncs the whole dashboard.
   */
  const Evo = {
    ready: false,
    playing: false,
    timer: null,
    speed: 600,
    frame: -1,          // local animation frame (not DIE.state.dateIdx)

    init() {
      if (this.ready) return;
      this.ready = true;
      const mk = () => DIE.MapView.createChoropleth('evoMap', {
        basemap: 'plain',
        onDistrictClick: (id) => {
          const d = DIE.registry.districts.get(id);
          if (d) DIE.Filters.set({ extent: 'district', stateId: d.sid, districtId: id });
        }
      });
      DIE.MapView.evoMap = mk();

      // synchronised playback controls
      $('evoPlay').addEventListener('click', () => this.togglePlay());
      $('evoPrev').addEventListener('click', () => { this.pause(); this.step(-1); });
      $('evoNext').addEventListener('click', () => { this.pause(); this.step(1); });
      $('evoSpeed').addEventListener('change', (e) => {
        this.speed = +e.target.value;
        if (this.playing) { this.pause(); this.play(); }
      });
      const slider = $('evoSlider');
      slider.addEventListener('input', () => {
        this.pause();
        const ds = currentDataset();
        if (!ds) return;
        const idx = Math.min(ds.dates.length - 1, Math.max(0, +slider.value));
        // scrubbing the record syncs the global observation date
        DIE.Filters.set({ dateIdx: idx });
      });
      document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); });
      this.render(true);
    },

    togglePlay() { this.playing ? this.pause() : this.play(); },

    play() {
      const ds = currentDataset();
      if (!ds) return;
      // loop from the start when the record is exhausted
      if (this.frame < 0 || this.frame >= ds.dates.length - 1) this.frame = 0;
      this.playing = true;
      if (DIE.Telemetry) DIE.Telemetry.track('animation_play', { action: 'play', speed_ms: this.speed });
      $('evoPlay').textContent = 'Pause';
      $('evoPlay').setAttribute('aria-label', 'Pause animation');
      this.timer = setInterval(() => this.step(1), this.speed);
    },

    pause() {
      if (this.playing && DIE.Telemetry) DIE.Telemetry.track('animation_play', { action: 'pause', speed_ms: this.speed });
      this.playing = false;
      if (this.timer) { clearInterval(this.timer); this.timer = null; }
      const b = $('evoPlay');
      if (b) { b.textContent = 'Play'; b.setAttribute('aria-label', 'Play animation'); }
    },

    step(dir) {
      const ds = currentDataset();
      if (!ds) { this.pause(); return; }
      if (this.frame < 0) this.frame = DIE.state.dateIdx >= 0 ? DIE.state.dateIdx : ds.dates.length - 1;
      this.frame = Math.min(ds.dates.length - 1, Math.max(0, this.frame + dir));
      if (this.frame === 0 || this.frame === ds.dates.length - 1) this.pause();
      this.drawFrame();
    },

    /** Repaint one animation frame (map colours, corner date, timeline marker). */
    drawFrame() {
      const ds = currentDataset();
      const evoMap = DIE.MapView.evoMap;
      if (!ds || !evoMap) return;
      const idx = this.frame;
      evoMap.applyData(ds, idx, DIE.state.colourMode, null);
      $('evoDate').textContent = DIE.dates.label(ds.dates[idx]);
      stampMapTag($('evoMapTag'), isDemo());
      const slider = $('evoSlider');
      if (+slider.value !== idx) slider.value = idx;

      const s = A().regionStats(ds, idx, ids());
      $('evoFrameStats').innerHTML =
        '<b>' + DIE.dates.label(ds.dates[idx]) + '</b>' +
        '<span class="fs-seg">' + t('Area in drought:') + ' <b>' + DIE.fmt.pct(s.affectedPct) + '</b></span>' +
        '<span class="fs-seg">' + t('Severe + extreme:') + ' <b>' + DIE.fmt.pct(s.severePct) + '</b></span>' +
        '<span class="fs-seg">' + t('Area-weighted mean:') + ' <b>' + DIE.fmt.val(s.mean, ds.indicator) + '</b> ' + ds.indicator.units + '</span>';
    },

    /** Full refresh (indicator / geography / period change). */
    render(fit) {
      if (!this.ready) return;
      const ds = currentDataset();
      const evoMap = DIE.MapView.evoMap;
      if (!ds || !evoMap) return;
      const slider = $('evoSlider');
      slider.max = String(ds.dates.length - 1);

      // default the animation frame to the current observation date
      this.frame = DIE.state.dateIdx >= 0 ? DIE.state.dateIdx : ds.dates.length - 1;
      if (fit) evoMap.fitRegion(DIE.Filters.regionType(), DIE.state.districtId || DIE.state.stateId);
      this.drawFrame();

      // timeline of % area in drought + current marker
      const series = A().droughtAreaPctSeries(ds, ids());
      DIE.Charts.areaTimeline($('evoTimeline'), {
        dates: series.dates, pct: series.pct, frameIdx: this.frame
      });

      // (legend dropped: it duplicated the main-map severity legend; the
      // regional summary and frame stats above already carry the context)

      $('evoPanelMeta').textContent = t('{ind} · {region} · share of region area in mild-or-worse drought · missing months are never interpolated',
        { ind: ds.indicator.label, region: DIE.Filters.regionLabel() });
      $('evoFoot').textContent = t('{ind} · {region} · press Play to animate the full record (use the speed selector for slower/faster playback); drag the slider to set the observation date for the whole dashboard; {mode}.', {
        ind: ds.indicator.label, region: DIE.Filters.regionLabel(),
        mode: isDemo() ? t('demonstration data (synthetic)') : t('research data')
      });
    }
  };

  /* =========================================== VIEW 2 · HISTORICAL ===== */
  const Historical = {
    ready: false,

    init() {
      if (this.ready) return;
      this.ready = true;
      // statistic choropleths via the shared factory
      const mk = (id, name) => DIE.MapView.createChoropleth(id, { noScroll: false });
      DIE.MapView.durMap = mk('durMap');
      DIE.MapView.sevMap = mk('sevMap');
      setTimeout(() => {
        DIE.MapView.durMap && DIE.MapView.durMap.invalidateSize();
        DIE.MapView.sevMap && DIE.MapView.sevMap.invalidateSize();
      }, 60);
      this.renderAll();
    },

    renderAll() {
      this.renderSummary();
      this.renderFrequency();
      this.renderMaps();
      this.renderTrend();
      this.renderRecurrence();
      renderTable();
    },

    renderSummary() {
      const ds = currentDataset();
      if (!ds) return;
      const h = A().historicalSummary(ds, ids(), DIE.state.period, DIE.state.period.season);
      const label = DIE.Filters.regionLabel();

      $('histMeta').textContent = ds.indicator.label + ' · ' + label;
      $('histScope').textContent = periodLabel();
      $('histStats').innerHTML =
        statCell(h.droughtMonths, t('months in drought (of {n} valid)', { n: h.validScopeMonths })) +
        statCell(h.nEvents, 'drought events (runs ≥ 3 months)') +
        statCell(DIE.fmt.pct(h.droughtMonths / Math.max(1, h.validScopeMonths) * 100), '% of valid months') +
        statCell(h.severity.total.toFixed(1), 'cumulative severity (Σ deficit)');
      $('histNote').textContent = t('Event definition (default methodology): runs analysis — ≥ 3 consecutive months with {ind} ≤ {thr} (upper bound of the moderate-drought class). Severity = cumulative deficit below the truncation level; intensity = severity ÷ duration. Season filter applies to frequency statistics only.',
        { ind: ds.indicator.label, thr: h.threshold.toString().replace('-', '−') });
      this._h = h;
    },

    renderFrequency() {
      const ds = currentDataset();
      if (!ds) return;
      const h = this._h || A().historicalSummary(ds, ids(), DIE.state.period, DIE.state.period.season);
      const label = DIE.Filters.regionLabel();

      $('freqMeta').textContent = label + ' · ' + periodLabel();
      $('freqStats').innerHTML =
        statBlk(h.droughtMonths, 'months in drought', t('of {n} valid', { n: h.validScopeMonths })) +
        statBlk(h.nEvents, h.nEvents === 1 ? 'drought event' : 'drought events', 'runs ≥ 3 months') +
        statBlk(DIE.fmt.pct(h.droughtMonths / Math.max(1, h.validScopeMonths) * 100),
          'of valid months', 'share in drought');
      DIE.Charts.frequencyByYear($('freqChart'), { years: h.years, counts: h.counts });

      // district-wise frequency histogram (share of months in drought)
      const stats = A().districtStats(ds, ids(), DIE.state.period, { season: DIE.state.period.season });
      const freqs = stats.map((s) => s.droughtPct).filter(Number.isFinite);
      if (freqs.length) {
        const bins = [];
        for (let lo = 0; lo < 100; lo += 10) bins.push(lo);
        const counts = bins.map((lo) => freqs.filter((f) => f >= lo && f < lo + 10).length);
        const nTail = freqs.filter((f) => f >= 100).length;
        if (window.Plotly) {
          Plotly.react($('freqDistChart'), [{
            type: 'bar',
            x: bins.map((lo) => lo + '–' + (lo + 10)).concat(nTail ? ['100'] : []),
            y: counts.concat(nTail ? [nTail] : []),
            marker: { color: '#B94747' },
            hovertemplate: '<b>%{x}%</b><br>%{y} districts<extra></extra>'
          }], {
            font: { family: 'Inter, sans-serif', size: 11, color: '#2E2820' },
            margin: { l: 34, r: 10, t: 8, b: 30 },
            dragmode: false,
            paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
            xaxis: { title: { text: '% of valid months in drought', font: { size: 10, color: '#6E6250' } }, gridcolor: '#EFE8D8', linecolor: '#CFC2A8', tickfont: { size: 9 } },
            yaxis: { title: { text: 'districts', font: { size: 9.5, color: '#6E6250' } }, gridcolor: '#E1D7C3', linecolor: '#CFC2A8', rangemode: 'tozero' }
          }, { responsive: true, displaylogo: false, displayModeBar: false, scrollZoom: false, doubleClick: 'reset', modeBarButtonsToRemove: ['lasso2d', 'select2d', 'autoScale2d'] });
        }
      }
      $('freqFoot').textContent = 'Left: months below the truncation level per year (season filter applies). ' +
        'Right: distribution across districts of the share of valid months in drought.';
    },

    renderMaps() {
      const ds = currentDataset();
      if (!ds || !this.ready) return;
      const stats = A().districtStats(ds, ids(), DIE.state.period, { season: DIE.state.period.season });
      const label = DIE.Filters.regionLabel();
      const pl = periodLabel();

      // duration map + stats
      const durs = stats.filter((s) => Number.isFinite(s.meanDuration));
      const durLo = durs.length ? Math.min(...durs.map((s) => s.meanDuration)) : 0;
      const durHi = durs.length ? Math.max(...durs.map((s) => s.meanDuration)) : 1;
      $('durMeta').textContent = label + ' · ' + pl;
      $('durStats').innerHTML =
        statCell(fmtN(stats, 'meanDuration', 2), 'mean event duration (months)') +
        statCell(fmtN(stats, 'maxDuration', 0), 'max event duration (months)') +
        statCell(fmtN(stats, 'meanSeverity', 1), 'mean event severity');
      $('durNote').innerHTML = 'Mean event duration per district (complete events only; censored events excluded). ' +
        DIE.Charts.statLegendHtml('Mean duration', ' mo', durLo, durHi, DIE.Charts.statRampWarm);

      const durMapObj = DIE.MapView.durMap;
      if (durMapObj) {
        durMapObj.applyData(null, 0, 'classes', DIE.state.districtId, (id) => {
          const s = stats.find((x) => x.id === id);
          return s && Number.isFinite(s.meanDuration) ? s.meanDuration : NaN;
        }, (id) => {
          const s = stats.find((x) => x.id === id);
          return DIE.Charts.statRampWarm(s && Number.isFinite(s.meanDuration) ? s.meanDuration : NaN, durLo, Math.max(durHi, durLo + 0.01));
        }, DIE.MapView.regionFocus());
      }

      // severity map + stats
      const sevs = stats.filter((s) => Number.isFinite(s.cumulativeSeverity));
      const sevLo = sevs.length ? Math.min(...sevs.map((s) => s.cumulativeSeverity)) : 0;
      const sevHi = sevs.length ? Math.max(...sevs.map((s) => s.cumulativeSeverity)) : 1;
      $('sevMeta').textContent = label + ' · ' + pl;
      $('sevStats').innerHTML =
        statCell(fmtN(stats, 'meanSeverity', 2), 'mean event severity') +
        statCell(fmtN(stats, 'maxSeverity', 1), 'max event severity') +
        statCell(sum(stats, 'cumulativeSeverity', 1), 'cumulative severity (Σ)');
      $('sevNote').innerHTML = 'Cumulative event severity per district (Σ deficit over complete events). ' +
        DIE.Charts.statLegendHtml('Cumulative severity', '', sevLo, sevHi, DIE.Charts.statRampWarm);

      const sevMapObj = DIE.MapView.sevMap;
      if (sevMapObj) {
        sevMapObj.applyData(null, 0, 'classes', DIE.state.districtId, (id) => {
          const s = stats.find((x) => x.id === id);
          return s && Number.isFinite(s.cumulativeSeverity) ? s.cumulativeSeverity : NaN;
        }, (id) => {
          const s = stats.find((x) => x.id === id);
          return DIE.Charts.statRampWarm(s && Number.isFinite(s.cumulativeSeverity) ? s.cumulativeSeverity : NaN, sevLo, Math.max(sevHi, sevLo + 0.01));
        }, DIE.MapView.regionFocus());
      }

      function fmtN(rows, key, dec) {
        const vals = rows.map((r) => r[key]).filter(Number.isFinite);
        return vals.length ? (A().mean(vals)).toFixed(dec) : '—';
      }
      function sum(rows, key, dec) {
        const vals = rows.map((r) => r[key]).filter(Number.isFinite);
        return vals.length ? vals.reduce((a, b) => a + b, 0).toFixed(dec) : '—';
      }
    },

    renderTrend() {
      const ds = currentDataset();
      if (!ds) return;
      const gran = (document.querySelector('input[name="trendGran"]:checked') || {}).value || 'annual';
      const ts = A().trendSeries(ds, ids(), DIE.state.period, {
        granularity: gran, season: DIE.state.period.season
      });
      const label = DIE.Filters.regionLabel();

      // drop NaNs for the tests (chronological order preserved)
      const xs = [], vals = [];
      ts.values.forEach((v, i) => {
        if (Number.isFinite(v)) { xs.push(i); vals.push(v); }
      });

      let sen = null, mk = null;
      if (vals.length >= 4) {
        sen = S().senSlope(vals, 0.10);
        mk = S().mannKendall(vals, sen.slope);
      }

      // intercept for plotting: mean-centred
      if (sen && Number.isFinite(sen.slope)) {
        const m = S().mean(vals);
        sen.intercept = m - sen.slope * (xs.length ? xs[Math.floor(xs.length / 2)] : 0);
      }

      DIE.Charts.trendChart($('trendChart'), {
        keys: ts.keys, values: ts.values, granularity: gran,
        indicator: ds.indicator, label, sen
      });

      $('trendMeta').textContent = ds.indicator.label + ' · ' + label + ' · ' + periodLabel();
      const st = $('trendStats');
      if (!mk || !sen || !Number.isFinite(sen.slope)) {
        st.innerHTML = '<p class="side-note">Fewer than 4 valid ' +
          (gran === 'annual' ? 'years' : 'months') + ' in the analysis period — trend tests require at least 4.</p>';
      } else {
        const sig = mk.p < 0.001 ? 'p < 0.001' : 'p = ' + mk.p.toFixed(3);
        const sigClass = mk.p < 0.05 ? '<span class="vr-ok">' : '<span>';
        st.innerHTML =
          '<div class="stat-grid">' +
          statCell(sen.slope.toFixed(4), "Sen's slope (per " + (gran === 'annual' ? 'year' : 'month') + ')') +
          statCell('[' + sen.ci[0].toFixed(4) + ', ' + sen.ci[1].toFixed(4) + ']', '90% confidence interval') +
          statCell(mk.Z.toFixed(2), 'Mann-Kendall Z') +
          statCell(sigClass + sig + '</span>', 'two-sided significance') +
          statCell(String(mk.n), 'valid ' + (gran === 'annual' ? 'years (n)' : 'months (n)')) +
          statCell(mk.hr.applied ? 'yes (n* = ' + mk.hr.nEff.toFixed(1) + ')' : 'not triggered',
            'Hamed–Rao autocorrelation correction') +
          '</div>' +
          '<p class="rail-note">' +
          (mk.hr.applied
            ? t('Significant serial autocorrelation detected; the reported Z and p use the Hamed–Rao corrected variance. {lags} without correction: Z = {z}. ',
                { lags: mk.hr.significantLags.slice(0, 4).map((l) => 'r' + l.k + '=' + l.r.toFixed(2)).join(', '),
                  z: S().mannKendall(vals).Z.toFixed(2) })
            : t('No significant serial autocorrelation at the 5% level; the plain Mann-Kendall variance is valid. ')) +
          (mk.p < 0.05
            ? t('The {gran} series shows a statistically significant {dir} tendency over {period}.', {
                gran: gran === 'annual' ? t('annual') : t('monthly'),
                dir: sen.slope < 0 ? t('declining (drying)') : t('rising (wetting)'),
                period: periodLabel() })
            : t('No statistically significant tendency at the 5% level over {period} — the Sen slope is a descriptive estimate only.',
                { period: periodLabel() })) +
          '</p>';
      }
      $('trendFoot').textContent = t('Non-parametric Mann-Kendall test with tie-corrected variance; Sen slope = median pairwise slope with rank-based 90% CI (Gilbert 1987). When significant autocorrelation exists the Hamed–Rao (1998) variance correction is applied (effective sample size n*). Default input: annual area-weighted means over the analysis period{tail}.',
        { tail: DIE.state.period.season === 'all' ? '' : t(' restricted to the selected season') });
    },

    renderRecurrence() {
      const ds = currentDataset();
      if (!ds) return;
      const h = this._h || A().historicalSummary(ds, ids(), DIE.state.period, DIE.state.period.season);
      const rec = A().recurrenceStats(h.events, DIE.state.period);
      $('recurMeta').textContent = DIE.Filters.regionLabel() + ' · ' + periodLabel();

      const rp = rec.returnPeriods.map((r) =>
        statCell(Number.isFinite(r.returnPeriod) ? r.returnPeriod.toFixed(1) + ' yr' : '—',
          t('severity ≥ Q{q} ({thr}) · {n} events', { q: Math.round(r.quantile * 100), thr: r.threshold.toFixed(1), n: r.nExceeding })));
      $('recurStats').innerHTML =
        statCell(rec.nEvents, 'events identified') +
        statCell(Number.isFinite(rec.meanInterArrival) ? rec.meanInterArrival.toFixed(1) : '—', 'mean inter-arrival (months)') +
        statCell(Number.isFinite(rec.medianInterArrival) ? rec.medianInterArrival : '—', 'median inter-arrival (months)') +
        rp.join('');
      $('recurFoot').textContent = t('Empirical, non-parametric recurrence on the regional series: return period = observation years ÷ number of events reaching the severity quantile. No fitted distribution is assumed; with {n} events these estimates carry wide, unquantified uncertainty and are indicative only.',
        { n: h.nEvents });
    }
  };

  function statCell(v, label) {
    const shown = (v === null || v === undefined || (typeof v === 'number' && !Number.isFinite(v))) ? '—' : v;
    return '<div class="stat-cell"><b>' + shown + '</b><i>' + label + '</i></div>';
  }

  /* Decorative value-over-label block for the frequency strip (M7.4): the
     number is the headline, the label reads as prose, and the qualifying
     clause (sample size / run rule / denominator) is muted so the three
     blocks scan as one line rather than three sentences. */
  function statBlk(v, label, qualifier) {
    const shown = (v === null || v === undefined || (typeof v === 'number' && !Number.isFinite(v))) ? '—' : v;
    return '<div class="stat-blk"><b>' + shown + '</b><span>' + label +
      (qualifier ? ' <em>(' + qualifier + ')</em>' : '') + '</span></div>';
  }

  /* ============================================= VIEW 3 · EVENTS ===== */
  const EventsView = {
    ready: false,
    sortKey: 'start', sortDir: -1, page: 0, pageSize: 15,
    cat: null, selected: null,

    init() {
      if (this.ready) return;
      this.ready = true;
      this.refresh();
    },

    refresh() {
      const ds = currentDataset();
      if (!ds) return;
      deferBusy(() => this.refreshNow());
    },

    refreshNow() {
      const ds = currentDataset();
      if (!ds) return;
      const thrSel = $('evtThreshold').value;
      const ind = ds.indicator;
      const defaultThr = A().droughtThreshold(ind);
      // Threshold options are z-score style; for land indicators the select
      // values are interpreted relative to the indicator's own class table.
      let threshold;
      if (thrSel === 'default') threshold = defaultThr;
      else if (ind.family === 'land') {
        // map z-style options to the indicator's own class bounds
        const map = { '-0.5': 'mild_drought', '-1.0': 'moderate_drought', '-1.5': 'severe_drought', '-2.0': 'extreme_drought' };
        const cls = ind.classes.find((c) => c.key === map[thrSel]);
        threshold = cls ? cls.max : defaultThr;
      } else threshold = parseFloat(thrSel);

      const minDur = +$('evtMinDur').value;
      const scenario = thrSel === 'default' && minDur === 3 ? 'default' : 'scenario';
      this.cat = A().eventCatalogue(ds, ids(), DIE.state.period, { threshold, minDuration: minDur, season: DIE.state.period.season });
      this.threshold = threshold;
      this.minDuration = minDur;
      this.scenario = scenario;

      // year filter options
      const years = Array.from(new Set(this.cat.rows.map((r) => r.start.slice(0, 4)))).sort();
      const cur = $('evtYear').value;
      $('evtYear').innerHTML = '<option value="">All years</option>' +
        years.map((y) => '<option value="' + y + '"' + (y === cur ? ' selected' : '') + '>' + y + '</option>').join('');

      this.renderTable();
      this.renderTimeline();
      this.renderDist();
      this.renderSensitivity();
      if (this.selected) this.renderDetail(this.selected.districtId, this.selected.startIdx, true);
    },

    renderTable() {
      const ds = currentDataset();
      if (!ds || !this.cat) return;
      const q = ($('evtSearch').value || '').toLowerCase();
      const yr = $('evtYear').value;
      let rows = this.cat.rows;
      if (q) rows = rows.filter((r) => r.district.toLowerCase().includes(q) || r.state.toLowerCase().includes(q));
      if (yr) rows = rows.filter((r) => r.start.slice(0, 4) === yr);

      const sortable = (a, b) => {
        const k = this.sortKey, d = this.sortDir;
        if (['district', 'state', 'start', 'end'].includes(k)) return (String(a[k]).localeCompare(String(b[k]))) * d;
        const av = a[k] === null ? -Infinity : a[k], bv = b[k] === null ? -Infinity : b[k];
        return ((Number.isFinite(av) ? av : -Infinity) - (Number.isFinite(bv) ? bv : -Infinity)) * d;
      };
      rows = [...rows].sort(sortable);

      const totalPages = Math.max(1, Math.ceil(rows.length / this.pageSize));
      this.page = Math.min(this.page, totalPages - 1);
      const pageRows = rows.slice(this.page * this.pageSize, (this.page + 1) * this.pageSize);

      $('evtTableBody').innerHTML = pageRows.map((r) => {
        const censored = r.censoring ? '<span class="sparse-tag" title="Event touches the ' +
          (r.censoring === 'left' ? 'start' : 'end') + ' of the available record — true onset/termination may lie outside it">censored</span>' : '';
        const rec = r.recoveryMonths === null ? '—' : r.recoveryMonths + ' mo';
        return '<tr data-district="' + r.districtId + '" data-start="' + r.startIdx + '" class="evt-row' +
          (this.selected && this.selected.districtId === r.districtId && this.selected.startIdx === r.startIdx ? ' is-selected-row' : '') + '">' +
          '<td>' + r.district + censored + '</td>' +
          '<td>' + r.state + '</td>' +
          '<td class="mono">' + DIE.dates.label(r.start) + '</td>' +
          '<td class="mono">' + DIE.dates.label(r.end) + '</td>' +
          '<td class="num">' + r.duration + '</td>' +
          '<td class="num">' + (Number.isFinite(r.maxIntensity) ? DIE.fmt.val(r.maxIntensity, ds.indicator) : '—') + '</td>' +
          '<td class="num">' + r.severity.toFixed(2) + '</td>' +
          '<td class="num">' + rec + '</td></tr>';
      }).join('') || '<tr><td colspan="8" class="side-note" style="padding:14px">No events match the filters.</td></tr>';

      document.querySelectorAll('#evtTable th.sortable').forEach((th) => {
        th.classList.toggle('sorted-asc', th.dataset.key === this.sortKey && this.sortDir === 1);
        th.classList.toggle('sorted-desc', th.dataset.key === this.sortKey && this.sortDir === -1);
      });

      $('evtPagerInfo').textContent = rows.length
        ? t('Showing {a}–{b} of {c} events · click a row for the event detail view',
            { a: this.page * this.pageSize + 1, b: Math.min(rows.length, (this.page + 1) * this.pageSize), c: rows.length })
        : t('No events');
      $('evtMeta').textContent = ds.indicator.label + ' · ' + DIE.Filters.regionLabel() + ' · ' + periodLabel() +
        ' · ' + this.cat.rows.length + ' events (' + this.cat.rows.filter((r) => r.censoring).length + ' censored)';

      // pager
      const pager = $('evtPager');
      pager.innerHTML = '';
      const btn = (label, page, cur, disabled) => {
        const b = document.createElement('button');
        b.textContent = label; b.disabled = disabled;
        if (cur) b.className = 'cur';
        b.addEventListener('click', () => { this.page = page; if (DIE.Telemetry) DIE.Telemetry.track('table_page', { table: 'events', page: page + 1 }); this.renderTable(); });
        pager.appendChild(b);
      };
      btn('‹', this.page - 1, false, this.page === 0);
      const start = Math.max(0, this.page - 2);
      const end = Math.min(totalPages - 1, start + 4);
      for (let p = start; p <= end; p++) btn(String(p + 1), p, p === this.page, false);
      btn('›', this.page + 1, false, this.page >= totalPages - 1);

      // row clicks -> detail
      $('evtTableBody').querySelectorAll('tr.evt-row').forEach((tr) => {
        tr.addEventListener('click', () => {
          this.renderDetail(tr.dataset.district, +tr.dataset.start);
        });
      });
    },

    renderTimeline() {
      const ds = currentDataset();
      if (!ds || !this.cat) return;
      const complete = this.cat.rows.filter((r) => !r.censoring);
      DIE.Charts.eventTimeline($('evtTimelineChart'), { events: complete, minDuration: this.minDuration });
      $('evtTimelineMeta').textContent = DIE.Filters.regionLabel() + ' · ' + periodLabel() +
        ' · ' + complete.length + ' complete events';
      $('evtTimelineFoot').textContent = 'Number of districts entering a drought event in each month (event onsets). ' +
        'Censored events (touching the record edge) are excluded from onset counting.';
    },

    renderDist() {
      const ds = currentDataset();
      if (!ds || !this.cat) return;
      const complete = this.cat.rows.filter((r) => !r.censoring);
      DIE.Charts.eventDistribution($('evtDistChart'), { events: complete });
      $('evtDistMeta').textContent = DIE.Filters.regionLabel() + ' · ' + periodLabel();
      $('evtDistFoot').textContent = 'Distribution of event durations across districts (complete events only). ' +
        'Mean duration and severity summaries per district are available in the district-statistics download.';
    },

    renderDetail(districtId, startIdx, keepPanel) {
      const ds = currentDataset();
      if (!ds || !this.cat) return;
      const row = this.cat.rows.find((r) => r.districtId === districtId && r.startIdx === startIdx);
      if (!row) return;
      this.selected = { districtId, startIdx };
      if (DIE.Telemetry) DIE.Telemetry.track('event_detail_open', {
        district: row.district, state: row.state,
        duration_months: row.duration,
        severity: +row.severity.toFixed(2),
        censored: !!row.censoring
      });
      const series = A().districtSeries(ds, districtId);
      // find the event within the full series (startIdx is relative to period slice)
      const ev = this.findEvent(districtId, startIdx);
      if (!ev) return;

      $('evtDetailPanel').hidden = false;
      $('evtDetailTitle').textContent = 'Event · ' + row.district + ', ' + row.state;
      $('evtDetailMeta').textContent = DIE.dates.label(ev.startDate) + ' – ' + DIE.dates.label(ev.endDate) +
        (row.censoring ? ' · censored (' + row.censoring + ')' : '');

      DIE.Charts.eventDetailSeries($('evtDetailChart'), {
        series, event: { ...ev, startIdx: ev.gStartIdx, endIdx: ev.gEndIdx },
        indicator: ds.indicator, threshold: this.threshold
      });

      $('evtDetailStats').innerHTML =
        statCell(ev.duration + ' mo', 'event duration') +
        statCell(DIE.fmt.val(ev.minValue, ds.indicator), 'maximum intensity (' + ds.indicator.label + ')') +
        statCell(ev.severity.toFixed(2), 'cumulative severity (Σ deficit)') +
        statCell(ev.meanIntensity.toFixed(2), 'mean intensity (severity ÷ duration)') +
        statCell(row.recoveryMonths === null ? '—' : row.recoveryMonths + ' mo', 'recovery (to first value ≥ 0)') +
        statCell(DIE.fmt.area(row.area), 'district area');

      // geographic extent: highlight the district on a dedicated map
      if (!DIE.MapView.evtDetailMap) {
        DIE.MapView.evtDetailMap = DIE.MapView.createChoropleth('evtDetailMap', {});
      }
      const dm = DIE.MapView.evtDetailMap;
      dm.applyData(ds, DIE.state.dateIdx, 'classes', districtId,
        undefined, undefined, { districtId });
      const d = DIE.registry.districts.get(districtId);
      if (d) dm.map.setView([d.lat, d.lon], 6);
      $('evtDetailFoot').textContent = 'Event window shaded on the district series; dotted line = truncation level (' +
        this.threshold.toString().replace('-', '−') + '); recovery = months from event end to the first value ≥ 0' +
        (row.recoveryMonths === null ? ' (not reached within the record)' : '') +
        '. ' + (this.scenario === 'default'
          ? 'Default methodology (runs analysis).'
          : 'Non-default scenario: truncation ' + this.threshold + ' · minimum duration ' + this.minDuration + ' months — clearly separated from the default definition.');
      this.renderTable();
    },

    /** Locate the event object (with global indices) for the detail view. */
    findEvent(districtId, startIdx) {
      const ds = currentDataset();
      const period = DIE.state.period;
      const periodIdx = [];
      for (let j = 0; j < ds.dates.length; j++) {
        const y = +ds.dates[j].slice(0, 4);
        if (y >= period.from && y <= period.to) periodIdx.push(j);
      }
      const i = ds.districtIndex.get(districtId);
      const vals = periodIdx.map((j) => ds.values[i][j]);
      const dates = periodIdx.map((j) => ds.dates[j]);
      const evts = A().findEvents(vals, dates, this.threshold, this.minDuration);
      const ev = evts.find((e) => e.startIdx === startIdx);
      if (!ev) return null;
      return { ...ev, gStartIdx: periodIdx[ev.startIdx], gEndIdx: periodIdx[ev.endIdx] };
    },

    renderSensitivity() {
      const ds = currentDataset();
      if (!ds || !this.cat) return;
      const mode = (document.querySelector('input[name="sensMode"]:checked') || {}).value || 'dur';
      deferBusy(() => this.renderSensitivityNow(mode));
    },

    renderSensitivityNow(mode) {
      const ds = currentDataset();
      if (!ds || !this.cat) return;
      const ind = ds.indicator;
      const defaultThr = A().droughtThreshold(ind);
      const points = [];

      if (mode === 'dur') {
        [2, 3, 4, 5, 6, 9, 12].forEach((dur) => {
          const cat = dur === 3 && this.threshold === defaultThr ? this.cat
            : A().eventCatalogue(ds, ids(), DIE.state.period, { threshold: this.threshold, minDuration: dur, season: DIE.state.period.season });
          points.push({ x: dur, nEvents: cat.rows.length, note: dur + ' months minimum' });
        });
        DIE.Charts.sensitivityChart($('sensChart'), {
          points, xLabel: 'minimum event duration (months)',
          defaultX: 3,
          defaultY: points.find((p) => p.x === 3) ? points.find((p) => p.x === 3).nEvents : undefined
        });
        $('sensFoot').textContent = 'Event count sensitivity to the minimum-duration parameter at truncation ' +
          this.threshold + '. The default methodology (3 months) is annotated; every other point is an alternative scenario. ' +
          'Counts include censored events.';
      } else {
        // threshold sweep across the indicator's drought-class bounds
        const opts = ind.family === 'land'
          ? ind.classes.filter((c) => /drought/.test(c.key)).map((c) => ({ label: c.label, v: c.max }))
          : [-0.5, -1.0, -1.5, -2.0].map((v) => ({ label: String(v), v }));
        opts.forEach((o) => {
          const cat = o.v === defaultThr ? this.cat
            : A().eventCatalogue(ds, ids(), DIE.state.period, { threshold: o.v, minDuration: this.minDuration, season: DIE.state.period.season });
          points.push({ x: o.v, nEvents: cat.rows.length, note: o.label + ' (' + o.v + ')' });
        });
        points.sort((a, b) => b.x - a.x);
        DIE.Charts.sensitivityChart($('sensChart'), {
          points, xLabel: 'truncation level (' + ind.units + ')',
          defaultX: defaultThr,
          defaultY: points.find((p) => p.x === defaultThr) ? points.find((p) => p.x === defaultThr).nEvents : undefined
        });
        $('sensFoot').textContent = 'Event count sensitivity to the truncation level at minimum duration ' +
          this.minDuration + ' months. Default (' + defaultThr + ', upper bound of the moderate-drought class) is annotated. ' +
          'Drier (more negative) truncations identify fewer, more intense events.';
      }
    },

    exportCSV() {
      const ds = currentDataset();
      if (!ds || !this.cat) return;
      const n = A().eventCatalogueCSVMeta(ds, ids(), DIE.state.period, DIE.state.period.season);
      toast('Event catalogue exported', n + ' events saved with metadata header.');
    }
  };

  /* ======================================= VIEW 4 · PROPAGATION ===== */
  const Propagation = {
    ready: false, mapsReady: false,

    init() {
      if (this.ready) return;
      this.ready = true;
      const opts = DIE.meta.indicators.map((i) => [i.id, i.label + ' (' + i.units + ')']);
      const fill = (sel, def) => {
        sel.innerHTML = opts.map(([v, l]) => '<option value="' + v + '"' + (v === def ? ' selected' : '') + '>' + l + '</option>').join('');
      };
      fill($('propIndA'), 'spi_3');
      fill($('propIndB'), 'spei_3');

      // single-date comparison module (migrated Module A)
      fill($('cmpIndA'), 'spi_3');
      fill($('cmpIndB'), 'spei_3');
      const ds = currentDataset();
      $('cmpDate').innerHTML = ds.dates.map((ym, j) =>
        '<option value="' + j + '"' + (j === DIE.state.dateIdx ? ' selected' : '') + '>' + DIE.dates.label(ym) + '</option>').join('');

      this.initModuleA();
      this.renderMain();
      this.renderHeatmap();
      this.renderDistrictLagMap();
      setTimeout(() => {
        this.mapA && this.mapA.invalidateSize();
        this.mapB && this.mapB.invalidateSize();
        DIE.MapView.propMap && DIE.MapView.propMap.invalidateSize();
      }, 60);
    },

    refresh() {
      if (!this.ready) return;
      this.renderMain();
      this.renderHeatmap();
      this.renderDistrictLagMap();
      this.renderA();
    },

    /* ------------- temporal cross-correlation with bootstrap CI --------- */
    async renderMain() {
      const idA = $('propIndA').value, idB = $('propIndB').value;
      const st = DIE.state;
      busy(true);
      try {
        const dsA = await DIE.loader.indicator(idA);
        const dsB = await DIE.loader.indicator(idB);
        const isDistrict = !!st.districtId;
        const seriesA = isDistrict ? A().districtSeries(dsA, st.districtId) : A().regionSeries(dsA, ids());
        const seriesB = isDistrict ? A().districtSeries(dsB, st.districtId) : A().regionSeries(dsB, ids());
        // restrict to analysis period
        const inPeriod = (p) => {
          const y = +p.ym.slice(0, 4);
          return y >= st.period.from && y <= st.period.to;
        };
        const ptsA = seriesA.pts.filter(inPeriod);
        const ptsB = seriesB.pts.filter(inPeriod);

        const lags = S().laggedCrossCorrelation(ptsA, ptsB, 12);
        const opt = S().optimalLag(lags, 30);

        // bootstrap CI at the optimal lag (and lag 0 for reference)
        let ci = null;
        if (opt) {
          const mapB = new Map();
          ptsB.forEach((p) => { if (p.v !== null && p.v !== undefined) mapB.set(p.ym, p.v); });
          const xs = [], ys = [];
          ptsA.forEach((p) => {
            if (p.v === null || p.v === undefined) return;
            const bv = mapB.get(S().shiftYm(p.ym, opt.lag));
            if (bv !== undefined) { xs.push(p.v); ys.push(bv); }
          });
          const bs = S().blockBootstrapCI(xs, ys, (a, b) => S().pearson(a, b));
          ci = { ...bs, lag: opt.lag, r: opt.r };
        }

        DIE.Charts.lagCorrelationChart($('propLagChart'), { lags, optimal: opt, ci });
        DIE.Charts.dualSeriesChart($('propTsChart'), { seriesA: { pts: ptsA }, seriesB: { pts: ptsB }, indA: dsA.indicator, indB: dsB.indicator });

        const stBox = $('propStats');
        if (!opt) {
          stBox.innerHTML = '<p class="side-note">Fewer than 30 matched months across all lags — no correlation is reported for this pair and period.</p>';
        } else {
          const ciText = ci && Number.isFinite(ci.ci[0])
            ? 'r = ' + ci.r.toFixed(3) + ' · 95% CI [' + ci.ci[0].toFixed(3) + ', ' + ci.ci[1].toFixed(3) + ']'
            : 'insufficient pairs for a bootstrap interval';
          const pText = Number.isFinite(opt.p) ? (opt.p < 0.001 ? 'p < 0.001' : 'p = ' + opt.p.toFixed(3)) : '—';
          stBox.innerHTML =
            '<div class="stat-grid">' +
            statCell(opt.lag + ' mo', 'optimal lag (B after A)') +
            statCell(opt.r.toFixed(3), 'Pearson r at optimal lag') +
            statCell(ciText, 'moving-block bootstrap 95% CI') +
            statCell(String(opt.n), 'matched months (n)') +
            statCell(pText, 'nominal two-sided p (t)') +
            '</div>' +
            '<p class="rail-note">' + this.interpret(opt, ci, dsA, dsB) + '</p>';
        }
        $('propFoot').textContent = 'Positive lag: ' + dsB.indicator.label + ' responds after ' + dsA.indicator.label +
          '. Matched months only (pairwise deletion' + (idA === 'vci' || idB === 'vci' ? '; VCI contributes from 2000-02' : '') +
          '). Nominal p-values treat months as independent; the bootstrap CI preserves serial dependence (block length n^1/3, 1 000 resamples, fixed seed). ' +
          'Correlation is not causation.';
      } catch (err) {
        console.error(err);
        toast('Propagation analysis failed', String(err.message || err), 'error');
      } finally {
        busy(false);
      }
    },

    interpret(opt, ci, dsA, dsB) {
      if (!opt) return '';
      const strong = Math.abs(opt.r) >= 0.7, moderate = Math.abs(opt.r) >= 0.4;
      const strength = strong ? 'strong' : moderate ? 'moderate' : 'weak';
      const dir = opt.r > 0 ? 'same-direction (both dry or both wet)' : 'opposite-direction';
      const lagTxt = opt.lag === 0
        ? 'synchronously (no systematic lag)'
        : Math.abs(opt.lag) + ' month' + (Math.abs(opt.lag) === 1 ? '' : 's') +
          ' later (positive: B after A)';
      const ciNote = ci && Number.isFinite(ci.ci[0])
        ? (ci.ci[0] > 0 || ci.ci[1] < 0 ? 'The 95% block-bootstrap interval excludes zero. ' : 'The 95% block-bootstrap interval includes zero — treat the association as statistically uncertain. ')
        : '';
      return 'Interpretation: ' + dsA.indicator.label + ' and ' + dsB.indicator.label + ' vary ' + dir + ' and ' +
        strength + 'ly (|r| = ' + Math.abs(opt.r).toFixed(2) + '), with ' + dsB.indicator.label +
        ' responding ' + lagTxt + ' over ' + opt.n + ' matched months. ' + ciNote +
        'Association only — no causal claim is made.';
    },

    /* ------------------------- correlation heatmap ---------------------- */
    async renderHeatmap() {
      const st = DIE.state;
      const scopeKey = [st.extent, st.stateId || '', st.districtId || '',
        DIE.Filters.regionIds().length, st.period.from, st.period.to, st.period.season].join('|');
      this._heatCache = this._heatCache || new Map();
      if (this._heatCache.has(scopeKey)) {
        this._paintHeatmap(this._heatCache.get(scopeKey));
        return;
      }
      if (this._heatPending === scopeKey) return;
      this._heatPending = scopeKey;
      const token = (this._heatToken = (this._heatToken || 0) + 1);
      const idsAll = DIE.meta.indicators.map((i) => i.id);
      // Show a clear placeholder while the matrices download/parse.
      DIE.Charts.loading($('propHeatChart'),
        'Loading all ' + idsAll.length + ' indicators and computing pairwise correlations…');
      $('propHeatScope').textContent = DIE.Filters.regionLabel() + ' · ' + periodLabel();
      busy(true);
      let datasets = [];
      try {
      // Parallel loading: the CSVs are independent and the text cache dedupes.
      const loaded = await Promise.all(idsAll.map((id) =>
        DIE.loader.indicator(id).catch((e) => { console.warn('[DIE] heatmap: ' + id, e); return null; })));
      datasets = loaded.filter(Boolean);
      if (token !== this._heatToken) return;
      const labels = datasets.map((d) => d.indicator.label);
      const n = datasets.length;
      const z = Array.from({ length: n }, () => new Array(n).fill(null));
      const seriesArr = datasets.map((ds) => {
        const s = st.districtId ? A().districtSeries(ds, st.districtId) : A().regionSeries(ds, ids());
        return s.pts.filter((p) => {
          const y = +p.ym.slice(0, 4);
          return y >= st.period.from && y <= st.period.to;
        });
      });
      for (let i = 0; i < n; i++) z[i][i] = 1;
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const lags = S().laggedCrossCorrelation(seriesArr[i], seriesArr[j], 12);
          const opt = S().optimalLag(lags, 30);
          const v = opt ? opt.r : NaN;
          z[i][j] = Number.isFinite(v) ? v : null;
          z[j][i] = z[i][j];
        }
      }
      const payload = {
        labels, z,
        scope: DIE.Filters.regionLabel() + ' · ' + periodLabel()
      };
      this._heatCache.set(scopeKey, payload);
      if (this._heatCache.size > 8) this._heatCache.delete(this._heatCache.keys().next().value);
      this._paintHeatmap(payload);
      } catch (err) {
        console.error(err);
        DIE.Charts.state($('propHeatChart'), 'HEATMAP UNAVAILABLE',
          'One or more indicator matrices could not be loaded. Use Validate all indicators on the Data & Methods tab, then retry.');
      } finally {
        if (this._heatPending === scopeKey) this._heatPending = null;
        busy(false);
      }
    },

    _paintHeatmap(payload) {
      DIE.Charts.correlationHeatmap($('propHeatChart'), { labels: payload.labels, z: payload.z });
      $('propHeatScope').textContent = payload.scope;
      $('propHeatFoot').textContent = 'Pearson r between indicator pairs at their optimal lag (|r| maximised over −12…+12 months, ≥ 30 matched months required; blank = insufficient overlap). ' +
        'SPI/SPEI at different accumulation scales are strongly correlated by construction — compare across families for propagation insight. ' +
        'Computed on matched months within the analysis period only.';
    },

    /* ---------------------- district-wise optimal lag map --------------- */
    async renderDistrictLagMap() {
      const idA = $('propIndA').value, idB = $('propIndB').value;
      const st = DIE.state;
      const regionIds = st.districtId ? [st.districtId] : ids();
      const lagKey = [idA, idB, st.extent, st.stateId || '', st.districtId || '',
        st.period.from, st.period.to, st.period.season, regionIds.length].join('|');
      this._lagCache = this._lagCache || new Map();
      if (this._lagCache.has(lagKey)) {
        this._paintLagMap(this._lagCache.get(lagKey));
        return;
      }
      if (this._lagPending === lagKey) return;
      this._lagPending = lagKey;
      const token = (this._lagToken = (this._lagToken || 0) + 1);
      $('propMapFoot').textContent = 'Computing district-wise optimal lags for ' + regionIds.length +
        ' districts… results appear when the calculation finishes.';
      busy(true);
      try {
        const dsA = await DIE.loader.indicator(idA);
        const dsB = await DIE.loader.indicator(idB);
        if (token !== this._lagToken) return;

        // per-district optimal lag + r (districtSeries is memoised)
        const results = new Map();
        regionIds.forEach((id) => {
          const a = A().districtSeries(dsA, id).pts.filter((p) => {
            const y = +p.ym.slice(0, 4);
            return y >= st.period.from && y <= st.period.to;
          });
          const b = A().districtSeries(dsB, id).pts.filter((p) => {
            const y = +p.ym.slice(0, 4);
            return y >= st.period.from && y <= st.period.to;
          });
          const lags = S().laggedCrossCorrelation(a, b, 12);
          const opt = S().optimalLag(lags, 60);
          if (opt && Math.abs(opt.r) >= 0.4) results.set(id, opt);
        });

        if (!DIE.MapView.propMap) {
          DIE.MapView.propMap = DIE.MapView.createChoropleth('propMap', {});
        }
        const vals = Array.from(results.values());
        const payload = {
          results, regionIds, lo: vals.length ? Math.min(...vals.map((v) => v.lag)) : -12,
          hi: vals.length ? Math.max(...vals.map((v) => v.lag)) : 12,
          labelA: dsA.indicator.label, labelB: dsB.indicator.label
        };
        this._lagCache.set(lagKey, payload);
        if (this._lagCache.size > 8) this._lagCache.delete(this._lagCache.keys().next().value);
        this._paintLagMap(payload);
      } catch (err) {
        console.error(err);
        toast('District lag map failed', String(err.message || err), 'error');
      } finally {
        if (this._lagPending === lagKey) this._lagPending = null;
        busy(false);
      }
    },

    _paintLagMap(p) {
      const pm = DIE.MapView.propMap;
      if (!pm) return;
      const st = DIE.state;
      const { results, regionIds, lo, hi } = p;
      // diverging ramp for lags: blue (A leads, negative) - white 0 - red (B lags, positive)
      pm.applyData(null, 0, 'classes', st.districtId, (id) => {
        const r = results.get(id);
        return r ? r.lag : NaN;
      }, (id) => {
        const r = results.get(id);
        if (!r) return '#E8E1D2';
        const t = hi === lo ? 0 : (r.lag - lo) / (hi - lo);
        const blue = [42, 95, 133], white = [255, 255, 255], red = [185, 71, 71];
        const c = t < 0.5
          ? blue.map((x, i) => Math.round(x + (white[i] - x) * (t * 2)))
          : white.map((x, i) => Math.round(x + (red[i] - x) * ((t - 0.5) * 2)));
        return 'rgb(' + c.join(',') + ')';
      }, DIE.MapView.regionFocus());
      $('propMapMeta').textContent = p.labelA + ' → ' + p.labelB + ' · ' + DIE.Filters.regionLabel() +
        ' · ' + periodLabel();
      $('propMapFoot').innerHTML = 'Optimal lag per district (only districts with |r| ≥ 0.40 and ≥ 60 matched months are coloured). ' +
        '<span class="legend-swatch" style="background:rgb(42,95,133)"></span> A leads by ' + Math.abs(lo) + ' mo &nbsp; ' +
        '<span class="legend-swatch" style="background:#FBF7EE"></span> synchronous &nbsp; ' +
        '<span class="legend-swatch" style="background:rgb(185,71,71)"></span> B lags by ' + hi + ' mo' +
        ' · <span class="legend-swatch" style="background:#E8E1D2"></span> no robust relationship (' +
        (regionIds.length - results.size) + ' districts)';
    },

    /* --------------------- migrated Module A (spatial cmp) -------------- */
    initModuleA() {
      const viewA = { ds: null, idx: null };
      const viewB = { ds: null, idx: null, mode: 'b' };

      this.mapA = DIE.MapView.createChoropleth('mapA', {
        getContext: () => ({ dataset: viewA.ds, dateIdx: viewA.idx })
      });
      this.mapB = DIE.MapView.createChoropleth('mapB', {
        getContext: () => ({ dataset: viewB.mode === 'b' ? viewB.ds : null, dateIdx: viewB.idx })
      });
      let syncing = false;
      const sync = (src, dst) => () => {
        if (syncing) return;
        syncing = true;
        dst.setView(src.getCenter(), src.getZoom(), { animate: false });
        syncing = false;
      };
      this.mapA.map.on('moveend', sync(this.mapA.map, this.mapB.map));
      this.mapB.map.on('moveend', sync(this.mapB.map, this.mapA.map));

      const diffRamp = (v) => {
        if (!Number.isFinite(v)) return '#E8E1D2';
        const t = Math.max(-1, Math.min(1, v / 3));
        const lerp = (a, b, u) => a + (b - a) * u;
        const dry = [143, 37, 47], mid = [255, 255, 255], wet = [42, 95, 133];
        const c = t < 0 ? dry.map((x, i) => lerp(x, mid[i], 1 + t)) : mid.map((x, i) => lerp(x, wet[i], t));
        return 'rgb(' + c.map(Math.round).join(',') + ')';
      };

      this.renderA = async () => {
        const idA = $('cmpIndA').value, idB = $('cmpIndB').value;
        const idx = +$('cmpDate').value;
        viewB.mode = document.querySelector('input[name="cmpView"]:checked').value;
        try {
          const dsA = await DIE.loader.indicator(idA);
          const dsB = await DIE.loader.indicator(idB);
          viewA.ds = dsA; viewA.idx = idx;
          viewB.ds = dsB; viewB.idx = idx;

          this.mapA.applyData(dsA, idx, 'classes', null);
          if (viewB.mode === 'b') {
            $('cmpMapBTitle').textContent = dsB.indicator.label + ' · ' + DIE.dates.label(dsA.dates[idx]);
            this.mapB.applyData(dsB, idx, 'classes', null);
          } else {
            $('cmpMapBTitle').textContent = 'Difference ' + dsB.indicator.label + ' − ' + dsA.indicator.label +
              ' · ' + DIE.dates.label(dsA.dates[idx]);
            this.mapB.applyData(null, idx, 'classes', null, (id) => {
              const iA = dsA.districtIndex.get(id), iB = dsB.districtIndex.get(id);
              if (iA === undefined || iB === undefined) return NaN;
              const a = dsA.values[iA][idx], b = dsB.values[iB][idx];
              return (Number.isFinite(a) && Number.isFinite(b)) ? b - a : NaN;
            }, (id) => diffRamp((() => {
              const iA = dsA.districtIndex.get(id), iB = dsB.districtIndex.get(id);
              if (iA === undefined || iB === undefined) return NaN;
              const a = dsA.values[iA][idx], b = dsB.values[iB][idx];
              return (Number.isFinite(a) && Number.isFinite(b)) ? b - a : NaN;
            })()));
          }
          $('cmpMapATitle').textContent = dsA.indicator.label + ' · ' + DIE.dates.label(dsA.dates[idx]);

          const st = A().comparisonStats(dsA, dsB, idx);
          const cells = [
            ['r (Pearson)', Number.isFinite(st.r) ? st.r.toFixed(3) : '—'],
            ['r²', Number.isFinite(st.r) ? (st.r * st.r).toFixed(3) : '—'],
            ['RMSE', Number.isFinite(st.rmse) ? st.rmse.toFixed(2) : '—'],
            ['Bias (B−A)', Number.isFinite(st.bias) ? st.bias.toFixed(2) : '—'],
            ['n (matched)', st.n],
            ['Excluded (missing)', st.missing]
          ];
          $('cmpStats').innerHTML = '<div class="cs-grid">' + cells.map((c) =>
            '<div class="cs-cell"><b>' + c[1] + '</b><i>' + c[0] + '</i></div>').join('') + '</div>' +
            '<p class="rail-note">Pairwise-complete districts at the matched date only. Bias = mean(B−A); ' +
            'positive RMSE contributions are never hidden by imputation.</p>';

          DIE.Charts.scatterCompare($('cmpScatter'), {
            pairs: st.pairs, indA: dsA.indicator, indB: dsB.indicator,
            labelA: dsA.indicator.label, labelB: dsB.indicator.label,
            fit: st.line,
            statsAnnotation: {
              x: 0.02, xref: 'paper', y: 0.97, yref: 'paper', showarrow: false,
              text: 'r = ' + (Number.isFinite(st.r) ? st.r.toFixed(2) : '—') + ' · n = ' + st.n,
              font: { family: 'IBM Plex Mono, monospace', size: 11, color: '#6E6250' }
            }
          });
          $('cmpFoot').textContent = 'Matched date: ' + DIE.dates.label(dsA.dates[idx]) +
            ' · matched spatial units: ' + st.n + ' districts (pairwise deletion; ' + st.missing +
            ' excluded) · units: ' + dsA.indicator.units + ' (A) vs ' + dsB.indicator.units +
            ' (B). ' + (isDemo() ? 'Demonstration data.' : 'GEE-derived historical data.');
        } catch (err) {
          toast('Comparison failed', String(err.message || err), 'error');
        }
      };

      ['cmpIndA', 'cmpIndB', 'cmpDate'].forEach((id) => $(id).addEventListener('change', () => this.renderA && this.renderA()));
      document.querySelectorAll('input[name="cmpView"]').forEach((r) => r.addEventListener('change', () => this.renderA && this.renderA()));
      this.renderA();
    }
  };

  /* ===================================== VIEW 5 · DATA & METHODS ===== */
  const DataView = {
    ready: false,

    init() {
      if (this.ready) return;
      this.ready = true;
      this.renderQuality(); // also refreshes the metadata/indicator tables
      renderDownloads($('downloadsTab'));
    },

    renderMeta() {
      const m = DIE.meta;
      const rows = [
        ['Application', m.application],
        ['Data mode', m.data_mode + (m.random_seed !== null && m.random_seed !== undefined ? ' (random seed ' + m.random_seed + ')' : '')],
        ['Region', m.region],
        ['Spatial units', m.spatial_units],
        ['Spatial resolution', m.spatial_resolution],
        ['Temporal resolution', m.temporal_resolution],
        ['Observation period (declared)', m.period.start + ' – ' + m.period.end + ' (' + m.period.n_months + ' months)'],
        ['Reference climatological period', m.reference_period],
        ['Methodology version', m.methodology_version],
        ['Last updated', m.last_updated],
        ['CRS', m.crs],
        ['Area method', m.area_method],
        ['Data provenance', m.data_provenance]
      ];
      $('metaTableBody').innerHTML = rows.map((r) =>
        '<tr><td style="width:220px">' + r[0] + '</td><td>' + r[1] + '</td></tr>').join('');

      // per-indicator availability (from metadata; load datasets lazily for latest obs)
      const fmtInd = (i) => {
        const ds = DIE.datasets.get(i.id);
        const valid = i.completeness_pct !== undefined ? i.completeness_pct : null;
        const missing = valid === null ? '—' : (100 - valid).toFixed(1) + '%';
        const latest = ds ? ds.availableTo : i.available_to;
        return '<tr><td>' + i.label + '</td><td>' + (i.family === 'spi' ? 'Meteorological (SPI)'
          : i.family === 'spei' ? 'Water balance (SPEI)' : 'Land surface') + '</td>' +
          '<td class="num">' + i.units + '</td>' +
          '<td class="num">' + (i.accumulation_months || '—') + '</td>' +
          '<td class="num">' + (valid === null ? '—' : valid.toFixed(1) + '%') + '</td>' +
          '<td class="num">' + missing + '</td>' +
          '<td class="mono">' + (i.available_from || '—') + ' – ' + (i.available_to || '—') + '</td>' +
          '<td class="mono">' + (latest ? DIE.dates.label(latest) : '—') + '</td></tr>';
      };
      $('indTableBody').innerHTML = m.indicators.map(fmtInd).join('');
    },

    renderQuality() {
      const box = $('qualityReport');
      const lines = [];
      let loaded = 0;
      DIE.datasets.forEach((ds) => {
        loaded++;
        const r = ds.report;
        const bad = r.duplicates + r.invalidValues + r.invalidDates + r.unknownDistricts + r.missingIds;
        lines.push('<b>' + ds.indicator.label + '</b> — ' + ds.districtIds.length + ' districts × ' +
          ds.dates.length + ' months · ' + r.validObservations.toLocaleString() + ' valid observations (' +
          (r.completeness * 100).toFixed(1) + '%) · ' +
          (bad === 0 ? '<span class="vr-ok">no structural issues detected</span>'
            : '<span class="vr-warn">' + bad + ' issues</span>'));
        const detail = [];
        if (r.duplicates) detail.push(r.duplicates + ' duplicate district rows (merged, last kept)');
        if (r.invalidDates) detail.push(r.invalidDates + ' invalid date columns (skipped)');
        if (r.invalidValues) detail.push(r.invalidValues + ' non-numeric values (treated as missing)');
        if (r.missingCells) detail.push(r.missingCells.toLocaleString() + ' missing cells (explicit no-data)');
        if (r.unknownDistricts) detail.push(r.unknownDistricts + ' district ids not present in boundaries (dropped)');
        if (r.unrepresentedDistricts) detail.push(r.unrepresentedDistricts + ' boundary districts absent from this dataset (no-data)');
        if (detail.length) lines.push('<ul>' + detail.map((d) => '<li>' + d + '</li>').join('') + '</ul>');
      });
      box.innerHTML = lines.join('<br>') ||
        '<p class="side-note">No indicator has been loaded in this session yet. Use <b>Validate all indicators</b> for a full audit, or switch indicators to validate them individually.</p>';
      const status = $('validateAllStatus');
      if (status) {
        status.textContent = loaded + ' of ' + DIE.meta.indicators.length +
          ' indicators validated in this session.' + (loaded < DIE.meta.indicators.length
            ? ' The full audit downloads the remaining CSV matrices only when you ask for it.' : '');
      }
      // Refresh the latest-observation column without rebuilding everything.
      this.renderMeta();
    },

    /** Load + validate every indicator in small parallel batches. */
    async validateAll() {
      const btn = $('validateAllBtn'), status = $('validateAllStatus');
      const pending = DIE.meta.indicators.filter((i) => !DIE.datasets.has(i.id));
      if (!pending.length) {
        if (status) status.textContent = 'All ' + DIE.meta.indicators.length + ' indicators are already validated.';
        return;
      }
      if (btn) { btn.disabled = true; btn.textContent = 'Validating…'; }
      let done = 0;
      const total = pending.length;
      const progress = () => {
        if (status) status.textContent = 'Validating ' + done + ' of ' + total +
          ' remaining indicators… reports appear as each finishes.';
      };
      progress();
      for (let k = 0; k < pending.length; k += 3) {
        await Promise.all(pending.slice(k, k + 3).map((ind) =>
          DIE.loader.indicator(ind.id)
            .catch((err) => console.warn('[DIE] validation failed for ' + ind.id, err))
            .then(() => { done++; progress(); if (DataView.ready) DataView.renderQuality(); })
        ));
      }
      if (btn) { btn.disabled = false; btn.textContent = 'Validate all indicators'; }
      if (status) status.textContent = 'All ' + DIE.meta.indicators.length + ' indicators validated.';
      toast('Validation complete', 'All indicator reports are up to date.');
    }
  };

  /* ================================================ COMPARISON TABLE == */
  const Table = { sortKey: 'affected', sortDir: -1, page: 0, pageSize: 12, rows: [] };

  function renderTable() {
    const ds = currentDataset();
    if (!ds) return;
    const level = $('tableLevel').value;
    const scopeIds = level === 'district' && DIE.state.stateId
      ? (DIE.registry.byState.get(DIE.state.stateId) || []).map((d) => d.id)
      : null;
    Table.rows = A().comparisonRows(ds, level, DIE.state.period, DIE.state.period.season, scopeIds);

    const q = ($('tableSearch').value || '').toLowerCase();
    let rows = Table.rows;
    if (q) rows = rows.filter((r) => r.label.toLowerCase().includes(q));

    const sortable = (a, b) => {
      const k = Table.sortKey, d = Table.sortDir;
      if (k === 'name') return a.label.localeCompare(b.label) * d;
      const av = a[k], bv = b[k];
      const an = Number.isFinite(av) ? av : -Infinity;
      const bn = Number.isFinite(bv) ? bv : -Infinity;
      return (an - bn) * d || a.label.localeCompare(b.label);
    };
    rows = [...rows].sort(sortable);

    const ranked = Table.rows.filter((r) => r.completeness >= 50 && Number.isFinite(r.affected));
    const top5 = new Set([...ranked].sort((a, b) => b.affected - a.affected).slice(0, 5).map((r) => r.id));

    const totalPages = Math.max(1, Math.ceil(rows.length / Table.pageSize));
    Table.page = Math.min(Table.page, totalPages - 1);
    const pageRows = rows.slice(Table.page * Table.pageSize, (Table.page + 1) * Table.pageSize);

    const tb = $('compTableBody');
    tb.innerHTML = pageRows.map((r) => {
      const sparse = r.completeness < 50;
      const cls = (top5.has(r.id) ? ' hit' : '') + (sparse ? ' is-sparse' : '') +
        ((level === 'state' && r.id === DIE.state.stateId) || (level === 'district' && r.id === DIE.state.districtId) ? ' is-selected-row' : '');
      const num = (v, fmt) => Number.isFinite(v) ? fmt(v) : '<span class="na">N/A</span>';
      return '<tr class="' + cls.trim() + '"><td>' + r.label +
        (sparse ? '<span class="sparse-tag">sparse data</span>' : '') + '</td>' +
        '<td class="num">' + num(r.mean, (v) => v.toFixed(2)) + '</td>' +
        '<td class="num">' + num(r.affected, (v) => v.toFixed(1)) + '</td>' +
        '<td class="num">' + num(r.severe, (v) => v.toFixed(1)) + '</td>' +
        '<td class="num">' + r.months + '</td>' +
        '<td class="num">' + r.completeness.toFixed(1) + '</td></tr>';
    }).join('') || '<tr><td colspan="6" class="side-note" style="padding:14px">No regions match the search.</td></tr>';

    document.querySelectorAll('#compTable th.sortable').forEach((th) => {
      th.classList.toggle('sorted-asc', th.dataset.key === Table.sortKey && Table.sortDir === 1);
      th.classList.toggle('sorted-desc', th.dataset.key === Table.sortKey && Table.sortDir === -1);
    });

    $('tablePagerInfo').textContent = t('Showing {a}–{b} of {c} rows · top-5 most affected highlighted', {
      a: rows.length ? Table.page * Table.pageSize + 1 : 0,
      b: Math.min(rows.length, (Table.page + 1) * Table.pageSize),
      c: rows.length,
    });
    $('tableMeta').textContent = ds.indicator.label + ' · ' + periodLabel();

    const pager = $('tablePager');
    pager.innerHTML = '';
    const btn = (label, page, cur, disabled) => {
      const b = document.createElement('button');
      b.textContent = label; b.disabled = disabled;
      if (cur) b.className = 'cur';
      b.addEventListener('click', () => { Table.page = page; if (DIE.Telemetry) DIE.Telemetry.track('table_page', { table: 'comparison', page: page + 1 }); renderTable(); });
      pager.appendChild(b);
    };
    btn('‹', Table.page - 1, false, Table.page === 0);
    const start = Math.max(0, Table.page - 2);
    const end = Math.min(totalPages - 1, start + 4);
    for (let p = start; p <= end; p++) btn(String(p + 1), p, p === Table.page, false);
    btn('›', Table.page + 1, false, Table.page >= totalPages - 1);
  }

  function exportTableCSV() {
    const ds = currentDataset();
    if (!ds) return;
    const level = $('tableLevel').value;
    const head = A().exportMetaLines(['table: regional comparison (' + level + ' level)']);
    const rows = [[
      'level', 'region_id', 'region', 'indicator', 'period', 'season',
      'mean_indicator', 'drought_affected_area_pct', 'severe_drought_area_pct',
      'drought_months', 'months_considered', 'data_completeness_pct'
    ]];
    Table.rows.forEach((r) => rows.push([
      level, r.id, r.label, ds.indicator.id,
      DIE.state.period.from + '-' + DIE.state.period.to, DIE.state.period.season,
      Number.isFinite(r.mean) ? r.mean.toFixed(3) : '',
      Number.isFinite(r.affected) ? r.affected.toFixed(2) : '',
      Number.isFinite(r.severe) ? r.severe.toFixed(2) : '',
      r.months, r.monthsConsidered, r.completeness.toFixed(1)
    ]));
    const text = head.concat(rows.map((r) => r.map(A().csvEscape).join(','))).join('\n');
    A().downloadBlob('die-comparison-' + level + '-' + ds.indicator.id + '-' +
      DIE.state.period.from + '-' + DIE.state.period.to + '.csv',
      new Blob([text], { type: 'text/csv;charset=utf-8' }));
    toast('Table exported', rows.length - 1 + ' regions saved as CSV (with metadata header).');
  }

  /* ======================================================= DOWNLOADS UI == */
  function datasetCitation() {
    if (DIE.meta.random_seed !== null && DIE.meta.random_seed !== undefined) {
      return 'Dataset: synthetic demonstration build (seed ' + DIE.meta.random_seed +
        '), methodology version ' + DIE.meta.methodology_version + '. Not observed measurements.';
    }
    return 'Dataset: ' + (DIE.meta.data_provenance || 'GEE-derived historical research dataset') +
      ' Methodology version ' + DIE.meta.methodology_version + '.';
  }

  /* ---- citation plumbing (M10.5) ---------------------------------------- *
   * One citation string, one export header, one share card. Both DOIs come
   * from the metadata contract (software + dataset for v2.0.0); the archived
   * v1.0.0 DOI stays available for lineage and is never pre-claimed. */
  function citationText() {
    const m = DIE.meta || {};
    return String(m.citation || 'Drought Intelligence Explorer') +
      '\nAccessed: ' + new Date().toISOString().slice(0, 10) + '.';
  }

  /** `#`-comment lines prepended to every CSV/text export (X6). */
  function citationLines(extra) {
    const m = DIE.meta || {};
    const L = [
      '# Drought Intelligence Explorer v' + (m.version || '?') + ' - research export',
      '# Cite: ' + (m.citation || 'see Documentation > Downloads and citation'),
      '# Licence: application code MIT; datasets per their source terms (data/metadata.json > sources)',
      '# Generated (UTC): ' + new Date().toISOString() +
        ' | methodology ' + (m.methodology_version || '-') +
        ' | data mode ' + (m.data_mode || '-'),
    ];
    (extra || []).forEach((l) => L.push('# ' + l));
    return L;
  }

  function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const words = String(text).split(/\s+/);
    let line = '';
    let lines = 0;
    for (const word of words) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, y + lines * lineHeight);
        lines += 1;
        line = word;
        if (maxLines && lines >= maxLines - 1) break;
      } else {
        line = test;
      }
    }
    if (line && (!maxLines || lines < maxLines)) {
      ctx.fillText(line, x, y + lines * lineHeight);
    }
  }

  /** Social-ready citation card for the current view (M10.5). */
  function shareCard() {
    const W = 1200, H = 630;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    const m = DIE.meta || {};
    if (!ctx) return;
    ctx.fillStyle = '#FBF7EE';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#6B2B1F';
    ctx.fillRect(0, 0, W, 14);
    ctx.fillStyle = '#211C15';
    ctx.font = '600 46px Georgia, "Times New Roman", serif';
    ctx.fillText('Drought Intelligence Explorer', 64, 104);
    ctx.fillStyle = '#6E6250';
    ctx.font = '500 19px Inter, Arial, sans-serif';
    ctx.fillText('INDIA  ·  HYDROCLIMATIC ANALYTICS  ·  v2.0 development build',
      66, 138);

    const ind = DIE.indicatorById && DIE.indicatorById.get(DIE.state.indicator);
    const ym = DIE.Filters.dateYm();
    const region = DIE.Filters.regionLabel();
    const period = DIE.state.period || {};
    ctx.fillStyle = '#2E2820';
    ctx.font = '600 34px Georgia, "Times New Roman", serif';
    ctx.fillText(TAB_LABELS[currentTab] || currentTab, 64, 220);
    ctx.font = '400 24px Inter, Arial, sans-serif';
    ctx.fillText((ind ? ind.label : DIE.state.indicator) + '  ·  ' + region +
      (ym ? '  ·  ' + DIE.dates.label(ym) : ''), 64, 262);
    ctx.fillStyle = '#6E6250';
    ctx.font = '400 18px Inter, Arial, sans-serif';
    const refShort = String(m.reference_period || '—').split(';')[0].trim();
    const baseMeta = 'Analysis ' + (period.from != null ? period.from : '—') + '–' +
      (period.to != null ? period.to : '—') +
      (period.season && period.season !== 'all' ? '  ·  season ' + period.season : '') +
      '  ·  reference ' + refShort;
    let meta = baseMeta;
    while (ctx.measureText(meta).width > W - 128 && meta.length > 20) {
      meta = meta.slice(0, -2);
    }
    if (meta !== baseMeta) meta += '…';
    ctx.fillText(meta, 64, 298);

    ctx.strokeStyle = '#E1D7C3';
    ctx.beginPath();
    ctx.moveTo(64, 340);
    ctx.lineTo(W - 64, 340);
    ctx.stroke();

    ctx.fillStyle = '#6E6250';
    ctx.font = '600 15px Inter, Arial, sans-serif';
    ctx.fillText('CITE', 64, 388);
    ctx.fillStyle = '#2E2820';
    ctx.font = '400 20px Georgia, "Times New Roman", serif';
    wrapText(ctx, citationText(), 64, 422, W - 128, 28, 4);

    ctx.fillStyle = '#6E6250';
    ctx.font = '400 15px Inter, Arial, sans-serif';
    const doi = (DIE.meta && DIE.meta.doi) || {};
    const doiLine = (doi.v2_0_0 ? 'Software DOI ' + doi.v2_0_0 : 'See Documentation G for DOIs') +
      (doi.dataset_v2_0_0 ? '  ·  Dataset DOI ' + doi.dataset_v2_0_0 : '');
    ctx.fillText(doiLine, 64, 560);
    ctx.fillText('check licence/terms before reuse  ·  drought.ankitdeshmukh.com  ·  generated ' +
      new Date().toISOString().slice(0, 10), 64, 590);

    const a = document.createElement('a');
    a.download = 'die-share-card-' + (ym || 'view') + '.png';
    a.href = c.toDataURL('image/png');
    a.click();
    if (DIE.Telemetry) {
      try { DIE.Telemetry.track('export_data', { file_type: 'png', file_name: a.download, card: true }); } catch (e) {}
    }
    toast('Share card saved', 'Citation card for the current view downloaded as PNG.');
  }

  function renderDownloads(container) {
    if (!container || container.dataset.ready) return;
    container.dataset.ready = '1';
    container.innerHTML =
      '<div class="dl-group-title">Complete record (archived snapshot)</div>' +
      '<div class="dl-card"><div class="dl-title">Dataset — every era, exact files</div>' +
      '<div class="dl-desc">The archived district record as Parquet and wide CSV: Era A reconstruction, Era B gridded multi-source product, Era C projections and the Era A&nbsp;&harr;&nbsp;B cross-validation. Includes schema notes, per-era licences and SHA-256 checksums. Data are CC-BY-4.0; code is MIT.</div>' +
      '<div class="dl-meta">' + (DIE.meta.data_snapshot ? 'snapshot ' + escHtml(DIE.meta.data_snapshot) + ' · ' : '') + 'immutable · DOI-pinned</div>' +
      '<div class="dl-actions">' +
      (DIE.meta.doi && DIE.meta.doi.dataset_v2_0_0_url
        ? '<a class="btn btn-solid" href="' + escHtml(DIE.meta.doi.dataset_v2_0_0_url) + '" target="_blank" rel="noopener">Dataset DOI (Zenodo)</a>' : '') +
      (DIE.meta.doi && DIE.meta.doi.v2_0_0_url
        ? '<a class="btn" href="' + escHtml(DIE.meta.doi.v2_0_0_url) + '" target="_blank" rel="noopener">Software DOI</a>' : '') +
      '<a class="btn" href="#data/l-governance">Licences &amp; governance</a>' +
      '</div></div>' +

      '<div class="dl-card"><div class="dl-title">Direct Parquet / CSV access (HTTP Range)</div>' +
      '<div class="dl-desc">The same files the dashboard reads. Point DuckDB, R or Python at these URLs; a query fetches only the byte ranges it needs. Exact paths and column definitions are in <a href="#data/p-sql">Documentation P</a>.</div>' +
      '<div class="dl-actions">' +
      (DIE.loader && DIE.loader.dataUrl
        ? '<a class="btn" href="' + escHtml(DIE.loader.dataUrl('data/parquet/catalog.json')) + '" download>catalog.json</a>' +
          '<a class="btn" href="' + escHtml(DIE.loader.dataUrl('data/parquet/observed/variable=spi_03/part-0.parquet')) + '" download>sample Parquet (SPI-3)</a>' +
          '<a class="btn" href="' + escHtml(DIE.loader.dataUrl('data/drought/spi_03.csv')) + '" download>Era B CSV (SPI-3)</a>'
        : '') +
      '</div>' +
      '<div class="dl-meta">' + (DIE.dataBase ? 'snapshot base: ' + escHtml(DIE.dataBase) : 'served from this origin') + '</div></div>' +

      '<div class="dl-group-title">Time-series data (CSV · generated client-side)</div>' +
      '<div class="dl-card"><div class="dl-title">Region extract — long format</div>' +
      '<div class="dl-desc">All districts of the current region, full monthly record, with classification and equal-area district statistics. Includes a reproducibility metadata header (indicator, geography, periods, export date, methodology).</div>' +
      '<div class="dl-meta" data-meta="region">—</div>' +
      '<div class="dl-actions"><button class="btn btn-solid" data-dl="region">Export region CSV</button></div></div>' +

      '<div class="dl-card"><div class="dl-title">Selected indicator dataset</div>' +
      '<div class="dl-desc">The distributed wide-format matrix (districts × months) for the current indicator, exactly as loaded.</div>' +
      '<div class="dl-meta">CSV · ~0.9 MB</div>' +
      '<div class="dl-actions"><button class="btn" data-dl="indicator">Export indicator CSV</button></div></div>' +

      '<div class="dl-group-title">Statistical summaries (CSV · analysis period)</div>' +
      '<div class="dl-card"><div class="dl-title">District drought statistics</div>' +
      '<div class="dl-desc">Per-district statistics over the selected analysis period: mean, extremes, drought months and frequency, event count (complete and censored), durations, cumulative severity, worst event, completeness. Metadata header included.</div>' +
      '<div class="dl-meta" data-meta="summary">—</div>' +
      '<div class="dl-actions"><button class="btn" data-dl="summary">Export statistics CSV</button></div></div>' +

      '<div class="dl-card"><div class="dl-title">Drought event catalogue</div>' +
      '<div class="dl-desc">Every identified event (runs analysis, default methodology) in the current region and period: district, onset, termination, duration, maximum intensity, cumulative severity, censoring flag, recovery months. Metadata header included.</div>' +
      '<div class="dl-meta" data-meta="events">—</div>' +
      '<div class="dl-actions"><button class="btn" data-dl="events">Export events CSV</button></div></div>' +

      '<div class="dl-card"><div class="dl-title">Precomputed summaries (shipped)</div>' +
      '<div class="dl-desc">Reproducibility cross-checks shipped with the build: drought events (SPI-6, runs analysis) and state statistics.</div>' +
      '<div class="dl-meta">static artifacts</div>' +
      '<div class="dl-actions">' +
      '<a class="btn" href="' + DIE.base + 'data/summaries/drought_events_spi_06.csv" download>drought_events_spi_06.csv</a>' +
      '<a class="btn" href="' + DIE.base + 'data/summaries/state_statistics_spi_06.csv" download>state_statistics_spi_06.csv</a>' +
      '</div></div>' +

      '<div class="dl-group-title">Analysis metadata</div>' +
      '<div class="dl-card"><div class="dl-title">Reproducibility metadata (JSON)</div>' +
      '<div class="dl-desc">Complete record of the current analysis state: indicator, geography, observation and analysis periods, reference period, methodology settings, dataset provenance, export timestamp.</div>' +
      '<div class="dl-actions"><button class="btn" data-dl="metaJson">Export metadata JSON</button></div></div>' +

      '<div class="dl-group-title">Spatial exports</div>' +
      '<div class="dl-card"><div class="dl-title">District boundaries (GeoJSON)</div>' +
      '<div class="dl-desc">The simplified district boundary layer exactly as served (724 districts), including district identifiers used by every export.</div>' +
      '<div class="dl-actions"><a class="btn" href="' + DIE.base + 'data/boundaries/india_districts.geojson" download>india_districts.geojson</a>' +
      '<a class="btn" href="' + DIE.base + 'data/boundaries/india_states.geojson" download>india_states.geojson</a></div></div>' +

      '<div class="dl-card"><div class="dl-title">Current map (PNG)</div>' +
      '<div class="dl-desc">Renders the current map view, legend colours and selection. Vector layers are captured directly; use the Plain basemap if tile capture fails.</div>' +
      '<div class="dl-meta">rasterises the live DOM</div>' +
      '<div class="dl-actions"><button class="btn" data-dl="map">Export map PNG</button></div></div>' +

      '<div class="dl-group-title">Documentation</div>' +
      '<div class="dl-card"><div class="dl-title">User guide (Markdown)</div>' +
      '<div class="dl-desc">Quick start, a map of the five workspaces, a plain-language explanation of every table and chart, uncertainty caveats and keyboard navigation — the same content as the in-app guide.</div>' +
      '<div class="dl-actions"><button class="btn" data-dl="userguide">Download user guide (Markdown)</button></div></div>' +
      '<div class="dl-card"><div class="dl-title">Methodology &amp; data sources (Markdown)</div>' +
      '<div class="dl-desc">Full indicator definitions, classification thresholds, standardization, aggregation, event identification, missing-data policy and limitations; data-source register.</div>' +
      '<div class="dl-actions"><button class="btn" data-dl="methodology">Download methodology (Markdown)</button>' +
      '<button class="btn" data-dl="datasources">Download data sources (Markdown)</button></div></div>' +
      '<div class="dl-card"><div class="dl-title">SQL guide (Markdown)</div>' +
      '<div class="dl-desc">The Parquet store field reference: file layout, identifier vocabularies, missing-data rules and copy-paste queries for Engine Lab, Python or R - the same content as Documentation P.</div>' +
      '<div class="dl-actions"><button class="btn" data-dl="sqlguide">Download SQL guide (Markdown)</button></div></div>' +

      '<div class="dl-group-title">Citation</div>' +
      '<div class="cite-box">' + citationText() + '\n' + datasetCitation() + '</div>' +
      '<div class="dl-actions"><button class="btn" data-dl="cite">Copy citation</button>' +
      '<button class="btn" data-dl="sharecard">Export share card (PNG)</button></div>';

    container.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-dl]');
      if (!btn || btn.disabled) return;
      const kind = btn.dataset.dl;
      try {
        if (kind === 'region') {
          const ds = currentDataset();
          const n = A().longExportCSVMeta(ds, ids());
          toast('Export complete', n + ' district-month records written (long format, with metadata header).');
        } else if (kind === 'indicator') {
          const ind = DIE.indicatorById.get(DIE.state.indicator);
          const text = await DIE.loader.fetchText(ind.file);
          A().toText('die-' + ind.id + '-wide.csv', text, 'text/csv;charset=utf-8');
          toast('Export complete', 'Wide-format matrix saved.');
        } else if (kind === 'summary') {
          const ds = currentDataset();
          const n = A().districtStatsCSVMeta(ds, ids(), DIE.state.period, DIE.state.period.season);
          toast('Export complete', n + ' district summaries written (with metadata header).');
        } else if (kind === 'events') {
          const ds = currentDataset();
          const n = A().eventCatalogueCSVMeta(ds, ids(), DIE.state.period, DIE.state.period.season);
          toast('Export complete', n + ' events written (with metadata header).');
        } else if (kind === 'metaJson') {
          A().toText('die-analysis-metadata.json', A().analysisMetadataJSON(), 'application/json');
          toast('Export complete', 'Analysis metadata saved as JSON.');
        } else if (kind === 'map') {
          await DIE.MapView.exportPNG();
        } else if (kind === 'methodology' || kind === 'datasources' || kind === 'userguide' || kind === 'sqlguide') {
          const file = kind === 'methodology' ? 'docs/methodology.md'
            : kind === 'datasources' ? 'docs/data-sources.md'
            : kind === 'sqlguide' ? 'docs/sql-guide.md' : 'docs/user-guide.md';
          const text = await DIE.loader.fetchText(file);
          A().toText(file.split('/').pop(), text, 'text/markdown;charset=utf-8');
          toast('Documentation saved', file);
        } else if (kind === 'cite') {
          const text = citationText();
          try {
            await navigator.clipboard.writeText(text);
            toast('Citation copied', 'Pasted-ready citation is on your clipboard.');
          } catch (err) {
            A().toText('CITATION.txt', text);
            toast('Citation saved', 'Clipboard unavailable — downloaded as CITATION.txt instead.');
          }
        } else if (kind === 'sharecard') {
          shareCard();
        }
      } catch (err) {
        toast('Export failed', String(err.message || err), 'error');
      }
    });
  }

  /* ============================================================== RENDER == */
  const Views = {
    overview() {
      renderTopbar(); renderKPIs(); DIE.MapView.refresh();
      renderSelectedInfo(); renderRegionSummary();
      renderTimeSeries(); renderDistChart(); renderRanking();
      Evo.ready ? Evo.render(true) : Evo.init();
      if (DIE.Insights) run(() => DIE.Insights.refresh());
      if (DIE.Synchrony) run(() => DIE.Synchrony.init());
      setTimeout(() => { DIE.MapView.evoMap && DIE.MapView.evoMap.invalidateSize(); }, 60);
    },
    historical() { Historical.ready ? Historical.renderAll() : Historical.init(); },
    events() { EventsView.ready ? EventsView.refresh() : EventsView.init(); },
    propagation() { Propagation.ready ? Propagation.refresh() : Propagation.init(); },
    crossval() { DIE.CrossvalView.init(); },
    district() { DIE.DistrictProfile.init(); },
    engine() { DIE.EngineLab.init(); },
    projections() { DIE.Projections.init(); },
    summary() { DIE.Summary.init(); },
    atlas() { DIE.AtlasView.init(); },
    data() { DataView.init(); }
  };

  function renderAll() {
    DIE.Filters.resync();
    Views[currentTab] && Views[currentTab]();
    if (DIE.Insights) run(() => DIE.Insights.refresh());
  }

  /* ------------------------------------------------------------- public -- */
  DIE.App = {
    init, toast, renderAll, switchTab, Views,
    citationText, citationLines, shareCard,
    ready: false,
    Experience: DIE.Experience,
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
