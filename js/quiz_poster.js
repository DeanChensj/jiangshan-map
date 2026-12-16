/**
 * Route A Locate Quiz Result Poster Renderer & Share Modal for Jiangshan Atlas (江山时序).
 * Lazy-loaded on demand when clicking "分享战绩图" on the quiz completion card so
 * first-paint bundle size stays unchanged and geometry stays single-source-of-truth.
 */
(function () {
  'use strict';

  const POSTER_W = 750;
  const POSTER_H = 1000;
  const SHARE_URL_DISPLAY = 'deanchen.me/jiangshan-map/?quiz=locate';
  const SHARE_URL_ERA_DISPLAY = 'deanchen.me/jiangshan-map/?quiz=era';
  const TERRAIN_ASSET_PATH = 'assets/terrain_relief_mobile.webp';
  const POSTER_RIVER_NAMES = new Set([
    'Jinsha',
    'Chang Jiang',
    'Yangtze',
    'Yangtze Estuary',
    'Huang',
  ]);

  // ISO-18004 Version 3-L (29x29) encoding https://deanchen.me/jiangshan-map/?quiz=locate
  const QR_MATRIX = [
    '11111110010010010011001111111',
    '10000010001111111101101000001',
    '10111010111010001000101011101',
    '10111010011100111010001011101',
    '10111010001001110111001011101',
    '10000010010001011011001000001',
    '11111110101010101010101111111',
    '00000000111011101100000000000',
    '11101111101101010101111000100',
    '11101100101100100100111001001',
    '11011010110001100100001000111',
    '00011000000101001110101010010',
    '00001110000011111101111001011',
    '10110100100110100110011001001',
    '01101010010110001110000111011',
    '01101001011011110111110101010',
    '11001011010111000100111001011',
    '01001101000100001000111001101',
    '10011111001000000010011110011',
    '01111000011111010101100001010',
    '10111011000011001101111110000',
    '00000000011010001101100010111',
    '11111110100011000011101011011',
    '10000010101111111110100011011',
    '10111010101001011100111110010',
    '10111010000011001001100110111',
    '10111010101001100101000111001',
    '10000010100101111101101100010',
    '11111110110011011110100110011',
  ];

  // ISO-18004 Version 3-L (29x29) encoding https://deanchen.me/jiangshan-map/?quiz=era
  const QR_MATRIX_ERA = [
    '11111110110000101011101111111',
    '10000010000000001100001000001',
    '10111010100111101011001011101',
    '10111010110101111101001011101',
    '10111010111101111001001011101',
    '10000010010011000111001000001',
    '11111110101010101010101111111',
    '00000000010100011101100000000',
    '11110010100000110110010011101',
    '01100101110001100011111110001',
    '11110111100001101010000110110',
    '10110001100111010010110110001',
    '00011010110101000101000001100',
    '00110001001101010111101000111',
    '10110111010011101101100100111',
    '00001001010010110000110010010',
    '11111011010101001010110111010',
    '01001100000011010100100101110',
    '10001110000110111010100110100',
    '00111100011010000100010000100',
    '01010111100110101110111111100',
    '00000000100010101010100011111',
    '11111110010111101101101011010',
    '10000010000001000010100011010',
    '10111010000011100100111110111',
    '10111010110110111000010111001',
    '10111010110101000110100100101',
    '10000010100100111010101011010',
    '11111110111000110000101000010',
  ];

  // 46-point RDP-simplified outer ring of 蒙古人民共和国 from s_roc_d so the poster
  // renders the exact northern Halaha silhouette immediately without downloading roc.js (227 KB).
  const FALLBACK_MONGOLIA_RING = [
    [89.2, 49.6],
    [90.0, 50.3],
    [91.1, 50.5],
    [92.2, 50.8],
    [97.4, 49.8],
    [97.9, 50.0],
    [98.2, 50.2],
    [97.9, 51.2],
    [98.3, 51.6],
    [98.9, 52.0],
    [102.1, 51.4],
    [102.5, 50.6],
    [102.6, 50.5],
    [103.4, 50.2],
    [106.3, 50.4],
    [109.4, 49.3],
    [112.5, 49.5],
    [114.1, 50.3],
    [116.6, 50.0],
    [115.7, 47.7],
    [118.1, 48.0],
    [119.8, 47.0],
    [119.4, 46.7],
    [116.7, 46.4],
    [115.9, 45.6],
    [113.8, 44.9],
    [112.0, 45.1],
    [111.4, 44.6],
    [111.9, 43.8],
    [110.3, 42.8],
    [104.8, 41.6],
    [101.7, 42.6],
    [96.4, 42.8],
    [95.3, 44.3],
    [93.1, 45.1],
    [91.6, 45.1],
    [90.0, 45.4],
    [90.0, 46.0],
    [91.1, 46.3],
    [91.2, 46.6],
    [90.0, 46.9],
    [90.0, 47.9],
    [88.1, 48.8],
    [87.9, 49.2],
    [88.6, 49.5],
    [89.2, 49.6],
  ];

  const DEG = Math.PI / 180;
  const RAD_TO_DEG = 180 / Math.PI;
  const SERIF =
    '"Noto Serif SC", "Songti SC", "STSong", "SimSun", "NSimSun", "Noto Serif CJK SC", Georgia, serif';
  const CALLI = '"Ma Shan Zheng", "Kaiti SC", "STKaiti", "KaiTi", "BiauKai", ' + SERIF;
  const CALLI_HANT = '"Kaiti SC", "STKaiti", "KaiTi", "BiauKai", ' + SERIF;
  const SANS =
    '"Noto Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

  let terrainCache = null;
  let terrainLoadPromise = null;
  let lastRenderState = null;
  let modalCtrlRef = null;
  let modalRefs = null;
  let escListenerAttached = false;
  let copyTimer = null;

  function loadTerrainImage() {
    if (terrainCache && terrainCache.complete && terrainCache.naturalWidth > 0) {
      return Promise.resolve(terrainCache);
    }
    if (typeof Image === 'undefined') return Promise.resolve(null);
    if (!terrainLoadPromise) {
      terrainLoadPromise = new Promise((resolve) => {
        const img = new Image();
        let settled = false;
        const finish = (val) => {
          if (settled) return;
          settled = true;
          if (!val) terrainLoadPromise = null;
          resolve(val);
        };
        const timer = setTimeout(() => finish(null), 3500);
        img.onload = () => {
          clearTimeout(timer);
          terrainCache = img;
          finish(img);
        };
        img.onerror = () => {
          clearTimeout(timer);
          finish(null);
        };
        img.src = TERRAIN_ASSET_PATH;
      });
    }
    return terrainLoadPromise;
  }

  function ensurePosterAssets() {
    return loadTerrainImage();
  }

  function zhText(ctrl, text) {
    if (!text || typeof text !== 'string') return text || '';
    if (ctrl && typeof ctrl._zh === 'function') return ctrl._zh(text);
    return text;
  }

  function uiLabel(ctrl, key, fallback) {
    if (ctrl && typeof ctrl.uiStr === 'function') return ctrl.uiStr(key, fallback);
    return fallback;
  }

  function formatAncZh(ctrl, settlement) {
    const raw = settlement ? settlement.ancient : '';
    const stripped =
      ctrl && typeof ctrl._stripPromptParenthetical === 'function'
        ? ctrl._stripPromptParenthetical(raw)
        : String(raw || '').replace(/（[^）]*）|\([^)]*\)/g, '').trim();
    return zhText(ctrl, stripped);
  }

  function formatAncEn(ctrl, dynasty, settlement) {
    const raw = settlement && settlement.ancientEn
      ? settlement.ancientEn
      : dynasty && (dynasty.key === 'roc' || dynasty.key === 'prc')
        ? ctrl && typeof ctrl.trModernCity === 'function'
          ? ctrl.trModernCity(settlement.ancient)
          : settlement.ancient
        : ctrl && typeof ctrl.trTerm === 'function'
          ? ctrl.trTerm(settlement && settlement.ancient)
          : settlement && settlement.ancient;
    return ctrl && typeof ctrl._stripPromptParenthetical === 'function'
      ? ctrl._stripPromptParenthetical(raw)
      : String(raw || '').replace(/\s*\([^)]*\)/g, '').trim();
  }

  function formatDynEn(ctrl, dynasty) {
    if (!dynasty) return '';
    const enDyn =
      ctrl && ctrl.enLocale && ctrl.enLocale.dynasties && ctrl.enLocale.dynasties[dynasty.key];
    const shortName = (enDyn && (enDyn.short || enDyn.name)) || dynasty.title || dynasty.key || '';
    return shortName === 'Warring States' ? 'Warring' : shortName;
  }

  function rankMetaForScore(ctrl, score, variant) {
    const isEra = variant === 'era';
    let key = isEra ? 'era_title_0' : 'title_0';
    let fallback = isEra ? '国子监生 · 不妨多览史志' : '江湖行客 · 不妨多逛逛时间轴';
    if (score >= 85) {
      key = isEra ? 'era_title_850' : 'title_850';
      fallback = isEra ? '翰林学士 · 贯通古今' : '太史令 · 舆图大家';
    } else if (score >= 65) {
      key = isEra ? 'era_title_650' : 'title_650';
      fallback = isEra ? '翰林编修 · 谙熟兴替' : '职方郎中 · 熟稔疆理';
    } else if (score >= 40) {
      key = isEra ? 'era_title_400' : 'title_400';
      fallback = isEra ? '翰林检讨 · 略识历代' : '州郡从事 · 略通古今';
    }
    const raw = uiLabel(ctrl, key, fallback);
    const sepIdx = raw.indexOf(' · ');
    if (sepIdx === -1) return { rankTitle: raw, rankSub: '' };
    return {
      rankTitle: raw.slice(0, sepIdx).trim(),
      rankSub: raw.slice(sepIdx + 3).trim(),
    };
  }

  function sealCharsForScore(ctrl, score, variant) {
    if (variant === 'era') {
      if (score >= 85) return zhText(ctrl, '翰林学士');
      if (score >= 65) return zhText(ctrl, '翰林编修');
      if (score >= 40) return zhText(ctrl, '翰林检讨');
      return zhText(ctrl, '国子监生');
    }
    if (score >= 85) return zhText(ctrl, '太史令印');
    if (score >= 65) return zhText(ctrl, '职方郎中');
    if (score >= 40) return zhText(ctrl, '州郡从事');
    return zhText(ctrl, '江湖行客');
  }

  function formatPosterYear(en, ctrl, y) {
    const n = Math.round(y);
    if (en) return n <= 0 ? `${-n || 1} BCE` : `${n} CE`;
    return zhText(ctrl, n <= 0 ? `前${-n || 1}年` : `${n}年`);
  }

  function formatPosterSpan(en, ctrl, sY, eY) {
    if (sY === eY) return formatPosterYear(en, ctrl, sY);
    if (en) {
      const s = sY <= 0 ? `${-sY || 1} BCE` : `${sY}`;
      const e = eY <= 0 ? `${-eY || 1} BCE` : `${eY} CE`;
      return `${s}–${e}`;
    }
    const s = sY <= 0 ? `前${-sY || 1}` : `${sY}`;
    const e = eY <= 0 ? `前${-eY || 1}` : `${eY}`;
    return zhText(ctrl, `${s}—${e}年`);
  }

  function buildPosterData(ctrl) {
    const q = (ctrl && ctrl.challenge) || {};
    const deck = Array.isArray(q.deck) ? q.deck : [];
    const history = Array.isArray(q.history) ? q.history : [];
    const locale = (ctrl && ctrl.locale) || 'zh';
    const en = locale === 'en';
    const variant = q.variant === 'era' ? 'era' : 'locate';
    const total = Number(q.score) || 0;
    const roundCount = deck.length || history.length || 5;
    const maxTotal = roundCount * 20;
    const rank = rankMetaForScore(ctrl, total, variant);

    if (variant === 'era') {
      const items = [];
      for (let i = 0; i < history.length; i++) {
        const entry = history[i];
        if (!entry || !entry.dynasty) continue;
        const d = entry.dynasty;
        const focusYear = Number(entry.focusYear) || d.focusYear || d.fromYear;
        items.push({
          idx: i + 1,
          dynKey: d.key || '',
          dynZh: zhText(ctrl, d.badge || d.title || ''),
          dynEn: formatDynEn(ctrl, d),
          startYear: Number(entry.startYear) || d.fromYear,
          endYear: Number(entry.endYear) || d.toYear,
          focusYear: ctrl._clampYearToDynasty(d, focusYear),
          guessYear: Number(entry.guessYear) || 0,
          errYears: Math.round(Number(entry.errYears) || 0),
          dir: Number(entry.dir) || 0,
          pts: Number(entry.pts) || 0,
          hintUsed: Boolean(entry.hintUsed),
        });
      }
      const avgErr = items.length
        ? Math.round(items.reduce((acc, it) => acc + it.errYears, 0) / items.length)
        : 0;
      const best = items.length
        ? items.reduce(
            (a, b) => (b.pts > a.pts || (b.pts === a.pts && b.errYears < a.errYears) ? b : a),
            items[0]
          )
        : null;
      const worst =
        items.length > 1
          ? items.reduce(
              (a, b) =>
                b.errYears > a.errYears || (b.errYears === a.errYears && b.pts < a.pts) ? b : a,
              items[0]
            )
          : null;
      return {
        variant: 'era',
        locale,
        en,
        isDaily: Boolean(q.isDaily),
        dailyDate: q.dailyDate || '',
        items,
        total,
        maxTotal,
        roundCount,
        avgErr,
        best,
        worst,
        sealText: sealCharsForScore(ctrl, total, variant),
        rankTitle: rank.rankTitle,
        rankSub: rank.rankSub,
      };
    }

    const items = [];
    for (let i = 0; i < history.length; i++) {
      const entry = history[i];
      if (!entry || !entry.settlement) continue;
      const d = entry.dynasty || {};
      const s = entry.settlement;
      if (!Array.isArray(s.coord) || !Array.isArray(entry.guess)) continue;
      items.push({
        idx: i + 1,
        dynKey: d.key || '',
        dynZh: zhText(ctrl, d.badge || d.title || ''),
        dynEn: formatDynEn(ctrl, d),
        ancZh: formatAncZh(ctrl, s),
        ancEn: formatAncEn(ctrl, d, s),
        ans: s.coord,
        guess: entry.guess,
        km: Math.round(Number(entry.km) || 0),
        pts: Number(entry.pts) || 0,
      });
    }

    const avgKm = items.length
      ? Math.round(items.reduce((acc, it) => acc + it.km, 0) / items.length)
      : 0;
    const best = items.length
      ? items.reduce((a, b) => (b.km < a.km ? b : a), items[0])
      : null;
    const worst =
      items.length > 1
        ? items.reduce((a, b) => (b.km > a.km ? b : a), items[0])
        : null;

    return {
      variant: 'locate',
      locale,
      en,
      isDaily: Boolean(q.isDaily),
      dailyDate: q.dailyDate || '',
      items,
      total,
      maxTotal,
      roundCount,
      avgKm,
      best,
      worst,
      sealText: sealCharsForScore(ctrl, total, variant),
      rankTitle: rank.rankTitle,
      rankSub: rank.rankSub,
    };
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawParchmentBase(ctx, W, H, inset) {
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#f8f3e8');
    grad.addColorStop(1, '#efe6d5');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    let seed = 4032026;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(130,108,82,0.032)' : 'rgba(255,252,245,0.22)';
      ctx.fillRect(rand() * W, rand() * H, 1.4, 1.4);
    }

    // Ex Libris woodblock double-line border + corner blocks
    ctx.strokeStyle = 'rgba(43, 38, 34, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(inset + 0.75, inset + 0.75, W - inset * 2 - 1.5, H - inset * 2 - 1.5);

    const inner = inset + 5;
    ctx.strokeStyle = 'rgba(43, 38, 34, 0.14)';
    ctx.lineWidth = 0.75;
    ctx.strokeRect(inner + 0.375, inner + 0.375, W - inner * 2 - 0.75, H - inner * 2 - 0.75);

    ctx.strokeStyle = 'rgba(43, 38, 34, 0.20)';
    ctx.lineWidth = 0.85;
    for (const [cx, cy] of [
      [inset, inset],
      [W - inset - 5, inset],
      [inset, H - inset - 5],
      [W - inset - 5, H - inset - 5],
    ]) {
      ctx.strokeRect(cx + 0.425, cy + 0.425, 4.15, 4.15);
    }
  }

  function drawHeader(ctx, ctrl, data, yDiv) {
    const en = data.en;
    const calliFont = data.locale === 'zh-tw' ? CALLI_HANT : CALLI;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#b5452f';
    ctx.font = en ? `700 24px ${SERIF}` : `400 30px ${calliFont}`;
    const brand = en ? uiLabel(ctrl, 'brand_seal', 'Jiangshan Atlas') : zhText(ctrl, '江山时序');
    const brandTitle = en && brand === '江山时序' ? 'Jiangshan Atlas' : brand;
    ctx.fillText(brandTitle, 48, 65);
    const bw = ctx.measureText(brandTitle).width;

    ctx.fillStyle = '#5d554c';
    ctx.font = `500 15px ${SERIF}`;
    ctx.fillText(
      data.variant === 'era'
        ? en
          ? '·  Era Guess'
          : zhText(ctrl, '·  看图断代小试')
        : en
          ? '·  Locate Quiz'
          : zhText(ctrl, '·  舆图寻址小试'),
      48 + bw + 12,
      66
    );

    ctx.textAlign = 'right';
    if (data.isDaily && data.dailyDate) {
      const dotDate = String(data.dailyDate).replace(/-/g, '.');
      const badgeTxt = en ? `Daily · ${dotDate}` : zhText(ctrl, `今日同卷 · ${dotDate}`);
      ctx.font = `600 13.5px ${SERIF}`;
      const tw = ctx.measureText(badgeTxt).width;
      const padX = 11;
      const pillW = tw + padX * 2;
      const pillH = 26;
      const px = 702 - pillW;
      const py = 66 - pillH / 2;
      ctx.fillStyle = 'rgba(181, 69, 47, 0.10)';
      roundRectPath(ctx, px, py, pillW, pillH, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(181, 69, 47, 0.42)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#b5452f';
      ctx.textAlign = 'center';
      ctx.fillText(badgeTxt, px + pillW / 2, 66.5);
    } else {
      ctx.font = `500 13.5px ${SERIF}`;
      ctx.fillStyle = '#8d847a';
      const roundZh = data.roundCount === 5 ? '五' : data.roundCount === 10 ? '十' : String(data.roundCount);
      ctx.fillText(
        data.variant === 'era'
          ? en
            ? `Free Play · ${data.roundCount} Rounds`
            : zhText(ctrl, `自由练习 · ${roundZh}图断代`)
          : en
            ? `Free Play · ${data.roundCount} Rounds`
            : zhText(ctrl, `自由练习 · ${roundZh}题定疆理`),
        702,
        66
      );
    }

    ctx.strokeStyle = 'rgba(43,38,34,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(48, yDiv);
    ctx.lineTo(702, yDiv);
    ctx.stroke();
  }

  function collectLandGroups(ctrl) {
    const chinaRings = [];
    const neighborRings = [];
    const pushShape = (shape, target) => {
      if (!shape || !shape.coordinates) return;
      if (shape.type === 'Polygon') {
        if (shape.coordinates[0] && shape.coordinates[0].length >= 3) {
          target.push(shape.coordinates[0]);
        }
      } else if (shape.type === 'MultiPolygon') {
        for (const poly of shape.coordinates) {
          if (poly && poly[0] && poly[0].length >= 3) target.push(poly[0]);
        }
      }
    };

    const provs = typeof window !== 'undefined' ? window.PROVINCE_OUTLINES : null;
    if (Array.isArray(provs)) {
      for (const p of provs) {
        if (!p || String(p.code) === '100000_JD') continue;
        const polyList = p.rings;
        if (!Array.isArray(polyList)) continue;
        for (const poly of polyList) {
          if (poly && poly[0] && poly[0].length >= 3) chinaRings.push(poly[0]);
        }
      }
    }

    const snaps = ctrl && ctrl.snapshots;
    if (snaps && Array.isArray(snaps.neighbors)) {
      for (const nb of snaps.neighbors) {
        if (nb && nb.shape) pushShape(nb.shape, neighborRings);
      }
    }

    const rocSnap = snaps && snaps.s_roc_d;
    const mongoliaPol =
      rocSnap && Array.isArray(rocSnap.polities)
        ? rocSnap.polities.find((p) => p && p.title === '蒙古人民共和国')
        : null;
    if (mongoliaPol && mongoliaPol.shape) {
      pushShape(mongoliaPol.shape, neighborRings);
    } else {
      neighborRings.push(FALLBACK_MONGOLIA_RING);
    }

    return {
      chinaRings,
      neighborRings,
      allRings: chinaRings.concat(neighborRings),
    };
  }

  function collectPosterRivers(ctrl) {
    const lines = [];
    const hydro = (ctrl && ctrl.hydroData) || (typeof window !== 'undefined' ? window.HYDRO_DATA : null);
    const rivers = hydro && Array.isArray(hydro.rivers) ? hydro.rivers : [];
    for (const riv of rivers) {
      if (!riv || !POSTER_RIVER_NAMES.has(riv.name)) continue;
      if (riv.vanish !== undefined && riv.vanish < 2000) continue;
      for (const seg of riv.lines || []) {
        if (Array.isArray(seg) && seg.length >= 2) lines.push(seg);
      }
    }
    return lines;
  }

  function createProjector(ctrl, mx, my, mw, mh, items) {
    const proj = ctrl && ctrl.projector;
    let toSvg;
    if (proj && typeof proj.toScreen === 'function') {
      toSvg = ([lng, lat]) => proj.toScreen(lng, lat);
    } else {
      const latToMerc = (lat) => Math.log(Math.tan(Math.PI * 0.25 + lat * DEG * 0.5));
      const B = { west: 66, east: 142, south: 14, north: 55 };
      const spanLng = B.east - B.west;
      const spanLat = (latToMerc(B.north) - latToMerc(B.south)) * RAD_TO_DEG;
      const mScale = Math.min(1000 / spanLng, 700 / spanLat);
      const mPadX = (1000 - spanLng * mScale) * 0.5;
      const mPadY = (700 - spanLat * mScale) * 0.5;
      const northMerc = latToMerc(B.north);
      toSvg = ([lng, lat]) => [
        (lng - B.west) * mScale + mPadX,
        (northMerc - latToMerc(lat)) * RAD_TO_DEG * mScale + mPadY,
      ];
    }

    const FULL_X0 = 32;
    const FULL_Y0 = 16;
    const FULL_W = 944;
    const FULL_H = 618;
    let vx0 = FULL_X0;
    let vy0 = FULL_Y0;
    let vw = FULL_W;
    let vh = FULL_H;

    if (Array.isArray(items) && items.length) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const it of items) {
        if (!it || !Array.isArray(it.ans)) continue;
        const [ax, ay] = toSvg(it.ans);
        minX = Math.min(minX, ax);
        maxX = Math.max(maxX, ax);
        minY = Math.min(minY, ay);
        maxY = Math.max(maxY, ay);
        if (Array.isArray(it.guess)) {
          const [rawGx, rawGy] = toSvg(it.guess);
          const gx = Math.max(FULL_X0, Math.min(FULL_X0 + FULL_W, rawGx));
          const gy = Math.max(FULL_Y0, Math.min(FULL_Y0 + FULL_H, rawGy));
          minX = Math.min(minX, gx);
          maxX = Math.max(maxX, gx);
          minY = Math.min(minY, gy);
          maxY = Math.max(maxY, gy);
        }
      }
      if (Number.isFinite(minX) && Number.isFinite(minY)) {
        const aspect = mw / mh;
        const padX = Math.max(72, (maxX - minX) * 0.24);
        const padY = Math.max(54, (maxY - minY) * 0.24);
        const MIN_VW = 430;
        let w = Math.max(MIN_VW, maxX - minX + padX * 2);
        let h = Math.max(MIN_VW / aspect, maxY - minY + padY * 2);
        if (w / h > aspect) h = w / aspect;
        else w = h * aspect;
        if (w < FULL_W * 0.82 && h < FULL_H * 0.92) {
          const cx = (minX + maxX) * 0.5;
          const cy = (minY + maxY) * 0.5;
          vx0 = Math.max(FULL_X0, Math.min(FULL_X0 + FULL_W - w, cx - w * 0.5));
          vy0 = Math.max(FULL_Y0, Math.min(FULL_Y0 + FULL_H - h, cy - h * 0.5));
          vw = w;
          vh = h;
        }
      }
    }

    const fitScale = Math.min(mw / vw, mh / vh);
    const fitOx = (mw - vw * fitScale) * 0.5 - vx0 * fitScale;
    const fitOy = (mh - vh * fitScale) * 0.5 - vy0 * fitScale;
    const svgToLocal = ([sx, sy]) => [fitOx + sx * fitScale, fitOy + sy * fitScale];
    const projLocal = (coord) => svgToLocal(toSvg(coord));
    const projBox = (coord) => {
      const p = projLocal(coord);
      return [mx + p[0], my + p[1]];
    };
    return { fitScale, svgToLocal, projLocal, projBox };
  }

  function drawSealStamp(ctx, cx, cy, size, text) {
    const chars = Array.from(String(text || '').slice(0, 4));
    while (chars.length < 4) chars.push('印');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.045);

    const half = size * 0.5;
    roundRectPath(ctx, -half, -half, size, size, 4);
    ctx.fillStyle = 'rgba(176, 46, 36, 0.90)';
    ctx.fill();

    ctx.strokeStyle = 'rgba(247, 242, 231, 0.86)';
    ctx.lineWidth = 1.4;
    roundRectPath(ctx, -half + 2.8, -half + 2.8, size - 5.6, size - 5.6, 2.2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -half + 4);
    ctx.lineTo(0, half - 4);
    ctx.moveTo(-half + 4, 0);
    ctx.lineTo(half - 4, 0);
    ctx.strokeStyle = 'rgba(247, 242, 231, 0.34)';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    ctx.fillStyle = '#f8f3e8';
    ctx.font = `700 ${Math.round(size * 0.34)}px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const q = size * 0.225;
    // Traditional seal order: top-right, bottom-right, top-left, bottom-left
    ctx.fillText(chars[0], q, -q + 0.5);
    ctx.fillText(chars[1], q, q + 0.5);
    ctx.fillText(chars[2], -q, -q + 0.5);
    ctx.fillText(chars[3], -q, q + 0.5);
    ctx.restore();
  }

  function boxesOverlap(a, b, pad) {
    const p = pad || 0;
    return (
      a.x < b.x + b.w + p &&
      a.x + a.w + p > b.x &&
      a.y < b.y + b.h + p &&
      a.y + a.h + p > b.y
    );
  }

  function drawHero(ctx, ctrl, data) {
    const en = data.en;
    ctx.font = `500 16px ${SANS}`;
    const denom = `/ ${data.maxTotal}`;
    const denomW = ctx.measureText(denom).width;
    ctx.font = `700 50px ${SERIF}`;
    const scoreStr = String(data.total);
    const scoreNumW = ctx.measureText(scoreStr).width;
    const scoreLeftX = 702 - denomW - 7 - scoreNumW;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#2b2622';
    ctx.font = en ? `700 32px ${SERIF}` : `700 44px ${SERIF}`;
    const mainTitle = data.rankTitle;
    const maxTitleW = Math.max(180, scoreLeftX - 110);
    ctx.fillText(mainTitle, 48, en ? 158 : 162, maxTitleW);

    const titleW = Math.min(ctx.measureText(mainTitle).width, maxTitleW);
    let drawnSubW = 0;
    if (data.rankSub) {
      ctx.fillStyle = '#5d554c';
      ctx.font = en ? `500 15.5px ${SERIF}` : `500 19px ${SERIF}`;
      if (en) {
        ctx.fillText(data.rankSub, 48, 182, Math.max(180, scoreLeftX - 64));
      } else {
        const subTxt = `·  ${data.rankSub}`;
        const subMaxW = Math.max(40, scoreLeftX - 66 - (48 + titleW + 12));
        if (subMaxW >= 48) {
          drawnSubW = Math.min(ctx.measureText(subTxt).width, subMaxW);
          ctx.fillText(subTxt, 48 + titleW + 12, 160, subMaxW);
        }
      }
    }

    const sealCx = en
      ? Math.min(scoreLeftX - 34, 48 + titleW + 30)
      : Math.min(scoreLeftX - 34, 48 + titleW + (drawnSubW ? 12 + drawnSubW : 0) + 32);
    const sealCy = en ? 148 : 149;
    drawSealStamp(ctx, sealCx, sealCy, 42, data.sealText);

    const ySum = en ? 206 : 198;
    const roundZh =
      data.roundCount === 5 ? '五' : data.roundCount === 10 ? '十' : String(data.roundCount);
    ctx.font = data.variant === 'era' ? `500 15px ${SANS}` : `500 14px ${SANS}`;
    if (data.variant === 'era') {
      const baseText = en
        ? `Mean Error ${data.avgErr} yr`
        : zhText(ctrl, `${roundZh}题均差 ${data.avgErr} 年`);
      ctx.fillStyle = '#7a7066';
      ctx.fillText(baseText, 48, ySum);
      let curX = 48 + ctx.measureText(baseText).width;
      if (data.best) {
        const sep1 = '  ·  ';
        ctx.fillStyle = '#9a8f82';
        ctx.fillText(sep1, curX, ySum);
        curX += ctx.measureText(sep1).width;
        const isExact = data.best.errYears === 0;
        const yrLbl = formatPosterYear(en, ctrl, data.best.focusYear);
        const bestText = en
          ? isExact
            ? `Exact ${data.best.dynEn} (${yrLbl})`
            : `Best ${data.best.dynEn} (${yrLbl}) ${data.best.errYears} yr`
          : zhText(
              ctrl,
              isExact
                ? `正中当期 ${data.best.dynZh}·${yrLbl}`
                : `最佳 ${data.best.dynZh}·${yrLbl} ${data.best.errYears}年`
            );
        ctx.font = isExact ? `600 15px ${SANS}` : `500 15px ${SANS}`;
        ctx.fillStyle = isExact ? '#b5452f' : '#5d554c';
        ctx.fillText(bestText, curX, ySum);
        curX += ctx.measureText(bestText).width;
      }
      if (
        data.worst &&
        data.best &&
        data.worst !== data.best &&
        data.worst.errYears >= 40 &&
        curX < 540
      ) {
        const sep2 = '  ·  ';
        ctx.font = `500 15px ${SANS}`;
        ctx.fillStyle = '#9a8f82';
        ctx.fillText(sep2, curX, ySum);
        curX += ctx.measureText(sep2).width;
        const worstText = en
          ? `Farthest ${data.worst.dynEn} ${data.worst.errYears} yr`
          : zhText(ctrl, `最偏 ${data.worst.dynZh} ${data.worst.errYears}年`);
        ctx.fillStyle = '#7a7066';
        ctx.fillText(worstText, curX, ySum, Math.max(80, 695 - curX));
      }
    } else {
      const baseText = en
        ? `Mean Error ${data.avgKm} km`
        : zhText(ctrl, `${roundZh}题均差 ${data.avgKm} km`);
      ctx.fillStyle = '#7a7066';
      ctx.fillText(baseText, 48, ySum);
      let curX = 48 + ctx.measureText(baseText).width;

      if (data.best) {
        const sep1 = '  ·  ';
        ctx.fillStyle = '#9a8f82';
        ctx.fillText(sep1, curX, ySum);
        curX += ctx.measureText(sep1).width;

        const isPinpoint = data.best.km <= 50;
        const bestText = en
          ? `${isPinpoint ? 'Pinpoint' : 'Best'} ${data.best.dynEn}·${data.best.ancEn} ${data.best.km} km`
          : zhText(
              ctrl,
              `${isPinpoint ? '一针定城' : '最佳'} ${data.best.dynZh}·${data.best.ancZh} ${data.best.km} km`
            );
        ctx.font = isPinpoint ? `600 14px ${SANS}` : `500 14px ${SANS}`;
        ctx.fillStyle = isPinpoint ? '#b5452f' : '#5d554c';
        ctx.fillText(bestText, curX, ySum);
        curX += ctx.measureText(bestText).width;
      }

      if (
        data.worst &&
        data.best &&
        data.worst !== data.best &&
        data.worst.km >= 180 &&
        curX < 540
      ) {
        const sep2 = '  ·  ';
        ctx.font = `500 14px ${SANS}`;
        ctx.fillStyle = '#9a8f82';
        ctx.fillText(sep2, curX, ySum);
        curX += ctx.measureText(sep2).width;

        const worstText = en
          ? `Farthest ${data.worst.dynEn}·${data.worst.ancEn} ${data.worst.km} km`
          : zhText(ctrl, `最偏 ${data.worst.dynZh}·${data.worst.ancZh} ${data.worst.km} km`);
        ctx.fillStyle = '#7a7066';
        ctx.fillText(worstText, curX, ySum, Math.max(80, 695 - curX));
      }
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = '#8d847a';
    ctx.font = `500 16px ${SANS}`;
    ctx.fillText(denom, 702, 166);
    ctx.fillStyle = '#b5452f';
    ctx.font = `700 50px ${SERIF}`;
    ctx.fillText(scoreStr, 702 - denomW - 7, 168);
  }

  function drawMapSection(ctx, ctrl, data, includeTerrain) {
    const en = data.en;
    const mx = 48;
    const my = 222;
    const mw = 654;
    const mh = 408;

    ctx.save();
    roundRectPath(ctx, mx, my, mw, mh, 3);
    const seaGrad = ctx.createLinearGradient(mx, my, mx, my + mh);
    seaGrad.addColorStop(0, '#d5e3de');
    seaGrad.addColorStop(1, '#c4d7d2');
    ctx.fillStyle = seaGrad;
    ctx.fill();
    ctx.clip();

    const { fitScale, svgToLocal, projLocal, projBox } = createProjector(
      ctrl,
      mx,
      my,
      mw,
      mh,
      data.items
    );
    const landCanvas = document.createElement('canvas');
    landCanvas.width = mw;
    landCanvas.height = mh;
    const landCtx = landCanvas.getContext('2d');

    if (landCtx) {
      const { chinaRings, allRings } = collectLandGroups(ctrl);
      const traceRings = (c, ringList) => {
        c.beginPath();
        for (const ring of ringList) {
          const pts = ring.map(projLocal);
          let area = 0;
          for (let i = 0; i < pts.length - 1; i++) {
            area += (pts[i + 1][0] - pts[i][0]) * (pts[i + 1][1] + pts[i][1]);
          }
          if (area < 0) pts.reverse();
          for (let i = 0; i < pts.length; i++) {
            if (i === 0) c.moveTo(pts[i][0], pts[i][1]);
            else c.lineTo(pts[i][0], pts[i][1]);
          }
          c.closePath();
        }
      };

      landCtx.clearRect(0, 0, mw, mh);
      landCtx.save();

      // 1. Neutral recessed outer neighbors + solid fill sealing neighbor seams
      traceRings(landCtx, allRings);
      landCtx.fillStyle = '#eae3d4';
      landCtx.fill('nonzero');
      landCtx.strokeStyle = '#eae3d4';
      landCtx.lineWidth = 2.4;
      landCtx.lineJoin = 'round';
      landCtx.stroke();

      // 2. Warm parchment fill on China main stage, sealing all 34 internal province seams
      if (chinaRings.length) {
        traceRings(landCtx, chinaRings);
        landCtx.fillStyle = '#f4ecdc';
        landCtx.fill('nonzero');
        landCtx.strokeStyle = '#f4ecdc';
        landCtx.lineWidth = 2.2;
        landCtx.lineJoin = 'round';
        landCtx.stroke();
      }

      // 3. Soft mountain shading clipped cleanly to land
      if (includeTerrain && terrainCache && terrainCache.complete && terrainCache.naturalWidth > 0) {
        landCtx.globalCompositeOperation = 'source-atop';
        landCtx.globalAlpha = 0.44;
        const [tx0, ty0] = svgToLocal([-80, -40]);
        landCtx.drawImage(terrainCache, tx0, ty0, 1160 * fitScale, 780 * fitScale);
      }

      // 4. Pale antique NW-ochre -> SE-celadon wash clipped to China land (no political lines)
      if (chinaRings.length) {
        landCtx.save();
        landCtx.globalCompositeOperation = 'source-atop';
        landCtx.globalAlpha = 1;
        traceRings(landCtx, chinaRings);
        landCtx.clip('nonzero');
        const wash = landCtx.createLinearGradient(0, 0, mw, mh);
        wash.addColorStop(0, 'rgba(218, 196, 154, 0.22)');
        wash.addColorStop(0.55, 'rgba(222, 214, 184, 0.14)');
        wash.addColorStop(1, 'rgba(176, 204, 184, 0.22)');
        landCtx.fillStyle = wash;
        landCtx.fillRect(0, 0, mw, mh);
        landCtx.restore();
      }

      // 5. Pure coastline + antique coastal tide wash ONLY outside land (destination-over)
      landCtx.globalCompositeOperation = 'destination-over';
      landCtx.globalAlpha = 1;
      landCtx.lineJoin = 'round';
      traceRings(landCtx, allRings);
      landCtx.strokeStyle = 'rgba(88, 108, 104, 0.42)';
      landCtx.lineWidth = 2.2;
      landCtx.stroke();
      landCtx.strokeStyle = 'rgba(104, 144, 142, 0.18)';
      landCtx.lineWidth = 5;
      landCtx.stroke();
      landCtx.strokeStyle = 'rgba(118, 156, 154, 0.14)';
      landCtx.lineWidth = 11;
      landCtx.stroke();

      landCtx.restore();

      ctx.drawImage(landCanvas, mx, my);
    }

    // Trunk rivers
    const rivers = collectPosterRivers(ctrl);
    ctx.strokeStyle = 'rgba(60, 112, 128, 0.78)';
    ctx.lineWidth = 1.85;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const line of rivers) {
      ctx.beginPath();
      for (let i = 0; i < line.length; i++) {
        const [px, py] = projBox(line[i]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Projected coordinates for pins, error lines, and clean label avoidance
    const projected = data.items.map((it) => {
      const [gx, gy] = projBox(it.guess);
      const [ax, ay] = projBox(it.ans);
      return { it, gx, gy, ax, ay };
    });

    // 1. Dashed vermilion error lines
    for (const p of projected) {
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = 'rgba(181, 69, 47, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(p.gx, p.gy);
      ctx.lineTo(p.ax, p.ay);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Guess pins (drawn when distinct enough from target badge center)
    for (const p of projected) {
      if (Math.hypot(p.gx - p.ax, p.gy - p.ay) < 5) continue;
      ctx.fillStyle = '#b8322a';
      ctx.strokeStyle = '#faf5ea';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.gx, p.gy, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 3. Numbered 1-5 target badges
    for (const p of projected) {
      const isBest = data.best && p.it === data.best;
      const ds = dotStyle(p.it.pts);
      if (isBest) {
        ctx.strokeStyle = 'rgba(181, 69, 47, 0.42)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.ax, p.ay, 14, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = ds.hollow ? '#fbf7ee' : ds.fill;
      ctx.strokeStyle = '#fbf7ee';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(p.ax, p.ay, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (ds.hollow) {
        ctx.strokeStyle = ds.fill;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(p.ax, p.ay, 9.2, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = ds.hollow ? ds.txt : '#fffaf0';
      ctx.font = `700 11.5px ${SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.it.idx), p.ax, p.ay + 0.5);
    }

    const guessLbl = en ? 'Guess' : zhText(ctrl, '落针');
    const targetLbl = en ? 'Target' : zhText(ctrl, '城址');
    const errorLbl = en ? 'Error' : zhText(ctrl, '误差');
    ctx.font = `500 11.5px ${SANS}`;
    const wGuess = ctx.measureText(guessLbl).width;
    const wTarget = ctx.measureText(targetLbl).width;
    const wError = ctx.measureText(errorLbl).width;
    const legPad = 11;
    const legX0 = mx + 12;
    const legDotX = legX0 + legPad + 3;
    const legGuessTextX = legDotX + 7;
    const legTargetX = legGuessTextX + wGuess + 12 + 5;
    const legTargetTextX = legTargetX + 9;
    const legErrX = legTargetTextX + wTarget + 12;
    const legErrTextX = legErrX + 19;
    const legW = Math.ceil(legErrTextX - legX0 + wError + legPad);
    const legBox = { x: legX0, y: my + mh - 32, w: legW, h: 20 };

    // 4. Clean cartographic halo labels (best first, collision-free)
    const pinObstacles = [];
    for (const p of projected) {
      pinObstacles.push({ x: p.ax - 11, y: p.ay - 11, w: 22, h: 22, idx: p.it.idx, isGuess: false });
      if (Math.hypot(p.gx - p.ax, p.gy - p.ay) >= 5) {
        pinObstacles.push({ x: p.gx - 5, y: p.gy - 5, w: 10, h: 10, idx: p.it.idx, isGuess: true });
      }
    }
    const labelOrder = projected
      .slice()
      .sort((a, b) => {
        const aBest = data.best && a.it === data.best ? 1 : 0;
        const bBest = data.best && b.it === data.best ? 1 : 0;
        if (aBest !== bBest) return bBest - aBest;
        return (b.it.pts || 0) - (a.it.pts || 0) || (a.it.idx || 0) - (b.it.idx || 0);
      });
    const placedLabels = [];
    for (const p of labelOrder) {
      const isBest = data.best && p.it === data.best;
      const lbl = en ? p.it.ancEn : p.it.ancZh;
      if (!lbl) continue;
      ctx.font = isBest ? `600 12.5px ${SERIF}` : `500 12px ${SERIF}`;
      const tw = Math.min(130, ctx.measureText(lbl).width);
      const th = 16;
      const cands = [
        { x: p.ax + 13, y: p.ay - th * 0.5, tx: p.ax + 13, align: 'left' },
        { x: p.ax - 13 - tw, y: p.ay - th * 0.5, tx: p.ax - 13, align: 'right' },
        { x: p.ax - tw * 0.5, y: p.ay - 13 - th, tx: p.ax, align: 'center' },
        { x: p.ax - tw * 0.5, y: p.ay + 13, tx: p.ax, align: 'center' },
      ];
      let chosen = null;
      let fallback = null;
      for (const c of cands) {
        const inBounds =
          c.x >= mx + 8 &&
          c.x + tw <= mx + mw - 8 &&
          c.y >= my + 8 &&
          c.y + th <= my + mh - 8;
        if (!inBounds) continue;
        const box = { x: c.x, y: c.y, w: tw, h: th };
        if (boxesOverlap(box, legBox, 5)) continue;
        if (placedLabels.some((pb) => boxesOverlap(box, pb, 4))) continue;
        if (!fallback) fallback = { ...c, box };
        const hitsOtherPin = pinObstacles.some(
          (ob) => (ob.isGuess || ob.idx !== p.it.idx) && boxesOverlap(box, ob, 3)
        );
        if (!hitsOtherPin) {
          chosen = { ...c, box };
          break;
        }
      }
      chosen = chosen || fallback;
      if (chosen) {
        placedLabels.push(chosen.box);
        ctx.save();
        ctx.font = isBest ? `600 12.5px ${SERIF}` : `500 12px ${SERIF}`;
        ctx.textAlign = chosen.align;
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 3.4;
        ctx.strokeStyle = 'rgba(246, 240, 229, 0.92)';
        const ty = chosen.y + th * 0.5;
        ctx.strokeText(lbl, chosen.tx, ty, 130);
        ctx.fillStyle = isBest ? '#b5452f' : '#332c26';
        ctx.fillText(lbl, chosen.tx, ty, 130);
        ctx.restore();
      }
    }

    // 5. Refined Antique Map Legend Pill
    const legY = legBox.y + legBox.h * 0.5;
    ctx.fillStyle = 'rgba(250, 246, 237, 0.92)';
    roundRectPath(ctx, legBox.x, legBox.y, legBox.w, legBox.h, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(43, 38, 34, 0.16)';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#b8322a';
    ctx.beginPath();
    ctx.arc(legDotX, legY, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5d554c';
    ctx.font = `500 11.5px ${SANS}`;
    ctx.fillText(guessLbl, legGuessTextX, legY);

    ctx.fillStyle = '#b5452f';
    ctx.beginPath();
    ctx.arc(legTargetX, legY, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffaf0';
    ctx.font = `700 8px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText('1', legTargetX, legY + 0.4);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#5d554c';
    ctx.font = `500 11.5px ${SANS}`;
    ctx.fillText(targetLbl, legTargetTextX, legY);

    ctx.save();
    ctx.setLineDash([3, 2]);
    ctx.strokeStyle = '#b8322a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(legErrX, legY);
    ctx.lineTo(legErrX + 14, legY);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#5d554c';
    ctx.fillText(errorLbl, legErrTextX, legY);

    // 6. Antique inner map frame + delicate edge graticule ticks
    ctx.strokeStyle = 'rgba(43, 38, 34, 0.16)';
    ctx.lineWidth = 0.85;
    ctx.strokeRect(mx + 4.425, my + 4.425, mw - 8.85, mh - 8.85);
    ctx.strokeStyle = 'rgba(43, 38, 34, 0.22)';
    ctx.lineWidth = 0.85;
    for (let x = mx + 82; x < mx + mw - 40; x += 82) {
      ctx.beginPath();
      ctx.moveTo(x, my);
      ctx.lineTo(x, my + 4);
      ctx.moveTo(x, my + mh - 4);
      ctx.lineTo(x, my + mh);
      ctx.stroke();
    }
    for (let y = my + 68; y < my + mh - 34; y += 68) {
      ctx.beginPath();
      ctx.moveTo(mx, y);
      ctx.lineTo(mx + 4, y);
      ctx.moveTo(mx + mw - 4, y);
      ctx.lineTo(mx + mw, y);
      ctx.stroke();
    }

    ctx.restore();
    ctx.strokeStyle = 'rgba(43, 38, 34, 0.28)';
    ctx.lineWidth = 1.25;
    roundRectPath(ctx, mx, my, mw, mh, 3);
    ctx.stroke();
  }

  function dotStyle(pts) {
    if (pts === 20) return { fill: '#b5452f', hollow: false, txt: '#b5452f' };
    if (pts >= 16) return { fill: '#c6952b', hollow: false, txt: '#9a6b12' };
    if (pts >= 10) return { fill: '#8a7c6c', hollow: false, txt: '#5d554c' };
    if (pts > 0) return { fill: '#c7beb1', hollow: false, txt: '#8d847a' };
    return { fill: '#b4aa9e', hollow: true, txt: '#a3998e' };
  }

  const POSTER_ERA_SHORT_ZH = {
    zhanguo: '战',
    qin: '秦',
    xihan: '汉',
    donghan: '汉',
    sanguo: '三国',
    xijin: '晋',
    dongjin: '晋',
    nanbei: '南北',
    sui: '隋',
    tang: '唐',
    wudai: '五',
    beisong: '宋',
    nansong: '宋',
    yuan: '元',
    ming: '明',
    qing: '清',
    roc: '民',
  };

  function drawEraTimelineSection(ctx, ctrl, data) {
    const en = data.en;
    const mx = 48;
    const my = 222;
    const mw = 654;
    const mh = 584;

    ctx.save();
    roundRectPath(ctx, mx, my, mw, mh, 12);
    const boxGrad = ctx.createLinearGradient(mx, my, mx, my + mh);
    boxGrad.addColorStop(0, '#fbf8f1');
    boxGrad.addColorStop(1, '#f4ede0');
    ctx.fillStyle = boxGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(43, 38, 34, 0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const padX = 24;
    const rx = mx + padX;
    const rw = mw - padX * 2;
    const segs =
      ctrl && typeof ctrl._getEraScaleSegments === 'function'
        ? ctrl._getEraScaleSegments(84)
        : [];

    // 1. Unified 17-dynasty ribbon
    const ribY = my + 20;
    const ribH = 30;
    ctx.save();
    roundRectPath(ctx, rx, ribY, rw, ribH, 7);
    ctx.fillStyle = '#e3dac8';
    ctx.fill();
    ctx.clip();
    for (let i = 0; i < segs.length; i++) {
      const seg = segs[i];
      const sx = rx + (seg.startPct / 100) * rw;
      const sw = ((seg.endPct - seg.startPct) / 100) * rw;
      const tint = (seg.dynasty && seg.dynasty.tint) || '#826c52';
      ctx.save();
      ctx.globalAlpha = 0.86;
      ctx.fillStyle = tint;
      ctx.fillRect(sx, ribY, sw, ribH);
      ctx.restore();
      if (i > 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.fillRect(sx, ribY, 1, ribH);
      }
      if (sw >= 18) {
        ctx.save();
        ctx.fillStyle = '#fffaf0';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.36)';
        ctx.shadowOffsetY = 1;
        ctx.shadowBlur = 1;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `600 12px ${SERIF}`;
        const rawBadge = zhText(ctrl, seg.dynasty.badge || seg.dynasty.title || '');
        if (!en && sw < 28 && rawBadge.length === 2) {
          ctx.font = `600 10.5px ${SERIF}`;
          ctx.fillText(rawBadge[0], sx + sw * 0.5, ribY + ribH * 0.31, sw - 2);
          ctx.fillText(rawBadge[1], sx + sw * 0.5, ribY + ribH * 0.71, sw - 2);
        } else {
          let lbl = en ? formatDynEn(ctrl, seg.dynasty) : rawBadge;
          if (!en && sw < 28 && seg.dynasty && POSTER_ERA_SHORT_ZH[seg.dynasty.key]) {
            lbl = zhText(ctrl, POSTER_ERA_SHORT_ZH[seg.dynasty.key]);
          }
          ctx.fillText(lbl, sx + sw * 0.5, ribY + ribH * 0.5, sw - 4);
        }
        ctx.restore();
      }
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(43, 38, 34, 0.16)';
    ctx.lineWidth = 1;
    roundRectPath(ctx, rx, ribY, rw, ribH, 7);
    ctx.stroke();

    const yearToX = (yr) => {
      const y = Math.max(-403, Math.min(1949, Number(yr) || 0));
      if (segs.length) {
        for (let i = 0; i < segs.length; i++) {
          const seg = segs[i];
          if (y <= seg.toYear || i === segs.length - 1) {
            const span = Math.max(1, seg.toYear - seg.fromYear);
            const frac = Math.max(0, Math.min(1, (y - seg.fromYear) / span));
            const pct = seg.startPct + frac * (seg.endPct - seg.startPct);
            return rx + (pct / 100) * rw;
          }
        }
      }
      return rx + ((y + 403) / 2352) * rw;
    };

    // Boundary ticks beneath ribbon
    const tickYears = [-403, 25, 581, 907, 1368, 1949];
    ctx.fillStyle = '#7a7066';
    ctx.font = `500 12px ${MONO}`;
    ctx.textBaseline = 'top';
    for (let t = 0; t < tickYears.length; t++) {
      const ty = tickYears[t];
      const tx = yearToX(ty);
      ctx.textAlign = t === 0 ? 'left' : t === tickYears.length - 1 ? 'right' : 'center';
      const tLbl =
        ty <= 0
          ? en
            ? `${-ty} BCE`
            : zhText(ctrl, `前${-ty}`)
          : String(ty);
      ctx.fillText(tLbl, tx, ribY + ribH + 5);
    }

    // 2. Single unified 2,400-year overview track for all 5 rounds
    const trackY = my + 96;
    ctx.fillStyle = 'rgba(43, 38, 34, 0.12)';
    roundRectPath(ctx, rx, trackY - 2, rw, 4, 2);
    ctx.fill();

    // True spans + error connectors first, then pins on top
    const pinPositions = data.items.map((it, i) => ({
      it,
      i,
      gx: Math.max(rx + 10, Math.min(rx + rw - 10, yearToX(it.guessYear))),
    }));
    const sortedPins = pinPositions.slice().sort((a, b) => a.gx - b.gx);
    const pinYOffset = new Array(data.items.length).fill(0);
    let lastPinX = -Infinity;
    let altStep = 0;
    for (const p of sortedPins) {
      if (p.gx - lastPinX < 21) {
        altStep = (altStep + 1) % 3;
        pinYOffset[p.i] = altStep === 1 ? -7 : altStep === 2 ? 7 : 0;
      } else {
        altStep = 0;
        pinYOffset[p.i] = 0;
      }
      lastPinX = p.gx;
    }

    for (let i = 0; i < data.items.length; i++) {
      const it = data.items[i];
      const sx = yearToX(it.startYear);
      const ex = yearToX(it.endYear);
      const gx = pinPositions[i].gx;
      const py = trackY + pinYOffset[i];
      const spanX = Math.min(sx, ex);
      const spanW = Math.max(8, Math.abs(ex - sx));

      if (it.errYears > 0) {
        const nearX = it.dir < 0 ? sx : ex;
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = 'rgba(184, 50, 42, 0.78)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(gx, py);
        ctx.lineTo(nearX, trackY);
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = '#2b2118';
      roundRectPath(ctx, spanX, trackY - 5, spanW, 10, 3);
      ctx.fill();
    }

    for (let i = 0; i < data.items.length; i++) {
      const it = data.items[i];
      const gx = pinPositions[i].gx;
      const py = trackY + pinYOffset[i];
      const isBest = data.best && it === data.best;
      if (isBest) {
        ctx.strokeStyle = 'rgba(184, 50, 42, 0.35)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(gx, py, 12.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#b8322a';
      ctx.strokeStyle = '#fbf8f1';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(gx, py, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fffaf0';
      ctx.font = `700 11.5px ${SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(it.idx), gx, py + 0.5);
    }

    // Legend row directly beneath overview track
    const legY = my + 124;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#b8322a';
    ctx.beginPath();
    ctx.arc(rx + 6, legY, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6d645b';
    ctx.font = `500 12.5px ${SANS}`;
    const roundMax = data.items.length || data.roundCount || 5;
    const legGuessLbl = en ? `1–${roundMax} Guess` : zhText(ctrl, `1–${roundMax} 断年`);
    ctx.fillText(legGuessLbl, rx + 16, legY);
    const leg1W = ctx.measureText(legGuessLbl).width;

    const txLeg = rx + 16 + leg1W + 22;
    ctx.fillStyle = '#2b2118';
    roundRectPath(ctx, txLeg, legY - 3.5, 14, 7, 2);
    ctx.fill();
    ctx.fillStyle = '#6d645b';
    const legSpanLbl = en ? 'Actual Span' : zhText(ctrl, '真实当期');
    ctx.fillText(legSpanLbl, txLeg + 20, legY);
    const leg2W = ctx.measureText(legSpanLbl).width;

    const exLeg = txLeg + 20 + leg2W + 22;
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = '#b8322a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(exLeg, legY);
    ctx.lineTo(exLeg + 16, legY);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#6d645b';
    ctx.fillText(en ? 'Error' : zhText(ctrl, '误差'), exLeg + 22, legY);

    ctx.strokeStyle = 'rgba(43, 38, 34, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rx, my + 140);
    ctx.lineTo(rx + rw, my + 140);
    ctx.stroke();

    // 3. Spacious 5-row bookplate ledger
    const rowTop = my + 150;
    const availH = mh - 158;
    const rowStep = Math.min(82, Math.floor(availH / Math.max(1, data.items.length)));
    const rowH = Math.max(46, rowStep - 8);
    for (let i = 0; i < data.items.length; i++) {
      const it = data.items[i];
      const y0 = rowTop + i * rowStep;
      const isBest = data.best && it === data.best;
      const ds = dotStyle(it.pts);
      const spanLbl = formatPosterSpan(en, ctrl, it.startYear, it.endYear);
      const guessLbl = formatPosterYear(en, ctrl, it.guessYear);

      ctx.fillStyle = isBest
        ? 'rgba(181, 69, 47, 0.055)'
        : i % 2 === 0
          ? 'rgba(255, 253, 248, 0.82)'
          : 'rgba(255, 253, 248, 0.45)';
      roundRectPath(ctx, rx - 6, y0, rw + 12, rowH, 8);
      ctx.fill();
      ctx.strokeStyle = isBest ? 'rgba(181, 69, 47, 0.24)' : 'rgba(43, 38, 34, 0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();

      if (isBest) {
        ctx.fillStyle = '#b5452f';
        roundRectPath(ctx, rx - 6, y0 + 10, 3.5, rowH - 20, 2);
        ctx.fill();
      }

      // Left numbered circle badge
      const bx = rx + 20;
      const by = y0 + rowH * 0.5;
      if (ds.hollow) {
        ctx.fillStyle = '#f8f3e8';
        ctx.beginPath();
        ctx.arc(bx, by, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = ds.fill;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = ds.txt;
      } else {
        ctx.fillStyle = ds.fill;
        ctx.beginPath();
        ctx.arc(bx, by, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fffaf0';
      }
      ctx.font = `700 14px ${SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(it.idx), bx, by + 0.5);

      // Primary title: Dynasty · Span
      const textX = rx + 46;
      const textMaxW = rw - 130;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#2b2622';
      ctx.font = `700 20px ${SERIF}`;
      const titleStr = en
        ? `${it.dynEn} · ${spanLbl}`
        : zhText(ctrl, `${it.dynZh} · ${spanLbl}`);
      ctx.fillText(titleStr, textX, y0 + Math.round(rowH * 0.41), textMaxW);

      // Secondary metadata: Guess · Error · Hint
      const subY = y0 + Math.round(rowH * 0.76);
      const isExact = it.errYears === 0;
      ctx.font = `500 15px ${SANS}`;
      const preText = isExact
        ? en
          ? `Guess ${guessLbl} · `
          : zhText(ctrl, `断年 ${guessLbl} · `)
        : en
          ? `Guess ${guessLbl}  ·  `
          : zhText(ctrl, `断年 ${guessLbl}  ·  `);
      ctx.fillStyle = '#6d645b';
      ctx.fillText(preText, textX, subY);
      const preW = ctx.measureText(preText).width;

      const verdictText = isExact
        ? en
          ? 'Exact'
          : zhText(ctrl, '正中当期')
        : en
          ? `${it.errYears} yr ${it.dir < 0 ? 'early' : 'late'}`
          : zhText(ctrl, `${it.dir < 0 ? '偏早' : '偏晚'} ${it.errYears} 年`);
      let verdictAdvance = 0;
      if (isExact) {
        ctx.font = `600 13.5px ${SANS}`;
        const vTw = ctx.measureText(verdictText).width;
        const padX = 6;
        const pillW = vTw + padX * 2;
        const pillH = 20;
        const pillX = textX + preW;
        const pillY = subY - 14.5;
        ctx.fillStyle = 'rgba(181, 69, 47, 0.10)';
        roundRectPath(ctx, pillX, pillY, pillW, pillH, 3);
        ctx.fill();
        ctx.fillStyle = '#b5452f';
        ctx.fillText(verdictText, pillX + padX, subY - 0.5, Math.max(60, textMaxW - preW - padX * 2));
        verdictAdvance = pillW;
      } else {
        ctx.font = `500 15px ${SANS}`;
        ctx.fillStyle = '#5d554c';
        ctx.fillText(verdictText, textX + preW, subY, Math.max(80, textMaxW - preW));
        verdictAdvance = ctx.measureText(verdictText).width;
      }

      if (it.hintUsed) {
        const hintText = isExact
          ? en
            ? ' · Clue -5'
            : zhText(ctrl, ' · 锦囊 -5')
          : en
            ? '  ·  Clue -5'
            : zhText(ctrl, '  ·  锦囊 -5');
        ctx.font = `500 14.5px ${SANS}`;
        ctx.fillStyle = '#8d847a';
        ctx.fillText(
          hintText,
          textX + preW + verdictAdvance,
          subY,
          Math.max(40, textMaxW - preW - verdictAdvance)
        );
      }

      // Right round score
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = ds.txt;
      ctx.font = `700 24px ${SANS}`;
      ctx.fillText(`+${it.pts}`, rx + rw - 10, by);
    }

    ctx.restore();
  }

  function drawTimelineStrip(ctx, data, ctrl) {
    const items = data.items;
    if (!items.length) return;
    const en = data.en;
    const stripX = 48;
    const stripW = 654;

    if (items.length <= 5) {
      const n = Math.max(1, items.length);
      const gap = 8;
      const cardW = (stripW - gap * (n - 1)) / n;
      const cardY = 646;
      const cardH = 160;

      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const cx0 = stripX + i * (cardW + gap);
        const cxMid = cx0 + cardW * 0.5;
        const isBest = data.best && it === data.best;
        const ds = dotStyle(it.pts);

        ctx.fillStyle = isBest ? 'rgba(181, 69, 47, 0.06)' : 'rgba(255, 253, 248, 0.74)';
        roundRectPath(ctx, cx0, cardY, cardW, cardH, 6);
        ctx.fill();
        ctx.strokeStyle = isBest ? 'rgba(181, 69, 47, 0.34)' : 'rgba(43, 38, 34, 0.10)';
        ctx.lineWidth = 1;
        ctx.stroke();

        if (isBest) {
          ctx.fillStyle = '#b5452f';
          roundRectPath(ctx, cx0 + 12, cardY + 0.5, cardW - 24, 3, 1.5);
          ctx.fill();
        }

        // Top row: 1-5 circle badge + right-aligned dynasty eyebrow
        const bx = cx0 + 20;
        const by = cardY + 23;
        if (ds.hollow) {
          ctx.fillStyle = '#fbf7ee';
          ctx.beginPath();
          ctx.arc(bx, by, 9.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = ds.fill;
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.fillStyle = ds.txt;
        } else {
          ctx.fillStyle = ds.fill;
          ctx.beginPath();
          ctx.arc(bx, by, 9.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fffaf0';
        }
        ctx.font = `700 11px ${SANS}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(it.idx), bx, by + 0.5);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#6d645b';
        ctx.font = `500 12px ${SANS}`;
        ctx.fillText(en ? it.dynEn : it.dynZh, cx0 + cardW - 11, cardY + 23.5, cardW - 44);

        // Center ancient settlement name
        ctx.textAlign = 'center';
        ctx.fillStyle = '#2b2622';
        ctx.font = en ? `600 14.5px ${SERIF}` : `600 19px ${SERIF}`;
        ctx.fillText(en ? it.ancEn : it.ancZh, cxMid, cardY + 69, cardW - 16);

        // Distance sub-line
        ctx.fillStyle = it.km <= 50 ? '#b5452f' : '#6d645b';
        ctx.font = `500 12.5px ${SANS}`;
        ctx.fillText(`${it.km} km`, cxMid, cardY + 98, cardW - 16);

        // Subtle hairline divider
        ctx.strokeStyle = 'rgba(43, 38, 34, 0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx0 + 14, cardY + 116);
        ctx.lineTo(cx0 + cardW - 14, cardY + 116);
        ctx.stroke();

        // Bottom score
        ctx.fillStyle = ds.txt;
        ctx.font = `700 18px ${SANS}`;
        ctx.fillText(`+${it.pts}`, cxMid, cardY + 138);
      }
    } else {
      const colW = stripW / 5;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const r = i < 5 ? 0 : 1;
        const c = i % 5;
        const cx = stripX + colW * (c + 0.5);
        const rowBase = 666 + r * 62;
        const ds = dotStyle(it.pts);

        ctx.font = `500 11px ${SANS}`;
        const dynLbl = en ? it.dynEn : it.dynZh;
        const dw = Math.min(ctx.measureText(dynLbl).width, 102);
        const pairW = 10 + 5 + dw;
        const dotCx = cx - pairW * 0.5 + 5;

        if (ds.hollow) {
          ctx.strokeStyle = ds.fill;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(dotCx, rowBase, 4.4, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = ds.fill;
          ctx.beginPath();
          ctx.arc(dotCx, rowBase, 4.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#7a7066';
        ctx.fillText(dynLbl, dotCx + 10, rowBase, 102);

        ctx.textAlign = 'center';
        ctx.fillStyle = '#2b2622';
        ctx.font = `600 13px ${SERIF}`;
        ctx.fillText(en ? it.ancEn : it.ancZh, cx, rowBase + 19, 122);

        ctx.fillStyle = ds.txt;
        ctx.font = `600 11px ${SANS}`;
        ctx.fillText(`+${it.pts}`, cx, rowBase + 36);
      }
    }
  }

  function drawFooterQR(ctx, ctrl, data) {
    const divY = 828;
    const isEra = data.variant === 'era';

    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(43,38,34,0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(48, divY);
    ctx.lineTo(702, divY);
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#2b2622';
    ctx.font = `700 20px ${SERIF}`;
    ctx.fillText(
      isEra
        ? uiLabel(ctrl, 'era_poster_cta', '测测你的历史断代眼力？')
        : uiLabel(ctrl, 'quiz_poster_cta', '测测你在古代能当几品官？'),
      48,
      divY + 46,
      530
    );

    ctx.fillStyle = '#5d554c';
    ctx.font = `400 14px ${SANS}`;
    ctx.fillText(
      data.isDaily
        ? data.en
          ? 'Scan to play today’s 5 rounds'
          : zhText(ctrl, '扫码同答今日五题')
        : isEra
          ? uiLabel(ctrl, 'era_poster_sub', '扫码开启五题看图断代小试')
          : uiLabel(ctrl, 'quiz_poster_sub', '扫码开启五题古地名寻址小试'),
      48,
      divY + 76,
      530
    );

    ctx.fillStyle = '#8d847a';
    ctx.font = `500 12.5px ${MONO}`;
    ctx.fillText(isEra ? SHARE_URL_ERA_DISPLAY : SHARE_URL_DISPLAY, 48, divY + 104);

    const qx = 601;
    const qy = divY + 18;
    const qs = 101;
    const cell = 3;
    const qPad = 7;
    ctx.fillStyle = '#fffdf8';
    roundRectPath(ctx, qx, qy, qs, qs, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(43,38,34,0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const qrMatrix = isEra ? QR_MATRIX_ERA : QR_MATRIX;
    ctx.fillStyle = '#2b2622';
    for (let r = 0; r < qrMatrix.length; r++) {
      const rowStr = qrMatrix[r];
      for (let c = 0; c < rowStr.length; c++) {
        if (rowStr[c] === '1') {
          ctx.fillRect(qx + qPad + c * cell, qy + qPad + r * cell, cell, cell);
        }
      }
    }
  }

  function paintCanvas(canvas, ctrl, data, includeTerrain) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawParchmentBase(ctx, POSTER_W, POSTER_H, 20);
    drawHeader(ctx, ctrl, data, 96);
    drawHero(ctx, ctrl, data);
    if (data.variant === 'era') {
      drawEraTimelineSection(ctx, ctrl, data);
    } else {
      drawMapSection(ctx, ctrl, data, includeTerrain);
      drawTimelineStrip(ctx, data, ctrl);
    }
    drawFooterQR(ctx, ctrl, data);
  }

  function render(ctrl, opts = {}) {
    const data = buildPosterData(ctrl);
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
      return { canvas: null, dataUrl: '', data };
    }
    const canvas = document.createElement('canvas');
    canvas.width = POSTER_W;
    canvas.height = POSTER_H;
    const tryTerrain = opts.includeTerrain !== false;
    paintCanvas(canvas, ctrl, data, tryTerrain);

    let outCanvas = canvas;
    let dataUrl = '';
    try {
      dataUrl = outCanvas.toDataURL('image/png');
    } catch (_) {
      // file:// origins taint canvas irreversibly after drawing a local raster image;
      // allocate a fresh canvas for the clean vector-terrain fallback.
      if (tryTerrain) {
        const cleanCanvas = document.createElement('canvas');
        cleanCanvas.width = POSTER_W;
        cleanCanvas.height = POSTER_H;
        paintCanvas(cleanCanvas, ctrl, data, false);
        try {
          dataUrl = cleanCanvas.toDataURL('image/png');
          outCanvas = cleanCanvas;
        } catch (__) {
          dataUrl = '';
        }
      }
    }
    lastRenderState = { canvas: outCanvas, dataUrl, data };
    return lastRenderState;
  }

  function canvasToBlob(canvas) {
    return new Promise((resolve) => {
      if (!canvas) {
        resolve(null);
        return;
      }
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob((blob) => resolve(blob), 'image/png');
      } else {
        resolve(null);
      }
    });
  }

  function ensureModalDom() {
    if (modalRefs && modalRefs.root && modalRefs.root.isConnected) return modalRefs;
    if (typeof document === 'undefined' || !document.body) return null;

    const root = document.createElement('div');
    root.id = 'quiz-poster-modal';
    root.className = 'quiz-poster-modal is-hidden';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'quiz-poster-modal-title');
    root.innerHTML =
      '<div class="quiz-poster-dialog">' +
      '  <div class="quiz-poster-head">' +
      '    <div class="quiz-poster-title-group">' +
      '      <span id="quiz-poster-kicker" class="quiz-poster-kicker"></span>' +
      '      <h3 id="quiz-poster-modal-title" class="quiz-poster-title"></h3>' +
      '    </div>' +
      '    <button id="act-poster-close" class="icon-close" type="button">' +
      '      <svg class="ico-svg" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">' +
      '        <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' +
      '      </svg>' +
      '    </button>' +
      '  </div>' +
      '  <div class="quiz-poster-stage">' +
      '    <img id="quiz-poster-preview" class="quiz-poster-img" alt="" />' +
      '  </div>' +
      '  <div class="quiz-poster-foot">' +
      '    <div class="quiz-poster-actions">' +
      '      <button id="act-poster-download" class="action-btn accent" type="button"></button>' +
      '      <button id="act-poster-copy" class="action-btn subtle is-hidden" type="button"></button>' +
      '      <button id="act-poster-copy-text" class="action-btn subtle" type="button"></button>' +
      '    </div>' +
      '    <div id="quiz-poster-hint" class="quiz-poster-hint"></div>' +
      '  </div>' +
      '</div>';

    document.body.appendChild(root);

    modalRefs = {
      root,
      kicker: root.querySelector('#quiz-poster-kicker'),
      title: root.querySelector('#quiz-poster-modal-title'),
      closeBtn: root.querySelector('#act-poster-close'),
      preview: root.querySelector('#quiz-poster-preview'),
      dlBtn: root.querySelector('#act-poster-download'),
      copyBtn: root.querySelector('#act-poster-copy'),
      copyTextBtn: root.querySelector('#act-poster-copy-text'),
      hint: root.querySelector('#quiz-poster-hint'),
    };

    root.addEventListener('click', (e) => {
      if (e.target === root) close();
    });
    modalRefs.closeBtn.addEventListener('click', close);

    modalRefs.dlBtn.addEventListener('click', () => {
      if (!lastRenderState || !lastRenderState.dataUrl) return;
      const a = document.createElement('a');
      const d = lastRenderState.data;
      a.download =
        d && d.isDaily && d.dailyDate
          ? `jiangshan-daily-${d.variant}-${d.dailyDate}.png`
          : d && d.variant === 'era'
            ? `jiangshan-era-quiz-${d.total}.png`
            : `jiangshan-quiz-${d.total}.png`;
      a.href = lastRenderState.dataUrl;
      document.body.appendChild(a);
      a.click();
      a.remove();
    });

    modalRefs.copyTextBtn.addEventListener('click', () => {
      if (modalCtrlRef && typeof modalCtrlRef._copyQuizShareText === 'function') {
        modalCtrlRef._copyQuizShareText(modalRefs.copyTextBtn);
      }
    });

    modalRefs.copyBtn.addEventListener('click', () => {
      if (!lastRenderState || !lastRenderState.canvas) return;
      if (!navigator.clipboard || typeof window.ClipboardItem !== 'function') return;
      try {
        const blobPromise = canvasToBlob(lastRenderState.canvas);
        navigator.clipboard
          .write([new window.ClipboardItem({ 'image/png': blobPromise })])
          .then(() => {
            if (copyTimer) clearTimeout(copyTimer);
            const c = modalCtrlRef;
            modalRefs.copyBtn.textContent = uiLabel(c, 'quiz_poster_copied', '已复制 ✓');
            copyTimer = setTimeout(() => {
              if (modalRefs && modalRefs.copyBtn) {
                modalRefs.copyBtn.textContent = uiLabel(modalCtrlRef, 'quiz_poster_copy', '复制图片');
              }
            }, 1800);
          })
          .catch(() => {});
      } catch (_) {}
    });

    if (!escListenerAttached && typeof document.addEventListener === 'function') {
      escListenerAttached = true;
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modalRefs && !modalRefs.root.classList.contains('is-hidden')) {
          e.preventDefault();
          e.stopPropagation();
          close();
        }
      });
    }

    return modalRefs;
  }

  function applyModalLocale(ctrl, refs, data) {
    refs.kicker.textContent =
      data && data.variant === 'era'
        ? uiLabel(ctrl, 'era_poster_kicker', '看图断代')
        : uiLabel(ctrl, 'quiz_poster_kicker', '舆图寻址');
    refs.title.textContent = uiLabel(ctrl, 'quiz_poster_title', '战绩藏书票');
    const closeLbl = uiLabel(ctrl, 'quiz_poster_close', '关闭');
    refs.closeBtn.title = closeLbl;
    refs.closeBtn.setAttribute('aria-label', closeLbl);
    refs.preview.alt = uiLabel(ctrl, 'quiz_poster_title', '舆图寻址战绩图');
    refs.dlBtn.textContent = uiLabel(ctrl, 'quiz_poster_save', '保存图片');
    refs.copyBtn.textContent = uiLabel(ctrl, 'quiz_poster_copy', '复制图片');
    if (refs.copyTextBtn) {
      refs.copyTextBtn.textContent =
        data && data.en ? 'Copy Score Text' : zhText(ctrl, '复制文字战绩');
    }
    refs.hint.textContent = uiLabel(ctrl, 'quiz_poster_hint', '手机端也可长按图片直接保存');

    const canCopy =
      typeof navigator !== 'undefined' &&
      Boolean(navigator.clipboard) &&
      typeof window !== 'undefined' &&
      typeof window.ClipboardItem === 'function';
    refs.copyBtn.classList.toggle('is-hidden', !canCopy);

    if (ctrl && ctrl.locale === 'zh-tw' && typeof ctrl._applyZhHantDom === 'function') {
      ctrl._applyZhHantDom(refs.root);
    }
  }

  function renderIntoModal(ctrl) {
    modalCtrlRef = ctrl;
    const refs = ensureModalDom();
    if (!refs) return null;
    const res = render(ctrl);
    refs.preview.src = res.dataUrl;
    applyModalLocale(ctrl, refs, res.data);
    refs.root.classList.remove('is-hidden');
    return res;
  }

  function open(ctrl) {
    modalCtrlRef = ctrl;
    return ensurePosterAssets(ctrl).then(() => {
      if (!ctrl || !ctrl.challenge || !ctrl.challenge.finished) return null;
      return renderIntoModal(ctrl);
    });
  }

  function close() {
    if (copyTimer) {
      clearTimeout(copyTimer);
      copyTimer = null;
    }
    if (modalRefs && modalRefs.copyTextBtn && modalRefs.copyTextBtn._copyTimer) {
      clearTimeout(modalRefs.copyTextBtn._copyTimer);
      modalRefs.copyTextBtn._copyTimer = null;
    }
    if (modalRefs && modalRefs.root) {
      modalRefs.root.classList.add('is-hidden');
    }
  }

  function refreshIfOpen(ctrl) {
    if (!modalRefs || !modalRefs.root || modalRefs.root.classList.contains('is-hidden')) {
      return Promise.resolve(null);
    }
    return ensurePosterAssets(ctrl).then(() => {
      if (
        !modalRefs ||
        !modalRefs.root ||
        modalRefs.root.classList.contains('is-hidden') ||
        !ctrl ||
        !ctrl.challenge ||
        !ctrl.challenge.finished
      ) {
        return null;
      }
      return renderIntoModal(ctrl);
    });
  }

  if (typeof window !== 'undefined') {
    window.JiangshanQuizPoster = {
      buildPosterData,
      render,
      open,
      close,
      refreshIfOpen,
    };
  }
})();
