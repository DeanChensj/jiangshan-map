/**
 * Person Chronicles & Historical Journeys Module (点人溯事 · 青史行迹)
 * Attaches multi-person trajectory comparison, custom route trajectory drawing,
 * and historical journey chronicle playback methods onto HistoricalAtlasController.
 */
(function () {
  'use strict';

  // Bound at install time so this file may load before or after js/app.js.
  let HistoricalAtlasController = null;
  let MercatorProjector = null;
  let escHtml = null;
  let SVG_ICONS = null;

  const setSvgAttribute = (node, name, value) => {
    const text = String(value);
    if (node.getAttribute(name) !== text) node.setAttribute(name, text);
  };

  class AtlasPersonMixin {
    _comparisonProfiles() {
      const profiles = this.activePerson?.profiles;
      if (
        this.embed ||
        !profiles?.length ||
        profiles.length >= 4 ||
        profiles.some((p) => !p.key || String(p.key).startsWith('adhoc_') || p.isStory || p.isRelic)
      ) {
        return null;
      }
      return profiles;
    }

    _startPersonCompare() {
      const profiles = this._comparisonProfiles();
      const input = this._id('inp-map-search');
      const box = this._id('map-search-box');
      const button = this._id('act-person-compare');
      if (!profiles || !input || !box || !button) return;
      this._closeQuickSearch();
      const year = this.activePerson.events?.[this.activePersonEventIdx]?.year;
      const qing = this.dynasties.find((d) => d.key === 'qing');
      const session = {
        state: this.activePerson,
        stopYear: Number.isInteger(year) && year < qing?.toYear ? year : null,
        keys: new Set(profiles.map((p) => p.key)),
        anchorZh: profiles[0].zh,
        anchorEn: profiles[0].en,
        count: profiles.length,
        value: input.value,
        label: input.getAttribute('aria-label'),
      };
      this._personCompare = session;
      input.value = '';
      const placeholder = this._searchPlaceholder(true);
      input.placeholder = placeholder;
      input.setAttribute('aria-label', placeholder);
      box.classList.add('is-person-compare', 'is-expanded');
      button.classList.add('is-active');
      button.textContent = this.locale === 'en' ? 'Cancel' : this._zh('取消');
      button.title = this.locale === 'en'
        ? 'Search on the top-left to add a person (Esc to cancel)'
        : this._zh('请在左上角搜索添加对比人物（Esc 取消）');
      button.setAttribute('aria-expanded', 'true');
      this._syncMobileSearchUi?.(true);
      this._syncSearchClearBtn?.();
      input.focus();
      if (this._id('map-search-results')?.classList.contains('is-hidden')) {
        this._renderQuickSearchDropdown?.();
      }
      const card = this._id('genealogy-card');
      const frame = this._id('viewport-frame');
      const sub = this._id('genealogy-sub');
      // Reserve the picker's actual height below the header in an expanded mobile sheet.
      const placeSearch = () => {
        if (!card.classList.contains('is-sheet-expanded') || window.innerWidth > 900) return;
        const top = sub.getBoundingClientRect().bottom - frame.getBoundingClientRect().top + 4;
        box.style.setProperty('--compare-search-top', `${Math.round(top)}px`);
        card.style.setProperty('--compare-search-space', `${Math.ceil(box.getBoundingClientRect().height + 8)}px`);
      };
      if (card && frame && sub && typeof ResizeObserver === 'function') {
        const observer = new ResizeObserver(placeSearch);
        this._personCompare.observer = observer;
        observer.observe(box);
        observer.observe(sub);
        placeSearch();
      }
    }

    _refreshCompareSuggestions(session) {
      if (this._personCompare !== session) return;
      const input = this._id('inp-map-search');
      const results = this._id('map-search-results');
      if (!input || input.value.trim() || !results || results.classList.contains('is-hidden')) return;
      // Replacing the chips would remove a button the reader is already using.
      if (results.contains(document.activeElement) || results.matches(':active')) return;
      this._renderQuickSearchDropdown?.();
    }

    _endPersonCompare() {
      const session = this._personCompare;
      if (!session) return;
      this._personCompare = null;
      session.observer?.disconnect();
      this._id('genealogy-card')?.style.removeProperty('--compare-search-space');
      const input = this._id('inp-map-search');
      if (input) {
        input.value = session.value;
        if (session.label == null) input.removeAttribute('aria-label');
        else input.setAttribute('aria-label', session.label);
      }
      const box = this._id('map-search-box');
      box?.classList.remove('is-person-compare');
      box?.style.removeProperty('--compare-search-top');
      const button = this._id('act-person-compare');
      if (button) {
        button.classList.remove('is-active');
        button.textContent = this.locale === 'en' ? 'Compare' : this._zh('对比');
        button.removeAttribute('title');
        button.setAttribute('aria-expanded', 'false');
      }
    }

    _getCompareSuggestions(limit = 3) {
      const profiles = this._comparisonProfiles();
      if (!profiles || !profiles.length) return [];
      const excluded = this._personCompare?.keys || new Set(profiles.map((p) => p.key));
      const anchor = profiles[0];
      const allProfiles = HistoricalAtlasController.PERSON_PROFILES || [];
      const stopYear = this._personCompare?.stopYear;
      const qingIdx = this.dynasties.findIndex((d) => d.key === 'qing');
      // Scope the new ranking to historical stops, without changing overview or modern routes.
      const rankAtStop = Number.isInteger(stopYear) && stopYear < this.dynasties[qingIdx]?.toYear;
      const eras = rankAtStop
        ? new Set(this.dynasties.slice(0, qingIdx + 1).map((d) => d.key))
        : null;
      const eligible = allProfiles.filter(
        (p) => p && p.key && !p.isStory && !p.isRelic && !excluded.has(p.key) &&
          (!eras || eras.has(p.dynastyKey))
      );
      if (!eligible.length) return [];

      const spanOverlap = (a, b) => {
        if (!Array.isArray(a?.span) || !Array.isArray(b?.span)) return 0;
        return Math.min(a.span[1], b.span[1]) - Math.max(a.span[0], b.span[0]);
      };
      const candidates = eligible.map((p) => ({
        p,
        ov: spanOverlap(anchor, p),
        atStop: Boolean(rankAtStop && !p.spanUnknown && Array.isArray(p.span) &&
          Number.isFinite(p.span[0]) && Number.isFinite(p.span[1]) &&
          p.span[0] <= stopYear && stopYear <= p.span[1]),
      }));
      const sameEra = candidates
        .filter(({ p, ov, atStop }) => atStop || ov >= 5 ||
          (anchor.dynastyKey && p.dynastyKey === anchor.dynastyKey))
        .sort((a, b) => {
          const stopDiff = Number(b.atStop) - Number(a.atStop);
          if (stopDiff !== 0) return stopDiff;
          const ovDiff = (b.ov >= 5 ? 1 : 0) - (a.ov >= 5 ? 1 : 0);
          if (ovDiff !== 0) return ovDiff;
          const jDiff = (b.p.journeyKey ? 1 : 0) - (a.p.journeyKey ? 1 : 0);
          if (jDiff !== 0) return jDiff;
          const evDiff = (b.p.evCount || 0) - (a.p.evCount || 0);
          return evDiff !== 0 ? evDiff : b.ov - a.ov;
        })
        .map(({ p }) => p);

      const crossEra = candidates
        .filter(({ p, ov, atStop }) => !atStop && p.dynastyKey !== anchor.dynastyKey && ov < 5)
        .map(({ p }) => p)
        .sort((a, b) => {
          const jDiff = (b.journeyKey ? 1 : 0) - (a.journeyKey ? 1 : 0);
          if (jDiff !== 0) return jDiff;
          return (b.evCount || 0) - (a.evCount || 0);
        });
      const crossJourneys = crossEra.filter((p) => p.journeyKey);
      const h = [...String(anchor.key)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 0);
      const offset = crossJourneys.length ? h % crossJourneys.length : 0;
      const rotatedCross = [
        ...crossJourneys.slice(offset),
        ...crossJourneys.slice(0, offset),
        ...crossEra.filter((p) => !p.journeyKey),
      ];

      const picked = [];
      const pickedKeys = new Set();
      const pushUnique = (p) => {
        if (!p || pickedKeys.has(p.key) || picked.length >= limit) return;
        pickedKeys.add(p.key);
        picked.push(p);
      };
      for (const p of sameEra.slice(0, Math.min(2, limit))) pushUnique(p);
      for (const p of rotatedCross) pushUnique(p);
      for (const p of sameEra.slice(2)) pushUnique(p);
      for (const p of eligible) pushUnique(p);

      const idxByKey = new Map();
      const idx = typeof this._ensureSearchIndex === 'function' ? this._ensureSearchIndex() : [];
      for (const item of idx) {
        if (item.kind === 'person' && item.personProfile?.key) {
          idxByKey.set(item.personProfile.key, item);
        }
      }
      return picked.map((p) => idxByKey.get(p.key) || { kind: 'person', personProfile: p });
    }

    _addPersonComparison(item) {
      const session = this._personCompare;
      const profiles = this._comparisonProfiles();
      const candidate = item?.personProfile;
      if (!session || session.state !== this.activePerson || !profiles ||
          item.kind !== 'person' || !candidate?.key || candidate.isStory || candidate.isRelic ||
          session.keys.has(candidate.key)) return;
      this._closeQuickSearch();
      const story = this._returnStoryState;
      this._returnStoryState = null;
      if (!this.openPersonChronicle([...profiles, candidate], -1)) this._returnStoryState = story;
    }

    _stopPersonAutoplay() {
      if (!this.personTimer) return;
      clearInterval(this.personTimer);
      this.personTimer = null;
      if (typeof this.silenceNarrator === 'function') this.silenceNarrator();
      this._updateAutoplayUi();
    }

    _clearActivePerson() {
      if (this._personCompare) this._closeQuickSearch();
      this._stopPersonAutoplay();
      if (!this.activePerson) return;
      this.activePerson = null;
      this.activePersonEventIdx = -1;
      this._returnMilestoneState = null;
      this._returnStoryState = null;
      this._scheduleUrlSync();
      if (this.embed) this._syncEmbedBadge();
      this._hidePersonFooter();
      this._lastPersonPinZoom = 0;
      this._lastPersonCardKey = null;
      if (this.grpJourney && !this.activeCustomRoute) {
        this.grpJourney.innerHTML = '';
      }
      const vf = this._id('viewport-frame');
      if (vf) vf.classList.remove('has-active-person', 'has-person-overview-lines');
      const cardEl = this._id('genealogy-card');
      if (cardEl && cardEl.classList) cardEl.classList.remove('is-person-step');
      const kickerEl = this._id('txt-genealogy-kicker');
      if (kickerEl) {
        kickerEl.textContent = this.uiStr('trace_kicker', '点地溯源 · 古今政区沿革');
      }
      this._syncImmersivePaneState();
      this._syncDocumentSeoMeta();
    }

    // `unknown` ('birth' | 'death' | 'both' | 'present') marks unrecorded years ('?') or ongoing relics ('今'/'present').
    _formatPersonSpan(span, isAdhoc = false, unknown = '') {
      if (!span || isAdhoc || span.length < 2) return '';
      const [y0, y1] = span;
      if (y0 === undefined || y1 === undefined) return '';
      const noBirth = unknown === 'birth' || unknown === 'both';
      const noDeath = unknown === 'death' || unknown === 'both';
      const isPresent = unknown === 'present';
      if (this.locale === 'en') {
        const b = noBirth ? '?' : Math.abs(y0);
        if (isPresent) {
          return y0 <= 0 ? ` (${b}${noBirth ? '' : ' BCE'} – present)` : ` (${b}–present)`;
        }
        const d = noDeath ? '?' : Math.abs(y1);
        if (y0 <= 0 && y1 <= 0) return ` (${b}–${d} BCE)`;
        if (y0 <= 0 && y1 > 0) return ` (${b}${noBirth ? '' : ' BCE'} – ${d}${noDeath ? '' : ' CE'})`;
        return ` (${b}–${d})`;
      }
      const fZh = (y) => (y <= 0 ? `前${-y}` : `${y}`);
      return `（${noBirth ? '？' : fZh(y0)}—${isPresent ? '今' : noDeath ? '？' : fZh(y1)}）`;
    }

    _tailorPersonEvent(profile, tokens, d, year, rawSite, rawSiteEn, rawCoord, textZh, textEn, src) {
      let clausesZh = String(textZh || '').split(/；/);
      let clausesEn = String(textEn || '').split(/;\s*/);
      let matchedIdxs = [];
      if (clausesZh.length > 1) {
        matchedIdxs = clausesZh
          .map((c, i) => (tokens.some((t) => c.includes(t)) ? i : -1))
          .filter((i) => i >= 0);
      } else if (src === 'M' && rawSite.includes('·') && textZh.includes('，')) {
        const commaParts = textZh.split(/，/);
        const mComma = commaParts
          .map((c, i) => (tokens.some((t) => c.includes(t)) ? i : -1))
          .filter((i) => i >= 0);
        const siteParts = rawSite.split(/\s*·\s*/);
        const otherMentionsOtherPersonOrSite = commaParts.some(
          (c, idx) =>
            !mComma.includes(idx) &&
            /^(?:汉高祖刘邦|楚汉两军|常遇春|徐达|北元|张献忠)/.test(c.trim()) &&
            siteParts.some((sp) =>
              sp
                .split(/[（）()]/)
                .filter((part) => part.length >= 2)
                .some((part) => c.includes(part))
            )
        );
        if (mComma.length > 0 && mComma.length < commaParts.length && otherMentionsOtherPersonOrSite) {
          clausesZh = commaParts;
          clausesEn = String(textEn || '').split(/;\s*|,\s*(?=[A-Z])/);
          matchedIdxs = mComma;
        }
      }
      // Keep full milestone text if all clauses belong to this monarch (e.g. Yongle 1407/1409)
      // or if slicing would leave a headless relative-year fragment ("次年…", "同年…").
      const candZh =
        matchedIdxs.length > 0 && matchedIdxs.length < clausesZh.length
          ? matchedIdxs.map((i) => clausesZh[i].trim()).join('；')
          : '';
      if (
        candZh &&
        !/^(?:次年|同年|旋即)/.test(candZh) &&
        !(profile.key === 'zhudi' && year === 1407)
      ) {
        textZh = candZh;
        if (clausesEn.length === clausesZh.length) {
          const candEn = matchedIdxs.map((i) => clausesEn[i].trim()).join('; ');
          const enTokens = String(profile.en || '')
            .split(/\s+/)
            .filter((w) => w.length >= 3 && !/^(?:Emperor|of|the)$/i.test(w));
          if (!enTokens.length || enTokens.some((w) => candEn.includes(w))) {
            textEn = candEn.charAt(0).toUpperCase() + candEn.slice(1);
          }
        }
      }

      let chosenSite = String(rawSite || '').trim();
      let chosenCoord = rawCoord;
      if (/[·→]/.test(chosenSite)) {
        const cleanRawSite = chosenSite.replace(/（[^）]*[·/][^）]*）$/, '');
        const siteParts = cleanRawSite
          .split(/\s*[·→]\s*/)
          .map((s) => s.trim())
          .filter((s) => Boolean(s) && s !== '全国各省');
        if (siteParts.length === 1) {
          chosenSite = siteParts[0];
        } else if (siteParts.length > 1) {
          const toCorePlace = (sp) => {
            const b = this._stripPromptParenthetical(sp);
            const stripped = b.replace(/(?:郡|州|府|城|关)$/, '');
            return stripped.length >= 2 ? stripped : b;
          };
          const subClauses = textZh.split(/[；，]/);
          const personSubClause = subClauses
            .filter((c) => tokens.some((t) => c.includes(t)))
            .join('，');
          let hitPart = personSubClause
            ? siteParts.find((sp) => {
                const bare = toCorePlace(sp);
                return (
                  (bare.length >= 2 && personSubClause.includes(bare)) ||
                  (bare.length === 1 && personSubClause.includes(bare + '城')) ||
                  (sp.length >= 4 && personSubClause.includes(sp.slice(-3)))
                );
              })
            : null;
          if (!hitPart) {
            hitPart = siteParts.find((sp) => {
              const bare = toCorePlace(sp);
              return bare.length >= 2 && textZh.includes(bare);
            });
          }
          if (!hitPart && matchedIdxs.length > 0 && matchedIdxs.length < clausesZh.length) {
            const unmatchedText = clausesZh.filter((_, i) => !matchedIdxs.includes(i)).join('；');
            const remaining = siteParts.filter((sp) => {
              const subTokens = sp
                .split(/[（）()]/)
                .map((p) => toCorePlace(p.trim()))
                .filter((p) => p.length >= 2);
              return !subTokens.some((st) => unmatchedText.includes(st));
            });
            if (remaining.length === 1) hitPart = remaining[0];
          }
          if (!hitPart && clausesZh.length === siteParts.length && matchedIdxs.length === 1) {
            hitPart = siteParts[matchedIdxs[0]];
          }
          if (!hitPart) {
            let bestDist = Infinity;
            for (const sp of siteParts) {
              const r =
                typeof this.resolvePlace === 'function'
                  ? this.resolvePlace(this._stripPromptParenthetical(sp), year, d)
                  : null;
              if (r && r.kind !== 'event_site') {
                const dist = this.projector.greatCircleKm(rawCoord, [r.lng, r.lat]);
                if (dist < bestDist) {
                  bestDist = dist;
                  hitPart = sp;
                }
              }
            }
            if (!hitPart) hitPart = siteParts[0];
          }
          chosenSite = hitPart;
          const bareChosen = this._stripPromptParenthetical(chosenSite);
          const fallbackCoords = {
            狄道: [104.62, 35.58],
            湖县: [110.68, 34.52],
            马陵: [115.42, 36.12],
            珠崖: [110.33, 20.03],
            喜峰口: [118.33, 40.42],
            京师广渠门: [116.43, 39.89],
            虎门: [113.67, 22.82],
            六盘山: [106.2, 35.65],
          };
          if (fallbackCoords[bareChosen]) {
            chosenCoord = fallbackCoords[bareChosen];
          } else if (typeof this.resolvePlace === 'function') {
            const resolved = this.resolvePlace(bareChosen, year, d);
            if (resolved && resolved.kind !== 'event' && resolved.kind !== 'event_site') {
              chosenCoord = [resolved.lng, resolved.lat];
            }
          }
        }
      }
      let splitEnCandidate = '';
      if (chosenSite !== rawSite && rawSiteEn && !/[\u4e00-\u9fff]/.test(rawSiteEn)) {
        const cleanRawSite = String(rawSite || '')
          .trim()
          .replace(/（[^）]*[·/][^）]*）$/, '');
        const zhParts = cleanRawSite
          .split(/\s*[·→]\s*/)
          .map((s) => s.trim())
          .filter(Boolean);
        const enParts = String(rawSiteEn)
          .replace(/\([^)]*[·/][^)]*\)$/, '')
          .split(/\s*(?:·|&|→)\s*/)
          .map((s) => s.trim())
          .filter(Boolean);
        const idx = zhParts.indexOf(chosenSite);
        if (idx >= 0 && enParts.length === zhParts.length) {
          splitEnCandidate = enParts[idx];
        }
      }
      const bareChosenSite = this._stripPromptParenthetical(chosenSite);
      const candList = [
        chosenSite === rawSite ? rawSiteEn : '',
        this._enDict(chosenSite),
        this._enDict(bareChosenSite),
        d && (d.key === 'roc' || d.key === 'prc') ? this._enModernCity(bareChosenSite) : '',
        splitEnCandidate,
      ];
      const chosenSiteEn =
        candList.find((c) => c && !/[\u4e00-\u9fff]/.test(c)) || this._enDict(bareChosenSite);
      return {
        siteZh: chosenSite,
        siteEn: chosenSiteEn,
        coord: chosenCoord,
        textZh,
        textEn,
      };
    }

    _collectPersonEvents(profile, opts = {}) {
      if (!profile) return [];
      const isMulti = Boolean(opts && opts.isMulti);
      const peerKeys = Array.isArray(opts && opts.peerKeys) ? opts.peerKeys : [];
      const canCacheSolo = !isMulti && !peerKeys.length && typeof profile === 'object';
      const snapRef = canCacheSolo ? this.snapshots : null;
      const snapFull = Boolean(snapRef && snapRef.s_prc);
      const hasEn = canCacheSolo ? this._hasEnDict() : false;
      const enRef = canCacheSolo ? this.enLocale : null;
      const loreLoaded = canCacheSolo ? this._isLoreDetailLoaded() : false;
      if (canCacheSolo) {
        if (!this._soloPersonEventsCache) this._soloPersonEventsCache = new WeakMap();
        const hit = this._soloPersonEventsCache.get(profile);
        if (
          hit &&
          hit.snapRef === snapRef &&
          hit.snapFull === snapFull &&
          hit.hasEn === hasEn &&
          hit.enRef === enRef &&
          hit.loreLoaded === loreLoaded
        ) {
          return hit.events.map((ev) => ({ ...ev }));
        }
      }
      const matchesPersonsTag = (item) =>
        isMulti &&
        !profile.isRelic &&
        !profile.isStory &&
        Array.isArray(item && item.persons) &&
        item.persons.includes(profile.key) &&
        item.persons.some((pk) => pk !== profile.key && peerKeys.includes(pk));
      if ((profile.isRelic || profile.isStory) && Array.isArray(profile.stops)) {
        const campMap = new Map(
          Array.isArray(profile.camps) ? profile.camps.map((c) => [c.key, c]) : []
        );
        const out = profile.stops.map((st, sIdx) => {
          const dyn =
            (st.dynastyKey && this.dynasties.find((d) => d.key === st.dynastyKey)) ||
            this.dynasties[this._findDynastyIndex(st.year)] ||
            this.dynasties[0];
          const campInfo = st.camp ? campMap.get(st.camp) : null;
          const vecCampInfo = st.campVector ? campMap.get(st.campVector) : campInfo;
          const prongs = Array.isArray(st.prongs)
            ? st.prongs.map((pr) => {
                const pCamp = pr.camp ? campMap.get(pr.camp) : campInfo;
                return {
                  ...pr,
                  color: pr.color || (pCamp && pCamp.color) || '#b53826',
                };
              })
            : null;
          return {
            src: 'J',
            year: st.year,
            month: st.month || 6 + sIdx * 0.01,
            subEraZh: st.subEraZh || '',
            subEraEn: st.subEraEn || '',
            actZh: st.actZh || '',
            actEn: st.actEn || '',
            camp: st.camp || '',
            campColor: (campInfo && campInfo.color) || '',
            campCalmColor: (campInfo && campInfo.calmColor) || '',
            vectorColor: (vecCampInfo && vecCampInfo.color) || '',
            vectorStyle: st.vectorStyle || '',
            labelPos: st.labelPos || '',
            fromStopIdx: typeof st.fromStopIdx === 'number' ? st.fromStopIdx : -1,
            fromLabelZh: st.fromLabelZh || '',
            fromLabelEn: st.fromLabelEn || '',
            prongs,
            actors: Array.isArray(st.actors)
              ? st.actors.map((ac) => {
                  const aCamp = ac.camp ? campMap.get(ac.camp) : null;
                  return {
                    ...ac,
                    color: ac.color || (aCamp && aCamp.color) || '',
                  };
                })
              : [],
            coord: st.coord,
            fromCoord: st.fromCoord || null,
            via: st.via || null,
            prevStopCoord: sIdx > 0 ? profile.stops[sIdx - 1].coord : null,
            quoteZh: st.quoteZh || '',
            quoteEn: st.quoteEn || '',
            labelPos: st.labelPos || '',
            dynasty: dyn,
            siteZh: st.ancientZh,
            siteEn: st.ancientEn || this._enDict(st.ancientZh),
            modernZh: st.modernZh || '',
            modernEn: st.modernEn || '',
            textZh: `${st.titleZh}：${st.descZh}`,
            textEn: `${st.titleEn}: ${st.descEn}`,
            isMapChange: Boolean(st.isMapChange),
            byPersonsTag: false,
            journeyStopIdx: sIdx,
            prio: 3,
          };
        });
        if (canCacheSolo && this._soloPersonEventsCache) {
          this._soloPersonEventsCache.set(profile, {
            snapRef,
            snapFull,
            hasEn,
            enRef,
            loreLoaded,
            events: out.map((ev) => ({ ...ev })),
          });
        }
        return out;
      }
      const tokens =
        profile.isRelic || profile.isStory
          ? []
          : Array.from(new Set([profile.zh, ...(profile.tokens || [])].filter(Boolean)));
      const [minY, maxY] = profile.span || [-403, 2026];
      const raw = [];

      const journeyStops = Array.isArray(profile.stops)
        ? profile.stops
        : profile.journeyKey
          ? (
              HistoricalAtlasController.HISTORICAL_JOURNEYS.find(
                (item) => item.key === profile.journeyKey
              ) || {}
            ).stops
          : null;
      // Number repeated years in the original journey, before any filtering or sorting.
      const journeySourceKey = (key) => {
        const byYear = new Map();
        return (year) => {
          const n = (byYear.get(year) || 0) + 1;
          byYear.set(year, n);
          return `journey:${key}:${year}${n > 1 ? `-${n}` : ''}`;
        };
      };
      const hasJourneyStops = Array.isArray(journeyStops) && journeyStops.length > 0;
      const jMinY = hasJourneyStops ? Math.min(...journeyStops.map((s) => s.year)) : Infinity;
      const jMaxY = hasJourneyStops ? Math.max(...journeyStops.map((s) => s.year)) : -Infinity;
      if (hasJourneyStops) {
        const sourceKey = journeySourceKey(profile.journeyKey || profile.key);
        journeyStops.forEach((st, sIdx) => {
          const dyn =
            (st.dynastyKey && this.dynasties.find((d) => d.key === st.dynastyKey)) ||
            this.dynasties[this._findDynastyIndex(st.year)] ||
            this.dynasties[0];
          raw.push({
            src: 'J',
            year: st.year,
            month: st.month || 6 + sIdx * 0.01,
            coord: st.coord,
            fromCoord: st.fromCoord || null,
            via: st.via || null,
            prevStopCoord: sIdx > 0 ? journeyStops[sIdx - 1].coord : null,
            quoteZh: st.quoteZh || '',
            quoteEn: st.quoteEn || '',
            labelPos: st.labelPos || '',
            dynasty: dyn,
            siteZh: st.ancientZh,
            siteEn: st.ancientEn || this._enDict(st.ancientZh),
            modernZh: st.modernZh || '',
            modernEn: st.modernEn || '',
            textZh: `${st.titleZh}：${st.descZh}`,
            textEn: `${st.titleEn}: ${st.descEn}`,
            isMapChange: Boolean(st.isMapChange),
            byPersonsTag: matchesPersonsTag(st),
            journeySourceKey: sourceKey(st.year),
            journeyStopIdx: sIdx,
            prio: 3,
          });
        });
      }
      if (isMulti && !profile.isRelic) {
        for (const j of HistoricalAtlasController.HISTORICAL_JOURNEYS) {
          if (j.key === profile.key || j.key === profile.journeyKey) continue;
          const sourceKey = journeySourceKey(j.key);
          (j.stops || []).forEach((st, sIdx) => {
            const key = sourceKey(st.year);
            if (!st.coord || st.year < minY - 2 || st.year > maxY + 3) return;
            if (!matchesPersonsTag(st)) return;
            const dyn =
              this.dynasties[this._findDynastyIndex(st.year)] || this.dynasties[0];
            raw.push({
              src: 'J_CO',
              journeySourceKey: key,
              year: st.year,
              month: st.month || 6 + sIdx * 0.01,
              coord: st.coord,
              quoteZh: st.quoteZh || '',
              quoteEn: st.quoteEn || '',
              dynasty: dyn,
              siteZh: st.ancientZh,
              siteEn: st.ancientEn || this._enDict(st.ancientZh),
              modernZh: st.modernZh || '',
              modernEn: st.modernEn || '',
              textZh: `${st.titleZh}：${st.descZh}`,
              textEn: `${st.titleEn}: ${st.descEn}`,
              isMapChange: Boolean(st.isMapChange),
              byPersonsTag: true,
              prio: 2.5,
            });
          });
        }
      }

      const isBackdropOnlyMention = (txt) => {
        if (!tokens.length) return false;
        const backdropRe = /(?:崩后|卒后|死后|遇弑后|没后|代晋建宋后)/;
        if (!backdropRe.test(txt)) return false;
        const cleaned = tokens.reduce((acc, tok) => {
          if (!acc.includes(tok)) return acc;
          const escaped = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          return acc.replace(
            new RegExp(escaped + '[^，；。]{0,4}(?:崩后|卒后|死后|遇弑后|没后|代晋建宋后)', 'g'),
            ''
          );
        }, String(txt || ''));
        return !tokens.some((tok) => cleaned.includes(tok));
      };

      for (const d of this.dynasties) {
        for (const m of d.milestones || []) {
          if (!m.coord) continue;
          const byTag = matchesPersonsTag(m);
          if (!byTag && (m.year < minY || m.year > maxY)) continue;
          if (byTag && (m.year < minY - 2 || m.year > maxY + 3)) continue;
          const byToken =
            tokens.some((tok) => m.headline.includes(tok)) && !isBackdropOnlyMention(m.headline);
          if (!byToken && !byTag) continue;
          if (hasJourneyStops && m.year >= jMinY && m.year <= jMaxY && !byTag) {
            const jHit = raw.find((r) => r.src === 'J' && r.year === m.year);
            if (jHit) {
              if (this._isPhaseChangeYear(d, m.year)) jHit.isMapChange = true;
              if (!jHit.milestone) jHit.milestone = m;
            }
            continue;
          }
          const rawSite = m.site || d.seat || '';
          if (profile.key === 'liubang' && m.year === -207 && rawSite.startsWith('巨鹿')) continue;
          if (profile.key === 'wangmang' && m.year === 22 && rawSite.startsWith('成昌')) continue;
          if (profile.key === 'gongsunshu' && m.year === 24 && rawSite.startsWith('邯郸')) continue;
          if (profile.key === 'gongsunshu' && m.year === 25 && rawSite.startsWith('洛阳')) continue;
          if (profile.key === 'sunquan' && m.year === 230 && rawSite.startsWith('夷洲')) continue;
          if (profile.key === 'yuefei' && m.year === 1141 && rawSite.startsWith('淮河')) continue;
          const mKey = `${d.key}:${m.year}`;
          const mHit = this.enLocale.milestones && this.enLocale.milestones[mKey];
          const rawSiteEn =
            m.siteEn ||
            (Array.isArray(mHit) && mHit[1]) ||
            (d.key === 'roc' || d.key === 'prc'
              ? this._enModernCity(rawSite)
              : this._enDict(rawSite));
          const tailored = this._tailorPersonEvent(
            profile,
            byTag && !/[·→]/.test(rawSite) ? [] : tokens,
            d,
            m.year,
            rawSite,
            rawSiteEn,
            m.coord,
            m.headline,
            this._enMilestoneHeadline(d, m),
            'M'
          );
          raw.push({
            src: 'M',
            year: m.year,
            month:
              m.month ||
              (m.year === 208 && rawSite.includes('赤壁')
                ? 11.0
                : m.year === 219 && tailored.siteZh.includes('麦城')
                  ? 11.5
                  : (isMulti && m.year === 645 && rawSite.includes('辽东')) ||
                      (m.year === 219 && tailored.siteZh.includes('汉中'))
                    ? 7.5
                    : 6.5),
            coord: tailored.coord,
            dynasty: d,
            siteZh: tailored.siteZh,
            siteEn: tailored.siteEn,
            modernZh: '',
            modernEn: '',
            textZh: tailored.textZh,
            textEn: tailored.textEn,
            isMapChange: this._isPhaseChangeYear(d, m.year),
            byPersonsTag: byTag,
            milestone: m,
            prio: 2,
          });
        }
      }

      for (const lm of HistoricalAtlasController.PLACE_LANDMARK_EVENTS) {
        if (!lm.coord || !lm.zh) continue;
        const byTag = matchesPersonsTag(lm);
        if (!byTag && (lm.year < minY || lm.year > maxY)) continue;
        if (byTag && (lm.year < minY - 2 || lm.year > maxY + 3)) continue;
        const byToken = tokens.some((tok) => lm.zh.includes(tok)) && !isBackdropOnlyMention(lm.zh);
        if (!byToken && !byTag) continue;
        if (hasJourneyStops && lm.year >= jMinY && lm.year <= jMaxY && !byTag) continue;
        const d =
          this.dynasties.find((dyn) => dyn.key === lm.dynastyKey) ||
          this.dynasties[this._findDynastyIndex(lm.year)] ||
          this.dynasties[0];
        const rawSite = lm.site || '';
        const rawSiteEn = lm.siteEn || this._enDict(rawSite);
        const tailored = this._tailorPersonEvent(
          profile,
          byTag ? [] : tokens,
          d,
          lm.year,
          rawSite,
          rawSiteEn,
          lm.coord,
          lm.zh,
          lm.en || lm.zh,
          'L'
        );
        raw.push({
          src: 'L',
          year: lm.year,
          month:
            lm.month ||
            (isMulti && lm.year === 208 && rawSite.includes('赤壁') ? 11.0 : 6.5),
          coord: tailored.coord,
          dynasty: d,
          siteZh: tailored.siteZh,
          siteEn: tailored.siteEn,
          modernZh: '',
          modernEn: '',
          textZh: tailored.textZh,
          textEn: tailored.textEn,
          isMapChange: false,
          byPersonsTag: byTag,
          prio: 1,
        });
      }

      raw.sort(
        (a, b) =>
          a.year - b.year || (a.month || 6.5) - (b.month || 6.5) || b.prio - a.prio
      );
      const deduped = [];
      for (const ev of raw) {
        const dup = deduped.find((prev) => {
          const dy = Math.abs(prev.year - ev.year);
          if (dy > 1) return false;
          if (dy > 0 && (ev.byPersonsTag || prev.byPersonsTag)) return false;
          const km = this.projector.greatCircleKm(prev.coord, ev.coord);
          if (prev.src === ev.src) {
            if (ev.src === 'J' || ev.src === 'J_CO') return false;
            if (ev.src === 'M') return prev.year === ev.year && km < 45;
            return prev.year === ev.year && km < 35;
          }
          const bPrev = this._stripPromptParenthetical(prev.siteZh);
          const bCur = this._stripPromptParenthetical(ev.siteZh);
          const sameCoreSite =
            prev.year === ev.year &&
            bPrev.length >= 2 &&
            bCur.length >= 2 &&
            (bPrev.includes(bCur) || bCur.includes(bPrev));
          return sameCoreSite || (prev.year === ev.year && km < 65) || (dy <= 1 && km < 25);
        });
        if (dup) {
          // A curated journey stop outranks a nearby milestone or landmark that
          // merely mentions the person, and a full landmark sentence upgrades a
          // short multi-clause milestone fragment (e.g. "李靖平萧铣").
          const upgradeStubToLandmark =
            dup.src === 'M' &&
            ev.src === 'L' &&
            (!dup.byPersonsTag || ev.byPersonsTag) &&
            dup.textZh.length <= 9 &&
            ev.textZh.length >= dup.textZh.length + 6;
          const keep =
            ev.src === 'J' || (ev.src === 'J_CO' && dup.src !== 'J') || upgradeStubToLandmark
              ? ev
              : dup;
          const drop = keep === ev ? dup : ev;
          if (drop.isMapChange) keep.isMapChange = true;
          if (drop.byPersonsTag) keep.byPersonsTag = true;
          if (drop.milestone && !keep.milestone) keep.milestone = drop.milestone;
          if (keep === ev) deduped[deduped.indexOf(dup)] = ev;
          continue;
        }
        deduped.push(ev);
      }
      deduped.sort((a, b) => a.year - b.year || (a.month || 6.5) - (b.month || 6.5));
      if (canCacheSolo && this._soloPersonEventsCache) {
        this._soloPersonEventsCache.set(profile, {
          snapRef,
          snapFull,
          hasEn,
          enRef,
          loreLoaded,
          events: deduped.map((ev) => ({ ...ev })),
        });
      }
      return deduped;
    }

    _eventsSharePlace(evA, evB) {
      if (!evA || !evB || !evA.coord || !evB.coord) return { hit: false, km: Infinity };
      const km = this.projector.greatCircleKm(evA.coord, evB.coord);
      if (km <= 45) return { hit: true, km };
      const bareA = this._stripPromptParenthetical(evA.siteZh || '').replace(/(?:郡|州|府|县|城|关)$/, '');
      const bareB = this._stripPromptParenthetical(evB.siteZh || '').replace(/(?:郡|州|府|县|城|关)$/, '');
      if (bareA.length >= 2 && bareA === bareB && km < 85) {
        return { hit: true, km };
      }
      return { hit: false, km };
    }

    _buildPersonTracksAndEvents(profiles) {
      const palette = HistoricalAtlasController.PERSON_TRACK_PALETTE;
      const isMultiReq = profiles.length >= 2;
      const peerKeys = profiles.map((p) => p.key);
      const tracks = [];
      for (let pIdx = 0; pIdx < profiles.length; pIdx++) {
        const p = profiles[pIdx];
        const color = palette[pIdx % palette.length];
        const rawEvs = this._collectPersonEvents(p, { isMulti: isMultiReq, peerKeys });
        if (!rawEvs.length) continue;
        const trackIdx = tracks.length;
        const pEvents = rawEvs.map((ev, sIdx) => ({
          ...ev,
          personIdx: trackIdx,
          personKey: p.key,
          personZh: p.zh,
          personEn: p.en,
          personColor: color,
          personStepIdx: sIdx,
          personStepNum: sIdx + 1,
        }));
        for (let i = 0; i < pEvents.length; i++) {
          pEvents[i].prevPersonEv = i > 0 ? pEvents[i - 1] : null;
        }
        tracks.push({ profile: p, color, personIdx: trackIdx, events: pEvents });
      }
      if (!tracks.length) return null;

      if (tracks.length === 1) {
        const singleEvents = tracks[0].events.map((ev, idx) => ({ ...ev, globalIdx: idx }));
        return {
          profile: tracks[0].profile,
          profiles: [tracks[0].profile],
          isMulti: false,
          tracks,
          events: singleEvents,
          sameTimeCount: 0,
          crossTimeCount: 0,
          intersectPlaces: [],
          intersectOnly: false,
        };
      }

      // Only merge & highlight true contemporaneous encounters (same place <= 45km AND |Δyear| <= 3).
      // Pair closest year/distance matches symmetrically across all track pairs (tA, tB) so 2-person and 3-person
      // chronicles match with identical precision regardless of which subset of tracks is compared.
      for (let tA = 0; tA < tracks.length; tA++) {
        for (let tB = tA + 1; tB < tracks.length; tB++) {
          const candPairs = [];
          for (const evA of tracks[tA].events) {
            for (const evB of tracks[tB].events) {
              const dy = Math.abs(evA.year - evB.year);
              if (dy > 3) continue;
              const { hit, km } = this._eventsSharePlace(evA, evB);
              if (!hit) continue;
              candPairs.push({ evA, evB, dy, km });
            }
          }
          candPairs.sort((a, b) => a.dy - b.dy || a.km - b.km);
          const usedA = new Set();
          const usedB = new Set();
          for (const { evA, evB } of candPairs) {
            if (usedA.has(evA) || usedB.has(evB)) continue;
            if (!evA._peerLinks) evA._peerLinks = {};
            if (!evB._peerLinks) evB._peerLinks = {};
            evA._peerLinks[tB] = evB;
            evB._peerLinks[tA] = evA;
            usedA.add(evA);
            usedB.add(evB);
          }
        }
      }

      const allRaw = tracks
        .flatMap((t) => t.events)
        .sort(
          (a, b) =>
            a.year - b.year ||
            (a.month || 6.5) - (b.month || 6.5) ||
            a.personIdx - b.personIdx
        );

      const merged = [];
      let sameTimeCount = 0;
      for (const evA of allRaw) {
        if (evA._mergedIntoShared) continue;
        evA._mergedIntoShared = true;
        const group = [evA];
        const usedTracks = new Set([evA.personIdx]);
        const queue = [evA];
        while (queue.length > 0) {
          const cur = queue.shift();
          if (!cur._peerLinks) continue;
          const peerIdxList = Object.keys(cur._peerLinks)
            .map(Number)
            .sort((a, b) => a - b);
          for (const tIdx of peerIdxList) {
            if (usedTracks.has(tIdx)) continue;
            const cand = cur._peerLinks[tIdx];
            if (!cand || cand._mergedIntoShared) continue;
            if (
              Math.abs(evA.year - cand.year) <= 3 &&
              this._eventsSharePlace(evA, cand).hit
            ) {
              usedTracks.add(tIdx);
              cand._mergedIntoShared = true;
              group.push(cand);
              queue.push(cand);
            }
          }
        }
        if (group.length >= 2) {
          const byChron = group
            .slice()
            .sort(
              (a, b) =>
                a.year - b.year ||
                (a.month || 6.5) - (b.month || 6.5) ||
                a.personIdx - b.personIdx
            );
          const primary = byChron[0];
          group.sort((a, b) => a.personIdx - b.personIdx);
          for (const gEv of group) {
            if (gEv !== primary) {
              gEv.coord = [primary.coord[0], primary.coord[1]];
            }
          }
          const textSource =
            byChron.find((gEv) => gEv.src === 'J') ||
            byChron.find((gEv) => gEv.src === 'M') ||
            primary;
          const participants = group.map((gEv) => ({
            profile: tracks[gEv.personIdx].profile,
            personIdx: gEv.personIdx,
            personKey: gEv.personKey,
            personZh: gEv.personZh,
            personEn: gEv.personEn,
            color: gEv.personColor,
            stepIdx: gEv.personStepIdx,
            stepNum: gEv.personStepNum,
            year: gEv.year,
            src: gEv.src,
            byPersonsTag: Boolean(gEv.byPersonsTag),
            textZh: gEv.textZh,
            textEn: gEv.textEn,
            quoteZh: gEv.quoteZh,
            quoteEn: gEv.quoteEn,
          }));
          const uniqueNotes = [];
          for (const pt of participants) {
            const norm = String(pt.textZh || '').trim();
            if (!norm) continue;
            const dup = uniqueNotes.find(
              (u) => u.textZh === norm || u.textZh.includes(norm) || norm.includes(u.textZh)
            );
            if (!dup) uniqueNotes.push(pt);
          }
          const isSameYearSharedEvent =
            group.every((gEv) => gEv.year === primary.year) &&
            (group.some((gEv) => gEv.byPersonsTag) ||
              group.every((gEv) => gEv.src !== 'J'));
          const qSource = participants.find((pt) => pt.quoteZh || pt.quoteEn) || textSource;
          const sharedEv = {
            ...primary,
            textZh: textSource.textZh,
            textEn: textSource.textEn,
            journeySourceKey: textSource.journeySourceKey,
            isSharedEncounter: true,
            isMapChange: group.some((gEv) => gEv.isMapChange),
            participants,
            distinctNotes:
              !isSameYearSharedEvent && uniqueNotes.length > 1 ? uniqueNotes : null,
            quoteZh: qSource.quoteZh || '',
            quoteEn: qSource.quoteEn || '',
            intersection: {
              kind: 'same_time',
              peers: participants.slice(1),
            },
          };
          merged.push(sharedEv);
          sameTimeCount++;
        } else {
          merged.push(evA);
        }
      }

      merged.sort(
        (a, b) =>
          a.year - b.year ||
          (a.month || 6.5) - (b.month || 6.5) ||
          a.personIdx - b.personIdx
      );
      merged.forEach((ev, idx) => {
        ev.globalIdx = idx;
      });

      return {
        profile: tracks[0].profile,
        profiles: tracks.map((t) => t.profile),
        isMulti: true,
        tracks,
        events: merged,
        sameTimeCount,
        crossTimeCount: 0,
        intersectPlaces: merged.filter((e) => e.isSharedEncounter),
      };
    }

    _resolvePersonInitialIdx(events, initialIdx) {
      if (!Array.isArray(events) || !events.length) return -1;
      if (typeof initialIdx === 'number') {
        if (!Number.isFinite(initialIdx)) return -1;
        const idx = Math.trunc(initialIdx) || 0;
        return idx >= 0 && idx < events.length ? idx : -1;
      }
      if (initialIdx && typeof initialIdx === 'object' && typeof initialIdx.idx === 'number') {
        if (!Number.isFinite(initialIdx.idx)) return -1;
        const idx = Math.trunc(initialIdx.idx) || 0;
        return idx >= 0 && idx < events.length ? idx : -1;
      }
      if (initialIdx && typeof initialIdx === 'object' && Number.isFinite(initialIdx.nearYear)) {
        const targetYear = initialIdx.nearYear;
        let bestIdx = -1;
        let bestDiff = Infinity;
        for (let i = 0; i < events.length; i++) {
          const ev = events[i];
          if (!ev || !Number.isFinite(ev.year)) continue;
          const diff = Math.abs(ev.year - targetYear);
          if (diff < bestDiff) {
            bestDiff = diff;
            bestIdx = i;
          }
        }
        return bestDiff <= 30 ? bestIdx : -1;
      }
      return -1;
    }

    openPersonChronicle(personOrQuery, initialIdx = -1) {
      const profiles = this._resolvePersonProfiles(personOrQuery);
      const expectedCount = Array.isArray(personOrQuery)
        ? personOrQuery.length
        : typeof personOrQuery === 'string' && personOrQuery.includes(',')
          ? personOrQuery.split(',').filter((s) => s.trim()).length
          : 1;
      const openSeq = (this._personOpenSeq = (this._personOpenSeq || 0) + 1);
      const hasAdhoc =
        profiles.length > 0 &&
        profiles.some((p) => p && p.isMonarch && String(p.key || '').startsWith('adhoc_'));
      if (
        !this._isLoreDetailLoaded() &&
        (!profiles.length || profiles.length < expectedCount || hasAdhoc)
      ) {
        this._ensureLoreDetail().then(() => {
          if (this._isLoreDetailLoaded() && openSeq === this._personOpenSeq) {
            this.openPersonChronicle(personOrQuery, initialIdx);
          }
        });
        return true;
      }
      if (!profiles.length) return false;
      const state = this._buildPersonTracksAndEvents(profiles);
      if (!state || !state.events.length || (!this._isLoreDetailLoaded() && state.profiles.length < profiles.length)) {
        if (!this._isLoreDetailLoaded()) {
          this._ensureLoreDetail().then(() => {
            if (this._isLoreDetailLoaded() && openSeq === this._personOpenSeq) {
              this.openPersonChronicle(personOrQuery, initialIdx);
            }
          });
          return true;
        }
        if (!state || !state.events.length) return false;
      }
      const { events } = state;
      if (this.activeCorridorFocus && typeof this.clearCorridorFocus === 'function') {
        this.clearCorridorFocus();
      }
      const stateKey = state.profiles.map((p) => p.key).join(',');

      if (!this._fullSnapshotsLoaded) {
        this._ensureFullSnapshots().then(() => {
          if (
            this.activePerson &&
            this.activePerson.profiles.map((p) => p.key).join(',') === stateKey
          ) {
            this._renderPersonChronicleCard(true);
          }
        });
      }
      let openedIdx = -1;
      if (!this._isLoreDetailLoaded()) {
        this._ensureLoreDetail().then(() => {
          if (
            this.activePerson &&
            this.activePerson.profiles.map((p) => p.key).join(',') === stateKey
          ) {
            const compare = this._personCompare;
            const prevIdx = this.activePersonEventIdx;
            const prevEv =
              prevIdx >= 0 && Array.isArray(this.activePerson.events)
                ? this.activePerson.events[prevIdx]
                : null;
            const userNavigated = prevIdx !== openedIdx && Boolean(prevEv);
            const refreshedProfiles = this._resolvePersonProfiles(stateKey);
            const activeProfiles =
              refreshedProfiles.length === profiles.length ? refreshedProfiles : profiles;
            const rebuilt = this._buildPersonTracksAndEvents(activeProfiles);
            if (rebuilt && rebuilt.events.length) {
              this.activePerson = rebuilt;
              if (this._personCompare) this._personCompare.state = rebuilt;
              if (userNavigated) {
                const matchedIdx = rebuilt.events.findIndex(
                  (e) =>
                    e.year === prevEv.year &&
                    e.siteZh === prevEv.siteZh &&
                    (e.personKey === prevEv.personKey ||
                      (e.isSharedEncounter &&
                        Array.isArray(e.participants) &&
                        e.participants.some((pt) => pt.personKey === prevEv.personKey)))
                );
                this.activePersonEventIdx =
                  matchedIdx >= 0 ? matchedIdx : Math.min(prevIdx, rebuilt.events.length - 1);
              } else {
                const resolvedIdx = this._resolvePersonInitialIdx(rebuilt.events, initialIdx);
                if (resolvedIdx >= 0) {
                  this.activePersonEventIdx = resolvedIdx;
                  const targetEv = rebuilt.events[resolvedIdx];
                  if (targetEv && targetEv.dynasty) {
                    this._inPersonSync = true;
                    this.jumpToYear(this._clampYearToDynasty(targetEv.dynasty, targetEv.year));
                    this._inPersonSync = false;
                  }
                }
              }
            }
            this._renderPersonPinsOverlay();
            this._renderPersonChronicleCard(true);
            if (Number.isInteger(compare?.stopYear) && this._isLoreDetailLoaded()) {
              this._refreshCompareSuggestions(compare);
            }
          }
        });
      }
      if (
        this.locale === 'en' &&
        (!this.enLocale || !this.enLocale.dict || !Object.keys(this.enLocale.dict).length)
      ) {
        this._ensureEnglishLocale().then(() => {
          if (
            this.activePerson &&
            this.activePerson.profiles.map((p) => p.key).join(',') === stateKey
          ) {
            const rebuilt = this._buildPersonTracksAndEvents(profiles);
            if (rebuilt) {
              this.activePerson = rebuilt;
              if (this._personCompare) this._personCompare.state = rebuilt;
            }
            this._renderPersonPinsOverlay();
            this._renderPersonChronicleCard(true);
          }
        });
      }

      this._recordGestureClick();
      this._dismissTraceOnboarding();
      this.stopAutoplay();
      if (this.activePolity && typeof this.closePolity === 'function') this.closePolity();
      if (this.eraFocus && typeof this.clearEraFocus === 'function') this.clearEraFocus();
      if (this.challenge) this.stopChallenge(true);
      if (typeof this.clearCustomRoute === 'function') this.clearCustomRoute();
      this.closeMilestoneBalloon();
      if (typeof this._clearActiveTrace === 'function') this._clearActiveTrace();
      if (this.ghostTimer) {
        clearTimeout(this.ghostTimer);
        this.ghostTimer = null;
      }
      if (this.grpGhostDiff) this.grpGhostDiff.innerHTML = '';
      if (this.hoverTip) {
        this.hoverTip.classList.add('is-hidden');
        this.hoverTip.classList.remove('is-interactive');
      }

      if (this._personCompare) this._closeQuickSearch();
      this.activePerson = state;
      if (state.profile && state.profile.isStory) {
        this._returnStoryState = null;
        this._returnMilestoneState = null;
      } else {
        this._returnStoryState =
          initialIdx &&
          typeof initialIdx === 'object' &&
          initialIdx.returnStory &&
          initialIdx.returnStory.key
            ? initialIdx.returnStory
            : null;
        this._returnMilestoneState =
          initialIdx &&
          typeof initialIdx === 'object' &&
          initialIdx.returnMilestone &&
          initialIdx.returnMilestone.dynastyKey
            ? initialIdx.returnMilestone
            : null;
      }
      this.activePersonEventIdx = this._resolvePersonInitialIdx(events, initialIdx);
      openedIdx = this.activePersonEventIdx;
      this._scheduleUrlSync();

      const cardEl = this._id('genealogy-card');
      if (cardEl) cardEl.classList.remove('is-hidden');
      const vf = this._id('viewport-frame');
      if (vf) vf.classList.add('has-active-genealogy', 'has-active-person');
      this._syncImmersivePaneState();

      const defaultAnchorEv =
        this.activePersonEventIdx >= 0
          ? events[this.activePersonEventIdx]
          : events.find((e) => e.isSharedEncounter) || events[0];
      this._inPersonSync = true;
      this._runWithDeferredTypography(() => {
        if (defaultAnchorEv) {
          this.jumpToYear(this._clampYearToDynasty(defaultAnchorEv.dynasty, defaultAnchorEv.year));
        }
        this._renderPersonPinsOverlay();
      });
      this._inPersonSync = false;
      this._renderPersonChronicleCard();
      this._syncDocumentSeoMeta();

      if (this.activePersonEventIdx >= 0) {
        const initEv = events[this.activePersonEventIdx];
        if (state.isMulti) {
          const multiLegs = this._getMultiStepLegs(state, this.activePersonEventIdx, initEv);
          if (multiLegs.length) {
            this._framePersonOverview([
              ...multiLegs.map((l) => ({ coord: l.fromCoord })),
              initEv,
            ]);
          } else {
            this._flyToPersonEvent(initEv);
          }
        } else {
          const legOrigin = this._getSoloStepOriginCoord(
            state,
            events,
            this.activePersonEventIdx,
            initEv
          );
          const prongPts = Array.isArray(initEv.prongs)
            ? initEv.prongs
                .filter((p) => p && Array.isArray(p.fromCoord))
                .map((p) => ({ coord: p.fromCoord }))
            : [];
          if (legOrigin || prongPts.length) {
            this._framePersonOverview([
              ...(legOrigin ? [{ coord: legOrigin }] : []),
              ...prongPts,
              initEv,
            ]);
          } else {
            this._flyToPersonEvent(initEv);
          }
        }
      } else {
        this._framePersonOverview();
      }
      return true;
    }

    openJourneyAsPerson(journeyKey, stopIdx = -1) {
      const normStopIdx =
        typeof stopIdx === 'number' && Number.isFinite(stopIdx)
          ? Math.trunc(stopIdx) || 0
          : -1;
      const needDetail = !this._isLoreDetailLoaded();
      if (!this.openPersonChronicle(journeyKey, -1)) {
        if (needDetail) {
          this._ensureLoreDetail().then(() => {
            if (this._isLoreDetailLoaded()) {
              this.openJourneyAsPerson(journeyKey, normStopIdx);
            }
          });
          return true;
        }
        return false;
      }
      const applyStop = () => {
        if (
          normStopIdx >= 0 &&
          this.activePerson &&
          this.activePerson.profile &&
          this.activePerson.profile.key === journeyKey &&
          this.activePerson.events.length
        ) {
          const matchIdx = this.activePerson.events.findIndex((ev) => ev.journeyStopIdx === normStopIdx);
          const targetIdx =
            matchIdx >= 0 ? matchIdx : Math.min(this.activePerson.events.length - 1, normStopIdx);
          this.selectPersonEvent(targetIdx, true);
        }
      };
      if (normStopIdx >= 0) {
        if (needDetail) {
          this._ensureLoreDetail().then(applyStop);
        } else {
          applyStop();
        }
      }
      return true;
    }

    _personAutoplayTick() {
      if (this.narrating && this._narratorSpeaking) return;
      if (!this.activePerson || this.activePersonEventIdx + 1 >= this.activePerson.events.length) {
        this._stopPersonAutoplay();
        return;
      }
      this.stepPersonEvent(1);
    }

    togglePersonAutoplay() {
      if (!this.activePerson || !this.activePerson.events.length) return;
      if (this.personTimer) {
        this._stopPersonAutoplay();
        return;
      }
      if (this.playing) {
        this.stopAutoplay();
      }
      if (this.activePerson.events.length <= 1) {
        this.selectPersonEvent(0, true);
        return;
      }
      if (
        this.activePersonEventIdx < 0 ||
        this.activePersonEventIdx >= this.activePerson.events.length - 1
      ) {
        this.selectPersonEvent(0, true);
      }
      this.personTimer = setInterval(
        () => this._personAutoplayTick(),
        this._personAutoplayIntervalMs()
      );
      this._updateAutoplayUi();
      if (this.narrating && typeof this.speakCurrentState === 'function') {
        this.speakCurrentState({ forceIntro: true });
      }
    }

    selectPersonEvent(idx, panCamera = true) {
      if (!this.activePerson || !this.activePerson.events.length) return;
      const rawIdx = Number(idx);
      if (!Number.isFinite(rawIdx)) return;
      const normIdx = Math.trunc(rawIdx) || 0;
      this._scheduleUrlSync();
      const events = this.activePerson.events;
      if (normIdx < 0) {
        this.activePersonEventIdx = -1;
        this._renderPersonPinsOverlay();
        this._renderPersonChronicleCard(true);
        if (panCamera) {
          this._framePersonOverview(null);
        }
        return;
      }
      const clamped = Math.max(0, Math.min(events.length - 1, normIdx));
      this.activePersonEventIdx = clamped;
      const ev = events[clamped];
      if (typeof window !== 'undefined' && window.innerWidth <= 900) {
        const cardEl = this._id('genealogy-card');
        if (
          cardEl &&
          cardEl.classList &&
          cardEl.classList.contains('is-sheet-expanded') &&
          typeof this.toggleGenealogySheetExpand === 'function'
        ) {
          this.toggleGenealogySheetExpand(false);
        }
      }
      this.closeMilestoneBalloon();
      this._inPersonSync = true;
      this._runWithDeferredTypography(() => {
        this.jumpToYear(this._clampYearToDynasty(ev.dynasty, ev.year));
        this._renderPersonPinsOverlay();
      });
      this._inPersonSync = false;
      this._renderPersonChronicleCard(true);
      if (panCamera) {
        if (this.activePerson.isMulti) {
          const multiLegs = this._getMultiStepLegs(this.activePerson, clamped, ev);
          const nearPeers = this._getSimultaneousPeerAnchors(this.activePerson, clamped, ev).filter(
            (anc) =>
              anc &&
              anc.ev &&
              Array.isArray(anc.ev.coord) &&
              this.projector.greatCircleKm(ev.coord, anc.ev.coord) <= 880
          );
          if (multiLegs.length || nearPeers.length) {
            this._framePersonOverview([
              ...multiLegs.map((l) => ({ coord: l.fromCoord })),
              ...nearPeers.map((anc) => ({ coord: anc.ev.coord })),
              ev,
            ]);
          } else {
            this._flyToPersonEvent(ev);
          }
        } else {
          const legOrigin = this._getSoloStepOriginCoord(
            this.activePerson,
            events,
            clamped,
            ev
          );
          const prongPts = Array.isArray(ev.prongs)
            ? ev.prongs
                .filter((p) => p && Array.isArray(p.fromCoord))
                .map((p) => ({ coord: p.fromCoord }))
            : [];
          if (legOrigin || prongPts.length) {
            this._framePersonOverview([
              ...(legOrigin ? [{ coord: legOrigin }] : []),
              ...prongPts,
              ev,
            ]);
          } else {
            this._flyToPersonEvent(ev);
          }
        }
      }
    }

    _getSoloStepOriginCoord(activePerson, events, curIdx, curEv) {
      if (!activePerson || activePerson.isMulti || curIdx < 0 || !curEv) return null;
      const profile = activePerson.profile || {};
      const isStory = Boolean(profile.isStory);
      if (isStory) {
        return Array.isArray(curEv.fromCoord) ? curEv.fromCoord : null;
      }
      if (curIdx > 0) {
        const prevEv = events[curIdx - 1];
        const isScrapedBio = !profile.journeyKey && !profile.isRelic;
        const yearGap = prevEv ? Math.abs((curEv.year || 0) - (prevEv.year || 0)) : 0;
        if (isScrapedBio && !curEv.fromCoord && yearGap > 6) {
          return null;
        }
        if (
          prevEv &&
          Array.isArray(prevEv.coord) &&
          Math.hypot(prevEv.coord[0] - curEv.coord[0], prevEv.coord[1] - curEv.coord[1]) > 0.08
        ) {
          const keepsCuratedLeg =
            Boolean(curEv.via || curEv.fromCoord) &&
            curEv.prevStopCoord &&
            Math.hypot(
              prevEv.coord[0] - curEv.prevStopCoord[0],
              prevEv.coord[1] - curEv.prevStopCoord[1]
            ) < 1.2;
          return keepsCuratedLeg && Array.isArray(curEv.fromCoord) ? curEv.fromCoord : prevEv.coord;
        }
      }
      return null;
    }

    _getSimultaneousPeerAnchors(activePerson, curIdx, curEv) {
      if (!activePerson || !activePerson.isMulti || curIdx < 0 || !curEv) return [];
      const allTracks = Array.isArray(activePerson.tracks) ? activePerson.tracks : [];
      const events = Array.isArray(activePerson.events) ? activePerson.events : [];
      const presentPersonIdxs = new Set(
        curEv.isSharedEncounter && Array.isArray(curEv.participants)
          ? curEv.participants.map((p) => p.personIdx)
          : [curEv.personIdx]
      );
      const anchors = [];
      for (const tr of allTracks) {
        if (!tr || presentPersonIdxs.has(tr.personIdx)) continue;
        const span = tr.profile && Array.isArray(tr.profile.span) ? tr.profile.span : null;
        if (span && (curEv.year < span[0] - 2 || curEv.year > span[1] + 2)) continue;
        let bestPriorIdx = -1;
        let bestPriorScore = Infinity;
        let bestNearFutureIdx = -1;
        events.forEach((ev, idx) => {
          if (idx === curIdx) return;
          const involves =
            ev.personIdx === tr.personIdx ||
            (ev.isSharedEncounter &&
              Array.isArray(ev.participants) &&
              ev.participants.some((p) => p.personIdx === tr.personIdx));
          if (!involves) return;
          const diff = curEv.year - ev.year;
          if (idx < curIdx && diff >= 0 && diff <= 22) {
            const score = diff - idx * 0.001;
            if (score < bestPriorScore) {
              bestPriorScore = score;
              bestPriorIdx = idx;
            }
          } else if (
            idx > curIdx &&
            ev.year - curEv.year >= 0 &&
            ev.year - curEv.year <= 2 &&
            bestNearFutureIdx < 0
          ) {
            bestNearFutureIdx = idx;
          }
        });
        const bestIdx = bestPriorIdx >= 0 ? bestPriorIdx : bestNearFutureIdx;
        if (bestIdx >= 0) {
          anchors.push({
            personIdx: tr.personIdx,
            eventIdx: bestIdx,
            ev: events[bestIdx],
            profile: tr.profile,
            color: tr.color || '#355470',
          });
        }
      }
      return anchors;
    }

    _getMultiStepLegs(activePerson, curIdx, curEv) {
      if (!activePerson || !activePerson.isMulti || curIdx < 0 || !curEv) return [];
      const allTracks = Array.isArray(activePerson.tracks) ? activePerson.tracks : [];
      const parts =
        curEv.isSharedEncounter && Array.isArray(curEv.participants)
          ? curEv.participants
          : [
              {
                personIdx: curEv.personIdx,
                stepIdx: curEv.personStepIdx,
                color: curEv.personColor || '#bd2d22',
              },
            ];
      const rawLegs = [];
      for (const pt of parts) {
        if (pt.stepIdx === undefined || pt.stepIdx <= 0) continue;
        const tr = allTracks.find((t) => t.personIdx === pt.personIdx);
        if (!tr || !Array.isArray(tr.events)) continue;
        const prevTrackEv = tr.events[pt.stepIdx - 1];
        const curTrackEv = tr.events[pt.stepIdx] || curEv;
        if (
          !prevTrackEv ||
          !Array.isArray(prevTrackEv.coord) ||
          Math.hypot(
            prevTrackEv.coord[0] - curEv.coord[0],
            prevTrackEv.coord[1] - curEv.coord[1]
          ) <= 0.08
        ) {
          continue;
        }
        const keepsCuratedLeg =
          Boolean(curTrackEv.via || curTrackEv.fromCoord) &&
          curTrackEv.prevStopCoord &&
          Math.hypot(
            prevTrackEv.coord[0] - curTrackEv.prevStopCoord[0],
            prevTrackEv.coord[1] - curTrackEv.prevStopCoord[1]
          ) < 1.2;
        const fromCoord =
          keepsCuratedLeg && Array.isArray(curTrackEv.fromCoord)
            ? curTrackEv.fromCoord
            : prevTrackEv.coord;
        const evList = Array.isArray(activePerson.events) ? activePerson.events : [];
        let originIdx = evList.indexOf(prevTrackEv);
        if (originIdx < 0) {
          originIdx = evList.findIndex(
            (e, idx) =>
              idx !== curIdx &&
              e.isSharedEncounter &&
              Array.isArray(e.participants) &&
              e.participants.some(
                (p) => p.personIdx === pt.personIdx && p.stepIdx === pt.stepIdx - 1
              )
          );
        }
        if (originIdx < 0) {
          originIdx = evList.findIndex(
            (e, idx) =>
              idx !== curIdx &&
              e.personIdx === pt.personIdx &&
              Math.hypot(e.coord[0] - fromCoord[0], e.coord[1] - fromCoord[1]) < 0.35
          );
        }
        rawLegs.push({
          personIdx: pt.personIdx,
          originIdx,
          color: pt.color || tr.color || '#bd2d22',
          fromCoord,
          toCoord: curEv.coord,
          via: keepsCuratedLeg ? curTrackEv.via || null : null,
        });
      }
      for (let i = 0; i < rawLegs.length; i++) {
        const leg = rawLegs[i];
        const sameOriginPeers = rawLegs.filter(
          (other) =>
            Math.hypot(
              other.fromCoord[0] - leg.fromCoord[0],
              other.fromCoord[1] - leg.fromCoord[1]
            ) < 0.35
        );
        const peerPos = sameOriginPeers.indexOf(leg);
        leg.bias =
          sameOriginPeers.length > 1
            ? (peerPos - (sameOriginPeers.length - 1) * 0.5) * 9.5
            : 0;
      }
      return rawLegs;
    }

    _getNavigablePersonEventIdxs() {
      if (!this.activePerson || !Array.isArray(this.activePerson.events)) return [];
      return this.activePerson.events.map((_, idx) => idx);
    }

    stepPersonEvent(delta) {
      const navIdxs = this._getNavigablePersonEventIdxs();
      if (!navIdxs.length) return;
      const len = navIdxs.length;
      const pos = navIdxs.indexOf(this.activePersonEventIdx);
      const next =
        pos < 0
          ? delta >= 0
            ? navIdxs[0]
            : navIdxs[len - 1]
          : navIdxs[(pos + delta + len) % len];
      this.selectPersonEvent(next, true);
    }

    _getPersonVisibleTopFrac() {
      if (typeof window === 'undefined' || window.innerWidth > 900) return 1;
      const vf = this._id('viewport-frame');
      const cardEl = this._id('genealogy-card');
      if (
        vf &&
        cardEl &&
        typeof vf.getBoundingClientRect === 'function' &&
        typeof cardEl.getBoundingClientRect === 'function' &&
        !cardEl.classList.contains('is-hidden')
      ) {
        const vfRect = vf.getBoundingClientRect();
        const cRect = cardEl.getBoundingClientRect();
        if (vfRect.height > 80 && cRect.height > 20 && cRect.top > vfRect.top + vfRect.height * 0.2) {
          return Math.max(0.38, Math.min(0.9, (cRect.top - vfRect.top - 10) / vfRect.height));
        }
      }
      return this.genealogySheetExpanded ? 0.38 : 0.56;
    }

    _getVisiblePersonTracks() {
      if (!this.activePerson) return [];
      const { tracks, isMulti, events } = this.activePerson;
      if (!Array.isArray(tracks) || !tracks.length) {
        return [{ color: '#bd2d22', personIdx: 0, events: events || [] }];
      }
      if (!isMulti || tracks.length <= 1) return tracks;

      const curIdx = this.activePersonEventIdx;
      const curEv = curIdx >= 0 ? events[curIdx] : null;
      const curDynKey =
        (curEv && curEv.dynasty && curEv.dynasty.key) ||
        (this.dynasties[this.dynastyIdx] && this.dynasties[this.dynastyIdx].key) ||
        '';
      const spans = tracks.map((tr) => {
        const yrs = (tr.events || []).map((e) => e.year);
        return yrs.length ? [Math.min(...yrs), Math.max(...yrs)] : [this.year, this.year];
      });

      const primaryIdxs = new Set();
      if (curEv) {
        if (curEv.isSharedEncounter && Array.isArray(curEv.participants)) {
          curEv.participants.forEach((pt) => primaryIdxs.add(pt.personIdx));
        } else if (curEv.personIdx !== undefined) {
          primaryIdxs.add(curEv.personIdx);
        }
      }
      if (!primaryIdxs.size && curDynKey) {
        tracks.forEach((tr, idx) => {
          if ((tr.events || []).some((e) => e.dynasty && e.dynasty.key === curDynKey)) {
            primaryIdxs.add(idx);
          }
        });
      }
      if (!primaryIdxs.size) {
        let bestIdx = 0;
        let bestDist = Infinity;
        spans.forEach(([y0, y1], idx) => {
          const d = this.year < y0 ? y0 - this.year : this.year > y1 ? this.year - y1 : 0;
          if (d < bestDist) {
            bestDist = d;
            bestIdx = idx;
          }
        });
        primaryIdxs.add(bestIdx);
      }

      return tracks.filter((tr, idx) => {
        if (primaryIdxs.has(idx)) return true;
        if (
          curDynKey &&
          (tr.events || []).some((e) => e.dynasty && e.dynasty.key === curDynKey)
        ) {
          return true;
        }
        const [b0, b1] = spans[idx];
        for (const pIdx of primaryIdxs) {
          const [a0, a1] = spans[pIdx];
          if (a1 + 30 >= b0 && b1 + 30 >= a0) return true;
        }
        return false;
      });
    }

    _framePersonOverview(subsetEvents = null) {
      if (!this.activePerson || !this.activePerson.events.length) return;
      const evList =
        Array.isArray(subsetEvents) && subsetEvents.length
          ? subsetEvents
          : this.activePerson.events;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const ev of evList) {
        const [sx, sy] = this.projector.toScreen(ev.coord[0], ev.coord[1]);
        if (sx < minX) minX = sx;
        if (sx > maxX) maxX = sx;
        if (sy < minY) minY = sy;
        if (sy > maxY) maxY = sy;
      }
      const cx = (minX + maxX) * 0.5;
      const cy = (minY + maxY) * 0.5;
      const aspect = this._getViewportAspect();
      // Embeds keep the place/person card at the top right like desktop, not as a bottom sheet.
      const isDesktop = typeof window === 'undefined' || window.innerWidth > 900 || Boolean(this.embed);
      if (!isDesktop) {
        const visTopFrac = this._getPersonVisibleTopFrac();
        const availFrac = Math.max(0.32, visTopFrac - 0.1);
        const midFrac = 0.055 + availFrac * 0.5;
        const effAspect = Math.max(0.34, aspect * availFrac);
        const spanW = Math.max(maxX - minX + 125, (maxY - minY + 86) / effAspect) * 1.12;
        const w = Math.max(300, Math.min(1380, spanW));
        const h = w * aspect;
        this._animateCameraTo({ x: cx - w * 0.5, y: cy - h * midFrac, w, h });
        return;
      }
      const spanW =
        Math.max((maxX - minX + 115) / 0.45, (maxY - minY + 115) / (aspect * 0.84)) * 1.06;
      const w = Math.max(340, Math.min(1060, spanW));
      const h = w * aspect;
      this._animateCameraTo({
        x: Math.max(-160, Math.min(1000 - w * 0.55, cx - w * 0.475)),
        y: Math.max(-110, Math.min(700 - h + 130, cy - h * 0.46)),
        w,
        h,
      });
    }

    _flyToPersonEvent(ev) {
      if (!ev || !ev.coord) return;
      const isStory = Boolean(
        this.activePerson && this.activePerson.profile && this.activePerson.profile.isStory
      );
      const pts = [this.projector.toScreen(ev.coord[0], ev.coord[1])];
      if (isStory && Array.isArray(ev.fromCoord)) {
        pts.push(this.projector.toScreen(ev.fromCoord[0], ev.fromCoord[1]));
      }
      let minX = pts[0][0];
      let maxX = pts[0][0];
      let minY = pts[0][1];
      let maxY = pts[0][1];
      for (const [px, py] of pts) {
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
      const tx = (minX + maxX) * 0.5;
      const ty = (minY + maxY) * 0.5;
      const spanX = maxX - minX;
      const spanY = maxY - minY;
      const aspect = this._getViewportAspect();
      // Embeds keep the place/person card at the top right like desktop, not as a bottom sheet.
      const isDesktop = typeof window === 'undefined' || window.innerWidth > 900 || Boolean(this.embed);
      if (!isDesktop) {
        const visTopFrac = this._getPersonVisibleTopFrac();
        const fitW =
          pts.length > 1
            ? Math.max((spanX + 96) * 1.15, (spanY + 76) / Math.max(0.32, aspect * visTopFrac * 0.78))
            : 0;
        const w = Math.max(320, Math.min(620, Math.max(Math.min(this.camera.w, 460), fitW)));
        const h = w * aspect;
        this._animateCameraTo({ x: tx - w * 0.5, y: ty - h * (visTopFrac * 0.5), w, h });
        return;
      }
      const fitW =
        pts.length > 1
          ? Math.max((spanX + 115) / 0.48, (spanY + 95) / (aspect * 0.78))
          : 0;
      const w = Math.max(340, Math.min(640, Math.max(Math.min(this.camera.w, 480), fitW)));
      const h = w * aspect;
      this._animateCameraTo({ x: tx - w * 0.39, y: ty - h * 0.48, w, h });
    }

    _findNearestPersonPin(clientX, clientY, maxPx = 26) {
      if (!this.activePerson || !this.grpJourney || !this.svg) return null;
      const rect = this._cameraViewportRect || this.svg.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      this._cameraViewportRect = rect;
      const screenScale = Math.min(rect.width / this.camera.w, rect.height / this.camera.h);
      const padX = (rect.width - this.camera.w * screenScale) * 0.5;
      const padY = (rect.height - this.camera.h * screenScale) * 0.5;
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const z = 1000 / this.camera.w;
      const boost = vw <= 640 ? 1.46 : vw <= 900 ? 1.22 : 1.0;
      const localToPx = Math.max((1 / Math.sqrt(z)) * boost, 0.92 / Math.max(0.12, screenScale)) * screenScale;

      let bestNode = null;
      let bestDist = maxPx;
      this.grpJourney.querySelectorAll('.journey-node[data-stop-idx]').forEach((jn) => {
        const sx = parseFloat(jn.getAttribute('data-x'));
        const sy = parseFloat(jn.getAttribute('data-y'));
        const ox = parseFloat(jn.getAttribute('data-ox') || '0');
        const oy = parseFloat(jn.getAttribute('data-oy') || '0');
        if (Number.isNaN(sx) || Number.isNaN(sy)) return;
        const px = rect.left + padX + (sx - this.camera.x) * screenScale + ox * localToPx;
        const py = rect.top + padY + (sy - this.camera.y) * screenScale + oy * localToPx;
        const d = Math.hypot(clientX - px, clientY - py);
        if (d <= bestDist) {
          bestDist = d;
          bestNode = jn;
        }
      });
      return bestNode;
    }

    _renderPersonPinsOverlay() {
      if (!this.grpJourney) return;
      this.grpJourney.innerHTML = '';
      const vf = this._id('viewport-frame');
      if (!this.activePerson) {
        if (vf) vf.classList.remove('has-person-overview-lines');
        return;
      }

      const { events, tracks, isMulti, profile } = this.activePerson;
      const isStory = Boolean(profile && profile.isStory);
      const curIdx = this.activePersonEventIdx;
      const curEv = curIdx >= 0 ? events[curIdx] : null;
      const soloOriginCoord = this._getSoloStepOriginCoord(
        this.activePerson,
        events,
        curIdx,
        curEv
      );
      let stepOriginIdx = -1;
      if (!isMulti && curIdx >= 0 && curEv && soloOriginCoord) {
        if (isStory) {
          stepOriginIdx =
            typeof curEv.fromStopIdx === 'number' && curEv.fromStopIdx >= 0
              ? curEv.fromStopIdx
              : -1;
        } else if (curIdx > 0) {
          stepOriginIdx = curIdx - 1;
        } else {
          stepOriginIdx = events.findIndex(
            (e, i) =>
              i !== curIdx &&
              Math.hypot(e.coord[0] - soloOriginCoord[0], e.coord[1] - soloOriginCoord[1]) < 0.35
          );
        }
      }
      const multiLegs = isMulti ? this._getMultiStepLegs(this.activePerson, curIdx, curEv) : [];
      const peerSyncAnchors = isMulti
        ? this._getSimultaneousPeerAnchors(this.activePerson, curIdx, curEv)
        : [];
      const peerSyncByIdx = new Map();
      for (const anc of peerSyncAnchors) {
        if (!anc || anc.eventIdx < 0) continue;
        if (!peerSyncByIdx.has(anc.eventIdx)) peerSyncByIdx.set(anc.eventIdx, []);
        peerSyncByIdx.get(anc.eventIdx).push(anc);
      }
      const prongOriginIdxs =
        !isMulti && isStory && curEv && Array.isArray(curEv.prongs)
          ? curEv.prongs
              .map((p) => (p && typeof p.fromStopIdx === 'number' ? p.fromStopIdx : -1))
              .filter((idx) => idx >= 0)
          : [];
      const stepOriginIdxSet = new Set(
        isMulti
          ? multiLegs.map((l) => l.originIdx).filter((idx) => idx >= 0)
          : [...(stepOriginIdx >= 0 ? [stepOriginIdx] : []), ...prongOriginIdxs]
      );
      const isOriginIdx = (i) => stepOriginIdxSet.has(i);
      const activeEraTracks = this._getVisiblePersonTracks();
      const activeEraPersonIdxs = new Set(activeEraTracks.map((t) => t.personIdx));
      const isTrackDimmed = (pIdx) =>
        Boolean(isMulti && curIdx >= 0 && !activeEraPersonIdxs.has(pIdx));
      const rawPts = events.map((ev) => this.projector.toScreen(ev.coord[0], ev.coord[1]));

      // Compute zoom-invariant screen-space cluster offsets so co-located pins (e.g. Chang'an ① ②)
      // never overlap at ANY zoom level on Desktop or Mobile while preserving exact data-x/data-y
      // for _rescaleSvgTypography's automatic city label culling.
      const clusters = rawPts.map(([sx, sy], i) => {
        const peers = [];
        rawPts.forEach(([ox, oy], j) => {
          if (Math.hypot(ox - sx, oy - sy) < 6.5) peers.push(j);
        });
        if (isMulti) {
          const sharedPeer = peers.find((pIdx) => events[pIdx] && events[pIdx].isSharedEncounter);
          if (peers.includes(curIdx)) {
            return {
              ox: 0,
              oy: 0,
              ringR: 0,
              isPrimary: i === curIdx,
              isMultiCanonical: i === curIdx,
              isCrossEraShared: false,
              stackCount: peers.length,
              stackPeers: peers,
              peers,
            };
          }
          const syncPeer =
            curIdx >= 0 ? peers.find((pIdx) => peerSyncByIdx.has(pIdx)) : undefined;
          if (syncPeer !== undefined) {
            return {
              ox: 0,
              oy: 0,
              ringR: 0,
              isPrimary: i === syncPeer,
              isMultiCanonical: i === syncPeer,
              isCrossEraShared: false,
              stackCount: peers.length,
              stackPeers: peers,
              peers,
            };
          }
          const originPeer =
            curIdx >= 0 ? peers.find((pIdx) => stepOriginIdxSet.has(pIdx)) : undefined;
          if (originPeer !== undefined) {
            return {
              ox: 0,
              oy: 0,
              ringR: 0,
              isPrimary: i === originPeer,
              isMultiCanonical: i === originPeer,
              isCrossEraShared: false,
              stackCount: peers.length,
              stackPeers: peers,
              peers,
            };
          }
          if (sharedPeer !== undefined) {
            return {
              ox: 0,
              oy: 0,
              ringR: 0,
              isPrimary: i === sharedPeer,
              isMultiCanonical: i === sharedPeer,
              isCrossEraShared: false,
              stackCount: peers.length,
              stackPeers: peers,
              peers,
            };
          }
          const myPersonIdx = events[i]?.personIdx;
          const samePersonPeers = peers.filter((pIdx) => events[pIdx]?.personIdx === myPersonIdx);
          const firstForPerson = samePersonPeers[0];
          const distinctPersons = Array.from(
            new Set(peers.map((pIdx) => events[pIdx]?.personIdx))
          ).sort((a, b) => a - b);
          const pPos = distinctPersons.indexOf(myPersonIdx);
          const ox =
            distinctPersons.length > 1 ? (pPos - (distinctPersons.length - 1) * 0.5) * 8.2 : 0;
          return {
            ox,
            oy: 0,
            ringR: 0,
            isPrimary: i === peers[0],
            isMultiCanonical: i === firstForPerson,
            isCrossEraShared: distinctPersons.length > 1,
            stackCount: samePersonPeers.length,
            stackPeers: samePersonPeers,
            peers,
          };
        }
        if (peers.length <= 1) {
          return {
            ox: 0,
            oy: 0,
            ringR: 0,
            canonicalIdx: i,
            isPrimary: true,
            isMultiCanonical: true,
            isSoloCanonical: true,
            stackCount: 1,
            stackPeers: peers,
            peers,
          };
        }
        if (!isStory) {
          const canonicalSolo = peers.includes(curIdx)
            ? curIdx
            : stepOriginIdx >= 0 && peers.includes(stepOriginIdx)
              ? stepOriginIdx
              : peers[0];
          return {
            ox: 0,
            oy: 0,
            ringR: 0,
            canonicalIdx: canonicalSolo,
            isPrimary: i === canonicalSolo,
            isMultiCanonical: true,
            isSoloCanonical: i === canonicalSolo,
            stackCount: peers.length,
            stackPeers: peers,
            peers,
          };
        }
        const pos = peers.indexOf(i);
        if (peers.length === 2) {
          return {
            ox: pos === 0 ? -8.6 : 8.6,
            oy: 0,
            ringR: 2,
            isPrimary: pos === 0,
            isMultiCanonical: true,
            isSoloCanonical: true,
            stackCount: 1,
            stackPeers: [i],
            peers,
          };
        }
        const ringR = Math.max(9.6, 8.3 / Math.sin(Math.PI / peers.length));
        const angle = -Math.PI * 0.75 + (pos / peers.length) * Math.PI * 2;
        return {
          ox: Math.cos(angle) * ringR,
          oy: Math.sin(angle) * ringR,
          ringR,
          isPrimary: pos === 0,
          isMultiCanonical: true,
          isSoloCanonical: true,
          stackCount: 1,
          stackPeers: [i],
          peers,
        };
      });

      // 1. Render understated cartographic trajectory arcs + directional chevrons below pins
      // - Overview (curIdx < 0): render pins only (no crisscrossing full-life cobweb)
      // - Single step (curIdx >= 0): render ONLY that step's movement vector(s) (prevStop ──► curStop)
      const unnumberedOriginCoords = [];
      const renderOriginBead = (coord, labelZh, labelEn, color) => {
        unnumberedOriginCoords.push(coord);
        const [ox, oy] = this.projector.toScreen(coord[0], coord[1]);
        const og = this._svgNode(
          'g',
          {
            class: 'journey-node is-passed is-multi-bead',
            'data-x': ox.toFixed(1),
            'data-y': oy.toFixed(1),
            'data-ox': '0',
            'data-oy': '0',
            'data-base-ox': '0',
            'data-base-oy': '0',
          },
          this.grpJourney
        );
        og.style.color = color || '#7d4b36';
        const oInner = this._svgNode('g', { class: 'jn-pin-shift' }, og);
        this._svgNode(
          'circle',
          { class: 'jn-disc is-waypoint-bead', r: 4.6 },
          oInner
        );
        const oLbl = this._svgNode(
          'text',
          { class: 'jn-label', x: '0', y: '-8.2' },
          oInner
        );
        oLbl.textContent = this._mapText(
          this.locale === 'en' ? labelEn || this.trTerm(labelZh) : this._zh(labelZh)
        );
      };
      const getSoloPinCoord = (idx) => {
        const cl = clusters[idx];
        return cl && typeof cl.canonicalIdx === 'number' && events[cl.canonicalIdx]
          ? events[cl.canonicalIdx].coord
          : events[idx].coord;
      };
      const isCuratedJourney = Boolean(profile && (profile.journeyKey || profile.isRelic));
      let hasOverviewLines = false;
      if (curIdx < 0 && !isMulti && !isStory && isCuratedJourney) {
        const segments = [];
        let prevIdx = -1;
        let legCount = 0;
        for (let i = 0; i < events.length; i++) {
          const nextEv = events[i];
          if (!nextEv || !Array.isArray(nextEv.coord)) continue;
          if (prevIdx < 0) {
            prevIdx = i;
            continue;
          }
          const prevEv = events[prevIdx];
          const fromPinCoord = getSoloPinCoord(prevIdx);
          const toPinCoord = getSoloPinCoord(i);
          if (
            Math.hypot(fromPinCoord[0] - toPinCoord[0], fromPinCoord[1] - toPinCoord[1]) <= 0.08
          ) {
            prevIdx = i;
            continue;
          }
          const keepsCuratedLeg =
            Boolean(nextEv.via || nextEv.fromCoord) &&
            nextEv.prevStopCoord &&
            Math.hypot(
              prevEv.coord[0] - nextEv.prevStopCoord[0],
              prevEv.coord[1] - nextEv.prevStopCoord[1]
            ) < 1.2;
          let viaPts = keepsCuratedLeg && Array.isArray(nextEv.via) ? nextEv.via.slice() : null;
          if (
            keepsCuratedLeg &&
            Array.isArray(nextEv.fromCoord) &&
            Math.hypot(nextEv.fromCoord[0] - fromPinCoord[0], nextEv.fromCoord[1] - fromPinCoord[1]) >
              0.45
          ) {
            viaPts = [nextEv.fromCoord, ...(viaPts || [])];
          }
          const segBias = legCount % 2 === 0 ? 1.8 : -1.8;
          const segInfo = this._buildJourneySegmentInfo(
            fromPinCoord,
            toPinCoord,
            viaPts && viaPts.length ? viaPts : null,
            segBias
          );
          if (segInfo) {
            segments.push({ ...segInfo, toIdx: i });
            legCount++;
          }
          prevIdx = i;
        }
        if (segments.length) {
          hasOverviewLines = true;
          this._renderCartographicTrajectory(segments, -1, '#ad3422', false);
        }
      } else if (!isMulti) {
        if (curIdx >= 0 && curEv) {
          if (soloOriginCoord) {
            const prevEv = !isStory && curIdx > 0 ? events[curIdx - 1] : null;
            const keepsCuratedVia =
              Boolean(curEv.via) &&
              (isStory ||
                (prevEv &&
                  curEv.prevStopCoord &&
                  Math.hypot(
                    prevEv.coord[0] - curEv.prevStopCoord[0],
                    prevEv.coord[1] - curEv.prevStopCoord[1]
                  ) < 1.2));
            const segInfo = this._buildJourneySegmentInfo(
              soloOriginCoord,
              curEv.coord,
              keepsCuratedVia ? curEv.via || null : null,
              0
            );
            const mainVecColor = isStory
              ? curEv.vectorColor || curEv.campColor || '#b53826'
              : '#b53826';
            if (segInfo) {
              this._renderCartographicTrajectory(
                [{ ...segInfo, toIdx: curIdx }],
                curIdx,
                mainVecColor,
                false,
                { retreat: curEv.vectorStyle === 'retreat' }
              );
              if (isStory && stepOriginIdx < 0 && (curEv.fromLabelZh || curEv.fromLabelEn)) {
                renderOriginBead(
                  soloOriginCoord,
                  curEv.fromLabelZh,
                  curEv.fromLabelEn,
                  mainVecColor
                );
              }
            }
          }
          if (isStory && Array.isArray(curEv.prongs)) {
            for (const pr of curEv.prongs) {
              if (!pr || !Array.isArray(pr.fromCoord)) continue;
              const pSeg = this._buildJourneySegmentInfo(
                pr.fromCoord,
                curEv.coord,
                pr.via || null,
                pr.bias || 0
              );
              const pColor = pr.color || curEv.campColor || '#b53826';
              if (pSeg) {
                this._renderCartographicTrajectory(
                  [{ ...pSeg, toIdx: curIdx }],
                  curIdx,
                  pColor,
                  false,
                  { retreat: pr.style === 'retreat' }
                );
                if (
                  (typeof pr.fromStopIdx !== 'number' || pr.fromStopIdx < 0) &&
                  (pr.fromLabelZh || pr.fromLabelEn)
                ) {
                  renderOriginBead(pr.fromCoord, pr.fromLabelZh, pr.fromLabelEn, pColor);
                }
              }
            }
          }
        }
      } else if (curIdx >= 0 && multiLegs.length > 0) {
        for (const leg of multiLegs) {
          const segInfo = this._buildJourneySegmentInfo(
            leg.fromCoord,
            leg.toCoord,
            leg.via,
            leg.bias
          );
          if (segInfo) {
            this._renderCartographicTrajectory(
              [{ ...segInfo, toIdx: curIdx }],
              curIdx,
              leg.color,
              false
            );
          }
        }
      }
      if (vf) vf.classList.toggle('has-person-overview-lines', hasOverviewLines);

      // Deduplicate city labels so repeated visits to the same city only print its name once
      const labelOwnerByIdx = new Set();
      const placedCityLabels = [];
      const labelPriorityOrder = events
        .map((_, idx) => idx)
        .sort((a, b) => {
          if (a === curIdx) return -1;
          if (b === curIdx) return 1;
          const oa = isOriginIdx(a) ? 1 : 0;
          const ob = isOriginIdx(b) ? 1 : 0;
          if (oa !== ob) return ob - oa;
          const sa = events[a].isSharedEncounter ? 1 : 0;
          const sb = events[b].isSharedEncounter ? 1 : 0;
          if (sa !== sb) return sb - sa;
          return a - b;
        });
      for (const idx of labelPriorityOrder) {
        const ev = events[idx];
        const [sx, sy] = rawPts[idx];
        const fullLbl =
          this.locale === 'en' ? ev.siteEn || this.trTerm(ev.siteZh) : this._zh(ev.siteZh);
        const baseCity = fullLbl.replace(/\s*[（(][^）)]*[）)]\s*/g, '').trim() || fullLbl;
        const dup = placedCityLabels.some(
          (item) =>
            Math.hypot(item.sx - sx, item.sy - sy) < 3.5 ||
            (item.baseCity === baseCity && Math.hypot(item.sx - sx, item.sy - sy) < 28)
        );
        if (!dup) {
          labelOwnerByIdx.add(idx);
          placedCityLabels.push({ sx, sy, baseCity });
        }
      }

      const order = events
        .map((_, idx) => idx)
        .sort((a, b) => {
          if (a === curIdx) return 1;
          if (b === curIdx) return -1;
          const psa = peerSyncByIdx.has(a) ? 1 : 0;
          const psb = peerSyncByIdx.has(b) ? 1 : 0;
          if (psa !== psb) return psa - psb;
          const oa = isOriginIdx(a) ? 1 : 0;
          const ob = isOriginIdx(b) ? 1 : 0;
          if (oa !== ob) return oa - ob;
          if (isMulti) {
            const da = isTrackDimmed(events[a].personIdx) ? 1 : 0;
            const db = isTrackDimmed(events[b].personIdx) ? 1 : 0;
            if (da !== db) return db - da;
            const sa = events[a].isSharedEncounter ? 1 : 0;
            const sb = events[b].isSharedEncounter ? 1 : 0;
            if (sa !== sb) return sa - sb;
          }
          return a - b;
        });

      for (const idx of order) {
        const cl = clusters[idx];
        if (isMulti && !cl.isMultiCanonical) continue;
        if (!isMulti && !isStory && cl.isSoloCanonical === false) continue;
        const ev = events[idx];
        const [sx, sy] = rawPts[idx];
        const isCur = idx === curIdx;
        const isShared = Boolean(
          ev.isSharedEncounter && Array.isArray(ev.participants) && ev.participants.length >= 2
        );
        const syncPeersAtIdx = peerSyncByIdx.get(idx) || null;
        const isPeerSync = Boolean(syncPeersAtIdx && syncPeersAtIdx.length && !isCur);
        const isStepOrigin = Boolean(curIdx >= 0 && isOriginIdx(idx));
        const isOtherStep = Boolean(curIdx >= 0 && !isCur && !isStepOrigin && !isPeerSync);
        if (
          isOtherStep &&
          unnumberedOriginCoords.some(
            (oc) => Math.hypot(ev.coord[0] - oc[0], ev.coord[1] - oc[1]) < 0.25
          )
        ) {
          continue;
        }
        const dimmed =
          (!isShared && !isCur && !isPeerSync && isTrackDimmed(ev.personIdx)) ||
          isOtherStep;
        const isPeerPassed =
          curIdx < 0 || dimmed || isStepOrigin || isPeerSync
            ? true
            : isMulti && curEv
              ? ev.year <= curEv.year
              : idx < curIdx;
        const stateCls =
          curIdx < 0 ? 'is-passed' : isCur ? 'is-current' : isPeerPassed ? 'is-passed' : 'is-upcoming';
        const intersectCls = isShared ? ' is-intersect' : isPeerSync ? ' is-peer-sync' : '';
        const dimCls = dimmed ? ' is-other-era' : '';
        const pinColor = !isMulti
          ? isStory
            ? isCur || isStepOrigin
              ? ev.campColor || '#9e3a26'
              : ev.campCalmColor || '#7a4b38'
            : isCur
              ? '#9e3a26'
              : '#7a4b38'
          : isPeerSync
            ? syncPeersAtIdx[0].color || ev.personColor || '#355470'
            : ev.personColor || '#9e3a26';

        const cyclePeers = cl.stackPeers || cl.peers;
        let inDxAttr = {};
        if (isCur) {
          const incomingCoords = [];
          if (soloOriginCoord) incomingCoords.push(soloOriginCoord);
          if (isStory && Array.isArray(ev.prongs)) {
            for (const pr of ev.prongs) {
              if (pr && Array.isArray(pr.fromCoord)) incomingCoords.push(pr.fromCoord);
            }
          }
          if (isMulti && Array.isArray(multiLegs)) {
            for (const leg of multiLegs) {
              if (leg && Array.isArray(leg.fromCoord)) incomingCoords.push(leg.fromCoord);
            }
          }
          let sumX = 0;
          let sumY = 0;
          for (const oc of incomingCoords) {
            const [ox, oy] = this.projector.toScreen(oc[0], oc[1]);
            const inDx = sx - ox;
            const inDy = sy - oy;
            const dist = Math.hypot(inDx, inDy);
            if (dist > 4) {
              sumX += inDx / dist;
              sumY += inDy / dist;
            }
          }
          if (Math.hypot(sumX, sumY) > 0.15) {
            inDxAttr = {
              'data-in-dx': (sumX * 20).toFixed(1),
              'data-in-dy': (sumY * 20).toFixed(1),
            };
          }
        }
        const g = this._svgNode(
          'g',
          {
            class: `journey-node ${stateCls}${intersectCls}${dimCls}`,
            'data-x': sx.toFixed(1),
            'data-y': sy.toFixed(1),
            'data-ox': cl.ox.toFixed(2),
            'data-oy': cl.oy.toFixed(2),
            'data-base-ox': cl.ox.toFixed(2),
            'data-base-oy': cl.oy.toFixed(2),
            'data-stop-idx': String(idx),
            ...(ev.labelPos ? { 'data-label-pos': ev.labelPos } : {}),
            ...inDxAttr,
            ...(cyclePeers && cyclePeers.length > 1
              ? { 'data-peer-idxs': `,${cyclePeers.join(',')},` }
              : {}),
          },
          this.grpJourney
        );
        g.style.color = pinColor;
        if (dimmed) g.style.opacity = isOtherStep ? '0.24' : '0.36';

        const inner = this._svgNode(
          'g',
          {
            class: 'jn-pin-shift',
            transform: `translate(${cl.ox.toFixed(2)},${cl.oy.toFixed(2)})`,
          },
          g
        );

        this._svgNode(
          'circle',
          { class: 'jn-hit', r: isShared ? 15 : 13, fill: 'transparent' },
          inner
        );
        if (isShared) {
          const parts = ev.participants;
          const rDot = isCur ? 4.3 : 3.8;
          const sep = isCur ? 9.2 : 8.2;
          const pad = isCur ? 3.2 : 2.8;
          const pillW = (parts.length - 1) * sep + rDot * 2 + pad;
          const pillH = rDot * 2 + pad;
          if (isCur) {
            this._svgNode(
              'rect',
              {
                class: 'jn-pulse-pill',
                x: (-pillW * 0.5 - 2.2).toFixed(1),
                y: (-pillH * 0.5 - 2.2).toFixed(1),
                width: (pillW + 4.4).toFixed(1),
                height: (pillH + 4.4).toFixed(1),
                rx: (pillH * 0.5 + 2.2).toFixed(1),
              },
              inner
            );
          }
          this._svgNode(
            'rect',
            {
              class: 'jn-meet-pill',
              x: (-pillW * 0.5).toFixed(1),
              y: (-pillH * 0.5).toFixed(1),
              width: pillW.toFixed(1),
              height: pillH.toFixed(1),
              rx: (pillH * 0.5).toFixed(1),
            },
            inner
          );
          parts.forEach((pt, k) => {
            const dx = (k - (parts.length - 1) * 0.5) * sep;
            const dot = this._svgNode(
              'circle',
              {
                class: 'jn-disc is-meet-dot',
                cx: dx.toFixed(1),
                cy: '0',
                r: rDot,
              },
              inner
            );
            dot.style.color = pt.color;
          });
        } else if (isPeerSync) {
          this._svgNode('circle', { class: 'jn-peer-halo', r: 8.2 }, inner);
          this._svgNode('circle', { class: 'jn-disc is-peer-sync-disc', r: 5.8 }, inner);
          const numTxt = this._svgNode('text', { class: 'jn-num is-peer-sync-num', y: '0.5' }, inner);
          numTxt.textContent = String(idx + 1);
        } else {
          const rDisc = isCur ? 7.4 : isMulti ? 5.4 : 5.6;
          const curStepNum = isMulti ? idx + 1 : ev.personStepNum || idx + 1;
          const stackNums =
            !isMulti && !isStory && cl.stackCount > 1
              ? (cl.stackPeers || [idx])
                  .map((pIdx) => events[pIdx]?.personStepNum || pIdx + 1)
                  .sort((a, b) => a - b)
              : null;
          const compactStackLabel = stackNums ? stackNums.join('·') : '';
          const useStackPill = Boolean(
            stackNums &&
              (stackNums.length === 2 ||
                (stackNums.length === 3 && compactStackLabel.length <= 5))
          );
          if (useStackPill && isCur) {
            const pillH = 14.4;
            const slotW = stackNums.some((n) => n >= 10) ? 12.6 : 11.2;
            const pillW = slotW * stackNums.length + 3.6;
            this._svgNode(
              'rect',
              {
                class: 'jn-pulse jn-pulse-pill',
                x: (-pillW * 0.5 - 2.4).toFixed(1),
                y: (-pillH * 0.5 - 2.4).toFixed(1),
                width: (pillW + 4.8).toFixed(1),
                height: (pillH + 4.8).toFixed(1),
                rx: (pillH * 0.5 + 2.4).toFixed(1),
              },
              inner
            );
            this._svgNode(
              'rect',
              {
                class: 'jn-stack-cur-pill',
                x: (-pillW * 0.5).toFixed(1),
                y: (-pillH * 0.5).toFixed(1),
                width: pillW.toFixed(1),
                height: pillH.toFixed(1),
                rx: (pillH * 0.5).toFixed(1),
              },
              inner
            );
            stackNums.forEach((num, k) => {
              const cx = (k - (stackNums.length - 1) * 0.5) * slotW;
              if (num === curStepNum) {
                this._svgNode(
                  'circle',
                  { class: 'jn-stack-cur-dot', cx: cx.toFixed(1), cy: '0', r: '5.7' },
                  inner
                );
              }
              const numTxt = this._svgNode(
                'text',
                {
                  class: `jn-num ${num === curStepNum ? 'is-stack-cur-active' : 'is-stack-cur-peer'}`,
                  x: cx.toFixed(1),
                  y: '0.5',
                },
                inner
              );
              numTxt.textContent = String(num);
            });
          } else if (useStackPill) {
            const pillH = rDisc * 2;
            const pillW =
              compactStackLabel.length <= 3
                ? 21.6
                : compactStackLabel.length === 4
                  ? 25.6
                  : 29.6;
            this._svgNode(
              'rect',
              {
                class: 'jn-disc is-stack-pill',
                x: (-pillW * 0.5).toFixed(1),
                y: (-pillH * 0.5).toFixed(1),
                width: pillW.toFixed(1),
                height: pillH.toFixed(1),
                rx: (pillH * 0.5).toFixed(1),
              },
              inner
            );
            const numTxt = this._svgNode(
              'text',
              { class: 'jn-num is-stack-pill-num', y: '0.5' },
              inner
            );
            numTxt.textContent = compactStackLabel;
          } else {
            if (isCur) {
              this._svgNode('circle', { class: 'jn-pulse', r: 11.4 }, inner);
            } else if (!isStory && cl.stackCount > 1 && !dimmed) {
              this._svgNode('circle', { class: 'jn-stack-ring', r: (rDisc + 2.1).toFixed(1) }, inner);
            }
            this._svgNode('circle', { class: 'jn-disc', r: rDisc }, inner);
            const numTxt = this._svgNode('text', { class: 'jn-num', y: '0.5' }, inner);
            numTxt.textContent = String(curStepNum);
            if (stackNums && stackNums.length >= 3 && !dimmed) {
              const badgeTxt = `×${stackNums.length}`;
              const bw = badgeTxt.length >= 3 ? 14.4 : 11.8;
              const bh = 8.4;
              const bx = rDisc + 3.2;
              const by = -rDisc * 0.78;
              this._svgNode(
                'rect',
                {
                  class: 'jn-stack-count-bg',
                  x: (bx - bw * 0.5).toFixed(1),
                  y: (by - bh * 0.5).toFixed(1),
                  width: bw.toFixed(1),
                  height: bh.toFixed(1),
                  rx: (bh * 0.5).toFixed(1),
                },
                inner
              );
              const cntEl = this._svgNode(
                'text',
                { class: 'jn-stack-count-txt', x: bx.toFixed(1), y: (by + 0.35).toFixed(1) },
                inner
              );
              cntEl.textContent = badgeTxt;
            }
          }
          if (stackNums && stackNums.length > 1) {
            const tipSite =
              this.locale === 'en' ? ev.siteEn || this.trTerm(ev.siteZh) : this._zh(ev.siteZh);
            const tip = this._svgNode('title', {}, g);
            tip.textContent =
              this.locale === 'en'
                ? `${tipSite} (Stops ${stackNums.join(', ')} — click to cycle)`
                : this._zh(`${tipSite}（第 ${stackNums.join('、')} 站，点击切换）`);
          }
        }

        const showStartLbl = isMulti && (ev.personStepIdx === 0 || isStepOrigin) && !dimmed;
        if (
          !isOtherStep &&
          (isPeerSync || labelOwnerByIdx.has(idx) || (isMulti && (isShared || isCur || showStartLbl)))
        ) {
          const fullLbl =
            this.locale === 'en' ? ev.siteEn || this.trTerm(ev.siteZh) : this._zh(ev.siteZh);
          const baseSite = fullLbl.replace(/\s*[（(][^）)]*[）)]\s*/g, '').trim() || fullLbl;
          let compactLbl = isCur ? fullLbl : baseSite;
          if (isStory && isStepOrigin && curEv) {
            if (idx === stepOriginIdx && (curEv.fromLabelZh || curEv.fromLabelEn)) {
              compactLbl =
                this.locale === 'en'
                  ? curEv.fromLabelEn || fullLbl
                  : this._zh(curEv.fromLabelZh || fullLbl);
            } else if (Array.isArray(curEv.prongs)) {
              const matchPr = curEv.prongs.find(
                (p) => p && p.fromStopIdx === idx && (p.fromLabelZh || p.fromLabelEn)
              );
              if (matchPr) {
                compactLbl =
                  this.locale === 'en'
                    ? matchPr.fromLabelEn || fullLbl
                    : this._zh(matchPr.fromLabelZh || fullLbl);
              }
            }
          }
          if (isPeerSync && syncPeersAtIdx) {
            const peerNames = syncPeersAtIdx
              .map((a) => (this.locale === 'en' ? a.profile.en : this._zh(a.profile.zh)))
              .join('/');
            compactLbl = `${baseSite} · ${peerNames}`;
          }
          const lblTxt = this._svgNode(
            'text',
            {
              class: `jn-label${isShared ? ' is-intersect-label' : ''}${
                isPeerSync ? ' is-peer-sync-label' : ''
              }`,
              x: '0',
              y: isShared ? '-9.8' : !isCur && cl.stackCount > 1 ? '-11.8' : '-10.8',
            },
            inner
          );
          lblTxt.textContent = this._mapText(compactLbl);
        }
      }

      this._invalidateTypographyLayout();
      this._rescaleSvgTypography();
    }

    _setHoveredPersonPin(idx) {
      if (!this.grpJourney) return;
      this.grpJourney.querySelectorAll('.journey-node[data-stop-idx]').forEach((jn) => {
        const directHit = Number(jn.dataset.stopIdx) === idx;
        const peerHit =
          idx >= 0 &&
          jn.dataset.peerIdxs !== undefined &&
          jn.dataset.peerIdxs.includes(`,${idx},`);
        jn.classList.toggle('is-hover-pin', directHit || peerHit);
      });
    }

    _renderPersonChronicleCard(preserveScroll = false) {
      if (!this.activePerson) return;
      const {
        profile,
        profiles,
        isMulti,
        tracks,
        events,
      } = this.activePerson;
      const curIdx = this.activePersonEventIdx;
      const cardEl = this._id('genealogy-card');
      if (cardEl && cardEl.classList) cardEl.classList.toggle('is-person-step', curIdx >= 0);
      const isEn = this.locale === 'en';
      const isAdhoc = String(profile.key || '').startsWith('adhoc_');
      const listEl = this._id('genealogy-timeline');
      const stateKey = (profiles || [profile]).map((p) => p.key).join(',');
      const personCardKey = `${stateKey}:${this._effectiveRenderedLocale()}:${events.length}:${Boolean(
        this._isLoreDetailLoaded()
      )}`;
      if (
        preserveScroll &&
        this._lastPersonCardKey === personCardKey &&
        listEl &&
        listEl.children &&
        listEl.children.length > 0
      ) {
        const ovBtn = this._id('act-person-overview');
        if (ovBtn && ovBtn.classList) ovBtn.classList.toggle('is-hidden', curIdx < 0);
        this._renderPersonStepDots(events, curIdx, isEn);
        this._renderPersonFooter(events, curIdx, isEn);
        if (this.locale === 'zh-tw') this._applyZhHantDom(this._id('genealogy-foot'));
        let activeLi = null;
        Array.from(listEl.children).forEach((li) => {
          if (!li.dataset || li.dataset.evIdx === undefined) return;
          const rowIdx = Number(li.dataset.evIdx);
          const isCur = rowIdx === curIdx;
          li.classList.toggle('is-current', isCur);
          if (isCur) activeLi = li;
        });
        if (activeLi && typeof activeLi.scrollIntoView === 'function') {
          if (this._personScrollRaf) cancelAnimationFrame(this._personScrollRaf);
          if (typeof requestAnimationFrame === 'function') {
            this._personScrollRaf = requestAnimationFrame(() => {
              this._personScrollRaf = null;
              if (activeLi) activeLi.scrollIntoView({ block: 'nearest' });
            });
          } else {
            activeLi.scrollIntoView({ block: 'nearest' });
          }
        }
        return;
      }
      this._lastPersonCardKey = personCardKey;

      const kickerEl = this._id('txt-genealogy-kicker');
      if (kickerEl) {
        kickerEl.textContent = profile.isStory
          ? isEn
            ? 'Event Storyline · Multi-Act Chronicle'
            : '点事溯局 · 历史大事件全脉络'
          : profile.isRelic
            ? isEn
              ? 'Relic Provenance · Across Dynasties'
              : '点物溯史 · 传世国器流转'
            : isEn
              ? 'Person Chronicle · Key Life Milestones'
              : '点人溯事 · 生平大事记';
      }

      const headingEl = this._id('genealogy-heading');
      if (headingEl) {
        if (isMulti) {
          headingEl.innerHTML = tracks
            .map((tr) => {
              const name = escHtml(isEn ? tr.profile.en : tr.profile.zh);
              return (
                `<span class="mp-title-person" style="--track-color:${tr.color}">` +
                `<span class="mp-title-dot" style="background:${tr.color}"></span>` +
                `<span>${name}</span>` +
                `</span>`
              );
            })
            .join('<span class="mp-title-sep">×</span>');
        } else {
          const spanStr = this._formatPersonSpan(profile.span, isAdhoc, profile.spanUnknown);
          headingEl.textContent = `${isEn ? profile.en : profile.zh}${spanStr}`;
        }
      }

      const fmtYrShort = (y) =>
        isEn ? this.formatYear(y) : y <= 0 ? `前${-y}` : `${y}`;

      const loreEl = this._id('genealogy-lore');
      if (loreEl) {
        if (isMulti) {
          const isAdhocTrack = (tr) => String(tr.profile.key || '').startsWith('adhoc_');
          const validSpans = tracks
            .map((tr) => ({
              tr,
              span: Array.isArray(tr.profile.span) ? tr.profile.span : null,
            }))
            .filter(
              (item) =>
                item.span &&
                item.span.length >= 2 &&
                !item.tr.profile.spanUnknown &&
                !isAdhocTrack(item.tr) &&
                item.span.slice(0, 2).every(Number.isFinite) &&
                item.span[1] >= item.span[0]
            );
          const completeDates = validSpans.length === tracks.length;
          let minSpan = Infinity;
          let maxSpan = -Infinity;
          let ovStart = -Infinity;
          let ovEnd = Infinity;
          for (const { span } of validSpans) {
            if (span[0] < minSpan) minSpan = span[0];
            if (span[1] > maxSpan) maxSpan = span[1];
            if (span[0] > ovStart) ovStart = span[0];
            if (span[1] < ovEnd) ovEnd = span[1];
          }
          const hasCommonOverlap = completeDates && validSpans.length >= 2 && ovEnd >= ovStart;
          const ovYears = hasCommonOverlap ? Math.max(1, ovEnd - ovStart + 1) : 0;
          const badgeLabel = !completeDates
            ? isEn
              ? 'Lifespans'
              : '生卒并观'
            : isEn
              ? 'Co-Lifespan'
              : '同世交集';
          const rangeLabel = hasCommonOverlap
            ? isEn
              ? `${ovYears} yrs (${fmtYrShort(ovStart)}–${fmtYrShort(ovEnd)})`
              : `共处 ${ovYears} 载（${fmtYrShort(ovStart)}—${fmtYrShort(ovEnd)}）`
            : isEn
              ? 'Cross-era comparison'
              : `隔代并观 · 跨 ${Math.max(1, maxSpan - minSpan)} 载`;

          let ganttHtml = '';
          if (completeDates && validSpans.length >= 2 && maxSpan > minSpan) {
            const totalW = Math.max(1, maxSpan - minSpan);
            const ovLeft = hasCommonOverlap ? ((ovStart - minSpan) / totalW) * 100 : 0;
            const ovWidth = hasCommonOverlap ? Math.max(1.5, ((ovEnd - ovStart) / totalW) * 100) : 0;
            const rowsHtml = validSpans
              .map(({ tr, span }) => {
                const leftPct = Math.max(0, Math.min(98, ((span[0] - minSpan) / totalW) * 100));
                const widthPct = Math.max(
                  3,
                  Math.min(100 - leftPct, ((span[1] - span[0]) / totalW) * 100)
                );
                const pName = escHtml(isEn ? tr.profile.en : tr.profile.zh);
                const u = tr.profile.spanUnknown || '';
                const sLbl = `${u === 'birth' || u === 'both' ? '?' : fmtYrShort(span[0])}—${u === 'death' || u === 'both' ? '?' : fmtYrShort(span[1])}`;
                return (
                  `<div class="mp-span-row">` +
                  `<span class="mp-span-name" style="color:${tr.color}">${pName}</span>` +
                  `<span class="mp-span-track">` +
                  (hasCommonOverlap
                    ? `<i class="mp-span-overlap" style="left:${ovLeft.toFixed(1)}%;width:${ovWidth.toFixed(1)}%"></i>`
                    : '') +
                  `<i class="mp-span-bar" style="left:${leftPct.toFixed(1)}%;width:${widthPct.toFixed(1)}%;background:${tr.color}"></i>` +
                  `</span>` +
                  `<span class="mp-span-yrs">${sLbl}</span>` +
                  `</div>`
                );
              })
              .join('');
            ganttHtml = `<div class="mp-span-chart">${rowsHtml}</div>`;
          }

          const headBodyHtml = !completeDates
            ? tracks
                .map((tr) => {
                  const pName = escHtml(isEn ? tr.profile.en : tr.profile.zh);
                  const isAdhocTr = isAdhocTrack(tr);
                  const rawSpan = Array.isArray(tr.profile.span) ? tr.profile.span : null;
                  const validSpanPair =
                    rawSpan &&
                    rawSpan.length >= 2 &&
                    rawSpan.slice(0, 2).every(Number.isFinite) &&
                    rawSpan[1] >= rawSpan[0];
                  const spanStr = validSpanPair
                    ? this._formatPersonSpan(rawSpan, isAdhocTr, tr.profile.spanUnknown)
                    : '';
                  const labelSpan = spanStr || (isEn ? ' (?–?)' : '（？—？）');
                  return `<span class="pass-lore-desc"><span style="color:${tr.color};font-weight:600">${pName}</span>${escHtml(labelSpan)}</span>`;
                })
                .join('')
            : `<span class="pass-lore-range">${rangeLabel}</span>`;

          const sharedStops = [];
          events.forEach((ev, idx) => {
            if (!ev.isSharedEncounter) return;
            const rawS = isEn ? ev.siteEn || this.trTerm(ev.siteZh) : ev.siteZh;
            const cleanS = rawS.replace(/\s*[（(][^）)]*[）)]\s*/g, '').trim() || rawS;
            sharedStops.push({ idx, label: cleanS });
          });
          const sharedLineHtml = sharedStops.length
            ? `<div class="mp-meet-line">` +
              `<span class="mp-lore-lbl">${isEn ? 'Encounters:' : '际会：'}</span>` +
              sharedStops
                .slice(0, 6)
                .map((st) => `<span class="mp-meet-stop">${escHtml(st.label)}</span>`)
                .join('<span class="mp-dot-sep">·</span>') +
              `</div>`
            : '';

          loreEl.innerHTML =
            `<div class="pass-lore-head"><span class="pass-lore-badge">${badgeLabel}</span>${headBodyHtml}</div>` +
            ganttHtml +
            sharedLineHtml;
          loreEl.classList.remove('is-hidden');
        } else {
          const subTitle = isEn ? profile.courtesyEn || '' : profile.courtesyZh || '';
          const badgeLabel = profile.isStory
            ? isEn
              ? 'Storyline'
              : '史事本末'
            : profile.isRelic
              ? isEn
                ? 'Imperial Relic'
                : '国器本纪'
              : isEn
                ? 'Biography'
                : '人物小传';
          const descText = (isEn ? profile.descEn : profile.descZh) || '';

          if (subTitle || descText) {
            let campLegendHtml = '';
            if (profile.isStory && Array.isArray(profile.camps) && profile.camps.length >= 2) {
              const cItems = profile.camps
                .map(
                  (c) =>
                    `<span class="story-camp-chip" style="--camp-color:${c.color}"><i class="story-camp-dot"></i><span>${escHtml(
                      isEn ? c.en : c.zh
                    )}</span></span>`
                )
                .join(`<span class="story-camp-vs">${isEn ? 'vs.' : '对'}</span>`);
              campLegendHtml = `<div class="story-camp-legend">${cItems}</div>`;
            }
            loreEl.innerHTML =
              `<div class="pass-lore-head"><span class="pass-lore-badge">${badgeLabel}</span><span class="pass-lore-range">${escHtml(subTitle)}</span></div>` +
              (descText ? `<div class="pass-lore-desc">${escHtml(descText)}</div>` : '') +
              campLegendHtml;
            loreEl.classList.remove('is-hidden');
            this._syncPersonBioSource(profile);
          } else {
            loreEl.innerHTML = '';
            loreEl.classList.add('is-hidden');
          }
        }
      }

      const dynCount = new Set(events.map((e) => e.dynasty.key)).size;
      const subEl = this._id('genealogy-sub');
      if (subEl) {
        let summaryTxt;
        if (profile.isStory) {
          const spanYears = Array.isArray(profile.span)
            ? Math.max(1, profile.span[1] - profile.span[0] + 1)
            : 1;
          summaryTxt = isEn
            ? `${events.length} key scenes · ${spanYears} yrs`
            : `精选 ${events.length} 处关键节点 · 历 ${spanYears} 年`;
        } else {
          summaryTxt = isEn
            ? `${events.length} key events · ${dynCount} era${dynCount > 1 ? 's' : ''}`
            : `${isMulti ? '共' : '精选'} ${events.length} 处${isMulti ? '史事' : '代表史事'} · 历 ${dynCount} 朝`;
        }
        const returnStoryBtn =
          !profile.isStory && this._returnStoryState
            ? `<button type="button" class="gen-filter-pill" id="act-return-story">← ${escHtml(
                isEn
                  ? `Back to ${this._returnStoryState.en}`
                  : `返回${this._returnStoryState.zh}`
              )}</button>`
            : !profile.isStory && this._returnMilestoneState
              ? `<button type="button" class="gen-filter-pill" id="act-return-milestone">← ${escHtml(
                  isEn
                    ? `Back to ${this.formatYear(this._returnMilestoneState.year)}`
                    : this._zh(
                        `返回 ${
                          this._returnMilestoneState.year <= 0
                            ? '前' + -this._returnMilestoneState.year
                            : this._returnMilestoneState.year
                        }年`
                      )
                )}</button>`
              : '';
        const tSlug = !isMulti
          ? profile.isStory
            ? `story-${profile.key}`
            : profile.journeyKey
              ? `journey-${profile.journeyKey}`
              : profile.isRelic || (profile.evCount || 0) >= 5
                ? `person-${profile.key}`
                : ''
          : '';
        const topicTrack = profile.isStory ? 'lnk-story-topic' : 'lnk-person-topic';
        const topicLinkBtn = tSlug
          ? `<a class="topic-inline-link" href="topics/${escHtml(tSlug)}.html" data-track="${topicTrack}" target="_blank" rel="noopener" title="${isEn ? 'Topic guide' : '查阅专题图志'}">${isEn ? 'Guide' : '图志'}</a>`
          : '';
        const compareBtn = this._comparisonProfiles()
          ? `<button type="button" class="gen-filter-pill${this._personCompare ? ' is-active' : ''}"
              id="act-person-compare" aria-controls="map-search-box" aria-expanded="${Boolean(this._personCompare)}">${this._personCompare ? (isEn ? 'Cancel' : this._zh('取消')) : (isEn ? 'Compare' : this._zh('对比'))}</button>`
          : '';
        if (subEl.classList) subEl.classList.remove('is-actions-only');
        subEl.innerHTML =
          `<span>${summaryTxt}</span>` +
          `<span class="person-sub-actions">` +
          `${returnStoryBtn}` +
          `${topicLinkBtn}${compareBtn}` +
          `<button type="button" class="gen-filter-pill${
            curIdx < 0 ? ' is-hidden' : ''
          }" id="act-person-overview">${isEn ? '← Overview' : '← 全图总览'}</button>` +
          `</span>`;

        const comparePill = this._id('act-person-compare');
        if (comparePill) {
          comparePill.addEventListener('mousedown', (e) => {
            if (this._personCompare) e.preventDefault();
          });
          comparePill.addEventListener('click', () => {
            if (this._personCompare) {
              this._closeQuickSearch();
              comparePill.focus();
            } else this._startPersonCompare();
          });
        }
        const retBtn = this._id('act-return-story');
        if (retBtn && this._returnStoryState) {
          retBtn.addEventListener('click', () => {
            const ret = this._returnStoryState;
            this._returnStoryState = null;
            this.openPersonChronicle(ret.key, ret.stopIdx);
          });
        }
        const retMsBtn = this._id('act-return-milestone');
        if (retMsBtn && this._returnMilestoneState) {
          retMsBtn.addEventListener('click', (e) => {
            if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
            const ret = this._returnMilestoneState;
            this.closeGenealogyCard({ skipMilestoneRestore: true });
            this._cameraViewportRect = null;
            const dyn = (this.dynasties || []).find((d) => d.key === ret.dynastyKey);
            if (!dyn) return;
            const ms = dyn.milestones || [];
            const m = (ret.mIdx >= 0 && ms[ret.mIdx]) || ret.milestone || ms.find((x) => x.year === ret.year);
            if (!m) return;
            this.jumpToYear(this._clampYearToDynasty(dyn, m.year));
            this.openMilestoneBalloon(dyn, m);
            this._frameMilestoneAnchors(dyn, m, { isMapChange: true });
          });
        }

        const ovBtn = this._id('act-person-overview');
        if (ovBtn) {
          ovBtn.addEventListener('click', () => {
            this._stopPersonAutoplay();
            this.selectPersonEvent(-1, true);
          });
        }
      }
      this._renderPersonStepDots(events, curIdx, isEn);
      this._renderPersonFooter(events, curIdx, isEn);

      const scrollEl = this._id('genealogy-body') || listEl;
      const prevScroll = scrollEl && preserveScroll ? scrollEl.scrollTop : 0;
      if (!listEl) return;
      listEl.innerHTML = '';

      let activeLi = null;
      events.forEach((ev, idx) => {
        const isShared = Boolean(ev.isSharedEncounter);
        const li = document.createElement('li');
        const intersectRowCls = isShared ? ' is-intersect-row' : '';
        const actTitle = profile.isStory ? (isEn ? ev.actEn : ev.actZh) || '' : '';
        if (actTitle) {
          const actLi = document.createElement('li');
          actLi.className = 'story-act-row';
          actLi.innerHTML = `<span class="story-act-head">${escHtml(actTitle)}</span>`;
          listEl.appendChild(actLi);
        }
        li.className = `person-ev-row${idx === curIdx ? ' is-current' : ''}${intersectRowCls}`;
        if (profile.isStory && ev.campColor) {
          li.style.setProperty('--camp-color', ev.campColor);
        }
        li.dataset.evIdx = String(idx);
        if (idx === curIdx) activeLi = li;

        const yrStr = isEn
          ? this.formatYear(ev.year)
          : `${ev.year <= 0 ? '前' + -ev.year : ev.year}年`;
        const rawSite = isEn ? ev.siteEn || this.trTerm(ev.siteZh) : ev.siteZh;
        const siteLabel = rawSite.replace(/\s*[（(][^）)]*[）)]\s*/g, '').trim() || rawSite;
        const mapBadge = ev.isMapChange
          ? `<span class="ev-map-tag" title="${
              isEn ? 'Territory shift at this year' : '此节点触发版图演变'
            }">${SVG_ICONS.mapChange}</span>`
          : '';
        const traceBtn = `<button type="button" class="ev-journey-btn person-place-btn" data-idx="${idx}">${
          isEn ? 'Place ›' : '沿革 ›'
        }</button>`;

        const quoteTxt = isEn ? ev.quoteEn || '' : ev.quoteZh || '';
        const quoteHtml = quoteTxt ? `<span class="person-ev-quote">${quoteTxt}</span>` : '';

        let leftBadgeHtml;
        if (isMulti) {
          const tagItems = isShared && Array.isArray(ev.participants)
            ? ev.participants
            : [{ personEn: ev.personEn, personZh: ev.personZh, color: ev.personColor }];
          const primaryColor = (tagItems[0] && tagItems[0].color) || ev.personColor || '#9e3a26';
          const tagsHtml = tagItems
            .map(
              (pt) =>
                `<span class="person-track-tag" style="--track-color:${pt.color}">` +
                `<span class="pt-name">${escHtml(isEn ? pt.personEn : pt.personZh)}</span>` +
                `</span>`
            )
            .join('');
          leftBadgeHtml =
            `<span class="mp-era-top"><span class="cr-stop-num mp-row-num" style="--track-color:${primaryColor}">${idx + 1}</span>` +
            `<span class="person-track-tags-group">${tagsHtml}</span></span>` +
            `<span class="person-yr-sub">${yrStr} · ${this.dynastyName(ev.dynasty)}</span>`;
        } else {
          const subTimeLbl =
            (isEn ? ev.subEraEn : ev.subEraZh) || this.dynastyName(ev.dynasty);
          leftBadgeHtml =
            `<span class="person-idx-line"><span class="cr-stop-num">${idx + 1}</span><span>${yrStr}</span></span>` +
            `<span class="t-sub">${escHtml(subTimeLbl)}</span>`;
        }

        let storyLinkedCopy = isEn ? ev.textEn : ev.textZh;
        if (profile.isStory && Array.isArray(ev.actors) && ev.actors.length) {
          for (const ac of ev.actors) {
            const targetKey = ac.key || ac.zh;
            const cands = isEn
              ? [ac.en].filter(Boolean)
              : [ac.zh, ac.zh && ac.zh.replace(/^唐/, '')].filter(Boolean);
            const actorStyle = ac.color ? ` style="--actor-color:${ac.color}"` : '';
            // Actors without a person profile (王贲, 荆轲, …) stay coloured but are not buttons.
            const linkable = Boolean(this._resolvePersonProfile(targetKey));
            for (const term of cands) {
              if (term && storyLinkedCopy.includes(term)) {
                storyLinkedCopy = storyLinkedCopy.replace(
                  term,
                  linkable
                    ? `<button type="button" class="story-inline-person"${actorStyle} data-actor-key="${escHtml(
                        targetKey
                      )}" title="${isEn ? 'Open person chronicle' : '点击查看此人生平大事记'}">${term}</button>`
                    : `<span class="story-inline-person"${actorStyle}>${term}</span>`
                );
                break;
              }
            }
          }
        }

        const copyHtml =
          isShared && Array.isArray(ev.distinctNotes) && ev.distinctNotes.length > 1
            ? ev.distinctNotes
                .map(
                  (pt) =>
                    `<span class="t-sub person-ev-copy person-ev-subnote">` +
                    `<i class="person-ev-dot" style="background:${pt.color}"></i>` +
                    `${isEn ? pt.textEn : pt.textZh}` +
                    `</span>`
                )
                .join('')
            : `<span class="t-sub person-ev-copy">${storyLinkedCopy}</span>`;

        li.innerHTML =
          `<span class="t-era person-era-col">${leftBadgeHtml}</span>` +
          `<span class="t-val">` +
          `<span class="person-site-line"><span>${siteLabel}${mapBadge}</span>${traceBtn}</span>` +
          `${copyHtml}` +
          `${quoteHtml}` +
          `</span>`;

        li.querySelectorAll('.story-inline-person').forEach((btn) => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const aKey = btn.dataset.actorKey;
            if (aKey) {
              // The same actor links stay mounted while the reader steps through the story.
              const currentStop = this.activePersonEventIdx;
              this.openPersonChronicle(aKey, {
                returnStory: {
                  key: profile.key,
                  zh: profile.zh,
                  en: profile.en,
                  stopIdx: currentStop >= 0 ? currentStop : idx,
                },
              });
            }
          });
        });

        li.addEventListener('pointerenter', (e) => {
          if (e.pointerType !== 'touch') this._setHoveredPersonPin(idx);
        });
        li.addEventListener('pointerleave', (e) => {
          if (e.pointerType !== 'touch') this._setHoveredPersonPin(-1);
        });
        li.addEventListener('click', () => {
          this._stopPersonAutoplay();
          this.selectPersonEvent(idx, true);
        });
        const traceBtnEl = li.querySelector('.person-place-btn');
        if (traceBtnEl) {
          traceBtnEl.addEventListener('click', (e) => {
            e.stopPropagation();
            const savedReturn = {
              profile: isMulti ? profiles.slice() : profile,
              labelZh: isMulti ? profiles.map((p) => p.zh).join('×') : profile.zh,
              labelEn: isMulti ? profiles.map((p) => p.en).join(' × ') : profile.en,
              eventIdx: idx,
              returnStory: this._returnStoryState || null,
              returnMilestone: this._returnMilestoneState || null,
            };
            const traceLabelZh =
              String(ev.siteZh || '').replace(/\s*[（(][^）)]*[）)]\s*/g, '').trim() || ev.siteZh;
            const traceLabelEn =
              String(ev.siteEn || '').replace(/\s*[（(][^）)]*[）)]\s*/g, '').trim() || '';
            this.jumpToYear(this._clampYearToDynasty(ev.dynasty, ev.year));
            this._openGenealogy(ev.coord[0], ev.coord[1], traceLabelZh, {
              returnPerson: savedReturn,
              ...(traceLabelEn ? { labelEn: traceLabelEn } : {}),
            });
          });
        }
        listEl.appendChild(li);
      });

      if (scrollEl) {
        if (activeLi && typeof activeLi.scrollIntoView === 'function') {
          activeLi.scrollIntoView({ block: 'nearest' });
        } else if (preserveScroll) {
          scrollEl.scrollTop = prevScroll;
        } else {
          scrollEl.scrollTop = 0;
        }
      }
      if (this.locale === 'zh-tw') this._applyZhHantDom(this._id('genealogy-card'));
    }

    // Primary-source citation line at the bottom of the single-profile bio box; Chinese locales only.
    _syncPersonBioSource(profile) {
      const loreEl = this._id('genealogy-lore');
      if (!loreEl) return;
      if (typeof loreEl.querySelectorAll === 'function') {
        loreEl.querySelectorAll('.ev-src').forEach((n) => n.remove());
      }
      if (
        this.locale === 'en' ||
        !profile ||
        !profile.key ||
        String(profile.key).startsWith('adhoc_') ||
        (this.activePerson && this.activePerson.isMulti) ||
        (loreEl.classList &&
          typeof loreEl.classList.contains === 'function' &&
          loreEl.classList.contains('is-hidden')) ||
        typeof loreEl.appendChild !== 'function' ||
        typeof document === 'undefined' ||
        typeof document.createElement !== 'function' ||
        typeof this._milestoneSourceHtml !== 'function'
      ) {
        return;
      }
      const data = typeof window !== 'undefined' ? window.ATLAS_PERSON_SOURCES : null;
      if (!data) {
        if (typeof this._ensureMilestoneSources === 'function') {
          this._ensureMilestoneSources().then(() => {
            if (
              typeof window !== 'undefined' &&
              window.ATLAS_PERSON_SOURCES &&
              this.locale !== 'en' &&
              this.activePerson &&
              !this.activePerson.isMulti &&
              this.activePerson.profiles &&
              this.activePerson.profiles[0] &&
              this.activePerson.profiles[0].key === profile.key
            ) {
              this._syncPersonBioSource(profile);
            }
          });
        }
        return;
      }
      const groups = data[profile.key];
      const html = this._milestoneSourceHtml(groups, 4);
      if (!html) return;
      const line = document.createElement('div');
      line.className = 'ev-src';
      line.innerHTML = html;
      if (typeof this._milestoneSourceNeedsTooltip === 'function' && this._milestoneSourceNeedsTooltip(groups, 4)) {
        line.title = this._milestoneSourceText(groups);
      }
      loreEl.appendChild(line);
      if (this.locale === 'zh-tw') this._applyZhHantDom(line);
    }

    // Stop navigation lives at the bottom of the card, where the reader finishes
    // the current entry; naming the next stop gives a reason to keep going.
    _renderPersonFooter(events, curIdx, isEn) {
      const footEl = this._id('genealogy-foot');
      if (!footEl) return;
      const isMulti = Boolean(this.activePerson && this.activePerson.isMulti);
      const navIdxs = this._getNavigablePersonEventIdxs();
      const navPos = navIdxs.indexOf(curIdx);
      const nextIdx =
        curIdx < 0
          ? navIdxs.length
            ? navIdxs[0]
            : -1
          : navPos >= 0 && navPos + 1 < navIdxs.length
            ? navIdxs[navPos + 1]
            : curIdx + 1 < events.length
              ? curIdx + 1
              : -1;
      const next = nextIdx >= 0 ? events[nextIdx] : null;
      let nextLabel;
      if (next) {
        const rawNextSite = isEn ? next.siteEn || this.trTerm(next.siteZh) : next.siteZh;
        const site = escHtml(
          rawNextSite.replace(/\s*[（(][^）)]*[）)]\s*/g, '').trim() || rawNextSite
        );
        const whoPrefix = isMulti
          ? next.isSharedEncounter && Array.isArray(next.participants)
            ? `${next.participants.map((p) => escHtml(isEn ? p.personEn : p.personZh)).join('×')} · `
            : `${escHtml(isEn ? next.personEn : next.personZh)} · `
          : '';
        const yr = isEn
          ? ` · ${this.formatYear(next.year)}`
          : ` · ${next.year <= 0 ? '前' + -next.year : next.year}年`;
        const lead = curIdx < 0 ? (isEn ? 'Start' : '出发') : isEn ? 'Next' : '下一站';
        nextLabel = `${lead} · ${whoPrefix}${site}${yr}`;
      } else {
        nextLabel = isEn ? 'Back to overview' : '回到全图总览';
      }
      const isPlaying = Boolean(this.personTimer);
      const playLabel = isPlaying
        ? isEn
          ? 'Pause'
          : this._zh('暂停')
        : isEn
          ? 'Autoplay'
          : this._zh('自动播放');
      footEl.innerHTML =
        `<button type="button" class="gen-foot-play${isPlaying ? ' is-playing' : ''}" id="act-person-play" aria-pressed="${isPlaying}">${
          isPlaying ? SVG_ICONS.pause : SVG_ICONS.play
        }<span>${playLabel}</span></button>` +
        `<button type="button" class="gen-foot-next" id="act-person-next"><span>${nextLabel}</span>${SVG_ICONS.arrowRight}</button>`;
      footEl.classList.remove('is-hidden');
      const playBtn = footEl.querySelector('#act-person-play');
      if (playBtn) {
        playBtn.addEventListener('click', () => this.togglePersonAutoplay());
      }
      const nextBtn = footEl.querySelector('#act-person-next');
      if (nextBtn) {
        nextBtn.addEventListener('click', () => {
          this._stopPersonAutoplay();
          this.selectPersonEvent(next ? nextIdx : -1, true);
        });
      }
    }

    _renderPersonStepDots(events, curIdx, isEn) {
      let dotsEl = this._id('person-step-dots');
      if (curIdx < 0 || !Array.isArray(events) || events.length < 2) {
        if (dotsEl) {
          if (dotsEl.classList) dotsEl.classList.add('is-hidden');
          dotsEl.innerHTML = '';
        }
        return;
      }
      if (!dotsEl) {
        const bodyEl = this._id('genealogy-body');
        const parent = bodyEl && bodyEl.parentNode;
        if (!parent || typeof document === 'undefined' || typeof document.createElement !== 'function') {
          return;
        }
        dotsEl = document.createElement('div');
        dotsEl.id = 'person-step-dots';
        dotsEl.className = 'person-step-dots';
        if (typeof parent.insertBefore === 'function') {
          parent.insertBefore(dotsEl, bodyEl);
        }
      }
      if (!dotsEl) return;
      if (events.length > 15) {
        const curColor =
          (events[curIdx] && (events[curIdx].campColor || events[curIdx].personColor)) || '#b53826';
        const pct = (((curIdx + 1) / events.length) * 100).toFixed(1);
        dotsEl.innerHTML = `<div class="psd-track" aria-hidden="true"><span class="psd-fill" style="width:${pct}%;--dot-color:${escHtml(curColor)}"></span></div><span class="psd-count">${curIdx + 1} / ${events.length}</span>`;
        if (dotsEl.classList) dotsEl.classList.remove('is-hidden');
        return;
      }
      const btns = events
        .map((ev, idx) => {
          const rawSite = isEn ? ev.siteEn || this.trTerm(ev.siteZh) : ev.siteZh;
          const site = escHtml(rawSite.replace(/\s*[（(][^）)]*[）)]\s*/g, '').trim() || rawSite);
          const color = ev.campColor || ev.personColor || '#b53826';
          const lbl = isEn ? `Step ${idx + 1}: ${site}` : `第 ${idx + 1} 站：${site}`;
          return `<button type="button" class="psd-dot${idx === curIdx ? ' is-active' : ''}" data-step-idx="${idx}" style="--dot-color:${escHtml(color)}" title="${lbl}" aria-label="${lbl}"></button>`;
        })
        .join('');
      dotsEl.innerHTML = `${btns}<span class="psd-count">${curIdx + 1} / ${events.length}</span>`;
      if (dotsEl.classList) dotsEl.classList.remove('is-hidden');
      if (typeof dotsEl.querySelectorAll === 'function') {
        dotsEl.querySelectorAll('.psd-dot').forEach((btn) => {
          btn.addEventListener('click', () => {
            this._stopPersonAutoplay();
            const targetIdx = Number(btn.dataset.stepIdx);
            if (!Number.isNaN(targetIdx)) this.selectPersonEvent(targetIdx, true);
          });
        });
      }
    }

    _hidePersonFooter() {
      const dotsEl = this._id('person-step-dots');
      if (dotsEl) {
        if (dotsEl.classList) dotsEl.classList.add('is-hidden');
        dotsEl.innerHTML = '';
      }
      const footEl = this._id('genealogy-foot');
      if (!footEl) return;
      footEl.classList.add('is-hidden');
      footEl.innerHTML = '';
    }

    _getCustomRouteVisibleTopFrac() {
      if (typeof window === 'undefined' || window.innerWidth > 900) return 1;
      const vf = this._id('viewport-frame');
      if (
        vf &&
        this.journeyCard &&
        typeof vf.getBoundingClientRect === 'function' &&
        typeof this.journeyCard.getBoundingClientRect === 'function' &&
        !this.journeyCard.classList.contains('is-hidden')
      ) {
        const vfRect = vf.getBoundingClientRect();
        const jcRect = this.journeyCard.getBoundingClientRect();
        if (
          vfRect.height > 80 &&
          jcRect.height > 20 &&
          jcRect.top > vfRect.top + vfRect.height * 0.25
        ) {
          return Math.max(0.42, Math.min(0.92, (jcRect.top - vfRect.top - 10) / vfRect.height));
        }
      }
      return 0.72;
    }

    _buildJourneySegmentInfo(c1, c2, viaCoords, curveBiasOffset = 0) {
      if (!c1 || !c2) return null;
      const geoPts = [c1, ...(viaCoords || []), c2];
      const pts = geoPts.map((pt) => this.projector.toScreen(pt[0], pt[1]));
      const first = pts[0];
      const last = pts[pts.length - 1];
      const chord = Math.hypot(last[0] - first[0], last[1] - first[1]);
      if (chord < 8) return null;

      if (pts.length === 2) {
        const [x1, y1] = first;
        const [x2, y2] = last;
        const dx = x2 - x1;
        const dy = y2 - y1;
        const bend = Math.max(9, Math.min(34, chord * 0.165)) + curveBiasOffset;
        const cx = (x1 + x2) * 0.5 - (dy / chord) * bend;
        const cy = (y1 + y2) * 0.5 + (dx / chord) * bend;
        const t = 0.57;
        const mt = 1 - t;
        const mx = mt * mt * x1 + 2 * mt * t * cx + t * t * x2;
        const my = mt * mt * y1 + 2 * mt * t * cy + t * t * y2;
        const tx = 2 * mt * (cx - x1) + 2 * t * (x2 - cx);
        const ty = 2 * mt * (cy - y1) + 2 * t * (y2 - cy);
        let pathLen = 0;
        let pxPrev = x1;
        let pyPrev = y1;
        for (let k = 1; k <= 8; k++) {
          const u = k / 8;
          const mu = 1 - u;
          const px = mu * mu * x1 + 2 * mu * u * cx + u * u * x2;
          const py = mu * mu * y1 + 2 * mu * u * cy + u * u * y2;
          pathLen += Math.hypot(px - pxPrev, py - pyPrev);
          pxPrev = px;
          pyPrev = py;
        }
        return {
          d: `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`,
          mx,
          my,
          angleDeg: (Math.atan2(ty, tx) * 180) / Math.PI,
          chord,
          pathLen,
        };
      }

      let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
      const midSeg = Math.floor((pts.length - 1) * 0.5);
      let mx = (first[0] + last[0]) * 0.5;
      let my = (first[1] + last[1]) * 0.5;
      let angleDeg = (Math.atan2(last[1] - first[1], last[0] - first[0]) * 180) / Math.PI;
      let pathLen = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[Math.max(0, i - 1)];
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const p3 = pts[Math.min(pts.length - 1, i + 2)];
        const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
        const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
        const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
        const cp2y = p2[1] - (p3[1] - p1[1]) / 6;
        d += `C${cp1x.toFixed(1)} ${cp1y.toFixed(1)},${cp2x.toFixed(1)} ${cp2y.toFixed(1)},${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
        let pxPrev = p1[0];
        let pyPrev = p1[1];
        for (let k = 1; k <= 4; k++) {
          const u = k / 4;
          const mu = 1 - u;
          const px = mu * mu * mu * p1[0] + 3 * mu * mu * u * cp1x + 3 * mu * u * u * cp2x + u * u * u * p2[0];
          const py = mu * mu * mu * p1[1] + 3 * mu * mu * u * cp1y + 3 * mu * u * u * cp2y + u * u * u * p2[1];
          pathLen += Math.hypot(px - pxPrev, py - pyPrev);
          pxPrev = px;
          pyPrev = py;
        }
        if (i === midSeg) {
          mx = 0.125 * p1[0] + 0.375 * cp1x + 0.375 * cp2x + 0.125 * p2[0];
          my = 0.125 * p1[1] + 0.375 * cp1y + 0.375 * cp2y + 0.125 * p2[1];
          const tx = 0.75 * (cp1x - p1[0]) + 1.5 * (cp2x - cp1x) + 0.75 * (p2[0] - cp2x);
          const ty = 0.75 * (cp1y - p1[1]) + 1.5 * (cp2y - cp1y) + 0.75 * (p2[1] - cp2y);
          angleDeg = (Math.atan2(ty, tx) * 180) / Math.PI;
        }
      }
      return { d, mx, my, angleDeg, chord, pathLen };
    }

    _renderCartographicTrajectory(segments, curIdx, accentColor = '#bd2d22', dimmed = false, opts = null) {
      if (!this.grpJourney || !Array.isArray(segments) || !segments.length) return;
      const isRetreat = Boolean(opts && opts.retreat);
      const applyDim = (el) => {
        if (dimmed && el && el.style) el.style.opacity = '0.32';
        return el;
      };
      const appendChevron = (seg, cls) => {
        const g = this._svgNode(
          'g',
          {
            class: `journey-dir-mark${cls ? ' ' + cls : ''}`,
            'data-x': seg.mx.toFixed(1),
            'data-y': seg.my.toFixed(1),
            'data-rot': seg.angleDeg.toFixed(1),
          },
          this.grpJourney
        );
        g.style.color = accentColor;
        applyDim(g);
        this._svgNode(
          'path',
          { d: 'M-4.5 -3.15L3.55 0L-4.5 3.15L-2.3 0Z', class: 'journey-chevron' },
          g
        );
      };

      if (curIdx < 0) {
        const fullD = segments.map((s) => s.d).join(' ');
        applyDim(
          this._svgNode(
            'path',
            { d: fullD, class: 'journey-track-halo is-overview' },
            this.grpJourney
          )
        );
        applyDim(
          this._svgNode(
            'path',
            { d: fullD, class: 'journey-track-thread is-overview', stroke: accentColor },
            this.grpJourney
          )
        );
        const placedMarks = [];
        for (const seg of segments) {
          if (seg.chord < 28) continue;
          if (placedMarks.some(([px, py]) => Math.hypot(px - seg.mx, py - seg.my) < 22)) continue;
          placedMarks.push([seg.mx, seg.my]);
          appendChevron(seg, 'is-muted');
        }
        return;
      }

      const passedSegs = segments.filter((s) => s.toIdx < curIdx);
      const passedD = passedSegs.map((s) => s.d).join(' ');
      const focusSeg = segments.find((s) => s.toIdx === curIdx) || null;
      const upcomingD = segments.filter((s) => s.toIdx > curIdx).map((s) => s.d).join(' ');
      const bgD = [passedD, upcomingD].filter(Boolean).join(' ');
      if (bgD) {
        this._svgNode('path', { d: bgD, class: 'journey-track-halo' }, this.grpJourney);
      }
      if (upcomingD) {
        this._svgNode(
          'path',
          { d: upcomingD, class: 'journey-track-upcoming', stroke: accentColor },
          this.grpJourney
        );
      }
      if (passedD) {
        this._svgNode(
          'path',
          { d: passedD, class: 'journey-track-passed', stroke: accentColor },
          this.grpJourney
        );
        const placedMuted = [];
        for (const seg of passedSegs) {
          if (seg.chord < 26) continue;
          if (placedMuted.some(([px, py]) => Math.hypot(px - seg.mx, py - seg.my) < 18)) continue;
          placedMuted.push([seg.mx, seg.my]);
          appendChevron(seg, 'is-muted');
        }
      }
      if (focusSeg) {
        const haloEl = this._svgNode(
          'path',
          {
            d: focusSeg.d,
            class: isRetreat ? 'journey-track-halo is-focus is-retreat' : 'journey-track-halo is-focus',
          },
          this.grpJourney
        );
        const focusEl = this._svgNode(
          'path',
          {
            d: focusSeg.d,
            class: isRetreat ? 'journey-track-focus is-retreat' : 'journey-track-focus',
            stroke: accentColor,
          },
          this.grpJourney
        );
        if (!isRetreat) {
          const svgRect =
            this._cameraViewportRect ||
            (this.svg && typeof this.svg.getBoundingClientRect === 'function'
              ? this.svg.getBoundingClientRect()
              : null);
          const rw = (svgRect && svgRect.width) || (typeof window !== 'undefined' && window.innerWidth) || 1000;
          const rh = (svgRect && svgRect.height) || rw * 0.7;
          const curW = (this.camera && this.camera.w) || 1000;
          const curH = (this.camera && this.camera.h) || 700;
          const screenScale = Math.min(rw / curW, rh / curH);
          const estW = Math.min(curW, Math.max(320, (focusSeg.chord || 120) / 0.42));
          const drawScale = Math.max(screenScale, rw / estW, 1);
          const baseLen = focusSeg.pathLen || focusSeg.chord || 120;
          const drawLenPx = Math.max(120, Math.ceil(baseLen * drawScale * 1.35));
          for (const el of [haloEl, focusEl]) {
            if (el && el.style && typeof el.style.setProperty === 'function') {
              el.style.setProperty('--draw-len', String(drawLenPx));
            }
          }
        }
        appendChevron(focusSeg, isRetreat ? 'is-focus is-retreat' : 'is-focus');
      }
    }

    _rescaleActivePersonPins(vw, s, zoomOnly = false) {
      if (!this.activePerson || !this.grpJourney) return;
      const svgRect =
        (this.dragState && this.dragState.rect) ||
        (this.pinchState && this.pinchState.rect) ||
        this._cameraViewportRect ||
        (typeof this.svg.getBoundingClientRect === 'function'
          ? this.svg.getBoundingClientRect()
          : null);
      if (svgRect && svgRect.width) this._cameraViewportRect = svgRect;
      const rw = (svgRect && svgRect.width) || vw || 1000;
      const rh = (svgRect && svgRect.height) || rw * 0.7;
      const screenScale = Math.min(rw / this.camera.w, rh / this.camera.h);
      const pinScale = Math.max(s, 0.92 / Math.max(0.12, screenScale));
      this._lastPersonPinScale = pinScale;
      const pinScaleStr = pinScale.toFixed(3);
      const pxPerLocal = pinScale * screenScale;
      const nodes = Array.from(this.grpJourney.querySelectorAll('.journey-node')).sort(
        (a, b) => Number(a.dataset.stopIdx) - Number(b.dataset.stopIdx)
      );
      const pts = nodes.map((n) => ({
        n,
        x: Number(n.getAttribute('data-x')),
        y: Number(n.getAttribute('data-y')),
        ox: Number(n.getAttribute('data-base-ox') || 0),
        oy: Number(n.getAttribute('data-base-oy') || 0),
        isPill: n.classList.contains('is-intersect'),
        isPeerSync: n.classList.contains('is-peer-sync'),
        isBead: n.classList.contains('is-multi-bead'),
      }));
      for (let iter = 0; iter < 12; iter++) {
        for (let i = 0; i < pts.length; i++) {
          if (pts[i].isBead) continue;
          for (let j = i + 1; j < pts.length; j++) {
            if (pts[j].isBead) continue;
            const minSepPx = pts[i].isPill || pts[j].isPill ? 18.5 : 15.8;
            const pxI = pts[i].x * screenScale + pts[i].ox * pxPerLocal;
            const pyI = pts[i].y * screenScale + pts[i].oy * pxPerLocal;
            const pxJ = pts[j].x * screenScale + pts[j].ox * pxPerLocal;
            const pyJ = pts[j].y * screenScale + pts[j].oy * pxPerLocal;
            const dx = pxJ - pxI;
            const dy = pyJ - pyI;
            const dist = Math.hypot(dx, dy);
            if (dist < minSepPx) {
              let ux;
              let uy;
              if (dist < 0.05) {
                ux = 1;
                uy = 0;
              } else {
                ux = dx / dist;
                uy = dy / dist;
              }
              const push = ((minSepPx - dist) * 0.52) / Math.max(0.2, pxPerLocal);
              pts[i].ox -= ux * push;
              pts[i].oy -= uy * push;
              pts[j].ox += ux * push;
              pts[j].oy += uy * push;
            }
          }
        }
      }
      for (const p of pts) {
        setSvgAttribute(p.n, 'transform', `translate(${p.x.toFixed(1)},${p.y.toFixed(1)}) scale(${pinScaleStr})`);
        setSvgAttribute(p.n, 'data-ox', p.ox.toFixed(2));
        setSvgAttribute(p.n, 'data-oy', p.oy.toFixed(2));
        const shiftEl = p.n.querySelector('.jn-pin-shift');
        if (shiftEl) {
          setSvgAttribute(shiftEl, 'transform', `translate(${p.ox.toFixed(2)},${p.oy.toFixed(2)})`);
        }
      }
      const placedRects = pts
        .filter((p) => !p.n.classList.contains('is-other-era'))
        .map((p) => {
          const isCur = p.n.classList.contains('is-current');
          const rPxY = p.isBead
            ? 3.8 * pxPerLocal
            : p.isPill
              ? (isCur ? 6.5 : 5.6) * pxPerLocal
              : (isCur ? 8.5 : 6.6) * pxPerLocal;
          const rPxX = p.isBead
            ? 3.8 * pxPerLocal
            : p.isPill
              ? (isCur ? 10.6 : 9.4) * pxPerLocal
              : rPxY;
          const cx = p.x * screenScale + p.ox * pxPerLocal;
          const cy = p.y * screenScale + p.oy * pxPerLocal;
          return {
            left: cx - rPxX,
            right: cx + rPxX,
            top: cy - rPxY,
            bottom: cy + rPxY,
          };
        });
      const defaultSlots = [
        { idx: 0, anchor: 'middle', lx: '0', ly: '-12.2', nx: 0, ny: -12.2 },
        { idx: 1, anchor: 'middle', lx: '0', ly: '21.8', nx: 0, ny: 21.8 },
        { idx: 2, anchor: 'start', lx: '11.2', ly: '3.8', nx: 11.2, ny: 3.8 },
        { idx: 3, anchor: 'end', lx: '-11.2', ly: '3.8', nx: -11.2, ny: 3.8 },
      ];
      const pillSlots = [
        { idx: 0, anchor: 'middle', lx: '0', ly: '-9.8', nx: 0, ny: -9.8 },
        { idx: 1, anchor: 'middle', lx: '0', ly: '17.2', nx: 0, ny: 17.2 },
        { idx: 2, anchor: 'start', lx: '11.8', ly: '3.5', nx: 11.8, ny: 3.5 },
        { idx: 3, anchor: 'end', lx: '-11.8', ly: '3.5', nx: -11.8, ny: 3.5 },
      ];
      const curPt = pts.find((item) => item.n.classList.contains('is-current')) || null;
      const labelOrder = pts
        .slice()
        .sort((a, b) => {
          const rank = (item) =>
            item.n.classList.contains('is-current')
              ? 0
              : item.isPill || item.isPeerSync
                ? 1
                : 2;
          return rank(a) - rank(b);
        });
      for (const p of labelOrder) {
        const lbl = p.n.querySelector('.jn-label');
        if (!lbl || lbl.classList.contains('is-hover-only-label')) continue;
        const isCur = p.n.classList.contains('is-current');
        const baseSlots = p.isPill ? pillSlots : defaultSlots;
        let candSlots = baseSlots;
        const prefPos = p.n.dataset && p.n.dataset.labelPos;
        const posSlotIdx = { top: 0, bottom: 1, right: 2, left: 3 }[prefPos];
        if (posSlotIdx !== undefined) {
          candSlots = [
            baseSlots[posSlotIdx],
            ...baseSlots.filter((_, idx) => idx !== posSlotIdx),
          ];
        } else if (
          isCur &&
          !p.isPill &&
          p.n.dataset &&
          p.n.dataset.inDx !== undefined &&
          p.n.dataset.inDy !== undefined
        ) {
          const dx = Number(p.n.dataset.inDx);
          const dy = Number(p.n.dataset.inDy);
          if (Math.hypot(dx, dy) > 4) {
            const orderIdxs =
              Math.abs(dx) > Math.abs(dy) * 1.15
                ? dx > 0
                  ? [2, 0, 1, 3]
                  : [3, 0, 1, 2]
                : dy > 0
                  ? [1, 2, 3, 0]
                  : [0, 2, 3, 1];
            candSlots = orderIdxs.map((idx) => baseSlots[idx]);
          }
        } else if (p.isBead && curPt && curPt !== p) {
          const vx = curPt.x - p.x;
          const vy = curPt.y - p.y;
          const orderIdxs =
            Math.abs(vx) > Math.abs(vy) * 1.15
              ? vx < 0
                ? [2, 0, 1, 3]
                : [3, 0, 1, 2]
              : vy < 0
                ? [1, 2, 3, 0]
                : [0, 2, 3, 1];
          candSlots = orderIdxs.map((idx) => baseSlots[idx]);
        }
        const fontPx = isCur || p.isPill ? 11.2 : 10.2;
        const textW = (this._estimateLocalTextWidth(lbl.textContent, fontPx, 0) + 3.6) * pxPerLocal;
        const textH = (fontPx * 1.18 + 2.4) * pxPerLocal;
        const cx = p.x * screenScale + p.ox * pxPerLocal;
        const cy = p.y * screenScale + p.oy * pxPerLocal;
        const orderedSlots = candSlots;
        let chosenSlot = null;
        let chosenRect = null;
        let leastOverlap = Infinity;
        let fallbackSlot = null;
        let fallbackRect = null;
        for (const sl of orderedSlots) {
          const bx = cx + sl.nx * pxPerLocal;
          const by = cy + sl.ny * pxPerLocal;
          const left =
            sl.anchor === 'start' ? bx : sl.anchor === 'end' ? bx - textW : bx - textW * 0.5;
          const r = {
            left,
            right: left + textW,
            top: by - textH * 0.82,
            bottom: by + textH * 0.18,
          };
          let ovArea = 0;
          for (const o of placedRects) {
            const ox = Math.min(r.right, o.right) - Math.max(r.left, o.left);
            const oy = Math.min(r.bottom, o.bottom) - Math.max(r.top, o.top);
            if (ox > 0 && oy > 0) ovArea += ox * oy;
          }
          if (ovArea === 0) {
            chosenSlot = sl;
            chosenRect = r;
            break;
          }
          if (ovArea < leastOverlap) {
            leastOverlap = ovArea;
            fallbackSlot = sl;
            fallbackRect = r;
          }
        }
        if (!chosenSlot && (isCur || p.isPill || p.isPeerSync)) {
          chosenSlot = fallbackSlot || orderedSlots[0];
          chosenRect = fallbackRect;
        }
        if (chosenSlot) {
          lbl.style.display = '';
          lbl.style.textAnchor = chosenSlot.anchor;
          lbl.dataset.slotIdx = String(chosenSlot.idx);
          setSvgAttribute(lbl, 'text-anchor', chosenSlot.anchor);
          setSvgAttribute(lbl, 'x', chosenSlot.lx);
          setSvgAttribute(lbl, 'y', chosenSlot.ly);
          placedRects.push(chosenRect);
        } else {
          lbl.style.display = 'none';
        }
      }
    }
  }

  function install(Ctrl) {
    HistoricalAtlasController = Ctrl;
    MercatorProjector = Ctrl._projectorClass || (typeof window !== 'undefined' ? window.MercatorProjector : null);
    escHtml = Ctrl._escHtml;
    SVG_ICONS = Ctrl._svgIcons;
    Ctrl._extendPrototype(AtlasPersonMixin);
  }

  if (typeof window === 'undefined') return;
  const readyCtrl = window.HistoricalAtlasController;
  if (readyCtrl && typeof readyCtrl._extendPrototype === 'function') {
    install(readyCtrl);
  } else {
    (window.__ATLAS_MIXINS = window.__ATLAS_MIXINS || []).push(install);
  }
})();
