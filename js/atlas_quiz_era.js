/**
 * Era Guess Quiz Module (看图断代 · 舆图断年)
 * Attaches blind-map era deck building, 17-dynasty piecewise ruler, paid historical
 * clue sanitization, interval-tolerant scoring, and reveal/recap UI onto
 * HistoricalAtlasController.prototype.
 */
(function () {
  'use strict';

  let HistoricalAtlasController = null;
  let escHtml = null;

  const ERA_MIN_YEAR = -403;
  const ERA_MAX_YEAR = 1949;
  const ERA_HINT_PENALTY = 5;
  const ERA_ROUND_MAX = 20;
  const ERA_DEFAULT_GUESS = 600;
  const ERA_NUDGE_HOLD_DELAY_MS = 350;
  const ERA_NUDGE_REPEAT_MS = 85;
  const ERA_PULL_HINT_STORAGE_KEY = 'jiangshan_seen_era_pull_hint';
  const ERA_BLIND_PALETTE_RGB = [
    [193, 99, 76],
    [75, 139, 107],
    [79, 114, 153],
    [196, 138, 58],
    [136, 99, 143],
    [63, 138, 142],
  ];

  function pickBlindShift(dynastyTint, neighborCount) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(dynastyTint || '').trim());
    const shifts = [0, 1, 2, 3, 4, 5];
    let pool = shifts;
    if (m) {
      const hex = parseInt(m[1], 16);
      const tr = (hex >> 16) & 255;
      const tg = (hex >> 8) & 255;
      const tb = hex & 255;
      const far = shifts.filter((s) => {
        const [r, g, b] = ERA_BLIND_PALETTE_RGB[(neighborCount + s) % 6];
        return Math.hypot(r - tr, g - tg, b - tb) >= 105;
      });
      if (far.length) pool = far;
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  // Five chronological buckets spanning all 17 pre-PRC dynasties so every 5-round
  // game covers the full 2,400-year historical arc without repeating a dynasty.
  const ERA_BUCKETS = [
    ['zhanguo', 'qin', 'xihan', 'donghan'],
    ['sanguo', 'xijin', 'dongjin', 'nanbei'],
    ['sui', 'tang', 'wudai'],
    ['beisong', 'nansong', 'yuan'],
    ['ming', 'qing', 'roc'],
  ];

  // Compact tick labels for narrow mobile screens (<= 640px) across all 17 bands.
  const MOBILE_BAND_LABELS = {
    zhanguo: '战',
    qin: '秦',
    xihan: '西汉',
    donghan: '东汉',
    sanguo: '三国',
    xijin: '西晋',
    dongjin: '东晋',
    nanbei: '南北',
    sui: '隋',
    tang: '唐',
    wudai: '五代',
    beisong: '北宋',
    nansong: '南宋',
    yuan: '元',
    ming: '明',
    qing: '清',
    roc: '民',
  };

  const EN_BAND_SHORT_MOBILE = {
    zhanguo: 'WSt',
    qin: 'Qin',
    xihan: 'W.Han',
    donghan: 'E.Han',
    sanguo: '3K',
    xijin: 'WJ',
    dongjin: 'EJ',
    nanbei: 'N&S',
    sui: 'Sui',
    tang: 'Tang',
    wudai: '5D',
    beisong: 'NS',
    nansong: 'SS',
    yuan: 'YN',
    ming: 'Ming',
    qing: 'Qing',
    roc: 'RC',
  };

  const EN_BAND_SHORT = {
    zhanguo: 'W.St',
    qin: 'Qin',
    xihan: 'W.Han',
    donghan: 'E.Han',
    sanguo: '3K',
    xijin: 'W.Jin',
    dongjin: 'E.Jin',
    nanbei: 'N&S',
    sui: 'Sui',
    tang: 'Tang',
    wudai: '5Dyn',
    beisong: 'N.Song',
    nansong: 'S.Song',
    yuan: 'Yuan',
    ming: 'Ming',
    qing: 'Qing',
    roc: 'ROC',
  };

  const EN_MOBILE_BUBBLE_NAME = {
    zhanguo: 'Warring States',
    qin: 'Qin',
    xihan: 'W. Han',
    donghan: 'E. Han',
    sanguo: 'Three Kingdoms',
    xijin: 'W. Jin',
    dongjin: 'E. Jin',
    nanbei: 'N. & S. Dyn.',
    sui: 'Sui',
    tang: 'Tang',
    wudai: 'Five Dynasties',
    beisong: 'N. Song',
    nansong: 'S. Song',
    yuan: 'Yuan',
    ming: 'Ming',
    qing: 'Qing',
    roc: 'ROC',
  };

  const ROUND_DYN_ZH_TOKENS = {
    zhanguo: ['战国'],
    qin: ['秦朝'],
    xihan: ['西汉', '新莽'],
    donghan: ['东汉'],
    sanguo: ['三国'],
    xijin: ['西晋'],
    dongjin: ['东晋'],
    nanbei: ['南北朝', '南朝', '北朝'],
    sui: ['隋朝'],
    tang: ['唐朝'],
    wudai: ['五代十国', '五代'],
    beisong: ['北宋'],
    nansong: ['南宋'],
    yuan: ['元朝'],
    ming: ['明朝'],
    qing: ['清朝'],
    roc: ['中华民国', '民国'],
  };

  function escapeRegExp(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function scoreEraGuess(guessYear, startYear, endYear, hintUsed) {
    const g = Math.round(Number(guessYear) || 0);
    const s = Math.round(Number(startYear) || 0);
    const e = Math.round(Number(endYear) || s);
    const lo = Math.min(s, e);
    const hi = Math.max(s, e);
    const errYears = g < lo ? lo - g : g > hi ? g - hi : 0;
    const dir = g < lo ? -1 : g > hi ? 1 : 0;

    let basePts = 0;
    if (errYears === 0) basePts = 20;
    else if (errYears <= 15) basePts = Math.round(20 - (errYears / 15) * 3);
    else if (errYears <= 50) basePts = Math.round(17 - ((errYears - 15) / 35) * 5);
    else if (errYears <= 120) basePts = Math.round(12 - ((errYears - 50) / 70) * 6);
    else if (errYears < 250) basePts = Math.round(6 * (1 - (errYears - 120) / 130));

    const pts = hintUsed ? Math.max(0, basePts - ERA_HINT_PENALTY) : basePts;
    return { errYears, dir, basePts, pts };
  }

  function shuffleInPlace(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function formatYearShort(ctrl, y) {
    const n = Math.round(y);
    if (ctrl.locale === 'en') {
      return n <= 0 ? `${-n || 1} BCE` : `${n} CE`;
    }
    return n <= 0 ? `前${-n || 1}年` : `${n}年`;
  }

  function formatSpanLabel(ctrl, startY, endY) {
    if (startY === endY) return formatYearShort(ctrl, startY);
    if (ctrl.locale === 'en') {
      const s = startY <= 0 ? `${-startY || 1} BCE` : `${startY}`;
      const e = endY <= 0 ? `${-endY || 1} BCE` : `${endY} CE`;
      return `${s}–${e}`;
    }
    const s = startY <= 0 ? `前${-startY || 1}` : `${startY}`;
    const e = endY <= 0 ? `前${-endY || 1}` : `${endY}`;
    return `${s}—${e}年`;
  }

  class AtlasEraQuizMixin {
    _scoreEraGuess(guessYear, startYear, endYear, hintUsed) {
      return scoreEraGuess(guessYear, startYear, endYear, hintUsed);
    }

    _getEraPhaseBounds(dynasty, phaseIdx) {
      const phases = (dynasty && dynasty.phases) || [];
      if (!phases.length) {
        return { startYear: dynasty.fromYear, endYear: dynasty.toYear };
      }
      const idx = Math.max(0, Math.min(phases.length - 1, phaseIdx));
      const startYear = idx === 0 ? dynasty.fromYear : phases[idx - 1].until;
      const rawEnd = idx === phases.length - 1 ? dynasty.toYear : phases[idx].until - 1;
      return {
        startYear,
        endYear: Math.max(startYear, rawEnd),
      };
    }

    _pickEraMilestone(dynasty, startYear, endYear) {
      const ms = (dynasty && dynasty.milestones) || [];
      const inRange = ms.filter((m) => m && m.year >= startYear && m.year <= endYear);
      const pool = inRange.length ? inRange : ms;
      if (!pool.length) return null;
      const mid = (startYear + endYear) * 0.5;
      return pool.reduce((best, cur) => {
        const bestScore = (best.site ? 1000 : 0) - Math.abs(best.year - mid);
        const curScore = (cur.site ? 1000 : 0) - Math.abs(cur.year - mid);
        return curScore > bestScore ? cur : best;
      }, pool[0]);
    }

    _buildEraChallengeDeck(preferCurrentDynasty = false) {
      const dynMap = new Map();
      for (const d of this.dynasties || []) {
        if (d && d.key && d.key !== 'prc') dynMap.set(d.key, d);
      }

      const buildItem = (dynasty, forcedPhaseIdx = -1) => {
        const phases = (dynasty && dynasty.phases) || [];
        if (!phases.length) return null;
        let phaseIdx = forcedPhaseIdx;
        if (phaseIdx < 0 || phaseIdx >= phases.length) {
          const candidates = [];
          for (let i = 0; i < phases.length; i++) {
            const { startYear, endYear } = this._getEraPhaseBounds(dynasty, i);
            const span = endYear - startYear + 1;
            const hasMs = (dynasty.milestones || []).some(
              (m) => m && m.year >= startYear && m.year <= endYear
            );
            if (!hasMs) continue;
            const weight = span >= 4 || i === 0 || phases[i].overview ? 3 : 1;
            for (let w = 0; w < weight; w++) candidates.push(i);
          }
          phaseIdx = candidates.length
            ? candidates[Math.floor(Math.random() * candidates.length)]
            : 0;
        }
        const phase = phases[phaseIdx];
        const { startYear, endYear } = this._getEraPhaseBounds(dynasty, phaseIdx);
        let focusYear = Math.round((startYear + endYear) * 0.5);
        if (focusYear === 0) focusYear = startYear < 0 ? -1 : 1;
        const milestone = this._pickEraMilestone(dynasty, startYear, endYear);
        return {
          dynasty,
          phaseIdx,
          phase,
          startYear,
          endYear,
          focusYear,
          milestone,
        };
      };

      const curDyn = this.dynasties && this.dynasties[this.dynastyIdx];
      const curBucketIdx =
        preferCurrentDynasty && curDyn && curDyn.key !== 'prc'
          ? ERA_BUCKETS.findIndex((b) => b.includes(curDyn.key))
          : -1;

      const picks = [];
      let pinnedItem = null;
      ERA_BUCKETS.forEach((bucket, bIdx) => {
        if (bIdx === curBucketIdx && curDyn) {
          const phases = curDyn.phases || [];
          let pIdx = phases.findIndex((ph) => this.year < ph.until);
          if (pIdx < 0) pIdx = Math.max(0, phases.length - 1);
          pinnedItem = buildItem(curDyn, pIdx);
          if (pinnedItem) return;
        }
        const avail = bucket.map((k) => dynMap.get(k)).filter(Boolean);
        const chosenDyn = avail[Math.floor(Math.random() * avail.length)];
        const item = buildItem(chosenDyn);
        if (item) picks.push(item);
      });

      shuffleInPlace(picks);
      if (pinnedItem) picks.unshift(pinnedItem);
      return picks.slice(0, 5);
    }

    _buildEraClueText(round) {
      if (!round || !round.dynasty) return '';
      const raw = round.milestone ? this.milestoneHeadline(round.dynasty, round.milestone) : '';
      let out = String(raw || '');
      const dynKey = round.dynasty.key || '';

      if (this.locale === 'en') {
        out = out
          .replace(/\([^)]*\b\d{1,4}\s*(?:BCE|CE|BC|AD)?[^)]*\)/gi, '')
          .replace(/\b\d{1,4}\s*(?:BCE|CE|BC|AD)\b/gi, '')
          .replace(
            /\b(?:in|around|by|from|since|until|after|before)\s+(?:1\d{3}|[2-9]\d{2})(?:\s*[\u2014–-]\s*(?:1\d{3}|[2-9]\d{2}))?\b(?![,\d])/gi,
            ''
          )
          .replace(
            /\s*[\u2014–-]\s*(?:1\d{3}|[2-9]\d{2})\b(?![,\d])/g,
            ''
          )
          .replace(
            /(?<![,\d])(?:1\d{3}|[2-9]\d{2})\b(?![,\d])(?!\s*(?:days?|years?|troops|soldiers|scrolls|ships|men|li|km|miles|families|households)\b)/gi,
            ''
          )
          .replace(/\bSeven Warring States\b/gi, 'Seven Powers')
          .replace(
            /\b(?:Warring States|Qin Dynasty|Western Han|Eastern Han|Three Kingdoms|Western Jin|Eastern Jin|Northern and Southern Dynasties|Sui Dynasty|Tang Dynasty|Five Dynasties|Northern Song|Southern Song|Yuan Dynasty|Ming Dynasty|Qing Dynasty|Republic of China)\b/gi,
            'the realm'
          )
          .replace(/\bthe\s+the\s+realm\b/gi, 'the realm')
          .replace(/\s*[,;:\u2014–-]\s*$/, '')
          .replace(/^\s*[,;:\u2014–-]\s*/, '')
          .replace(/\s{2,}/g, ' ')
          .trim();
        if (out.length < 18) {
          return 'Examine the territorial borders, capital locations, and frontier layout.';
        }
        return out;
      }

      const zhTokens = (ROUND_DYN_ZH_TOKENS[dynKey] || []).slice();
      out = out
        .replace(/（[^）]*\d+[^）]*）/g, '')
        .replace(/\([^)]*\d+[^)]*\)/g, '')
        .replace(/(?:公元前?|前)\s*\d{2,4}\s*年?(?:间|前后|底|初|春|夏|秋|冬|至)?/g, '')
        .replace(/(?<![\d万千百十])\d{3,4}\s*年(?:间|前后|底|初|春|夏|秋|冬|至)?/g, '')
        .replace(/(?:同年|次年|是年|上年|当年|历时|在位)[，、：:\s]*/g, '');

      for (const tok of zhTokens) {
        const re = escapeRegExp(tok);
        out = out
          .replace(new RegExp(`${re}朝政`, 'g'), '朝政')
          .replace(new RegExp(`建${re}`, 'g'), '建国')
          .replace(new RegExp(re, 'g'), '当朝');
      }

      out = out
        .replace(/当朝朝/g, '当朝')
        .replace(/[；;：:]\s*[；;：:]/g, '；')
        .replace(/^[，、；：:\s·]+|[，、；：:\s·]+$/g, '')
        .trim();

      if (out.length < 8) {
        return this._zh('可细察疆域分合、都城所在与边疆格局。');
      }
      return this._zh(out);
    }

    _getEraDockTier() {
      const vw =
        typeof window !== 'undefined' && window.innerWidth > 0 ? window.innerWidth : 1280;
      if (vw <= 640) return 0;
      if (vw <= 900) return 1;
      if (vw <= 1080) return 2;
      return 3;
    }

    _getEraScaleSegments(minWeightOverride) {
      const vw =
        typeof window !== 'undefined' && window.innerWidth > 0 ? window.innerWidth : 1280;
      const minW = minWeightOverride || (vw <= 640 ? 120 : vw <= 900 ? 96 : 84);
      const prePrc = (this.dynasties || []).filter((d) => d && d.key !== 'prc');
      const totalWeight = prePrc.reduce(
        (sum, d) => sum + Math.max(minW, (d.toYear || 0) - (d.fromYear || 0)),
        0
      );
      let acc = 0;
      return prePrc.map((d) => {
        const rawSpan = (d.toYear || 0) - (d.fromYear || 0);
        const w = Math.max(minW, rawSpan);
        const startPct = (acc / totalWeight) * 100;
        acc += w;
        const endPct = (acc / totalWeight) * 100;
        return {
          dynasty: d,
          fromYear: d.fromYear,
          toYear: d.toYear,
          isTight: rawSpan < 110,
          startPct,
          endPct,
        };
      });
    }

    _eraYearToPct(year) {
      const segs = this._getEraScaleSegments();
      if (!segs.length) return 0;
      const y = Math.max(ERA_MIN_YEAR, Math.min(ERA_MAX_YEAR, Number(year) || 0));
      for (const seg of segs) {
        if (y <= seg.toYear || seg === segs[segs.length - 1]) {
          const span = Math.max(1, seg.toYear - seg.fromYear);
          const frac = Math.max(0, Math.min(1, (y - seg.fromYear) / span));
          return seg.startPct + frac * (seg.endPct - seg.startPct);
        }
      }
      return 100;
    }

    _eraPctToYear(pct) {
      const segs = this._getEraScaleSegments();
      if (!segs.length) return ERA_DEFAULT_GUESS;
      const p = Math.max(0, Math.min(100, Number(pct) || 0));
      for (const seg of segs) {
        if (p <= seg.endPct || seg === segs[segs.length - 1]) {
          const spanPct = Math.max(1e-6, seg.endPct - seg.startPct);
          const frac = Math.max(0, Math.min(1, (p - seg.startPct) / spanPct));
          const raw = seg.fromYear + frac * (seg.toYear - seg.fromYear);
          let y = Math.round(raw);
          if (y === 0) y = raw < 0 ? -1 : 1;
          return Math.max(ERA_MIN_YEAR, Math.min(ERA_MAX_YEAR, y));
        }
      }
      return ERA_MAX_YEAR;
    }

    _eraDynastyAtYear(year) {
      const y = Math.max(ERA_MIN_YEAR, Math.min(ERA_MAX_YEAR, Math.round(Number(year) || 0)));
      const prePrc = (this.dynasties || []).filter((d) => d && d.key !== 'prc');
      for (let i = 0; i < prePrc.length; i++) {
        const d = prePrc[i];
        if (y < d.toYear || i === prePrc.length - 1) {
          if (y >= d.fromYear) return d;
        }
      }
      return prePrc[0] || null;
    }

    _clearEraNudgeHold() {
      if (this._eraNudgeDelayTimer) {
        clearTimeout(this._eraNudgeDelayTimer);
        this._eraNudgeDelayTimer = null;
      }
      if (this._eraNudgeRepeatTimer) {
        clearInterval(this._eraNudgeRepeatTimer);
        this._eraNudgeRepeatTimer = null;
      }
      if (
        this._eraNudgeActiveBtn &&
        this._eraNudgeActiveBtn.classList &&
        typeof this._eraNudgeActiveBtn.classList.remove === 'function'
      ) {
        this._eraNudgeActiveBtn.classList.remove('is-holding');
      }
      this._eraNudgeActiveBtn = null;
    }

    _hasSeenEraPullHint() {
      if (this._eraPullHintSeen !== undefined) return this._eraPullHintSeen;
      let seen = false;
      try {
        if (typeof localStorage !== 'undefined' && localStorage) {
          seen = localStorage.getItem(ERA_PULL_HINT_STORAGE_KEY) === '1';
        }
      } catch (_) {}
      this._eraPullHintSeen = seen;
      return seen;
    }

    _markEraPullHintSeen() {
      this._eraPullHintSeen = true;
      try {
        if (typeof localStorage !== 'undefined' && localStorage) {
          localStorage.setItem(ERA_PULL_HINT_STORAGE_KEY, '1');
        }
      } catch (_) {}
    }

    _shiftEraGuessYear(delta) {
      const q = this.challenge;
      if (!q || q.variant !== 'era' || q.answered || q.finished) return;
      let next = Math.round((q.guessYear || ERA_DEFAULT_GUESS) + delta);
      if (next === 0) next = delta >= 0 ? 1 : -1;
      q.guessYear = Math.max(ERA_MIN_YEAR, Math.min(ERA_MAX_YEAR, next));
      this._updateEraDockNeedleOnly();
    }

    _preloadEraRoundSnapshot(idx) {
      const q = this.challenge;
      if (!q || q.variant !== 'era' || !q.deck || idx < 0 || idx >= q.deck.length) return;
      const item = q.deck[idx];
      if (item && item.dynasty && typeof this._ensureDynastySnapshots === 'function') {
        this._ensureDynastySnapshots(item.dynasty.key, item.phase && item.phase.snap);
      }
    }

    startEraChallenge(opts = {}) {
      this._clearEraNudgeHold();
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
        vf.classList.add('has-active-challenge', 'is-era-challenge');
        vf.classList.remove('is-challenge-answered', 'is-challenge-finished');
      }
      const scrubberDock = this._id('scrubber-dock');
      if (scrubberDock) scrubberDock.classList.add('is-era-hidden');
      if (typeof this._syncChallengeScrubberState === 'function') {
        this._syncChallengeScrubberState(true);
      }

      if (!this.challenge) {
        this._preChallengeView = { year: this.year, camera: { ...this.camera } };
      }

      this.challenge = {
        variant: 'era',
        deck: this._buildEraChallengeDeck(Boolean(opts && opts.preferCurrentDynasty)),
        history: [],
        index: 0,
        score: 0,
        answered: false,
        finished: false,
        guessYear: ERA_DEFAULT_GUESS,
        hintUsed: false,
      };

      this._syncImmersivePaneState();
      this._id('challenge-card').classList.remove('is-hidden');
      if (typeof this._syncChallengeTriggerUi === 'function') {
        this._syncChallengeTriggerUi();
      }
      if (typeof this._syncQuizModeTabs === 'function') {
        this._syncQuizModeTabs();
      }

      this.svg.classList.remove('is-crosshair');
      this.grpSettlements.classList.remove('is-hidden');
      if (this.grpMilestones) this.grpMilestones.classList.add('is-hidden');

      const nextBtn = this._id('act-next-round');
      if (nextBtn) nextBtn.onclick = null;
      const mobileDock = this._id('challenge-mobile-dock');
      if (mobileDock) mobileDock.classList.add('is-hidden');

      const hintBtn = this._id('act-era-hint');
      if (hintBtn) {
        hintBtn.onclick = () => this._revealEraHint();
      }

      this.presentEraRound();
    }

    presentEraRound() {
      const q = this.challenge;
      if (!q || q.variant !== 'era' || q.index >= q.deck.length) return;
      q.answered = false;
      q.finished = false;
      q.hintUsed = false;
      q.guessYear = ERA_DEFAULT_GUESS;
      q.revealMapView = 'answer';

      this.grpChallenge.innerHTML = '';
      const vf = this._id('viewport-frame');
      if (vf) vf.classList.remove('is-challenge-answered', 'is-challenge-finished');
      if (this.hoverTip) {
        this.hoverTip.classList.add('is-hidden');
        this.hoverTip.classList.remove('is-interactive');
      }
      this._syncImmersivePaneState();

      const defCam = this._getDefaultCamera();
      if (
        this.camera.w < defCam.w * 0.92 ||
        Math.hypot(this.camera.x - defCam.x, this.camera.y - defCam.y) > 40
      ) {
        this.resetCamera();
      }

      const cur = q.deck[q.index];
      const targetYear = this._clampYearToDynasty(cur.dynasty, cur.focusYear);
      if (typeof this._ensureDynastySnapshots === 'function') {
        this._ensureDynastySnapshots(cur.dynasty.key, cur.phase && cur.phase.snap);
      }
      this.jumpToYear(targetYear);
      const snapKey =
        (cur.phase && cur.phase.snap) ||
        (typeof this._resolveSnapKey === 'function' ? this._resolveSnapKey(cur.dynasty, targetYear) : '');
      const snap = snapKey && this.snapshots ? this.snapshots[snapKey] : null;
      const neighborCount =
        snap && Array.isArray(snap.polities)
          ? snap.polities.filter((p) => p && p.role === 'neighbor').length
          : 0;
      if (vf && vf.dataset) {
        vf.dataset.eraShift = String(pickBlindShift(cur.dynasty && cur.dynasty.tint, neighborCount));
      }
      this._preloadEraRoundSnapshot(q.index + 1);

      this.grpSettlements.classList.remove('is-hidden');
      if (this.grpMilestones) this.grpMilestones.classList.add('is-hidden');
      this._id('challenge-verdict').innerHTML = '';
      this._id('challenge-result').classList.add('is-hidden');
      const nextBtn = this._id('act-next-round');
      if (nextBtn) {
        nextBtn.classList.add('is-hidden');
        nextBtn.onclick = null;
      }
      const shareBtn = this._id('act-share-quiz');
      if (shareBtn) {
        shareBtn.classList.add('is-hidden');
        shareBtn.onclick = null;
      }
      const recapEl = this._id('challenge-era-recap');
      if (recapEl) {
        recapEl.classList.add('is-hidden');
        recapEl.innerHTML = '';
      }
      const mobDock = this._id('challenge-mobile-dock');
      if (mobDock) mobDock.classList.add('is-hidden');

      this._renderEraQuestionCard();
      this._renderEraDock();
    }

    _renderEraQuestionCard() {
      const q = this.challenge;
      if (!q || q.variant !== 'era' || q.index >= q.deck.length) return;
      const isEn = this.locale === 'en';
      this._id('challenge-step').textContent = isEn
        ? `Q ${q.index + 1} / ${q.deck.length}`
        : `第 ${q.index + 1} / ${q.deck.length} 题`;
      this._id('challenge-points').textContent = `${this.uiStr('quiz_score', '得分')} ${q.score}`;

      const promptHtml = isEn
        ? 'Inspect borders &amp; settlements — <b>name the year</b>'
        : '观<b>疆域分合与无字城点</b>，断此图之年';
      this._id('challenge-question').innerHTML = `<div class="era-prompt-line">${promptHtml}</div>`;

      const hintRow = this._id('challenge-era-hint-row');
      const hintBtn = this._id('act-era-hint');
      const hintBox = this._id('challenge-era-hint-box');
      if (hintRow && hintBtn && hintBox) {
        if (q.answered) {
          hintRow.classList.add('is-hidden');
        } else {
          hintRow.classList.remove('is-hidden');
          hintBtn.disabled = Boolean(q.hintUsed);
          hintBtn.classList.toggle('is-hidden', Boolean(q.hintUsed));
          hintBtn.textContent = this.uiStr('era_hint_btn', '史事锦囊 · -5分');
          if (q.hintUsed) {
            const clue = this._buildEraClueText(q.deck[q.index]);
            const tagLbl = this.uiStr('era_hint_tag', '锦囊 -5');
            hintBox.innerHTML = `<span class="clue-tag">${escHtml(tagLbl)}</span><span>${escHtml(clue)}</span>`;
            hintBox.classList.remove('is-hidden');
          } else {
            hintBox.classList.add('is-hidden');
            hintBox.innerHTML = '';
          }
        }
      }
      if (this.locale === 'zh-tw') this._applyZhHantDom(this._id('challenge-card'));
    }

    _revealEraHint() {
      const q = this.challenge;
      if (!q || q.variant !== 'era' || q.answered || q.finished || q.hintUsed) return;
      q.hintUsed = true;
      this._renderEraQuestionCard();
    }

    _renderEraDock() {
      this._clearEraNudgeHold();
      const dock = this._id('era-quiz-dock');
      if (!dock) return;
      const q = this.challenge;
      if (!q || q.variant !== 'era' || q.finished) {
        dock.classList.add('is-hidden');
        return;
      }
      dock.classList.remove('is-hidden');

      const isEn = this.locale === 'en';
      const tier = this._getEraDockTier();
      const isNarrow = tier === 0;
      this._eraDockLastTier = tier;
      this._eraDockLastNarrow = isNarrow;
      const segs = this._getEraScaleSegments();
      const guessYear = q.guessYear != null ? q.guessYear : ERA_DEFAULT_GUESS;
      const guessDyn = this._eraDynastyAtYear(guessYear);
      const guessDynLbl = guessDyn
        ? isEn
          ? isNarrow
            ? EN_MOBILE_BUBBLE_NAME[guessDyn.key] || this.dynastyName(guessDyn)
            : this.dynastyName(guessDyn)
          : this._zh(this.dynastyBadge(guessDyn))
        : '';
      const guessPct = this._eraYearToPct(guessYear);

      const cur = q.deck[q.index];
      const answered = Boolean(q.answered);
      const last = answered && q.history ? q.history[q.index] : null;
      const ansStartPct = cur ? this._eraYearToPct(cur.startYear) : 0;
      const ansEndPct = cur ? this._eraYearToPct(cur.endYear) : 0;
      const spanLeft = Math.min(ansStartPct, ansEndPct);
      const spanWidth = Math.max(0.85, Math.abs(ansEndPct - ansStartPct));

      const guessDynTint = (guessDyn && guessDyn.tint) || '#8a7c6c';
      const guessYearLbl = isEn
        ? formatYearShort(this, guessYear)
        : this._zh(this.formatYear(guessYear));
      const bubbleText = guessDynLbl ? `${guessYearLbl} · ${guessDynLbl}` : guessYearLbl;
      const actualDynLbl =
        cur && cur.dynasty
          ? isEn
            ? this.dynastyName(cur.dynasty)
            : this._zh(this.dynastyBadge(cur.dynasty))
          : '';
      const spanMidPct = (ansStartPct + ansEndPct) * 0.5;

      const bandsHtml = segs
        .map((seg) => {
          const wPct = (seg.endPct - seg.startPct).toFixed(4);
          const lbl = isEn
            ? (isNarrow ? EN_BAND_SHORT_MOBILE[seg.dynasty.key] : EN_BAND_SHORT[seg.dynasty.key]) ||
              this.dynastyBadge(seg.dynasty)
            : isNarrow
              ? MOBILE_BAND_LABELS[seg.dynasty.key] || this.dynastyBadge(seg.dynasty)
              : this._zh(this.dynastyBadge(seg.dynasty));
          const active = guessDyn && guessDyn.key === seg.dynasty.key ? ' is-selected' : '';
          const actual =
            answered && cur && cur.dynasty && cur.dynasty.key === seg.dynasty.key
              ? ' is-actual'
              : '';
          const tight = seg.isTight ? ' is-tight' : '';
          const tint = escHtml(seg.dynasty.tint || '#8a7c6c');
          return `<span class="era-band${tight}${active}${actual}" style="width:${wPct}%;--band-tint:${tint}" data-dyn="${escHtml(seg.dynasty.key)}"><span class="era-band-lbl">${escHtml(lbl)}</span></span>`;
        })
        .join('');

      const tickYears =
        tier === 0
          ? [-403, 25, 581, 907, 1368, 1949]
          : tier === 1 || tier === 2
            ? [-403, 25, 220, 420, 581, 907, 1127, 1368, 1644, 1949]
            : [-403, -221, 25, 220, 317, 420, 581, 907, 1127, 1279, 1368, 1644, 1949];
      const ticksHtml = tickYears
        .map((ty, tIdx) => {
          const pct = this._eraYearToPct(ty).toFixed(3);
          const posCls = tIdx === 0 ? ' is-start' : tIdx === tickYears.length - 1 ? ' is-end' : '';
          const lbl =
            ty <= 0
              ? isEn
                ? `${-ty}B`
                : this._zh(`前${-ty}`)
              : isEn && ty === 1949
                ? '1949'
                : String(ty);
          return `<span class="era-tick${posCls}" style="left:${pct}%">${escHtml(lbl)}</span>`;
        })
        .join('');

      let revealOverlayHtml = '';
      if (answered && last) {
        let bridgeHtml = '';
        if (last.errYears > 0) {
          const targetPct = last.dir < 0 ? ansStartPct : ansEndPct;
          const bLeft = Math.min(guessPct, targetPct);
          const bW = Math.max(0.4, Math.abs(guessPct - targetPct));
          bridgeHtml = `<div class="era-error-bridge" style="left:${bLeft.toFixed(3)}%;width:${bW.toFixed(3)}%"></div>`;
        }
        revealOverlayHtml =
          `<div class="era-true-span" style="left:${spanLeft.toFixed(3)}%;width:${spanWidth.toFixed(3)}%"></div>` +
          bridgeHtml;
      }

      const actionLbl = answered
        ? q.index + 1 >= q.deck.length
          ? `${this.uiStr('quiz_see_result', '查看成绩')} ›`
          : isEn
            ? 'Next ›'
            : this._zh('下一题 ›')
        : this.uiStr('era_confirm_btn', '确认断年');

      const bubblePad = answered ? 124 : 96;
      const edgeThreshold = answered ? 16 : 12;
      const bubblePct = answered ? spanMidPct : guessPct;
      const edgeCls =
        bubblePct < edgeThreshold || bubblePct > 100 - edgeThreshold ? ' is-edge-clamped' : '';
      const floatBubbleHtml = answered
        ? `<div class="era-float-bubble is-revealed${edgeCls}" style="left:clamp(${bubblePad}px, ${spanMidPct.toFixed(3)}%, calc(100% - ${bubblePad}px))">${escHtml(
            isEn
              ? `Actual: ${formatSpanLabel(this, cur.startYear, cur.endYear)} · ${actualDynLbl}`
              : this._zh(`实为 ${formatSpanLabel(this, cur.startYear, cur.endYear)} · ${actualDynLbl}`)
          )}</div>`
        : `<div class="era-float-bubble${edgeCls}" style="left:clamp(${bubblePad}px, ${guessPct.toFixed(3)}%, calc(100% - ${bubblePad}px))">${escHtml(
            bubbleText
          )}</div>`;

      const rightControls = answered
        ? `<div class="era-guess-summary">` +
          `  <span class="era-summary-kicker">${escHtml(isEn ? 'Guess' : this._zh('断年'))}</span>` +
          `  <span class="era-year-val">${escHtml(guessYearLbl)}</span>` +
          `  <span class="era-dyn-pill" style="--band-tint:${escHtml(guessDynTint)}">${escHtml(guessDynLbl)}</span>` +
          `</div>`
        : `<div class="era-mobile-bubble"><span class="era-mob-main">${escHtml(bubbleText)}</span><span class="era-mob-prec is-hidden"></span></div>` +
          `<div class="era-nudge-group" role="group" aria-label="${escHtml(isEn ? 'Adjust year' : '微调年份')}">` +
          `<button type="button" class="era-nudge-btn" data-delta="-10" aria-label="-10">-10</button>` +
          (isNarrow
            ? ''
            : `<button type="button" class="era-nudge-btn" data-delta="-1" aria-label="-1">-1</button>` +
              `<button type="button" class="era-nudge-btn" data-delta="1" aria-label="+1">+1</button>`) +
          `<button type="button" class="era-nudge-btn" data-delta="10" aria-label="+10">+10</button>` +
          `</div>`;

      dock.innerHTML =
        (answered
          ? ''
          : `<div class="era-pull-hint is-hidden" aria-hidden="true">${escHtml(
              isEn ? 'Drag up for fine' : this._zh('上拉精调')
            )}</div>`) +
        `<div class="era-dock-scrubber">` +
        `  ${floatBubbleHtml}` +
        `  <div class="era-ruler-wrap${answered ? ' is-locked' : ''}" id="era-ruler-track" role="slider" tabindex="0" aria-valuemin="${ERA_MIN_YEAR}" aria-valuemax="${ERA_MAX_YEAR}" aria-valuenow="${guessYear}" aria-label="${escHtml(this.uiStr('era_ruler_aria', '历史断代年份尺'))}">` +
        `    <div class="era-bands-row">${bandsHtml}</div>` +
        `    ${revealOverlayHtml}` +
        `    <div class="era-guess-needle${answered ? ' is-locked' : ''}" style="left:${guessPct.toFixed(3)}%"></div>` +
        `  </div>` +
        `  <div class="era-ruler-ticks">${ticksHtml}</div>` +
        `</div>` +
        `<div class="era-dock-actions">` +
        `  ${rightControls}` +
        `  <button type="button" id="act-era-dock-submit" class="action-btn accent era-submit-btn">${escHtml(actionLbl)}</button>` +
        `</div>`;

      if (this.locale === 'zh-tw') this._applyZhHantDom(dock);

      if (typeof dock.querySelector === 'function') {
        const submitBtn = dock.querySelector('#act-era-dock-submit');
        if (submitBtn) {
          submitBtn.onclick = () => {
            if (!this.challenge || this.challenge.variant !== 'era') return;
            if (!this.challenge.answered) this._evaluateEraGuess();
            else {
              this.challenge.index++;
              if (this.challenge.index >= this.challenge.deck.length) {
                this._finishEraChallenge();
              } else {
                this.presentEraRound();
              }
            }
          };
        }

        if (typeof dock.querySelectorAll === 'function') {
          for (const btn of dock.querySelectorAll('.era-nudge-btn')) {
            const delta = Number(btn.dataset.delta || 0);
            let didRepeat = false;
            let suppressClickUntil = 0;
            btn.onclick = () => {
              if (didRepeat || (suppressClickUntil && Date.now() < suppressClickUntil)) {
                didRepeat = false;
                suppressClickUntil = 0;
                return;
              }
              this._shiftEraGuessYear(delta);
            };
            if (typeof btn.addEventListener === 'function') {
              btn.addEventListener('contextmenu', (e) => {
                if (e && e.cancelable && typeof e.preventDefault === 'function') {
                  e.preventDefault();
                }
              });
              btn.addEventListener('pointerdown', (e) => {
                const curQ = this.challenge;
                if (!curQ || curQ.variant !== 'era' || curQ.answered || curQ.finished) return;
                if (typeof e.button === 'number' && e.button !== 0) return;
                this._clearEraNudgeHold();
                didRepeat = false;
                suppressClickUntil = 0;
                if (typeof btn.setPointerCapture === 'function' && e.pointerId !== undefined) {
                  try {
                    btn.setPointerCapture(e.pointerId);
                  } catch (_) {}
                }
                this._eraNudgeActiveBtn = btn;
                this._eraNudgeDelayTimer = setTimeout(() => {
                  this._eraNudgeDelayTimer = null;
                  const activeQ = this.challenge;
                  if (
                    !activeQ ||
                    activeQ.variant !== 'era' ||
                    activeQ.answered ||
                    activeQ.finished
                  ) {
                    this._clearEraNudgeHold();
                    return;
                  }
                  didRepeat = true;
                  if (btn.classList && typeof btn.classList.add === 'function') {
                    btn.classList.add('is-holding');
                  }
                  this._shiftEraGuessYear(delta);
                  this._eraNudgeRepeatTimer = setInterval(() => {
                    const tickQ = this.challenge;
                    if (!tickQ || tickQ.variant !== 'era' || tickQ.answered || tickQ.finished) {
                      this._clearEraNudgeHold();
                      return;
                    }
                    this._shiftEraGuessYear(delta);
                  }, ERA_NUDGE_REPEAT_MS);
                }, ERA_NUDGE_HOLD_DELAY_MS);
              });
              const stopHold = () => {
                if (didRepeat) {
                  didRepeat = false;
                  suppressClickUntil = Date.now() + 400;
                }
                this._clearEraNudgeHold();
              };
              btn.addEventListener('pointerup', stopHold);
              btn.addEventListener('pointercancel', stopHold);
              btn.addEventListener('lostpointercapture', stopHold);
              btn.addEventListener('pointerleave', stopHold);
            }
          }
        }

        const pullHintEl = dock.querySelector('.era-pull-hint');
        const setPullHintVisible = (visible) => {
          if (pullHintEl && pullHintEl.classList && typeof pullHintEl.classList.toggle === 'function') {
            pullHintEl.classList.toggle('is-hidden', !visible);
          }
        };

        const track = dock.querySelector('#era-ruler-track');
        if (track && !answered) {
          const clampPct = (p) => Math.max(0, Math.min(100, p));
          const setPrecisionAttr = (tier) => {
            if (!track.dataset) track.dataset = {};
            if (tier === 2) track.dataset.precision = 'ultra';
            else if (tier === 1) track.dataset.precision = 'fine';
            else delete track.dataset.precision;
          };
          let dragging = false;
          let startX = 0;
          let movedPx = 0;
          let hintShownThisDrag = false;
          let lastX = 0;
          let virtualPct = guessPct;
          let enteredFine = false;
          track.addEventListener('pointerdown', (e) => {
            if (q.answered || q.finished) return;
            if (typeof e.button === 'number' && e.button !== 0) return;
            const rect = track.getBoundingClientRect();
            if (!rect || rect.width <= 0) return;
            if (e.cancelable) e.preventDefault();
            dragging = true;
            startX = e.clientX;
            movedPx = 0;
            hintShownThisDrag = false;
            lastX = e.clientX;
            virtualPct = clampPct(((e.clientX - rect.left) / rect.width) * 100);
            enteredFine = false;
            q._precisionTier = 0;
            setPrecisionAttr(0);
            track.classList.add('is-dragging');
            if (this._getEraDockTier() <= 1 && !this._hasSeenEraPullHint()) {
              hintShownThisDrag = true;
              setPullHintVisible(true);
            }
            if (typeof track.setPointerCapture === 'function') {
              try {
                track.setPointerCapture(e.pointerId);
              } catch (_) {}
            }
            q.guessYear = this._eraPctToYear(virtualPct);
            this._updateEraDockNeedleOnly();
          });
          track.addEventListener('pointermove', (e) => {
            if (!dragging || q.answered || q.finished) return;
            const rect = track.getBoundingClientRect();
            if (!rect || rect.width <= 0) return;
            movedPx = Math.max(movedPx, Math.abs(e.clientX - startX));
            const pullUp = Math.max(0, rect.top - e.clientY);
            const tier = pullUp >= 84 ? 2 : pullUp >= 32 ? 1 : 0;
            const dxPct = ((e.clientX - lastX) / rect.width) * 100;
            if (tier > 0) {
              enteredFine = true;
              this._markEraPullHintSeen();
              setPullHintVisible(false);
              const rate = tier === 2 ? 0.1 : 0.25;
              virtualPct = clampPct(virtualPct + dxPct * rate);
            } else if (enteredFine) {
              virtualPct = clampPct(virtualPct + dxPct);
            } else {
              virtualPct = clampPct(((e.clientX - rect.left) / rect.width) * 100);
            }
            lastX = e.clientX;
            q._precisionTier = tier;
            setPrecisionAttr(tier);
            q.guessYear = this._eraPctToYear(virtualPct);
            this._updateEraDockNeedleOnly();
          });
          const stopDrag = () => {
            if (!dragging) return;
            dragging = false;
            enteredFine = false;
            q._precisionTier = 0;
            setPrecisionAttr(0);
            setPullHintVisible(false);
            if (hintShownThisDrag && movedPx >= 12 && !this._hasSeenEraPullHint()) {
              this._eraPullHintDragCount = (this._eraPullHintDragCount || 0) + 1;
              if (this._eraPullHintDragCount >= 2) {
                this._markEraPullHintSeen();
              }
            }
            hintShownThisDrag = false;
            track.classList.remove('is-dragging');
            this._updateEraDockNeedleOnly();
          };
          track.addEventListener('pointerup', stopDrag);
          track.addEventListener('pointercancel', stopDrag);

          let wheelAcc = 0;
          track.addEventListener(
            'wheel',
            (e) => {
              if (q.answered || q.finished) return;
              if (typeof e.preventDefault === 'function') e.preventDefault();
              if (typeof e.stopPropagation === 'function') e.stopPropagation();
              const raw = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
              if (!raw) return;
              wheelAcc += raw;
              if (Math.abs(wheelAcc) < 24) return;
              const dir = wheelAcc > 0 ? 1 : -1;
              wheelAcc = 0;
              this._shiftEraGuessYear(dir * (e.shiftKey ? 1 : 5));
            },
            { passive: false }
          );
        }
      }
    }

    _updateEraDockNeedleOnly() {
      const dock = this._id('era-quiz-dock');
      const q = this.challenge;
      if (!dock || !q || q.variant !== 'era' || typeof dock.querySelector !== 'function') return;
      const isEn = this.locale === 'en';
      const isNarrow = this._getEraDockTier() === 0;
      const guessYear = q.guessYear != null ? q.guessYear : ERA_DEFAULT_GUESS;
      const guessDyn = this._eraDynastyAtYear(guessYear);
      const guessDynLbl = guessDyn
        ? isEn
          ? isNarrow
            ? EN_MOBILE_BUBBLE_NAME[guessDyn.key] || this.dynastyName(guessDyn)
            : this.dynastyName(guessDyn)
          : this._zh(this.dynastyBadge(guessDyn))
        : '';
      const guessPct = this._eraYearToPct(guessYear);
      const yearLbl = isEn
        ? formatYearShort(this, guessYear)
        : this._zh(this.formatYear(guessYear));
      const baseBubbleText = guessDynLbl ? `${yearLbl} · ${guessDynLbl}` : yearLbl;
      const precisionTier = !q.answered ? q._precisionTier || 0 : 0;
      const precBadge =
        precisionTier === 2
          ? isEn
            ? 'Ultra'
            : this._zh('超精调')
          : precisionTier === 1
            ? isEn
              ? 'Fine'
              : this._zh('精调')
            : '';
      const bubbleText = precBadge ? `${baseBubbleText} · ${precBadge}` : baseBubbleText;

      const floatBubble = dock.querySelector('.era-float-bubble');
      if (floatBubble && !q.answered) {
        floatBubble.textContent = bubbleText;
        floatBubble.style.left = `clamp(96px, ${guessPct.toFixed(3)}%, calc(100% - 96px))`;
        if (floatBubble.classList && typeof floatBubble.classList.toggle === 'function') {
          floatBubble.classList.toggle('is-edge-clamped', guessPct < 12 || guessPct > 88);
          floatBubble.classList.toggle('is-precision', precisionTier > 0);
        }
      }
      const mobBubble = dock.querySelector('.era-mobile-bubble');
      if (mobBubble) {
        const mobMain =
          typeof mobBubble.querySelector === 'function'
            ? mobBubble.querySelector('.era-mob-main')
            : null;
        const mobPrec =
          typeof mobBubble.querySelector === 'function'
            ? mobBubble.querySelector('.era-mob-prec')
            : null;
        if (mobMain && mobPrec) {
          const compactYear =
            isNarrow && precisionTier > 0 && !isEn
              ? this._zh(formatYearShort(this, guessYear))
              : yearLbl;
          const compactDyn =
            isNarrow && precisionTier > 0 && isEn && guessDyn
              ? EN_BAND_SHORT[guessDyn.key] || guessDynLbl
              : guessDynLbl;
          mobMain.textContent = compactDyn ? `${compactYear} · ${compactDyn}` : compactYear;
          mobPrec.textContent = precBadge;
          mobPrec.classList.toggle('is-hidden', !precBadge);
        } else {
          mobBubble.textContent = bubbleText;
        }
        if (mobBubble.classList && typeof mobBubble.classList.toggle === 'function') {
          mobBubble.classList.toggle('is-precision', precisionTier > 0);
        }
      }
      const needle = dock.querySelector('.era-guess-needle');
      if (needle) needle.style.left = `${guessPct.toFixed(3)}%`;
      const track = dock.querySelector('#era-ruler-track');
      if (track) track.setAttribute('aria-valuenow', String(guessYear));
      if (typeof dock.querySelectorAll === 'function') {
        for (const band of dock.querySelectorAll('.era-band')) {
          band.classList.toggle('is-selected', Boolean(guessDyn && band.dataset.dyn === guessDyn.key));
        }
      }
    }

    _evaluateEraGuess() {
      this._clearEraNudgeHold();
      const q = this.challenge;
      if (!q || q.variant !== 'era' || q.answered || q.index >= q.deck.length) return;
      q._precisionTier = 0;
      q.answered = true;

      const cur = q.deck[q.index];
      const guessYear = q.guessYear != null ? q.guessYear : ERA_DEFAULT_GUESS;
      const res = scoreEraGuess(guessYear, cur.startYear, cur.endYear, Boolean(q.hintUsed));
      q.score += res.pts;
      q.lastErrYears = res.errYears;
      q.lastPts = res.pts;

      if (!Array.isArray(q.history)) q.history = [];
      q.history[q.index] = {
        dynasty: cur.dynasty,
        phase: cur.phase,
        startYear: cur.startYear,
        endYear: cur.endYear,
        focusYear: cur.focusYear,
        guessYear,
        errYears: res.errYears,
        dir: res.dir,
        basePts: res.basePts,
        pts: res.pts,
        hintUsed: Boolean(q.hintUsed),
        milestone: cur.milestone,
      };

      const vf = this._id('viewport-frame');
      if (vf) vf.classList.add('is-challenge-answered');
      const chkM = this._id('chk-milestones');
      if (this.grpMilestones) {
        this.grpMilestones.classList.toggle('is-hidden', Boolean(chkM && !chkM.checked));
      }

      this._renderEraQuestionCard();
      this._renderEraAnsweredVerdict();
      this._renderEraDock();
      this._syncDocumentSeoMeta();
    }

    _eraRevealMapYears(q) {
      if (!q || q.variant !== 'era' || !q.answered || q.finished) return null;
      const cur = q.deck[q.index];
      const entry = q.history && q.history[q.index];
      if (!cur || !entry || entry.errYears === 0 || !Number.isFinite(entry.guessYear)) return null;

      const guess = entry.guessYear;
      const answer = this._clampYearToDynasty(cur.dynasty, cur.focusYear);
      const guessDyn = this.dynasties[this._findDynastyIndex(guess)];
      const answerDyn = this.dynasties[this._findDynastyIndex(answer)];
      if (
        guessDyn === answerDyn &&
        this._resolveSnapKey(guessDyn, guess) === this._resolveSnapKey(answerDyn, answer)
      ) return null;
      return { guess, answer };
    }

    _setEraRevealMapView(view, buttons) {
      const q = this.challenge;
      const years = this._eraRevealMapYears(q);
      if (!years || (view !== 'guess' && view !== 'answer') || q.revealMapView === view) return;
      q.revealMapView = view;
      // Use the atlas' snapshot renderer without touching the camera or saved answer.
      this.jumpToYear(years[view], { revealScrubber: false });
      for (const btn of buttons) {
        btn.setAttribute('aria-pressed', String(btn.dataset.eraMapView === view));
      }
    }

    _renderEraAnsweredVerdict() {
      const q = this.challenge;
      if (!q || q.variant !== 'era' || !q.answered || q.index >= q.deck.length) return;
      const cur = q.deck[q.index];
      const entry = q.history && q.history[q.index];
      if (!entry) return;

      this._id('challenge-points').textContent = `${this.uiStr('quiz_score', '得分')} ${q.score}`;
      const isEn = this.locale === 'en';
      const dynLbl = isEn ? this.dynastyName(cur.dynasty) : this._zh(this.dynastyTitle ? this.dynastyTitle(cur.dynasty) : cur.dynasty.title);
      const spanLbl = formatSpanLabel(this, cur.startYear, cur.endYear);
      const eraLbl =
        typeof this.formatEraLabel === 'function'
          ? this.formatEraLabel(cur.focusYear, cur.dynasty)
          : dynLbl;

      let comment;
      if (entry.errYears === 0) {
        comment = this.uiStr('era_verdict_exact', '正中当期！');
      } else if (entry.errYears <= 15) {
        comment = this.uiStr('era_verdict_15', '分毫不远！');
      } else if (entry.errYears <= 50) {
        comment = this.uiStr('era_verdict_50', '洞悉大势。');
      } else if (entry.errYears <= 120) {
        comment = this.uiStr('era_verdict_120', '年代相近。');
      } else {
        comment = this.uiStr('era_verdict_far', '时代偏差较大。');
      }

      const dirLbl =
        entry.errYears === 0
          ? isEn
            ? 'In target span'
            : '命中区间'
          : isEn
            ? `${entry.errYears} yr ${entry.dir < 0 ? 'early' : 'late'}`
            : `偏${entry.dir < 0 ? '早' : '晚'} <b>${entry.errYears} 年</b>`;
      const scoreBadge =
        `<span class="era-score-pill${entry.pts >= 17 ? ' is-high' : ''}">+${entry.pts}${
          isEn ? ' pts' : ' 分'
        }</span>`;
      const hintBadge = entry.hintUsed
        ? `<span class="era-clue-badge">${escHtml(isEn ? 'Clue -5' : '锦囊 -5')}</span>`
        : '';

      const rawOverview =
        !isEn && cur.phase && cur.phase.overview
          ? String(cur.phase.overview).replace(/^[^·]+·\s*/, '').trim()
          : cur.milestone
            ? this.milestoneHeadline(cur.dynasty, cur.milestone)
            : '';

      const verdictEl = this._id('challenge-verdict');
      if (verdictEl) {
        const mapYears = this._eraRevealMapYears(q);
        const mapView = q.revealMapView === 'guess' ? 'guess' : 'answer';
        const mapCompareHtml = mapYears
          ? `<div class="era-map-compare" role="group" aria-label="${escHtml(isEn ? 'Compare maps' : this._zh('地图对照'))}">` +
            `<button type="button" data-era-map-view="guess" aria-controls="atlas-svg" aria-pressed="${mapView === 'guess'}">${escHtml(
              isEn ? `Guess · ${formatYearShort(this, mapYears.guess)}` : this._zh(`我猜 · ${formatYearShort(this, mapYears.guess)}`)
            )}</button>` +
            `<button type="button" data-era-map-view="answer" aria-controls="atlas-svg" aria-pressed="${mapView === 'answer'}">${escHtml(
              isEn ? 'Answer span' : this._zh('正确时段')
            )}</button></div>`
          : '';
        verdictEl.innerHTML =
          `<div class="era-verdict-row">${scoreBadge}<span class="era-verdict-headline">${escHtml(comment)} ${dirLbl}</span>${hintBadge}</div>` +
          `<div class="era-answer-meta">${escHtml(
            isEn ? `${spanLbl} · ${eraLbl}` : `${spanLbl} · ${eraLbl}`
          )}</div>` +
          mapCompareHtml +
          (rawOverview ? `<div class="era-answer-note">${escHtml(rawOverview)}</div>` : '');
        if (mapYears && typeof verdictEl.querySelectorAll === 'function') {
          const buttons = verdictEl.querySelectorAll('[data-era-map-view]');
          for (const btn of buttons) {
            btn.onclick = () => this._setEraRevealMapView(btn.dataset.eraMapView, buttons);
          }
        }
      }

      const nextBtn = this._id('act-next-round');
      if (nextBtn) {
        // Keep #act-next-round hidden during active rounds so #era-quiz-dock carries
        // the single primary CTA without duplicate "下一题 ›" buttons.
        nextBtn.classList.add('is-hidden');
        nextBtn.textContent =
          q.index + 1 >= q.deck.length
            ? `${this.uiStr('quiz_see_result', '查看成绩')} ›`
            : isEn
              ? 'Next ›'
              : '下一题 ›';
        nextBtn.onclick = null;
      }
      this._id('challenge-result').classList.remove('is-hidden');
      if (this.locale === 'zh-tw') this._applyZhHantDom(this._id('challenge-card'));
    }

    _formatEraChallengeFinishSummary() {
      const q = this.challenge;
      const hist =
        q && Array.isArray(q.history) ? q.history.filter((e) => e && e.dynasty) : [];
      if (!hist.length) {
        return this.uiStr('quiz_again_msg', '可再战一局，或关闭回到自由浏览。');
      }
      const avgErr = Math.round(
        hist.reduce((acc, e) => acc + (Number(e.errYears) || 0), 0) / hist.length
      );
      const best = hist.reduce(
        (a, b) => ((Number(b.errYears) || 0) < (Number(a.errYears) || 0) ? b : a),
        hist[0]
      );
      const bestErr = Math.round(Number(best.errYears) || 0);
      if (this.locale === 'en') {
        const dynEn = this.dynastyName(best.dynasty);
        const yrEn = formatYearShort(this, best.focusYear);
        const tag = bestErr === 0 ? 'Exact Span' : 'Closest';
        return `Mean error ${avgErr} yr · ${tag} ${dynEn} (${yrEn}, ${bestErr} yr) — Scorecard poster ready.`;
      }
      const dynZh = this._zh(this.dynastyBadge(best.dynasty));
      const yrZh = formatYearShort(this, best.focusYear);
      const tagZh = bestErr === 0 ? '正中当期' : '最佳';
      return this._zh(
        `均差 ${avgErr} 年 · ${tagZh} ${dynZh}（${yrZh} · ${bestErr} 年）—— 已备好你的断代藏书票`
      );
    }

    _finishEraChallenge() {
      this._clearEraNudgeHold();
      const q = this.challenge;
      if (!q || q.variant !== 'era') return;
      if (q.revealMapView === 'guess') {
        const last = q.history && q.history[q.history.length - 1];
        if (last) {
          this.jumpToYear(this._clampYearToDynasty(last.dynasty, last.focusYear), { revealScrubber: false });
        }
        q.revealMapView = 'answer';
      }
      q.finished = true;
      const vf = this._id('viewport-frame');
      if (vf) vf.classList.add('is-challenge-finished');
      this.grpChallenge.innerHTML = '';

      const eraDock = this._id('era-quiz-dock');
      if (eraDock) eraDock.classList.add('is-hidden');
      const hintRow = this._id('challenge-era-hint-row');
      if (hintRow) hintRow.classList.add('is-hidden');

      const total = q.deck.length * ERA_ROUND_MAX;
      const rankRaw =
        q.score >= 85
          ? this.uiStr('era_title_850', '翰林学士 · 贯通古今')
          : q.score >= 65
            ? this.uiStr('era_title_650', '翰林编修 · 谙熟兴替')
            : q.score >= 40
              ? this.uiStr('era_title_400', '翰林检讨 · 略识历代')
              : this.uiStr('era_title_0', '国子监生 · 不妨多览史志');
      const sepIdx = rankRaw.indexOf(' · ');
      const rankTitle = sepIdx >= 0 ? rankRaw.slice(0, sepIdx).trim() : rankRaw;
      const rankSub = sepIdx >= 0 ? rankRaw.slice(sepIdx + 3).trim() : '';

      this._id('challenge-points').textContent = `${this.uiStr('quiz_score', '得分')} ${q.score}`;
      this._id('challenge-question').innerHTML =
        `<div class="era-finish-hero">` +
        `  <div class="era-finish-rank-col">` +
        `    <div class="era-finish-rank">${escHtml(rankTitle)}</div>` +
        (rankSub ? `<div class="era-finish-sub">${escHtml(rankSub)}</div>` : '') +
        `  </div>` +
        `  <div class="era-finish-score-col"><span class="era-finish-num">${q.score}</span><span class="era-finish-denom">/ ${total}</span></div>` +
        `</div>`;

      const againMsg = escHtml(this._formatEraChallengeFinishSummary());
      const starCta = escHtml(
        this.uiStr('quiz_star_cta', '喜欢这个小挑战？去 GitHub 点颗 ★ Star')
      );
      this._id('challenge-verdict').innerHTML =
        `<span class="challenge-finish-verdict"><span>${againMsg}</span>` +
        `<a class="challenge-star-link" href="https://github.com/DeanChensj/jiangshan-map" target="_blank" rel="noopener noreferrer">${starCta}</a></span>`;

      const recapEl = this._id('challenge-era-recap');
      if (recapEl) {
        const hist = (q.history || []).filter((e) => e && e.dynasty);
        if (hist.length) {
          const recapTitle =
            this.locale === 'en' ? 'Jump to any round on map' : '点击任一题直跳该年舆图';
          const pillsHtml = hist
            .map((e) => {
              const dynLbl =
                this.locale === 'en'
                  ? EN_BAND_SHORT[e.dynasty.key] || this.dynastyBadge(e.dynasty)
                  : this._zh(this.dynastyBadge(e.dynasty));
              const yrLbl = formatYearShort(this, e.focusYear);
              const errLbl =
                e.errYears === 0
                  ? this.locale === 'en'
                    ? '0y'
                    : '0年'
                  : this.locale === 'en'
                    ? `${e.errYears}y`
                    : `${e.errYears}年`;
              const tierCls =
                e.pts >= 17 ? 'is-great' : e.pts >= 10 ? 'is-mid' : 'is-far';
              return (
                `<button type="button" class="era-recap-pill" data-year="${e.focusYear}" title="${escHtml(
                  this.locale === 'en' ? `Explore ${yrLbl}` : `跳转查看 ${yrLbl}`
                )}">` +
                `<span class="era-recap-dot ${tierCls}" aria-hidden="true"></span>` +
                `<span>${escHtml(dynLbl)} · ${escHtml(yrLbl)}</span>` +
                `<span class="era-recap-err">${escHtml(errLbl)}</span>` +
                `</button>`
              );
            })
            .join('');
          recapEl.innerHTML =
            `<div class="era-recap-heading">${escHtml(recapTitle)}</div>` +
            `<div class="era-recap-list">${pillsHtml}</div>`;
          recapEl.classList.remove('is-hidden');
          if (typeof recapEl.querySelectorAll === 'function') {
            for (const pill of recapEl.querySelectorAll('.era-recap-pill')) {
              pill.onclick = () => {
                const yr = Number(pill.dataset.year);
                this._preChallengeView = null;
                this.stopChallenge(false);
                if (Number.isFinite(yr)) this.jumpToYear(yr);
              };
            }
          }
        } else {
          recapEl.classList.add('is-hidden');
        }
      }

      const shareBtn = this._id('act-share-quiz');
      if (shareBtn) {
        shareBtn.textContent = this.uiStr('quiz_share_btn', '生成战绩藏书票');
        shareBtn.classList.remove('is-hidden');
        shareBtn.onclick = () => this._openQuizPoster();
      }
      const nextBtn = this._id('act-next-round');
      if (nextBtn) {
        nextBtn.classList.remove('is-hidden');
        nextBtn.classList.add('subtle');
        nextBtn.classList.remove('accent');
        nextBtn.textContent = this.uiStr('quiz_again', '再来一局');
        nextBtn.onclick = () => {
          nextBtn.onclick = null;
          this.startEraChallenge();
        };
      }
      this._id('challenge-result').classList.remove('is-hidden');
      if (typeof this._syncChallengeMobileDock === 'function') {
        this._syncChallengeMobileDock();
      }
      if (this.locale === 'zh-tw') this._applyZhHantDom(this._id('challenge-card'));
      if (
        typeof window !== 'undefined' &&
        window.JiangshanQuizPoster &&
        typeof window.JiangshanQuizPoster.refreshIfOpen === 'function'
      ) {
        window.JiangshanQuizPoster.refreshIfOpen(this);
      }
    }

    _handleEraQuizKeydown(e) {
      const q = this.challenge;
      if (!q || q.variant !== 'era') return false;
      if (q.finished) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const nextBtn = this._id('act-next-round');
          if (nextBtn) nextBtn.click();
          return true;
        }
        return false;
      }
      if (!q.answered) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          const step = e.shiftKey ? 10 : 1;
          this._shiftEraGuessYear(e.key === 'ArrowRight' ? step : -step);
          return true;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          this._evaluateEraGuess();
          return true;
        }
        return false;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const nextBtn = this._id('act-next-round');
        if (nextBtn) nextBtn.click();
        return true;
      }
      return false;
    }

    _refreshEraChallengeLocale() {
      const q = this.challenge;
      if (!q || q.variant !== 'era') return;
      if (typeof this._syncQuizModeTabs === 'function') this._syncQuizModeTabs();
      if (q.finished || q.index >= q.deck.length) {
        this._finishEraChallenge();
      } else if (q.answered) {
        this._renderEraQuestionCard();
        this._renderEraAnsweredVerdict();
        this._renderEraDock();
      } else {
        this._renderEraQuestionCard();
        this._renderEraDock();
      }
    }
  }

  function install(Ctrl) {
    HistoricalAtlasController = Ctrl;
    escHtml = Ctrl._escHtml;
    Ctrl._extendPrototype(AtlasEraQuizMixin);
  }

  if (typeof window === 'undefined') return;
  const readyCtrl = window.HistoricalAtlasController;
  if (readyCtrl && typeof readyCtrl._extendPrototype === 'function') {
    install(readyCtrl);
  } else {
    (window.__ATLAS_MIXINS = window.__ATLAS_MIXINS || []).push(install);
  }
})();
