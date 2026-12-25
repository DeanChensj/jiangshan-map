/**
 * Ancient Place Pinpoint Quiz Module (古地名寻址挑战)
 * Attaches quiz deck construction, clue sanitization, SVG ring/chip rendering,
 * and scoring methods onto HistoricalAtlasController.prototype.
 */
(function () {
  'use strict';

  // Bound at install time so this file may load before or after js/app.js.
  let HistoricalAtlasController = null;
  let escHtml = null;
  const DEG_TO_RAD = Math.PI / 180;
  const QUIZ_ROUND_MAX = 20;
  const DAILY_STORAGE_KEY = 'jiangshan_daily_quiz_v1';
  const QUIZ_SCORE_RINGS = [
    [400, 10],
    [200, 16],
    [80, 20],
  ];

  function getBeijingDateKey(nowMs = Date.now()) {
    return new Date(nowMs + 8 * 3600 * 1000).toISOString().slice(0, 10);
  }

  function getPrevBeijingDateKey(dateKey) {
    return new Date(Date.parse(`${dateKey}T12:00:00Z`) - 86400000).toISOString().slice(0, 10);
  }

  function hashSeed32(str) {
    let h = 0x811c9dc5;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  function createSeededRng(seedStr) {
    let a = hashSeed32(seedStr) || 1;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function formatDailyDateDot(dateKey) {
    return String(dateKey || '').replace(/-/g, '.');
  }

  function formatDailyDateShort(dateKey) {
    const s = String(dateKey || '');
    return s.length >= 10 ? `${s.slice(5, 7)}.${s.slice(8, 10)}` : s;
  }

  function scoreLocateKm(km) {
    if (km <= 80) return 20;
    if (km <= 200) return Math.round(20 - ((km - 80) / 120) * 4);
    if (km <= 400) return Math.round(16 - ((km - 200) / 200) * 6);
    if (km < 700) return Math.round(10 * (1 - (km - 400) / 300));
    return 0;
  }

  function stripClean(s) {
    return String(s || '')
      .replace(/（[^）]+）|\([^)]+\)/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  function syncShareControls(ctrl, showShare) {
    const shareBtn = ctrl._id('act-share-quiz');
    const copyBtn = ctrl._id('act-copy-quiz-text');
    const nextBtn = ctrl._id('act-next-round');
    if (shareBtn && shareBtn.classList) {
      shareBtn.classList.toggle('is-hidden', !showShare);
      if (!showShare) shareBtn.onclick = null;
    }
    if (copyBtn && copyBtn.classList) {
      copyBtn.classList.toggle('is-hidden', !showShare);
      if (!showShare) {
        copyBtn.onclick = null;
        if (copyBtn._copyTimer) {
          clearTimeout(copyBtn._copyTimer);
          copyBtn._copyTimer = null;
        }
      }
    }
    if (nextBtn && nextBtn.classList) {
      nextBtn.classList.toggle('accent', !showShare);
      nextBtn.classList.toggle('subtle', showShare);
    }
  }

  class AtlasQuizMixin {
    _sanitizeChallengeClue(text, settlement, displayAncient) {
      if (!text) return '';
      const rawText =
        this.locale === 'zh-tw' && typeof this._toHans === 'function' ? this._toHans(text) : text;
      let out = String(rawText).replace(/（(?:今|治今|故址在今)[^）]+）|\(Now [^)]+\)/gi, '');
      if (settlement && settlement.modern) {
        const modTokens = String(settlement.modern)
          .split(/[·/、，,\s（）()]+/)
          .map((s) =>
            s
              .replace(/^今/, '')
              .replace(
                /^(?:黑龙江|内蒙古|新疆|广西|宁夏|西藏|河北|山西|辽宁|吉林|江苏|浙江|安徽|福建|江西|山东|河南|湖北|湖南|广东|海南|四川|贵州|云南|陕西|甘肃|青海|台湾)/,
                ''
              )
              .replace(/(?:东北|西北|东南|西南|东|西|南|北|境内|一带|附近|市|县|区)$/, '')
              .trim()
          )
          .filter((s) => s.length >= 2);
        for (const mt of modTokens) {
          const esc = mt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          out = out.replace(new RegExp(`（(?:治)?${esc}）`, 'g'), '');
        }
      }
      if (this.locale === 'en') {
        return out
          .replace(
            /\bmodern\s+(?:Beijing|Nanjing|Shanghai|Tianjin|Chongqing|Hangzhou|Guangzhou|Wuhan|Changsha|Chengdu|Xi'an)\b/gi,
            'this city'
          )
          .replace(
            /\burban foundation of\s+(?:Nanjing|Beijing|Shanghai|Tianjin|Chongqing|Hangzhou|Guangzhou|Wuhan|Changsha|Chengdu|Xi'an)\b/gi,
            'urban foundation of this city'
          );
      }

      const ancCore = String(displayAncient || '').trim();
      // Only mask explicit modern-leak phrases ("今XX城", "为XX建城") or explicit
      // multi-tier modern province+prefecture strings (e.g. "山东淄博临淄"), without
      // clobbering authentic historical commandery, prefecture, county, or landmark names
      // (such as 南阳郡治, 太原郡治, 汉中郡治, 长沙国都, 徐州治所, 雷州半岛, 朝鲜四郡, 《岳阳楼记》).
      out = out
        .replace(/今[\u4e00-\u9fa5]{2,4}城/g, '此城')
        .replace(/为(?:南京|北京|上海|天津|重庆|杭州|广州|武汉|长沙|成都|西安)建城/g, '为此城建城');
      const provRe =
        /^(?:黑龙江|内蒙古|新疆|广西|宁夏|西藏|河北|山西|辽宁|吉林|江苏|浙江|安徽|福建|江西|山东|河南|湖北|湖南|广东|海南|四川|贵州|云南|陕西|甘肃|青海|台湾)/;
      const dirRe = /(?:东北|西北|东南|西南|东|西|南|北|境内|一带|附近)$/;
      for (const rawPart of String(settlement.modern || '').split(/[·/、，,\s（）()]+/)) {
        const p0 = rawPart.replace(/^今/, '').replace(dirRe, '').trim();
        if (!p0) continue;
        const provMatch = p0.match(provRe);
        if (provMatch) {
          const rest = p0.slice(provMatch[0].length).trim();
          if (rest.length >= 4 && ancCore && rest.endsWith(ancCore)) {
            const midPref = rest.slice(0, rest.length - ancCore.length);
            if (midPref.length >= 2) {
              out = out.replaceAll(midPref, ancCore);
            }
          }
        }
      }
      return out;
    }

    // A round climbs from household names to deep cuts: 2 entry questions
    // (capitals, passes, cities with a city chronicle), 2 places with recorded
    // events, then 1 prefecture known only by a remark. A short tier is topped
    // up from the next one so the round always has 5 questions.
    _getDailyDateKey() {
      return this._dailyDateOverride || getBeijingDateKey();
    }

    _getPrevDailyDateKey(dateKey) {
      return getPrevBeijingDateKey(dateKey || this._getDailyDateKey());
    }

    _createDailyRng(seedStr) {
      return createSeededRng(seedStr);
    }

    _readDailyStore() {
      try {
        if (typeof localStorage === 'undefined' || !localStorage) return {};
        const raw = localStorage.getItem(DAILY_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        return parsed && typeof parsed === 'object' ? parsed : {};
      } catch (_) {
        return {};
      }
    }

    _writeDailyStore(store) {
      try {
        if (typeof localStorage === 'undefined' || !localStorage) return false;
        localStorage.setItem(DAILY_STORAGE_KEY, JSON.stringify(store));
        return true;
      } catch (_) {
        return false;
      }
    }

    _readDailyRecord(variant, dateKey) {
      const store = this._readDailyStore();
      const entry = store && store[variant];
      if (entry && entry.done && entry.done.date === dateKey) return entry.done;
      return null;
    }

    _readDailyProgress(variant, dateKey) {
      const store = this._readDailyStore();
      const entry = store && store[variant];
      if (entry && entry.progress && entry.progress.date === dateKey) return entry.progress;
      return null;
    }

    _saveDailyProgress(variant, dateKey, progress) {
      if (!dateKey) return;
      const store = this._readDailyStore();
      const entry = store[variant] && typeof store[variant] === 'object' ? store[variant] : {};
      // A tab that crossed Beijing midnight must not replace newer progress or a locked score.
      if ((entry.progress && entry.progress.date > dateKey) ||
          (entry.done && entry.done.date >= dateKey)) return;
      entry.progress = { date: dateKey, ...progress };
      store[variant] = entry;
      this._writeDailyStore(store);
    }

    _clearDailyProgress(variant) {
      const store = this._readDailyStore();
      if (store[variant] && store[variant].progress) {
        delete store[variant].progress;
        this._writeDailyStore(store);
      }
    }

    _recordDailyFinish(variant, dateKey, summary) {
      if (!dateKey) return null;
      const store = this._readDailyStore();
      const entry = store[variant] && typeof store[variant] === 'object' ? store[variant] : {};
      if (entry.done && entry.done.date > dateKey) return null;
      if (entry.progress && entry.progress.date <= dateKey) delete entry.progress;
      if (!entry.done || entry.done.date !== dateKey) {
        entry.done = { date: dateKey, ...summary };
        const prevDate = this._getPrevDailyDateKey(dateKey);
        const prevStreak = entry.streak && typeof entry.streak === 'object' ? entry.streak : null;
        const count =
          prevStreak && prevStreak.lastDate === prevDate
            ? (Number(prevStreak.count) || 0) + 1
            : 1;
        entry.streak = { lastDate: dateKey, count };
      }
      store[variant] = entry;
      this._writeDailyStore(store);
      if (typeof this._syncQuizPopoverDailySubtitles === 'function') {
        this._syncQuizPopoverDailySubtitles();
      }
      return entry.done;
    }

    _getQuizRankTitle(variant, score) {
      if (variant === 'era') {
        return score >= 85
          ? this.uiStr('era_title_850', '翰林学士 · 贯通古今')
          : score >= 65
            ? this.uiStr('era_title_650', '翰林编修 · 谙熟兴替')
            : score >= 40
              ? this.uiStr('era_title_400', '翰林检讨 · 略识历代')
              : this.uiStr('era_title_0', '国子监生 · 不妨多览史志');
      }
      return score >= 85
        ? this.uiStr('title_850', '太史令 · 舆图大家')
        : score >= 65
          ? this.uiStr('title_650', '职方郎中 · 熟稔疆理')
          : score >= 40
            ? this.uiStr('title_400', '州郡从事 · 略通古今')
            : this.uiStr('title_0', '江湖行客 · 不妨多逛逛时间轴');
    }

    _formatQuizShareText() {
      const q = this.challenge;
      if (!q || !q.finished) return '';
      const isEra = q.variant === 'era';
      const isEn = this.locale === 'en';
      const total = q.deck.length * QUIZ_ROUND_MAX;
      const hist = Array.isArray(q.history) ? q.history.filter(Boolean) : [];
      const rankFull = this._getQuizRankTitle(q.variant, q.score);
      const rankShort = rankFull.split(' · ')[0].trim();
      const dots = hist
        .map((e) => {
          const pts = Number(e.pts) || 0;
          return pts >= 16 ? '●' : pts >= 8 ? '◐' : '○';
        })
        .join(' ');
      const url = `https://deanchen.me/jiangshan-map/?quiz=${isEra ? 'era' : 'locate'}`;
      const modeZh = isEra ? '看图断代' : '舆图寻址';
      const headZh =
        q.isDaily && q.dailyDate
          ? `江山时序 · 今日同卷（${formatDailyDateDot(q.dailyDate)}）`
          : '江山时序 · 舆图小试';
      const metricZh = isEra
        ? `均差 ${Math.round(hist.reduce((a, e) => a + (Number(e.errYears) || 0), 0) / Math.max(1, hist.length))} 年`
        : `均差 ${Math.round(hist.reduce((a, e) => a + (Number(e.km) || 0), 0) / Math.max(1, hist.length))} km`;
      let bestLineEn = '';
      let bestLineZh = '';
      if (hist.length) {
        let bestIdx = 1;
        if (isEra) {
          let bestErr = Number(hist[0].errYears) || 0;
          let allExact = bestErr === 0;
          for (let i = 1; i < hist.length; i++) {
            const err = Number(hist[i].errYears) || 0;
            if (err !== 0) allExact = false;
            if (err < bestErr) {
              bestErr = err;
              bestIdx = i + 1;
            }
          }
          bestLineEn = allExact
            ? `All ${hist.length} exact`
            : `Best: Q${bestIdx} (${bestErr === 0 ? 'exact' : `${Math.round(bestErr)} yr`})`;
          bestLineZh = allExact
            ? `${hist.length} 题全中当期`
            : `最佳第 ${bestIdx} 题（${bestErr === 0 ? '正中当期' : `${Math.round(bestErr)}年差`}）`;
        } else {
          let bestKm = Number(hist[0].km) || 0;
          for (let i = 1; i < hist.length; i++) {
            const km = Number(hist[i].km) || 0;
            if (km < bestKm) {
              bestKm = km;
              bestIdx = i + 1;
            }
          }
          bestLineEn = `Best: Q${bestIdx} (${Math.round(bestKm)} km)`;
          bestLineZh = `最佳第 ${bestIdx} 题（${Math.round(bestKm)} km）`;
        }
      }
      if (isEn) {
        const modeLbl = isEra ? 'Era Guess' : 'Pinpoint';
        const head =
          q.isDaily && q.dailyDate
            ? `Jiangshan Atlas · Daily (${formatDailyDateDot(q.dailyDate)})`
            : 'Jiangshan Atlas · Quiz';
        const metric = isEra
          ? `mean ${Math.round(hist.reduce((a, e) => a + (Number(e.errYears) || 0), 0) / Math.max(1, hist.length))} yr`
          : `mean ${Math.round(hist.reduce((a, e) => a + (Number(e.km) || 0), 0) / Math.max(1, hist.length))} km`;
        const dotRow = bestLineEn ? `${dots} | ${bestLineEn}` : dots;
        const cta =
          q.isDaily && q.dailyDate
            ? `Same 5 maps today — beat my score: ${url}`
            : `Try ${modeLbl}: ${url}`;
        return `${head}\n${modeLbl} ${q.score} / ${total} · ${rankShort} (${metric})\n${dotRow}\n${cta}`;
      }
      const dotRowZh = bestLineZh ? `${dots}｜${bestLineZh}` : dots;
      const ctaZh =
        q.isDaily && q.dailyDate
          ? isEra
            ? `今日全网同 5 题，来比比眼力：${url}`
            : `今日全网同 5 题，来比比地望：${url}`
          : `来试试${modeZh}：${url}`;
      return this._zh(`${headZh}\n${modeZh} ${q.score} / ${total} · ${rankShort}（${metricZh}）\n${dotRowZh}\n${ctaZh}`);
    }

    _copyQuizShareText(btnEl) {
      const text = this._formatQuizShareText();
      if (!text) return Promise.resolve(false);
      const flashCopied = () => {
        if (!btnEl) return;
        btnEl.textContent = this.locale === 'en' ? 'Copied' : this._zh('已复制');
        if (btnEl._copyTimer) clearTimeout(btnEl._copyTimer);
        btnEl._copyTimer = setTimeout(() => {
          btnEl._copyTimer = null;
          btnEl.textContent =
            this.locale === 'en'
              ? btnEl.id === 'act-poster-copy-text'
                ? 'Copy Score Text'
                : 'Copy Score'
              : this._zh(btnEl.id === 'act-poster-copy-text' ? '复制文字战绩' : '复制战绩');
        }, 1800);
      };
      const copyViaTextarea = () => {
        if (
          typeof document === 'undefined' ||
          !document.body ||
          typeof document.createElement !== 'function'
        ) {
          return false;
        }
        try {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          const ok = typeof document.execCommand === 'function' && document.execCommand('copy');
          ta.remove();
          if (ok) flashCopied();
          return Boolean(ok);
        } catch (_) {
          return false;
        }
      };
      if (
        typeof navigator !== 'undefined' &&
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === 'function'
      ) {
        return navigator.clipboard
          .writeText(text)
          .then(() => {
            flashCopied();
            return true;
          })
          .catch(() => copyViaTextarea());
      }
      return Promise.resolve(copyViaTextarea());
    }

    _buildChallengeDeck(optsOrBool = false) {
      const opts =
        optsOrBool && typeof optsOrBool === 'object'
          ? optsOrBool
          : { preferCurrentDynasty: Boolean(optsOrBool) };
      const preferCurrentDynasty = Boolean(opts.preferCurrentDynasty);
      const rand = typeof opts.rng === 'function' ? opts.rng : Math.random;
      const excludeUids = opts.excludeUids instanceof Set ? opts.excludeUids : null;

      const ROUND = [2, 2, 1];
      const hasEn = this._hasEnDict();
      const loreLoaded =
        typeof this._isLoreDetailLoaded === 'function' ? this._isLoreDetailLoaded() : true;
      if (
        !this._challengeBaseTiers ||
        this._challengeBaseTiersDynRef !== this.dynasties ||
        this._challengeBaseTiersHasEn !== hasEn ||
        this._challengeBaseTiersLocale !== this.locale ||
        this._challengeBaseTiersLoreLoaded !== loreLoaded
      ) {
        const famousCity = (coord) =>
          HistoricalAtlasController.CITY_LORE.some(
            (c) => Array.isArray(c.coord) && this.projector.greatCircleKm(c.coord, coord) < 20
          );
        const baseTiers = [[], [], []];
        for (const d of this.dynasties) {
          if (d.key === 'prc') continue;
          for (const s of d.settlements || []) {
            if (!s.modern || !Array.isArray(s.coord)) continue;
            if (d.key === 'roc' && !s.isCapital && !s.remark) continue;
            const hasEvents =
              this._collectPlaceEventsForDynasty(d, s.coord[0], s.coord[1], { s, km: 0 }).length > 0;
            if (!s.isCapital && !s.remark && !hasEvents) continue;
            const tier = s.isCapital || famousCity(s.coord) ? 0 : hasEvents ? 1 : 2;
            baseTiers[tier].push({
              dynasty: d,
              settlement: s,
              tier,
              stableUid: `${d.key}:${s.ancient}`,
            });
          }
        }
        for (const p of HistoricalAtlasController.STRATEGIC_PASSES) {
          if (!p || !Array.isArray(p.coord)) continue;
          const focusY = p.focusYear !== undefined ? p.focusYear : p.appear || -221;
          const dIdx = this._findDynastyIndex(focusY);
          const d = this.dynasties[dIdx] || this.dynasties[0];
          if (!d || d.key === 'prc') continue;
          const loc = this._passLocation(p, focusY);
          baseTiers[0].push({
            dynasty: d,
            tier: 0,
            stableUid: `pass:${p.key}`,
            settlement: {
              ancient: this._passName(p, focusY, 'zh'),
              ancientEn: this._passName(p, focusY, 'en'),
              modern: loc.modernZh,
              modernEn: loc.modernEn,
              coord: loc.coord,
              appear: p.appear,
              vanish: p.vanish,
              focusYear: focusY,
              isPass: true,
              passKey: p.key,
              remark: `${loc.rangeZh} · ${p.chokepointZh}`,
              remarkEn: `${loc.rangeEn} — ${p.chokepointEn}`,
            },
          });
        }
        this._challengeBaseTiers = baseTiers;
        this._challengeBaseTiersDynRef = this.dynasties;
        this._challengeBaseTiersHasEn = hasEn;
        this._challengeBaseTiersLocale = this.locale;
        this._challengeBaseTiersLoreLoaded = loreLoaded;
      }
      const tiers = this._challengeBaseTiers.map((arr) => arr.slice());
      const chosen = [];
      const seen = new Set();
      const tryAdd = (pick, ignoreExclude = false) => {
        const uid = pick.stableUid || `${pick.dynasty.key}:${pick.settlement.ancient}`;
        if (seen.has(uid)) return false;
        if (!ignoreExclude && excludeUids && excludeUids.has(uid)) return false;
        const tooClose = chosen.some(
          (c) => this.projector.greatCircleKm(c.settlement.coord, pick.settlement.coord) < 35
        );
        if (tooClose) return false;
        seen.add(uid);
        chosen.push(pick);
        return true;
      };
      if (preferCurrentDynasty) {
        const curDyn = this.dynasties[this.dynastyIdx];
        if (curDyn && curDyn.key !== 'prc') {
          const all = tiers.flat();
          const firstPick =
            all.find(
              (c) =>
                c.dynasty.key === curDyn.key &&
                (c.settlement.ancient.startsWith('武威') || c.settlement.ancient.startsWith('姑臧'))
            ) || all.find((c) => c.dynasty.key === curDyn.key);
          if (firstPick) tryAdd(firstPick);
        }
      }
      let quota = 0;
      ROUND.forEach((size, t) => {
        quota += size;
        for (let k = t; k < tiers.length && chosen.length < quota; k++) {
          const src = tiers[k];
          const deferred = [];
          while (chosen.length < quota && src.length) {
            const pick = src.splice(Math.floor(rand() * src.length), 1)[0];
            if (!tryAdd(pick, false) && excludeUids && excludeUids.has(pick.stableUid)) {
              deferred.push(pick);
            }
          }
          while (chosen.length < quota && deferred.length) {
            tryAdd(deferred.shift(), true);
          }
        }
      });
      return chosen;
    }

    _buildDailyLocateDeck(dateKey) {
      const key = dateKey || this._getDailyDateKey();
      const prevKey = this._getPrevDailyDateKey(key);
      const prevDeck = this._buildChallengeDeck({ rng: createSeededRng(`locate:${prevKey}`) });
      const excludeUids = new Set(
        prevDeck.map((p) => p.stableUid || `${p.dynasty.key}:${p.settlement.ancient}`)
      );
      return this._buildChallengeDeck({
        rng: createSeededRng(`locate:${key}`),
        excludeUids,
      });
    }

    _syncChallengeScrubberState(locked) {
      const dock = this._id('scrubber-dock');
      if (dock) dock.classList.toggle('is-challenge-locked', Boolean(locked));
      for (const id of [
        'act-autoplay',
        'act-play-speed',
        'act-narrator',
        'act-step-prev',
        'act-step-next',
        'inp-year',
      ]) {
        const el = this._id(id);
        if (el) el.disabled = Boolean(locked);
      }
    }

    _syncQuizModeTabs() {
      const titleEl = this._id('challenge-mode-title');
      const isEra = Boolean(this.challenge && this.challenge.variant === 'era');
      const isEn = this.locale === 'en';
      if (titleEl) {
        titleEl.textContent = isEra
          ? isEn
            ? 'Era Guess'
            : this._zh('看图断代')
          : isEn
            ? 'Pinpoint'
            : this._zh('舆图寻址');
      }
      this._syncChallengeModeVisuals();
    }

    _syncChallengeModeVisuals() {
      const card = this._id('challenge-card');
      const tag = this._id('challenge-mode-tag');
      const q = this.challenge;
      if (!q) {
        if (card && card.classList) {
          card.classList.remove('is-daily-challenge', 'is-free-challenge');
        }
        if (tag && tag.classList) {
          tag.classList.add('is-hidden');
          tag.classList.remove('is-daily', 'is-free');
        }
        return;
      }
      const isDaily = Boolean(q.isDaily);
      if (card && card.classList) {
        card.classList.toggle('is-daily-challenge', isDaily);
        card.classList.toggle('is-free-challenge', !isDaily);
      }
      if (tag && tag.classList) {
        tag.classList.remove('is-hidden');
        tag.classList.toggle('is-daily', isDaily);
        tag.classList.toggle('is-free', !isDaily);
        tag.textContent = isDaily
          ? this.locale === 'en'
            ? `Daily · ${formatDailyDateShort(q.dailyDate)}`
            : this._zh(`今日同卷 · ${formatDailyDateShort(q.dailyDate)}`)
          : this.locale === 'en'
            ? 'Free Play'
            : this._zh('自由练习');
      }
    }

    _syncQuizPopoverDailySubtitles() {
      const store = this._readDailyStore();
      const today = this._getDailyDateKey();
      const mmdd = formatDailyDateShort(today);
      const isEn = this.locale === 'en';
      const doneCount = ['locate', 'era'].filter(
        (v) => store[v] && store[v].done && store[v].done.date === today
      ).length;
      const headNode = this._id('txt-quiz-daily-head');
      if (headNode) {
        headNode.textContent = isEn ? `Daily · ${mmdd}` : this._zh(`今日同卷 · ${mmdd}`);
        headNode.classList.toggle('is-all-done', doneCount === 2);
      }
      const metaNode = this._id('txt-quiz-daily-meta');
      if (metaNode) {
        metaNode.textContent = isEn ? 'Same 5 Qs' : this._zh('全网同 5 题');
      }
      for (const [subId, badgeId, variant, enBase, zhBase] of [
        ['sub-quiz-locate', 'badge-quiz-locate', 'locate', 'Locate ancient cities', '点图辨古地名'],
        ['sub-quiz-era', 'badge-quiz-era', 'era', 'Guess dynasty & year', '盲图猜朝代年份'],
      ]) {
        const sub = this._id(subId);
        const badge = this._id(badgeId);
        const done = store[variant] && store[variant].done;
        const prog = store[variant] && store[variant].progress;
        let subTxt;
        let badgeTxt;
        let badgeCls;
        if (done && done.date === today) {
          const s = Number(done.score) || 0;
          subTxt = isEn ? 'Free play · Random 5' : this._zh('自由练习 · 随机 5 题');
          badgeTxt = isEn ? `Today ${s}` : this._zh(`今日 ${s}分`);
          badgeCls = 'quiz-pop-badge is-done';
        } else if (prog && prog.date === today && Number.isInteger(prog.index) && prog.index > 0) {
          if (prog.index >= 5) {
            subTxt = isEn ? 'All 5 done' : this._zh('5 题已答完');
            badgeTxt = isEn ? 'Result' : this._zh('看成绩');
          } else {
            subTxt = isEn ? `${prog.index}/5 done` : this._zh(`已答 ${prog.index}/5`);
            badgeTxt = isEn ? `Q${prog.index + 1}/5` : this._zh(`续答 ${prog.index + 1}/5`);
          }
          badgeCls = 'quiz-pop-badge is-resume';
        } else {
          subTxt = isEn ? enBase : this._zh(zhBase);
          badgeTxt = isEn ? 'Daily' : this._zh('今日同卷');
          badgeCls = 'quiz-pop-badge is-open';
        }
        if (sub) sub.textContent = subTxt;
        if (badge) {
          badge.textContent = badgeTxt;
          badge.className = badgeCls;
        }
      }
    }

    _bindQuizControls() {
      if (this._quizControlsBound) return;
      this._quizControlsBound = true;
      const closeBtn = this._id('act-close-challenge');
      if (closeBtn && typeof closeBtn.addEventListener === 'function') {
        closeBtn.addEventListener('click', () => this.stopChallenge());
      }
      const nextBtn = this._id('act-next-round');
      if (nextBtn && typeof nextBtn.addEventListener === 'function') {
        nextBtn.addEventListener('click', () => {
          if (!this.challenge || nextBtn.onclick) return;
          if (this.challenge.variant === 'era') {
            if (!this.challenge.answered) {
              if (typeof this._evaluateEraGuess === 'function') this._evaluateEraGuess();
              return;
            }
            this.challenge.index++;
            if (this.challenge.index >= this.challenge.deck.length) {
              if (typeof this._finishEraChallenge === 'function') this._finishEraChallenge();
            } else if (typeof this.presentEraRound === 'function') {
              this.presentEraRound();
            }
            return;
          }
          if (this.challenge.pendingGuess && !this.challenge.answered) {
            this._evaluateLocateClick(
              this.challenge.pendingGuess[0],
              this.challenge.pendingGuess[1]
            );
            return;
          }
          this.challenge.index++;
          if (this.challenge.index >= this.challenge.deck.length) {
            this._finishChallenge();
          } else {
            this.presentChallengeRound();
          }
        });
      }
      for (const id of ['act-quiz-mobile-cta', 'act-quiz-mobile-again']) {
        const btn = this._id(id);
        if (btn && typeof btn.addEventListener === 'function') {
          btn.addEventListener('click', () => {
            const nb = this._id('act-next-round');
            if (nb) nb.click();
          });
        }
      }
      const quizMobileShare = this._id('act-quiz-mobile-share');
      if (quizMobileShare && typeof quizMobileShare.addEventListener === 'function') {
        quizMobileShare.addEventListener('click', () => {
          const shareBtn = this._id('act-share-quiz');
          if (shareBtn && typeof shareBtn.onclick === 'function') shareBtn.click();
          else if (typeof this._openQuizPoster === 'function') this._openQuizPoster();
        });
      }
    }

    _prepareChallengeStart({ isEra = false } = {}) {
      this._bindQuizControls();
      this._recordGestureClick();
      this.stopAutoplay();
      if (typeof this._closeMobileYearEditor === 'function') this._closeMobileYearEditor();
      if (typeof this.stopNarrator === 'function') this.stopNarrator();
      if (typeof this.clearCustomRoute === 'function') this.clearCustomRoute();
      this.closeMilestoneBalloon();
      this.closeGenealogyCard();
      if (
        typeof window !== 'undefined' &&
        window.JiangshanQuizPoster &&
        typeof window.JiangshanQuizPoster.close === 'function'
      ) {
        window.JiangshanQuizPoster.close();
      }
      const sb = this._id('map-search-box');
      if (sb) sb.classList.add('is-hidden');
      const vf = this._id('viewport-frame');
      if (vf) {
        vf.classList.add('has-active-challenge');
        vf.classList.toggle('is-era-challenge', Boolean(isEra));
        vf.classList.remove('is-challenge-answered', 'is-challenge-finished');
      }
      const scrubberDock = this._id('scrubber-dock');
      if (scrubberDock) scrubberDock.classList.toggle('is-era-hidden', Boolean(isEra));
      if (!isEra) {
        for (const hid of ['era-quiz-dock', 'challenge-era-hint-row', 'challenge-era-recap']) {
          const el = this._id(hid);
          if (el) el.classList.add('is-hidden');
        }
      }
      this._syncChallengeScrubberState(true);
      // Remember where the player was so a deliberate exit can return there;
      // a replay ("再来一局") keeps the original spot.
      if (!this.challenge) {
        this._preChallengeView = { year: this.year, camera: { ...this.camera } };
      }
    }

    startChallenge(opts = {}) {
      if (opts && opts.variant === 'era') {
        if (typeof this.startEraChallenge === 'function') {
          this.startEraChallenge(opts);
          return Promise.resolve(true);
        }
        if (typeof this._ensureEraQuiz === 'function') {
          const wasActive = Boolean(this.challenge);
          return this._ensureEraQuiz().then((ok) => {
            if (wasActive && !this.challenge) return false;
            if (ok && typeof this.startEraChallenge === 'function') {
              this.startEraChallenge(opts);
              return true;
            }
            return false;
          });
        }
      }
      this._prepareChallengeStart({ isEra: false });
      const preferCur = Boolean(opts && opts.preferCurrentDynasty);
      const freePractice = Boolean(opts && opts.freePractice);
      const todayKey = this._getDailyDateKey();
      const isDaily =
        !preferCur && !freePractice && !this._readDailyRecord('locate', todayKey);
      const deck = isDaily
        ? this._buildDailyLocateDeck(todayKey)
        : this._buildChallengeDeck(preferCur);
      let startIndex = 0;
      let startScore = 0;
      const startHistory = [];
      if (isDaily) {
        const saved = this._readDailyProgress('locate', todayKey);
        if (
          saved &&
          Array.isArray(saved.history) &&
          Number.isInteger(saved.index) &&
          saved.index > 0 &&
          saved.index <= deck.length &&
          saved.history.length >= saved.index &&
          saved.history.slice(0, saved.index).every(Boolean)
        ) {
          startIndex = saved.index;
          startScore = Number(saved.score) || 0;
          for (let i = 0; i < startIndex; i++) {
            const e = saved.history[i];
            const pick = deck[i];
            if (e && pick) {
              startHistory[i] = {
                dynasty: pick.dynasty,
                settlement: pick.settlement,
                guess: e.guess,
                km: e.km,
                pts: e.pts,
              };
            }
          }
        }
      }
      this.challenge = {
        variant: 'locate',
        deck,
        history: startHistory,
        index: startIndex,
        score: startScore,
        answered: false,
        isDaily,
        dailyDate: isDaily ? todayKey : '',
      };
      this._syncImmersivePaneState();
      this._id('challenge-card').classList.remove('is-hidden');
      if (typeof this._syncChallengeTriggerUi === 'function') {
        this._syncChallengeTriggerUi();
      }
      this._syncQuizModeTabs();
      this.svg.classList.add('is-crosshair');
      this.grpSettlements.classList.add('is-hidden');
      if (this.grpMilestones) this.grpMilestones.classList.add('is-hidden');
      this._id('act-next-round').onclick = null;
      this._syncChallengeMobileDock();
      if (startIndex >= deck.length) {
        const lastRound = deck[deck.length - 1];
        if (lastRound && lastRound.dynasty) {
          const lastYear =
            lastRound.settlement && lastRound.settlement.focusYear !== undefined
              ? lastRound.settlement.focusYear
              : lastRound.dynasty.focusYear;
          this.jumpToYear(this._clampYearToDynasty(lastRound.dynasty, lastYear));
        }
        this._finishChallenge();
      } else {
        this.presentChallengeRound();
      }
      if (typeof this._isLoreDetailLoaded === 'function' && !this._isLoreDetailLoaded()) {
        this._ensureLoreDetail().then(() => {
          if (this.challenge && !this.challenge.answered && !this.challenge.finished) {
            this._renderChallengeQuestionText();
          }
        });
      }
    }

    stopChallenge(keepPaneState = false) {
      if (typeof this._clearEraRulerHold === 'function') this._clearEraRulerHold();
      if (typeof this._closeEraMobileYearEditor === 'function') this._closeEraMobileYearEditor();
      this.challenge = null;
      syncShareControls(this, false);
      this._syncChallengeModeVisuals();
      this._syncChallengeMobileDock();
      if (
        typeof window !== 'undefined' &&
        window.JiangshanQuizPoster &&
        typeof window.JiangshanQuizPoster.close === 'function'
      ) {
        window.JiangshanQuizPoster.close();
      }
      this._scheduleUrlSync();
      this.grpChallenge.innerHTML = '';
      this._id('challenge-card').classList.add('is-hidden');
      const vf = this._id('viewport-frame');
      if (vf) {
        vf.classList.remove(
          'has-active-challenge',
          'is-era-challenge',
          'is-challenge-answered',
          'is-challenge-finished'
        );
        if (vf.dataset) delete vf.dataset.eraShift;
      }
      const scrubberDock = this._id('scrubber-dock');
      if (scrubberDock) scrubberDock.classList.remove('is-era-hidden');
      for (const hid of ['era-quiz-dock', 'challenge-era-hint-row', 'challenge-era-recap']) {
        const el = this._id(hid);
        if (el) el.classList.add('is-hidden');
      }
      const recapEl = this._id('challenge-era-recap');
      if (recapEl) recapEl.innerHTML = '';
      this._syncChallengeScrubberState(false);
      const sb = this._id('map-search-box');
      if (sb) sb.classList.remove('is-hidden');
      if (typeof this._syncChallengeTriggerUi === 'function') {
        this._syncChallengeTriggerUi();
      }
      this.svg.classList.remove('is-crosshair');
      const chkSettle = this._id('chk-settlements');
      this.grpSettlements.classList.toggle('is-hidden', Boolean(chkSettle && !chkSettle.checked));
      const chkMilestones = this._id('chk-milestones');
      if (this.grpMilestones) {
        this.grpMilestones.classList.toggle(
          'is-hidden',
          Boolean(chkMilestones && !chkMilestones.checked)
        );
      }
      if (!keepPaneState) {
        this._syncImmersivePaneState();
      } else {
        this._syncMobileOverlayState();
      }
      // keepPaneState marks a hand-off to another view (person, place, route);
      // only a plain exit returns the player to the pre-quiz year and camera.
      const back = this._preChallengeView;
      this._preChallengeView = null;
      this._invalidateTypographyLayout();
      if (back && !keepPaneState) {
        this.jumpToYear(back.year);
        this._animateCameraTo(back.camera);
      }
      this._rescaleSvgTypography();
      this._syncDocumentSeoMeta();
    }

    _renderChallengeQuestionText() {
      const q = this.challenge;
      if (!q || q.index >= q.deck.length) return;
      const cur = q.deck[q.index];
      this._syncChallengeModeVisuals();
      this._id('challenge-step').textContent =
        this.locale === 'en'
          ? `Q ${q.index + 1} / ${q.deck.length}`
          : this._zh(`第 ${q.index + 1} / ${q.deck.length} 题`);
      this._id('challenge-points').textContent = `${this.uiStr('quiz_score', '得分')} ${q.score}`;

      const displayAncientZh = this._stripPromptParenthetical(cur.settlement.ancient);
      const rawAncientEn = cur.settlement.ancientEn
        ? cur.settlement.ancientEn
        : cur.dynasty.key === 'roc' || cur.dynasty.key === 'prc'
          ? this.trModernCity(cur.settlement.ancient)
          : this.trTerm(cur.settlement.ancient);
      const displayAncientEn = this._stripPromptParenthetical(rawAncientEn);
      const displayTarget = this.locale === 'en' ? displayAncientEn : displayAncientZh;

      const rawBaseClue = cur.settlement.isPass
        ? this.locale === 'en'
          ? cur.settlement.remarkEn || cur.settlement.remark
          : cur.settlement.remark
        : cur.settlement.remark
          ? this.trTerm(cur.settlement.remark)
          : cur.settlement.isCapital
            ? this.locale === 'en'
              ? 'Imperial / Dynastic Capital'
              : '当朝都城'
            : this.locale === 'en'
              ? 'Strategic Prefecture & Hub'
              : '当朝重镇州府';
      let baseClue = this._sanitizeChallengeClue(rawBaseClue, cur.settlement, displayTarget);

      const placeEvents = this._collectPlaceEventsForDynasty(
        cur.dynasty,
        cur.settlement.coord[0],
        cur.settlement.coord[1],
        { s: cur.settlement, km: 0 }
      );
      const hasClueOverlap = (a, b) => {
        const na = String(a || '').replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '').toLowerCase();
        const nb = String(b || '').replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '').toLowerCase();
        if (!na || !nb) return false;
        if (na.includes(nb) || nb.includes(na)) return true;
        const win = this.locale === 'en' ? 18 : 5;
        if (na.length < win || nb.length < win) return false;
        for (let i = 0; i <= na.length - win; i++) {
          if (nb.includes(na.slice(i, i + win))) return true;
        }
        return false;
      };
      let extraEventStr = '';
      if (placeEvents.length && !cur.settlement.isPass) {
        let chosenEv = null;
        let firstClean = null;
        for (const ev of placeEvents) {
          const yrLbl =
            this.locale === 'en'
              ? this.formatYear(ev.year)
              : `${ev.year <= 0 ? '前' + -ev.year : ev.year}年`;
          const cleanEv = this._sanitizeChallengeClue(ev.text, cur.settlement, displayTarget);
          if (!firstClean) firstClean = { yrLbl, cleanEv };
          if (!hasClueOverlap(baseClue, cleanEv)) {
            chosenEv = { yrLbl, cleanEv };
            break;
          }
        }
        // "523年：六镇之乱：…" / "1077年：苏轼：…" read badly; fall back to " · " when the
        // event text already has its own colon.
        const sepFor = (txt) => {
          const colon = this.locale === 'en' ? ': ' : '：';
          return txt.includes(colon.trim()) ? ' · ' : colon;
        };
        if (chosenEv) {
          extraEventStr = ` · ${chosenEv.yrLbl}${sepFor(chosenEv.cleanEv)}${chosenEv.cleanEv}`;
        } else if (
          firstClean &&
          !baseClue.includes('；') &&
          firstClean.cleanEv.length > baseClue.length
        ) {
          baseClue = `${firstClean.yrLbl}${sepFor(firstClean.cleanEv)}${firstClean.cleanEv}`;
        }
      }

      const clueTag = cur.settlement.isPass
        ? this.locale === 'en'
          ? 'Strategic Pass'
          : '雄关形胜'
        : this.locale === 'en'
          ? 'Historical Clue'
          : '当朝掌故';
      const useTapVerb =
        typeof this._isMobileViewport === 'function' && this._isMobileViewport();
      const actionVerb = useTapVerb ? 'Tap on the map to pinpoint' : 'Click on the map to pinpoint';
      const promptHtml = cur.settlement.isPass
        ? this.locale === 'en'
          ? `${actionVerb} <b>${this.dynastyName(cur.dynasty)}</b>’s strategic pass <b>“${escHtml(displayAncientEn)}”</b>`
          : `请在舆图上标定 <b>【${this.dynastyName(cur.dynasty)}】</b> 时期的天下名关 <b>「${escHtml(displayAncientZh)}」</b>`
        : this.locale === 'en'
          ? `${actionVerb} <b>${this.dynastyName(cur.dynasty)}</b>’s <b>“${escHtml(displayAncientEn)}”</b>`
          : `请在舆图上标定 <b>【${this.dynastyName(cur.dynasty)}】</b> 时期的 <b>「${escHtml(displayAncientZh)}」</b>`;

      this._id('challenge-question').innerHTML =
        `<div>${promptHtml}</div>` +
        `<div class="challenge-clue-box"><span class="clue-tag">${clueTag}</span><span>${escHtml(baseClue + extraEventStr)}</span></div>`;
      if (this.locale === 'zh-tw') this._applyZhHantDom(this._id('challenge-card'));
      this._syncChallengeMobileDock();
    }

    _syncChallengeMobileDock() {
      const dock = this._id('challenge-mobile-dock');
      const hint = this._id('challenge-mobile-hint');
      const cta = this._id('act-quiz-mobile-cta');
      const finishRow = this._id('challenge-mobile-finish-actions');
      if (!dock) return;
      const q = this.challenge;
      if (!q || (q.variant === 'era' && !q.finished)) {
        dock.classList.add('is-hidden');
        if (hint) hint.classList.add('is-hidden');
        if (cta) cta.classList.add('is-hidden');
        if (finishRow) finishRow.classList.add('is-hidden');
        return;
      }
      dock.classList.remove('is-hidden');
      if (q.finished) {
        if (hint) hint.classList.add('is-hidden');
        if (cta) cta.classList.add('is-hidden');
        if (finishRow) {
          finishRow.classList.remove('is-hidden');
          const againBtn = this._id('act-quiz-mobile-again');
          const shareMobBtn = this._id('act-quiz-mobile-share');
          if (againBtn) {
            againBtn.textContent = q.isDaily
              ? this.locale === 'en'
                ? 'Free Play'
                : this._zh('自由练习')
              : this.uiStr('quiz_again', '再来一局');
          }
          if (shareMobBtn) {
            shareMobBtn.textContent = this._quizPosterLoading
              ? this.uiStr('quiz_poster_loading', '绘图中…')
              : this.uiStr('quiz_share_btn', '生成战绩藏书票');
          }
          if (this.locale === 'zh-tw') this._applyZhHantDom(dock);
        }
        return;
      }
      if (finishRow) finishRow.classList.add('is-hidden');
      const isEn = this.locale === 'en';
      if (!q.answered && !q.pendingGuess) {
        if (hint) {
          hint.textContent = isEn
            ? 'Tap map to drop pin · Pinch to zoom'
            : this._zh('轻点地图标定位置 · 可双指缩放');
          hint.classList.remove('is-hidden', 'is-subtle');
        }
        if (cta) cta.classList.add('is-hidden');
        return;
      }
      if (!q.answered && q.pendingGuess) {
        if (hint) {
          hint.textContent = isEn ? 'Tap map again to adjust' : this._zh('可再点地图微调落点');
          hint.classList.remove('is-hidden');
          hint.classList.add('is-subtle');
        }
        if (cta) {
          cta.textContent = isEn ? 'Confirm Pin' : this._zh('确认标点');
          cta.classList.remove('is-hidden');
        }
        return;
      }
      if (hint) hint.classList.add('is-hidden');
      if (cta) {
        cta.textContent =
          q.index + 1 >= q.deck.length
            ? `${this.uiStr('quiz_see_result', '查看成绩')} ›`
            : isEn
              ? 'Next Question ›'
              : this._zh('下一题 ›');
        cta.classList.remove('is-hidden');
      }
    }

    presentChallengeRound() {
      const q = this.challenge;
      this.grpChallenge.innerHTML = '';
      q.answered = false;
      q.finished = false;
      q.pendingGuess = null;
      const vf = this._id('viewport-frame');
      if (vf) vf.classList.remove('is-challenge-answered', 'is-challenge-finished');
      if (this.hoverTip) {
        this.hoverTip.classList.add('is-hidden');
        this.hoverTip.classList.remove('is-interactive');
      }
      const defCam = this._getDefaultCamera();
      if (
        this.camera.w < defCam.w * 0.92 ||
        Math.hypot(this.camera.x - defCam.x, this.camera.y - defCam.y) > 40
      ) {
        this.resetCamera();
      }
      const cur = q.deck[q.index];
      let roundYear =
        cur.settlement.focusYear !== undefined ? cur.settlement.focusYear : cur.dynasty.focusYear;
      if (cur.settlement.appear !== undefined && roundYear < cur.settlement.appear) {
        roundYear = cur.settlement.appear;
      }
      // A place is off the map from its `vanish` year on; stay on its last year.
      if (cur.settlement.vanish !== undefined && roundYear >= cur.settlement.vanish) {
        roundYear = cur.settlement.vanish - 1;
      }
      this.jumpToYear(this._clampYearToDynasty(cur.dynasty, roundYear));
      this.grpSettlements.classList.add('is-hidden');
      if (this.grpMilestones) this.grpMilestones.classList.add('is-hidden');
      this._id('challenge-result').classList.add('is-hidden');
      this._id('act-next-round').classList.add('is-hidden');
      syncShareControls(this, false);
      this._renderChallengeQuestionText();
    }

    // The guess is a vermilion mark against the answer's ink circle, like a
    // teacher's red annotation beside the key. The anchor point stays visible.
    _drawQuizMark(svgX, svgY, confirmed) {
      const g = this._svgNode(
        'g',
        {
          class: `quiz-mark${confirmed ? ' is-confirmed' : ''}`,
          'data-x': svgX.toFixed(1),
          'data-y': svgY.toFixed(1),
        },
        this.grpChallenge
      );
      this._svgNode('circle', { class: 'quiz-dot', r: confirmed ? 4.2 : 5 }, g);
      return g;
    }

    // The action chip sits beside the guess where the eye and pointer already
    // are; the banner holds only the question and post-reveal verdict.
    _setQuizChip(label) {
      if (!this.grpChallenge || typeof this.grpChallenge.querySelector !== 'function') return;
      const mark = this.grpChallenge.querySelector('.quiz-mark');
      if (!mark) return;
      let chip = mark.querySelector('.quiz-chip');
      if (!chip) {
        chip = this._svgNode('g', { class: 'quiz-chip' }, mark);
        this._svgNode('rect', { class: 'quiz-chip-bg', y: -9.5, height: 19, rx: 9.5 }, chip);
        this._svgNode('text', { class: 'quiz-chip-text', y: 3.8 }, chip);
      }
      const text = chip.querySelector('text');
      text.textContent = this._mapText(this.locale === 'en' ? label : this._zh(label));
      const w =
        (typeof text.getComputedTextLength === 'function'
          ? text.getComputedTextLength()
          : text.textContent.length * 11) + 18;
      const q = this.challenge;
      const gx = Number(mark.getAttribute('data-x'));
      const gy = Number(mark.getAttribute('data-y'));
      const edgeSvg =
        this.camera && this.camera.w
          ? 68 * (this.camera.w / Math.max(320, (typeof window !== 'undefined' && window.innerWidth) || 1000))
          : 50;
      let toLeft = Boolean(this.camera && gx > this.camera.x + this.camera.w - edgeSvg);
      if (!toLeft && q && q.answered && q.deck[q.index]) {
        const [ax, ay] = this.projector.toScreen(...q.deck[q.index].settlement.coord);
        toLeft = Math.abs(ay - gy) < 18 && ax > gx - 12 && ax - gx < w + 20;
      }
      const x0 = toLeft ? -(w + 8) : 8;
      chip.querySelector('rect').setAttribute('x', x0.toFixed(1));
      chip.querySelector('rect').setAttribute('width', w.toFixed(1));
      text.setAttribute('x', (x0 + 9).toFixed(1));
    }

    _rescaleQuizChip(vw, s) {
      if (!this.grpChallenge || typeof this.grpChallenge.querySelector !== 'function') return;
      const chip = this.grpChallenge.querySelector('.quiz-chip');
      if (!chip) return;
      const r =
        (this.dragState && this.dragState.rect) ||
        (this.pinchState && this.pinchState.rect) ||
        this._cameraViewportRect ||
        (typeof this.svg.getBoundingClientRect === 'function' ? this.svg.getBoundingClientRect() : null);
      const rw = (r && r.width) || vw || 1000;
      const rh = (r && r.height) || rw * 0.7;
      const screenScale = Math.min(rw / this.camera.w, rh / this.camera.h);
      const k = 1 / Math.max(0.25, s * screenScale);
      chip.setAttribute('transform', `scale(${k.toFixed(3)})`);
    }

    _quizChipAt(clientX, clientY) {
      if (!this.grpChallenge || typeof this.grpChallenge.querySelector !== 'function') return false;
      const bg = this.grpChallenge.querySelector('.quiz-chip-bg');
      if (!bg || typeof bg.getBoundingClientRect !== 'function') return false;
      const r = bg.getBoundingClientRect();
      if (!r || r.width <= 0 || r.height <= 0) return false;
      const pad =
        typeof window !== 'undefined' && window.innerWidth > 0 && window.innerWidth <= 900 ? 10 : 4;
      return (
        clientX >= r.left - pad &&
        clientX <= r.right + pad &&
        clientY >= r.top - pad &&
        clientY <= r.bottom + pad
      );
    }

    _previewLocatePin(svgX, svgY) {
      const q = this.challenge;
      if (!q || q.answered) return;
      q.pendingGuess = [svgX, svgY];
      this.grpChallenge.innerHTML = '';
      this._drawQuizMark(svgX, svgY, false);
      this._setQuizChip(this.locale === 'en' ? 'Confirm ↵' : '确认 ↵');
      this._rescaleSvgTypography();
      if (this.locale === 'zh-tw') this._applyZhHantDom(this.grpChallenge);
      this._syncChallengeMobileDock();
    }

    _formatModernGuessAnchor(lng, lat, modernLoc) {
      if (!modernLoc || !modernLoc.modernTitle) return null;

      const rawTitle = modernLoc.modernTitle;
      if (!modernLoc.inModernChina) {
        const en = stripClean(this.trTerm(rawTitle));
        return {
          fullZh: rawTitle,
          cityOnlyZh: '',
          fullEn: en,
          cityOnlyEn: '',
          provZh: rawTitle,
          provEn: en,
          bestCityKm: Infinity,
        };
      }

      const provZh = rawTitle.replace(/(?:壮族|回族|维吾尔)?自治区$|省$|市$|特别行政区$/, '');
      const provEn = stripClean(this.trTerm(rawTitle));

      const prcDyn = (this.dynasties || []).find((d) => d && d.key === 'prc');
      const hasResolver = typeof this._resolveModernLocationAt === 'function';
      let bestCity = null;
      let bestKm = 160;
      for (const s of (prcDyn && prcDyn.settlements) || []) {
        if (!s || !Array.isArray(s.coord)) continue;
        const dKm = this.projector.greatCircleKm([lng, lat], s.coord);
        if (dKm >= bestKm) continue;
        if (hasResolver && this._resolveModernLocationAt(s.coord[0], s.coord[1]).modernTitle !== rawTitle) {
          continue;
        }
        bestKm = dKm;
        bestCity = s;
      }

      if (bestCity) {
        const cityZh = stripClean(bestCity.ancient);
        const cityEn = stripClean(bestCity.ancientEn || this.trModernCity(cityZh));
        if (cityZh === provZh) {
          return {
            fullZh: provZh,
            cityOnlyZh: '',
            fullEn: provEn,
            cityOnlyEn: '',
            provZh,
            provEn,
            bestCityKm: bestKm,
          };
        }
        if (bestKm <= 45) {
          return {
            fullZh: `${provZh}${cityZh}`,
            cityOnlyZh: cityZh,
            fullEn: `${cityEn}, ${provEn}`,
            cityOnlyEn: cityEn,
            provZh,
            provEn,
            bestCityKm: bestKm,
          };
        }
        return {
          fullZh: `${provZh}${cityZh}一带`,
          cityOnlyZh: `${cityZh}一带`,
          fullEn: `near ${cityEn}, ${provEn}`,
          cityOnlyEn: `near ${cityEn}`,
          provZh,
          provEn,
          bestCityKm: bestKm,
        };
      }

      const provObj = (this.provinces || []).find((p) => p && p.title === rawTitle);
      if (provObj && Array.isArray(provObj.rings)) {
        if (!provObj._bbox) {
          let minX = Infinity;
          let maxX = -Infinity;
          let minY = Infinity;
          let maxY = -Infinity;
          for (const poly of provObj.rings) {
            for (const ring of poly || []) {
              for (const pt of ring || []) {
                if (pt[0] < minX) minX = pt[0];
                if (pt[0] > maxX) maxX = pt[0];
                if (pt[1] < minY) minY = pt[1];
                if (pt[1] > maxY) maxY = pt[1];
              }
            }
          }
          provObj._bbox = [minX, maxX, minY, maxY];
        }
        const [minLng, maxLng, minLat, maxLat] = provObj._bbox;
        if (maxLng - minLng >= 5.5 || maxLat - minLat >= 4.5) {
          const fx = (lng - minLng) / Math.max(0.1, maxLng - minLng);
          const fy = (lat - minLat) / Math.max(0.1, maxLat - minLat);
          const ew = fx < 0.36 ? 'W' : fx > 0.64 ? 'E' : '';
          const ns = fy < 0.36 ? 'S' : fy > 0.64 ? 'N' : '';
          const DIR_MAP = {
            N: ['北部', 'northern'],
            S: ['南部', 'southern'],
            E: ['东部', 'eastern'],
            W: ['西部', 'western'],
            NE: ['东北部', 'northeastern'],
            NW: ['西北部', 'northwestern'],
            SE: ['东南部', 'southeastern'],
            SW: ['西南部', 'southwestern'],
            '': ['中部', 'central'],
          };
          const [dirZh, dirEn] = DIR_MAP[ns + ew];
          return {
            fullZh: `${provZh}${dirZh}`,
            cityOnlyZh: dirZh,
            fullEn: `${dirEn} ${provEn}`,
            cityOnlyEn: dirEn,
            provZh,
            provEn,
            isDir: true,
            bestCityKm: Infinity,
          };
        }
      }

      return {
        fullZh: provZh,
        cityOnlyZh: '',
        fullEn: provEn,
        cityOnlyEn: '',
        provZh,
        provEn,
        bestCityKm: Infinity,
      };
    }

    _describeLocateGuess(guessGeo, cur, answerKm) {
      if (!Array.isArray(guessGeo) || guessGeo.length < 2 || !cur || !cur.settlement) return null;
      if ((Number(answerKm) || 0) <= 30) return null;

      const [lng, lat] = guessGeo;
      const year = this.year;
      const dyn = cur.dynasty;
      const isEn = this.locale === 'en';
      const snap =
        this.lastRenderedSnap ||
        (this.snapshots && typeof this._resolveSnapKey === 'function'
          ? this.snapshots[this._resolveSnapKey(dyn, year)]
          : null);

      const ansCoord = cur.settlement.coord;
      const rawAnsAnc =
        typeof this._settlementAncient === 'function'
          ? this._settlementAncient(cur.settlement, year)
          : cur.settlement.ancient;
      const ansAncCore = stripClean(
        this.locale === 'zh-tw' && typeof this._toHans === 'function'
          ? this._toHans(rawAnsAnc)
          : rawAnsAnc
      );
      const isSameAsAnswer = (coord, ancName) => {
        if (ansCoord && this.projector.greatCircleKm(coord, ansCoord) < 25) return true;
        const normAnc = stripClean(
          this.locale === 'zh-tw' && typeof this._toHans === 'function'
            ? this._toHans(ancName)
            : ancName
        );
        return Boolean(normAnc && ansAncCore && normAnc === ansAncCore);
      };
      const isActiveAtYear = (item) =>
        (item.appear === undefined || year >= item.appear) &&
        (item.vanish === undefined || year < item.vanish);

      // Tier 1: Nearest active ancient settlement or strategic pass within 95 km
      let bestHit = null;
      let bestKm = 95;
      for (const s of (dyn && dyn.settlements) || []) {
        if (!s || !Array.isArray(s.coord) || !isActiveAtYear(s)) continue;
        const rawAnc =
          typeof this._settlementAncient === 'function' ? this._settlementAncient(s, year) : s.ancient;
        if (isSameAsAnswer(s.coord, rawAnc)) continue;
        const dKm = this.projector.greatCircleKm(guessGeo, s.coord);
        if (
          dKm <= 25 &&
          lng >= 118.5 &&
          lng <= 120.2 &&
          ((lat <= 32.24 && s.coord[1] >= 32.28) || (lat >= 32.28 && s.coord[1] <= 32.24))
        ) {
          continue;
        }
        if (dKm < bestKm) {
          bestKm = dKm;
          bestHit = { kind: 'settlement', item: s, rawAnc };
        }
      }
      for (const p of HistoricalAtlasController.STRATEGIC_PASSES || []) {
        if (!p || !Array.isArray(p.coord) || !isActiveAtYear(p)) continue;
        const loc = this._passLocation(p, year);
        const passNameZh = this._passName(p, year, 'zh');
        if (isSameAsAnswer(loc.coord, passNameZh)) continue;
        const dKm = this.projector.greatCircleKm(guessGeo, loc.coord);
        if (dKm < bestKm) {
          bestKm = dKm;
          bestHit = { kind: 'pass', item: p, rawAnc: passNameZh };
        }
      }

      // Resolve historical admin / polity & modern anchor for Tier-2 and arbitration
      const modernLoc =
        typeof this._resolveModernLocationAt === 'function'
          ? this._resolveModernLocationAt(lng, lat)
          : { modernTitle: '', inModernChina: false };
      const eraPlace =
        typeof this._resolveEraPlaceAt === 'function'
          ? this._resolveEraPlaceAt(lng, lat, dyn, snap, modernLoc, undefined, year)
          : null;
      const polity = eraPlace
        ? eraPlace.polity
        : snap && typeof this._polityAt === 'function'
          ? (this._polityAt(lng, lat, snap) || {}).title || null
          : null;
      const reg = (eraPlace && eraPlace.regionObjs && eraPlace.regionObjs[0]) || null;
      const pref = (eraPlace && eraPlace.prefObjs && eraPlace.prefObjs[0]) || null;
      const mod = this._formatModernGuessAnchor(lng, lat, modernLoc);

      const canUseTier1 =
        bestHit &&
        (bestKm <= 45 || (!pref && !(mod && mod.bestCityKm <= 45 && mod.bestCityKm + 15 < bestKm)));

      if (canUseTier1) {
        let ancZh = '';
        let ancEn = '';
        let modZh = '';
        let modEn = '';
        if (bestHit.kind === 'pass') {
          const p = bestHit.item;
          const loc = this._passLocation(p, year);
          ancZh = stripClean(bestHit.rawAnc);
          ancEn = stripClean(this._passName(p, year, 'en'));
          modZh = loc.modernZh || '';
          modEn = loc.modernEn || (modZh ? this.trModernCity(modZh) : '');
        } else {
          const s = bestHit.item;
          ancZh = stripClean(bestHit.rawAnc);
          const isModDyn = dyn && (dyn.key === 'roc' || dyn.key === 'prc');
          ancEn = stripClean(
            s.ancientEn || (isModDyn ? this.trModernCity(ancZh) : this.trTerm(ancZh))
          );
          modZh = s.modern || '';
          modEn = s.modernEn || (modZh ? this.trModernCity(modZh) : '');
        }
        modZh = modZh
          .replace(/（([^）]+)）|\(([^)]+)\)/g, '·$1$2')
          .replace(/·+/g, '·')
          .replace(/^·|·$/g, '');
        modEn = modEn
          .replace(/\s*\(([^)]+)\)/g, ', $1')
          .replace(/\s{2,}/g, ' ')
          .trim();
        if (isEn) {
          const sameEn =
            ancEn &&
            modEn &&
            ancEn.replace(/\s+/g, '').toLowerCase() === modEn.replace(/\s+/g, '').toLowerCase();
          return `${bestKm > 25 ? 'near ' : ''}${ancEn}${modEn && !sameEn ? ` (${modEn})` : ''}`;
        }
        return this._zh(
          `${bestKm > 25 ? '近' : ''}${ancZh}${modZh && modZh !== ancZh ? `（今${modZh}）` : ''}`
        );
      }

      // Suppress redundant self-echo when clicking near a bullseye target's own modern city
      if (
        (Number(answerKm) || 0) <= 80 &&
        !pref &&
        mod &&
        mod.cityOnlyZh &&
        !mod.isDir &&
        cur.settlement.modern &&
        String(cur.settlement.modern).includes(mod.cityOnlyZh.replace(/一带$/, ''))
      ) {
        return null;
      }

      // Tier 2: Historical admin (prefecture / circuit) or polity + fine-grained modern anchor
      const appendModernZh = (baseZh) => {
        if (!mod) return baseZh;
        if (baseZh.includes(mod.provZh)) {
          if (mod.isDir) {
            return baseZh === mod.provZh ? mod.fullZh : `${baseZh}（${mod.fullZh}）`;
          }
          return mod.cityOnlyZh ? `${baseZh}（今${mod.cityOnlyZh}）` : baseZh;
        }
        return `${baseZh}（今${mod.fullZh}）`;
      };
      const appendModernEn = (baseEn) => {
        if (!mod) return baseEn;
        const provRe = mod.provEn
          ? new RegExp(`\\b${mod.provEn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i')
          : null;
        if (provRe && provRe.test(baseEn)) {
          if (mod.isDir) {
            return baseEn.toLowerCase() === mod.provEn.toLowerCase()
              ? mod.fullEn
              : `${baseEn} (${mod.fullEn})`;
          }
          return mod.cityOnlyEn ? `${baseEn} (${mod.cityOnlyEn})` : baseEn;
        }
        return `${baseEn} (${mod.fullEn})`;
      };

      if (reg || pref) {
        if (isEn) {
          const admEn =
            reg && pref && reg.title !== pref.title
              ? `${stripClean(this.trTerm(reg.title))} · ${stripClean(this.trTerm(pref.title))}`
              : stripClean(this.trTerm((pref || reg).title));
          return appendModernEn(admEn);
        }
        const admZh =
          reg && pref && reg.title !== pref.title ? `${reg.title}·${pref.title}` : (pref || reg).title;
        return this._zh(appendModernZh(admZh));
      }
      if (polity) {
        if (isEn) {
          const polEn = stripClean(this.trTerm(polity));
          return appendModernEn(`${polEn} territory`);
        }
        return this._zh(appendModernZh(`${polity}境内`));
      }
      if (mod) {
        if (isEn) return `modern ${mod.fullEn}`;
        if (!modernLoc.inModernChina) return this._zh(`今${mod.fullZh}境内`);
        return this._zh(mod.fullZh === mod.provZh ? `今${mod.fullZh}境` : `今${mod.fullZh}`);
      }
      const isMaritime =
        (lng >= 117 && lat <= 41) ||
        (lng >= 106 && lat <= 22) ||
        lng >= 127 ||
        (lat <= 22 && lng <= 100);
      return isMaritime
        ? isEn
          ? 'Offshore'
          : this._zh('海域')
        : isEn
          ? 'Outside realms'
          : this._zh('境外');
    }

    _renderChallengeAnsweredVerdict() {
      const q = this.challenge;
      if (!q || !q.answered || q.index >= q.deck.length) return;
      const cur = q.deck[q.index];
      const km = q.lastKm || 0;
      const pts = q.lastPts || 0;
      const ansAncEn = cur.settlement.ancientEn
        ? cur.settlement.ancientEn
        : cur.dynasty.key === 'roc' || cur.dynasty.key === 'prc'
          ? this.trModernCity(cur.settlement.ancient)
          : this.trTerm(cur.settlement.ancient);
      const ansModEn = cur.settlement.modernEn || this.trModernCity(cur.settlement.modern);
      const aLabelText =
        this.locale === 'en'
          ? `${ansAncEn} (${ansModEn})`
          : `${cur.settlement.ancient}（今${cur.settlement.modern}）`;
      if (this.grpChallenge) {
        const textNode = this.grpChallenge.querySelector('text.answer-label');
        if (textNode) textNode.textContent = this._mapText(aLabelText);
      }
      this._id('challenge-points').textContent = `${this.uiStr('quiz_score', '得分')} ${q.score}`;
      const comment =
        pts === 20
          ? this.uiStr('verdict_100', '正中靶心！')
          : pts >= 16
            ? this.uiStr('verdict_80', '非常接近！')
            : pts >= 10
              ? this.uiStr('verdict_55', '方位基本正确。')
              : pts > 0
                ? this.uiStr('verdict_25', '稍有点远。')
                : this.uiStr('verdict_0', '偏离较远。');

      const mainVerdictHtml =
        this.locale === 'en'
          ? `${comment} Off by <b>${km} km</b> (+${pts} pts) · Answer: ${escHtml(ansAncEn)} (${escHtml(ansModEn)})`
          : `${comment} 偏差 <b>${km} 公里</b>（+${pts} 分）· 答案：${escHtml(cur.settlement.ancient)}（今${escHtml(cur.settlement.modern)}）`;
      const guessGeo = q.history && q.history[q.index] ? q.history[q.index].guess : null;
      const guessLabel = this._describeLocateGuess(guessGeo, cur, km);
      const guessPrefix = this.locale === 'en' ? 'Your pin: ' : this._zh('你的落点：');
      const guessHtml = guessLabel
        ? `<span class="challenge-guess-place"><span class="quiz-guess-dot" aria-hidden="true"></span><span>${guessPrefix}${escHtml(guessLabel)}</span></span>`
        : '';
      this._id('challenge-verdict').innerHTML =
        `<span class="challenge-verdict-main">${mainVerdictHtml}</span>${guessHtml}`;

      this._id('act-next-round').classList.add('is-hidden');
      this._setQuizChip(
        q.index + 1 >= q.deck.length
          ? `${this.uiStr('quiz_see_result', '查看成绩')} ›`
          : this.locale === 'en'
            ? 'Next ›'
            : '下一题 ›'
      );
      this._rescaleSvgTypography();
      this._id('challenge-result').classList.remove('is-hidden');
      if (this.locale === 'zh-tw') {
        this._applyZhHantDom(this._id('challenge-card'));
        this._applyZhHantDom(this.grpChallenge);
      }
      this._syncChallengeMobileDock();
    }

    _frameChallengeReveal(svgX, svgY, ax, ay) {
      const vf = this._id('viewport-frame');
      if (
        !vf ||
        typeof vf.getBoundingClientRect !== 'function' ||
        !this.svg ||
        typeof this.svg.getBoundingClientRect !== 'function' ||
        typeof this._animateCameraTo !== 'function'
      ) {
        return false;
      }
      const vfRect = vf.getBoundingClientRect();
      const svgRect =
        typeof this._getUnscaledSvgRect === 'function'
          ? this._getUnscaledSvgRect()
          : this.svg.getBoundingClientRect();
      if (!vfRect || !svgRect || vfRect.width < 120 || vfRect.height < 120 || svgRect.width < 80) {
        return false;
      }
      const cam = this._cameraTarget || this.camera;
      if (!cam || !cam.w || !cam.h) return false;
      const scale = Math.min(svgRect.width / cam.w, svgRect.height / cam.h);
      const padX = (svgRect.width - cam.w * scale) * 0.5;
      const padY = (svgRect.height - cam.h * scale) * 0.5;
      const toVf = (sx, sy) => [
        svgRect.left - vfRect.left + padX + (sx - cam.x) * scale,
        svgRect.top - vfRect.top + padY + (sy - cam.y) * scale,
      ];
      const [axSc, aySc] = toVf(ax, ay);
      const [gxSc, gySc] = toVf(svgX, svgY);

      const card = this._id('challenge-card');
      const cardVisible = Boolean(card && !card.classList.contains('is-hidden'));
      const cr = cardVisible && typeof card.getBoundingClientRect === 'function' ? card.getBoundingClientRect() : null;
      const isNarrow = typeof window !== 'undefined' && window.innerWidth > 0 && window.innerWidth <= 640;
      const dock = this._id('challenge-mobile-dock');
      const dr =
        dock && !dock.classList.contains('is-hidden') && typeof dock.getBoundingClientRect === 'function'
          ? dock.getBoundingClientRect()
          : null;
      const safeTop = isNarrow && cr ? Math.max(26, cr.bottom - vfRect.top + 28) : 26;
      const safeBottom = dr && dr.height > 0 ? Math.min(vfRect.height - 24, dr.top - vfRect.top - 22) : vfRect.height - 26;
      const safeLeft = 22;
      const safeRight = vfRect.width - 22;

      const hitsCard = (px, py) =>
        Boolean(
          cr &&
            px >= cr.left - vfRect.left - 18 &&
            px <= cr.right - vfRect.left + 24 &&
            py >= cr.top - vfRect.top - 14 &&
            py <= cr.bottom - vfRect.top + 22
        );
      const outOfSafeBox = (px, py) =>
        px < safeLeft || px > safeRight || py < safeTop || py > safeBottom || hitsCard(px, py);

      if (!outOfSafeBox(axSc, aySc) && !outOfSafeBox(gxSc, gySc)) return false;

      const minX = Math.min(svgX, ax) - 42;
      const maxX = Math.max(svgX, ax) + 64;
      const minY = Math.min(svgY, ay) - 34;
      const maxY = Math.max(svgY, ay) + 34;
      const defCam = this._getDefaultCamera();
      const ar = cam.h / cam.w;
      const availFracY = Math.max(0.35, (safeBottom - safeTop) / vfRect.height);
      const reqW = Math.max((maxX - minX) / 0.84, (maxY - minY) / (ar * availFracY * 0.86));
      const w = Math.max(Math.min(defCam.w, 260), Math.min(defCam.w * 1.15, reqW));
      const h = w * ar;
      const midFracY = Math.max(0.32, Math.min(0.66, ((safeTop + safeBottom) * 0.5) / vfRect.height));
      const cx = (minX + maxX) * 0.5;
      const cy = (minY + maxY) * 0.5;
      this._animateCameraTo({
        x: Math.max(-180, Math.min(1000 - w + 140, cx - w * 0.5)),
        y: Math.max(-150, Math.min(700 - h + 120, cy - h * midFracY)),
        w,
        h,
      });
      return true;
    }

    _evaluateLocateClick(svgX, svgY) {
      const q = this.challenge;
      if (!q || q.answered) return;
      q.answered = true;
      q.pendingGuess = null;
      this.grpChallenge.innerHTML = '';
      const vf = this._id('viewport-frame');
      if (vf) vf.classList.add('is-challenge-answered');
      const chkMilestones = this._id('chk-milestones');
      if (this.grpMilestones) {
        this.grpMilestones.classList.toggle(
          'is-hidden',
          Boolean(chkMilestones && !chkMilestones.checked)
        );
      }

      const cur = q.deck[q.index];
      const guessGeo = this.projector.toGeo(svgX, svgY);
      const km = Math.round(this.projector.greatCircleKm(guessGeo, cur.settlement.coord));
      const pts = scoreLocateKm(km);
      const hitRingKm = km <= 80 ? 80 : km <= 200 ? 200 : km <= 400 ? 400 : 0;
      q.score += pts;
      q.lastKm = km;
      q.lastPts = pts;
      if (!Array.isArray(q.history)) q.history = [];
      q.history[q.index] = {
        dynasty: cur.dynasty,
        settlement: cur.settlement,
        guess: guessGeo,
        km,
        pts,
      };
      if (q.isDaily && q.dailyDate) {
        this._saveDailyProgress('locate', q.dailyDate, {
          index: q.index + 1,
          score: q.score,
          history: q.history.map((e) => (e ? { guess: e.guess, km: e.km, pts: e.pts } : null)),
        });
      }

      const [ax, ay] = this.projector.toScreen(
        cur.settlement.coord[0],
        cur.settlement.coord[1]
      );
      // Rings mark the scoring tiers, so the reveal doubles as the rules. Radii
      // come from the projection on both axes so ring edges match the km scoring.
      const [lng0, lat0] = cur.settlement.coord;
      for (const [ringKm, ringPts] of QUIZ_SCORE_RINGS) {
        const [ex] = this.projector.toScreen(lng0 + ringKm / (111 * Math.cos(lat0 * DEG_TO_RAD)), lat0);
        const [, ny] = this.projector.toScreen(lng0, lat0 + ringKm / 111);
        const rx = Math.abs(ex - ax);
        const ry = Math.abs(ay - ny);
        this._svgNode(
          'ellipse',
          {
            class: `score-ring${ringKm === hitRingKm ? ' is-hit' : ''}`,
            cx: ax.toFixed(1),
            cy: ay.toFixed(1),
            rx: rx.toFixed(1),
            ry: ry.toFixed(1),
          },
          this.grpChallenge
        );
        // Labels sit on the upper-left of each ring, away from the answer label
        // on the right and the place names usually centred above the answer.
        const tag = this._svgNode(
          'g',
          {
            'data-x': (ax - rx * Math.SQRT1_2).toFixed(1),
            'data-y': (ay - ry * Math.SQRT1_2).toFixed(1),
          },
          this.grpChallenge
        );
        const tagText = this._svgNode('text', { class: 'score-ring-label', x: -2, y: -2 }, tag);
        tagText.textContent = `${ringKm} km · +${ringPts}`;
      }
      this._svgNode(
        'line',
        {
          class: 'error-line',
          x1: svgX.toFixed(1),
          y1: svgY.toFixed(1),
          x2: ax.toFixed(1),
          y2: ay.toFixed(1),
        },
        this.grpChallenge
      );

      const aPin = this._svgNode(
        'g',
        { 'data-x': ax.toFixed(1), 'data-y': ay.toFixed(1) },
        this.grpChallenge
      );
      this._svgNode('circle', { class: 'answer-ink', r: 7.5, transform: 'rotate(-35)' }, aPin);
      this._svgNode('circle', { class: 'answer-dot', r: 1.8 }, aPin);
      const aLabel = this._svgNode(
        'text',
        {
          class: 'answer-label',
          x: 11,
          y: 4,
          style: 'font-size:12px;font-weight:700;fill:#2b2118;filter:url(#label-halo)',
        },
        aPin
      );
      const ansAncEn = cur.settlement.ancientEn
        ? cur.settlement.ancientEn
        : cur.dynasty.key === 'roc' || cur.dynasty.key === 'prc'
          ? this.trModernCity(cur.settlement.ancient)
          : this.trTerm(cur.settlement.ancient);
      const ansModEn = cur.settlement.modernEn || this.trModernCity(cur.settlement.modern);
      aLabel.textContent = this._mapText(
        this.locale === 'en'
          ? `${ansAncEn} (${ansModEn})`
          : `${cur.settlement.ancient}（今${cur.settlement.modern}）`
      );

      this._drawQuizMark(svgX, svgY, true);
      this._rescaleSvgTypography();
      this._renderChallengeAnsweredVerdict();
      this._frameChallengeReveal(svgX, svgY, ax, ay);
    }

    _formatChallengeFinishSummary() {
      const q = this.challenge;
      const hist =
        q && Array.isArray(q.history)
          ? q.history.filter((e) => e && e.settlement)
          : [];
      if (!hist.length) {
        return this.uiStr('quiz_again_msg', '可再战一局，或关闭回到自由浏览。');
      }
      const avgKm = Math.round(
        hist.reduce((acc, e) => acc + (Number(e.km) || 0), 0) / hist.length
      );
      const best = hist.reduce(
        (a, b) => ((Number(b.km) || 0) < (Number(a.km) || 0) ? b : a),
        hist[0]
      );
      const bestKm = Math.round(Number(best.km) || 0);
      const d = best.dynasty || {};
      const s = best.settlement || {};
      if (this.locale === 'en') {
        const enDyn =
          this.enLocale && this.enLocale.dynasties && this.enLocale.dynasties[d.key];
        const dynLbl = (enDyn && (enDyn.short || enDyn.name)) || d.title || '';
        const rawAnc = s.ancientEn
          ? s.ancientEn
          : d.key === 'roc' || d.key === 'prc'
            ? this.trModernCity(s.ancient)
            : this.trTerm(s.ancient);
        const ancLbl =
          typeof this._stripPromptParenthetical === 'function'
            ? this._stripPromptParenthetical(rawAnc)
            : String(rawAnc || '').replace(/\s*\([^)]*\)/g, '').trim();
        const tag = bestKm <= 50 ? 'Pinpoint' : 'Best';
        return `Mean error ${avgKm} km · ${tag} ${dynLbl} · ${ancLbl} ${bestKm} km — Scorecard poster ready.`;
      }
      const dynZh = d.badge || d.title || '';
      const ancZh =
        typeof this._stripPromptParenthetical === 'function'
          ? this._stripPromptParenthetical(s.ancient || '')
          : String(s.ancient || '').replace(/（[^）]*）|\([^)]*\)/g, '').trim();
      const tagZh = bestKm <= 50 ? '一针定城' : '最佳';
      return this._zh(
        `均差 ${avgKm} km · ${tagZh} ${dynZh}·${ancZh} ${bestKm} km —— 已备好你的落针轨迹藏书票`
      );
    }

    _finalizeChallengeFinish({
      variant,
      dailySummary,
      renderQuestion,
      againMsg,
      onAgain,
      afterVerdict = null,
      showShareActions = false,
      subtleNext = false,
    }) {
      const q = this.challenge;
      const total = q.deck.length * QUIZ_ROUND_MAX;
      const rank = this._getQuizRankTitle(variant, q.score);

      if (q.isDaily && q.dailyDate && !q._dailyRecorded) {
        if (this._readDailyRecord(variant, q.dailyDate)) {
          q.isDaily = false;
          q.dailyDate = '';
        } else {
          this._recordDailyFinish(variant, q.dailyDate, dailySummary);
          q._dailyRecorded = true;
        }
      }

      this._syncChallengeModeVisuals();
      this._id('challenge-step').textContent =
        this.locale === 'en' ? 'Complete' : this._zh('已完赛');
      this._id('challenge-points').textContent = `${this.uiStr('quiz_score', '得分')} ${q.score}`;
      this._id('challenge-question').innerHTML = renderQuestion(q, rank, total);
      const resultEl = this._id('challenge-result');
      if (resultEl && resultEl.classList) resultEl.classList.remove('is-hidden');
      this._id('challenge-verdict').innerHTML =
        `<span class="challenge-finish-verdict"><span>${escHtml(againMsg)}</span></span>`;
      if (typeof afterVerdict === 'function') afterVerdict();

      const copyBtn = this._id('act-copy-quiz-text');
      if (copyBtn) {
        copyBtn.textContent = this.locale === 'en' ? 'Copy Score' : this._zh('复制战绩');
        if (showShareActions) copyBtn.classList.remove('is-hidden');
        copyBtn.onclick = () => this._copyQuizShareText(copyBtn);
      }
      const shareBtn = this._id('act-share-quiz');
      if (shareBtn) {
        shareBtn.textContent = this.uiStr('quiz_share_btn', '生成战绩藏书票');
        if (showShareActions) shareBtn.classList.remove('is-hidden');
        shareBtn.onclick = () => this._openQuizPoster();
      }
      const nextBtn = this._id('act-next-round');
      if (nextBtn) {
        nextBtn.classList.remove('is-hidden');
        if (subtleNext) {
          nextBtn.classList.add('subtle');
          nextBtn.classList.remove('accent');
        }
        nextBtn.textContent = q.isDaily
          ? this.locale === 'en'
            ? 'Free Play'
            : this._zh('自由练习')
          : this.uiStr('quiz_again', '再来一局');
        nextBtn.onclick = () => {
          nextBtn.onclick = null;
          onAgain();
        };
      }
      if (!showShareActions) syncShareControls(this, true);
      this._syncChallengeMobileDock();
      if (this.locale === 'zh-tw') this._applyZhHantDom(this._id('challenge-card'));
      if (
        typeof window !== 'undefined' &&
        window.JiangshanQuizPoster &&
        typeof window.JiangshanQuizPoster.refreshIfOpen === 'function'
      ) {
        window.JiangshanQuizPoster.refreshIfOpen(this);
      }
    }

    _finishChallenge() {
      const q = this.challenge;
      q.finished = true;
      const vf = this._id('viewport-frame');
      if (vf) vf.classList.add('is-challenge-finished');
      this.grpChallenge.innerHTML = '';

      const hist = Array.isArray(q.history) ? q.history.filter((e) => e && e.settlement) : [];
      const avgKm = hist.length
        ? Math.round(hist.reduce((acc, e) => acc + (Number(e.km) || 0), 0) / hist.length)
        : 0;
      this._finalizeChallengeFinish({
        variant: 'locate',
        dailySummary: {
          score: q.score,
          avgKm,
          pts: hist.map((e) => e.pts),
        },
        renderQuestion: (cur, rank, total) =>
          cur.isDaily
            ? this.locale === 'en'
              ? `Daily complete! Total score <b>${cur.score} / ${total}</b> — Rank: <b>${escHtml(rank)}</b>`
              : `今日同卷完赛！总分 <b>${cur.score} / ${total}</b> —— 封号：<b>「${escHtml(rank)}」</b>`
            : this.locale === 'en'
              ? `Free play complete! Total score <b>${cur.score} / ${total}</b> — Rank: <b>${escHtml(rank)}</b>`
              : `自由练习结束！总分 <b>${cur.score} / ${total}</b> —— 封号：<b>「${escHtml(rank)}」</b>`,
        againMsg: this._formatChallengeFinishSummary(),
        onAgain: () => this.startChallenge({ freePractice: true }),
      });
    }

    _openQuizPoster() {
      if (this._quizPosterLoading) return Promise.resolve(null);
      this._quizPosterLoading = true;
      const shareBtn = this._id('act-share-quiz');
      const shareMobBtn = this._id('act-quiz-mobile-share');
      const setShareLabel = () => {
        const label = this._quizPosterLoading
          ? this.uiStr('quiz_poster_loading', '绘图中…')
          : this.uiStr('quiz_share_btn', '生成战绩藏书票');
        if (shareBtn) shareBtn.textContent = label;
        if (shareMobBtn) shareMobBtn.textContent = label;
      };
      setShareLabel();

      let readyPromise;
      if (typeof window !== 'undefined' && window.JiangshanQuizPoster) {
        readyPromise = Promise.resolve(true);
      } else {
        if (!this._quizPosterPromise && typeof this._loadScriptOnce === 'function') {
          this._quizPosterPromise = this._loadScriptOnce(
            this._lazyAssetUrl('js/quiz_poster.js', 'vQuizPoster')
          ).then(() => {
            if (typeof window !== 'undefined' && window.JiangshanQuizPoster) return true;
            this._quizPosterPromise = null;
            return false;
          });
        }
        readyPromise = this._quizPosterPromise || Promise.resolve(false);
      }

      return readyPromise
        .then((ok) => {
          if (
            !ok ||
            !this.challenge ||
            !this.challenge.finished ||
            typeof window === 'undefined' ||
            !window.JiangshanQuizPoster
          ) {
            return null;
          }
          return window.JiangshanQuizPoster.open(this);
        })
        .catch(() => null)
        .finally(() => {
          this._quizPosterLoading = false;
          if (this.challenge && this.challenge.finished) setShareLabel();
        });
    }
  }

  function install(Ctrl) {
    HistoricalAtlasController = Ctrl;
    escHtml = Ctrl._escHtml;
    Ctrl._extendPrototype(AtlasQuizMixin);
  }

  if (typeof window === 'undefined') return;
  const readyCtrl = window.HistoricalAtlasController;
  if (readyCtrl && typeof readyCtrl._extendPrototype === 'function') {
    install(readyCtrl);
  } else {
    (window.__ATLAS_MIXINS = window.__ATLAS_MIXINS || []).push(install);
  }
})();
