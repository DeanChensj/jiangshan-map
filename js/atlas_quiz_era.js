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
  const ERA_RULER_MIN_SPAN = 1 / 12;
  const ERA_RULER_HOLD_ZOOM_DELAY_MS = 350;
  const ERA_BOUNDARY_TICKS = [
    -403, -221, -202, 25, 220, 280, 317, 420, 581, 618, 907, 960, 1127, 1279, 1368, 1644, 1912,
    1949,
  ];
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

  function scrubberEdgeDirection(x, rect, margin = 48) {
    return x < rect.left + margin ? -1 : x > rect.left + rect.width - margin ? 1 : 0;
  }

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

  function shuffleInPlace(arr, rand = Math.random) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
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

    _buildEraChallengeDeck(optsOrBool = false) {
      const opts =
        optsOrBool && typeof optsOrBool === 'object'
          ? optsOrBool
          : { preferCurrentDynasty: Boolean(optsOrBool) };
      const preferCurrentDynasty = Boolean(opts.preferCurrentDynasty);
      const rand = typeof opts.rng === 'function' ? opts.rng : Math.random;
      const excludeKeys = opts.excludeKeys instanceof Set ? opts.excludeKeys : null;

      const dynMap = new Map();
      for (const d of this.dynasties || []) {
        if (d && d.key && d.key !== 'prc') dynMap.set(d.key, d);
      }

      const buildItem = (dynasty, forcedPhaseIdx = -1) => {
        const phases = (dynasty && dynasty.phases) || [];
        if (!phases.length) return null;
        let phaseIdx = forcedPhaseIdx;
        if (phaseIdx < 0 || phaseIdx >= phases.length) {
          let candidates = [];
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
          if (excludeKeys && candidates.length) {
            const filtered = candidates.filter((idx) => !excludeKeys.has(`${dynasty.key}:${idx}`));
            if (filtered.length) candidates = filtered;
          }
          phaseIdx = candidates.length
            ? candidates[Math.floor(rand() * candidates.length)]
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
        const chosenDyn = avail[Math.floor(rand() * avail.length)];
        const item = buildItem(chosenDyn);
        if (item) picks.push(item);
      });

      shuffleInPlace(picks, rand);
      if (pinnedItem) picks.unshift(pinnedItem);
      return picks.slice(0, 5);
    }

    _buildDailyEraDeck(dateKey) {
      const key =
        dateKey || (typeof this._getDailyDateKey === 'function' ? this._getDailyDateKey() : '');
      const prevKey =
        typeof this._getPrevDailyDateKey === 'function' ? this._getPrevDailyDateKey(key) : '';
      const mkRng = (s) =>
        typeof this._createDailyRng === 'function' ? this._createDailyRng(s) : Math.random;
      const prevDeck = prevKey ? this._buildEraChallengeDeck({ rng: mkRng(`era:${prevKey}`) }) : [];
      const excludeKeys = new Set(prevDeck.map((r) => `${r.dynasty.key}:${r.phaseIdx}`));
      return this._buildEraChallengeDeck({ rng: mkRng(`era:${key}`), excludeKeys });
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
        .replace(/(?<![\d万千百十])\d{2,4}\s*年(?:间|前后|底|初|春|夏|秋|冬|至)?/g, '')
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
      for (let i = prePrc.length - 1; i >= 0; i--) {
        if (y >= prePrc[i].fromYear) return prePrc[i];
      }
      return prePrc[0] || null;
    }

    _clearEraRulerHold({ restore = false } = {}) {
      if (this._eraRulerHoldTimer) {
        clearTimeout(this._eraRulerHoldTimer);
        this._eraRulerHoldTimer = null;
      }
      if (this._eraRulerPanRaf !== null && this._eraRulerPanRaf !== undefined) {
        cancelAnimationFrame(this._eraRulerPanRaf);
        this._eraRulerPanRaf = null;
      }
      this._eraRulerPanActive = false;
      const prev = this._eraRulerHoldPrevView;
      this._eraRulerHoldPrevView = null;
      const dock = this._id && this._id('era-quiz-dock');
      if (dock && typeof dock.querySelector === 'function') {
        const vp = dock.querySelector('#era-ruler-viewport');
        const mb = dock.querySelector('.era-mobile-bubble');
        if (vp && vp.classList && typeof vp.classList.remove === 'function') {
          vp.classList.remove('is-hold-zoom');
        }
        if (mb && mb.classList && typeof mb.classList.remove === 'function') {
          mb.classList.remove('is-hold-zoom');
        }
      }
      if (restore && prev) {
        this._setEraRulerView(prev.start, prev.end);
      }
    }

    _positionEraFloatBubble(pct) {
      const dock = this._id('era-quiz-dock');
      const q = this.challenge;
      if (!dock || !q || q.variant !== 'era' || typeof dock.querySelector !== 'function') return;
      const floatBubble = dock.querySelector('.era-float-bubble');
      if (!floatBubble) return;
      const view = q._rulerView || { start: 0, end: 1 };
      const span = Math.max(1e-6, view.end - view.start);
      const progress = Math.max(0, Math.min(1, Number(pct) / 100));
      const rel = (progress - view.start) / span;
      const viewport = dock.querySelector('#era-ruler-viewport');
      const railW = (viewport && viewport.clientWidth) || 0;
      if (railW > 0) {
        const bW = floatBubble.offsetWidth || (q.answered ? 220 : 160);
        const maxLeft = Math.max(0, railW - bW);
        const handleX = rel * railW;
        const leftPx = Math.max(0, Math.min(maxLeft, handleX - bW * 0.5));
        floatBubble.style.left = '0px';
        floatBubble.style.transform = `translateX(${leftPx.toFixed(1)}px)`;
        const arrowX = Math.max(8, Math.min(bW - 8, handleX - leftPx));
        if (floatBubble.style && typeof floatBubble.style.setProperty === 'function') {
          floatBubble.style.setProperty('--arrow-left', `${arrowX.toFixed(1)}px`);
        }
        if (floatBubble.classList && typeof floatBubble.classList.toggle === 'function') {
          floatBubble.classList.toggle('is-edge-clamped', rel < 0 || rel > 1);
        }
      } else {
        const relPct = Math.max(0, Math.min(100, rel * 100));
        const pad = q.answered ? 124 : 96;
        const edgeThreshold = q.answered ? 16 : 12;
        floatBubble.style.left = `clamp(${pad}px, ${relPct.toFixed(3)}%, calc(100% - ${pad}px))`;
        if (floatBubble.style) floatBubble.style.transform = '';
        if (floatBubble.classList && typeof floatBubble.classList.toggle === 'function') {
          floatBubble.classList.toggle(
            'is-edge-clamped',
            relPct < edgeThreshold || relPct > 100 - edgeThreshold
          );
        }
      }
    }

    _syncEraZoomTicks() {
      const dock = this._id('era-quiz-dock');
      const q = this.challenge;
      if (!dock || !q || q.variant !== 'era' || typeof dock.querySelector !== 'function') return;
      const ticksEl = dock.querySelector('.era-ruler-ticks');
      if (!ticksEl) return;
      if (typeof ticksEl.querySelectorAll === 'function') {
        ticksEl.querySelectorAll('.is-zoom-tick').forEach((n) => {
          if (typeof n.remove === 'function') n.remove();
          else if (n.parentNode && typeof n.parentNode.removeChild === 'function') {
            n.parentNode.removeChild(n);
          }
        });
      } else if (Array.isArray(ticksEl.children)) {
        ticksEl.children = ticksEl.children.filter(
          (c) => !String(c.className || '').includes('is-zoom-tick')
        );
      }

      const rectOf = (el) =>
        el && typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
      const baseTicks = Array.from(ticksEl.children || []);
      for (const el of baseTicks) {
        if (el.classList && typeof el.classList.remove === 'function') {
          el.classList.remove('is-hidden-tick');
        }
      }

      const rects = [];
      const measured = baseTicks.map((el) => [el, rectOf(el)]);
      const hasLayout = measured.filter(([, r]) => r && r.width > 0).length >= 2;
      if (hasLayout) {
        const lastPair = measured[measured.length - 1];
        const maxRight =
          lastPair && lastPair[1] && lastPair[1].width > 0 ? lastPair[1].left - 6 : Infinity;
        let lastRight = -Infinity;
        for (let i = 0; i < measured.length; i++) {
          const [el, r] = measured[i];
          if (!r || r.width <= 0) continue;
          const isEdge = i === 0 || i === measured.length - 1;
          const hide = !isEdge && (r.left < lastRight + 6 || r.right > maxRight);
          if (el.classList && typeof el.classList.toggle === 'function') {
            el.classList.toggle('is-hidden-tick', hide);
          }
          if (!hide) {
            lastRight = r.right;
            rects.push([r.left, r.right]);
          }
        }
      }

      const v = q._rulerView;
      if (
        !v ||
        v.end - v.start >= 0.75 ||
        typeof document === 'undefined' ||
        typeof document.createElement !== 'function' ||
        typeof ticksEl.appendChild !== 'function'
      ) {
        return;
      }
      const y0 = this._eraPctToYear(v.start * 100);
      const y1 = v.end >= 1 ? ERA_MAX_YEAR : this._eraPctToYear(v.end * 100);
      const dy = Math.max(1, y1 - y0);
      const step = dy <= 45 ? 5 : dy <= 95 ? 10 : dy <= 210 ? 20 : dy <= 450 ? 50 : 100;
      const gapY = Math.max(2, step * 0.28);
      for (let y = Math.ceil(y0 / step) * step; y <= y1; y += step) {
        if (!y || y < ERA_MIN_YEAR || y > ERA_MAX_YEAR) continue;
        if (ERA_BOUNDARY_TICKS.some((b) => Math.abs(y - b) < gapY)) continue;
        const s = document.createElement('span');
        s.className = 'era-tick is-zoom-tick';
        s.style.left = `${this._eraYearToPct(y).toFixed(3)}%`;
        s.textContent =
          y <= 0 ? (this.locale === 'en' ? `${-y}B` : this._zh(`前${-y}`)) : String(y);
        ticksEl.appendChild(s);
        const r = rectOf(s);
        if (r && r.width > 0) {
          if (rects.some(([l, ri]) => r.left < ri + 6 && r.right + 6 > l)) {
            s.classList.add('is-hidden-tick');
          } else {
            rects.push([r.left, r.right]);
          }
        }
      }
    }

    _setEraRulerView(start, end) {
      const q = this.challenge;
      if (!q || q.variant !== 'era') return;
      const span = Math.max(ERA_RULER_MIN_SPAN, Math.min(1, end - start));
      const clampedStart = Math.max(0, Math.min(1 - span, start));
      q._rulerView = { start: clampedStart, end: clampedStart + span };

      const dock = this._id('era-quiz-dock');
      if (dock && typeof dock.querySelector === 'function') {
        const viewport = dock.querySelector('#era-ruler-viewport');
        const content = dock.querySelector('#era-ruler-content');
        if (viewport && content) {
          if (viewport.classList && typeof viewport.classList.toggle === 'function') {
            viewport.classList.toggle('is-zoomed', span < 1);
          }
          if (content.style) {
            content.style.width = span < 1 ? `${100 / span}%` : '';
          }
          if (content.clientWidth > 0) {
            viewport.scrollLeft = clampedStart * content.clientWidth;
          } else if (span >= 1 && 'scrollLeft' in viewport) {
            viewport.scrollLeft = 0;
          }
        }
      }
      this._syncEraZoomTicks();
      const cur = q.deck && q.deck[q.index];
      const guessPct = this._eraYearToPct(q.guessYear != null ? q.guessYear : ERA_DEFAULT_GUESS);
      const bubblePct =
        q.answered && cur
          ? (this._eraYearToPct(cur.startYear) + this._eraYearToPct(cur.endYear)) * 0.5
          : guessPct;
      this._positionEraFloatBubble(bubblePct);
    }

    _revealEraRulerYear() {
      const q = this.challenge;
      if (!q || q.variant !== 'era' || !q._rulerView) return;
      const { start, end } = q._rulerView;
      const span = end - start;
      if (span >= 0.999) return;
      const progress = this._eraYearToPct(q.guessYear != null ? q.guessYear : ERA_DEFAULT_GUESS) / 100;
      if (progress < start || progress > end) {
        this._setEraRulerView(progress - span / 2, progress + span / 2);
      }
    }

    _syncEraMobileYearEditorLocale() {
      const dock = this._id('era-quiz-dock');
      if (!dock || typeof dock.querySelector !== 'function') return;
      const en = this.locale === 'en';
      const era = dock.querySelector('#act-era-mobile-era');
      const unit = dock.querySelector('#txt-era-mobile-year-suffix');
      const go = dock.querySelector('#act-era-mobile-year-go');
      if (era) {
        era.textContent = en
          ? this._eraMobileYearBce
            ? 'BCE'
            : 'CE'
          : this._zh(this._eraMobileYearBce ? '公元前' : '公元');
      }
      if (unit) {
        if (unit.style) unit.style.display = en ? 'none' : '';
        unit.textContent = en ? '' : this._zh('年');
      }
      if (go) go.textContent = en ? 'OK' : this._zh('确定');
    }

    _openEraMobileYearEditor() {
      const q = this.challenge;
      const dock = this._id('era-quiz-dock');
      if (
        !q ||
        q.variant !== 'era' ||
        q.answered ||
        q.finished ||
        !dock ||
        typeof dock.querySelector !== 'function'
      ) {
        return false;
      }
      const form = dock.querySelector('#era-mobile-year-editor');
      const inp = dock.querySelector('#inp-era-mobile-year');
      if (!form || !inp) return false;
      const y = q.guessYear != null ? q.guessYear : ERA_DEFAULT_GUESS;
      this._eraMobileYearBce = y < 0;
      this._syncEraMobileYearEditorLocale();
      inp.value = String(Math.abs(y));
      if (dock.classList && typeof dock.classList.add === 'function') {
        dock.classList.add('is-era-mobile-year-editing');
      }
      if (form.classList && typeof form.classList.remove === 'function') {
        form.classList.remove('is-hidden');
      }
      if (typeof inp.focus === 'function') inp.focus();
      if (typeof inp.select === 'function') inp.select();
      return true;
    }

    _closeEraMobileYearEditor() {
      const dock = this._id('era-quiz-dock');
      if (!dock) return false;
      const open = Boolean(
        dock.classList &&
          typeof dock.classList.contains === 'function' &&
          dock.classList.contains('is-era-mobile-year-editing')
      );
      if (dock.classList && typeof dock.classList.remove === 'function') {
        dock.classList.remove('is-era-mobile-year-editing');
      }
      if (typeof dock.querySelector === 'function') {
        const form = dock.querySelector('#era-mobile-year-editor');
        const inp = dock.querySelector('#inp-era-mobile-year');
        if (form && form.classList && typeof form.classList.add === 'function') {
          form.classList.add('is-hidden');
        }
        if (inp && typeof inp.blur === 'function') inp.blur();
      }
      return open;
    }

    _commitEraMobileYearEditor() {
      const dock = this._id('era-quiz-dock');
      if (!dock || typeof dock.querySelector !== 'function') return false;
      const inp = dock.querySelector('#inp-era-mobile-year');
      if (!inp) return false;
      const raw = String(inp.value || '').trim();
      const digits = raw.replace(/[^0-9]/g, '');
      const n = digits ? Number(digits) : NaN;
      if (Number.isFinite(n) && n > 0) {
        const signed = raw.startsWith('-') || this._eraMobileYearBce ? -n : n;
        this._setEraGuessYear(signed, { fromInput: false, reveal: true });
      }
      this._closeEraMobileYearEditor();
      return true;
    }

    _setEraGuessYear(rawYear, { fromInput = false, reveal = true } = {}) {
      const q = this.challenge;
      if (!q || q.variant !== 'era' || q.answered || q.finished) return false;
      const num = Number(rawYear);
      if (!Number.isFinite(num)) return false;
      let next = Math.round(num);
      if (next === 0) next = (q.guessYear || ERA_DEFAULT_GUESS) < 0 ? -1 : 1;
      q.guessYear = Math.max(ERA_MIN_YEAR, Math.min(ERA_MAX_YEAR, next));
      if (reveal) this._revealEraRulerYear();
      this._updateEraDockNeedleOnly({ fromInput });
      return true;
    }

    _shiftEraGuessYear(delta) {
      const q = this.challenge;
      if (!q || q.variant !== 'era' || q.answered || q.finished) return;
      let next = Math.round((q.guessYear != null ? q.guessYear : ERA_DEFAULT_GUESS) + delta);
      if (next === 0) next = delta >= 0 ? 1 : -1;
      this._setEraGuessYear(next, { fromInput: false, reveal: true });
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
      if (typeof this._bindQuizControls === 'function') this._bindQuizControls();
      this._clearEraRulerHold();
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

      const preferCur = Boolean(opts && opts.preferCurrentDynasty);
      const freePractice = Boolean(opts && opts.freePractice);
      const todayKey = typeof this._getDailyDateKey === 'function' ? this._getDailyDateKey() : '';
      const isDaily = Boolean(
        todayKey &&
          !preferCur &&
          !freePractice &&
          (typeof this._readDailyRecord !== 'function' || !this._readDailyRecord('era', todayKey))
      );
      const deck = isDaily
        ? this._buildDailyEraDeck(todayKey)
        : this._buildEraChallengeDeck(preferCur);
      let startIndex = 0;
      let startScore = 0;
      let restoredHintIdx = -1;
      const startHistory = [];
      if (isDaily && typeof this._readDailyProgress === 'function') {
        const saved = this._readDailyProgress('era', todayKey);
        if (
          saved &&
          Array.isArray(saved.history) &&
          Number.isInteger(saved.index) &&
          saved.index >= 0 &&
          saved.index <= deck.length &&
          saved.history.length >= saved.index &&
          saved.history.slice(0, saved.index).every(Boolean)
        ) {
          startIndex = saved.index;
          startScore = Number(saved.score) || 0;
          if (Number.isInteger(saved.hintUsedIdx) && saved.hintUsedIdx === saved.index) {
            restoredHintIdx = saved.hintUsedIdx;
          }
          for (let i = 0; i < startIndex; i++) {
            const e = saved.history[i];
            const rd = deck[i];
            if (e && rd) {
              startHistory[i] = {
                dynasty: rd.dynasty,
                phase: rd.phase,
                startYear: rd.startYear,
                endYear: rd.endYear,
                focusYear: rd.focusYear,
                guessYear: e.guessYear,
                errYears: e.errYears,
                dir: e.dir,
                basePts: e.basePts,
                pts: e.pts,
                hintUsed: Boolean(e.hintUsed),
                milestone: rd.milestone,
              };
            }
          }
        }
      }

      this.challenge = {
        variant: 'era',
        deck,
        history: startHistory,
        index: startIndex,
        score: startScore,
        answered: false,
        finished: false,
        guessYear: ERA_DEFAULT_GUESS,
        _rulerView: { start: 0, end: 1 },
        hintUsed: false,
        restoredHintIdx,
        isDaily,
        dailyDate: isDaily ? todayKey : '',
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

      if (startIndex >= deck.length) {
        const lastRound = deck[deck.length - 1];
        if (lastRound && lastRound.dynasty) {
          this.jumpToYear(this._clampYearToDynasty(lastRound.dynasty, lastRound.focusYear));
        }
        this._finishEraChallenge();
      } else {
        this.presentEraRound();
      }
    }

    presentEraRound() {
      this._clearEraRulerHold();
      const q = this.challenge;
      if (!q || q.variant !== 'era' || q.index >= q.deck.length) return;
      q.answered = false;
      q.finished = false;
      q.hintUsed = Number.isInteger(q.restoredHintIdx) && q.restoredHintIdx === q.index;
      if (q.hintUsed) q.restoredHintIdx = -1;
      q.guessYear = ERA_DEFAULT_GUESS;
      q._rulerView = { start: 0, end: 1 };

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
      const copyBtn = this._id('act-copy-quiz-text');
      if (copyBtn) {
        copyBtn.classList.add('is-hidden');
        copyBtn.onclick = null;
        if (copyBtn._copyTimer) {
          clearTimeout(copyBtn._copyTimer);
          copyBtn._copyTimer = null;
        }
      }
      const copyMobBtn = this._id('act-quiz-mobile-copy');
      if (copyMobBtn && copyMobBtn._copyTimer) {
        clearTimeout(copyMobBtn._copyTimer);
        copyMobBtn._copyTimer = null;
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
      if (typeof this._syncChallengeModeVisuals === 'function') {
        this._syncChallengeModeVisuals();
      }
      this._id('challenge-step').textContent = isEn
        ? `Q ${q.index + 1} / ${q.deck.length}`
        : this._zh(`第 ${q.index + 1} / ${q.deck.length} 题`);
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
      if (q.isDaily && q.dailyDate && typeof this._saveDailyProgress === 'function') {
        this._saveDailyProgress('era', q.dailyDate, {
          index: q.index,
          score: q.score,
          hintUsedIdx: q.index,
          history: (q.history || []).map((e) =>
            e
              ? {
                  guessYear: e.guessYear,
                  errYears: e.errYears,
                  dir: e.dir,
                  basePts: e.basePts,
                  pts: e.pts,
                  hintUsed: e.hintUsed,
                }
              : null
          ),
        });
      }
      this._renderEraQuestionCard();
    }

    _renderEraDock() {
      this._clearEraRulerHold();
      const dock = this._id('era-quiz-dock');
      if (!dock) return;
      const q = this.challenge;
      if (!q || q.variant !== 'era' || q.finished) {
        dock.classList.add('is-hidden');
        return;
      }
      dock.classList.remove('is-hidden');
      if (!q._rulerView) q._rulerView = { start: 0, end: 1 };

      const isEn = this.locale === 'en';
      const tier = this._getEraDockTier();
      const isNarrow = tier === 0;
      const isCompactDock = tier <= 1;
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

      const ticksHtml = ERA_BOUNDARY_TICKS.map((ty, tIdx) => {
        const pct = this._eraYearToPct(ty).toFixed(3);
        const posCls =
          tIdx === 0 ? ' is-start' : tIdx === ERA_BOUNDARY_TICKS.length - 1 ? ' is-end' : '';
        const lbl =
          ty <= 0 ? (isEn ? `${-ty}B` : this._zh(`前${-ty}`)) : String(ty);
        return `<span class="era-tick${posCls}" style="left:${pct}%">${escHtml(lbl)}</span>`;
      }).join('');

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

      const bubbleTextEsc = answered
        ? escHtml(
            isEn
              ? `Actual: ${formatSpanLabel(this, cur.startYear, cur.endYear)} · ${actualDynLbl}`
              : this._zh(`实为 ${formatSpanLabel(this, cur.startYear, cur.endYear)} · ${actualDynLbl}`)
          )
        : escHtml(bubbleText);
      const floatBubbleHtml = `<div class="era-float-bubble${answered ? ' is-revealed' : ''}">${bubbleTextEsc}</div>`;

      const trackTitle = answered
        ? ''
        : isEn
          ? 'Drag to pick year · Scroll to zoom · Double-click to reset'
          : this._zh('拖动选年 · 滚轮缩放 · 双击复原');

      const yearInputAria = isEn
        ? 'Enter year (negative for BCE)'
        : this._zh('输入断代年份（负数为公元前）');
      const mobileEditAria = isEn ? 'Tap to enter year directly' : this._zh('点击直接输入年份');

      const rightControls = answered
        ? `<div class="era-guess-summary">` +
          `  <span class="era-summary-kicker">${escHtml(isEn ? 'Guess' : this._zh('断年'))}</span>` +
          `  <span class="era-year-val">${escHtml(guessYearLbl)}</span>` +
          `  <span class="era-dyn-pill" style="--band-tint:${escHtml(guessDynTint)}">${escHtml(guessDynLbl)}</span>` +
          `</div>`
        : isCompactDock
          ? `<button type="button" id="act-era-year-edit" class="era-mobile-bubble" aria-label="${escHtml(mobileEditAria)}">` +
            `<span class="era-mob-main">${escHtml(bubbleText)}</span>` +
            `<svg class="bubble-edit-ico" viewBox="0 0 12 12" width="9.5" height="9.5" aria-hidden="true"><path d="M7.8 2.1l2.1 2.1L4.2 9.9H2.1V7.8l5.7-5.7z" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round"/></svg>` +
            `</button>`
          : `<div class="era-year-stepper" role="group" aria-label="${escHtml(yearInputAria)}">` +
            `<input id="inp-era-year" class="era-year-input" type="number" min="${ERA_MIN_YEAR}" max="${ERA_MAX_YEAR}" step="1" value="${guessYear}" aria-label="${escHtml(yearInputAria)}" />` +
            (isEn ? '' : `<span class="unit-label era-year-unit">年</span>`) +
            `</div>`;

      const mobileYearEditorHtml =
        !answered && isCompactDock
          ? `<form id="era-mobile-year-editor" class="mobile-year-editor era-mobile-year-editor is-hidden" novalidate>` +
            `  <button id="act-era-mobile-era" class="mye-era-toggle" type="button" aria-label="${escHtml(
              isEn ? 'Switch BCE or CE' : this._zh('切换公元前或公元')
            )}">${escHtml(isEn ? (guessYear < 0 ? 'BCE' : 'CE') : this._zh(guessYear < 0 ? '公元前' : '公元'))}</button>` +
            `  <div class="mye-input-wrap">` +
            `    <input id="inp-era-mobile-year" class="mye-input" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" aria-label="${escHtml(yearInputAria)}" />` +
            `    <span id="txt-era-mobile-year-suffix" class="mye-unit">${isEn ? '' : '年'}</span>` +
            `  </div>` +
            `  <button id="act-era-mobile-year-go" class="mye-go" type="submit">${escHtml(isEn ? 'OK' : this._zh('确定'))}</button>` +
            `  <button id="act-era-mobile-year-close" class="mye-close" type="button" aria-label="${escHtml(isEn ? 'Close' : '关闭')}">×</button>` +
            `</form>`
          : '';

      dock.classList.remove('is-era-mobile-year-editing');
      dock.innerHTML =
        `<div class="era-dock-scrubber">` +
        `  ${floatBubbleHtml}` +
        `  <div id="era-ruler-viewport" class="era-ruler-viewport">` +
        `    <div id="era-ruler-content" class="era-ruler-content">` +
        `      <div class="era-ruler-wrap${answered ? ' is-locked' : ''}" id="era-ruler-track" role="slider" tabindex="0" aria-valuemin="${ERA_MIN_YEAR}" aria-valuemax="${ERA_MAX_YEAR}" aria-valuenow="${guessYear}" aria-label="${escHtml(this.uiStr('era_ruler_aria', '历史断代年份尺'))}"${trackTitle ? ` title="${escHtml(trackTitle)}"` : ''}>` +
        `        <div class="era-bands-row">${bandsHtml}</div>` +
        `        ${revealOverlayHtml}` +
        `        <div class="era-guess-needle${answered ? ' is-locked' : ''}" style="left:${guessPct.toFixed(3)}%"></div>` +
        `      </div>` +
        `      <div class="era-ruler-ticks">${ticksHtml}</div>` +
        `    </div>` +
        `  </div>` +
        `</div>` +
        `<div class="era-dock-actions">` +
        `  ${rightControls}` +
        `  <button type="button" id="act-era-dock-submit" class="action-btn accent era-submit-btn">${escHtml(actionLbl)}</button>` +
        `</div>` +
        mobileYearEditorHtml;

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

        const yearInput = dock.querySelector('#inp-era-year');
        if (yearInput && !answered && typeof yearInput.addEventListener === 'function') {
          const commitYearInput = () => {
            const raw = String(yearInput.value || '').trim();
            if (/^-?\d+$/.test(raw)) {
              this._setEraGuessYear(Number(raw), { fromInput: false, reveal: true });
            } else {
              this._updateEraDockNeedleOnly({ fromInput: false });
            }
          };
          yearInput.addEventListener('input', () => {
            const raw = String(yearInput.value || '').trim();
            if (/^-?\d+$/.test(raw)) {
              const num = Number(raw);
              if (num !== 0 && num >= ERA_MIN_YEAR && num <= ERA_MAX_YEAR) {
                this._setEraGuessYear(num, { fromInput: true, reveal: true });
              }
            }
          });
          yearInput.addEventListener('change', commitYearInput);
          yearInput.addEventListener('blur', commitYearInput);
          yearInput.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowUp' && Number(yearInput.value) === -1) {
              if (typeof e.preventDefault === 'function') e.preventDefault();
              if (typeof e.stopPropagation === 'function') e.stopPropagation();
              this._setEraGuessYear(1, { fromInput: false, reveal: true });
              return;
            }
            if (e.key === 'ArrowDown' && Number(yearInput.value) === 1) {
              if (typeof e.preventDefault === 'function') e.preventDefault();
              if (typeof e.stopPropagation === 'function') e.stopPropagation();
              this._setEraGuessYear(-1, { fromInput: false, reveal: true });
              return;
            }
            if (
              e.key === 'ArrowLeft' ||
              e.key === 'ArrowRight' ||
              e.key === 'ArrowUp' ||
              e.key === 'ArrowDown'
            ) {
              if (typeof e.stopPropagation === 'function') e.stopPropagation();
              return;
            }
            if (e.key === 'Enter') {
              if (typeof e.preventDefault === 'function') e.preventDefault();
              if (typeof e.stopPropagation === 'function') e.stopPropagation();
              commitYearInput();
              if (typeof yearInput.blur === 'function') yearInput.blur();
            } else if (e.key === 'Escape') {
              if (typeof e.preventDefault === 'function') e.preventDefault();
              if (typeof e.stopPropagation === 'function') e.stopPropagation();
              this._updateEraDockNeedleOnly({ fromInput: false });
              if (typeof yearInput.blur === 'function') yearInput.blur();
            }
          });
        }

        const mobEditBtn = dock.querySelector('#act-era-year-edit');
        if (mobEditBtn && !answered) {
          mobEditBtn.onclick = () => this._openEraMobileYearEditor();
        }
        const mobForm = dock.querySelector('#era-mobile-year-editor');
        if (mobForm && typeof mobForm.addEventListener === 'function') {
          const mobEraBtn = dock.querySelector('#act-era-mobile-era');
          const mobCloseBtn = dock.querySelector('#act-era-mobile-year-close');
          const mobInp = dock.querySelector('#inp-era-mobile-year');
          if (mobEraBtn) {
            mobEraBtn.onclick = () => {
              this._eraMobileYearBce = !this._eraMobileYearBce;
              this._syncEraMobileYearEditorLocale();
              if (mobInp && typeof mobInp.focus === 'function') mobInp.focus();
            };
          }
          if (mobCloseBtn) {
            mobCloseBtn.onclick = () => this._closeEraMobileYearEditor();
          }
          mobForm.addEventListener('submit', (e) => {
            if (e && typeof e.preventDefault === 'function') e.preventDefault();
            this._commitEraMobileYearEditor();
          });
          if (mobInp && typeof mobInp.addEventListener === 'function') {
            mobInp.addEventListener('keydown', (e) => {
              if (e.key === 'Escape') {
                if (typeof e.preventDefault === 'function') e.preventDefault();
                if (typeof e.stopPropagation === 'function') e.stopPropagation();
                this._closeEraMobileYearEditor();
              }
            });
          }
          if (
            !this._eraMobDocBound &&
            typeof document !== 'undefined' &&
            typeof document.addEventListener === 'function'
          ) {
            this._eraMobDocBound = true;
            document.addEventListener('pointerdown', (e) => {
              const d = this._id && this._id('era-quiz-dock');
              if (
                d &&
                d.classList &&
                typeof d.classList.contains === 'function' &&
                d.classList.contains('is-era-mobile-year-editing') &&
                !(
                  e &&
                  e.target &&
                  typeof e.target.closest === 'function' &&
                  e.target.closest('#era-mobile-year-editor, #act-era-year-edit')
                )
              ) {
                this._closeEraMobileYearEditor();
              }
            });
          }
        }

        const scrubberBox = dock.querySelector('.era-dock-scrubber');
        const viewport = dock.querySelector('#era-ruler-viewport');
        const content = dock.querySelector('#era-ruler-content');
        const track = dock.querySelector('#era-ruler-track');

        if (track && !answered) {
          let activeId = null;
          let dragging = false;
          let rect = null;
          let mousePan = false;
          let hold = null;
          let panDir = 0;
          let panX = 0;
          const pid = (e) =>
            e && e.pointerId !== undefined ? e.pointerId : activeId !== null ? activeId : 'p';
          const vpRect = () =>
            (viewport &&
              typeof viewport.getBoundingClientRect === 'function' &&
              viewport.getBoundingClientRect()) ||
            track.getBoundingClientRect();
          const stopPan = () => {
            panDir = 0;
            if (this._eraRulerPanRaf !== null && this._eraRulerPanRaf !== undefined) {
              cancelAnimationFrame(this._eraRulerPanRaf);
              this._eraRulerPanRaf = null;
            }
            this._eraRulerPanActive = false;
          };
          const clearHold = () => {
            if (this._eraRulerHoldTimer) {
              clearTimeout(this._eraRulerHoldTimer);
              this._eraRulerHoldTimer = null;
            }
            stopPan();
            const h = hold;
            hold = null;
            return h;
          };
          const scrubAt = (cx) => {
            const r =
              mousePan || (hold && hold.z) || !(rect && rect.width)
                ? track.getBoundingClientRect()
                : rect;
            if (!r || r.width <= 0) return;
            const pct = Math.max(0, Math.min(100, ((cx - r.left) / r.width) * 100));
            const yr = this._eraPctToYear(pct);
            this._setEraGuessYear(yr, { fromInput: false, reveal: false });
          };
          const panStep = () => {
            this._eraRulerPanRaf = null;
            const v = q._rulerView;
            if (!panDir || !dragging || q.answered || q.finished || !v) {
              this._eraRulerPanActive = false;
              return;
            }
            const d = (v.end - v.start) * 0.012 * panDir;
            this._setEraRulerView(v.start + d, v.end + d);
            scrubAt(panX);
            if (Math.abs(q._rulerView.start - v.start) < 1e-9) {
              panDir = 0;
              this._eraRulerPanActive = false;
              return;
            }
            this._eraRulerPanActive = true;
            this._eraRulerPanRaf = requestAnimationFrame(panStep);
          };

          track.addEventListener(
            'touchstart',
            (e) => {
              if (e && e.cancelable !== false && typeof e.preventDefault === 'function') {
                e.preventDefault();
              }
            },
            { passive: false }
          );
          track.addEventListener('contextmenu', (e) => {
            if (e && typeof e.preventDefault === 'function') e.preventDefault();
          });
          track.addEventListener('selectstart', (e) => {
            if (e && typeof e.preventDefault === 'function') e.preventDefault();
          });

          track.addEventListener('pointerdown', (e) => {
            if (q.answered || q.finished) return;
            if (typeof e.button === 'number' && e.button !== 0) return;
            if (activeId !== null && pid(e) !== activeId) return;
            const r = track.getBoundingClientRect();
            if (!r || r.width <= 0) return;
            if (e.cancelable && typeof e.preventDefault === 'function') e.preventDefault();
            activeId = pid(e);
            dragging = true;
            clearHold();
            rect = r;
            const view = q._rulerView || { start: 0, end: 1 };
            mousePan = e.pointerType === 'mouse' && view.end - view.start < 1;
            if (track.classList) track.classList.add('is-dragging');
            if (typeof track.setPointerCapture === 'function' && e.pointerId !== undefined) {
              try {
                track.setPointerCapture(e.pointerId);
              } catch (_) {}
            }
            scrubAt(e.clientX);
            if (e.pointerType === 'touch') {
              const vr = vpRect();
              const prevView = { start: view.start, end: view.end };
              const p = Math.max(
                0,
                Math.min(1, (e.clientX - vr.left) / Math.max(1, vr.width))
              );
              const h = { x: e.clientX, x0: e.clientX, prev: prevView, z: false };
              hold = h;
              this._eraRulerHoldTimer = setTimeout(() => {
                this._eraRulerHoldTimer = null;
                if (!hold || hold !== h || !dragging || q.answered || q.finished) return;
                const curV = q._rulerView || { start: 0, end: 1 };
                const curSpan = curV.end - curV.start;
                const ns = Math.max(ERA_RULER_MIN_SPAN, curSpan / 8);
                const st = curV.start + p * (curSpan - ns);
                h.z = true;
                this._eraRulerHoldPrevView = prevView;
                this._setEraRulerView(st, st + ns);
                const vpEl = dock.querySelector('#era-ruler-viewport');
                const mobEl = dock.querySelector('.era-mobile-bubble');
                if (vpEl && vpEl.classList) vpEl.classList.add('is-hold-zoom');
                if (mobEl && mobEl.classList) mobEl.classList.add('is-hold-zoom');
                scrubAt(h.x);
              }, ERA_RULER_HOLD_ZOOM_DELAY_MS);
            }
          });

          track.addEventListener('pointermove', (e) => {
            if (!dragging || pid(e) !== activeId || q.answered || q.finished) return;
            if (hold) {
              hold.x = e.clientX;
              if (!hold.z && Math.abs(e.clientX - hold.x0) > 8) clearHold();
            }
            let cx = e.clientX;
            if (mousePan || (hold && hold.z)) {
              const vr = vpRect();
              const right = vr.left + vr.width;
              if (mousePan) cx = Math.max(vr.left, Math.min(right, cx));
              panX = cx;
              panDir = scrubberEdgeDirection(panX, vr, mousePan ? 48 : 24);
              if (!panDir) stopPan();
              else if (!this._eraRulerPanActive && this._eraRulerPanRaf == null) {
                this._eraRulerPanActive = true;
                this._eraRulerPanRaf = requestAnimationFrame(panStep);
              }
            }
            scrubAt(cx);
          });

          const stopDrag = (e, cancel) => {
            if (activeId === null || (e && pid(e) !== activeId)) return;
            activeId = null;
            const h = clearHold();
            if (!dragging) return;
            dragging = false;
            rect = null;
            if (track.classList) track.classList.remove('is-dragging');
            const vpEl = dock.querySelector('#era-ruler-viewport');
            const mobEl = dock.querySelector('.era-mobile-bubble');
            if (vpEl && vpEl.classList) vpEl.classList.remove('is-hold-zoom');
            if (mobEl && mobEl.classList) mobEl.classList.remove('is-hold-zoom');
            this._eraRulerHoldPrevView = null;
            if (h && h.z) {
              this._setEraRulerView(h.prev.start, h.prev.end);
            } else if (!cancel && !mousePan) {
              this._revealEraRulerYear();
            }
            mousePan = false;
            this._updateEraDockNeedleOnly();
          };
          track.addEventListener('pointerup', (e) => stopDrag(e, false));
          track.addEventListener('pointercancel', (e) => stopDrag(e, true));

          const wheelTarget = scrubberBox || viewport || track;
          if (wheelTarget && typeof wheelTarget.addEventListener === 'function') {
            wheelTarget.addEventListener(
              'wheel',
              (e) => {
                if (q.answered || q.finished) return;
                if (e.ctrlKey || e.metaKey) return;
                const dm = e.deltaMode;
                const dy = Number(e.deltaY) || 0;
                const dx = Number(e.deltaX) || 0;
                if (!dy && !dx) return;
                if (typeof e.preventDefault === 'function') e.preventDefault();
                if (typeof e.stopPropagation === 'function') e.stopPropagation();
                if (dragging) return;
                if (e.shiftKey || Math.abs(dx) > Math.abs(dy)) {
                  if (!viewport || !q._rulerView || q._rulerView.end - q._rulerView.start >= 1) {
                    return;
                  }
                  const delta = dx || dy;
                  viewport.scrollLeft +=
                    delta * (dm === 1 ? 16 : dm === 2 ? viewport.clientWidth || 300 : 1);
                  return;
                }
                const vr = vpRect();
                if (!vr || vr.width <= 0) return;
                const view = q._rulerView || { start: 0, end: 1 };
                const span = view.end - view.start;
                const unit = dm === 1 ? 18 : dm === 2 ? 240 : 1;
                const scaled = Math.max(-220, Math.min(220, dy * unit));
                const nextSpan = Math.max(
                  ERA_RULER_MIN_SPAN,
                  Math.min(1, span * Math.exp(scaled * 0.002))
                );
                if (Math.abs(nextSpan - span) < 1e-6) return;
                const cx = e.clientX != null ? e.clientX : vr.left + vr.width * 0.5;
                const p = Math.max(0, Math.min(1, (cx - vr.left) / vr.width));
                const nextStart = view.start + p * (span - nextSpan);
                this._setEraRulerView(nextStart, nextStart + nextSpan);
              },
              { passive: false }
            );
            wheelTarget.addEventListener('dblclick', () => {
              if (q.answered || q.finished) return;
              this._setEraRulerView(0, 1);
            });
          }

          if (viewport && content && typeof viewport.addEventListener === 'function') {
            viewport.addEventListener('scroll', () => {
              if (!content.clientWidth || !q._rulerView) return;
              const span = q._rulerView.end - q._rulerView.start;
              if (span >= 1) return;
              const start = Math.max(
                0,
                Math.min(1 - span, viewport.scrollLeft / content.clientWidth)
              );
              q._rulerView = { start, end: start + span };
              this._syncEraZoomTicks();
              const curPct = this._eraYearToPct(
                q.guessYear != null ? q.guessYear : ERA_DEFAULT_GUESS
              );
              this._positionEraFloatBubble(
                q.answered && cur
                  ? (this._eraYearToPct(cur.startYear) + this._eraYearToPct(cur.endYear)) * 0.5
                  : curPct
              );
            });
          }
        }
      }
      this._setEraRulerView(q._rulerView.start, q._rulerView.end);
    }

    _updateEraDockNeedleOnly({ fromInput = false } = {}) {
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
      const bubbleText = guessDynLbl ? `${yearLbl} · ${guessDynLbl}` : yearLbl;

      const floatBubble = dock.querySelector('.era-float-bubble');
      if (floatBubble && !q.answered) {
        floatBubble.textContent = bubbleText;
        this._positionEraFloatBubble(guessPct);
      }
      const mobBubble = dock.querySelector('.era-mobile-bubble');
      if (mobBubble) {
        const mobMain =
          typeof mobBubble.querySelector === 'function'
            ? mobBubble.querySelector('.era-mob-main')
            : null;
        if (mobMain) {
          mobMain.textContent = bubbleText;
        } else {
          mobBubble.textContent = bubbleText;
        }
      }
      if (!fromInput) {
        const yearInput = dock.querySelector('#inp-era-year');
        if (yearInput) yearInput.value = String(guessYear);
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
      this._clearEraRulerHold();
      this._closeEraMobileYearEditor();
      const q = this.challenge;
      if (!q || q.variant !== 'era' || q.answered || q.index >= q.deck.length) return;
      q._rulerView = { start: 0, end: 1 };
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
      if (q.isDaily && q.dailyDate && typeof this._saveDailyProgress === 'function') {
        this._saveDailyProgress('era', q.dailyDate, {
          index: q.index + 1,
          score: q.score,
          history: q.history.map((e) =>
            e
              ? {
                  guessYear: e.guessYear,
                  errYears: e.errYears,
                  dir: e.dir,
                  basePts: e.basePts,
                  pts: e.pts,
                  hintUsed: e.hintUsed,
                }
              : null
          ),
        });
      }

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
        verdictEl.innerHTML =
          `<div class="era-verdict-row">${scoreBadge}<span class="era-verdict-headline">${escHtml(comment)} ${dirLbl}</span>${hintBadge}</div>` +
          `<div class="era-answer-meta">${escHtml(
            isEn ? `${spanLbl} · ${eraLbl}` : `${spanLbl} · ${eraLbl}`
          )}</div>` +
          (rawOverview ? `<div class="era-answer-note">${escHtml(rawOverview)}</div>` : '');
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
      const bestYear = this._clampYearToDynasty(best.dynasty, best.focusYear);
      if (this.locale === 'en') {
        const dynEn = this.dynastyName(best.dynasty);
        const yrEn = formatYearShort(this, bestYear);
        const tag = bestErr === 0 ? 'Exact Span' : 'Closest';
        return `Mean error ${avgErr} yr · ${tag} ${dynEn} (${yrEn}, ${bestErr} yr) — Scorecard poster ready.`;
      }
      const dynZh = this._zh(this.dynastyBadge(best.dynasty));
      const yrZh = formatYearShort(this, bestYear);
      const tagZh = bestErr === 0 ? '正中当期' : '最佳';
      return this._zh(
        `均差 ${avgErr} 年 · ${tagZh} ${dynZh}（${yrZh} · ${bestErr} 年）—— 已备好你的断代藏书票`
      );
    }

    _finishEraChallenge() {
      this._clearEraRulerHold();
      this._closeEraMobileYearEditor();
      const q = this.challenge;
      if (!q || q.variant !== 'era') return;
      q._rulerView = { start: 0, end: 1 };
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

      const histAll = Array.isArray(q.history) ? q.history.filter((e) => e && e.dynasty) : [];
      const avgErr = histAll.length
        ? Math.round(histAll.reduce((acc, e) => acc + (Number(e.errYears) || 0), 0) / histAll.length)
        : 0;
      if (q.isDaily && q.dailyDate && !q._dailyRecorded) {
        if (
          typeof this._readDailyRecord === 'function' &&
          this._readDailyRecord('era', q.dailyDate)
        ) {
          q.isDaily = false;
          q.dailyDate = '';
        } else if (typeof this._recordDailyFinish === 'function') {
          this._recordDailyFinish('era', q.dailyDate, {
            score: q.score,
            avgErr,
            pts: histAll.map((e) => e.pts),
          });
          q._dailyRecorded = true;
        }
      }

      if (typeof this._syncChallengeModeVisuals === 'function') {
        this._syncChallengeModeVisuals();
      }
      this._id('challenge-step').textContent =
        this.locale === 'en' ? 'Complete' : this._zh('已完赛');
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
              const recapYear = this._clampYearToDynasty(e.dynasty, e.focusYear);
              const yrLbl = formatYearShort(this, recapYear);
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
                `<button type="button" class="era-recap-pill" data-year="${recapYear}" title="${escHtml(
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

      const copyBtn = this._id('act-copy-quiz-text');
      if (copyBtn) {
        copyBtn.textContent = this.locale === 'en' ? 'Copy Score' : this._zh('复制战绩');
        copyBtn.classList.remove('is-hidden');
        copyBtn.onclick = () =>
          typeof this._copyQuizShareText === 'function' && this._copyQuizShareText(copyBtn);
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
        nextBtn.textContent = q.isDaily
          ? this.locale === 'en'
            ? 'Free Play'
            : this._zh('自由练习')
          : this.uiStr('quiz_again', '再来一局');
        nextBtn.onclick = () => {
          nextBtn.onclick = null;
          this.startEraChallenge({ freePractice: true });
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
      const target = e && e.target;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return false;
      }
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
        const dock = this._id('era-quiz-dock');
        const nextBtn =
          (dock && typeof dock.querySelector === 'function' && dock.querySelector('#act-era-dock-submit')) ||
          this._id('act-era-dock-submit') ||
          this._id('act-next-round');
        if (nextBtn) {
          if (typeof nextBtn.click === 'function') nextBtn.click();
          else if (typeof nextBtn.onclick === 'function') nextBtn.onclick();
        }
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
