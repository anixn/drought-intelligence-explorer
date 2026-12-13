/* ===========================================================================
 * filters.js — control sidebar and application state
 * ---------------------------------------------------------------------------
 * Owns the single mutable application state object and every sidebar
 * control. All mutations flow through Filters.set(patch), which keeps
 * dependent options consistent (state -> district cascade, year/month ->
 * date index -> slider) and emits a `state` event with the list of changed
 * keys. Other modules never mutate state directly.
 * =========================================================================== */
(function () {
  'use strict';

  const DIE = (window.DIE = window.DIE || {});
  const $ = (id) => document.getElementById(id);
  /** D28: message lookup, same contract as app.js (English template = key). */
  const t = (key, vars) =>
    (DIE.I18n && DIE.I18n.t) ? DIE.I18n.t(key, vars) :
      (vars ? key.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m)) : key);

  const DEFAULTS = () => ({
    extent: 'india',
    stateId: null,
    districtId: null,
    indicator: 'spi_3',
    dateIdx: -1,                 // resolved against the loaded dataset
    period: { from: null, to: null, season: 'all' },
    map: { districts: true, states: true, outline: true, labels: false },
    colourMode: 'classes',
    basemap: 'plain'
  });

  DIE.state = DEFAULTS();

  /* Default reading position (register D12, Owner instruction 2026-11-20).
   * July 2002 is the documented 2002 monsoon failure — the month behind the
   * platform's Rajasthan reality check — with 410 of 724 districts at or below
   * −1.0 and 151 at or below −2.0. The newest month (Dec 2025) is a wet month,
   * so opening there made the dashboard look like drought had disappeared.
   * "Latest" stays one click away; this only changes the landing position. */
  const DEFAULT_DATE = '2002-07';

  /** Resolve the default observation index against the loaded dataset.
   *  Falls back to the newest available month if the indicator does not cover
   *  the anchor (honest: never invents a date). */
  function resolveDefaultDate(ds) {
    if (!ds || !Array.isArray(ds.dates) || !ds.dates.length) return -1;
    const hit = ds.dates.indexOf(DEFAULT_DATE);
    if (hit >= 0) return hit;
    return ds.availableEndIndex >= 0 ? ds.availableEndIndex : ds.dates.length - 1;
  }

  /* ---------------------------------------------------------- remembered --
   * The study context (indicator, geography, observation month, analysis
   * period, map options) is remembered across visits so the rail does not
   * snap back to defaults every time the page is opened. The URL still wins
   * when it carries explicit shared parameters (permalink contract, M10.4):
   * boot restores the saved context first, then `applyShared()` overrides
   * whatever the link names. Nothing is fabricated on restore — every id and
   * date is validated against the registry, metadata and the loaded dataset,
   * and an unknown value is ignored (R2/R3/R10).
   */
  const SAVED_KEY = 'die.studyContext';
  let savedTimer = null;
  let pendingDateYm = null;      // preserves the month across an indicator switch

  function contextSnapshot() {
    const st = DIE.state;
    const ds = DIE.datasets && DIE.datasets.get(st.indicator);
    return {
      v: 2,
      indicator: st.indicator,
      date: ds && ds.dates[st.dateIdx] ? ds.dates[st.dateIdx]
        : (pendingDateYm || null),
      extent: st.extent,
      stateId: st.stateId,
      districtId: st.districtId,
      from: st.period.from,
      to: st.period.to,
      season: st.period.season,
      map: {
        districts: st.map.districts, states: st.map.states,
        outline: st.map.outline, labels: st.map.labels
      },
      colourMode: st.colourMode,
      basemap: st.basemap
    };
  }

  function persistNow() {
    // Never overwrite a good context while an indicator swap is in flight:
    // the new dataset is not parsed yet, so its observation month is unknown.
    if (!DIE.datasets || !DIE.datasets.get(DIE.state.indicator)) return;
    try { localStorage.setItem(SAVED_KEY, JSON.stringify(contextSnapshot())); } catch (e) {}
  }
  /** Debounced write: slider drags emit a state change per pixel. */
  function persistSoon() {
    if (savedTimer) clearTimeout(savedTimer);
    savedTimer = setTimeout(() => { savedTimer = null; persistNow(); }, 250);
  }
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('pagehide', persistNow);
    window.addEventListener('beforeunload', persistNow);
  }

  /** Nearest observation index to a YYYY-MM, or -1. Used when restoring a
   *  remembered month that now falls inside a record gap or outside a shorter
   *  indicator; it snaps to the nearest available month rather than inventing
   *  one (R10). */
  function nearestDateIdx(ds, ym) {
    if (!ds || !Array.isArray(ds.dates) || !ds.dates.length) return -1;
    const lo = Math.max(0, ds.availableStartIndex || 0);
    const hi = ds.availableEndIndex >= 0 ? ds.availableEndIndex : ds.dates.length - 1;
    let best = lo;
    for (let i = lo; i <= hi; i++) {
      best = i;
      if (ds.dates[i] >= ym) break;
    }
    return best;
  }

  /** Months that actually carry an observation in a given year, from the
   *  dataset itself (never a complete 1–12 list: gaps and spin-up months must
   *  not look selectable, R10). */
  function monthsInYear(ds, year) {
    if (!ds || !Array.isArray(ds.dates)) return [];
    const lo = Math.max(0, ds.availableStartIndex || 0);
    const hi = ds.availableEndIndex >= 0 ? ds.availableEndIndex : ds.dates.length - 1;
    const pref = String(year) + '-';
    const out = [];
    for (let i = lo; i <= hi; i++) {
      const d = ds.dates[i];
      if (d && d.slice(0, 5) === pref) out.push(+d.slice(5, 7));
    }
    return out;
  }

  const Filters = (DIE.Filters = {
    /** Default observation index (see DEFAULT_DATE above). */
    defaultDateIdx(ds) {
      return resolveDefaultDate(ds);
    },
    /** The remembered study context, or null. */
    savedContext() {
      try {
        const raw = localStorage.getItem(SAVED_KEY);
        if (!raw) return null;
        const s = JSON.parse(raw);
        return s && s.v === 2 ? s : null;
      } catch (e) { return null; }
    },
    /** Apply a remembered context after metadata, registry and the indicator
     *  dataset have loaded. Every field is validated against the live
     *  registry/metadata/dataset; anything unknown is ignored, never faked.
     *  Returns true when at least one field was restored. */
    applySaved(saved) {
      if (!saved || !DIE.registry) return false;
      const st = DIE.state;
      let applied = false;
      if (saved.districtId && DIE.registry.districts.has(saved.districtId)) {
        const d = DIE.registry.districts.get(saved.districtId);
        st.extent = 'district'; st.stateId = d.sid; st.districtId = d.id;
        applied = true;
      } else if (saved.stateId && DIE.registry.states.has(saved.stateId)) {
        st.extent = 'state'; st.stateId = saved.stateId; st.districtId = null;
        applied = true;
      } else if (saved.extent === 'india') {
        st.extent = 'india'; st.stateId = null; st.districtId = null;
        applied = true;
      }
      if (Number.isFinite(saved.from)) { st.period.from = saved.from; applied = true; }
      if (Number.isFinite(saved.to)) { st.period.to = saved.to; applied = true; }
      if (saved.season && DIE.meta.seasons && DIE.meta.seasons[saved.season]) {
        st.period.season = saved.season; applied = true;
      }
      const ds = DIE.datasets.get(st.indicator);
      if (saved.date && ds && ds.dateIndex) {
        const idx = ds.dateIndex.get(saved.date);
        st.dateIdx = idx !== undefined ? idx : nearestDateIdx(ds, saved.date);
        applied = true;
      } else if (ds && st.dateIdx < 0) {
        st.dateIdx = resolveDefaultDate(ds);
      }
      if (saved.map) {
        ['districts', 'states', 'outline', 'labels'].forEach((k) => {
          if (typeof saved.map[k] === 'boolean') { st.map[k] = saved.map[k]; applied = true; }
        });
      }
      const cm = $('colourMode'), bm = $('basemapSelect');
      if (cm && Array.from(cm.options).some((o) => o.value === saved.colourMode)) {
        st.colourMode = saved.colourMode; applied = true;
      }
      if (bm && Array.from(bm.options).some((o) => o.value === saved.basemap)) {
        st.basemap = saved.basemap; applied = true;
      }
      if (applied) normalise();
      return applied;
    },
    /* -------------------------------------------------------------- query -- */
    /** District ids currently in scope for the geographic selection.
     *  A selected district always takes precedence (map click or dropdown). */
    regionIds() {
      const st = DIE.state;
      if (st.districtId) return [st.districtId];
      if (st.stateId) return (DIE.registry.byState.get(st.stateId) || []).map((d) => d.id);
      return Array.from(DIE.registry.districts.keys());
    },
    regionLabel() {
      const t = (s) => (DIE.I18n && DIE.I18n.t ? DIE.I18n.t(s) : s);
      const st = DIE.state;
      if (st.districtId) {
        const d = DIE.registry.districts.get(st.districtId);
        return d ? d.name + ', ' + d.state : t('District');
      }
      if (st.stateId) {
        const s = DIE.registry.states.get(st.stateId);
        return s ? s.name : t('State');
      }
      return t('All India');
    },
    regionType() {
      return DIE.state.districtId ? 'district' : DIE.state.stateId ? 'state' : 'india';
    },
    dateYm() {
      const ds = DIE.datasets.get(DIE.state.indicator);
      return ds ? ds.dates[DIE.state.dateIdx] : null;
    },
    seasonMonths() {
      return DIE.meta.seasons[DIE.state.period.season] || DIE.meta.seasons.all;
    },

    /* --------------------------------------------------------------- set --- */
    /**
     * Apply a patch to the shared state.
     * opts.silentUI  — skip sidebar re-render (used while dragging a slider).
     * opts.transient — hint to views that this is an in-progress update; they
     *                  may update cheap layers only and defer heavy charts.
     * opts.force     — emit even when the normalised state did not change
     *                  (the slider's final `change` after a transient drag).
     */
    set(patch, opts) {
      const before = snapshotState(DIE.state);

      Object.keys(patch).forEach((k) => {
        if (k === 'period' || k === 'map') {
          Object.assign(DIE.state[k], patch[k]);
        } else {
          DIE.state[k] = patch[k];
        }
      });
      normalise();

      const changed = diffState(before, DIE.state);
      if (changed.length || (opts && opts.force)) {
        const payloadChanged = changed.length ? changed : Object.keys(patch);
        DIE.bus.emit('state', {
          state: DIE.state,
          changed: payloadChanged,
          transient: !!(opts && opts.transient)
        });
        if (!(opts && opts.silentUI)) renderControls(payloadChanged);
        persistSoon();
      }
      return changed;
    },

    reset() {
      const indicator = DIE.state.indicator;
      DIE.state = DEFAULTS();
      DIE.state.indicator = indicator;
      const ds = DIE.datasets.get(indicator);
      if (ds) DIE.state.dateIdx = resolveDefaultDate(ds);
      DIE.state.period.from = ds && ds.availableFrom
        ? +ds.availableFrom.slice(0, 4) : +DIE.meta.period.start.slice(0, 4);
      DIE.state.period.to = ds && ds.availableTo
        ? +ds.availableTo.slice(0, 4) : +DIE.meta.period.end.slice(0, 4);
      try { if (DIE.Telemetry) DIE.Telemetry.track('reset_filters', {}); } catch (e) {}
      renderControls();
      DIE.bus.emit('state', { state: DIE.state, changed: ['extent', 'stateId', 'districtId', 'dateIdx', 'period', 'map'] });
      persistSoon();
    }
  });

  /* ------------------------------------------------------------- helpers -- */
  /** Shallow snapshot of the state fields that participate in change events. */
  function snapshotState(st) {
    return {
      extent: st.extent, stateId: st.stateId, districtId: st.districtId,
      indicator: st.indicator, dateIdx: st.dateIdx,
      period: { from: st.period.from, to: st.period.to, season: st.period.season },
      map: { districts: st.map.districts, states: st.map.states, outline: st.map.outline, labels: st.map.labels },
      colourMode: st.colourMode, basemap: st.basemap
    };
  }
  /** Compare two snapshots and return the changed top-level keys. */
  function diffState(a, b) {
    const changed = [];
    Object.keys(b).forEach((k) => {
      const av = a[k], bv = b[k];
      if (av && bv && typeof av === 'object') {
        if (Object.keys(bv).some((kk) => av[kk] !== bv[kk])) changed.push(k);
      } else if (av !== bv) {
        changed.push(k);
      }
    });
    return changed;
  }

  function normalise() {
    const st = DIE.state;
    const ds = DIE.datasets.get(st.indicator);
    const y0 = +DIE.meta.period.start.slice(0, 4), y1 = +DIE.meta.period.end.slice(0, 4);
    // Indicators that depend on a shorter input record (VCI/MODIS starts in
    // 2000) cannot be analysed before their first valid month.  Clamp the
    // lower year so charts and statistics do not show empty decades.
    const yAvailStart = ds && ds.availableFrom
      ? +ds.availableFrom.slice(0, 4) : y0;
    const yMin = Math.max(y0, yAvailStart);

    if (ds) {
      if (st.dateIdx < 0 || st.dateIdx >= ds.dates.length) st.dateIdx = ds.dates.length - 1;
      if (ds.availableEndIndex >= 0 && st.dateIdx > ds.availableEndIndex) {
        st.dateIdx = ds.availableEndIndex;
      }
      if (ds.availableStartIndex <= ds.availableEndIndex &&
          st.dateIdx < ds.availableStartIndex) {
        st.dateIdx = ds.availableStartIndex;
      }
    }
    if (st.extent === 'india') { st.stateId = null; st.districtId = null; }
    // A district selection is valid in both 'state' and 'district' extents:
    // regionIds() gives it precedence, and the map/dropdown can clear it.
    if (st.extent === 'district' && !st.stateId) {
      if (st.districtId) {
        const d = DIE.registry.districts.get(st.districtId);
        if (d) { st.stateId = d.sid; } else { st.districtId = null; }
      }
    }
    if (st.stateId && !DIE.registry.states.has(st.stateId)) { st.stateId = null; st.districtId = null; }
    if (st.districtId) {
      const d = DIE.registry.districts.get(st.districtId);
      if (!d || (st.stateId && d.sid !== st.stateId)) st.districtId = null;
    }
    // A district picked from the dropdown or the map moves the visible
    // Geography scope to District. Without this the select kept reading
    // "State" while a district was active, which looked like the selection
    // had been reset. Clearing the district leaves the chosen scope alone.
    if (st.districtId) st.extent = 'district';
    if (st.period.from == null) st.period.from = yMin;
    if (st.period.to == null) st.period.to = y1;
    st.period.from = Math.min(Math.max(st.period.from, yMin), y1);
    st.period.to = Math.min(Math.max(st.period.to, st.period.from), y1);
    // An unknown season can arrive from a hand-edited link or an old saved
    // context; fall back to the documented "All months" instead of leaving a
    // select that reads blank and labels that cannot find their option.
    if (!DIE.meta.seasons || !DIE.meta.seasons[st.period.season]) {
      st.period.season = 'all';
    }
  }

  function optionList(select, items, selected) {
    // Never rebuild an option set that has not changed. Replacing the options
    // of the select the user just used can move the visible selection (notably
    // on mobile browsers and Safari), which is exactly the "the sidebar keeps
    // resetting" symptom. A changed selection is applied in place.
    const sig = items.map(([val, label, disabled]) =>
      val + '\u0001' + label + '\u0001' + (disabled ? '1' : '0')).join('\u0002');
    if (select._optSig === sig) {
      if (select.value !== String(selected)) select.value = String(selected);
      return;
    }
    select.innerHTML = '';
    items.forEach(([val, label, disabled]) => {
      const o = document.createElement('option');
      o.value = val; o.textContent = label;
      if (disabled) o.disabled = true;
      if (val === selected) o.selected = true;
      select.appendChild(o);
    });
    select._optSig = sig;
    if (select.value !== String(selected)) select.value = String(selected);
  }

  /* --------------------------------------------------- sidebar rendering -- */
  function renderStates() {
    const st = DIE.state;
    const sel = $('stateSelect');
    const states = Array.from(DIE.registry.states.values())
      .sort((a, b) => a.name.localeCompare(b.name));
    optionList(sel, [['', '— select state —']].concat(states.map((s) => [s.id, s.name])), st.stateId || '');
    sel.disabled = st.extent === 'india';
  }

  function renderDistricts() {
    const st = DIE.state;
    const sel = $('districtSelect');
    if (!st.stateId) {
      optionList(sel, [['', st.extent === 'district' ? '— select state first —' : '— select state —']], '');
      sel.disabled = true;
      return;
    }
    const list = DIE.registry.byState.get(st.stateId) || [];
    optionList(sel, [['', '— all districts —']].concat(list.map((d) => [d.id, d.name])), st.districtId || '');
    sel.disabled = false;
  }

  function renderTemporal() {
    const ds = DIE.datasets.get(DIE.state.indicator);
    const y0 = +DIE.meta.period.start.slice(0, 4), y1 = +DIE.meta.period.end.slice(0, 4);
    // Offer only years that this indicator can actually cover.
    const ya = ds && ds.availableFrom ? +ds.availableFrom.slice(0, 4) : y0;
    const yb = ds && ds.availableTo ? +ds.availableTo.slice(0, 4) : y1;
    const years = [];
    for (let y = Math.max(y0, ya); y <= Math.min(y1, yb); y++) {
      years.push([String(y), String(y)]);
    }

    const ym = ds ? ds.dates[DIE.state.dateIdx] : DIE.meta.period.end;
    const [yy, mm] = ym.split('-');

    optionList($('yearSelect'), years, yy);
    // Only months that carry an observation in this year. A full 1–12 list
    // let users pick months outside the record (or inside a gap); the pick was
    // silently ignored and the control then snapped back on the next render.
    const months = ds ? monthsInYear(ds, yy) : [];
    const monthOpts = (months.length ? months : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
      .map((m) => [String(m).padStart(2, '0'), DIE.dates.monthsShort[m - 1]]);
    optionList($('monthSelect'), monthOpts, mm);

    const slider = $('dateSlider');
    if (ds) {
      const a = ds.availableStartIndex || 0;
      const b = ds.availableEndIndex >= 0 ? ds.availableEndIndex : ds.dates.length - 1;
      slider.min = String(a);
      slider.max = String(b);
      slider.value = String(DIE.state.dateIdx);
      slider.disabled = false;
      $('dateSliderLabel').textContent = t('{d} · obs {n}/{t}', {
        d: DIE.dates.label(ym),
        n: DIE.state.dateIdx - a + 1, t: b - a + 1,
      });
    } else {
      slider.disabled = true;
      $('dateSliderLabel').textContent = '—';
    }

    optionList($('fromYearSelect'), years, String(DIE.state.period.from));
    optionList($('toYearSelect'), years, String(DIE.state.period.to));
    $('seasonSelect').value = DIE.state.period.season;
  }

  const FAMILY_LABELS = {
    spi: 'Meteorological — Standardized Precipitation Index',
    spei: 'Water balance — SPEI (P − PET)',
    land: 'Land surface'
  };

  function renderIndicators() {
    const box = $('indicatorList');
    box.innerHTML = '';
    const families = ['spi', 'spei', 'land'];
    families.forEach((fam) => {
      const h = document.createElement('div');
      h.className = 'ind-group-label';
      h.textContent = FAMILY_LABELS[fam];
      box.appendChild(h);
      DIE.meta.indicators.filter((i) => i.family === fam).forEach((ind) => {
        const label = document.createElement('label');
        label.className = 'ind-opt';
        const input = document.createElement('input');
        input.type = 'radio'; input.name = 'indicator'; input.value = ind.id;
        input.checked = ind.id === DIE.state.indicator;
        input.setAttribute('aria-label', ind.label);
        const body = document.createElement('span');
        body.className = 'ind-body';
        body.innerHTML = '<span class="ind-name">' + ind.label + '</span>' +
          '<span class="ind-units">' + ind.units + '</span>';
        const tip = document.createElement('span');
        tip.className = 'tip'; tip.tabIndex = 0;
        tip.setAttribute('data-tip', ind.tooltip);
        tip.setAttribute('aria-label', ind.label + ' description');
        tip.textContent = '?';
        body.appendChild(tip);
        label.appendChild(input); label.appendChild(body);
        box.appendChild(label);
      });
    });
  }

  /**
   * Rebuild only the controls affected by a state change. During slider
   * dragging renderControls is skipped entirely and syncTemporalValue()
   * updates the label/selects in place, which keeps interaction at 60 fps.
   */
  function syncIndicatorChecks() {
    document.querySelectorAll('input[name="indicator"]').forEach((input) => {
      input.checked = input.value === DIE.state.indicator;
    });
  }

  function renderControls(changed) {
    const has = (k) => !changed || changed.indexOf(k) !== -1;
    if (has('extent') || has('stateId')) renderStates();
    if (has('extent') || has('stateId') || has('districtId')) renderDistricts();
    if (has('indicator')) syncIndicatorChecks();
    if (has('indicator') || has('dateIdx') || has('period')) renderTemporal();
    if (has('extent') || has('stateId') || has('districtId')) {
      $('extentSelect').value = DIE.state.extent;
    }
    if (has('map')) {
      $('tgDistricts').checked = DIE.state.map.districts;
      $('tgStates').checked = DIE.state.map.states;
      $('tgOutline').checked = DIE.state.map.outline;
      $('tgLabels').checked = DIE.state.map.labels;
    }
    // The map display controls live in the map panel, not the rail, but they
    // read from the same state — keep them honest after a restored context.
    if (has('colourMode') && $('colourMode').value !== DIE.state.colourMode) {
      $('colourMode').value = DIE.state.colourMode;
    }
    if (has('basemap') && $('basemapSelect').value !== DIE.state.basemap) {
      $('basemapSelect').value = DIE.state.basemap;
    }
  }

  /** Cheap in-place sync used on slider `input` (no option rebuilds). */
  function syncTemporalValue() {
    const ds = DIE.datasets.get(DIE.state.indicator);
    if (!ds) return;
    const ym = ds.dates[DIE.state.dateIdx];
    if (ym) {
      const [yy, mm] = ym.split('-');
      if ($('yearSelect').value !== yy) $('yearSelect').value = yy;
      if ($('monthSelect').value !== mm) $('monthSelect').value = mm;
      const a = ds.availableStartIndex || 0;
      const b = ds.availableEndIndex >= 0 ? ds.availableEndIndex : ds.dates.length - 1;
      $('dateSliderLabel').textContent = DIE.dates.label(ym) + ' · obs ' +
        (DIE.state.dateIdx - a + 1) + '/' + (b - a + 1);
    }
    const slider = $('dateSlider');
    if (slider.value !== String(DIE.state.dateIdx)) slider.value = String(DIE.state.dateIdx);
  }

  /* ------------------------------------------------------------ wiring --- */
  function wire() {
    /* Discrete, potentially slow selections (geography, indicator, period)
       show the progress cursor for the recompute: deferBusy paints the
       busy state first, then runs the synchronous update, then restores. */
    const slow = (fn) => { if (DIE.deferBusy) DIE.deferBusy(fn); else fn(); };

    $('extentSelect').addEventListener('change', (e) => {
      const v = e.target.value;
      slow(() => Filters.set(v === 'india' ? { extent: v, stateId: null, districtId: null }
        : v === 'state' ? { extent: v, districtId: null }
        : { extent: v }));
    });
    $('stateSelect').addEventListener('change', (e) => {
      slow(() => Filters.set({ stateId: e.target.value || null, districtId: null }));
    });
    $('districtSelect').addEventListener('change', (e) => {
      slow(() => Filters.set({ districtId: e.target.value || null }));
    });

    $('indicatorList').addEventListener('change', (e) => {
      if (e.target.name === 'indicator') {
        // Keep the observation month and the analysis period across an
        // indicator switch. resync() re-applies the remembered month against
        // the new record (nearest available if the record is shorter), and
        // normalise() clamps the period to the new coverage. Resetting both
        // here is what made the rail look like it had reverted.
        pendingDateYm = Filters.dateYm();
        slow(() => Filters.set({ indicator: e.target.value }));
      }
    });

    // Warm the CSV cache when the user shows intent (hover/focus), so the
    // swap after clicking an indicator is nearly instant.
    const prefetchIndicator = (id) => {
      if (DIE.loader && DIE.loader.prefetchIndicator) DIE.loader.prefetchIndicator(id);
    };
    $('indicatorList').addEventListener('pointerover', (e) => {
      const input = e.target.closest && e.target.closest('input[name="indicator"]');
      if (input) prefetchIndicator(input.value);
    });
    $('indicatorList').addEventListener('focusin', (e) => {
      if (e.target.name === 'indicator') prefetchIndicator(e.target.value);
    });

    let gapNotice = '';
    const applyYm = () => {
      const ds = DIE.datasets.get(DIE.state.indicator);
      if (!ds) return;
      const y = $('yearSelect').value, m = $('monthSelect').value;
      const ym = y + '-' + m;
      const idx = ds.dateIndex.get(ym);
      if (idx !== undefined) { Filters.set({ dateIdx: idx }); return; }
      // A month inside the declared period can still be absent (record gap or
      // spin-up). Restore the controls to the real observation and say why,
      // rather than leaving a select that lies until the next render (R10).
      syncTemporalValue();
      if (gapNotice !== ym) {
        gapNotice = ym;
        if (DIE.toast) DIE.toast('No observation for ' + ym,
          'That month falls outside the record or in a gap. Missing values are never imputed.', 'warn');
      }
    };
    $('yearSelect').addEventListener('change', () => {
      const ds = DIE.datasets.get(DIE.state.indicator);
      if (!ds) return;
      const y = $('yearSelect').value;
      const months = monthsInYear(ds, y);
      if (!months.length) { syncTemporalValue(); return; }
      // Keep the month when that year has it; otherwise take the nearest month
      // that actually exists in the year (never an out-of-range pick).
      let m = +$('monthSelect').value;
      if (months.indexOf(m) === -1) {
        const next = months.find((x) => x >= m);
        m = next !== undefined ? next : months[months.length - 1];
      }
      const idx = ds.dateIndex.get(y + '-' + String(m).padStart(2, '0'));
      if (idx !== undefined) Filters.set({ dateIdx: idx });
      else syncTemporalValue();
    });
    $('monthSelect').addEventListener('change', applyYm);
    // Dragging: update state + cheap controls only (transient views react to
    // the `transient` flag; charts wait for the final `change` event).
    $('dateSlider').addEventListener('input', (e) => {
      Filters.set({ dateIdx: +e.target.value }, { silentUI: true, transient: true });
      syncTemporalValue();
    });
    $('dateSlider').addEventListener('change', (e) => {
      Filters.set({ dateIdx: +e.target.value }, { force: true });
    });

    $('fromYearSelect').addEventListener('change', (e) => {
      const from = +e.target.value;
      const patch = { period: { from } };
      if (DIE.state.period.to < from) patch.period.to = from;
      slow(() => Filters.set(patch));
    });
    $('toYearSelect').addEventListener('change', (e) => {
      const to = +e.target.value;
      const patch = { period: { to } };
      if (DIE.state.period.from > to) patch.period.from = to;
      slow(() => Filters.set(patch));
    });
    $('seasonSelect').addEventListener('change', (e) => {
      // A hand-edited link or an old stored value can name a season the
      // metadata does not define; restore the control instead of leaving it
      // blank (normalise() also falls back to "All months").
      if (!DIE.meta.seasons || !DIE.meta.seasons[e.target.value]) {
        renderTemporal();
        return;
      }
      slow(() => Filters.set({ period: { season: e.target.value } }));
    });

    // "Latest" button jumps to the newest available observation of the
    // current indicator (Overview tab contextual control).
    $('latestBtn').addEventListener('click', () => {
      const ds = DIE.datasets.get(DIE.state.indicator);
      if (!ds) return;
      const idx = ds.availableEndIndex >= 0 ? ds.availableEndIndex : ds.dates.length - 1;
      slow(() => Filters.set({ dateIdx: idx }));
    });

    $('tgDistricts').addEventListener('change', (e) => Filters.set({ map: { districts: e.target.checked } }));
    $('tgStates').addEventListener('change', (e) => Filters.set({ map: { states: e.target.checked } }));
    $('tgOutline').addEventListener('change', (e) => Filters.set({ map: { outline: e.target.checked } }));
    $('tgLabels').addEventListener('change', (e) => Filters.set({ map: { labels: e.target.checked } }));
    $('resetBtn').addEventListener('click', () => Filters.reset());

    // colour mode + basemap live in the map panel (map.js consumes them)
    $('colourMode').addEventListener('change', (e) => Filters.set({ colourMode: e.target.value }));
    $('basemapSelect').addEventListener('change', (e) => Filters.set({ basemap: e.target.value }));
  }

  /* ------------------------------------------------------------- public -- */
  Filters.renderIndicators = renderIndicators;
  Filters.render = renderControls;
  // Re-run availability clamping + control rendering after an indicator's
  // dataset has loaded. Filters.set() runs before the CSV is available, so
  // its first render cannot know a shorter record (e.g. VCI starts 2000-02).
  Filters.resync = function () {
    // An indicator switch remembers the month the user was reading; apply it
    // against the newly loaded record before the controls are re-rendered.
    if (pendingDateYm) {
      const ds = DIE.datasets.get(DIE.state.indicator);
      if (ds) {
        const idx = ds.dateIndex.get(pendingDateYm);
        DIE.state.dateIdx = idx !== undefined
          ? idx : nearestDateIdx(ds, pendingDateYm);
      }
      pendingDateYm = null;
    }
    normalise(); renderControls();
    // The remembered month is only resolvable after the new dataset parsed
    // (and the period is clamped to its coverage); write the final context.
    persistSoon();
  };
  Filters.wire = wire;
})();
