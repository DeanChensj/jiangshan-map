/**
 * AI-Native Public API, Custom Route & Deep-Link Restore Module (AI 原生接口 · 自定义多站路线 · 深链状态恢复)
 * Attaches resolvePlace, inspect, locate, multi-stop custom route visualization,
 * URL query-state restoration, and WebMCP tool registration onto HistoricalAtlasController.
 */
(function () {
  'use strict';

  // Bound at install time so this file may load before or after js/app.js.
  let HistoricalAtlasController = null;
  let escHtml = null;
  let SVG_ICONS = null;

  class AtlasApiMixin {
    clearCustomRoute() {
      if (!this.activeCustomRoute) return;
      this.activeCustomRoute = null;
      this.customRouteStopIdx = -1;
      if (this.grpJourney && !this.activePerson) {
        this.grpJourney.innerHTML = '';
      }
      if (this.journeyCard) {
        this.journeyCard.classList.add('is-hidden');
        this.journeyCard.classList.remove('is-custom-route');
        this.journeyCard.innerHTML = '';
      }
      const vf = this._id('viewport-frame');
      if (vf) vf.classList.remove('has-active-journey');
      this._syncMobileOverlayState();
      if (typeof this._syncResetCameraUi === 'function') this._syncResetCameraUi();
    }

    selectCustomRouteStop(idx, panCamera = true) {
      if (!Array.isArray(this.activeCustomRoute) || !this.activeCustomRoute.length) return;
      const stops = this.activeCustomRoute;
      const rawIdx = Number(idx);
      if (!Number.isFinite(rawIdx)) return;
      const clampedIdx = Math.max(0, Math.min(stops.length - 1, Math.trunc(rawIdx) || 0));
      this.customRouteStopIdx = clampedIdx;
      const st = stops[clampedIdx];
      if (!st) return;
      if (st.year !== undefined && st.year !== this.year) {
        this.jumpToYear(st.year);
      }
      this._drawCustomRouteOverlay(stops);
      if (panCamera && st.lng !== undefined && st.lat !== undefined) {
        const [tx, ty] = this.projector.toScreen(st.lng, st.lat);
        const aspect = this._getViewportAspect();
        const w = Math.max(320, Math.min(this.camera.w, 480));
        const h = w * aspect;
        // Embeds keep the place/person card at the top right like desktop, not as a bottom sheet.
        const isDesktop = typeof window === 'undefined' || window.innerWidth > 900 || Boolean(this.embed);
        const xFrac = isDesktop ? 0.38 : 0.5;
        const yFrac = isDesktop ? 0.44 : 0.3;
        this._animateCameraTo({ x: tx - w * xFrac, y: ty - h * yFrac, w, h });
      }
      this._openGenealogy(st.lng, st.lat, st.query || st.name);
      this._renderCustomRouteCard();
    }

    stepCustomRoute(delta) {
      if (!Array.isArray(this.activeCustomRoute) || !this.activeCustomRoute.length) return;
      const len = this.activeCustomRoute.length;
      const base = this.customRouteStopIdx < 0 ? (delta > 0 ? -1 : 0) : this.customRouteStopIdx;
      const nextIdx = (base + delta + len) % len;
      this.selectCustomRouteStop(nextIdx, true);
    }

    _renderCustomRouteCard() {
      if (!this.journeyCard || !Array.isArray(this.activeCustomRoute) || this.activeCustomRoute.length < 2) {
        return;
      }
      const stops = this.activeCustomRoute;
      const curIdx = this.customRouteStopIdx;
      const isEn = this.locale === 'en';
      const isMultiYear = new Set(stops.map((s) => s.year)).size > 1;
      const trackIds = Array.from(new Set(stops.map((s) => s.trackIdx || 0)));
      const isMultiTrack = trackIds.length > 1;

      let totalKm = 0;
      for (let i = 0; i < stops.length - 1; i++) {
        if ((stops[i].trackIdx || 0) === (stops[i + 1].trackIdx || 0)) {
          totalKm += this.projector.greatCircleKm(stops[i].coord, stops[i + 1].coord);
        }
      }
      const distStr =
        totalKm > 0
          ? isEn
            ? `~${Math.round(totalKm)} km`
            : `全程约 ${Math.round(totalKm)} km`
          : '';

      let stopsBodyHtml = '';
      if (!isMultiTrack) {
        const pillsHtml = stops
          .map((st, i) => {
            const rawLbl = st.query || st.name;
            const baseLbl = isEn ? this.trTerm(rawLbl) : this._zh(rawLbl);
            const yrTag =
              st.year < 0 ? (isEn ? `${-st.year} BCE` : `前${-st.year}`) : `${st.year}`;
            const lbl = isMultiYear && st.year !== undefined ? `${baseLbl} (${yrTag})` : baseLbl;
            const cls = i === curIdx ? 'cr-stop-pill is-current' : 'cr-stop-pill';
            return `<button type="button" class="${cls}" data-cidx="${i}"><span class="cr-stop-num">${i + 1}</span><span>${escHtml(lbl)}</span></button>`;
          })
          .join('<span class="cr-stop-arrow">→</span>');
        stopsBodyHtml = `<div class="cr-stops-list">${pillsHtml}</div>`;
      } else {
        const palette = HistoricalAtlasController.PERSON_TRACK_PALETTE;
        const rowsHtml = trackIds
          .map((tId, tPos) => {
            const color = palette[tPos % palette.length];
            const tStops = stops
              .map((st, globalIdx) => ({ st, globalIdx }))
              .filter((item) => (item.st.trackIdx || 0) === tId);
            const pills = tStops
              .map(({ st, globalIdx }, sPos) => {
                const rawLbl = st.query || st.name;
                const baseLbl = isEn ? this.trTerm(rawLbl) : this._zh(rawLbl);
                const yrTag =
                  st.year < 0 ? (isEn ? `${-st.year} BCE` : `前${-st.year}`) : `${st.year}`;
                const lbl = isMultiYear && st.year !== undefined ? `${baseLbl} (${yrTag})` : baseLbl;
                const isCur = globalIdx === curIdx;
                const convCls = st.convergence ? ' is-converge' : '';
                const cls = `cr-stop-pill${isCur ? ' is-current' : ''}${convCls}`;
                return `<button type="button" class="${cls}" style="--track-color:${color}" data-cidx="${globalIdx}"><span class="cr-stop-num">${sPos + 1}</span><span>${escHtml(lbl)}</span></button>`;
              })
              .join('<span class="cr-stop-arrow">→</span>');
            return (
              `<div class="cr-track-row">` +
              `<span class="cr-track-dot" style="background:${color}"></span>` +
              `<div class="cr-stops-list">${pills}</div>` +
              `</div>`
            );
          })
          .join('');
        stopsBodyHtml = `<div class="cr-multitrack-wrap">${rowsHtml}</div>`;
      }

      this.journeyCard.classList.remove('is-hidden', 'is-collapsed');
      this.journeyCard.classList.add('is-custom-route');
      const vf = this._id('viewport-frame');
      if (vf) vf.classList.add('has-active-journey');
      this._syncMobileOverlayState();

      this.journeyCard.innerHTML =
        `<div class="jc-top-bar">` +
        `<span class="jc-step-badge" style="background:${isMultiTrack ? '#bd2d22' : '#9e2a2b'}">${
          isMultiTrack
            ? isEn
              ? `${trackIds.length} Routes · ${stops.length} Stops`
              : `${trackIds.length} 路行迹 · 共 ${stops.length} 站`
            : isEn
              ? `Route · ${stops.length} Stops`
              : `行迹路线 · 共 ${stops.length} 站`
        }</span>` +
        (distStr ? `<span class="cr-dist-label">${distStr}</span>` : '') +
        `<div class="cr-top-actions">` +
        `<button type="button" class="jc-close-btn" id="act-custom-overview" title="${
          isEn ? 'Fit entire route on map' : '全线总览视图'
        }">${isEn ? 'Full Route' : '全线视图'}</button>` +
        `<button type="button" class="jc-close-btn" id="act-close-custom-route" title="${
          isEn ? 'Clear Route (Esc)' : '清除自定义路线 (Esc)'
        }">${isEn ? 'Clear ×' : '清除路线 ×'}</button>` +
        `</div>` +
        `</div>` +
        `<div class="cr-stops-bar">` +
        `${stopsBodyHtml}` +
        `<div class="jc-controls">` +
        `<button type="button" class="jc-nav-btn" id="act-custom-prev">${SVG_ICONS.arrowLeft} ${
          isEn ? 'Prev' : '上一站'
        }</button>` +
        `<button type="button" class="jc-nav-btn is-primary" id="act-custom-next">${
          isEn ? 'Next' : '下一站'
        } ${SVG_ICONS.arrowRight}</button>` +
        `</div>` +
        `</div>`;

      this.journeyCard.querySelectorAll('.cr-stop-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.selectCustomRouteStop(Number(btn.dataset.cidx), true);
        });
      });
      const prevBtn = this._id('act-custom-prev');
      if (prevBtn) {
        prevBtn.addEventListener('click', () => this.stepCustomRoute(-1));
      }
      const nextBtn = this._id('act-custom-next');
      if (nextBtn) {
        nextBtn.addEventListener('click', () => this.stepCustomRoute(1));
      }
      const ovBtn = this._id('act-custom-overview');
      if (ovBtn) {
        ovBtn.addEventListener('click', () => {
          this.closeGenealogyCard();
          this.customRouteStopIdx = -1;
          this._renderCustomRoute(stops);
        });
      }
      const closeBtn = this._id('act-close-custom-route');
      if (closeBtn) {
        closeBtn.addEventListener('click', () => {
          this.clearCustomRoute();
          this.closeGenealogyCard();
        });
      }
      if (this.locale === 'zh-tw') this._applyZhHantDom(this.journeyCard);
    }

    // ---------------- AI-Native Public API (resolvePlace / inspect / locate) ----------------
    _parsePlaceList(place) {
      if (!place || typeof place !== 'string') return [];
      return place
        .split(/\s*(?:,|，|、|→|->)\s*/)
        .map((s) => s.trim())
        .filter(Boolean);
    }

    _parsePlaceTokens(place, year) {
      if (!place || typeof place !== 'string') return [];
      const rawTracks = place
        .split(/\s*[;；]\s*/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (!rawTracks.length) return [];
      const yearList = this._parseYearList(year);
      const defaultYear = yearList.length ? yearList[0] : this.year;
      const isPerTrackYear =
        rawTracks.length > 1 && yearList.length === rawTracks.length;
      const out = [];
      let globalIdx = 0;
      let inheritedInlineYear = null;
      rawTracks.forEach((trackStr, tIdx) => {
        const rawTokens = this._parsePlaceList(trackStr);
        rawTokens.forEach((tok, sIdx) => {
          let stopYear = isPerTrackYear
            ? yearList[tIdx]
            : yearList.length
              ? yearList[Math.min(globalIdx, yearList.length - 1)]
              : inheritedInlineYear !== null
                ? inheritedInlineYear
                : defaultYear;
          let stopPlace = tok;
          const m1 = tok.match(/^(-?\d{1,4})\s*[:：]\s*(.+)$/);
          const m2 = !m1 ? tok.match(/^(.+?)\s*[:：]\s*(-?\d{1,4})$/) : null;
          if (m1) {
            const y = Math.max(this.minYear, Math.min(this.maxYear, Math.round(Number(m1[1]))));
            stopYear = y === 0 ? 1 : y;
            stopPlace = m1[2].trim();
            if (!yearList.length) inheritedInlineYear = stopYear;
          } else if (m2) {
            const y = Math.max(this.minYear, Math.min(this.maxYear, Math.round(Number(m2[2]))));
            stopYear = y === 0 ? 1 : y;
            stopPlace = m2[1].trim();
            if (!yearList.length) inheritedInlineYear = stopYear;
          }
          out.push({
            place: stopPlace,
            year: stopYear,
            trackIdx: tIdx,
            trackStepIdx: sIdx,
            trackStepNum: sIdx + 1,
          });
          globalIdx++;
        });
      });
      return out;
    }

    resolvePlace(place, year = this.year) {
      if (!place || typeof place !== 'string') return null;
      const rawInput = place.trim();
      if (!rawInput) return null;
      const yr =
        year !== null && year !== '' && Number.isFinite(Number(year)) ? Number(year) : this.year;
      const targetDynIdx = this._findDynastyIndex(yr);
      const targetDyn = this.dynasties[targetDynIdx] || this.dynasties[0];
      const targetSnapKey = this._resolveSnapKey(targetDyn, yr);
      if (!this._resolvePlaceCache || this._resolvePlaceCacheSnapRef !== this.snapshots) {
        this._resolvePlaceCache = new Map();
        this._resolvePlaceCacheSnapRef = this.snapshots;
      }
      const snapFull = this.snapshots && this.snapshots.s_prc ? 1 : 0;
      const snapTargetReady = this.snapshots && this.snapshots[targetSnapKey] ? 1 : 0;
      const snapCount = this.snapshots ? Object.keys(this.snapshots).length : 0;
      const hasLore = this._isLoreDetailLoaded() ? 1 : 0;
      const hasEn = this._hasEnDict() ? 1 : 0;
      const hasHant = this._hasZhHant() ? 1 : 0;
      const cacheKey = `${rawInput}\0${targetDyn ? targetDyn.key : ''}\0${targetSnapKey}\0${snapFull}\0${snapTargetReady}\0${snapCount}\0${hasLore}\0${hasEn}\0${hasHant}`;
      if (this._resolvePlaceCache.has(cacheKey)) {
        const cached = this._resolvePlaceCache.get(cacheKey);
        return cached ? { ...cached } : null;
      }
      const res = this._resolvePlaceUncached(rawInput, yr, targetDyn, targetSnapKey);
      if (this._resolvePlaceCache.size > 4096) this._resolvePlaceCache.clear();
      this._resolvePlaceCache.set(cacheKey, res ? { ...res } : null);
      return res ? { ...res } : null;
    }

    _resolvePlaceUncached(rawInput, yr, targetDyn, targetSnapKey) {
      const rawHans = /[\u4e00-\u9fff]/.test(rawInput) ? this._toHans(rawInput) : rawInput;
      const raw = rawHans === '海南藏族自治州' ? '海南州' : rawHans;

      const normApos = (s) =>
        String(s || '')
          .toLowerCase()
          .replace(/[’‘`]/g, "'")
          .replace(/\s+/g, ' ')
          .trim();
      const normSpace = (s) =>
        String(s || '')
          .toLowerCase()
          .replace(/['’‘`\-_.]+/g, '')
          .replace(/\s+/g, ' ')
          .trim();
      const foldAscii = (s) =>
        String(s || '')
          .toLowerCase()
          .replace(/['’‘`\-_.\s]+/g, '');
      const stripParens = (s) =>
        String(s || '')
          .replace(/（.*?）|\(.*?\)/g, '')
          .trim();
      const extractParens = (s) => {
        const out = [];
        const re = /[（(]([^）)]+)[）)]/g;
        let m;
        while ((m = re.exec(String(s || ''))) !== null) {
          if (m[1] && m[1].trim()) out.push(m[1].trim().toLowerCase());
        }
        return out;
      };

      const q = raw.toLowerCase();
      const qApos = normApos(q);
      const hasQueryParens = /[（(]/.test(raw);
      const isAsciiQuery = /[a-z]/i.test(raw) && !/[\u4e00-\u9fa5]/.test(raw);
      const isPassSuffix = /(?:关|\s+(?:pass|guan))$/i.test(raw);
      const stripped = raw
        .replace(
          /(?:省|市|州|郡|府|道|路|县|国|关|城|盟|地区|(?:[一-龥]{1,6}族)*自治州|壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区)$/,
          ''
        )
        .replace(
          /\s+(?:province|prefecture|commandery|circuit|pass|city|county|region|autonomous\s+region|municipality|sar|fu|zhou|jun|lu|dao|xian|guan)$/i,
          ''
        )
        .trim();
      const qStripped = stripped.length >= 2 ? stripped.toLowerCase() : q;
      const qNorm = isAsciiQuery ? normSpace(q) : q;
      const qStrippedNorm = isAsciiQuery ? normSpace(qStripped) : qStripped;
      const qFold = isAsciiQuery ? foldAscii(q) : '';
      const qStrippedFold = isAsciiQuery ? foldAscii(qStripped) : '';

      const orderedDynasties = [
        targetDyn,
        ...this.dynasties.filter((d) => d !== targetDyn),
      ];

      const provEnNames = isAsciiQuery
        ? new Set(
            (this.provinces || [])
              .filter((p) => p && p.title && !String(p.code).includes('_JD'))
              .flatMap((p) => {
                const short = p.title.replace(
                  /(?:省|市|壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区)$/,
                  ''
                );
                return [this._enDict(p.title), this._enDict(short)]
                  .filter(Boolean)
                  .map((s) => foldAscii(s));
              })
          )
        : null;
      const nonProvParens = (s) =>
        extractParens(s).filter((p) => !provEnNames || !provEnNames.has(foldAscii(p)));
      const exactModes = isAsciiQuery ? ['strict', 'folded'] : ['strict'];
      const runCorePass = (mode, allowGazStrip = true) => {
        const isExact = mode !== 'substring';
        const isFolded = mode === 'folded';

        // 1. Strategic passes (名关雄隘)
        for (const allowStrip of isExact ? [false, true] : [true]) {
          for (const p of HistoricalAtlasController.STRATEGIC_PASSES) {
            const cleanZh = stripParens(p.ancientZh || '');
            const cleanEn = stripParens(p.ancientEn || '');
            const bareZh = cleanZh.replace(/关$/, '').trim();
            const bareKey = (p.key || '').replace(/guan$/, '').trim();
            const names = [
              p.ancientZh,
              allowStrip && !hasQueryParens ? cleanZh : '',
              allowStrip && bareZh.length >= 2 ? bareZh : '',
              ...(allowStrip ? extractParens(p.ancientZh) : []),
              ...(p.aliases || []),
              ...((p.eraNames || []).flatMap((en) => [en.zh, en.en])),
              p.ancientEn,
              allowStrip && !hasQueryParens ? cleanEn : '',
              ...(allowStrip ? extractParens(p.ancientEn) : []),
              p.key,
              bareKey.length >= 3 ? `${bareKey} pass` : '',
            ]
              .filter(Boolean)
              .map((s) => s.toLowerCase());

            const matched =
              mode === 'strict'
                ? names.some(
                    (n) =>
                      n === q ||
                      (allowStrip && isPassSuffix && n === qStripped) ||
                      (isAsciiQuery &&
                        (normApos(n) === qApos ||
                          (allowStrip &&
                            isPassSuffix &&
                            normApos(n) === normApos(qStripped))))
                  )
                : isFolded
                  ? names.some(
                      (n) =>
                        qFold.length >= 3 &&
                        (foldAscii(n) === qFold ||
                          (allowStrip &&
                            isPassSuffix &&
                            qStrippedFold.length >= 3 &&
                            foldAscii(n) === qStrippedFold))
                    )
                  : names.some(
                      (n) =>
                        n.includes(q) ||
                        (q.length >= 2 && q.includes(n)) ||
                        (isAsciiQuery &&
                          qFold.length >= 4 &&
                          (foldAscii(n).includes(qFold) ||
                            (foldAscii(n).length >= 4 && qFold.includes(foldAscii(n)))))
                    );
            if (matched) {
              const passYear =
                yr !== undefined && yr !== null
                  ? yr
                  : p.focusYear !== undefined
                    ? p.focusYear
                    : this.year;
              const loc = this._passLocation(p, passYear);
              return {
                kind: 'pass',
                name: p.ancientZh,
                modern: loc.modernZh || '',
                lng: loc.coord[0],
                lat: loc.coord[1],
                coord: loc.coord,
                zoom: 2.6,
              };
            }
          }
        }

        const matchSettlement = (s, allowStrip = true) => {
          const anc = (s.ancient || '').toLowerCase();
          const mod = (s.modern || '').toLowerCase();
          const cleanAnc = stripParens(anc);
          const zhAliases = allowStrip
            ? (s.aliases || []).map((a) => String(a || '').toLowerCase()).filter(Boolean)
            : [];
          let hit = false;
          if (!isAsciiQuery) {
            hit = !allowStrip
              ? anc === q || mod === q
              : isExact
                ? anc === q ||
                  (!hasQueryParens && cleanAnc === q) ||
                  mod === q ||
                  (allowGazStrip &&
                    ((!hasQueryParens && cleanAnc === qStripped) || mod === qStripped)) ||
                  zhAliases.some(
                    (a) =>
                      a === q ||
                      (!hasQueryParens && stripParens(a) === q) ||
                      (allowGazStrip && !hasQueryParens && stripParens(a) === qStripped)
                  )
                : anc.includes(q) ||
                  mod.includes(q) ||
                  zhAliases.some((a) => a.includes(q)) ||
                  (!hasQueryParens &&
                    qStripped.length >= 2 &&
                    (anc.includes(qStripped) ||
                      mod.includes(qStripped) ||
                      zhAliases.some((a) => a.includes(qStripped))));
          } else {
            const ancEnRaw = this._enDict(s.ancient || '').toLowerCase();
            const cleanAncEn = stripParens(ancEnRaw);
            const ancParens = nonProvParens(ancEnRaw);
            const aliasEnCands = allowStrip
              ? (s.aliases || []).flatMap((a) => {
                  const tr = this._enDict(a || '').toLowerCase();
                  if (!tr || /[\u4e00-\u9fa5]/.test(tr)) return [];
                  return [
                    tr,
                    !hasQueryParens ? stripParens(tr) : '',
                    ...(!hasQueryParens && mode !== 'strict' ? nonProvParens(tr) : []),
                  ];
                })
              : [];
            const modEnRaw = this._enModernCity(s.modern || '').toLowerCase();
            const cleanModEn = stripParens(modEnRaw);
            const modCityPart = cleanModEn.split(',')[0].trim();
            const candidates = !allowStrip
              ? [
                  ancEnRaw,
                  cleanModEn,
                  !hasQueryParens ? modCityPart : '',
                ].filter(Boolean)
              : mode === 'strict'
                ? [
                    ancEnRaw,
                    !hasQueryParens ? cleanAncEn : '',
                    ...aliasEnCands,
                    cleanModEn,
                    !hasQueryParens ? modCityPart : '',
                  ].filter(Boolean)
                : [
                    ancEnRaw,
                    !hasQueryParens ? cleanAncEn : '',
                    ...(!hasQueryParens ? ancParens : []),
                    ...aliasEnCands,
                    cleanModEn,
                    !hasQueryParens ? modCityPart : '',
                  ].filter(Boolean);
            if (mode === 'strict') {
              const qStrippedApos = normApos(qStripped);
              hit = candidates.some(
                (c) =>
                  normApos(c) === qApos ||
                  (allowStrip &&
                    !hasQueryParens &&
                    qStrippedApos.length >= 2 &&
                    normApos(c) === qStrippedApos)
              );
            } else if (isFolded) {
              hit =
                qFold.length >= 2 &&
                candidates.some(
                  (c) =>
                    normSpace(c) === qNorm ||
                    foldAscii(c) === qFold ||
                    (allowStrip &&
                      !hasQueryParens &&
                      qStrippedFold.length >= 2 &&
                      (normSpace(c) === qStrippedNorm || foldAscii(c) === qStrippedFold))
                );
            } else {
              hit = candidates.some(
                (c) =>
                  c.includes(q) ||
                  (!hasQueryParens && qStripped.length >= 3 && c.includes(qStripped)) ||
                  (qFold.length >= 4 && foldAscii(c).includes(qFold))
              );
            }
          }
          if (!hit) return null;
          return {
            kind: 'city',
            name: this._settlementAncient(s, yr),
            modern: s.modern || '',
            lng: s.coord[0],
            lat: s.coord[1],
            coord: s.coord,
            zoom: s.tier === 2 ? 2.6 : 2.3,
          };
        };

        // 2a. Target dynasty settlements first (preserves era-specific homonyms like 战国/西汉 江州=重庆)
        // Prefer settlements active at `yr` (appear/vanish) before inactive era entries.
        const isActiveAtYr = (s) =>
          (s.appear === undefined || yr >= s.appear) &&
          (s.vanish === undefined || yr < s.vanish);
        const targetSettles = targetDyn.settlements || [];
        const activeTargetSettles = targetSettles.filter(isActiveAtYr);
        const inactiveTargetSettles = targetSettles.filter((s) => !isActiveAtYr(s));
        const stripModes = isExact ? [false, true] : [true];
        for (const allowStrip of stripModes) {
          for (const s of activeTargetSettles) {
            const res = matchSettlement(s, allowStrip);
            if (res) return res;
          }
          for (const s of inactiveTargetSettles) {
            const res = matchSettlement(s, allowStrip);
            if (res) return res;
          }
        }

        // 2b. On exact pass, check Poetic & Historical Gazetteer before out-of-era settlements
        // so Tang/Song 江州 (江西九江) is not hijacked by Warring States 江州（巴）(重庆)
        const matchGazetteer = () => {
          for (const g of HistoricalAtlasController.PLACE_GAZETTEER) {
            const rawList = [g.name, ...(g.aliases || [])].filter(Boolean);
            const zhNames = rawList.map((s) => s.toLowerCase());
            let matched = false;
            if (!isAsciiQuery) {
              matched = isExact
                ? zhNames.some(
                    (n) =>
                      n === q ||
                      (!hasQueryParens && stripParens(n) === q) ||
                      (allowGazStrip && !hasQueryParens && stripParens(n) === qStripped)
                  )
                : zhNames.some(
                    (n) =>
                      n.includes(q) ||
                      (!hasQueryParens && qStripped.length >= 2 && n.includes(qStripped))
                  );
            } else {
              const enNames = [];
              for (const rawItem of rawList) {
                const tr = this._enDict(rawItem).toLowerCase();
                if (tr && !/[\u4e00-\u9fa5]/.test(tr)) {
                  enNames.push(
                    tr,
                    !hasQueryParens ? stripParens(tr) : '',
                    ...(!hasQueryParens && mode !== 'strict' ? nonProvParens(tr) : [])
                  );
                }
              }
              const allEn = [...enNames, ...(g.asciiAliases || [])].filter(Boolean);
              if (mode === 'strict') {
                const qStrippedApos = normApos(qStripped);
                matched = allEn.some(
                  (n) =>
                    normApos(n) === qApos ||
                    (!hasQueryParens && qStrippedApos.length >= 3 && normApos(n) === qStrippedApos)
                );
              } else if (isFolded) {
                matched =
                  qFold.length >= 3 &&
                  allEn.some(
                    (n) =>
                      normSpace(n) === qNorm ||
                      foldAscii(n) === qFold ||
                      (!hasQueryParens &&
                        qStrippedFold.length >= 3 &&
                        (normSpace(n) === qStrippedNorm || foldAscii(n) === qStrippedFold))
                  );
              } else {
                matched = allEn.some(
                  (n) =>
                    n.includes(q) ||
                    (!hasQueryParens && qStripped.length >= 3 && n.includes(qStripped)) ||
                    (qFold.length >= 4 && foldAscii(n).includes(qFold))
                );
              }
            }
            if (matched) {
              return {
                kind: 'gazetteer',
                name: g.name,
                modern: g.modern || '',
                lng: g.coord[0],
                lat: g.coord[1],
                coord: g.coord,
                zoom: g.zoom || 2.6,
              };
            }
          }
          return null;
        };

        if (isExact) {
          const gazHit = matchGazetteer();
          if (gazHit) return gazHit;
        }

        // 2c. Remaining dynasties' settlements
        for (const allowStrip of stripModes) {
          for (const d of orderedDynasties.slice(1)) {
            for (const s of d.settlements || []) {
              const res = matchSettlement(s, allowStrip);
              if (res) return res;
            }
          }
        }

        // 3. Poetic & Historical Gazetteer (substring pass)
        if (!isExact) {
          const gazHit = matchGazetteer();
          if (gazHit) return gazHit;
        }
        return null;
      };

      const allSnapKeys = [
        targetSnapKey,
        ...Object.keys(this.snapshots).filter((k) => k !== 'neighbors' && k !== targetSnapKey),
      ];
      const matchAdminSnapshot = (exact, strictTitleOnly = false) => {
        for (const sk of allSnapKeys) {
          const snap = this.snapshots[sk];
          if (!snap) continue;
          for (const item of [...(snap.prefectures || []), ...(snap.regions || [])]) {
            if (!item.title || !item.anchor) continue;
            const t = item.title.toLowerCase();
            const tEn = isAsciiQuery ? this._enDict(item.title).toLowerCase() : '';
            const tEnStripped = tEn
              .replace(
                /\s+(?:province|prefecture|commandery|circuit|region|protectorate|fu|zhou|jun|dao|lu)$/i,
                ''
              )
              .trim();
            const isPref = (snap.prefectures || []).includes(item);
            const zhMatch = exact
              ? strictTitleOnly
                ? t === q
                : t === q || t === qStripped
              : t.includes(q) || t.includes(qStripped);
            const enMatch =
              isAsciiQuery &&
              tEn &&
              (exact
                ? tEn === q ||
                  foldAscii(tEn) === qFold ||
                  (!strictTitleOnly &&
                    (tEnStripped === qStripped ||
                      (qStrippedFold.length >= 3 && foldAscii(tEnStripped) === qStrippedFold)))
                : tEn.includes(q) ||
                  (qFold.length >= 4 && foldAscii(tEn).includes(qFold)));
            if (zhMatch || enMatch) {
              return {
                kind: isPref ? 'prefecture' : 'region',
                name: item.title,
                modern: '',
                lng: item.anchor[0],
                lat: item.anchor[1],
                coord: item.anchor,
                zoom: isPref ? 2.4 : 2.0,
              };
            }
          }
        }
        return null;
      };
      const matchProvince = (exact) => {
        for (const prov of this.provinces || []) {
          if (!prov.hub || String(prov.code).includes('_JD')) continue;
          const pt = prov.title.toLowerCase();
          const ptShort = prov.title
            .replace(/(?:省|市|壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区)$/, '')
            .toLowerCase();
          const ptEn = isAsciiQuery
            ? (this._enDict(prov.title) || this._enDict(ptShort) || '').toLowerCase()
            : '';
          const zhMatch = exact
            ? pt === q || ptShort === q
            : pt === q || pt.includes(q) || pt.includes(qStripped);
          const enMatch =
            isAsciiQuery &&
            ptEn &&
            (exact
              ? ptEn === q ||
                ptEn === qStripped ||
                foldAscii(ptEn) === qFold ||
                (qStrippedFold.length >= 2 && foldAscii(ptEn) === qStrippedFold)
              : ptEn === q ||
                ptEn === qStripped ||
                foldAscii(ptEn) === qFold ||
                foldAscii(ptEn) === qStrippedFold ||
                ptEn.includes(qStripped));
          if (zhMatch || enMatch) {
            return {
              kind: 'province',
              name: prov.title,
              modern: prov.title,
              lng: prov.hub[0],
              lat: prov.hub[1],
              coord: prov.hub,
              zoom: 2.0,
            };
          }
        }
        return null;
      };

      const hasAdminSuffix = /(?:省|道|路|郡|府|州|自治区|特别行政区)$/.test(raw);
      // Pass 1A ('strict') & 1B ('folded') across passes/settlements/gazetteer.
      // When query has an explicit macro-admin suffix (e.g. 河东道/雁门郡/海南省), avoid stripping it in gazetteer before checking exact prefectures/regions/provinces.
      for (const mode of exactModes) {
        const hit = runCorePass(mode, !hasAdminSuffix);
        if (hit) return hit;
      }
      // Exact Prefecture/Macro-Region & Modern Province checks before any substring fallback.
      const exactAdminHit = matchAdminSnapshot(true, true) || matchAdminSnapshot(true, false);
      if (exactAdminHit) return exactAdminHit;
      const exactProvHit = matchProvince(true);
      if (exactProvHit) return exactProvHit;
      if (hasAdminSuffix) {
        for (const mode of exactModes) {
          const hit = runCorePass(mode, true);
          if (hit) return hit;
        }
      }
      // Pass 2: Substring fallback across passes/settlements/gazetteer
      const subHit = runCorePass('substring', true);
      if (subHit) return subHit;

      // 3. Curated Historical Journey stops
      for (const j of HistoricalAtlasController.HISTORICAL_JOURNEYS) {
        for (const st of j.stops || []) {
          const anc = (st.ancientZh || '').toLowerCase();
          const mod = (st.modernZh || '').toLowerCase();
          const stAliases = (st.aliases || []).map((a) => String(a || '').toLowerCase());
          const ancEn = (st.ancientEn || '').toLowerCase();
          const modEn = (st.modernEn || '').toLowerCase();
          const zhHit =
            anc === q ||
            mod === q ||
            stAliases.includes(q) ||
            anc.includes(q) ||
            mod.includes(q) ||
            stAliases.some((a) => a.includes(q));
          const enHit =
            isAsciiQuery &&
            (ancEn === q ||
              modEn === q ||
              foldAscii(ancEn) === qFold ||
              foldAscii(stripParens(ancEn)) === qFold ||
              ancEn.includes(q) ||
              modEn.includes(q));
          if (zhHit || enHit) {
            return {
              kind: 'journey_stop',
              name: st.ancientZh,
              modern: st.modernZh || '',
              lng: st.coord[0],
              lat: st.coord[1],
              coord: st.coord,
              zoom: 2.5,
            };
          }
        }
      }

      // 4. Milestones & Landmark Events (exact site match first so compound sites do not hijack single sites)
      for (const exactSite of [true, false]) {
        for (const d of orderedDynasties) {
          for (const m of d.milestones || []) {
            if (!m.coord) continue;
            const site = (m.site || '').toLowerCase();
            const head = (m.headline || '').toLowerCase();
            const enPair =
              this.enLocale &&
              this.enLocale.milestones &&
              this.enLocale.milestones[`${d.key}:${m.year}`];
            const headEn = (
              m.headlineEn ||
              (Array.isArray(enPair) ? enPair[0] : enPair) ||
              ''
            ).toLowerCase();
            const siteEn = (
              m.siteEn ||
              (Array.isArray(enPair) ? enPair[1] : '') ||
              (m.site ? this._enDict(m.site) : '')
            ).toLowerCase();
            const zhHit = exactSite
              ? Boolean(site && (site === q || stripParens(site) === q))
              : (site && (site.includes(q) || q.includes(site))) || head.includes(q);
            const enHit =
              isAsciiQuery &&
              (exactSite
                ? Boolean(siteEn && (siteEn === q || foldAscii(siteEn) === qFold))
                : (siteEn &&
                    (siteEn.includes(q) ||
                      (qFold.length >= 4 && foldAscii(siteEn).includes(qFold)))) ||
                  (headEn && headEn.includes(q)));
            if (zhHit || enHit) {
              return {
                kind: 'event_site',
                name: m.site || raw,
                modern: '',
                lng: m.coord[0],
                lat: m.coord[1],
                coord: m.coord,
                zoom: 2.5,
              };
            }
          }
        }
        for (const lm of HistoricalAtlasController.PLACE_LANDMARK_EVENTS) {
          if (!lm.coord) continue;
          const site = (lm.site || '').toLowerCase();
          const zh = (lm.zh || '').toLowerCase();
          const siteEn = (lm.siteEn || '').toLowerCase();
          const en = (lm.en || '').toLowerCase();
          const zhHit = exactSite
            ? Boolean(site && (site === q || stripParens(site) === q))
            : (site && (site.includes(q) || q.includes(site))) || zh.includes(q);
          const enHit =
            isAsciiQuery &&
            (exactSite
              ? Boolean(siteEn && (siteEn === q || foldAscii(siteEn) === qFold))
              : (siteEn &&
                  (siteEn.includes(q) ||
                    (qFold.length >= 4 && foldAscii(siteEn).includes(qFold)))) ||
                (en && en.includes(q)));
          if (zhHit || enHit) {
            return {
              kind: 'event_site',
              name: lm.site || raw,
              modern: '',
              lng: lm.coord[0],
              lat: lm.coord[1],
              coord: lm.coord,
              zoom: 2.5,
            };
          }
        }
      }

      // 5. Prefectures & Macro Regions substring fallback across snapshots
      const subAdminHit = matchAdminSnapshot(false, false);
      if (subAdminHit) return subAdminHit;

      // 6. Modern Provinces substring fallback
      const subProvHit = matchProvince(false);
      if (subProvHit) return subProvHit;

      // Fallback syntax like "古名(今名)" or "古名/今名" if full string did not match
      if (/[（()/]/.test(raw)) {
        const subParts = raw
          .split(/[（()/）]/)
          .map((s) => s.trim())
          .filter(Boolean);
        if (subParts.length > 1) {
          for (const sp of subParts) {
            const hit = this.resolvePlace(sp, yr);
            if (hit) return hit;
          }
        }
      }

      return null;
    }

    _inspectCoord(cLng, cLat, d, snap, year = this.year) {
      if (typeof this._resolveEraPlaceAt !== 'function') {
        return {
          polity: null,
          regions: [],
          prefectures: [],
          modernProvince: null,
          nearestCity: null,
        };
      }
      const isEn = this.locale === 'en';
      const eraHit = this._resolveEraPlaceAt(cLng, cLat, d, snap, undefined, undefined, year);
      const modernProvince = eraHit.modernLoc.inModernChina
        ? isEn
          ? this.trTerm(eraHit.modernLoc.modernTitle)
          : this._zh(eraHit.modernLoc.modernTitle)
        : null;
      const rawNearAncient =
        eraHit.near && eraHit.near.s ? this._settlementAncient(eraHit.near.s, year) : '';
      const isCapAtYear =
        eraHit.near && eraHit.near.s ? this._isSettlementCapital(eraHit.near.s, year) : false;
      const nearestCity = eraHit.near
        ? {
            ancient: isEn ? this.trTerm(rawNearAncient) : this._zh(rawNearAncient),
            modern: isEn
              ? this.trModernCity(eraHit.near.s.modern || '')
              : this._zh(eraHit.near.s.modern || ''),
            distanceKm: Math.round(eraHit.near.km),
            ...(isCapAtYear ? { isCapital: true } : {}),
            ...(eraHit.near.s.remark
              ? { remark: isEn ? this.trTerm(eraHit.near.s.remark) : this._zh(eraHit.near.s.remark) }
              : {}),
          }
        : null;
      const fmt = (item) => {
        if (isEn) {
          const isEmigre = item.category === '侨州' || item.category === '侨郡';
          return this.trTerm(item.title) + (isEmigre ? ' (Emigre)' : '');
        }
        return this._zh(
          item.title +
            (item.category && !item.title.endsWith(item.category) ? `(${item.category})` : '')
        );
      };
      const regions =
        d && d.key === 'prc'
          ? modernProvince
            ? [modernProvince]
            : []
          : Array.from(new Set(eraHit.regionObjs.map(fmt)));
      const rawProvTitle = eraHit.modernLoc.inModernChina ? eraHit.modernLoc.modernTitle : null;
      const prefectures =
        d && d.key === 'prc'
          ? rawProvTitle &&
            nearestCity &&
            nearestCity.distanceKm <= 25 &&
            rawNearAncient &&
            !rawProvTitle.startsWith(rawNearAncient)
            ? [nearestCity.ancient]
            : []
          : Array.from(new Set(eraHit.prefObjs.map(fmt)));
      const closestOverall = this._findNearestSettlement(
        this._getCanonicalPlaces(),
        cLng,
        cLat,
        160
      );
      const matchedPassHit = this._findNearbyPass(cLng, cLat, 30, year);
      const matchedPass =
        matchedPassHit && !(closestOverall && closestOverall.km < matchedPassHit.km)
          ? matchedPassHit.pass
          : null;
      const identityModern = this._resolveModernIdentity(
        cLng,
        cLat,
        '',
        eraHit.modernLoc.modernTitle,
        closestOverall
      );
      const matchedPassLoc = matchedPass
        ? matchedPassHit.loc || this._passLocation(matchedPass, year)
        : null;
      const rawLore = this._resolvePlaceLoreBanner(
        cLng,
        cLat,
        matchedPass,
        identityModern,
        null,
        year,
        matchedPassLoc
      );
      const lore =
        rawLore && this.locale === 'zh-tw'
          ? {
              ...rawLore,
              badge: this._zh(rawLore.badge),
              tag: this._zh(rawLore.tag),
              desc: this._zh(rawLore.desc),
            }
          : rawLore;
      return {
        polity: eraHit.polity ? (isEn ? this.trTerm(eraHit.polity) : this._zh(eraHit.polity)) : null,
        regions,
        prefectures,
        modernProvince,
        nearestCity,
        ...(lore ? { lore } : {}),
      };
    }

    _drawCustomRouteOverlay(stops) {
      if (!this.grpJourney || !Array.isArray(stops) || stops.length < 2) return null;
      this.grpJourney.innerHTML = '';
      const palette = HistoricalAtlasController.PERSON_TRACK_PALETTE;
      const trackIds = Array.from(new Set(stops.map((s) => s.trackIdx || 0)));
      const isMultiTrack = trackIds.length > 1;

      const colorOfTrack = (trackIdx) => {
        const tPos = trackIds.indexOf(trackIdx || 0);
        return isMultiTrack ? palette[(tPos >= 0 ? tPos : 0) % palette.length] : '#9e2a2b';
      };

      if (isMultiTrack) {
        for (let i = 0; i < stops.length; i++) {
          delete stops[i].convergence;
        }
        for (let i = 0; i < stops.length; i++) {
          const peerList = [];
          for (let j = 0; j < stops.length; j++) {
            if (i === j || (stops[i].trackIdx || 0) === (stops[j].trackIdx || 0)) continue;
            const km = this.projector.greatCircleKm(stops[i].coord, stops[j].coord);
            if (km <= 45) {
              peerList.push({
                peerIdx: j,
                peerColor: colorOfTrack(stops[j].trackIdx),
                km,
              });
            }
          }
          if (peerList.length) {
            stops[i].convergence = {
              peerIdx: peerList[0].peerIdx,
              peerColor: peerList[0].peerColor,
              km: peerList[0].km,
              peers: peerList,
            };
          }
        }
      }

      for (let tPos = 0; tPos < trackIds.length; tPos++) {
        const tId = trackIds[tPos];
        const routeColor = isMultiTrack ? palette[tPos % palette.length] : '#9e2a2b';
        const segments = [];
        for (let i = 0; i < stops.length - 1; i++) {
          if ((stops[i].trackIdx || 0) !== tId || (stops[i + 1].trackIdx || 0) !== tId) continue;
          const segInfo = this._buildJourneySegmentInfo(stops[i].coord, stops[i + 1].coord);
          if (segInfo) segments.push({ ...segInfo, toIdx: i + 1 });
        }
        const curStop = this.customRouteStopIdx >= 0 ? stops[this.customRouteStopIdx] : null;
        const trCurIdx =
          curStop && (curStop.trackIdx || 0) === tId ? this.customRouteStopIdx : -1;
        this._renderCartographicTrajectory(segments, trCurIdx, routeColor);
      }

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      let prevSx = null;
      let prevSy = null;
      let prevBelow = false;

      const isMultiYear = new Set(stops.map((s) => s.year)).size > 1;
      const screenCoords = stops.map((st) => this.projector.toScreen(st.lng, st.lat));
      const renderedStopIdxs = new Set();
      stops.forEach((st, idx) => {
        const [sx, sy] = screenCoords[idx];
        if (sx < minX) minX = sx;
        if (sx > maxX) maxX = sx;
        if (sy < minY) minY = sy;
        if (sy > maxY) maxY = sy;

        if (renderedStopIdxs.has(idx)) return;
        const coLocatedPeers =
          isMultiTrack && st.convergence && Array.isArray(st.convergence.peers)
            ? st.convergence.peers.filter(
                (p) =>
                  !renderedStopIdxs.has(p.peerIdx) &&
                  screenCoords[p.peerIdx] &&
                  Math.hypot(sx - screenCoords[p.peerIdx][0], sy - screenCoords[p.peerIdx][1]) < 18
              )
            : [];
        const isCoLocatedPeer = coLocatedPeers.length > 0;
        renderedStopIdxs.add(idx);
        const coLocatedPeerIdxs = coLocatedPeers.map((p) => {
          renderedStopIdxs.add(p.peerIdx);
          return p.peerIdx;
        });

        const routeColor = colorOfTrack(st.trackIdx);
        const isTrackEnd =
          idx === 0 ||
          idx === stops.length - 1 ||
          (stops[idx - 1] && (stops[idx - 1].trackIdx || 0) !== (st.trackIdx || 0)) ||
          (stops[idx + 1] && (stops[idx + 1].trackIdx || 0) !== (st.trackIdx || 0));
        const isHighlighted =
          this.customRouteStopIdx >= 0
            ? idx === this.customRouteStopIdx || coLocatedPeerIdxs.includes(this.customRouteStopIdx)
            : isTrackEnd || Boolean(st.convergence);
        const convCls = isCoLocatedPeer ? ' is-intersect' : '';
        const g = this._svgNode(
          'g',
          {
            class: `journey-node ${isHighlighted ? 'is-current' : 'is-passed'}${convCls}`,
            'data-x': sx.toFixed(1),
            'data-y': sy.toFixed(1),
            'data-stop-idx': String(idx),
          },
          this.grpJourney
        );
        g.style.color = routeColor;

        if (isCoLocatedPeer) {
          const members = [
            { color: routeColor, num: String(st.trackStepNum || idx + 1) },
            ...coLocatedPeers.map((p) => {
              const peerStop = stops[p.peerIdx];
              return {
                color: p.peerColor || '#1d5a7b',
                num: String((peerStop && peerStop.trackStepNum) || p.peerIdx + 1),
              };
            }),
          ];
          const spacing = 10.4;
          const pillW = Number((14.6 + (members.length - 1) * spacing).toFixed(1));
          const pillX = Number((-pillW * 0.5).toFixed(1));
          if (isHighlighted) {
            const pulseW = Number((pillW + 6).toFixed(1));
            const pulseX = Number((-pulseW * 0.5).toFixed(1));
            this._svgNode(
              'rect',
              {
                class: 'jn-pulse jn-pulse-pill',
                x: String(pulseX),
                y: '-10.5',
                width: String(pulseW),
                height: '21',
                rx: '10.5',
              },
              g
            );
          }
          this._svgNode(
            'rect',
            {
              class: 'jn-meet-pill',
              x: String(pillX),
              y: '-7.6',
              width: String(pillW),
              height: '15.2',
              rx: '7.6',
            },
            g
          );
          const startX = -((members.length - 1) * spacing) * 0.5;
          members.forEach((mem, mIdx) => {
            const cx = String(Number((startX + mIdx * spacing).toFixed(1)));
            this._svgNode('circle', { class: 'jn-meet-dot', cx, cy: '0', r: '5.5', fill: mem.color }, g);
            const tNode = this._svgNode('text', { class: 'jn-num', x: cx, y: '0.5' }, g);
            tNode.textContent = mem.num;
          });
        } else {
          if (isHighlighted) {
            this._svgNode('circle', { class: 'jn-pulse', r: 11.2 }, g);
          }
          this._svgNode('circle', { class: 'jn-disc', r: isHighlighted ? 7.8 : 6.6 }, g);
          const numTxt = this._svgNode('text', { class: 'jn-num', y: '0.5' }, g);
          numTxt.textContent = String(isMultiTrack && st.trackStepNum ? st.trackStepNum : idx + 1);
        }

        let below = false;
        let nearestDist = Infinity;
        let nearestDy = 0;
        for (let k = 0; k < stops.length; k++) {
          if (k === idx || coLocatedPeerIdxs.includes(k)) continue;
          const [ksx, ksy] = screenCoords[k];
          const d = Math.hypot(sx - ksx, sy - ksy);
          if (d < nearestDist) {
            nearestDist = d;
            nearestDy = sy - ksy;
          }
        }
        if (nearestDist < 65) {
          below = nearestDy >= 0;
        } else if (prevSx !== null && Math.hypot(sx - prevSx, sy - prevSy) < 90) {
          below = !prevBelow;
        }
        prevSx = sx;
        prevSy = sy;
        prevBelow = below;

        const lblY = below ? '19.5' : isCoLocatedPeer ? '-11.8' : '-11';
        const lblTxt = this._svgNode(
          'text',
          { class: `jn-label${isCoLocatedPeer ? ' is-intersect-label' : ''}`, x: '0', y: lblY },
          g
        );
        const rawLbl = st.query || st.name;
        const isEn = this.locale === 'en';
        const baseLbl = isEn ? this.trTerm(rawLbl) : this._zh(rawLbl);
        const yrTag =
          st.year < 0 ? (isEn ? `${-st.year} BCE` : `前${-st.year}`) : `${st.year}`;
        lblTxt.textContent =
          isMultiYear && st.year !== undefined ? `${baseLbl} (${yrTag})` : baseLbl;
      });
      this._rescaleSvgTypography();
      return { minX, minY, maxX, maxY };
    }

    _renderCustomRoute(stops, explicitZoom) {
      if (!this.grpJourney || !Array.isArray(stops) || stops.length < 2) return;
      if (this.challenge) {
        this.stopChallenge(true);
        if (this._paneAutoCollapsed && typeof this._syncImmersivePaneState === 'function') {
          this._syncImmersivePaneState();
        }
      }
      if (this.mobileChronicleOpen && this._isMobileViewport()) {
        this.toggleMobileChronicle(false);
      }
      this.closeMilestoneBalloon();
      if (this.activeCorridorFocus && typeof this.clearCorridorFocus === 'function') {
        this.clearCorridorFocus();
      }
      if (this.activeCustomRoute !== stops) {
        this.closeGenealogyCard();
        this.customRouteStopIdx = -1;
      }
      this.activeCustomRoute = stops;
      if (typeof this._syncResetCameraUi === 'function') this._syncResetCameraUi();
      if (this.svg && typeof this.svg.querySelectorAll === 'function') {
        this.svg.querySelectorAll('.cap-breath-ring').forEach((el) => el.remove());
      }

      const bounds = this._drawCustomRouteOverlay(stops);
      if (!bounds) return;
      const { minX, minY, maxX, maxY } = bounds;

      this._renderCustomRouteCard();
      const cx = (minX + maxX) * 0.5;
      const cy = (minY + maxY) * 0.5;
      const aspect = this._getViewportAspect();
      // Embeds keep the place/person card at the top right like desktop, not as a bottom sheet.
      const isDesktop = typeof window === 'undefined' || window.innerWidth > 900 || Boolean(this.embed);
      const hasZoom =
        explicitZoom !== undefined &&
        explicitZoom !== null &&
        explicitZoom !== '' &&
        !Number.isNaN(Number(explicitZoom));
      if (!isDesktop) {
        const visTopFrac = this._getCustomRouteVisibleTopFrac();
        const topPadFrac = 0.06;
        const botPadFrac = 0.05;
        const availFrac = Math.max(0.32, visTopFrac - topPadFrac - botPadFrac);
        const midFrac = topPadFrac + availFrac * 0.5;
        const effAspect = Math.max(0.36, aspect * availFrac);
        const spanW = Math.max(maxX - minX + 140, (maxY - minY + 96) / effAspect) * 1.14;
        const w = hasZoom
          ? 1000 / Math.max(1, Math.min(8, Number(explicitZoom)))
          : Math.max(260, Math.min(1380, spanW));
        const h = w * aspect;
        if (typeof this._cancelCameraAnimation === 'function') this._cancelCameraAnimation();
        this.camera = {
          x: cx - w * 0.5,
          y: cy - h * midFrac,
          w,
          h,
          zoom: 1000 / w,
        };
        this._applyCamera(true);
        return;
      }
      const spanW = Math.max(maxX - minX + 140, (maxY - minY + 130) / aspect) * 1.25;
      const w = hasZoom
        ? 1000 / Math.max(1, Math.min(8, Number(explicitZoom)))
        : Math.max(260, Math.min(920, spanW));
      const h = w * aspect;
      const offsetY = h * 0.05;
      if (typeof this._cancelCameraAnimation === 'function') this._cancelCameraAnimation();
      this.camera = {
        x: Math.max(-140, Math.min(1000 - w + 140, cx - w * 0.5)),
        y: Math.max(-100, Math.min(700 - h + 120, cy - h * 0.5 + offsetY)),
        w,
        h,
        zoom: 1000 / w,
      };
      this._applyCamera(true);
    }

    _inspectPersonSpan(profile) {
      const unknown = String(profile.key || '').startsWith('adhoc_')
        ? 'both' : profile.spanUnknown;
      return [0, 1].map((i) => {
        const year = profile.span && profile.span[i];
        return unknown === 'both' || unknown === (i ? 'death' : 'birth') || !Number.isFinite(year)
          ? null : year;
      });
    }

    inspect({ year, place, lng, lat, zoom, person, stop, journeySources } = {}) {
      const citationsFor = (ev) => {
        const citations = ev.journeySourceKey && journeySources?.get(ev.journeySourceKey);
        return citations?.length
          ? { citations: citations.map((citation) => ({ ...citation })) }
          : {};
      };
      const isEn = this.locale === 'en';
      const personProfiles = person ? this._resolvePersonProfiles(person) : [];
      const personProfile = personProfiles[0] || null;
      const multiState =
        personProfiles.length >= 2 && typeof this._buildPersonTracksAndEvents === 'function'
          ? this._buildPersonTracksAndEvents(personProfiles)
          : null;
      const personEvents = multiState
        ? multiState.events
        : personProfile && typeof this._collectPersonEvents === 'function'
          ? this._collectPersonEvents(personProfile)
          : [];
      const stopIdx =
        stop !== undefined && stop !== null && stop !== '' && Number.isFinite(Number(stop))
          ? Math.trunc(Number(stop)) || 0
          : -1;
      const activePersonEv =
        personEvents.length > 0
          ? stopIdx >= 0 && stopIdx < personEvents.length
            ? personEvents[stopIdx]
            : (multiState && personEvents.find((e) => e.isSharedEncounter)) || personEvents[0]
          : null;
      const personPayload =
        multiState && personEvents.length > 0
          ? {
              key: multiState.profiles.map((p) => p.key).join(','),
              zh: multiState.profiles.map((p) => this._zh(p.zh)).join(' × '),
              en: multiState.profiles.map((p) => p.en).join(' × '),
              isMulti: true,
              profiles: multiState.profiles.map((p) => ({
                key: p.key,
                zh: this._zh(p.zh),
                en: p.en,
                span: this._inspectPersonSpan(p),
              })),
              stop: stopIdx,
              totalEvents: personEvents.length,
              sameTimeCount: multiState.sameTimeCount,
              encounters: multiState.intersectPlaces.map((ev) => ({
                index: ev.globalIdx,
                year: ev.year,
                dynasty: isEn ? this.dynastyName(ev.dynasty) : this._zh(ev.dynasty.title),
                site: isEn ? ev.siteEn || this.trTerm(ev.siteZh) : this._zh(ev.siteZh),
                modern: isEn
                  ? ev.modernEn || this.trModernCity(ev.modernZh || '')
                  : this._zh(ev.modernZh || ''),
                coord: ev.coord,
                participants: (ev.participants || []).map((pt) =>
                  isEn ? pt.personEn : this._zh(pt.personZh)
                ),
                text:
                  Array.isArray(ev.distinctNotes) && ev.distinctNotes.length > 1
                    ? ev.distinctNotes.map((pt) => ({
                        person: isEn ? pt.personEn : this._zh(pt.personZh),
                        text: isEn ? pt.textEn : this._zh(pt.textZh),
                      }))
                    : isEn
                      ? ev.textEn
                      : this._zh(ev.textZh),
              })),
              events: personEvents.map((ev, i) => ({
                index: i,
                year: ev.year,
                dynasty: isEn ? this.dynastyName(ev.dynasty) : this._zh(ev.dynasty.title),
                site: isEn ? ev.siteEn || this.trTerm(ev.siteZh) : this._zh(ev.siteZh),
                modern: isEn
                  ? ev.modernEn || this.trModernCity(ev.modernZh || '')
                  : this._zh(ev.modernZh || ''),
                coord: ev.coord,
                isSharedEncounter: Boolean(ev.isSharedEncounter),
                person: ev.isSharedEncounter
                  ? (ev.participants || [])
                      .map((pt) => (isEn ? pt.personEn : this._zh(pt.personZh)))
                      .join(' × ')
                  : isEn
                    ? ev.personEn
                    : this._zh(ev.personZh),
                text: isEn ? ev.textEn : this._zh(ev.textZh),
                ...citationsFor(ev),
                ...(ev.quoteZh || ev.quoteEn
                  ? { quote: isEn ? ev.quoteEn || ev.quoteZh : this._zh(ev.quoteZh || ev.quoteEn) }
                  : {}),
              })),
            }
          : personProfile && personEvents.length > 0
            ? {
                key: personProfile.key,
                zh: this._zh(personProfile.zh),
                en: personProfile.en,
                courtesyZh: this._zh(personProfile.courtesyZh || ''),
                courtesyEn: personProfile.courtesyEn || '',
                span: this._inspectPersonSpan(personProfile),
                stop: stopIdx,
                totalEvents: personEvents.length,
                events: personEvents.map((ev, i) => ({
                  index: i,
                  year: ev.year,
                  dynasty: isEn ? this.dynastyName(ev.dynasty) : this._zh(ev.dynasty.title),
                  site: isEn ? ev.siteEn || this.trTerm(ev.siteZh) : this._zh(ev.siteZh),
                  modern: isEn
                    ? ev.modernEn || this.trModernCity(ev.modernZh || '')
                    : this._zh(ev.modernZh || ''),
                  coord: ev.coord,
                  text: isEn ? ev.textEn : this._zh(ev.textZh),
                  ...citationsFor(ev),
                  ...(ev.quoteZh || ev.quoteEn
                    ? { quote: isEn ? ev.quoteEn || ev.quoteZh : this._zh(ev.quoteZh || ev.quoteEn) }
                    : {}),
                })),
              }
            : null;

      const yearList = this._parseYearList(year);
      const yr = yearList.length
        ? yearList[0]
        : activePersonEv
          ? this._clampYearToDynasty(activePersonEv.dynasty, activePersonEv.year)
          : this.year;
      const dIdx = this._findDynastyIndex(yr);
      const d = this.dynasties[dIdx] || this.dynasties[0];
      const snapKey = this._resolveSnapKey(d, yr);
      const snap = this.snapshots[snapKey] || { polities: [], regions: [], prefectures: [] };

      const placeTokens = this._parsePlaceTokens(place, year);
      let partialRouteHit = null;
      if (placeTokens.length >= 2) {
        const route = [];
        let totalKm = 0;
        const isMultiTrack = placeTokens.some((t) => (t.trackIdx || 0) > 0);
        const trackCounters = {};
        for (let i = 0; i < placeTokens.length; i++) {
          const tok = placeTokens[i];
          const r = this.resolvePlace(tok.place, tok.year);
          if (!r) continue;
          const sdIdx = this._findDynastyIndex(tok.year);
          const sd = this.dynasties[sdIdx] || d;
          const sSnapKey = this._resolveSnapKey(sd, tok.year);
          const sSnap = this.snapshots[sSnapKey] || snap;
          const info = this._inspectCoord(r.lng, r.lat, sd, sSnap, tok.year);
          const prev = route.length ? route[route.length - 1] : null;
          const tId = tok.trackIdx || 0;
          const prevTrackId = prev && prev.trackIdx !== undefined ? prev.trackIdx : 0;
          const segKm =
            prev && prevTrackId === tId
              ? Math.round(this.projector.greatCircleKm(prev.coord, [r.lng, r.lat]))
              : 0;
          totalKm += segKm;
          trackCounters[tId] = (trackCounters[tId] || 0) + 1;
          const cleanPlace = /[<>]/.test(String(tok.place || '')) ? r.name : tok.place;
          route.push({
            step: route.length + 1,
            ...(isMultiTrack ? { trackIdx: tId, trackStep: trackCounters[tId] } : {}),
            year: tok.year,
            era: this.formatEraLabel(tok.year, sd, [r.lng, r.lat]),
            dynasty: isEn ? this.dynastyName(sd) : this._zh(sd.title),
            place: cleanPlace,
            resolvedName: isEn ? this.trTerm(r.name) : this._zh(r.name),
            modern: isEn ? this.trModernCity(r.modern || '') : this._zh(r.modern || ''),
            coord: [Number(r.lng.toFixed(4)), Number(r.lat.toFixed(4))],
            distanceFromPrevKm: segKm,
            ...info,
          });
        }
        if (route.length >= 2) {
          const first = route[0];
          const firstDyn = this.dynasties[this._findDynastyIndex(first.year)] || d;
          const isMultiYear = new Set(route.map((s) => s.year)).size > 1;
          const formattedPlace = isMultiTrack
            ? Object.values(
                route.reduce((acc, s) => {
                  const k = s.trackIdx || 0;
                  if (!acc[k]) acc[k] = [];
                  acc[k].push(s.place);
                  return acc;
                }, {})
              )
                .map((arr) => arr.join(','))
                .join(';')
            : route.map((s) => s.place).join(',');
          const params = new URLSearchParams();
          params.set('year', isMultiYear ? route.map((s) => s.year).join(',') : String(first.year));
          params.set('place', formattedPlace);
          if (isEn) params.set('lang', 'en');
          else if (this.locale === 'zh-tw') params.set('lang', 'zh-tw');
          const basePath =
            typeof location !== 'undefined' ? `${location.origin}${location.pathname}` : '';
          return {
            year: first.year,
            years: route.map((s) => s.year),
            era: this.formatEraLabel(first.year, firstDyn, first.coord),
            dynasty: {
              key: firstDyn.key,
              title: isEn ? this.dynastyName(firstDyn) : this._zh(firstDyn.title),
              seat: isEn ? this.dynastySeat(firstDyn) : this._zh(firstDyn.seat),
              span: [firstDyn.fromYear, firstDyn.toYear],
            },
            place: formattedPlace,
            coord: first.coord,
            zoom: Number(this.camera.zoom.toFixed(2)),
            polity: first.polity,
            regions: first.regions,
            prefectures: first.prefectures,
            modernProvince: first.modernProvince,
            nearestCity: first.nearestCity,
            lore: first.lore,
            route,
            routeDistanceKm: totalKm,
            url: `${basePath}?${params.toString()}`,
          };
        }
        if (route.length === 1) partialRouteHit = route[0];
      }

      const singlePlace = partialRouteHit
        ? partialRouteHit.place
        : placeTokens.length === 1
          ? placeTokens[0].place
          : place;
      const singleYear = partialRouteHit
        ? partialRouteHit.year
        : placeTokens.length === 1
          ? placeTokens[0].year
          : yr;
      const singleDyn = this.dynasties[this._findDynastyIndex(singleYear)] || d;
      const singleSnapKey = this._resolveSnapKey(singleDyn, singleYear);
      const singleSnap = this.snapshots[singleSnapKey] || snap;
      const isFiniteCoordVal = (v) =>
        v !== undefined && v !== null && String(v).trim() !== '' && Number.isFinite(Number(v));
      const hasExplicitCoord =
        isFiniteCoordVal(lng) &&
        isFiniteCoordVal(lat) &&
        Number(lng) >= -180 &&
        Number(lng) <= 180 &&
        Number(lat) >= -85 &&
        Number(lat) <= 85;
      const resolved = !hasExplicitCoord && singlePlace ? this.resolvePlace(singlePlace, singleYear) : null;
      const cLng = hasExplicitCoord
        ? Number(lng)
        : resolved
          ? resolved.lng
          : activePersonEv && activePersonEv.coord
            ? activePersonEv.coord[0]
            : null;
      const cLat = hasExplicitCoord
        ? Number(lat)
        : resolved
          ? resolved.lat
          : activePersonEv && activePersonEv.coord
            ? activePersonEv.coord[1]
            : null;
      const hasCoord = cLng !== null && cLat !== null;

      const info = hasCoord
        ? this._inspectCoord(cLng, cLat, singleDyn, singleSnap, singleYear)
        : {
            polity: null,
            regions: [],
            prefectures: [],
            modernProvince: null,
            nearestCity: null,
            lore: null,
          };

      const targetZoom = Math.max(
        1,
        Math.min(8, Number(zoom) || (resolved && resolved.zoom) || (hasCoord ? 2.5 : this.camera.zoom))
      );
      const rawPlaceStr = singlePlace ? String(singlePlace).trim() : '';
      const placeLabel =
        rawPlaceStr && !/[<>]/.test(rawPlaceStr)
          ? rawPlaceStr
          : resolved
            ? resolved.name
            : rawPlaceStr.replace(/[<>]/g, '').trim();
      const params = new URLSearchParams();
      if (year !== undefined && year !== null && year !== '') {
        params.set('year', String(singleYear));
      } else if (!personPayload) {
        params.set('year', String(singleYear));
      }
      if (personPayload) {
        const isStoryParam = Boolean(personProfile && personProfile.isStory && !multiState);
        params.set(isStoryParam ? 'event' : 'person', personPayload.key);
        if (stopIdx >= 0) params.set('stop', String(stopIdx));
      }
      if (placeLabel) params.set('place', placeLabel);
      if (hasExplicitCoord) {
        params.set('lng', Number(cLng).toFixed(2));
        params.set('lat', Number(cLat).toFixed(2));
      }
      if (zoom !== undefined) {
        params.set('zoom', Number(targetZoom.toFixed(2)));
      }
      if (isEn) params.set('lang', 'en');
      else if (this.locale === 'zh-tw') params.set('lang', 'zh-tw');
      const basePath =
        typeof location !== 'undefined' ? `${location.origin}${location.pathname}` : '';

      return {
        year: singleYear,
        era: this.formatEraLabel(singleYear, singleDyn, hasCoord ? [cLng, cLat] : null),
        dynasty: {
          key: singleDyn.key,
          title: isEn ? this.dynastyName(singleDyn) : this._zh(singleDyn.title),
          seat: isEn ? this.dynastySeat(singleDyn) : this._zh(singleDyn.seat),
          span: [singleDyn.fromYear, singleDyn.toYear],
        },
        place: placeLabel || null,
        resolvedName: resolved
          ? isEn
            ? this.trTerm(resolved.name)
            : this._zh(resolved.name)
          : activePersonEv
            ? isEn
              ? activePersonEv.siteEn || this.trTerm(activePersonEv.siteZh)
              : this._zh(activePersonEv.siteZh)
            : null,
        modern: resolved
          ? isEn
            ? this.trModernCity(resolved.modern || '')
            : this._zh(resolved.modern || '')
          : activePersonEv
            ? isEn
              ? activePersonEv.modernEn || this.trModernCity(activePersonEv.modernZh || '')
              : this._zh(activePersonEv.modernZh || '')
            : null,
        coord: hasCoord ? [Number(cLng.toFixed(4)), Number(cLat.toFixed(4))] : null,
        zoom: Number(targetZoom.toFixed(2)),
        ...info,
        ...(personPayload ? { person: personPayload } : {}),
        url: `${basePath}?${params.toString()}`,
      };
    }

    locate(opts = {}) {
      const { year, place, lng, lat, zoom, _retried = false, _seq = null } = opts || {};
      const locateSeq = _seq !== null ? _seq : (this._locateSeq = (this._locateSeq || 0) + 1);
      const hasEnDict = this._hasEnDict();
      const needsEnDict =
        !hasEnDict && (this.locale === 'en' || (place && /[a-z]/i.test(String(place))));
      const placeStr = place ? String(place) : '';
      const yearStr = year !== undefined && year !== null ? String(year) : '';
      const placeTokens = this._parsePlaceTokens(place, year);
      const yearList = this._parseYearList(year);
      const isExactSimplifiedHit = (tok) => {
        const r = this.resolvePlace(tok.place, tok.year);
        return Boolean(r && (r.name === tok.place || r.modern === tok.place));
      };
      const hasUnresolvedCjkPlace =
        /[\u4e00-\u9fff]/.test(placeStr) &&
        (!placeTokens.length || placeTokens.some((tok) => !isExactSimplifiedHit(tok)));
      const hasUnresolvedCjkYear = /[\u4e00-\u9fff]/.test(yearStr) && !yearList.length;
      const needsZhHant =
        !this._hasZhHant() &&
        (this.locale === 'zh-tw' || hasUnresolvedCjkPlace || hasUnresolvedCjkYear);
      const needsLoreDetail = !this._isLoreDetailLoaded();
      const needsGenealogy =
        typeof this._isGenealogyLoaded === 'function' && !this._isGenealogyLoaded();
      const needsPerson =
        placeTokens.length >= 2 &&
        typeof this._isPersonLoaded === 'function' &&
        !this._isPersonLoaded();
      if (
        !_retried &&
        (!this._fullSnapshotsLoaded ||
          needsEnDict ||
          needsZhHant ||
          needsLoreDetail ||
          needsGenealogy ||
          needsPerson)
      ) {
        const readyPromise = Promise.all([
          this._fullSnapshotsLoaded ? Promise.resolve() : this._ensureFullSnapshots(),
          needsEnDict ? this._ensureEnglishLocale() : Promise.resolve(),
          needsZhHant ? this._ensureZhHant() : Promise.resolve(),
          needsLoreDetail ? this._ensureLoreDetail() : Promise.resolve(),
          needsGenealogy ? this._ensureGenealogy() : Promise.resolve(),
          needsPerson ? this._ensurePerson() : Promise.resolve(),
        ]).then(() => {
          if (locateSeq !== this._locateSeq) return null;
          return this.locate({ year, place, lng, lat, zoom, _retried: true, _seq: locateSeq });
        });
        if (needsGenealogy || needsPerson || needsEnDict || needsZhHant) return readyPromise;
      }
      this.stopAutoplay();
      const initialYear = placeTokens.length
        ? placeTokens[0].year
        : yearList.length
          ? yearList[0]
          : undefined;
      if (initialYear !== undefined) {
        this.jumpToYear(initialYear);
      }

      let partialStop = null;
      if (placeTokens.length >= 2) {
        const stops = placeTokens
          .map((tok) => {
            const r = this.resolvePlace(tok.place, tok.year);
            if (!r) return null;
            const cleanQuery = /[<>]/.test(String(tok.place || '')) ? r.name : tok.place;
            return {
              query: cleanQuery,
              year: tok.year,
              trackIdx: tok.trackIdx || 0,
              trackStepIdx: tok.trackStepIdx || 0,
              trackStepNum: tok.trackStepNum || 1,
              ...r,
            };
          })
          .filter(Boolean);
        if (stops.length >= 2) {
          const trackCounters = {};
          stops.forEach((st) => {
            const tId = st.trackIdx || 0;
            const n = (trackCounters[tId] || 0) + 1;
            trackCounters[tId] = n;
            st.trackStepIdx = n - 1;
            st.trackStepNum = n;
          });
          this._renderCustomRoute(stops, zoom);
          return this.inspect({ year, place, zoom });
        }
        if (stops.length === 1) {
          partialStop = stops[0];
          if (partialStop.year !== undefined && partialStop.year !== this.year) {
            this.jumpToYear(partialStop.year);
          }
        }
      }

      if (this.activeCustomRoute) {
        this.clearCustomRoute();
      }

      const singlePlace = partialStop
        ? partialStop.query
        : placeTokens.length === 1
          ? placeTokens[0].place
          : place;
      const isFiniteCoordVal = (v) =>
        v !== undefined && v !== null && String(v).trim() !== '' && Number.isFinite(Number(v));
      const hasExplicitCoord =
        isFiniteCoordVal(lng) &&
        isFiniteCoordVal(lat) &&
        Number(lng) >= -180 &&
        Number(lng) <= 180 &&
        Number(lat) >= -85 &&
        Number(lat) <= 85;
      const resolved = !hasExplicitCoord
        ? partialStop || (singlePlace ? this.resolvePlace(singlePlace, this.year) : null)
        : null;
      const targetLng = hasExplicitCoord ? Number(lng) : resolved ? resolved.lng : null;
      const targetLat = hasExplicitCoord ? Number(lat) : resolved ? resolved.lat : null;

      if (targetLng !== null && targetLat !== null) {
        const z = Math.max(
          1,
          Math.min(8, Number(zoom) || (resolved && resolved.zoom) || 2.5)
        );
        const w = 1000 / z;
        const h = w * this._getViewportAspect();
        const [tx, ty] = this.projector.toScreen(targetLng, targetLat);
        // Embeds keep the place/person card at the top right like desktop, not as a bottom sheet.
        const isDesktop = typeof window === 'undefined' || window.innerWidth > 900 || Boolean(this.embed);
        const xFrac = isDesktop ? 0.36 : 0.5;
        const yFrac = isDesktop ? 0.48 : 0.21;
        if (typeof this._cancelCameraAnimation === 'function') this._cancelCameraAnimation();
        this.camera = { x: tx - w * xFrac, y: ty - h * yFrac, w, h, zoom: z };
        this._applyCamera();
        this.closeMilestoneBalloon();
        const rawTrim = singlePlace
          ? String(singlePlace).replace(/[<>]/g, '').trim()
          : '';
        const useResolvedZh =
          this.locale !== 'en' &&
          resolved &&
          resolved.name &&
          (rawTrim !== String(singlePlace || '').trim() ||
            (/^[a-z0-9'’‘`\-_.\s()]+$/i.test(rawTrim) &&
              (resolved.kind !== 'gazetteer' ||
                String(this._enDict(resolved.name) || '')
                  .toLowerCase()
                  .replace(/['’‘`\-_.\s]+/g, '') ===
                  rawTrim.toLowerCase().replace(/['’‘`\-_.\s]+/g, ''))));
        const pinLabel = useResolvedZh
          ? resolved.name
          : rawTrim || (resolved ? resolved.name : '');
        this._openGenealogy(targetLng, targetLat, pinLabel);
      } else if (zoom !== undefined && zoom !== null && String(zoom).trim() !== '' && Number.isFinite(Number(zoom))) {
        const z = Math.max(1, Math.min(8, Number(zoom)));
        const w = 1000 / z;
        const h = w * this._getViewportAspect();
        const x = this.camera.x + (this.camera.w - w) * 0.5;
        const y = this.camera.y + (this.camera.h - h) * 0.5;
        if (typeof this._cancelCameraAnimation === 'function') this._cancelCameraAnimation();
        this.camera = { x, y, w, h, zoom: z };
        this._applyCamera();
      }

      return this.inspect({
        year: this.year,
        place: singlePlace,
        lng: hasExplicitCoord ? Number(lng) : undefined,
        lat: hasExplicitCoord ? Number(lat) : undefined,
        zoom,
      });
    }

    _registerWebMcpTools() {
      if (typeof navigator === 'undefined' || !navigator.modelContext) return [];
      const mc = navigator.modelContext;
      const applyOptionalLang = (lang) => {
        if (!lang) return;
        const norm = String(lang).toLowerCase();
        const nextLoc =
          norm === 'en' ? 'en' : /^(zh-tw|zh_tw|tw|hk|zh-hk|zh-hant|hant)$/.test(norm) ? 'zh-tw' : 'zh';
        if (nextLoc !== this.locale) {
          this.locale = nextLoc;
          this._syncUrlLangParam();
          this.applyLocale();
        }
      };
      const tools = [
        {
          name: 'jiangshan_locate',
          description:
            'Locate a historical Chinese place, poem site, battle, or multi-stop route on the Jiangshan Historical Atlas (403 BCE – 2026 CE), move the map camera, open the 2,400-year administrative genealogy card, and return structured historical context.',
          inputSchema: {
            type: 'object',
            properties: {
              year: {
                type: ['integer', 'string'],
                description:
                  'Historical year (-403 to 2026, negative for BCE, no year 0) or comma-separated years for multi-year routes.',
              },
              place: {
                type: 'string',
                description:
                  'Single canonical ancient/modern place name, comma-separated route stops, or semicolon-separated converging routes (e.g. "许昌,江陵,赤壁;柴桑,樊口,赤壁") in Chinese, English, or Pinyin.',
              },
              zoom: {
                type: 'number',
                description: 'Optional zoom level override (1.0 to 8.0).',
              },
              lang: {
                type: 'string',
                enum: ['zh', 'zh-tw', 'en'],
                description: 'Optional UI and response language.',
              },
            },
            required: ['year', 'place'],
          },
          execute: async (args = {}) => {
            applyOptionalLang(args.lang);
            await this._ensureFullSnapshots();
            await this._ensureLoreDetail();
            if (typeof this._ensureGenealogy === 'function') await this._ensureGenealogy();
            if (
              args.place &&
              /[,;，；\n\t]|->|→/.test(String(args.place)) &&
              typeof this._ensurePerson === 'function'
            ) {
              await this._ensurePerson();
            }
            if (this.locale === 'en' || (args.place && /[a-z]/i.test(String(args.place)))) {
              await this._ensureEnglishLocale();
            }
            if (this.locale === 'zh-tw' || !this._hasZhHant()) await this._ensureZhHant();
            return this.locate({
              year: args.year,
              place: args.place,
              zoom: args.zoom,
            });
          },
        },
        {
          name: 'jiangshan_inspect',
          description:
            'Read-only historical geography query returning reigning monarch/era, controlling regime (polity), macro-region (dao/lu/province), prefecture (jun/zhou/fu), modern province/city, 2,400-year city/pass lore, or person chronicle events without moving the camera.',
          inputSchema: {
            type: 'object',
            properties: {
              year: {
                type: ['integer', 'string'],
                description: 'Historical year (-403 to 2026) or comma-separated years.',
              },
              place: {
                type: 'string',
                description:
                  'Optional ancient/modern place name, comma-separated route stops, or semicolon-separated converging routes (e.g. "许昌,江陵,赤壁;柴桑,樊口,赤壁").',
              },
              person: {
                type: 'string',
                description:
                  'Optional single historical figure or comma-separated 2–4 figures (e.g. "libai,dufu,gaoshi" or "caocao,liubei,sunquan").',
              },
              stop: {
                type: 'integer',
                description: 'Optional 0-based event stop index for person chronicle.',
              },
              lang: {
                type: 'string',
                enum: ['zh', 'zh-tw', 'en'],
                description: 'Optional response language.',
              },
            },
          },
          execute: async (args = {}) => {
            applyOptionalLang(args.lang);
            await this._ensureFullSnapshots();
            await this._ensureLoreDetail();
            if (typeof this._ensureGenealogy === 'function') await this._ensureGenealogy();
            if (args.person && typeof this._ensurePerson === 'function') await this._ensurePerson();
            if (this.locale === 'en' || (args.place && /[a-z]/i.test(String(args.place)))) {
              await this._ensureEnglishLocale();
            }
            if (this.locale === 'zh-tw' || !this._hasZhHant()) await this._ensureZhHant();
            return this.inspect({
              year: args.year,
              place: args.place,
              person: args.person,
              stop: args.stop,
            });
          },
        },
        {
          name: 'jiangshan_open_person',
          description:
            'Open the spatio-temporal life & poetry chronicle (点人溯事) on the map for 1–4 Chinese historical figures or monarchs and return their geocoded life stops and shared historical encounters.',
          inputSchema: {
            type: 'object',
            properties: {
              person: {
                type: 'string',
                description:
                  'Single historical figure or comma-separated 2–4 figures (e.g. "libai,dufu,gaoshi" or "李白,杜甫,高适") in Chinese, English, or Pinyin.',
              },
              stop: {
                type: 'integer',
                description: 'Optional 0-based stop index (-1 for full route overview).',
              },
              lang: {
                type: 'string',
                enum: ['zh', 'zh-tw', 'en'],
                description: 'Optional UI and response language.',
              },
            },
            required: ['person'],
          },
          execute: async (args = {}) => {
            applyOptionalLang(args.lang);
            await this._ensureFullSnapshots();
            await this._ensureLoreDetail();
            if (typeof this._ensureGenealogy === 'function') await this._ensureGenealogy();
            if (typeof this._ensurePerson === 'function') await this._ensurePerson();
            if (this.locale === 'en') {
              await this._ensureEnglishLocale();
            }
            if (this.locale === 'zh-tw' || !this._hasZhHant()) await this._ensureZhHant();
            const stopIdx =
              typeof args.stop === 'number' && Number.isFinite(args.stop)
                ? Math.trunc(args.stop) || 0
                : -1;
            this._openPerson(args.person, stopIdx);
            return this.inspect({
              person: args.person,
              stop: stopIdx >= 0 ? stopIdx : undefined,
            });
          },
        },
      ];
      try {
        if (typeof mc.registerTool === 'function') {
          for (const t of tools) mc.registerTool(t);
        } else if (typeof mc.provideContext === 'function') {
          mc.provideContext({ tools });
        }
      } catch (_) {}
      return tools;
    }
  }

  function install(Ctrl) {
    HistoricalAtlasController = Ctrl;
    escHtml = Ctrl._escHtml;
    SVG_ICONS = Ctrl._svgIcons;
    Ctrl._extendPrototype(AtlasApiMixin);
  }

  if (typeof window === 'undefined') return;
  const readyCtrl = window.HistoricalAtlasController;
  if (readyCtrl && typeof readyCtrl._extendPrototype === 'function') {
    install(readyCtrl);
    if (
      typeof document !== 'undefined' &&
      document &&
      typeof document.getElementById === 'function' &&
      document.getElementById('atlas-svg') &&
      typeof readyCtrl._bootOnce === 'function'
    ) {
      setTimeout(readyCtrl._bootOnce, 0);
    }
  } else {
    (window.__ATLAS_MIXINS = window.__ATLAS_MIXINS || []).push(install);
  }
})();
