/**
 * Place Genealogy Module (点地溯源)
 * Attaches spatial-temporal place genealogy, era-matched settlement/prefecture lookup,
 * and city/pass lore banner resolution methods onto HistoricalAtlasController.
 */
(function () {
  'use strict';

  // Bound at install time so this file may load before or after js/app.js.
  let HistoricalAtlasController = null;
  let MercatorProjector = null;
  let escHtml = null;
  let SVG_ICONS = null;

  const SHAPE_SIG_WEAK = new WeakMap();

  const PLACE_TOPIC_SLUGS = {
    西安: 'xian',
    洛阳: 'luoyang',
    北京: 'beijing',
    南京: 'nanjing',
    开封: 'kaifeng',
    成都: 'chengdu',
    杭州: 'hangzhou',
    荆州: 'jingzhou',
    扬州: 'yangzhou',
    襄阳: 'xiangyang',
    广州: 'guangzhou',
    太原: 'taiyuan',
    大同: 'datong',
    武威: 'wuwei',
    敦煌: 'dunhuang',
    长沙: 'changsha',
    福州: 'fuzhou',
    汉中: 'hanzhong',
    苏州: 'suzhou',
    桂林: 'guilin',
    大理: 'dali',
    拉萨: 'lhasa',
  };

  class AtlasGenealogyMixin {
    // ---------------- Place Genealogy (Trace Place) ----------------
    toggleGenealogySheetExpand(force) {
      const cardEl = this._id('genealogy-card');
      const btnEl = this._id('act-expand-genealogy');
      const next =
        typeof force === 'boolean'
          ? force
          : Boolean(cardEl && !cardEl.classList.contains('is-sheet-expanded'));
      this.genealogySheetExpanded = next;
      if (cardEl && cardEl.classList) {
        cardEl.classList.toggle('is-sheet-expanded', next);
        if (next && typeof cardEl.querySelector === 'function') {
          const curRow = cardEl.querySelector('#genealogy-timeline li.is-current');
          if (curRow && typeof curRow.scrollIntoView === 'function') {
            curRow.scrollIntoView({ block: 'center' });
          }
        }
      }
      if (btnEl) {
        btnEl.innerHTML = next ? SVG_ICONS.collapse : SVG_ICONS.expand;
        btnEl.setAttribute('aria-expanded', String(next));
        if (btnEl.classList) btnEl.classList.toggle('is-active', next);
      }
    }

    _clearActiveTrace() {
      if (this.activeTrace) this._scheduleUrlSync();
      this.activeTrace = null;
      this.activeTraceLabel = '';
      this.activeTraceLabelEn = '';
      this.activeReturnPerson = null;
      if (this.grpGenealogy) this.grpGenealogy.innerHTML = '';
      if (this.grpSettlements && typeof this.grpSettlements.querySelectorAll === 'function') {
        this.grpSettlements
          .querySelectorAll('.settlement-node.is-trace-city')
          .forEach((el) => el.classList.remove('is-trace-city'));
      }
      this._syncTracedPrefecture();
      const cardEl = this._id('genealogy-card');
      if (cardEl && cardEl.classList) cardEl.classList.remove('is-person-step');
    }

    _syncTracedPrefecture() {
      if (!this.grpPrefectures || typeof this.grpPrefectures.querySelectorAll !== 'function') {
        return;
      }
      this.grpPrefectures
        .querySelectorAll('.prefecture-shape.is-traced')
        .forEach((el) => el.classList.remove('is-traced'));
      const cardEl = this._id('genealogy-card');
      if (!this.activeTrace || (cardEl && cardEl.classList.contains('is-hidden'))) {
        return;
      }
      const [lng, lat] = this.activeTrace;
      const snap = this.lastRenderedSnap;
      if (!snap || !Array.isArray(snap.prefectures)) return;
      let matchedPrefTitle = '';
      for (const pref of snap.prefectures) {
        if (pref && pref.title && MercatorProjector.pointInShape(lng, lat, pref.shape)) {
          matchedPrefTitle = pref.title;
          break;
        }
      }
      if (!matchedPrefTitle) return;
      this.grpPrefectures.querySelectorAll('.prefecture-shape').forEach((el) => {
        if (el.dataset && el.dataset.prefTitle === matchedPrefTitle) {
          el.classList.add('is-traced');
          if (el.parentNode && typeof el.parentNode.insertBefore === 'function') {
            const regCasing = el.parentNode.querySelector('.region-shape-casing, .region-caption');
            if (regCasing) {
              el.parentNode.insertBefore(el, regCasing);
            } else if (typeof el.parentNode.appendChild === 'function') {
              el.parentNode.appendChild(el);
            }
          }
        }
      });
    }

    _resolvePlaceLoreBanner(
      lng,
      lat,
      matchedPass,
      identityModern,
      rowsData,
      year = this.year,
      matchedPassLoc = null
    ) {
      if (matchedPass) {
        const loc = matchedPassLoc || this._passLocation(matchedPass, year);
        return {
          badge: this.locale === 'en' ? 'Strategic Pass' : '雄关形胜',
          tag: (this.locale === 'en' ? loc.rangeEn : loc.rangeZh) || '',
          desc: (this.locale === 'en' ? matchedPass.chokepointEn : matchedPass.chokepointZh) || '',
          tagEn: loc.rangeEn || '',
          descEn: matchedPass.chokepointEn || '',
        };
      }
      let bestCity = null;
      let bestKm = 28;
      const idRoot = identityModern ? String(identityModern).split(/[·/、]/)[0].trim() : '';
      const modLoc = idRoot ? this._resolveModernLocationAt(lng, lat) : null;
      const modProv = modLoc && modLoc.modernTitle ? modLoc.modernTitle : '';
      const matchesIdentityModern = (rawModern) => {
        if (!rawModern) return false;
        const cleanMod = this._stripModernProvincePrefix(
          String(rawModern).replace(/（.*?）|\(.*?\)/g, '').trim(),
          modProv
        );
        const mRoot = cleanMod.split(/[·/、]/)[0].trim();
        return Boolean(
          (idRoot &&
            mRoot &&
            (mRoot === idRoot ||
              cleanMod === identityModern ||
              identityModern.startsWith(mRoot) ||
              mRoot.startsWith(idRoot))) ||
            (modProv && modProv.endsWith('市') && mRoot && modProv.startsWith(mRoot))
        );
      };
      for (const c of HistoricalAtlasController.CITY_LORE) {
        if (!Array.isArray(c.coord)) continue;
        const km = this.projector.greatCircleKm([lng, lat], c.coord);
        const isSameModern = matchesIdentityModern(c.modern);
        if (idRoot && !isSameModern && km > 5) continue;
        const modMatch = isSameModern && km <= 42;
        if (km <= bestKm || (modMatch && km < bestKm + 15)) {
          bestKm = Math.min(bestKm, km);
          bestCity = c;
        }
      }
      if (bestCity) {
        return {
          badge: this.locale === 'en' ? 'Historic City' : '名城形胜',
          tag: this.locale === 'en' ? bestCity.tagEn : bestCity.tagZh,
          desc: this.locale === 'en' ? bestCity.descEn : bestCity.descZh,
          tagEn: bestCity.tagEn,
          descEn: bestCity.descEn,
          topicSlug: PLACE_TOPIC_SLUGS[bestCity.modern] || '',
        };
      }

      const isSamePlaceNear = (near) =>
        Boolean(
          near &&
            near.km < 25 &&
            (!idRoot ||
              near.km <= 5 ||
              !near.s ||
              !near.s.modern ||
              matchesIdentityModern(near.s.modern))
        );
      const preModRows = rowsData
        ? rowsData.filter((r) => r.d && r.d.key !== 'roc' && r.d.key !== 'prc' && isSamePlaceNear(r.near))
        : (this.dynasties || [])
            .filter((dyn) => dyn.key !== 'roc' && dyn.key !== 'prc')
            .map((dyn) => ({
              d: dyn,
              near: this._findNearestSettlement(dyn.settlements, lng, lat, 25),
            }))
            .filter((r) => isSamePlaceNear(r.near));
      let gazHit = null;
      let gazHitKm = 22.0001;
      for (const g of HistoricalAtlasController.PLACE_GAZETTEER) {
        if (!Array.isArray(g.coord)) continue;
        const km = this.projector.greatCircleKm([lng, lat], g.coord);
        if (km >= gazHitKm) continue;
        if (idRoot && km > 5 && g.modern && !matchesIdentityModern(g.modern)) continue;
        gazHitKm = km;
        gazHit = g;
      }

      const isEn = this.locale === 'en';
      const modCompareEn = identityModern
        ? String(this._enModernCity(identityModern) || '').trim()
        : '';
      const ancNamesZh = [];
      const ancNamesEn = [];
      const addAncName = (raw) => {
        if (!raw) return;
        const rawTrim = String(raw).trim();
        const cleanZh = rawTrim.replace(/（.*?）|\(.*?\)/g, '').trim();
        if (cleanZh && cleanZh !== identityModern && !ancNamesZh.includes(cleanZh)) {
          ancNamesZh.push(cleanZh);
        }
        const enRaw = this._enDict(rawTrim);
        const cleanEn = String(enRaw || '').replace(/（.*?）|\(.*?\)/g, '').trim();
        if (
          cleanEn &&
          !/[\u4e00-\u9fa5]/.test(cleanEn) &&
          cleanEn !== identityModern &&
          cleanEn !== modCompareEn &&
          !ancNamesEn.includes(cleanEn)
        ) {
          ancNamesEn.push(cleanEn);
        }
      };
      for (const r of preModRows) {
        addAncName(r.near.s.ancient);
      }
      if (gazHit) {
        addAncName(gazHit.name);
        for (const al of gazHit.aliases || []) {
          if (ancNamesZh.length >= 4 && ancNamesEn.length >= 4) break;
          addAncName(al);
        }
      }

      const roleGroupsZh = [];
      const roleGroupsEn = [];
      for (const r of preModRows) {
        if (!r.near.s.remark) continue;
        const remZh = r.near.s.remark;
        const dynZh = r.d.title;
        const exZh = roleGroupsZh.find((g) => g.rem === remZh);
        if (exZh) {
          if (!exZh.dyns.includes(dynZh) && exZh.dyns.length < 2) {
            exZh.dyns.push(dynZh);
          }
        } else if (roleGroupsZh.length < 4) {
          roleGroupsZh.push({ dyns: [dynZh], rem: remZh });
        }

        const remEn = this._enDict(remZh);
        const enDynObj =
          (this.enLocale && this.enLocale.dynasties && this.enLocale.dynasties[r.d.key]) || {};
        const dynEn = enDynObj.name || r.d.title;
        if (remEn && !/[\u4e00-\u9fa5]/.test(remEn)) {
          const exEn = roleGroupsEn.find((g) => g.rem === remEn);
          if (exEn) {
            if (!exEn.dyns.includes(dynEn) && exEn.dyns.length < 2) {
              exEn.dyns.push(dynEn);
            }
          } else if (roleGroupsEn.length < 4) {
            roleGroupsEn.push({ dyns: [dynEn], rem: remEn });
          }
        }
      }

      if (!roleGroupsZh.length) {
        const keyEraSet = new Set(['qin', 'xihan', 'tang', 'beisong', 'yuan', 'ming', 'qing']);
        const eraRows = rowsData
          ? rowsData.filter((r) => r.d && keyEraSet.has(r.d.key))
          : (this.dynasties || [])
              .filter((dyn) => keyEraSet.has(dyn.key))
              .map((dyn) => {
                const sk = this._resolveSnapKey(dyn, dyn.focusYear);
                const sn = (this.snapshots && this.snapshots[sk]) || {
                  polities: [],
                  regions: [],
                  prefectures: [],
                };
                const eh = this._resolveEraPlaceAt(lng, lat, dyn, sn);
                return {
                  d: dyn,
                  polityHit: eh.polity,
                  regionObjs: eh.regionObjs,
                  prefObjs: eh.prefObjs,
                };
              });
        for (const r of eraRows) {
          const regs = r.regionObjs || [];
          const prefs = r.prefObjs || [];
          for (const p of prefs) addAncName(p.title);
          const seenItemTitles = new Set();
          const items = [...regs, ...prefs].filter((x) => {
            if (!x || !x.title || seenItemTitles.has(x.title)) return false;
            seenItemTitles.add(x.title);
            return true;
          });
          if (!items.length && !r.polityHit) continue;
          const remZh = items.length ? `属${items.map((x) => x.title).join('·')}` : `属${r.polityHit}`;
          const dynZh = r.d.title;
          const exZh = roleGroupsZh.find((g) => g.rem === remZh);
          if (exZh) {
            if (!exZh.dyns.includes(dynZh) && exZh.dyns.length < 2) exZh.dyns.push(dynZh);
          } else if (roleGroupsZh.length < 4) {
            roleGroupsZh.push({ dyns: [dynZh], rem: remZh });
          }

          const enParts = items
            .map((x) => this._enDict(x.title))
            .filter((s) => s && !/[\u4e00-\u9fa5]/.test(s));
          const polEn = r.polityHit ? this._enDict(r.polityHit) : '';
          const remEn = enParts.length
            ? `Administered under ${enParts.join(' · ')}`
            : polEn && !/[\u4e00-\u9fa5]/.test(polEn)
              ? `Within ${polEn}`
              : '';
          const enDynObj =
            (this.enLocale && this.enLocale.dynasties && this.enLocale.dynasties[r.d.key]) || {};
          const dynEn = enDynObj.name || r.d.title;
          if (remEn) {
            const exEn = roleGroupsEn.find((g) => g.rem === remEn);
            if (exEn) {
              if (!exEn.dyns.includes(dynEn) && exEn.dyns.length < 2) exEn.dyns.push(dynEn);
            } else if (roleGroupsEn.length < 4) {
              roleGroupsEn.push({ dyns: [dynEn], rem: remEn });
            }
          }
        }
        if (!roleGroupsZh.length && identityModern && modLoc && modLoc.inModernChina && (identityModern === '三沙' || lat <= 18.5)) {
          roleGroupsZh.push({ dyns: ['现代'], rem: `${identityModern}及南海诸岛海域重镇` });
          roleGroupsEn.push({
            dyns: ['Modern'],
            rem: `Strategic municipality of ${modCompareEn || 'China'}`,
          });
        }
      }

      if (!roleGroupsZh.length) return null;
      const tagZh = ancNamesZh.length
        ? `古称${ancNamesZh.slice(0, 4).join('、')}`
        : '历代建置要览';
      const descZh = `${roleGroupsZh.map((g) => `${g.dyns.join('·')}：${g.rem}`).join('；')}。`;
      const tagEn = ancNamesEn.length
        ? `Historic ${ancNamesEn.slice(0, 3).join(' / ')}`
        : 'Historical Evolution';
      const descEn = roleGroupsEn.length
        ? `${roleGroupsEn.map((g) => `${g.dyns.join('/')}: ${g.rem}`).join('; ')}.`
        : descZh;

      return {
        badge: isEn ? 'City Profile' : '城池形胜',
        tag: isEn ? (roleGroupsEn.length ? tagEn : tagZh) : tagZh,
        desc: isEn ? descEn : descZh,
        tagEn: roleGroupsEn.length ? tagEn : tagZh,
        descEn,
      };
    }

    _findNearbyPass(lng, lat, maxKm = 32, year = this.year) {
      let best = null;
      let bestKm = maxKm;
      const passes = HistoricalAtlasController.STRATEGIC_PASSES;
      const normLoc = (p, src) => ({
        coord: (src && src.coord) || p.coord,
        modernZh: (src && src.modernZh) || p.modernZh,
        modernEn: (src && src.modernEn) || p.modernEn,
        rangeZh: (src && src.rangeZh) || p.rangeZh,
        rangeEn: (src && src.rangeEn) || p.rangeEn,
        align: (src && src.align) || p.align || 'r',
      });
      for (const p of passes) {
        if (
          (p.appear !== undefined && year < p.appear) ||
          (p.vanish !== undefined && year >= p.vanish)
        ) {
          continue;
        }
        const loc = this._passLocation(p, year);
        const km = this.projector.greatCircleKm([lng, lat], loc.coord);
        if (km <= bestKm) {
          bestKm = km;
          best = { pass: p, km, loc };
        }
      }
      if (!best) {
        for (const p of passes) {
          const candidates = [normLoc(p, p), ...(p.eraLocations || []).map((e) => normLoc(p, e))];
          for (const loc of candidates) {
            const km = this.projector.greatCircleKm([lng, lat], loc.coord);
            if (km <= bestKm) {
              bestKm = km;
              best = { pass: p, km, loc };
            }
          }
        }
      }
      return best;
    }

    _collectPlaceEventsForDynasty(d, lng, lat, near) {
      const results = [];
      const nearCity = near && near.km <= 42 ? near.s : null;
      const isCloseCoord = (c, maxKm = 58) => {
        if (!c) return false;
        if (this.projector.greatCircleKm([lng, lat], c) <= maxKm) return true;
        if (nearCity && this.projector.greatCircleKm(nearCity.coord, c) <= maxKm * 0.88) return true;
        return false;
      };
      const matchesSiteName = (siteStr) => {
        if (!nearCity || !siteStr) return false;
        const cleanAnc = nearCity.ancient.replace(/（.*?）|\(.*?\)/g, '').trim();
        if (cleanAnc.length >= 2 && siteStr.includes(cleanAnc)) return true;
        if (Array.isArray(nearCity.aliases)) {
          for (const al of nearCity.aliases) {
            const cleanAl = String(al || '').replace(/（.*?）|\(.*?\)/g, '').trim();
            if (cleanAl.length >= 2 && siteStr.includes(cleanAl)) return true;
          }
        }
        if (nearCity.modern) {
          const parts = nearCity.modern.split(/[·/、]/).map((s) => s.trim()).filter((s) => s.length >= 2);
          if (parts.some((p) => siteStr.includes(p))) return true;
        }
        return false;
      };

      // Two seats can lie within one radius (Yangzhou and Zhenjiang are 21 km apart across the
      // Yangtze). An event pinned on another known city, and at least twice as far from here,
      // is that city's. Successive sites of one city (范阳, 大都, 北平), subordinate counties of
      // the same prefecture-level city (e.g. 怀化·芷江 for 怀化), and posts/camps around a city
      // (陈桥驿) are not treated as "another" city.
      this._everySettlement = this._everySettlement || this.dynasties.flatMap((dy) => dy.settlements || []);
      if (!this._prcSettlements) {
        const prcDyn = this.dynasties.find((dy) => dy.key === 'prc');
        this._prcSettlements = (prcDyn && prcDyn.settlements) || [];
      }
      const modernPrefOf = (s) => (s && s.modern ? String(s.modern).split(/[·/、]/)[0].trim() : '');
      const queriedPrc = this._findNearestSettlement(this._prcSettlements, lng, lat, 15);
      const queriedPref = queriedPrc ? modernPrefOf(queriedPrc.s) : '';
      const onAnotherCity = (c) => {
        const other = this._findNearestSettlement(this._everySettlement, c[0], c[1], 12);
        if (!other) return false;
        if (queriedPref && modernPrefOf(other.s) === queriedPref) return false;
        const km = (p) => this.projector.greatCircleKm(p, other.s.coord);
        if (km([lng, lat]) <= 15 || (nearCity && km(nearCity.coord) <= 15)) return false;
        return other.km * 2 < this.projector.greatCircleKm([lng, lat], c);
      };
      const isNearby = (c, maxKm) => isCloseCoord(c, maxKm) && !onAnotherCity(c);

      // 1. Dynasty milestones
      for (const m of d.milestones || []) {
        const mCoords = this._milestoneCoords(m);
        const veryClose = mCoords.some((mc) => isNearby(mc, 28));
        // Guard site-name matching by coordinate proximity so historical homonyms
        // (e.g. Northern Song 南京应天府 at Shangqiu vs. Jiangsu Nanjing) do not leak across regions.
        const siteMatch =
          matchesSiteName(m.site) && (!mCoords.length || mCoords.some((mc) => isCloseCoord(mc, 100)));
        if (siteMatch || veryClose || (!nearCity && mCoords.some((mc) => isCloseCoord(mc, 48)))) {
          results.push({
            year: m.year,
            text: this.milestoneHeadline(d, m),
            milestone: m,
          });
        }
      }

      const sharesCjkBigram = (a, b) => {
        const s1 = String(a || '');
        const s2 = String(b || '');
        for (let i = 0; i < s1.length - 1; i++) {
          const bg = s1.slice(i, i + 2);
          if (/^[\u4e00-\u9fa5]{2}$/.test(bg) && s2.includes(bg)) return true;
        }
        return false;
      };

      // 2. Historical journeys. Stop titles are headings ("外放通判·寄情西湖"), so
      // they are shown as "苏轼：外放通判，寄情西湖" to read like the other events;
      // the place is already the panel's subject.
      for (const j of HistoricalAtlasController.HISTORICAL_JOURNEYS) {
        const person = HistoricalAtlasController.PERSON_PROFILES.find(
          (p) => p.journeyKey === j.key || p.key === j.key
        );
        const nameZh = person ? person.zh : j.shortZh;
        const nameEn = person ? person.en : j.shortEn;
        j.stops.forEach((st) => {
          const matchesDyn = st.dynastyKey
            ? st.dynastyKey === d.key
            : st.year >= d.fromYear && st.year <= d.toYear;
          if (!matchesDyn) return;
          const isDupStop = results.some(
            (r) =>
              r.year === st.year &&
              (String((r.milestone && r.milestone.headline) || r.text || '').includes(nameZh) ||
                sharesCjkBigram((r.milestone && r.milestone.headline) || r.text, st.titleZh))
          );
          if (isNearby(st.coord, 45) && !isDupStop) {
            // Descriptions that already name the person ("黄河决口逼城，苏轼……") need no prefix.
            const descZh = st.descZh.split(/[；。]/)[0];
            const descEn = `${st.descEn.split('.')[0]}.`;
            results.push({
              year: st.year,
              text:
                this.locale === 'en'
                  ? `${nameEn}: ${st.titleEn}`
                  : `${nameZh}：${st.titleZh.replace(/\s*·\s*/g, '，')}`,
              milestone: {
                year: st.year,
                headline: descZh.includes(nameZh) ? descZh : `${nameZh}：${descZh}`,
                headlineEn: descEn.includes(nameEn) ? descEn : `${nameEn}: ${descEn}`,
                site: `${st.ancientZh}（今${st.modernZh}）`,
                siteEn: `${st.ancientEn} (${st.modernEn})`,
                coord: st.coord,
              },
            });
          }
        });
      }

      // 3. Curated landmark events
      for (const lm of HistoricalAtlasController.PLACE_LANDMARK_EVENTS) {
        const dynMatch = lm.dynastyKey
          ? (lm.dynastyKey === d.key || (lm.dynastyKey === 'nanbeichao' && d.key === 'nanbei'))
          : (lm.year >= d.fromYear && lm.year <= d.toYear);
        if (!dynMatch) continue;
        if (isNearby(lm.coord, 45)) {
          const dup = results.some((r) =>
            r.fromLandmark
              ? r.year === lm.year && sharesCjkBigram(r.milestone && r.milestone.headline, lm.zh)
              : Math.abs(r.year - lm.year) <= 3 && (r.year === lm.year || sharesCjkBigram(r.milestone && r.milestone.headline, lm.zh))
          );
          if (!dup) {
            results.push({
              year: lm.year,
              text: this.locale === 'en' ? lm.en : lm.zh,
              milestone: {
                year: lm.year,
                headline: lm.zh,
                headlineEn: lm.en,
                site: lm.site,
                siteEn: lm.siteEn,
                coord: lm.coord,
              },
              fromLandmark: true,
            });
          }
        }
      }

      results.sort((a, b) => a.year - b.year);
      return results;
    }

    _stripModernProvincePrefix(raw, modernTitle) {
      if (!raw) return '';
      const provStem = modernTitle
        ? String(modernTitle).replace(/(省|市|自治区|特别行政区|壮族|回族|维吾尔|藏族)+$/g, '')
        : '';
      const provPrefix = [provStem, provStem.slice(0, 2)].find(
        (p) => p && p.length >= 2 && raw.startsWith(p) && raw.length > p.length + 1
      );
      let res = (provPrefix ? raw.slice(provPrefix.length) : raw).replace(/^[·/、\s]+/, '');
      if (modernTitle) {
        const trailMatch = res.match(/（([^）]+)）$/);
        if (trailMatch) {
          const inner = trailMatch[1].trim();
          if (
            inner === modernTitle ||
            (provStem && inner === provStem) ||
            (modernTitle === '蒙古国' && inner === '外蒙古')
          ) {
            res = res.slice(0, trailMatch.index).trim();
          }
        }
      }
      return res;
    }

    _resolveModernLocationAt(lng, lat) {
      const provs = this.provinces || [];
      for (const prov of provs) {
        if (String(prov.code).includes('_JD')) continue;
        if (prov.rings.some((poly) => MercatorProjector.pointInPolygonRings(lng, lat, poly))) {
          return { modernTitle: prov.title, inModernChina: true };
        }
      }
      for (const nb of (this.snapshots && this.snapshots.neighbors) || []) {
        if (MercatorProjector.pointInShape(lng, lat, nb.shape)) {
          return { modernTitle: nb.title, inModernChina: false };
        }
      }
      if (lng >= 109.0 && lng <= 118.5 && lat >= 3.4 && lat <= 18.3) {
        if (this._hainanSouthReefsProvs !== provs) {
          this._hainanSouthReefsProvs = provs;
          const hn = provs.find((p) => String(p.code) === '460000');
          this._hainanSouthReefs = hn
            ? (hn.rings || []).filter((poly) => poly[0] && poly[0].every(([, y]) => y < 18.2))
            : [];
        }
        const tol2 = 0.55 * 0.55;
        for (const poly of this._hainanSouthReefs || []) {
          for (const [x, y] of poly[0]) {
            const dx = x - lng;
            const dy = y - lat;
            if (dx * dx + dy * dy <= tol2) {
              return { modernTitle: '海南省', inModernChina: true };
            }
          }
        }
      }
      return { modernTitle: '', inModernChina: false };
    }

    _getCanonicalPlaces() {
      if (this._canonicalPlaces) return this._canonicalPlaces;
      const seen = new Set();
      const list = [];
      for (const d of this.dynasties || []) {
        for (const s of d.settlements || []) {
          if (!s.modern || !Array.isArray(s.coord)) continue;
          const key = `${s.modern}:${Math.round(s.coord[0] * 100)},${Math.round(s.coord[1] * 100)}`;
          if (seen.has(key)) continue;
          seen.add(key);
          list.push({
            ancient: s.ancient,
            aliases: s.aliases || [],
            modern: s.modern,
            coord: s.coord,
            isCapital: false,
          });
        }
      }
      for (const g of HistoricalAtlasController.PLACE_GAZETTEER) {
        if (!g.modern || !Array.isArray(g.coord)) continue;
        if (list.some((p) => this.projector.greatCircleKm(p.coord, g.coord) <= 15)) continue;
        list.push({
          ancient: g.name,
          aliases: g.aliases || [],
          modern: g.modern,
          coord: g.coord,
          isCapital: false,
        });
      }
      this._canonicalPlaces = list;
      return list;
    }

    _findNearestSettlement(items, lng, lat, maxKm = 170) {
      let best = null;
      let bestKm = maxKm;
      for (const s of items || []) {
        const km = this.projector.greatCircleKm([lng, lat], s.coord);
        if (km < bestKm) {
          bestKm = km;
          best = { s, km };
        }
      }
      return best;
    }

    _shapeAnchorOrCentroid(item) {
      if (item && Array.isArray(item.anchor) && item.anchor.length === 2) return item.anchor;
      const shape = item && item.shape;
      if (!shape || !shape.coordinates) return [0, 0];
      const ring = shape.type === 'Polygon' ? shape.coordinates[0] : (shape.coordinates[0] && shape.coordinates[0][0]);
      if (!ring || !ring.length) return [0, 0];
      let sx = 0, sy = 0;
      for (const pt of ring) {
        sx += pt[0];
        sy += pt[1];
      }
      return [sx / ring.length, sy / ring.length];
    }

    _minVertexDistSq(lng, lat, shape) {
      if (!shape || !shape.coordinates) return Infinity;
      const polys = shape.type === 'Polygon' ? [shape.coordinates] : shape.coordinates;
      let best = Infinity;
      for (const poly of polys) {
        const ring = poly && poly[0];
        if (!ring) continue;
        for (const pt of ring) {
          const d2 = (pt[0] - lng) * (pt[0] - lng) + (pt[1] - lat) * (pt[1] - lat);
          if (d2 < best) best = d2;
        }
      }
      return best;
    }

    _resolveEraPlaceAt(lng, lat, d, snap, modernLoc, closestOverall, year) {
      const loc = modernLoc || this._resolveModernLocationAt(lng, lat);
      const closest =
        closestOverall !== undefined
          ? closestOverall
          : this._findNearestSettlement(this._getCanonicalPlaces(), lng, lat, 160);
      let polity = null;
      const regionObjs = [];
      const prefObjs = [];
      if (d && d.key === 'prc') {
        polity = loc.inModernChina ? '中华人民共和国' : loc.modernTitle || null;
      } else if (snap) {
        const hit = this._polityAt(lng, lat, snap);
        polity = hit ? hit.title : null;
        for (const reg of snap.regions || []) {
          if (
            MercatorProjector.pointInShape(lng, lat, reg.shape) &&
            !regionObjs.some((r) => r.title === reg.title)
          ) {
            regionObjs.push(reg);
          }
        }
        if (!d || d.key !== 'roc') {
          for (const pref of snap.prefectures || []) {
            if (
              MercatorProjector.pointInShape(lng, lat, pref.shape) &&
              !prefObjs.some((p) => p.title === pref.title)
            ) {
              prefObjs.push(pref);
            }
          }
        }
      }
      let near = this._findNearestSettlement(d && d.settlements, lng, lat, 175);
      // One site can carry an entry per name (江宁 → 天京 → 江宁): take the one on the map that year.
      const offMap = (s) =>
        (s.appear !== undefined && year < s.appear) || (s.vanish !== undefined && year >= s.vanish);
      if (near && year !== undefined && offMap(near.s)) {
        const [x, y] = near.s.coord;
        const twin = d.settlements.find((s) => s.coord[0] === x && s.coord[1] === y && !offMap(s));
        if (twin) near = { s: twin, km: near.km };
      }
      const closestModernMatchesNear = (cMod, nMod) => {
        const cleanRoot = (raw) =>
          this._stripModernProvincePrefix(
            String(raw || '').replace(/（.*?）|\(.*?\)/g, '').trim(),
            loc.modernTitle
          )
            .split(/[·/、]/)[0]
            .trim();
        const cRoot = cleanRoot(cMod);
        const nRoot = cleanRoot(nMod);
        return Boolean(
          cRoot && nRoot && (cRoot === nRoot || cRoot.includes(nRoot) || nRoot.includes(cRoot))
        );
      };
      if (
        d &&
        (d.key === 'roc' || d.key === 'prc') &&
        closest &&
        closest.s &&
        closest.s.modern &&
        (!near ||
          (near.km > 25 && closest.km + 5 < near.km) ||
          (closest.km <= 5 &&
            near.km > closest.km + 8 &&
            !closestModernMatchesNear(closest.s.modern, near.s.modern)))
      ) {
        const rawMod = String(closest.s.modern).replace(/（.*?）|\(.*?\)/g, '').trim();
        const cleanMod = this._stripModernProvincePrefix(rawMod, loc.modernTitle) || rawMod;
        near = {
          s: {
            ancient: cleanMod,
            rawModern: closest.s.modern,
            modern: closest.s.modern,
            coord: closest.s.coord,
            isCapital: false,
          },
          km: closest.km,
        };
      } else if (
        d &&
        d.key !== 'roc' &&
        d.key !== 'prc' &&
        prefObjs.length > 0 &&
        closest &&
        closest.km < 25 &&
        near &&
        near.km >= 25
      ) {
        near = null;
      }

      // Prevent cross-Yangtze false-positive settlement matches between Zhenjiang/Nanjing (south) and Yangzhou/Pukou (north)
      if (
        near &&
        near.km <= 25 &&
        near.s &&
        Array.isArray(near.s.coord) &&
        lng >= 118.5 &&
        lng <= 120.2 &&
        ((lat <= 32.24 && near.s.coord[1] >= 32.28) || (lat >= 32.28 && near.s.coord[1] <= 32.24))
      ) {
        near = null;
      }

      // Prevent north-of-Yangtze Guangling/Jiangdu prefectures from bleeding south into Zhenjiang (lat <= 32.24)
      if (
        lat <= 32.24 &&
        lng >= 118.8 &&
        lng <= 120.2 &&
        prefObjs.some((p) => p.title === '广陵郡' || p.title === '广陵国' || p.title === '江都郡')
      ) {
        const filtered = prefObjs.filter(
          (p) => p.title !== '广陵郡' && p.title !== '广陵国' && p.title !== '江都郡'
        );
        prefObjs.length = 0;
        if (filtered.length > 0) {
          prefObjs.push(...filtered);
        } else if (snap && Array.isArray(snap.prefectures)) {
          const southPref =
            snap.prefectures.find((p) => p.title === '吴郡' || p.title === '毗陵郡') ||
            snap.prefectures.find((p) => p.title === '丹阳郡' || p.title === '会稽郡');
          if (southPref) prefObjs.push(southPref);
        }
      }

      // Disambiguate overlapping secondary prefectures at border buffers
      if (prefObjs.length > 1) {
        const titles = prefObjs.map((p) => p.title);
        let picked = null;
        if (titles.includes('丹阳郡') && titles.includes('九江郡')) {
          picked = prefObjs.find((p) => p.title === (lat < 31.85 ? '丹阳郡' : '九江郡'));
        } else if (titles.includes('豫章郡') && titles.includes('九江郡')) {
          picked = prefObjs.find((p) => p.title === (lat < 30.0 ? '豫章郡' : '九江郡'));
        } else if (titles.includes('太平府') && titles.includes('和州')) {
          picked = prefObjs.find((p) => p.title === (lng > 118.35 || lat < 31.45 ? '太平府' : '和州'));
        } else if (titles.includes('解州') && titles.includes('陕州')) {
          picked = prefObjs.find((p) => p.title === (lat < 34.85 ? '陕州' : '解州'));
        } else if (titles.includes('南郡') && (titles.includes('巴陵郡') || titles.includes('长沙郡'))) {
          picked =
            lat < 29.55
              ? prefObjs.find((p) => p.title === '巴陵郡' || p.title === '长沙郡')
              : prefObjs.find((p) => p.title === '南郡');
        }
        if (!picked && near && near.km <= 25 && near.s) {
          const anc = String(near.s.ancient || '');
          const rem = String(near.s.remark || '');
          picked = prefObjs.find((p) => {
            const stem = String(p.title || '').replace(/(?:郡|府|州|国|军|路|厅|安抚司|行都司)$/, '');
            return stem.length >= 1 && (anc.includes(stem) || rem.includes(p.title));
          });
        }
        if (!picked) {
          picked = prefObjs.slice().sort((a, b) => {
            const ca = this._shapeAnchorOrCentroid(a);
            const cb = this._shapeAnchorOrCentroid(b);
            return (
              Math.hypot(ca[0] - lng, ca[1] - lat) - Math.hypot(cb[0] - lng, cb[1] - lat)
            );
          })[0];
        }
        if (picked) {
          prefObjs.length = 0;
          prefObjs.push(picked);
        }
      }

      // Enforce Region <-> Prefecture & Yangtze/Yellow River consistency and fill coastal/frontier gaps
      if (snap && Array.isArray(snap.regions) && snap.regions.length > 0 && (!d || d.key !== 'prc')) {
        const setReg = (...names) => {
          for (const n of names) {
            const found = snap.regions.find((r) => r.title === n);
            if (
              found &&
              (MercatorProjector.pointInShape(lng, lat, found.shape) ||
                this._minVertexDistSq(lng, lat, found.shape) <= 3.5 * 3.5)
            ) {
              regionObjs.length = 0;
              regionObjs.push(found);
              return true;
            }
          }
          return false;
        };
        const prefTitle = prefObjs[0] ? prefObjs[0].title : '';
        const nearAnc = near && near.km <= 25 && near.s ? near.s.ancient : '';
        const dynKey = d ? d.key : '';

        if (
          (dynKey === 'xihan' || dynKey === 'donghan' || dynKey === 'dongjin') &&
          ['珠崖郡', '儋耳郡', '朱崖洲'].includes(prefTitle)
        ) {
          setReg('交趾刺史部', '交州');
        } else if (dynKey === 'sui' && (!polity || polity === '隋')) {
          if (
            [
              '蒋州', '润州', '丹阳郡', '毗陵郡', '吴郡', '吴州', '苏州', '余杭郡', '杭州',
              '会稽郡', '越州', '宣城郡', '宣州', '新安郡', '歙州', '东阳郡', '婺州',
              '遂安郡', '睦州', '永嘉郡', '温州', '临海郡', '台州', '豫章郡', '洪州',
              '九江郡', '江州', '鄱阳郡', '饶州', '临川郡', '抚州', '庐陵郡', '吉州',
            ].includes(prefTitle) ||
            (loc.modernTitle === '江苏省' && lat <= 32.24 && lng >= 118.6)
          ) {
            setReg('江表诸郡', '江表诸州');
          } else if (
            [
              '江都郡', '扬州', '钟离郡', '濠州', '淮南郡', '寿州', '庐江郡', '庐州',
              '同安郡', '舒州', '历阳郡', '和州', '下邳郡', '东海郡', '海州', '山阳郡',
              '楚州', '弋阳郡', '光州', '蕲春郡', '蕲州',
            ].includes(prefTitle)
          ) {
            setReg('淮海诸郡', '淮海诸州');
          }
        } else if (dynKey === 'tang' && (!polity || polity === '唐')) {
          if (
            [
              '润州', '常州', '苏州', '宣州', '杭州', '越州', '湖州', '睦州',
              '婺州', '衢州', '处州', '温州', '台州', '明州', '池州', '歙州',
            ].includes(prefTitle) ||
            (loc.modernTitle === '江苏省' && lat <= 32.24 && lng >= 118.6)
          ) {
            setReg('江南东道', '江南道');
          } else if (
            [
              '舒州', '庐州', '和州', '濠州', '寿州', '扬州', '楚州', '滁州',
              '光州', '蕲州', '安州', '申州',
            ].includes(prefTitle)
          ) {
            setReg('淮南道');
          } else if (['振州', '儋州', '琼州', '崖州', '万安州'].includes(prefTitle)) {
            setReg('岭南道');
          }
        } else if (dynKey === 'wudai' && polity !== '辽' && polity !== '契丹') {
          if (
            polity === '吴越' ||
            [
              '常州', '苏州', '秀州', '杭州', '湖州', '越州', '明州', '温州',
              '台州', '婺州', '衢州', '处州', '睦州',
            ].includes(prefTitle)
          ) {
            setReg('两浙');
          } else if (
            ['金陵府', '江宁府', '润州', '宣州', '池州', '歙州'].includes(prefTitle) ||
            nearAnc.includes('金陵') ||
            nearAnc === '润州' ||
            (loc.modernTitle === '江苏省' && lat <= 32.24 && lng >= 118.6)
          ) {
            setReg('江东', '江南');
          } else if (
            ['舒州', '庐州', '和州', '濠州', '寿州', '扬州', '楚州', '滁州', '泰州', '通州'].includes(
              prefTitle
            )
          ) {
            setReg('淮南');
          }
        } else if (
          (dynKey === 'beisong' || dynKey === 'nansong') &&
          (!polity || /^北?南?宋/.test(polity))
        ) {
          if (
            [
              '江宁府', '建康府', '太平州', '宣州', '宁国府', '池州', '徽州',
              '歙州', '饶州', '信州', '南康军', '广德军',
            ].includes(prefTitle)
          ) {
            setReg('江南东路');
          } else if (
            [
              '润州', '镇江府', '常州', '苏州', '平江府', '秀州', '嘉兴府',
              '湖州', '安吉州', '杭州', '临安府', '越州', '绍兴府', '明州',
              '庆元府', '温州', '瑞安府', '台州', '婺州', '衢州', '处州',
              '严州', '睦州', '建德府',
            ].includes(prefTitle)
          ) {
            setReg('两浙路', '两浙西路', '两浙东路');
          } else if (
            [
              '舒州', '安庆府', '庐州', '和州', '无为军', '濠州', '寿州',
              '扬州', '真州', '泰州', '通州', '楚州', '海州', '泗州', '宿州',
              '亳州', '光州', '蕲州', '黄州', '安州', '高邮军',
            ].includes(prefTitle)
          ) {
            setReg('淮南路', '淮南东路', '淮南西路');
          } else if (
            dynKey === 'beisong' &&
            ['徐州', '单州', '济州', '兖州', '曹州', '郓州', '东平府', '应天府'].includes(
              prefTitle
            )
          ) {
            setReg('京东西路', '京东路');
          } else if (prefTitle === '岳州' || nearAnc === '岳州') {
            setReg('荆湖北路', '荆湖路');
          } else if (dynKey === 'beisong' && (prefTitle === '陕州' || nearAnc === '陕州')) {
            setReg('永兴军路', '陕西路');
          }
        }

        const fallbackPolities =
          dynKey === 'sanguo'
            ? ['魏', '蜀汉', '吴', '刘备', '孙权']
            : dynKey === 'wudai'
              ? ['吴', '南唐', '吴越', '前蜀', '后蜀', '南汉', '马楚', '闽', '荆南', '北汉']
              : [];
        const canFallbackToNearestRegion =
          regionObjs.length === 0 &&
          polity &&
          dynKey !== 'zhanguo' &&
          snap.polities &&
          ((snap.polities[0] && polity === snap.polities[0].title) ||
            fallbackPolities.includes(polity));
        if (canFallbackToNearestRegion) {
          // Only bridge coastal/border slivers (~55 km) within the same polity.
          const MAX_FALLBACK_D2 = 0.55 * 0.55;
          let bestReg = null;
          let bestD2 = MAX_FALLBACK_D2;
          for (const reg of snap.regions) {
            const regAnchor = this._shapeAnchorOrCentroid(reg);
            const regPol = this._polityAt(regAnchor[0], regAnchor[1], snap);
            if (regPol && regPol.title !== polity) continue;
            const d2 = this._minVertexDistSq(lng, lat, reg.shape);
            if (d2 < bestD2) {
              bestD2 = d2;
              bestReg = reg;
            }
          }
          if (bestReg) regionObjs.push(bestReg);
        } else if (regionObjs.length > 1) {
          const pickedReg = regionObjs.slice().sort((a, b) => {
            const ca = this._shapeAnchorOrCentroid(a);
            const cb = this._shapeAnchorOrCentroid(b);
            return Math.hypot(ca[0] - lng, ca[1] - lat) - Math.hypot(cb[0] - lng, cb[1] - lat);
          })[0];
          regionObjs.length = 0;
          regionObjs.push(pickedReg);
        }
      }

      return { polity, regionObjs, prefObjs, near, modernLoc: loc };
    }

    /**
     * Resolve the modern place name a genealogy heading may assert as "今 X".
     * "今" claims identity, not proximity: only a gazetteer landmark's own `modern` field, or the
     * nearest settlement within the same 25 km "即此地" radius used by the per-dynasty rows, qualifies.
     * A leading province already shown as the modern title is dropped ("湖南岳阳" -> "岳阳").
     */
    _isSameModernCountry(lngA, latA, coordB) {
      if (!Array.isArray(coordB)) return true;
      const locA = this._resolveModernLocationAt(lngA, latA);
      const locB = this._resolveModernLocationAt(coordB[0], coordB[1]);
      if (locA.inModernChina !== locB.inModernChina) return false;
      if (
        !locA.inModernChina &&
        locA.modernTitle &&
        locB.modernTitle &&
        locA.modernTitle !== locB.modernTitle
      ) {
        return false;
      }
      return true;
    }

    _resolveModernIdentity(lng, lat, traceLabel, modernTitle, closestOverall) {
      const IDENTITY_KM = 25;
      const labelLower = String(traceLabel || '').toLowerCase();
      const gazHit =
        HistoricalAtlasController.PLACE_GAZETTEER.find(
          (g) =>
            Array.isArray(g.coord) &&
            this._isSameModernCountry(lng, lat, g.coord) &&
            this.projector.greatCircleKm([lng, lat], g.coord) <= IDENTITY_KM &&
            (this.projector.greatCircleKm([lng, lat], g.coord) <= 3 ||
              (labelLower &&
                [g.name, ...(g.aliases || [])].some((n) => String(n).toLowerCase() === labelLower)))
        ) || null;
      const nearSameCountry = Boolean(
        closestOverall && closestOverall.s && this._isSameModernCountry(lng, lat, closestOverall.s.coord)
      );
      const isDirectSettlementHit =
        nearSameCountry &&
        closestOverall.km <= 3 &&
        closestOverall.s.modern &&
        (!gazHit ||
          !labelLower ||
          String(closestOverall.s.ancient || '').toLowerCase() === labelLower ||
          String(closestOverall.s.modern || '').toLowerCase() === labelLower ||
          (Array.isArray(closestOverall.s.aliases) &&
            closestOverall.s.aliases.some((a) => String(a).toLowerCase() === labelLower)) ||
          (String(gazHit.name || '').toLowerCase() !== labelLower &&
            !(gazHit.aliases || []).some((a) => String(a).toLowerCase() === labelLower)));
      const raw = isDirectSettlementHit
        ? closestOverall.s.modern
        : gazHit && gazHit.modern
          ? gazHit.modern
          : nearSameCountry && closestOverall.km <= IDENTITY_KM && closestOverall.s.modern
            ? closestOverall.s.modern
            : '';
      return this._stripModernProvincePrefix(raw, modernTitle);
    }

    _formatAdminHits(regionObjs, prefObjs) {
      const adminHits = [];
      for (const item of [...(regionObjs || []), ...(prefObjs || [])]) {
        const isEmigre = item.category === '侨州' || item.category === '侨郡';
        const label =
          this.locale === 'en'
            ? this.trTerm(item.title) + (isEmigre ? ' (Emigre)' : '')
            : item.title +
              (item.category && !item.title.endsWith(item.category) ? `（${item.category}）` : '');
        if (!adminHits.includes(label)) adminHits.push(label);
      }
      return adminHits;
    }

    _resolveAncientCoastalFallback(lng, lat, d, snap, modernLoc, targetYear) {
      if (
        !d ||
        d.key === 'prc' ||
        d.key === 'roc' ||
        !modernLoc ||
        !modernLoc.inModernChina ||
        modernLoc.modernTitle === '台湾省' ||
        modernLoc.modernTitle === '海南省' ||
        !snap ||
        !Array.isArray(snap.polities)
      ) {
        return null;
      }

      const seaProbes = [
        [lng + 0.35, lat],
        [lng + 0.25, lat - 0.25],
        [lng, lat - 0.35],
        [lng + 0.25, lat + 0.25],
      ];
      const hasOpenSea = seaProbes.some(
        ([px, py]) => !this._resolveModernLocationAt(px, py).modernTitle
      );
      if (!hasOpenSea) return null;

      let bestD2 = Infinity;
      let bestPt = null;
      let bestPol = null;
      for (const pol of snap.polities) {
        if (
          !pol ||
          !['main', 'rival', 'protectorate'].includes(pol.role) ||
          !pol.shape ||
          !pol.shape.coordinates
        ) {
          continue;
        }
        const polys = pol.shape.type === 'Polygon' ? [pol.shape.coordinates] : pol.shape.coordinates;
        for (const poly of polys) {
          const ring = poly && poly[0];
          if (!ring) continue;
          for (const pt of ring) {
            const d2 = (pt[0] - lng) * (pt[0] - lng) + (pt[1] - lat) * (pt[1] - lat);
            if (d2 < bestD2) {
              bestD2 = d2;
              bestPt = pt;
              bestPol = pol;
            }
          }
        }
      }
      if (!bestPt || this.projector.greatCircleKm([lng, lat], bestPt) > 35) {
        return null;
      }

      const dx = bestPt[0] - lng;
      const dy = bestPt[1] - lat;
      const len = Math.hypot(dx, dy);
      const ux = len > 1e-6 ? dx / len : -1;
      const uy = len > 1e-6 ? dy / len : 0;
      const candidates = [
        [bestPt[0] + ux * 0.04, bestPt[1] + uy * 0.04],
        [bestPt[0] + ux * 0.1, bestPt[1] + uy * 0.1],
        [bestPt[0] + ux * 0.18, bestPt[1] + uy * 0.18],
      ];
      const anchor = this._shapeAnchorOrCentroid(bestPol);
      const adx = anchor[0] - bestPt[0];
      const ady = anchor[1] - bestPt[1];
      const alen = Math.hypot(adx, ady);
      if (alen > 1e-6) {
        candidates.push([bestPt[0] + (adx / alen) * 0.06, bestPt[1] + (ady / alen) * 0.06]);
      }

      let shoreHit = null;
      for (const [ix, iy] of candidates) {
        const polHit = this._polityAt(ix, iy, snap);
        if (polHit && ['main', 'rival', 'protectorate'].includes(polHit.role)) {
          shoreHit = this._resolveEraPlaceAt(ix, iy, d, snap, modernLoc, null, targetYear);
          break;
        }
      }
      const shorePolity = (shoreHit && shoreHit.polity) || (bestPol && bestPol.title) || '';
      const shoreAdmins = shoreHit
        ? this._formatAdminHits(shoreHit.regionObjs, shoreHit.prefObjs)
        : [];
      return {
        isCoastalUnaccreted: true,
        shorePolity,
        shoreAdmins,
      };
    }

    openGenealogyAt(lng, lat, customLabel = null, opts = {}) {
      this._suspendedGenealogy = null;
      const fromYearSync = Boolean(opts && opts.fromYearSync);
      const preserveScroll = Boolean(opts && opts.preserveScroll);
      let pendingRestoreScrollTop =
        opts && typeof opts.restoreScrollTop === 'number' ? opts.restoreScrollTop : null;
      const isSamePlace =
        this.activeTrace &&
        Math.hypot(this.activeTrace[0] - lng, this.activeTrace[1] - lat) < 0.01;
      if (customLabel !== null) {
        const nextLabel = String(customLabel).trim();
        const sameLabel = isSamePlace && nextLabel === this.activeTraceLabel;
        this.activeTraceLabel = nextLabel;
        if (opts && opts.labelEn) {
          this.activeTraceLabelEn = String(opts.labelEn).trim();
        } else if (!sameLabel) {
          this.activeTraceLabelEn = '';
        }
      } else if (!isSamePlace) {
        this.activeTraceLabel = '';
        this.activeTraceLabelEn = '';
      } else if (opts && opts.labelEn) {
        this.activeTraceLabelEn = String(opts.labelEn).trim();
      }
      const makeReloadOpts = () => {
        const reloadOpts = { ...opts, fromYearSync: true, preserveScroll: true };
        delete reloadOpts.eventsOnly;
        if (this.activeTraceLabelEn) reloadOpts.labelEn = this.activeTraceLabelEn;
        return reloadOpts;
      };
      if (!this._fullSnapshotsLoaded && !(opts && opts._skipSnapReload)) {
        this._ensureFullSnapshots().then(() => {
          if (
            this.activeTrace &&
            Math.hypot(this.activeTrace[0] - lng, this.activeTrace[1] - lat) < 0.01
          ) {
            this.openGenealogyAt(lng, lat, this.activeTraceLabel, {
              ...makeReloadOpts(),
              _skipSnapReload: true,
            });
          }
        });
      }
      if (!this._isLoreDetailLoaded() && !(opts && opts._skipLoreReload)) {
        this._ensureLoreDetail().then(() => {
          if (
            this.activeTrace &&
            Math.hypot(this.activeTrace[0] - lng, this.activeTrace[1] - lat) < 0.01
          ) {
            this.openGenealogyAt(lng, lat, this.activeTraceLabel, {
              ...makeReloadOpts(),
              _skipLoreReload: true,
            });
          }
        });
      }
      if (opts && opts.returnPerson) {
        this.activeReturnPerson = opts.returnPerson;
      } else if (!fromYearSync && !isSamePlace) {
        this.activeReturnPerson = null;
      }
      this._dismissTraceOnboarding();
      if (!fromYearSync && this.challenge) {
        this.stopChallenge(true);
        if (this._paneAutoCollapsed && typeof this._syncImmersivePaneState === 'function') {
          this._syncImmersivePaneState();
        }
      }
      if (typeof this._clearActivePerson === 'function') this._clearActivePerson();
      if (this.hoverTip) {
        this.hoverTip.classList.add('is-hidden');
        this.hoverTip.classList.remove('is-interactive');
      }
      if (typeof window !== 'undefined' && window.innerWidth <= 900) {
        this.closeMilestoneBalloon();
        if (this.mobileChronicleOpen) {
          this.toggleMobileChronicle(false);
        }
      }
      if (!isSamePlace) {
        this.genealogyEventsOnly = false;
      }
      if (opts && typeof opts.eventsOnly === 'boolean') {
        this.genealogyEventsOnly = opts.eventsOnly;
      }
      this.activeTrace = [lng, lat];
      this._scheduleUrlSync();
      this._syncMobileOverlayState();
      this.grpGenealogy.innerHTML = '';
      const [sx, sy] = this.projector.toScreen(lng, lat);
      const onCustomRouteStop =
        Array.isArray(this.activeCustomRoute) &&
        this.activeCustomRoute.some((st) => Math.hypot(st.lng - lng, st.lat - lat) < 0.02);
      if (!onCustomRouteStop) {
        const g = this._svgNode(
          'g',
          { 'data-x': sx.toFixed(1), 'data-y': sy.toFixed(1) },
          this.grpGenealogy
        );
        this._svgNode('circle', { class: 'trace-pin', r: 10 }, g);
        this._svgNode('circle', { class: 'trace-dot', r: 3.5 }, g);
        if (this.activeTraceLabel) {
          const lbl = this._svgNode(
            'text',
            { class: 'trace-pin-label', x: '0', y: '22', 'text-anchor': 'middle' },
            g
          );
          const pinLabelText =
            this.locale === 'en' && this.activeTraceLabelEn
              ? this.activeTraceLabelEn
              : this.trTerm(this.activeTraceLabel);
          lbl.textContent = this._mapText(pinLabelText);
        }
      }
      this._invalidateTypographyLayout();
      if (!fromYearSync && !onCustomRouteStop) {
        if (
          typeof window !== 'undefined' &&
          window.innerWidth <= 900 &&
          (sy > this.camera.y + this.camera.h * 0.34 || sy < this.camera.y + this.camera.h * 0.08)
        ) {
          this.camera.y = sy - this.camera.h * 0.2;
          this._applyCamera(true);
        } else if (
          typeof window !== 'undefined' &&
          window.innerWidth > 900 &&
          sx > this.camera.x + this.camera.w * 0.62
        ) {
          this.camera.x = sx - this.camera.w * 0.38;
          this._applyCamera(true);
        } else {
          this._rescaleSvgTypography();
        }
      } else {
        this._rescaleSvgTypography();
      }

      const modernLoc = this._resolveModernLocationAt(lng, lat);
      const { modernTitle, inModernChina } = modernLoc;
      const closestOverall = this._findNearestSettlement(this._getCanonicalPlaces(), lng, lat, 160);
      const identityModern = this._resolveModernIdentity(
        lng,
        lat,
        this.activeTraceLabel,
        modernTitle,
        closestOverall
      );

      // A pass may own the heading only when it is nearer than the nearest settlement; otherwise a
      // seat such as 陕州 (27 km from 函谷关) or 上洛 (9 km from 武关) would be titled as the pass.
      const matchedPassHit = this._findNearbyPass(lng, lat, 30);
      const matchedPass =
        matchedPassHit && !(closestOverall && closestOverall.km < matchedPassHit.km)
          ? matchedPassHit.pass
          : null;
      const matchedPassLoc = matchedPass
        ? matchedPassHit.loc || this._passLocation(matchedPass, this.year)
        : null;
      const titleMain = matchedPass
        ? this._passName(matchedPass, this.year, this.locale)
        : modernTitle
          ? this.trTerm(modernTitle)
          : this.uiStr('outside_modern', '现代省界外 / 海域');
      const titleSuffix = matchedPass
        ? ` · ${this.locale === 'en' ? matchedPassLoc.modernEn : '今' + matchedPassLoc.modernZh}`
        : identityModern
          ? ` · ${this.trModernCity(identityModern)}`
          : '';
      const traceLblText = this.activeTraceLabel
        ? this.locale === 'en'
          ? this.activeTraceLabelEn || this.trTerm(this.activeTraceLabel)
          : this.activeTraceLabel
        : '';
      if (traceLblText && traceLblText !== titleMain) {
        const extraParts = [];
        if (matchedPass) {
          extraParts.push(this.locale === 'en' ? matchedPassLoc.modernEn : '今' + matchedPassLoc.modernZh);
        } else {
          if (modernTitle && modernTitle !== this.activeTraceLabel) {
            const modTitleStr = this.trTerm(modernTitle);
            if (modTitleStr !== traceLblText) extraParts.push(modTitleStr);
          }
          if (
            identityModern &&
            identityModern !== this.activeTraceLabel &&
            identityModern !== modernTitle &&
            (this.locale === 'en' || !traceLblText.includes(identityModern))
          ) {
            const modCityStr =
              this.locale === 'en'
                ? this.trModernCity(identityModern)
                : `今${identityModern}`;
            if (modCityStr !== traceLblText && !extraParts.includes(modCityStr)) {
              extraParts.push(modCityStr);
            }
          }
        }
        this._id('genealogy-heading').textContent =
          traceLblText + (extraParts.length ? ` · ${extraParts.join(' · ')}` : '');
      } else {
        this._id('genealogy-heading').textContent = titleMain + titleSuffix;
      }

      const rowsData = [];
      let totalEvents = 0;
      let capDynasties = 0;

      for (const d of this.dynasties) {
        const isCurDyn = d === this.dynasties[this.dynastyIdx];
        const targetYear = isCurDyn ? this.year : d.focusYear;
        const snapKey = this._resolveSnapKey(d, targetYear);
        const snap = this.snapshots[snapKey] || { polities: [], regions: [], prefectures: [] };
        const eraHit = this._resolveEraPlaceAt(lng, lat, d, snap, modernLoc, closestOverall, targetYear);
        const polityHit = eraHit.polity;
        const near = eraHit.near;
        const adminHits =
          d.key === 'prc'
            ? []
            : this._formatAdminHits(eraHit.regionObjs, eraHit.prefObjs);
        if (d.key === 'prc') {
          if (inModernChina) {
            const provLabel = this.locale === 'en' ? this.trTerm(modernTitle) : modernTitle;
            if (provLabel) adminHits.push(provLabel);
            if (identityModern && !modernTitle.startsWith(identityModern)) {
              const cityLabel =
                this.locale === 'en' ? this.trModernCity(identityModern) : identityModern;
              if (cityLabel && !adminHits.includes(cityLabel)) adminHits.push(cityLabel);
            }
          }
        }
        const coastalFallback =
          !polityHit && !adminHits.length
            ? this._resolveAncientCoastalFallback(lng, lat, d, snap, modernLoc, targetYear)
            : null;
        const isCapHere = Boolean(near && near.km <= 38 && near.s.isCapital);
        if (isCapHere) capDynasties++;

        const placeEvents = this._collectPlaceEventsForDynasty(d, lng, lat, near);
        totalEvents += placeEvents.length;

        rowsData.push({
          d,
          isCurDyn,
          targetYear,
          polityHit,
          regionObjs: eraHit.regionObjs,
          prefObjs: eraHit.prefObjs,
          adminHits,
          coastalFallback,
          near,
          isCapHere,
          placeEvents,
        });
      }

      const genCardEl = this._id('genealogy-card');
      if (genCardEl && genCardEl.classList) {
        genCardEl.classList.remove('is-hidden');
        genCardEl.classList.remove('is-person-step');
      }
      const vf = this._id('viewport-frame');
      if (vf) vf.classList.add('has-active-genealogy');
      this._syncTracedPrefecture();
      if (
        this.activeMilestone &&
        this.milestoneBalloon &&
        !this.milestoneBalloon.classList.contains('is-hidden') &&
        this.projector &&
        typeof this.projector.greatCircleKm === 'function'
      ) {
        const amDyn = this.dynasties.find((d) => d.key === this.activeMilestone.dynastyKey);
        const amAnchors = this._getMilestoneAnchors(amDyn, this.activeMilestone.milestone);
        const matchIdx = amAnchors.findIndex(
          (a) => a.coord && this.projector.greatCircleKm([lng, lat], a.coord) <= 30
        );
        if (matchIdx >= 0 && matchIdx !== this.activeMilestone.siteIdx) {
          this._selectMilestoneAnchor(matchIdx, amAnchors);
        }
        this._positionMilestoneBalloon();
      }

      const renderSubAndList = () => {
        const subEl = this._id('genealogy-sub');
        const loreBanner = this._resolvePlaceLoreBanner(
          lng,
          lat,
          matchedPass,
          identityModern,
          rowsData,
          this.year,
          matchedPassLoc
        );
        const hasPlaceIdentity = Boolean(matchedPass || identityModern || this.activeTraceLabel);
        const subParts = [];
        if (!hasPlaceIdentity) {
          subParts.push(`${lng.toFixed(2)}°E, ${lat.toFixed(2)}°N`);
        }
        if (capDynasties > 0) {
          subParts.push(
            this.locale === 'en'
              ? `Capital in ${capDynasties} mapped era${capDynasties > 1 ? 's' : ''}`
              : `图中 ${capDynasties} 朝建都`
          );
        }
        if (totalEvents === 0) {
          subParts.push(this.uiStr('trace_click_hint', '点击任一朝代可切换地图'));
        }
        const subLeftText = subParts.join(' · ');

        const retP = this.activeReturnPerson;
        const retBtnHtml = retP
          ? `<button type="button" class="gen-filter-pill" id="act-return-person">‹ ${escHtml(
              this.locale === 'en'
                ? retP.labelEn || (retP.profile && retP.profile.en) || ''
                : retP.labelZh || (retP.profile && retP.profile.zh) || ''
            )}</button>`
          : '';
        const placeSlug =
          !matchedPass && loreBanner && loreBanner.topicSlug
            ? loreBanner.topicSlug
            : '';
        const isEnGen = this.locale === 'en';
        const placeTopicHtml = placeSlug
          ? `<a class="topic-inline-link" href="topics/place-${escHtml(placeSlug)}.html" data-track="lnk-place-topic" target="_blank" rel="noopener" title="${
              isEnGen ? 'Place guide' : '查阅地区图志'
            }">${isEnGen ? 'Guide' : '图志'}</a>`
          : '';
        if (totalEvents > 0 || retBtnHtml || placeTopicHtml) {
          const btnLabel = this.genealogyEventsOnly
            ? this.locale === 'en'
              ? 'All Dynasties'
              : '历代全览'
            : this.locale === 'en'
              ? `Chronicles · ${totalEvents}`
              : `史事纪要 · ${totalEvents}`;
          const filterHtml =
            totalEvents > 0
              ? `<button type="button" class="gen-filter-pill gen-ev-toggle ${
                  this.genealogyEventsOnly ? 'is-active' : ''
                }">${btnLabel}</button>`
              : '';
          if (subEl.classList) subEl.classList.toggle('is-actions-only', !subLeftText);
          subEl.innerHTML =
            (subLeftText ? `<span>${subLeftText}</span>` : '') +
            `<span class="person-sub-actions">${retBtnHtml}${placeTopicHtml}${filterHtml}</span>`;
          const retBtn = this._id('act-return-person');
          if (retBtn && retP) {
            retBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              this._openPerson(retP.profile, {
                idx: retP.eventIdx,
                returnStory: retP.returnStory || null,
                returnMilestone: retP.returnMilestone || null,
              });
            });
          }
          const filterBtn = subEl.querySelector('.gen-ev-toggle');
          if (filterBtn) {
            filterBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              this.genealogyEventsOnly = !this.genealogyEventsOnly;
              renderSubAndList();
            });
          }
        } else {
          if (subEl.classList) subEl.classList.remove('is-actions-only');
          subEl.textContent = subLeftText;
        }

        const loreEl = this._id('genealogy-lore');
        if (loreEl) {
          if (loreBanner && !this.genealogyEventsOnly) {
            loreEl.innerHTML =
              `<div class="pass-lore-head"><span class="pass-lore-badge">${loreBanner.badge}</span><span class="pass-lore-range">${loreBanner.tag}</span></div>` +
              `<div class="pass-lore-desc">${loreBanner.desc}</div>`;
            loreEl.classList.remove('is-hidden');
          } else {
            loreEl.innerHTML = '';
            loreEl.classList.add('is-hidden');
          }
        }

        const listEl = this._id('genealogy-timeline');
        const scrollEl = this._id('genealogy-body') || listEl;
        const prevScrollTop = scrollEl.scrollTop;
        const hadItems = listEl.children.length > 0;
        listEl.innerHTML = '';

        const visibleRows = this.genealogyEventsOnly
          ? rowsData.filter((r) => r.placeEvents.length > 0 || r.isCapHere)
          : rowsData;

        for (const r of visibleRows) {
          const {
            d,
            isCurDyn,
            polityHit,
            adminHits,
            coastalFallback,
            near,
            isCapHere,
            placeEvents,
          } = r;
          const li = document.createElement('li');
          if (isCurDyn) li.classList.add('is-current');
          const showPolityYear = Boolean(
            polityHit && d && d.title && !d.title.endsWith(polityHit) && Number.isFinite(r.targetYear)
          );
          const formatPolityWithYear = (polTitle) => {
            const polText = this.trTerm(polTitle);
            if (!showPolityYear) return polText;
            const yrNum = Math.round(r.targetYear);
            const yrStr =
              this.locale === 'en'
                ? this.formatYear(yrNum)
                : `${yrNum <= 0 ? '前' + (-yrNum || 1) : yrNum}年`;
            if (this.locale === 'en') {
              return polText.endsWith(')')
                ? `${polText.slice(0, -1)}, ${yrStr})`
                : `${polText} (${yrStr})`;
            }
            return polText.endsWith('）')
              ? `${polText.slice(0, -1)} · ${yrStr}）`
              : `${polText}（${yrStr}）`;
          };
          const mainStr = adminHits.length
            ? adminHits.join(' · ')
            : polityHit
              ? formatPolityWithYear(polityHit)
              : coastalFallback
                ? this.uiStr('coastal_unaccreted', '（古海岸线外 / 滨海）')
                : this.uiStr('beyond_recorded', '（域外 / 未设郡县）');

          const defaultCapLabel = d.key === 'roc' || d.key === 'prc' ? '首都' : '王朝都城';
          const capBadgeHtml = isCapHere
            ? `<span class="t-cap-badge">${
                this.locale === 'en'
                  ? 'Capital'
                  : (near.s.remark && near.s.remark.length <= 6 ? near.s.remark : defaultCapLabel)
              }</span>`
            : '';

          const subParts = [];
          if (adminHits.length && polityHit) {
            subParts.push(`${this.uiStr('belongs_to', '属 ')}${formatPolityWithYear(polityHit)}`);
          } else if (coastalFallback) {
            const shoreParts = [];
            if (coastalFallback.shorePolity) {
              shoreParts.push(this.trTerm(coastalFallback.shorePolity));
            }
            for (const a of coastalFallback.shoreAdmins || []) {
              if (a && !shoreParts.includes(a)) shoreParts.push(a);
            }
            if (shoreParts.length) {
              subParts.push(
                `${this.uiStr('nearest_shore', '近岸政区：')}${shoreParts.join(' · ')}`
              );
            }
          }
          if (near) {
            const rawNearAnc = this._settlementAncient(near.s, r.targetYear);
            const nearCityName =
              d.key === 'roc' || d.key === 'prc'
                ? this.locale === 'en' &&
                  near.s.rawModern &&
                  !(this.enLocale.dict && this.enLocale.dict[rawNearAnc])
                  ? this.trModernCity(near.s.rawModern)
                  : this.trModernCity(rawNearAnc)
                : this.trTerm(rawNearAnc);
            const isDirectNearCity =
              near.km < 25 &&
              ((d.key !== 'prc' && d.key !== 'roc') ||
                this._isSameModernCountry(lng, lat, near.s.coord));
            if (isDirectNearCity) {
              const directPrefix =
                d.key === 'prc'
                  ? this.locale === 'en'
                    ? 'Modern city: '
                    : '现代城市：'
                  : this.locale === 'en'
                    ? 'Ancient city: '
                    : '古城：';
              subParts.push(`${directPrefix}${nearCityName}`);
            } else {
              const distStr = `${Math.round(near.km)} km`;
              const nearPrefix =
                d.key === 'prc'
                  ? this.locale === 'en'
                    ? 'Nearby city: '
                    : '邻近城市：'
                  : this.uiStr('near_city', '邻近古城：');
              subParts.push(
                this.locale === 'en'
                  ? `${nearPrefix}${nearCityName} (${distStr})`
                  : `${nearPrefix}${nearCityName}（${distStr}）`
              );
            }
            const capUsedRemark =
              isCapHere && this.locale !== 'en' && near.s.remark && near.s.remark.length <= 6;
            if (near.km < 25 && near.s.remark && !capUsedRemark) {
              const remStr = this.locale === 'en' ? this.trTerm(near.s.remark) : near.s.remark;
              if (remStr && !subParts.includes(remStr)) {
                subParts.push(remStr);
              }
            }
          }

          let eventsHtml = '';
          if (placeEvents.length) {
            const evItems = placeEvents
              .map((ev, evIdx) => {
                const yrLabel =
                  this.locale === 'en'
                    ? this.formatYear(ev.year)
                    : `${ev.year <= 0 ? '前' + -ev.year : ev.year}年`;
                return `<div class="t-ev-row" data-ev-idx="${evIdx}"><span class="t-ev-yr">▸ ${yrLabel}</span><span class="t-ev-txt">${ev.text}</span></div>`;
              })
              .join('');
            eventsHtml = `<div class="t-events">${evItems}</div>`;
          }

          li.innerHTML =
            `<span class="t-era">${this.dynastyName(d)}</span>` +
            `<span class="t-val">${mainStr}${capBadgeHtml}${
              subParts.length ? `<span class="t-sub">${subParts.join(' · ')}</span>` : ''
            }${eventsHtml}</span>`;

          li.querySelectorAll('.t-ev-row').forEach((rowEl) => {
            rowEl.addEventListener('click', (e) => {
              e.stopPropagation();
              const ev = placeEvents[Number(rowEl.dataset.evIdx)];
              if (!ev) return;
              this.stopAutoplay();
              this._preserveGenealogyScrollOnce = true;
              const targetY = this._clampYearToDynasty(d, ev.year);
              this.jumpToYear(targetY);
              if (ev.milestone) {
                const suspended =
                  typeof window !== 'undefined' && window.innerWidth <= 900 && this.activeTrace
                    ? {
                        lng: this.activeTrace[0],
                        lat: this.activeTrace[1],
                        label: this.activeTraceLabel || null,
                        returnPerson: this.activeReturnPerson || null,
                        eventsOnly: Boolean(this.genealogyEventsOnly),
                        scrollTop: scrollEl ? scrollEl.scrollTop : 0,
                      }
                    : null;
                this.openMilestoneBalloon(
                  d,
                  ev.milestone,
                  suspended ? { suspendedGenealogy: suspended } : {}
                );
              }
            });
          });

          li.addEventListener('click', () => {
            this.stopAutoplay();
            this._preserveGenealogyScrollOnce = true;
            this.jumpToYear(d.focusYear);
          });
          listEl.appendChild(li);
        }

        const curLi = listEl.querySelector('li.is-current');
        if (typeof pendingRestoreScrollTop === 'number' && scrollEl) {
          scrollEl.scrollTop = Math.max(0, pendingRestoreScrollTop);
          pendingRestoreScrollTop = null;
        } else if (curLi && scrollEl.scrollHeight > scrollEl.clientHeight) {
          const liTop = curLi.offsetTop - (scrollEl === listEl ? listEl.offsetTop : 0);
          const liBottom = liTop + curLi.offsetHeight;
          const alreadyVisible =
            hadItems &&
            isSamePlace &&
            liTop >= prevScrollTop + 8 &&
            liBottom <= prevScrollTop + scrollEl.clientHeight - 8;
          if (preserveScroll || (fromYearSync && alreadyVisible)) {
            scrollEl.scrollTop = prevScrollTop;
          } else if (liTop + Math.min(curLi.offsetHeight, 84) <= scrollEl.clientHeight) {
            scrollEl.scrollTop = 0;
          } else {
            const lead =
              typeof window !== 'undefined' && window.innerWidth <= 900
                ? 4
                : scrollEl.clientHeight * 0.35;
            scrollEl.scrollTop = Math.max(0, liTop - lead);
          }
        } else if (scrollEl) {
          scrollEl.scrollTop = 0;
        }
        if (this.locale === 'zh-tw') this._applyZhHantDom(this._id('genealogy-card'));
      };

      renderSubAndList();
      if (this.activeMilestone) this._positionMilestoneBalloon();
    }

    // ---------------- Corridor Focus & On-Demand Stop Nodes ----------------
    _corridorGroupLabel(groupKey, isEn = this.locale === 'en') {
      if (groupKey === 'silk_land') return isEn ? 'Land Silk Road' : '陆上丝绸之路';
      if (groupKey === 'silk_sea') return isEn ? 'Maritime Silk Road' : '海上丝绸之路';
      if (groupKey === 'wall') return isEn ? 'Great Wall' : '长城';
      if (groupKey === 'canal') return isEn ? 'Grand Canal' : '大运河';
      if (groupKey === 'zhidao') return isEn ? 'Qin Direct Road' : '秦直道';
      return groupKey;
    }

    focusCorridorGroup(groupKey, { fitView = false } = {}) {
      if (!groupKey) return false;
      const chk = this._id('chk-corridors');
      if (chk && !chk.checked) {
        chk.checked = true;
        if (this.grpCorridors) this.grpCorridors.classList.remove('is-hidden');
        if (this.svg) this.svg.classList.remove('is-corridors-hidden');
      }
      const matched = this._activeCorridorsInYear().filter(
        (c) => this._corridorGroupOf(c) === groupKey
      );
      if (!matched.length) return false;
      if (
        (this.activePerson || this.activeTrace) &&
        typeof this.closeGenealogyCard === 'function'
      ) {
        this.closeGenealogyCard({ skipMilestoneRestore: true });
      }
      if (this.activeCustomRoute && typeof this.clearCustomRoute === 'function') {
        this.clearCustomRoute();
      }
      if (this.activePolity) this.closePolity();
      if (this.eraFocus) this.clearEraFocus();
      if (typeof this.closeMilestoneBalloon === 'function') this.closeMilestoneBalloon();
      if (this.hoverTip) {
        this.hoverTip.classList.add('is-hidden');
        this.hoverTip.classList.remove('is-interactive');
      }

      this.activeCorridorFocus = { group: groupKey, kind: matched[0].kind };
      this._hoverCorridorFocus = null;
      this._syncCorridorFocusDom();
      if (fitView === 'auto') {
        const cam = this.camera;
        const pad = 24;
        let outOfView = !cam || !Number.isFinite(cam.x);
        if (!outOfView) {
          for (const corr of matched) {
            for (const seg of corr.segments || []) {
              for (const pt of seg || []) {
                const [sx, sy] = this.projector.toScreen(pt[0], pt[1]);
                if (
                  sx < cam.x + pad ||
                  sx > cam.x + cam.w - pad ||
                  sy < cam.y + pad ||
                  sy > cam.y + cam.h - pad
                ) {
                  outOfView = true;
                  break;
                }
              }
              if (outOfView) break;
            }
            if (outOfView) break;
          }
        }
        if (outOfView) this._fitCorridorGroupCamera(matched);
      } else if (fitView) {
        this._fitCorridorGroupCamera(matched);
      }
      if (this.lastRenderedSnap) this._renderLegendBox(this.lastRenderedSnap);
      return true;
    }

    toggleCorridorFocus(groupKey, opts = {}) {
      if (this.activeCorridorFocus && this.activeCorridorFocus.group === groupKey) {
        this.clearCorridorFocus();
        return false;
      }
      return this.focusCorridorGroup(groupKey, opts);
    }

    clearCorridorFocus({ renderLegend = true } = {}) {
      const hadFocus = Boolean(this.activeCorridorFocus || this._hoverCorridorFocus);
      this.activeCorridorFocus = null;
      this._hoverCorridorFocus = null;
      if (this.hoverTip) {
        this.hoverTip.classList.add('is-hidden');
        this.hoverTip.classList.remove('is-interactive');
      }
      if (this.svg) this.svg.classList.remove('has-corridor-focus');
      if (this.grpCorridors) {
        this.grpCorridors.classList.remove('has-corridor-focus');
        this.grpCorridors
          .querySelectorAll('.is-focused')
          .forEach((el) => el.classList.remove('is-focused'));
      }
      if (this.grpCorridorNodes) this.grpCorridorNodes.innerHTML = '';
      if (hadFocus) {
        this._typoDirty = true;
        this._rescaleSvgTypography();
        if (renderLegend && this.lastRenderedSnap) {
          this._renderLegendBox(this.lastRenderedSnap);
        }
      }
    }

    _renderCorridorFocusNodes(groupKey) {
      if (!this.grpCorridorNodes) return;
      this.grpCorridorNodes.innerHTML = '';
      const active = this._activeCorridorsInYear()
        .filter((c) => this._corridorGroupOf(c) === groupKey)
        .sort((a, b) => {
          const spanLen = (c) => (Array.isArray(c.span) ? c.span[1] - c.span[0] : Infinity);
          return spanLen(a) - spanLen(b);
        });
      const lazyNodeMap =
        typeof window !== 'undefined' &&
        window.ATLAS_LORE_DATA &&
        window.ATLAS_LORE_DATA.CORRIDOR_NODES
          ? window.ATLAS_LORE_DATA.CORRIDOR_NODES
          : {};
      const deduped = [];
      for (const corr of active) {
        const corrTitle = this.corridorTitle(corr);
        const corrNodes = corr.nodes || lazyNodeMap[corr.key] || [];
        for (const node of corrNodes) {
          if (!node || !Array.isArray(node.coord)) continue;
          const existing = deduped.find(
            (d) => Math.hypot(d.coord[0] - node.coord[0], d.coord[1] - node.coord[1]) < 0.15
          );
          if (existing) {
            if (node.role === 'hub' && existing.role !== 'hub') {
              existing.role = 'hub';
            }
            continue;
          }
          deduped.push({
            ...node,
            kind: corr.kind,
            corrTitle,
          });
        }
      }
      if (!deduped.length) {
        this._typoDirty = true;
        this._rescaleSvgTypography();
        return;
      }
      deduped.sort((a, b) => (b.role === 'hub' ? 1 : 0) - (a.role === 'hub' ? 1 : 0));
      const isEn = this.locale === 'en';
      const nodesGroup = this._svgNode('g', {}, this.grpCorridorNodes);
      const labelsGroup = this._svgNode('g', {}, this.grpCorridorNodes);
      for (const node of deduped) {
        const [sx, sy] = this.projector.toScreen(node.coord[0], node.coord[1]);
        const sxStr = sx.toFixed(1);
        const syStr = sy.toFixed(1);
        const isHub = node.role === 'hub';
        const displayName = isEn ? node.en || this.trTerm(node.name) : this._mapText(node.name);
        const g = this._svgNode(
          'g',
          {
            class: `corridor-node ${node.kind}${isHub ? ' is-hub' : ''}`,
            'data-x': sxStr,
            'data-y': syStr,
            'data-lng': node.coord[0],
            'data-lat': node.coord[1],
            'data-raw-name': node.name,
            'data-name': displayName,
            'data-name-en': node.en || '',
            'data-modern': node.modern || '',
            'data-modern-en': node.modernEn || '',
            'data-corr-title': node.corrTitle || '',
          },
          nodesGroup
        );
        this._svgNode('circle', { class: 'cn-hit', r: '8.5', cx: '0', cy: '0' }, g);
        if (isHub) {
          this._svgNode('circle', { class: 'cn-hub-ring', r: '5.1', cx: '0', cy: '0' }, g);
        }
        this._svgNode(
          'circle',
          { class: 'cn-dot', r: isHub ? '3.2' : '2.4', cx: '0', cy: '0' },
          g
        );
        const lbl = this._svgNode(
          'text',
          {
            class: `corridor-node-label ${node.kind}${isHub ? ' is-hub' : ''}`,
            'data-base-x': sxStr,
            'data-base-y': syStr,
            'data-x': sxStr,
            'data-y': syStr,
            'data-is-hub': isHub ? '1' : '0',
          },
          labelsGroup
        );
        lbl.textContent = displayName;
      }
      this._typoDirty = true;
      this._rescaleSvgTypography();
    }

    _fitCorridorGroupCamera(corridors) {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const corr of corridors || []) {
        for (const seg of corr.segments || []) {
          for (const pt of seg || []) {
            const [sx, sy] = this.projector.toScreen(pt[0], pt[1]);
            if (sx < minX) minX = sx;
            if (sx > maxX) maxX = sx;
            if (sy < minY) minY = sy;
            if (sy > maxY) maxY = sy;
          }
        }
      }
      if (!Number.isFinite(minX) || !Number.isFinite(minY)) return;
      if (typeof window !== 'undefined' && window.innerWidth <= 900) {
        this._fitMobileBox(minX, minY, maxX, maxY);
        return;
      }
      const cx = (minX + maxX) * 0.5;
      const cy = (minY + maxY) * 0.5;
      const aspect = this._getViewportAspect() || 0.7;
      const spanW = Math.max(maxX - minX, (maxY - minY) / aspect) * 1.44;
      const w = Math.max(220, Math.min(1120, spanW));
      const h = w * aspect;
      const maxCamY = Math.max(700 - h + 140, maxY - h * 0.8 + 20);
      let camX = Math.max(-180, Math.min(1000 - w + 180, cx - w * 0.5));
      const camY = Math.max(-140, Math.min(maxCamY, cy - h * 0.47));
      // Keep southern endpoints (e.g. Malacca) clear of the bottom-left #map-key legend box.
      if ((minX - camX) / w < 0.36 && (maxY - camY) / h > 0.65) {
        const minClearX = minX - w * 0.39;
        camX = Math.max(-180, Math.min(camX, minClearX));
      }
      this._animateCameraTo({
        x: camX,
        y: camY,
        w,
        h,
      });
    }

    _renderCorridorFocusLegendBar() {
      if (!this.activeCorridorFocus || !this.mapKey) return;
      const isEn = this.locale === 'en';
      const fGroup = this.activeCorridorFocus.group;
      const focusBar = document.createElement('div');
      focusBar.className = 'key-corridor-focus-bar';
      const focusTitle = document.createElement('span');
      focusTitle.className = 'key-corridor-focus-title';
      focusTitle.textContent = this._corridorGroupLabel(fGroup, isEn);
      focusBar.appendChild(focusTitle);

      const addPersonShortcut = (personKey, labelZh, labelEn) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'key-corridor-btn';
        btn.textContent = isEn ? labelEn : labelZh;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this._openPerson(personKey, -1);
        });
        focusBar.appendChild(btn);
      };
      if (fGroup === 'silk_land') {
        addPersonShortcut('zhangqian', '张骞凿空西域', 'Zhang Qian');
        addPersonShortcut('xuanzang', '玄奘西行求法', 'Xuanzang');
      } else if (fGroup === 'silk_sea' && this.year >= 1405 && this.year <= 1433) {
        addPersonShortcut('zhenghe', '郑和', 'Zheng He');
      }
      const clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'key-corridor-btn is-clear';
      clearBtn.textContent = isEn ? 'Clear' : '退出聚焦';
      clearBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.clearCorridorFocus();
      });
      focusBar.appendChild(clearBtn);
      this.mapKey.appendChild(focusBar);
    }

    _layoutCorridorFocusNodes({ s, zoomOnly, occupied, overlapArea, applyNodeScale }) {
      const setAttr = (node, name, val) => {
        const text = String(val);
        if (node.getAttribute(name) !== text) node.setAttribute(name, text);
      };
      const corrNodeOccupied = [];
      const corrNodeOverlap = (box) => {
        let total = 0;
        for (let i = 0; i < corrNodeOccupied.length; i++) {
          const b = corrNodeOccupied[i];
          const ox = Math.min(box.x2, b.x2) - Math.max(box.x1, b.x1);
          if (ox <= 0) continue;
          const oy = Math.min(box.y2, b.y2) - Math.max(box.y1, b.y1);
          if (oy > 0) total += ox * oy;
        }
        return total;
      };
      this.grpCorridorNodes.querySelectorAll('.corridor-node').forEach((cn) => {
        const cx = parseFloat(cn.getAttribute('data-x'));
        const cy = parseFloat(cn.getAttribute('data-y'));
        if (isNaN(cx) || isNaN(cy)) return;
        const r = (cn.classList.contains('is-hub') ? 4.6 : 3.4) * s;
        const box = { x1: cx - r, y1: cy - r, x2: cx + r, y2: cy + r };
        corrNodeOccupied.push(box);
        occupied.push(box);
      });
      const cnOffsets = [
        [0, -10],
        [0, 12],
        [14, 2],
        [-14, 2],
        [12, -9],
        [-12, -9],
        [12, 11],
        [-12, 11],
        [0, -19],
        [0, 21],
      ];
      this.grpCorridorNodes.querySelectorAll('.corridor-node-label').forEach((node) => {
        const baseX = parseFloat(node.getAttribute('data-base-x') || node.getAttribute('data-x'));
        const baseY = parseFloat(node.getAttribute('data-base-y') || node.getAttribute('data-y'));
        if (isNaN(baseX) || isNaN(baseY)) return;
        const hw = (this._estimateLocalTextWidth(node.textContent, 9.2, 0.5) * 0.5 + 3.2) * s;
        const hh = 5.6 * s;
        if (zoomOnly && node.dataset.placed === '1') {
          const cx = parseFloat(node.getAttribute('data-x'));
          const cy = parseFloat(node.getAttribute('data-y'));
          if (!node.classList.contains('is-crowded-hidden')) {
            applyNodeScale(node, cx.toFixed(1), cy.toFixed(1));
            occupied.push({ x1: cx - hw, y1: cy - hh, x2: cx + hw, y2: cy + hh });
          }
          return;
        }
        let best = null;
        let bestScore = Infinity;
        for (let i = 0; i < cnOffsets.length; i++) {
          const [ox, oy] = cnOffsets[i];
          const cx = baseX + ox * s;
          const cy = baseY + oy * s;
          const candBox = { x1: cx - hw, y1: cy - hh, x2: cx + hw, y2: cy + hh };
          const nodeOv = corrNodeOverlap(candBox);
          const candArea = (candBox.x2 - candBox.x1) * (candBox.y2 - candBox.y1);
          if (nodeOv > candArea * 0.04) continue;
          const bgOv = overlapArea(candBox) + i * 0.8 * s * s;
          if (bgOv < bestScore) {
            bestScore = bgOv;
            best = { cx, cy, candBox };
            if (bgOv <= candArea * 0.04) break;
          }
        }
        node.dataset.placed = '1';
        if (best) {
          const cxStr = best.cx.toFixed(1);
          const cyStr = best.cy.toFixed(1);
          setAttr(node, 'data-x', cxStr);
          setAttr(node, 'data-y', cyStr);
          applyNodeScale(node, cxStr, cyStr);
          node.classList.remove('is-crowded-hidden');
          corrNodeOccupied.push(best.candBox);
          occupied.push(best.candBox);
        } else {
          const bxStr = baseX.toFixed(1);
          const byStr = baseY.toFixed(1);
          setAttr(node, 'data-x', bxStr);
          setAttr(node, 'data-y', byStr);
          node.classList.add('is-crowded-hidden');
        }
      });
    }

    _polityPhaseRuns() {
      if (this._polityRunsCache) return this._polityRunsCache;
      const runs = [];
      for (const d of this.dynasties || []) {
        const phases =
          Array.isArray(d.phases) && d.phases.length
            ? d.phases
            : [{ snap: `s_${d.key}`, until: d.toYear + 1 }];
        let start = d.fromYear;
        for (let pi = 0; pi < phases.length; pi++) {
          const ph = phases[pi];
          const endY =
            pi === phases.length - 1
              ? Math.max(ph.until - 1, this._clampYearToDynasty(d, d.toYear))
              : ph.until - 1;
          runs.push({ dynasty: d, from: start, to: endY, snapKey: ph.snap });
          start = ph.until;
        }
      }
      this._polityRunsCache = runs;
      return runs;
    }

    _polityProfileFor(title, year) {
      if (!title) return null;
      for (const p of HistoricalAtlasController.POLITY_PROFILES) {
        if ((p.titles || []).includes(title) && this._polityInRange(p, year)) return p;
      }
      return null;
    }

    _resolvePolity(title, year) {
      const prof = this._polityProfileFor(title, year);
      if (prof) return { ...prof, curated: true };
      // Uncurated regimes (warlords, short-lived rivals) get the contiguous span in which the
      // title is drawn on the map around `year`.
      const runs = this._polityPhaseRuns().filter((r) => {
        const snap = this.snapshots && this.snapshots[r.snapKey];
        return snap && (snap.polities || []).some((p) => p.role !== 'neighbor' && p.title === title);
      });
      let from = year;
      let to = year;
      const hit = runs.find((r) => year >= r.from && year <= r.to);
      if (hit) {
        from = hit.from;
        to = hit.to;
        let grew = true;
        while (grew) {
          grew = false;
          for (const r of runs) {
            if (r.from < from && r.to >= from - 1) {
              from = r.from;
              grew = true;
            }
            if (r.to > to && r.from <= to + 1) {
              to = r.to;
              grew = true;
            }
          }
        }
      }
      const bare = title.replace(/[（(][^）)]*[）)]/g, '').trim();
      const inner = (title.match(/[（(]([^）)]*)[）)]/) || [])[1] || '';
      const stopKws = new Set([
        '北方', '河北', '江东', '荆州', '益州', '荆益', '荆扬', '交州', '兖豫', '幽州', '冀州', '凉州',
        '关陇', '汉中', '辽东', '西州', '湖南', '云南', '关中', '浙江', '河东', '内附', '日占', '荷占',
        '德租', '英租', '俄租', '日军侵占', '沙俄侵占', '孤悬坚守', '总制院辖', '驻藏大臣', '两广统一',
        '自治', '苏控', '北洋政府', '西南各系', '甘宁青',
      ]);
      const oneCharKws = {
        周: ['周威烈王', '周安王', '周室', '东周', '洛邑'],
        宋: ['宋国', '灭宋', '商丘'],
        鲁: ['鲁国', '曲阜', '邹邑'],
        越: ['越王', '越国', '灭越'],
        蜀: ['灭蜀', '蜀郡', '巴、蜀'],
        巴: ['灭巴', '巴、蜀', '巴郡'],
        代: ['代王', '奔代'],
        赵: ['赵王', '灭赵', '井陉'],
        齐: ['齐王', '田横', '韩信'],
        燕: ['燕王', '臧荼', '灭赵'],
        晋: ['司马炎', '代魏建晋', '三国归晋', '王濬'],
        元: ['大元', '元大都', '元军', '伯颜', '崖山'],
        清: ['大清', '皇太极', '松锦', '入关'],
      };
      const uncuratedExtraKws = {
        绿林军: ['绿林', '舂陵', '昆阳', '更始'],
        赤眉军: ['赤眉', '刘盆子', '成昌', '崤底'],
        隗嚣: ['隗嚣', '高平', '陇右', '窦融', '刘秀'],
        窦融: ['窦融', '河西', '高平', '隗嚣', '刘秀'],
        马腾: ['董卓', '长安', '凉州'],
        刘表: ['荆州', '隆中对', '赤壁', '三顾茅庐'],
        '刘繇 · 孙氏': ['孙策', '江东'],
        '唐、岐': ['李茂贞', '关中', '藩镇'],
        清源军: ['留从效', '陈洪进', '南唐', '纳土归宋'],
        方国珍: ['方国珍', '张士诚', '集庆'],
        陈友定: ['陈友定', '北伐', '统一江南'],
        '威海卫（英租）': ['强租', '胶州湾'],
        '九龙新界（英租）': ['新界', '强租'],
        '晋系（阎锡山）': ['南北军阀'],
        西北诸马: ['南北军阀', '直皖战争'],
        '新疆（杨增新）': ['南北军阀'],
        西南川滇黔桂各系: ['护法', '直皖战争', '广州', '孙中山'],
        '川滇黔军阀（刘湘、唐继尧）': ['南北军阀'],
      };
      const bareTokens = bare.split(/[·/、\s]+/);
      const parts = [
        bare,
        ...bareTokens,
        ...(!inner ? bareTokens.flatMap((t) => oneCharKws[t] || []) : []),
        ...inner.split(/[·/、\s]+/),
        ...(!inner ? oneCharKws[bare] || [] : []),
        ...(uncuratedExtraKws[title] || []),
      ];
      const keywords = [
        ...new Set(
          [title, ...parts]
            .map((s) => s.trim())
            .filter((s) => s.length >= 2 && !stopKws.has(s) && !/^\d/.test(s))
        ),
      ];
      return { key: `t:${title}@${from}`, zh: title, en: '', titles: [title], from, to, keywords, curated: false };
    }

    _polityStages(desc) {
      const [mf, mt] = this._polityWindow(desc);
      const stages = [];
      let lastPols = null;
      let lastSig = null;
      const sigOf = (list) =>
        list
          .map((p) => {
            const sh = p && p.shape;
            if (!sh || typeof sh !== 'object') return String(sh);
            let s = SHAPE_SIG_WEAK.get(sh);
            if (s === undefined) {
              s = JSON.stringify(sh);
              SHAPE_SIG_WEAK.set(sh, s);
            }
            return s;
          })
          .join('\x1f');
      for (const r of this._polityPhaseRuns()) {
        if (r.to < mf || r.from > mt) continue;
        const snap = this.snapshots && this.snapshots[r.snapKey];
        const pols = this._polityPolsInSnap(desc, snap);
        if (!pols.length) {
          lastPols = null;
          lastSig = null;
          continue;
        }
        const from = Math.max(r.from, mf);
        const to = Math.min(r.to, mt);
        if (lastPols && stages.length) {
          const sameShapeRef =
            pols.length === lastPols.length &&
            pols.every((p, i) => p && lastPols[i] && p.shape === lastPols[i].shape);
          if (sameShapeRef) {
            stages[stages.length - 1].to = to;
            continue;
          }
          const prevSig = lastSig !== null ? lastSig : (lastSig = sigOf(lastPols));
          const curSig = sigOf(pols);
          if (curSig === prevSig) {
            stages[stages.length - 1].to = to;
            lastPols = pols;
            continue;
          }
          lastPols = pols;
          lastSig = curSig;
        } else {
          lastPols = pols;
          lastSig = null;
        }
        stages.push({ from, to, snapKey: r.snapKey, title: pols[0].title, caption: snap.caption || '' });
      }
      return stages;
    }

    _polityEvents(desc) {
      const [rawMf, rawMt] = this._polityWindow(desc);
      const mf = desc.curated ? rawMf : rawMf - 1;
      const mt = desc.curated ? rawMt : rawMt + 1;
      const kws = (desc.keywords || []).filter(Boolean);
      if (!kws.length) return [];
      const excl = (desc.excludeKeywords || []).filter(Boolean);
      const matches = (text) => {
        let s = String(text || '');
        for (const ex of excl) s = s.split(ex).join('');
        return kws.some((k) => s.includes(k));
      };
      const out = [];
      const seen = new Set();
      for (const d of this.dynasties || []) {
        for (const m of d.milestones || []) {
          if (m.year < mf || m.year > mt || !matches(m.headline)) continue;
          const sig = `${m.year}:${m.headline.slice(0, 12)}`;
          if (seen.has(sig)) continue;
          seen.add(sig);
          out.push({ year: m.year, dynasty: d, milestone: m, coord: m.coord || null });
        }
      }
      for (const e of HistoricalAtlasController.PLACE_LANDMARK_EVENTS) {
        if (e.year < mf || e.year > mt || !matches(e.zh)) continue;
        const sig = `${e.year}:${e.site || ''}`;
        if (seen.has(sig)) continue;
        if (
          out.some(
            (x) =>
              x.year === e.year &&
              x.coord &&
              e.coord &&
              Math.hypot(x.coord[0] - e.coord[0], x.coord[1] - e.coord[1]) < 0.6
          )
        ) {
          continue;
        }
        seen.add(sig);
        const d = (this.dynasties || []).find((x) => x.key === e.dynastyKey) || null;
        out.push({ year: e.year, dynasty: d, landmark: e, coord: e.coord || null });
      }
      out.sort((a, b) => a.year - b.year);
      return out;
    }

    openPolity(title, opts = {}) {
      this._clearCorridor({ renderLegend: false });
      if (this.activePerson && typeof this.closeGenealogyCard === 'function') {
        this.closeGenealogyCard({ skipMilestoneRestore: true });
      }
      this._scheduleUrlSync();
      const desc = this._resolvePolity(title, this.year);
      const cur = this.dynasties[this.dynastyIdx];
      const snap = this.snapshots[this._resolveSnapKey(cur, this.year)] || this.lastRenderedSnap;
      if (this.paneCollapsed) this.toggleChroniclePane(false);
      // The open event balloon would sit on top of the realm being focused.
      if (this.activeMilestone && this.milestoneBalloon) this.closeMilestoneBalloon();
      if (!desc.curated && this._isEraMainPolity(title, cur)) {
        // The era's own regime: its "profile" is the era overview, so focus the map instead.
        if (this.activePolity) this.closePolity();
        // On phones the bottom sheet would hide the very realm being focused.
        if (this._isMobileViewport() && this.mobileChronicleOpen) this.toggleMobileChronicle(false);
        this.eraFocus = { dynastyKey: cur.key };
        if (opts.zoom !== false) this._zoomToPolity(title, snap);
        this._pinChroniclePaneTop(() => !this.activePolity);
        this._setPolityFocus(null);
        this._lastLegendKey = null;
        if (this.lastRenderedSnap) this._renderLegendBox(this.lastRenderedSnap);
        if (!this._isLoreDetailLoaded()) {
          this._ensureLoreDetail().then(() => {
            if (
              this._isLoreDetailLoaded() &&
              this.eraFocus &&
              cur &&
              this.eraFocus.dynastyKey === cur.key &&
              !this.activePolity
            ) {
              this.openPolity(title, { ...opts, zoom: false });
            }
          });
        }
        return null;
      }
      this.eraFocus = null;
      // An embed has no chronicle pane, so never open the mobile bottom sheet over the map.
      if (!this.embed && this._isMobileViewport() && !this.mobileChronicleOpen) this.toggleMobileChronicle(true);
      const pol = this._polityPolsInSnap(desc, snap)[0];
      desc.tint = (pol && pol.tint) || '';
      desc.role = (pol && pol.role) || '';
      this.activePolity = desc;
      if (this.embed) this._syncEmbedBadge();
      if (pol && opts.zoom !== false) this._zoomToPolity(pol.title, snap);
      if (cur) this._renderChroniclePane(cur);
      this._pinChroniclePaneTop(() => this.activePolity === desc);
      this._setPolityFocus(null);
      this._lastLegendKey = null;
      if (this.lastRenderedSnap) this._renderLegendBox(this.lastRenderedSnap);
      if (!this._fullSnapshotsLoaded) {
        this._ensureFullSnapshots().then(() => {
          const c = this.dynasties[this.dynastyIdx];
          if (this.activePolity === desc && c && this._fullSnapshotsLoaded) {
            const freshSnap = this.snapshots[this._resolveSnapKey(c, this.year)] || this.lastRenderedSnap;
            const freshPol = this._polityPolsInSnap(desc, freshSnap)[0];
            if (freshPol) {
              desc.tint = freshPol.tint || desc.tint;
              desc.role = freshPol.role || desc.role;
            }
            if (!desc.curated) {
              const refreshed = this._resolvePolity(title, this.year);
              if (refreshed) {
                desc.from = refreshed.from;
                desc.to = refreshed.to;
              }
            }
            this._renderChroniclePane(c);
          }
        });
      }
      if (!this._isLoreDetailLoaded()) {
        this._ensureLoreDetail().then(() => {
          if (this._isLoreDetailLoaded() && this.activePolity === desc) {
            this.openPolity(title, { ...opts, zoom: false });
          }
        });
      }
      return desc;
    }

    openPolityByKey(key) {
      const k = String(key || '').trim().toLowerCase();
      const prof = HistoricalAtlasController.POLITY_PROFILES.find(
        (p) => p.key === k || p.zh === key || String(p.en).toLowerCase() === k
      );
      if (!prof) {
        if (!this._isLoreDetailLoaded()) {
          return this._ensureLoreDetail().then(() =>
            this._isLoreDetailLoaded() ? this.openPolityByKey(key) : null
          );
        }
        return null;
      }
      const go = () => {
        const desc = { ...prof, curated: true };
        let y = this.year;
        const curSnap = this.snapshots[this._resolveSnapKey(this.dynasties[this.dynastyIdx], y)];
        if (!this._polityInRange(desc, y) || !this._polityPolsInSnap(desc, curSnap).length) {
          const stages = this._polityStages(desc);
          const st = stages.find((s) => s.to >= desc.from) || stages[0];
          y = st ? Math.max(st.from, Math.min(desc.from, st.to)) : desc.from;
          this.jumpToYear(y);
        }
        const snap = this.snapshots[this._resolveSnapKey(this.dynasties[this.dynastyIdx], this.year)];
        const pol = this._polityPolsInSnap(desc, snap)[0];
        return this.openPolity(pol ? pol.title : prof.titles[0]);
      };
      if (this._fullSnapshotsLoaded) return go();
      return this._ensureFullSnapshots().then(go);
    }

    _uncuratedPolityMeta(desc, eraName, name, span) {
      const zh = desc.zh || '';
      if (/[（(](?:德租|英租|俄租|法租|租借)[）)]/.test(zh)) {
        return {
          seatZh: `${eraName} · 近代租借地`,
          seatEn: `Leased territory (${eraName})`,
          summaryZh: `「${zh}」为${eraName}时期列强强租之地，地图上可见于 ${span}。下方列出其辖境变迁与相关史事。`,
          summaryEn: `${name} was a foreign-leased territory drawn on the map during ${eraName} (${span}). Its mapped stages and related events are listed below.`,
        };
      }
      if (/[（(](?:日占|荷占|日军侵占|沙俄侵占)[）)]/.test(zh)) {
        return {
          seatZh: `${eraName} · 被占地区`,
          seatEn: `Occupied territory (${eraName})`,
          summaryZh: `「${zh}」为${eraName}时期被外力侵占或割占的地区，地图上可见于 ${span}。下方列出其范围变化与相关史事。`,
          summaryEn: `${name} represents territory under foreign occupation on the map during ${eraName} (${span}). Its mapped stages and related events are listed below.`,
        };
      }
      if (desc.role === 'protectorate' && /自治/.test(zh)) {
        return {
          seatZh: `${eraName} · 边疆自治地区`,
          seatEn: `Autonomous frontier (${eraName})`,
          summaryZh: `「${zh}」为${eraName}时期的边疆自治地区，地图上可见于 ${span}。下方列出其范围变迁与相关史事。`,
          summaryEn: `${name} appears as an autonomous frontier region on the map during ${eraName} (${span}). Its mapped stages and related events are listed below.`,
        };
      }
      if (desc.role === 'protectorate' && /破敌/.test(zh)) {
        return {
          seatZh: `${eraName} · 域外战事标注`,
          seatEn: `External campaign (${eraName})`,
          summaryZh: `「${zh}」为${eraName}时期的域外战事标注，地图上可见于 ${span}。下方列出相关史事。`,
          summaryEn: `${name} marks an external military campaign on the map during ${eraName} (${span}). Related events are listed below.`,
        };
      }
      if (desc.role === 'protectorate') {
        return {
          seatZh: `${eraName} · 边疆辖区`,
          seatEn: `Frontier jurisdiction (${eraName})`,
          summaryZh: `「${zh}」为${eraName}时期设置的边疆辖区或都护机构，地图上可见于 ${span}。下方列出其辖境变迁与相关史事。`,
          summaryEn: `${name} was a frontier jurisdiction or protectorate drawn on the map during ${eraName} (${span}). Its territorial stages and related events are listed below.`,
        };
      }
      return {
        seatZh: `${eraName} · 并立政权`,
        seatEn: `Regime within ${eraName}`,
        summaryZh: `「${zh}」为${eraName}时期并立的政权之一，地图上可见于 ${span}。下方列出其疆域变迁与相关史事。`,
        summaryEn: `${name} is one of the regimes drawn on the map during ${eraName} (${span}). Its territorial stages and related events are listed below.`,
      };
    }

    _polityRulerLabel(desc, en) {
      const k = desc && desc.key;
      if (k === 'taiwan_dutch' || k === 'manchukuo' || k === 'jp_occupied_china') {
        return en ? 'Authority' : this._zh('统治');
      }
      if (
        k === 'xiyu_duhufu' ||
        k === 'anxi_duhufu' ||
        k === 'anbei_duhufu' ||
        k === 'andong_duhufu' ||
        k === 'beiting_duhufu'
      ) {
        return en ? 'Governors' : this._zh('历任');
      }
      if (
        k === 'beiyang_wanxi' ||
        k === 'beiyang_zhixi' ||
        k === 'beiyang_fengxi' ||
        k === 'guangzhou_gov' ||
        k === 'shanganning' ||
        k === 'guiyijun' ||
        k === 'qingyuanjun' ||
        k === 'wupingjun' ||
        k === 'jinghai_jiaozhou' ||
        k === 'liangzhou_liugu' ||
        k === 'shixie' ||
        k === 'liuzhang' ||
        k === 'liubiao' ||
        k === 'yuanshao' ||
        k === 'zhanglu' ||
        k === 'gongsun_liaodong'
      ) {
        return en ? 'Leaders' : this._zh('主政');
      }
      return en ? 'Rulers' : this._zh('帝系');
    }

    _renderPolityPane(dynasty) {
      const desc = this.activePolity;
      const en = this.locale === 'en';
      const setText = (id, text) => {
        const el = this._id(id);
        if (el) el.textContent = text;
      };
      const pane = this._id('chronicle-pane');
      if (pane) {
        if (pane.classList) pane.classList.add('is-polity-mode');
        if (pane.style && pane.style.setProperty && desc.tint) {
          pane.style.setProperty('--dynasty-accent', desc.tint);
        }
      }
      const name = en ? desc.en || this.trTerm(desc.zh) : this._zh(desc.zh);
      const eraName = this.dynastyName(dynasty);
      const span = `${this.formatYear(desc.from, true)} — ${this.formatYear(desc.to, true)}`;
      const fallbackMeta = desc.curated ? null : this._uncuratedPolityMeta(desc, eraName, name, span);
      setText('dynasty-title', name);
      const titleEl = this._id('dynasty-title');
      if (titleEl && titleEl.classList) titleEl.classList.toggle('is-long', name.length > (en ? 18 : 4));
      setText('dynasty-span', desc.curated ? span : `${span}${en ? ' (on map)' : '（图中所见）'}`);
      // Uncurated regimes have no verified capital; label the row as the era instead.
      const seatText = desc.curated
        ? en
          ? desc.seatEn || desc.seatZh || ''
          : this._zh(desc.seatZh || '')
        : en
          ? fallbackMeta.seatEn
          : this._zh(fallbackMeta.seatZh);
      setText('txt-seat-label', desc.curated ? this.uiStr('capital_k', '都城') : en ? 'Era' : this._zh('时代'));
      setText('dynasty-seat', seatText);
      const seatRow = this._id('dynasty-seat-row');
      if (seatRow && seatRow.classList) seatRow.classList.toggle('is-hidden', !seatText);
      setText(
        'dynasty-summary',
        desc.curated
          ? en
            ? desc.summaryEn
            : this._zh(desc.summaryZh)
          : en
            ? fallbackMeta.summaryEn
            : this._zh(fallbackMeta.summaryZh)
      );
      setText(
        'txt-milestones-heading',
        en ? 'Related Events' : this._zh('相关大事')
      );

      const back = this._id('polity-backbar');
      if (back) {
        back.textContent = en ? `← ${eraName} overview` : this._zh(`← 返回${eraName}全景`);
        if (back.classList) back.classList.remove('is-hidden');
        if (!back._polityBound && back.addEventListener) {
          back._polityBound = true;
          back.addEventListener('click', () => this.closePolity());
        }
      }

      const stages = this._polityStages(desc);
      const polityMonarchs = this._getPolityMonarchs(desc);
      const rulers = polityMonarchs.length ? '' : this._polityRulers(desc);
      const extra = this._id('polity-extra');
      if (extra) {
        let html = '';
        if (rulers) {
          html += `<div class="polity-row"><span class="seat-tag">${escHtml(this._polityRulerLabel(desc, en))}</span><span class="polity-rulers">${escHtml(rulers)}</span></div>`;
        }
        if (stages.length) {
          const chips = stages
            .map(
              (s, i) =>
                `<button type="button" class="polity-stage-chip" data-idx="${i}" title="${escHtml(this.trTerm(s.caption))}">${escHtml(this.formatYear(s.from, true))}${s.to > s.from ? `–${escHtml(this.formatYear(s.to, true))}` : ''}</button>`
            )
            .join('');
          html += `<div class="polity-row polity-stages-row"><span class="seat-tag">${en ? 'Territory' : this._zh('疆域')}</span><span class="polity-stages">${chips}</span></div>`;
        }
        extra.innerHTML = html;
        if (extra.classList) extra.classList.toggle('is-hidden', !html);
        if (extra.querySelectorAll) {
          extra.querySelectorAll('.polity-stage-chip').forEach((btn) => {
            const st = stages[Number(btn.dataset.idx)];
            if (!st) return;
            btn.addEventListener('pointerenter', (e) => {
              if (e.pointerType !== 'touch') this._previewStageGhost(st.snapKey);
            });
            btn.addEventListener('pointerleave', (e) => {
              if (e.pointerType !== 'touch') this._clearPreviewGhost();
            });
            btn.addEventListener('click', () => {
              this.stopAutoplay();
              // Stages may begin before the formal founding (matchFrom); land on the founding year when possible.
              this.jumpToYear(desc.from <= st.to ? Math.max(st.from, desc.from) : st.from);
              const s = this.snapshots[st.snapKey];
              if (s) this._zoomToPolity(st.title, s);
            });
          });
        }
      }
      this._polityStagesCache = stages;
      const [winFrom, winTo] = this._polityWindow(desc);
      this._renderMonarchSection(polityMonarchs, {
        scopeKey: `polity:${desc.key || desc.zh}`,
        toYear: winTo,
        clampFn: (y) => Math.max(winFrom, Math.min(winTo, y)),
        labelZh: this._polityMonarchLabel(desc),
      });

      const ul = this._id('milestone-list');
      if (ul) {
        ul.innerHTML = '';
        this._lastHighlightedMilestoneKey = null;
        const events = this._polityEvents(desc);
        this._polityEventsCache = events;
        for (const ev of events) {
          const li = document.createElement('li');
          const yrLabel = en ? this.formatYear(ev.year) : `${ev.year <= 0 ? '前' + -ev.year : ev.year} 年`;
          const text = ev.milestone
            ? this.milestoneHeadline(ev.dynasty, ev.milestone)
            : en
              ? ev.landmark.en || ev.landmark.zh
              : this._zh(ev.landmark.zh);
          li.innerHTML = `<span class="ev-yr">${yrLabel}</span><span>${text}</span>`;
          li.addEventListener('click', () => {
            this.stopAutoplay();
            if (window.innerWidth <= 900 && this.mobileChronicleOpen) this.toggleMobileChronicle(false);
            const milestonesHidden = this._isMilestonesHidden();
            this.jumpToYear(ev.year);
            if (ev.milestone && ev.dynasty) {
              this.openMilestoneBalloon(ev.dynasty, ev.milestone, { fromChronicle: true });
            }
            if (!milestonesHidden && ev.coord) this._panToward(ev.coord[0], ev.coord[1]);
          });
          ul.appendChild(li);
        }
        if (!events.length) {
          const li = document.createElement('li');
          li.className = 'polity-empty';
          if (typeof li.setAttribute === 'function') li.setAttribute('aria-disabled', 'true');
          li.textContent = en
            ? 'No dedicated chronicle entries yet; drag the timeline to watch its territory change.'
            : this._zh('暂无专属编年条目，可拖动时间轴查看其疆域演变。');
          ul.appendChild(li);
        }
      }
      this._highlightPolityEvent();
      if (this.locale === 'zh-tw' && pane) this._applyZhHantDom(pane);
    }

    _highlightPolityEvent() {
      const ul = this._id('milestone-list');
      const events = this._polityEventsCache || [];
      if (ul && ul.children) {
        let idx = -1;
        events.forEach((ev, i) => {
          if (ev.year <= this.year) idx = i;
        });
        Array.from(ul.children).forEach((el, i) => el.classList && el.classList.toggle('is-current', i === idx));
      }
      const extra = this._id('polity-extra');
      if (extra && extra.querySelectorAll) {
        const stages = this._polityStagesCache || [];
        extra.querySelectorAll('.polity-stage-chip').forEach((btn) => {
          const st = stages[Number(btn.dataset.idx)];
          btn.classList.toggle('is-current', Boolean(st && this.year >= st.from && this.year <= st.to));
        });
      }
    }

    _polityMonarchLabel(desc) {
      const k = desc && desc.key;
      const NON_IMPERIAL = new Set([
        'dongzhou', 'qin_state', 'qi_state', 'chu_state', 'wei_state', 'han_state',
        'zhao_state', 'yan_state', 'lu_state', 'song_state', 'zheng_state',
        'qianliang', 'xiqin', 'nanliang', 'beiliang', 'xiliang_li',
        'wuyue', 'machu', 'jingnan',
        'nanyue', 'tubo', 'nanzhao', 'mingzheng',
      ]);
      return NON_IMPERIAL.has(k) ? '历代君主' : '历代帝王';
    }

    _getPolityMonarchs(desc) {
      if (!desc || desc.from >= 1912) return [];
      const titles = Array.isArray(desc.titles) ? desc.titles : [];
      const track = (HistoricalAtlasController.REGIONAL_ERA_TRACKS || []).find(
        (t) =>
          (t.polities || []).some((p) => titles.includes(p)) &&
          t.spans.length &&
          t.spans[0][0] <= desc.to &&
          t.until >= desc.from
      );
      let spans = null;
      let matchFn = null;
      if (track) {
        spans = track.spans;
        matchFn = ([y]) => y <= desc.to;
      } else if (Array.isArray(desc.monarchPrefix) && desc.monarchPrefix.length) {
        spans = HistoricalAtlasController.CHINESE_ERA_SPANS || [];
        matchFn = ([y, , , mzh]) =>
          y <= desc.to && desc.monarchPrefix.some((px) => String(mzh || '').startsWith(px));
      }
      if (!spans) {
        const custom =
          typeof window !== 'undefined' &&
          window.ATLAS_LORE_DATA &&
          window.ATLAS_LORE_DATA.POLITY_MONARCHS &&
          window.ATLAS_LORE_DATA.POLITY_MONARCHS[desc.key];
        if (!Array.isArray(custom) || !custom.length) return [];
        const profileByName = new Map();
        for (const p of HistoricalAtlasController.PERSON_PROFILES || []) {
          if (!p || !p.key || p.isStory || p.isRelic) continue;
          for (const tok of [p.zh, ...(p.tokens || []), ...(p.aliases || [])]) {
            if (tok && !profileByName.has(tok)) profileByName.set(tok, p.key);
          }
        }
        return custom.map(([from, to, titleZh, en, personalName = '', explicitKey = '']) => ({
          raw: personalName || titleZh,
          titleZh,
          personalName,
          en,
          from,
          to,
          eras: [],
          personKey: explicitKey || (personalName ? profileByName.get(personalName) || null : null),
        }));
      }
      const prefixes = [
        track && track.regime,
        desc.zh,
        ...titles,
        ...(desc.monarchPrefix || []),
        '南朝宋', '南朝齐', '南朝梁', '南朝陈',
        '后梁', '后唐', '后晋', '后汉', '后周',
        '武周', '清', '元', '吴',
      ]
        .filter(Boolean)
        .sort((a, b) => b.length - a.length);
      const endBoundYear = track ? Math.min(track.until || desc.to, desc.to) : desc.to;
      const list = this._collectMonarchsFromSpans(spans, {
        matchFn,
        endBoundYear,
        minYear: desc.from,
        maxYear: desc.to,
        stripFn: (raw) => {
          const px = prefixes.find((p) => raw.startsWith(p) && raw.length > p.length);
          return px ? raw.slice(px.length) : raw;
        },
        eraPrefixRe: null,
      });
      if (list.length > 1) {
        const suffix = (list[0].en.match(/ of [^→]+$/) || [])[0];
        if (suffix && list.every((r) => r.en.endsWith(suffix))) {
          for (const r of list) r.en = r.en.slice(0, -suffix.length);
        }
      }
      return list;
    }
  }

  function install(Ctrl) {
    HistoricalAtlasController = Ctrl;
    MercatorProjector = Ctrl._projectorClass || (typeof window !== 'undefined' ? window.MercatorProjector : null);
    escHtml = Ctrl._escHtml;
    SVG_ICONS = Ctrl._svgIcons;
    Ctrl._extendPrototype(AtlasGenealogyMixin);
  }

  if (typeof window === 'undefined') return;
  const readyCtrl = window.HistoricalAtlasController;
  if (readyCtrl && typeof readyCtrl._extendPrototype === 'function') {
    install(readyCtrl);
  } else {
    (window.__ATLAS_MIXINS = window.__ATLAS_MIXINS || []).push(install);
  }
})();
