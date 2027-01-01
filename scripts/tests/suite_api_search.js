'use strict';

const assert = require('assert');
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { buildRegionBoundaryReference } = require('./boundary_worker');

function resolvePythonExecutable() {
  const candidates = process.platform === 'win32' ? ['python3', 'python', 'py'] : ['python3', 'python'];
  for (const candidate of candidates) {
    const probe = spawnSync(candidate, ['--version'], { stdio: 'ignore', windowsHide: true });
    if (!probe.error && probe.status === 0) return candidate;
  }
  throw new Error(`Python executable not found. Tried: ${candidates.join(', ')}`);
}

const PYTHON_EXEC_OPTIONS = {
  encoding: 'utf8',
  env: { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' },
};

async function runApiSearchSuite(ctx) {
  const {
    ROOT,
    FAST_MODE,
    sandbox,
    ctrl,
    snapshots,
    bootSnapshots,
    bootSnaps,
    dynasties,
    loreData,
    enLocale,
    indexHtml,
    htmlSrc,
    cssSrc,
    appCode,
    llmsSrc,
    skillPyPath,
    readmeSrc,
    readmeZhSrc,
    contributingSrc,
    contributingZhSrc,
    qingDyn,
    shapeBbox,
    pointInShape,
    boundarySweepPromise,
  } = ctx;

  // CUJ 9a: 0D Single-Place Resolution & Exact-First Disambiguation (Poems, Passes, Battles, Cities)
  const languan819 = ctrl.inspect({ year: 819, place: '蓝关' });
  assert.strictEqual(languan819.year, 819);
  assert.strictEqual(languan819.polity, '唐');
  assert(languan819.era.includes('元和十四年'), `Expected 元和十四年 for 819 CE, got ${languan819.era}`);
  assert(
    Math.hypot(languan819.coord[0] - 109.52, languan819.coord[1] - 34.03) < 0.2,
    `Expected 蓝关 near [109.52, 34.03], got ${JSON.stringify(languan819.coord)}`
  );

  const jingkou1205 = ctrl.inspect({ year: 1205, place: '京口' });
  assert.strictEqual(jingkou1205.year, 1205);
  assert.strictEqual(jingkou1205.polity, '南宋');
  assert(jingkou1205.modernProvince.includes('江苏'), `Expected 江苏 for 京口, got ${jingkou1205.modernProvince}`);

  // Exact-First check: '西安' and '洛阳' must resolve to the capital settlements, not substring-match a pass's modern description
  const xianHit = ctrl.resolvePlace('西安', 741);
  const luoyangHit = ctrl.resolvePlace('洛阳', 741);
  assert(xianHit && xianHit.kind === 'city', `Expected '西安' to resolve to city, got ${JSON.stringify(xianHit)}`);
  assert(luoyangHit && luoyangHit.kind === 'city', `Expected '洛阳' to resolve to city, got ${JSON.stringify(luoyangHit)}`);

  // CUJ 9b: 1D Same-Year Multi-Stop Poetic Route (?year=763&place=剑外,巴峡,巫峡,襄阳,洛阳)
  const dufu763 = ctrl.inspect({ year: 763, place: '剑外,巴峡,巫峡,襄阳,洛阳' });
  assert(Array.isArray(dufu763.route) && dufu763.route.length === 5, 'Du Fu 763 route must resolve all 5 stops');
  assert(dufu763.route.every((st) => st.year === 763), 'All stops in Du Fu 763 route must share year 763');
  assert(dufu763.routeDistanceKm >= 700 && dufu763.routeDistanceKm <= 1400, `Unexpected Du Fu route distance: ${dufu763.routeDistanceKm} km`);
  assert(
    dufu763.url.includes('year=763') && decodeURIComponent(dufu763.url).includes('place=剑外,巴峡,巫峡,襄阳,洛阳'),
    `Unexpected Du Fu 1D route URL: ${decodeURIComponent(dufu763.url)}`
  );

  // CUJ 9c: 4D Multi-Year Trajectory (?year=1079,1080,1094,1097&place=湖州,黄州,惠州,儋州) + Inline Year Fallback
  const sushiRoute = ctrl.inspect({ year: '1079,1080,1094,1097', place: '湖州,黄州,惠州,儋州' });
  assert(Array.isArray(sushiRoute.route) && sushiRoute.route.length === 4, 'Su Shi route must resolve all 4 stops');
  assert.strictEqual(
    sushiRoute.route.map((s) => s.year).join(','),
    '1079,1080,1094,1097',
    'Su Shi route stops must preserve per-stop years [1079, 1080, 1094, 1097]'
  );
  assert(
    decodeURIComponent(sushiRoute.url).includes('year=1079,1080,1094,1097'),
    `Multi-year route URL must preserve comma-separated years, got ${decodeURIComponent(sushiRoute.url)}`
  );
  const sushiInline = ctrl.inspect({ place: '1079:湖州,1080:黄州,1094:惠州,1097:儋州' });
  assert.strictEqual(
    JSON.stringify(sushiInline.route.map((s) => [s.year, s.place])),
    JSON.stringify(sushiRoute.route.map((s) => [s.year, s.place])),
    'Inline year:place syntax must resolve identically to parallel year= & place= lists'
  );

  // CUJ 9d: Timeline Clamping & No-Year-Zero Contract
  const mingtiaoClamped = ctrl.inspect({ year: -1600, place: '鸣条' });
  assert.strictEqual(mingtiaoClamped.year, -403, 'Years before -403 must clamp to -403 (Warring States start)');
  assert(mingtiaoClamped.modernProvince.includes('山西'), `Expected 鸣条 in 山西, got ${mingtiaoClamped.modernProvince}`);
  const yearZeroNorm = ctrl.inspect({ year: 0, place: '长安' });
  assert.strictEqual(yearZeroNorm.year, 1, 'Year 0 must normalize to 1 CE');

  // Public person spans must not expose chronology placeholders as known life dates.
  const originalLocale = ctrl.locale;
  try {
    for (const locale of ['zh', 'zh-tw', 'en']) {
      ctrl.locale = locale;
      for (const [key, expected] of [
        ['hanxin', [null, -196]],
        ['simaqian', [-145, null]],
        ['sunbin', [null, null]],
        ['liubang', [-256, -195]],
        ['qinshihuang', [-259, -210]],
      ]) {
        const profile = ctrl._resolvePersonProfile(key);
        const storedSpan = JSON.stringify(profile.span);
        const result = ctrl.inspect({ person: key }).person;
        assert(result && result.events.length, `Missing person inspection for ${key}`);
        assert.strictEqual(JSON.stringify(result.span), JSON.stringify(expected),
          `${locale} inspect(${key}) must preserve known dates and return null for unknown endpoints`);
        result.span[0] = 9999;
        assert.strictEqual(JSON.stringify(profile.span), storedSpan,
          'Changing public span results must not mutate stored chronology bounds');
      }
      const mixed = ctrl.inspect({ person: 'liubang,hanxin,simaqian' }).person;
      assert.strictEqual(JSON.stringify(mixed.profiles.map((p) => p.span)),
        JSON.stringify([[-256, -195], [null, -196], [-145, null]]),
        'Multi-person inspection must apply the same endpoint semantics');
      const monarch = ctrl.inspect({ person: '周威烈王' }).person;
      assert(monarch && monarch.key.startsWith('adhoc_'));
      assert.strictEqual(JSON.stringify(monarch.span), '[null,null]',
        'Derived monarch event windows must not be exposed as birth/death dates');
      assert.strictEqual(JSON.stringify(ctrl.inspect({ person: 'anshi' }).person.span), '[755,763]',
        'Storyline date ranges must remain unchanged');
      assert.strictEqual(JSON.stringify(ctrl.inspect({ person: 'yuxi' }).person.span), '[-283,936]',
        'Relic provenance ranges must remain unchanged');
    }
  } finally {
    ctrl.locale = originalLocale;
  }

  // Regression: inspect() advertises `stop` as a 0-based index and accepts any numeric
  // value (!Number.isNaN(Number(stop))). A fractional index must be normalized before it
  // is used to index the person event array: personEvents[1.9] is undefined, which silently
  // dropped the person context and fell back to year -403 (Warring States start) with a
  // null coordinate. URL `?person=liubang&stop=1.9` reaches the same path.
  const fractionalStop = ctrl.inspect({ person: 'liubang', stop: 1.9 });
  const integerStop = ctrl.inspect({ person: 'liubang', stop: 1 });
  assert.strictEqual(
    fractionalStop.year,
    integerStop.year,
    `Fractional stop must resolve like its truncated integer index, got year ${fractionalStop.year} vs ${integerStop.year}`
  );
  assert.strictEqual(
    fractionalStop.person.stop,
    1,
    `Fractional stop must be normalized in the payload, got ${fractionalStop.person.stop}`
  );
  assert(Array.isArray(fractionalStop.coord), 'Fractional stop must keep the active person event coordinate');

  // Follow-up guard: non-finite stops and -0 normalization in inspect()
  const infStop = ctrl.inspect({ person: 'liubang', stop: Infinity });
  assert.strictEqual(infStop.person.stop, -1, `Non-finite stop must normalize to -1, got ${infStop.person.stop}`);
  assert(!infStop.url.includes('Infinity'), `Non-finite stop must not leak into URL: ${infStop.url}`);

  const negZeroStop = ctrl.inspect({ person: 'liubang', stop: -0.5 });
  const zeroStop = ctrl.inspect({ person: 'liubang', stop: 0 });
  assert(Object.is(negZeroStop.person.stop, 0), `Expected -0.5 stop to normalize to +0, got ${negZeroStop.person.stop}`);
  assert.strictEqual(negZeroStop.year, zeroStop.year, 'Truncated -0.5 stop must match stop 0 year');

  // CUJ 9e: 100% Gazetteer & Alias Resolution Coverage
  for (let gIdx = 0; gIdx < loreData.PLACE_GAZETTEER.length; gIdx++) {
    const g = loreData.PLACE_GAZETTEER[gIdx];
    assert(
      g.name && Array.isArray(g.coord) && g.coord.length === 2,
      `Invalid PLACE_GAZETTEER entry: ${JSON.stringify(g)}`
    );
    const [gx, gy] = g.coord;
    assert(
      gx >= 70 && gx <= 135 && gy >= 15 && gy <= 52,
      `Out-of-bounds PLACE_GAZETTEER coordinate [${gx}, ${gy}] for ${g.name}`
    );
    if (g.asciiAliases) {
      assert(
        g.asciiAliases.every((a) => /^[a-z]+$/.test(a)),
        `PLACE_GAZETTEER asciiAliases of ${g.name} must be lowercase ASCII: ${JSON.stringify(g.asciiAliases)}`
      );
    }
    if (!FAST_MODE || gIdx % 10 === 0) {
      const hitMain = ctrl.resolvePlace(g.name, 750);
      assert(hitMain, `resolvePlace failed for PLACE_GAZETTEER primary name: ${g.name}`);
      for (const alias of g.aliases || []) {
        const hitAlias = ctrl.resolvePlace(alias, 750);
        assert(hitAlias, `resolvePlace failed for PLACE_GAZETTEER alias "${alias}" of ${g.name}`);
      }
      if (g.asciiAliases) {
        const searchHits = ctrl._queryQuickSearch(g.asciiAliases[0]);
        assert(
          searchHits.some((r) => r.kind === 'gazetteer' && r.titleZh === g.name),
          `Quick search must find ${g.name} via ASCII alias "${g.asciiAliases[0]}" (same alias source as resolvePlace)`
        );
      }
    }
  }
  assert(
    !appCode.includes('gazetteerPinyin'),
    'ASCII gazetteer aliases must live only in PLACE_GAZETTEER[].asciiAliases, not in an inline app.js table'
  );

  // CUJ 9f: Root Mirror Byte-Level Synchronization Check (if any root mirror files exist)
  const mirrorPairs = [
    ['js/app.js', 'app.js'],
    ['js/lore_core.js', 'lore_core.js'],
    ['js/lore_detail.js', 'lore_detail.js'],
    ['css/style.css', 'style.css'],
  ];
  for (const [srcRel, dstRel] of mirrorPairs) {
    const srcPath = path.join(ROOT, srcRel);
    const dstPath = path.join(ROOT, dstRel);
    if (fs.existsSync(dstPath)) {
      const srcBuf = fs.readFileSync(srcPath);
      const dstBuf = fs.readFileSync(dstPath);
      assert(
        srcBuf.equals(dstBuf),
        `Mirror file out of sync: ${dstRel} differs from ${srcRel} (run: cp ${srcRel} ${dstRel})`
      );
    }
  }

  // CUJ 9g: Full Timeline Sweep (-403 to 2026) — Dynasty, Snapshot & Imperial Era Continuity
  let sweptYears = 0;
  for (let y = ctrl.minYear; y <= ctrl.maxYear; y++) {
    if (y === 0) continue;
    sweptYears++;
    const dIdx = ctrl._findDynastyIndex(y);
    assert(dIdx >= 0 && dIdx < dynasties.length, `Invalid dynasty index ${dIdx} at year ${y}`);
    const d = dynasties[dIdx];
    const sk = ctrl._resolveSnapKey(d, y);
    assert(sk && snapshots[sk], `Missing snapshot "${sk}" resolved at year ${y} (${d.key})`);
    const eraLbl = ctrl.formatEraLabel(y, d);
    assert(
      typeof eraLbl === 'string' &&
        eraLbl.length > 0 &&
        !eraLbl.includes('undefined') &&
        !eraLbl.includes('NaN'),
      `Invalid era label "${eraLbl}" at year ${y} (${d.key})`
    );
  }
  for (const sp of loreData.CHINESE_ERA_SPANS) {
    if (sp[0] < 1912) {
      assert(
        typeof sp[3] === 'string' &&
          sp[3].length >= 2 &&
          typeof sp[4] === 'string' &&
          sp[4].length >= 3,
        `Imperial era span at year ${sp[0]} (${sp[1]}) must include [monarchZh, monarchEn], got ${JSON.stringify(sp)}`
      );
    }
  }
  assert.strictEqual(ctrl.formatEraLabel(-214, dynasties[1]), '秦始皇三十三年');
  assert.strictEqual(ctrl.formatEraLabel(-119, dynasties[2]), '西汉武帝·元狩四年');
  assert.strictEqual(ctrl.formatEraLabel(627, dynasties[9]), '唐太宗·贞观元年');
  assert.strictEqual(ctrl.formatEraLabel(819, dynasties[9]), '唐宪宗·元和十四年');
  assert.strictEqual(ctrl.formatEraLabel(1082, dynasties[11]), '北宋神宗·元丰五年');
  assert.strictEqual(ctrl.formatEraLabel(1587, dynasties[14]), '明万历十五年');
  assert.strictEqual(ctrl.formatEraLabel(1683, dynasties[15]), '清康熙二十二年');
  const prcDynObj = dynasties.find((d) => d.key === 'prc');
  assert.strictEqual(ctrl.formatSpan(prcDynObj), '1949 —', 'PRC dynasty span must be open-ended (1949 —)');
  const prcSearchHit = ctrl._queryQuickSearch('中华人民共和国').find((h) => h.kind === 'dynasty' && h.dynasty.key === 'prc');
  assert(
    prcSearchHit && prcSearchHit.subZh.startsWith('1949—') && prcSearchHit.subEn.startsWith('1949 CE –'),
    `Expected PRC quick search subtitle to use open-ended 1949— / 1949 CE –, got ${JSON.stringify(prcSearchHit)}`
  );

  // CUJ 9h: Adjacent / Overlapping Polity Color Collision Guard across all snapshots
  if (!FAST_MODE) {
    function bboxOverlapOrTouch(a, b, pad = 0.6) {
      return !(
        a.maxX + pad < b.minX ||
        b.maxX + pad < a.minX ||
        a.maxY + pad < b.minY ||
        b.maxY + pad < a.minY
      );
    }
    function hexToLab(hex) {
      if (!hex || typeof hex !== 'string') return null;
      const m = hex.replace('#', '');
      if (m.length !== 6) return null;
      let [r, g, b] = [0, 2, 4].map((i) => parseInt(m.slice(i, i + 2), 16) / 255);
      [r, g, b] = [r, g, b].map((c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
      let x = (r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / 0.95047;
      let y = r * 0.2126729 + g * 0.7151522 + b * 0.0721750;
      let z = (r * 0.0193339 + g * 0.1191920 + b * 0.9503041) / 1.08883;
      [x, y, z] = [x, y, z].map((t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116));
      return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
    }
    function deltaE76(hexA, hexB) {
      const a = hexToLab(hexA);
      const b = hexToLab(hexB);
      if (!a || !b) return 999;
      return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    }
    function outerRingsOf(shape) {
      if (!shape) return [];
      if (shape.type === 'Polygon') return [shape.coordinates[0]];
      if (shape.type === 'MultiPolygon') return shape.coordinates.map((p) => p[0]);
      return [];
    }
    const ADJ_CELL = 0.15;
    const ADJ_GRID_CACHE = new WeakMap();
    function vertexGridFor(shape) {
      let cached = ADJ_GRID_CACHE.get(shape);
      if (!cached) {
        const grid = new Map();
        const pts = [];
        for (const ring of outerRingsOf(shape)) {
          for (const pt of ring) {
            pts.push(pt);
            const k = `${Math.floor(pt[0] / ADJ_CELL)},${Math.floor(pt[1] / ADJ_CELL)}`;
            if (!grid.has(k)) grid.set(k, []);
            grid.get(k).push(pt);
          }
        }
        cached = { grid, pts };
        ADJ_GRID_CACHE.set(shape, cached);
      }
      return cached;
    }
    function areShapesAdjacent(shapeA, shapeB) {
      if (!shapeA || !shapeB) return false;
      const boxA = shapeBbox(shapeA);
      const boxB = shapeBbox(shapeB);
      if (!bboxOverlapOrTouch(boxA, boxB, 0.15)) return false;
      const { grid } = vertexGridFor(shapeA);
      const { pts } = vertexGridFor(shapeB);
      let near = 0;
      for (let i = 0; i < pts.length; i++) {
        const [x, y] = pts[i];
        const cx = Math.floor(x / ADJ_CELL);
        const cy = Math.floor(y / ADJ_CELL);
        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            const list = grid.get(`${cx + dx},${cy + dy}`);
            if (!list) continue;
            for (let k = 0; k < list.length; k++) {
              const [ax, ay] = list[k];
              if (Math.hypot(ax - x, ay - y) <= 0.12 && ++near >= 2) return true;
            }
          }
        }
      }
      return false;
    }
    // User-approved same-lineage regime exemptions (Japanese-occupied zones; Nanyue/Minyue Yue polities)
    const COLOR_CONTRAST_EXEMPT_PAIRS = new Set([
      '伪满洲国|关内日占区',
      '南越|闽越',
      '南海（赵佗）|闽越',
    ]);
    for (const [sk, snap] of Object.entries(snapshots)) {
      if (!snap || Array.isArray(snap)) continue;
      const activePols = (snap.polities || []).filter(
        (p) => (p.role === 'main' || p.role === 'rival') && p.tint && p.title
      );
      for (let i = 0; i < activePols.length; i++) {
        for (let j = i + 1; j < activePols.length; j++) {
          const pA = activePols[i];
          const pB = activePols[j];
          if (pA.title === pB.title) continue;
          if (pA.tint.toLowerCase() === pB.tint.toLowerCase()) {
            const boxA = shapeBbox(pA.shape);
            const boxB = shapeBbox(pB.shape);
            assert(
              !bboxOverlapOrTouch(boxA, boxB),
              `Polity color collision in ${sk}: "${pA.title}" and "${pB.title}" share identical tint ${pA.tint} with overlapping/adjacent bounds`
            );
          }
          const pairKey = [pA.title, pB.title].sort().join('|');
          if (!COLOR_CONTRAST_EXEMPT_PAIRS.has(pairKey)) {
            const dE = deltaE76(pA.tint, pB.tint);
            if (dE < 15) {
              assert(
                !areShapesAdjacent(pA.shape, pB.shape),
                `Polity perceptual color collision in ${sk}: adjacent "${pA.title}" (${pA.tint}) and "${pB.title}" (${pB.tint}) have Lab ΔE=${dE.toFixed(1)} < 15`
              );
            }
          }
        }
      }
    }

    // CUJ 9h2: Territorial Exclusivity Guard — no two main/rival/protectorate polities in one snapshot may overlap.
    // Overlap area is estimated by grid sampling inside the shared bounding box (0.2° step ≈ 0.04 deg² per cell);
    // anything above 0.3 deg² (~3,000 km²) is a real overlap rather than shared-border sampling noise.
    const OVERLAP_STEP = 0.2;
    const OVERLAP_MAX_DEG2 = 0.3;
    function sampledOverlapDeg2(shapeA, shapeB) {
      const a = shapeBbox(shapeA);
      const b = shapeBbox(shapeB);
      const x0 = Math.max(a.minX, b.minX);
      const y0 = Math.max(a.minY, b.minY);
      const x1 = Math.min(a.maxX, b.maxX);
      const y1 = Math.min(a.maxY, b.maxY);
      if (x0 >= x1 || y0 >= y1) return 0;
      const limitCells = Math.ceil(OVERLAP_MAX_DEG2 / (OVERLAP_STEP * OVERLAP_STEP) + 1);
      let hits = 0;
      for (let x = x0 + OVERLAP_STEP / 2; x < x1; x += OVERLAP_STEP) {
        for (let y = y0 + OVERLAP_STEP / 2; y < y1; y += OVERLAP_STEP) {
          if (pointInShape(x, y, shapeA) && pointInShape(x, y, shapeB)) {
            hits++;
            if (hits > limitCells) return hits * OVERLAP_STEP * OVERLAP_STEP;
          }
        }
      }
      return hits * OVERLAP_STEP * OVERLAP_STEP;
    }
    let overlapPairsChecked = 0;
    for (const [sk, snap] of Object.entries(snapshots)) {
      if (!snap || Array.isArray(snap)) continue;
      const pols = (snap.polities || []).filter(
        (p) => (p.role === 'main' || p.role === 'rival' || p.role === 'protectorate') && p.shape
      );
      for (let i = 0; i < pols.length; i++) {
        for (let j = i + 1; j < pols.length; j++) {
          overlapPairsChecked++;
          const area = sampledOverlapDeg2(pols[i].shape, pols[j].shape);
          assert(
            area <= OVERLAP_MAX_DEG2,
            `Territorial overlap in ${sk}: "${pols[i].title}" [${pols[i].role}] and "${pols[j].title}" [${pols[j].role}] share ≈${area.toFixed(2)} deg² — carve the larger polity by the smaller one`
          );
        }
      }
    }
    assert(
      overlapPairsChecked > 300,
      `Expected to check hundreds of polity pairs, checked ${overlapPairsChecked}`
    );
    // Regression anchors for overlaps fixed in this guard's first run
    const tangA1 = snapshots.s_tang_a1;
    const tangMainA1 = tangA1.polities.find((p) => p.role === 'main');
    assert(
      !pointInShape(99.5, 36.6, tangMainA1.shape),
      's_tang_a1: Tang main polygon must not cover the Tuyuhun basin (Qinghai Lake area)'
    );
    const yuanA = snapshots.s_yuan_a;
    const yuanMain = yuanA.polities.find((p) => p.role === 'main');
    assert(
      !pointInShape(91.1, 29.7, yuanMain.shape),
      's_yuan_a: Yuan main polygon must leave Lhasa to the 吐蕃（总制院辖） protectorate'
    );
    const xihanE = snapshots.s_xihan_e;
    const gengshiMain = xihanE.polities.find((p) => p.role === 'main');
    const weixiaoRival = xihanE.polities.find((p) => p.title.includes('隗嚣'));
    assert(
      pointInShape(108.9, 34.3, gengshiMain.shape) && !pointInShape(108.9, 34.3, weixiaoRival.shape),
      's_xihan_e: Chang\'an (108.9, 34.3) must belong exclusively to 更始 rather than 隗嚣'
    );
  }

  // CUJ 9i: Quick Search (_queryQuickSearch) End-to-End Verification (Era Chinese Numerals, Emperors, Cities, Passes, Events, Journeys)
  const eraHit1 = ctrl._queryQuickSearch('元狩二年');
  assert(
    eraHit1.length > 0 && eraHit1[0].kind === 'era' && eraHit1[0].year === -121,
    `Expected '元狩二年' to resolve to -121 BCE era, got ${JSON.stringify(eraHit1[0])}`
  );
  const eraHit2 = ctrl._queryQuickSearch('贞观元年');
  assert(
    eraHit2.length > 0 && eraHit2[0].kind === 'era' && eraHit2[0].year === 627,
    `Expected '贞观元年' to resolve to 627 CE era, got ${JSON.stringify(eraHit2[0])}`
  );
  const eraHit3 = ctrl._queryQuickSearch('公元前214年');
  assert(
    eraHit3.length > 0 && eraHit3[0].kind === 'era' && eraHit3[0].year === -214,
    `Expected '公元前214年' to resolve to -214 BCE, got ${JSON.stringify(eraHit3[0])}`
  );
  const empHit1 = ctrl._queryQuickSearch('汉武帝');
  assert(
    empHit1.some((item) => item.kind === 'era' && item.year === -140),
    `Expected '汉武帝' quick search to include -140 BCE accession era, got ${JSON.stringify(empHit1)}`
  );
  const empHit2 = ctrl._queryQuickSearch('宋神宗');
  assert(
    empHit2.some((item) => item.kind === 'era' && item.year === 1068),
    `Expected '宋神宗' quick search to include 1068 CE accession era, got ${JSON.stringify(empHit2)}`
  );
  const empHit3 = ctrl._queryQuickSearch('明神宗');
  assert(
    empHit3.some((item) => item.kind === 'era' && item.year === 1573),
    `Expected '明神宗' quick search to include 1573 CE Wanli accession era, got ${JSON.stringify(empHit3)}`
  );
  const passSearch = ctrl._queryQuickSearch('函谷关');
  assert(
    passSearch.some((item) => item.kind === 'pass' && item.passKey === 'hanguguan'),
    'Quick search for "函谷关" must return strategic pass entry'
  );
  const eventSearch = ctrl._queryQuickSearch('淝水之战');
  assert(
    eventSearch.some((item) => item.kind === 'event' && item.year === 383),
    'Quick search for "淝水之战" must return 383 CE milestone event'
  );
  for (const [query, year, title] of [
    ['nanjingtiaoyue', 1842, '南京条约'],
    ['nibuchutiaoyue', 1689, '尼布楚条约'],
  ]) {
    assert(
      ctrl._queryQuickSearch(query).some(item => item.kind === 'event' &&
        item.rawYear === year && item.titleZh.includes(title)),
      `Event pinyin search failed: ${query}`
    );
  }
  const personJourneySearch = ctrl._queryQuickSearch('苏轼');
  assert(
    personJourneySearch.some((item) => item.kind === 'person' && item.personKey === 'sushi') &&
      !personJourneySearch.some((item) => item.kind === 'journey'),
    'Quick search for "苏轼" must return unified person chronicle without duplicate journey entries'
  );
  const quizSearch = ctrl._queryQuickSearch('舆图寻址');
  assert(
    quizSearch.some((item) => item.kind === 'quiz'),
    'Quick search for "舆图寻址" must return the Map Pinpoint Quiz entry'
  );
  assert(
    appCode.includes('sr-showcase-row') &&
      appCode.includes('sr-cycle-btn') &&
      appCode.includes('sr-search-guide') &&
      appCode.includes('sr-chip-btn') &&
      !appCode.includes("head.className = 'sr-section-head'"),
    'Empty quick-search dropdown must render rotatable showcase rows + search guide chips without bulky .sr-section-head banners'
  );

  // CUJ 9j: 7 Historical Journeys Full Stop & Bilingual Completeness Verification
  let totalJourneyStops = 0;
  for (const j of loreData.HISTORICAL_JOURNEYS) {
    assert(
      j.key && j.titleZh && j.titleEn && Array.isArray(j.stops) && j.stops.length >= 8,
      `Invalid journey metadata for ${j && j.key}`
    );
    for (const st of j.stops) {
      totalJourneyStops++;
      assert(
        typeof st.year === 'number' && st.year >= -403 && st.year <= 2026 && st.year !== 0,
        `Invalid stop year ${st.year} in journey ${j.key}`
      );
      assert(
        Array.isArray(st.coord) &&
          st.coord.length === 2 &&
          st.coord[0] >= 60 &&
          st.coord[0] <= 135 &&
          st.coord[1] >= 15 &&
          st.coord[1] <= 55,
        `Out-of-bounds stop coord ${JSON.stringify(st.coord)} in journey ${j.key}`
      );
      for (const viaPt of st.via || []) {
        assert(
          Array.isArray(viaPt) &&
            viaPt.length === 2 &&
            viaPt[0] >= 60 &&
            viaPt[0] <= 135 &&
            viaPt[1] >= 15 &&
            viaPt[1] <= 55,
          `Out-of-bounds via point ${JSON.stringify(viaPt)} in journey ${j.key}`
        );
      }
      for (const reqField of [
        'eraZh',
        'ancientZh',
        'modernZh',
        'ancientEn',
        'modernEn',
        'titleZh',
        'titleEn',
        'descZh',
        'descEn',
        'quoteZh',
        'quoteEn',
      ]) {
        assert(
          typeof st[reqField] === 'string' && st[reqField].trim().length > 0,
          `Missing bilingual field "${reqField}" at stop ${st.ancientZh || st.year} in journey ${j.key}`
        );
      }
    }
  }

  // CUJ 9k: Python CLI (skills/jiangshan-atlas/scripts/jiangshan.py) Execution Smoke Test
  if (!FAST_MODE) {
    const PYTHON_BIN = resolvePythonExecutable();
    const cliOut = execFileSync(
      PYTHON_BIN,
      [skillPyPath, '--year', '1079, 1080, 1094, 1097', '--place', '湖州 → 黄州 → 惠州 → 儋州'],
      PYTHON_EXEC_OPTIONS
    ).trim();
    const decodedCliOut = decodeURIComponent(cliOut);
    assert(
      decodedCliOut.includes('URL: https://deanchen.me/jiangshan-map/?year=1079,1080,1094,1097&place=湖州,黄州,惠州,儋州'),
      `Unexpected jiangshan.py CLI output: ${decodedCliOut}`
    );

    const chibiCliOut = execFileSync(
      PYTHON_BIN,
      [skillPyPath, '--event', 'chibi', '--stop', '4', '--inspect'],
      PYTHON_EXEC_OPTIONS
    ).trim();
    assert(
      chibiCliOut.includes('URL: https://deanchen.me/jiangshan-map/?event=chibi&stop=4'),
      `Expected --event chibi --stop 4 URL, got: ${chibiCliOut}`
    );
    const chibiMatch = chibiCliOut.match(/^Inspect:\s*(.+)$/m);
    assert(chibiMatch, `Missing Inspect line in --event chibi output: ${chibiCliOut}`);
    const chibiInspect = JSON.parse(chibiMatch[1]);
    assert.strictEqual(chibiInspect.year, 208);
    assert.strictEqual(chibiInspect.person && chibiInspect.person.key, 'chibi');
    assert.strictEqual(chibiInspect.person && chibiInspect.person.stop, 4);
    assert(
      chibiInspect.url && chibiInspect.url.includes('?event=chibi&stop=4'),
      `Expected ?event=chibi&stop=4 in inspect url, got: ${chibiInspect.url}`
    );

    const personChibiOut = execFileSync(
      PYTHON_BIN,
      [skillPyPath, '--person', 'chibi', '--inspect'],
      PYTHON_EXEC_OPTIONS
    ).trim();
    const personChibiMatch = personChibiOut.match(/^Inspect:\s*(.+)$/m);
    assert(personChibiMatch, `Missing Inspect line in --person chibi output: ${personChibiOut}`);
    const personChibiInspect = JSON.parse(personChibiMatch[1]);
    assert(
      personChibiInspect.url &&
        personChibiInspect.url.includes('?event=chibi') &&
        !personChibiInspect.url.includes('?person=chibi'),
      `--person chibi --inspect must preserve ?event=chibi in url, got: ${personChibiInspect.url}`
    );

    const inspectLiBai = (...flags) => JSON.parse(execFileSync(
      PYTHON_BIN, [skillPyPath, '--person', 'libai', '--stop', '8', '--inspect', ...flags],
      PYTHON_EXEC_OPTIONS
    ).match(/^Inspect:\s*(.+)$/m)[1]);
    const plainLiBai = inspectLiBai('--lang', 'en');
    const citedLiBai = inspectLiBai('--lang', 'en', '--sources');
    assert.strictEqual(citedLiBai.person.stop, 8);
    assert.strictEqual(citedLiBai.url, plainLiBai.url);
    const liBaiStops = citedLiBai.person.events.filter((e) => e.year === 744);
    assert.deepStrictEqual(liBaiStops.map((e) => e.citations[0].sourceKey), [
      'journey:libai:744', 'journey:libai:744-2',
    ]);
    assert.deepStrictEqual(liBaiStops.map((e) => e.citations[0].locator.split(' ')[0]), [
      '卷225', '卷166',
    ]);
    assert(liBaiStops[1].citations[0].url.endsWith('#梁園吟'));
    assert(liBaiStops[1].citations[0].titleEn.includes('Tang'));
    assert.strictEqual(citedLiBai.person.events.length, 12);
    for (const event of citedLiBai.person.events) {
      assert(event.citations.length > 0, `Missing Li Bai stop citations for ${event.year}`);
      delete event.citations;
    }
    assert.deepStrictEqual(citedLiBai, plainLiBai);

    // Both views of Weishui use the same map year and retain their existing stop links.
    for (const [mode, key, stop] of [['person', 'hanxin', 5], ['event', 'chuhan', 7]]) {
      const out = execFileSync(
        PYTHON_BIN, [skillPyPath, `--${mode}`, key, '--stop', String(stop), '--inspect'],
        PYTHON_EXEC_OPTIONS
      );
      const match = out.match(/^Inspect:\s*(.+)$/m);
      assert(match, `Missing Inspect line for ${key} stop ${stop}`);
      const inspect = JSON.parse(match[1]);
      assert.strictEqual(inspect.year, -203);
      assert.strictEqual(inspect.person.stop, stop);
      assert(inspect.url.includes(`?${mode}=${key}&stop=${stop}`));
    }

    const polityCliOut = execFileSync(
      PYTHON_BIN,
      [skillPyPath, '--polity', 'houtang'],
      PYTHON_EXEC_OPTIONS
    ).trim();
    assert(
      polityCliOut.includes('URL: https://deanchen.me/jiangshan-map/?polity=houtang'),
      `Expected --polity houtang URL, got: ${polityCliOut}`
    );
  }

  // CUJ 9k2: GeoJSON export keeps the CHGIS-derived prefecture layer out by default, and any exported
  // file that does contain it (--with-prefectures) carries the CHGIS terms instead of GPL-3.0.
  if (!FAST_MODE) {
    const exportScript = path.join(ROOT, 'scripts', 'export_geojson.js');
    const exportRoot = fs.mkdtempSync(path.join(require('os').tmpdir(), 'jiangshan-export-'));
    try {
      for (const withPref of [false, true]) {
        const outDir = path.join(exportRoot, withPref ? 'with' : 'default');
        execFileSync(process.execPath, [exportScript, outDir, ...(withPref ? ['--with-prefectures'] : [])], { encoding: 'utf8' });
        let prefFiles = 0;
        for (const f of fs.readdirSync(path.join(outDir, 'snapshots'))) {
          const fc = JSON.parse(fs.readFileSync(path.join(outDir, 'snapshots', f), 'utf8'));
          const hasPref = fc.features.some((ft) => ft.properties.layer === 'prefecture');
          if (hasPref) prefFiles++;
          assert(!hasPref || withPref, `Default GeoJSON export must not include the CHGIS prefecture layer (${f})`);
          assert.strictEqual(
            fc.license.includes('CHGIS'),
            hasPref,
            `Export ${f}: the license must name CHGIS exactly when the file contains prefecture features`
          );
        }
        assert(!withPref || prefFiles > 150, `--with-prefectures must export the prefecture layer, got ${prefFiles} files`);
        if (withPref) continue;
        // Settlements carry the same year range as their dynasty in index.json (a boundary year
        // belongs to the later dynasty) and the appear / vanish years the app hides them by.
        const exportIndex = JSON.parse(fs.readFileSync(path.join(outDir, 'index.json'), 'utf8'));
        const exportDyn = new Map(exportIndex.dynasties.map((d) => [d.key, d]));
        const exportSettlements = JSON.parse(fs.readFileSync(path.join(outDir, 'settlements.geojson'), 'utf8')).features;
        for (const ft of exportSettlements) {
          const sp = ft.properties;
          const ed = exportDyn.get(sp.dynasty);
          assert(
            ed && sp.from === ed.from && sp.to === ed.to,
            `Exported settlement "${sp.ancient}" (${sp.dynasty}) spans ${sp.from}..${sp.to} but index.json gives ${ed && ed.from}..${ed && ed.to}`
          );
        }
        const exportTianjing = exportSettlements.find((ft) => ft.properties.dynasty === 'qing' && ft.properties.ancient === '天京');
        assert(
          exportTianjing && exportTianjing.properties.appear === 1853 && exportTianjing.properties.vanish === 1864,
          'Exported settlement 天京 must carry appear 1853 / vanish 1864'
        );
      }
    } finally {
      fs.rmSync(exportRoot, { recursive: true, force: true });
    }
  }

  // CUJ 9l: Neighbor Polity Clean Fill & Stray Full-China Ring Guard
  assert(
    !cssSrc.includes('fill: url(#diag-hatch)'),
    'css/style.css must not apply diagonal hatch pattern (url(#diag-hatch)) to .polity-shape.neighbor'
  );
  for (const [bundleLabel, snapBundle] of FAST_MODE
    ? [['atlas_boot.js', bootSnapshots]]
    : [
        ['atlas_boot.js', bootSnapshots],
        ['atlas_snapshots.js', snapshots],
      ]) {
    for (const [sk, snap] of Object.entries(snapBundle)) {
      if (!snap || Array.isArray(snap)) continue;
      for (const pol of snap.polities || []) {
        if (pol.role === 'main') continue;
        const polys = pol.shape.type === 'Polygon' ? [pol.shape.coordinates] : pol.shape.coordinates;
        for (const poly of polys) {
          const ring = poly[0] || [];
          let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
          for (const [x, y] of ring) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
          assert(
            !(minX < 98 && maxX > 122 && minY < 20 && maxY > 41),
            `[${bundleLabel}:${sk}] Non-main polity "${pol.title}" (${pol.role}) contains stray full-China outline ring [${minX.toFixed(1)},${minY.toFixed(1)},${maxX.toFixed(1)},${maxY.toFixed(1)}]`
          );
        }
      }
    }
  }

  // CUJ 9m: Major Territorial Change Milestones & Map Linkage Verification
  const territorialMilestoneChecks = [
    { dyn: 'zhanguo', year: -300, keyword: '秦开' },
    { dyn: 'donghan', year: 43, keyword: '马援' },
    { dyn: 'sanguo', year: 238, keyword: '公孙渊' },
    { dyn: 'nanbei', year: 554, keyword: '西梁' },
    { dyn: 'sui', year: 587, keyword: '西梁' },
    { dyn: 'tang', year: 635, keyword: '吐谷浑' },
    { dyn: 'tang', year: 648, keyword: '王玄策' },
    { dyn: 'nansong', year: 1234, keyword: '端平入洛' },
    { dyn: 'yuan', year: 1288, keyword: '宣政院' },
    { dyn: 'qing', year: 1881, keyword: '伊犁' },
    { dyn: 'qing', year: 1898, keyword: '胶州湾' },
    { dyn: 'roc', year: 1916, keyword: '袁世凯' },
    { dyn: 'roc', year: 1920, keyword: '直皖战争' },
    { dyn: 'roc', year: 1924, keyword: '黄埔军校' },
    { dyn: 'roc', year: 1926, keyword: '北伐' },
    { dyn: 'roc', year: 1928, keyword: '北伐完成' },
    { dyn: 'roc', year: 1931, keyword: '九一八' },
    { dyn: 'roc', year: 1932, keyword: '满洲国' },
    { dyn: 'roc', year: 1945, keyword: '台湾' },
    { dyn: 'roc', year: 1946, keyword: '外蒙古' },
  ];
  for (const tmc of territorialMilestoneChecks) {
    const d = dynasties.find((item) => item.key === tmc.dyn);
    assert(d, `Missing dynasty ${tmc.dyn} in DYNASTY_DATA`);
    const m = (d.milestones || []).find((item) => item.year === tmc.year);
    assert(m, `Missing milestone for year ${tmc.year} in dynasty ${tmc.dyn}`);
    assert(
      m.headline.includes(tmc.keyword),
      `Milestone ${tmc.dyn}:${tmc.year} headline does not contain "${tmc.keyword}": ${m.headline}`
    );
    assert(Array.isArray(m.coord) && m.coord.length === 2, `Milestone ${tmc.dyn}:${tmc.year} missing coordinate`);
    const snapAtYear = ctrl._resolveSnapKey(d, tmc.year);
    const snapPrevYear = ctrl._resolveSnapKey(d, tmc.year - 1);
    assert(
      snapAtYear !== snapPrevYear,
      `Territorial milestone ${tmc.dyn}:${tmc.year} (${tmc.keyword}) must trigger a real polygon snapshot transition, but both ${tmc.year - 1} and ${tmc.year} resolved to "${snapAtYear}"`
    );
  }

  // CUJ 9n: Historical Landmark Events Full Integrity, Bilingual Precision & Quick Search Coverage
  const dynKeySet = new Set(dynasties.map((d) => d.key));
  for (const lm of loreData.PLACE_LANDMARK_EVENTS) {
    assert(
      dynKeySet.has(lm.dynastyKey),
      `Invalid dynastyKey "${lm.dynastyKey}" in landmark event: ${lm.zh}`
    );
    const d = dynasties.find((dyn) => dyn.key === lm.dynastyKey);
    assert(
      lm.year >= d.fromYear && lm.year <= d.toYear,
      `Landmark event year ${lm.year} out of bounds [${d.fromYear}, ${d.toYear}] for ${d.key}: ${lm.zh}`
    );
    assert(
      Array.isArray(lm.coord) &&
        lm.coord.length === 2 &&
        lm.coord[0] >= 60 &&
        lm.coord[0] <= 135 &&
        lm.coord[1] >= 15 &&
        lm.coord[1] <= 55,
      `Out-of-bounds landmark coord ${JSON.stringify(lm.coord)} in ${lm.zh}`
    );
    assert(
      typeof lm.zh === 'string' &&
        lm.zh.trim().length >= 10 &&
        lm.zh.trim().length <= 34 &&
        (lm.zh.match(/“/g) || []).length === (lm.zh.match(/”/g) || []).length &&
        (lm.zh.match(/《/g) || []).length === (lm.zh.match(/》/g) || []).length &&
        typeof lm.en === 'string' &&
        lm.en.trim().length >= 24 &&
        lm.en.trim().length <= 108 &&
        (lm.en.match(/“/g) || []).length === (lm.en.match(/”/g) || []).length &&
        !/[\u4e00-\u9fa5]/.test(lm.en) &&
        !/(?:^|\s)(a|an|the|and|or|to|of|in|on|at|by|for|with|from|as|into|is|was|are|were|where|whom|who|which|that|his|her|its|their|over|under|after|before|while)$/i.test(
          lm.en.trim()
        ),
      `Invalid, truncated, or out-of-bounds bilingual text in landmark event: ${JSON.stringify(lm)}`
    );
    assert(
      typeof lm.site === 'string' &&
        lm.site.trim().length > 0 &&
        typeof lm.siteEn === 'string' &&
        lm.siteEn.trim().length > 0 &&
        !/[\u4e00-\u9fa5]/.test(lm.siteEn),
      `Invalid bilingual site in landmark event: ${JSON.stringify(lm)}`
    );
  }

  // Quick search coverage verification for landmark events and newly indexed places
  const sampleSearchQueries = [
    ['迁都咸阳', 'event'],
    ['水淹七军', 'event'],
    ['风波亭', 'event'],
    ['积水潭', 'event'],
    ['井陉之战', 'event'],
    ['洛邑', 'gazetteer'],
    ['东京汴梁', 'gazetteer'],
    ['井陉关', 'pass'],
  ];
  for (const [query, expectedKind] of sampleSearchQueries) {
    const hits = ctrl._queryQuickSearch(query);
    assert(
      hits.length > 0 && hits.some((h) => h.kind === expectedKind),
      `Expected quick search query "${query}" to return at least one result of kind "${expectedKind}", got: ${JSON.stringify(hits.map((h) => ({ title: h.titleZh, kind: h.kind })))}`
    );
  }
  for (const dedupQuery of ['赤壁', '鸿门宴', '玄武门', '虎牢', '水淹七军', '北京保卫战']) {
    const eventHits = ctrl._queryQuickSearch(dedupQuery).filter((h) => h.kind === 'event');
    const seenYearSite = new Set();
    for (const h of eventHits) {
      const key = `${h.year}:${Math.round(h.coord[0])},${Math.round(h.coord[1])}`;
      assert(
        !seenYearSite.has(key),
        `Duplicate quick search event result for "${dedupQuery}" at ${key}: ${JSON.stringify(eventHits.map((e) => ({ year: e.year, title: e.titleZh })))}`
      );
      seenYearSite.add(key);
    }
  }
  assert(
    ctrl._queryQuickSearch('乌林').some((h) => h.kind === 'event' && h.year === 208),
    'Expected merged landmark keyword "乌林" to match the 208 CE Battle of Red Cliffs event'
  );
  const zhenguanHits = ctrl._queryQuickSearch('贞观');
  assert(
    zhenguanHits.length > 0 &&
      zhenguanHits[0].kind === 'era' &&
      !zhenguanHits.some((h) => h.kind === 'city'),
    `Expected bare era query "贞观" to rank era first and exclude remark-only city hits, got: ${JSON.stringify(zhenguanHits.map((h) => ({ kind: h.kind, title: h.titleZh })))}`
  );
  const yueyangCityHit = ctrl
    ._queryQuickSearch('岳阳楼')
    .find((h) => h.kind === 'city' && h.titleZh === '岳州');
  assert(
    yueyangCityHit && yueyangCityHit.subZh.includes('岳阳楼'),
    `Expected remark-matched city "岳州" for query "岳阳楼" to surface remark in subZh, got: ${JSON.stringify(yueyangCityHit)}`
  );

  // CUJ 9o: First-Level Administrative Boundary Deduplication, Search Deduplication & Bilingual Polish
  assert(
    cssSrc.includes('.region-shape-casing') && cssSrc.includes('.region-shape'),
    'css/style.css must define both .region-shape-casing and .region-shape'
  );
  ctx.ensureHydrated();
  {
    let snapshotsChecked = 0;
    let anchorsChecked = 0;
    const checkBoundary = (snapshot, name) => {
      const before = { ...snapshot };
      const after = { ...snapshot };
      const expected = buildRegionBoundaryReference.call(ctrl, before);
      const actual = ctrl._buildRegionBoundaryPath(after);
      assert.strictEqual(actual, expected, `Region boundary geometry changed: ${name}`);
      assert.strictEqual(ctrl._buildRegionBoundaryPath(after), actual, `Boundary cache changed: ${name}`);
      assert.strictEqual(typeof after._allowRegionAnchor, typeof before._allowRegionAnchor);
      if (before._allowRegionAnchor) {
        const points = [];
        for (let lng = 66; lng <= 142; lng += 9.5) {
          for (let lat = 14; lat <= 55; lat += 6.8) points.push([lng, lat]);
        }
        for (const region of snapshot.regions || []) if (region.anchor) points.push(region.anchor);
        for (const point of points) {
          assert.strictEqual(after._allowRegionAnchor(...point), before._allowRegionAnchor(...point),
            `Region label-anchor classification changed: ${name}`);
          anchorsChecked++;
        }
      }
      return { before, after, expected };
    };
    if (FAST_MODE) {
      const entries = Object.entries(ctrl.snapshots).filter(([, s]) => !Array.isArray(s));
      entries.forEach(([key, snapshot], sIdx) => {
        if (sIdx % 25 === 0) {
          checkBoundary(snapshot, key);
          snapshotsChecked++;
        }
      });
      assert(snapshotsChecked >= 8 && anchorsChecked > 600, 'Fast-mode boundary equivalence sample must cover representative snapshots');
    } else {
      const workerResults = await boundarySweepPromise;
      for (const r of workerResults) {
        snapshotsChecked += r.snapshotsChecked;
        anchorsChecked += r.anchorsChecked;
      }
      assert(snapshotsChecked > 180 && anchorsChecked > 16000,
        'Boundary equivalence must cover the full atlas');
    }

    const rectangle = (x0, y0, x1, y1) => ({
      type: 'Polygon', coordinates: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]],
    });
    const dense = points => {
      const ring = [];
      for (let i = 0; i < points.length; i++) {
        const a = points[i], b = points[(i + 1) % points.length];
        for (let k = 0; k < 20; k++) {
          ring.push([a[0] + (b[0] - a[0]) * k / 20, a[1] + (b[1] - a[1]) * k / 20]);
        }
      }
      ring.push(ring[0]);
      return { type: 'Polygon', coordinates: [ring] };
    };
    const regions = (x0, x1, y) => [
      { title: 'north', shape: rectangle(x0, y, x1, y + 1) },
      { title: 'south', shape: rectangle(x0, y - 1, x1, y) },
    ];
    const main = { title: 'main', role: 'main', shape: rectangle(0, -20, 70, 30) };
    const notched = {
      title: 'rival', role: 'rival',
      shape: dense([[10, 0], [60, 0], [60, 10], [40, 10], [40, 5], [20, 5], [20, 10], [10, 10]]),
    };
    const rivals = [
      { title: 'east', role: 'rival', shape: rectangle(80, 0, 90, 10) },
      { title: 'west', role: 'rival', shape: rectangle(-40, 0, -30, 10) },
    ];
    for (const [name, polities, regionList, draws, anchor] of [
      ['multi-regime 0.55 midpoint exclusion', [main, notched, ...rivals], regions(25, 35, 5.5), false, null],
      ['three-regime midpoint control', [main, notched, rivals[0]], regions(25, 35, 5.5), true, null],
      ['multi-regime 0.38 endpoint exclusion', [main, notched, ...rivals], regions(20.3, 30, 7), false, null],
      ['three-regime endpoint control', [main, notched, rivals[0]], regions(20.3, 30, 7), true, null],
      ['rival area 50 remains eligible', [
        { title: 'rival', role: 'rival', shape: rectangle(20, 5, 30, 10) }, rivals[0],
      ], regions(22, 28, 7), true, [25, 8, true]],
      ['area-50 main activates area-30 rival suppression', [
        { title: 'rival', role: 'rival', shape: rectangle(0, 0, 6, 5) },
        { title: 'main', role: 'main', shape: rectangle(10, 0, 20, 5) },
      ], regions(1, 5, 2.5), false, [3, 2, false]],
    ]) {
      const { before, after, expected } = checkBoundary({ regions: regionList, polities }, name);
      assert.strictEqual(Boolean(expected), draws, `Vacuous reference fixture: ${name}`);
      if (anchor) {
        assert.strictEqual(before._allowRegionAnchor(anchor[0], anchor[1]), anchor[2]);
        assert.strictEqual(after._allowRegionAnchor(anchor[0], anchor[1]), anchor[2]);
      }
    }
    console.log(`  [boundary equivalence] ${snapshotsChecked} snapshots, ${anchorsChecked} anchors, 6 margin/threshold fixtures`);
  }
  const tangDyn = dynasties.find((d) => d.key === 'tang');
  const tang780Key = ctrl._resolveSnapKey(tangDyn, 780);
  const tang780Snap = snapshots[tang780Key];
  assert(
    tang780Snap && Array.isArray(tang780Snap.regions) && tang780Snap.regions.length >= 10,
    `Missing ${tang780Key} circuits (regions)`
  );
  const tang780RegPath = ctrl._buildRegionBoundaryPath(tang780Snap);
  assert(
    typeof tang780RegPath === 'string' && tang780RegPath.length > 500,
    `Expected non-empty deduplicated region boundary SVG path for s_tang_780, got length ${tang780RegPath ? tang780RegPath.length : 0}`
  );
  assert.strictEqual(
    ctrl._buildRegionBoundaryPath(tang780Snap),
    tang780RegPath,
    '_buildRegionBoundaryPath must return cached SVG path on subsequent calls'
  );
  assert.strictEqual(
    ctrl._buildRegionBoundaryPath(snapshots.s_prc),
    '',
    's_prc must skip duplicate region boundary stroke over modern grpProvinces'
  );
  if (!FAST_MODE) {
    for (const checkSnapKey of [
      's_zhanguo_a2',
      's_zhanguo_b0',
      's_qin_a',
      's_qin_b',
      's_qin',
      's_xihan_b',
      's_donghan',
      's_sanguo',
      's_dongjin_a',
      's_dongjin_c',
      's_nanbei_b',
      's_nanbei_c',
      's_nanbei_d',
      's_nanbei_e',
      's_sui',
      's_tang_a5',
      's_wudai_a',
      's_beisong_b',
      's_nansong_a',
      's_yuan',
      's_ming_a',
      's_qing_1755',
      's_qing_d',
      's_roc',
    ]) {
      const checkSnap = snapshots[checkSnapKey];
      assert(checkSnap && Array.isArray(checkSnap.regions) && checkSnap.regions.length > 0, `Missing regions on ${checkSnapKey}`);
      const regPath = ctrl._buildRegionBoundaryPath(checkSnap);
      const minPathLen = checkSnapKey === 's_zhanguo_a2' ? 150 : 500;
      assert(regPath.length > minPathLen, `Expected non-empty region boundary path on ${checkSnapKey}`);
      const segRe = /([ML])(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g;
      let m;
      let prevX = NaN;
      let prevY = NaN;
      let straightRulerSegs = 0;
      while ((m = segRe.exec(regPath)) !== null) {
        const cmd = m[1];
        const x = parseFloat(m[2]);
        const y = parseFloat(m[3]);
        if (cmd === 'L' && !Number.isNaN(prevX)) {
          const dx = Math.abs(x - prevX);
          const dy = Math.abs(y - prevY);
          const len = Math.hypot(dx, dy);
          if ((len > 4.5 && (dx < 0.35 || dy < 0.35)) || len > 7.5) {
            straightRulerSegs++;
          }
        }
        prevX = x;
        prevY = y;
      }
      assert.strictEqual(
        straightRulerSegs,
        0,
        `Expected 0 artificial straight ruler segments in ${checkSnapKey} region boundary path, found ${straightRulerSegs}`
      );
    }
  }

  // Verify cross-dynasty city search deduplication (e.g. "长安" returns 1 city entry + events/journeys)
  const changanHits = ctrl._queryQuickSearch('长安');
  const changanCityHits = changanHits.filter((h) => h.kind === 'city' && h.titleZh === '长安');
  assert.strictEqual(
    changanCityHits.length,
    1,
    `Expected cross-dynasty city "长安" to be deduplicated to 1 city row, got ${changanCityHits.length}`
  );
  assert(
    changanHits.some((h) => h.kind === 'event' || h.kind === 'person'),
    'Expected deduplicated "长安" search dropdown to surface related events or figures'
  );

  // Verify English monarch name search in _matchEraResults
  const enEmpWu = ctrl._queryQuickSearch('Emperor Wu of Han');
  assert(
    enEmpWu.some((h) => h.kind === 'era' && h.year === -140),
    `Expected English monarch search "Emperor Wu of Han" to resolve to -140 BCE, got ${JSON.stringify(enEmpWu[0])}`
  );
  const enTaizong = ctrl._queryQuickSearch('Taizong of Tang');
  assert(
    enTaizong.some((h) => h.kind === 'era' && h.year === 627),
    `Expected English monarch search "Taizong of Tang" to resolve to 627 CE, got ${JSON.stringify(enTaizong[0])}`
  );

  // Verify index.html, README.md, and llms.txt metadata sync and removal of unused diag-hatch pattern
  assert(!htmlSrc.includes('id="diag-hatch"'), 'index.html must not contain unused #diag-hatch pattern');
  assert(
    !readmeZhSrc.includes('点右上角的 **「开始挑战」**') &&
      !readmeZhSrc.includes('青史行迹 ▾') &&
      readmeZhSrc.includes('点人溯事') &&
      readmeZhSrc.includes('舆图寻址 · 古地名小试') &&
      readmeZhSrc.includes('href="README.md"') &&
      !readmeSrc.includes('Journeys ▾') &&
      readmeSrc.includes('Person Chronicles') &&
      readmeSrc.includes('Map Pinpoint · Ancient Place Quiz') &&
      readmeSrc.includes('href="README_ZH.md"') &&
      contributingSrc.includes('href="CONTRIBUTING_ZH.md"') &&
      contributingSrc.includes('lore_core.js') &&
      contributingSrc.includes('lore_detail.js') &&
      contributingZhSrc.includes('href="CONTRIBUTING.md"') &&
      contributingZhSrc.includes('lore_core.js') &&
      contributingZhSrc.includes('lore_detail.js') &&
      !readmeSrc.includes('&event=') &&
      !readmeZhSrc.includes('&event=') &&
      appCode.includes("q.has('event')") &&
      !/\b\d{3}\s*(幅|座|处|条|桩|段)/.test(readmeZhSrc),
    'README.md, README_ZH.md, CONTRIBUTING.md, CONTRIBUTING_ZH.md, and app.js must cross-link between English and Chinese docs, reference lore_core.js & lore_detail.js, document unified Person Chronicles & search-box Quiz entry point, avoid redundant &event= query params, and avoid hardcoded 3-digit entity counts'
  );
  for (const d of dynasties) {
    assert(
      llmsSrc.includes(`| \`${d.key}\` |`) && llmsSrc.includes(`\`${d.fromYear}\` to \`${d.toYear}\``),
      `llms.txt must list exact dynasty key ${d.key} and year span ${d.fromYear} to ${d.toYear}`
    );
  }

  // CONTRIBUTING must document the commands and data symbols that actually ship, so a
  // contributor following the storyline checklist edits a file that exists and names a
  // table that is really loaded. `scripts/gen_pinyin.js` never existed and `PERSON_EVENTS`
  // was renamed to `PERSON_DETAILS` in #312, but both stayed in the checklist (added in #358).
  for (const [label, docSrc] of [
    ['CONTRIBUTING.md', contributingSrc],
    ['CONTRIBUTING_ZH.md', contributingZhSrc],
  ]) {
    for (const [, scriptPath] of docSrc.matchAll(/node\s+(scripts\/[A-Za-z0-9_\-.]+\.(?:js|cjs))/g)) {
      assert(
        fs.existsSync(path.join(ROOT, scriptPath)),
        `${label} documents "node ${scriptPath}", but that file does not exist`
      );
    }
    assert(
      !docSrc.includes('PERSON_EVENTS'),
      `${label} must not tell contributors to edit PERSON_EVENTS; the story-line stops/camps table is PERSON_DETAILS`
    );
  }
  assert(
    loreData.PERSON_DETAILS &&
      typeof loreData.PERSON_DETAILS === 'object' &&
      Array.isArray((loreData.PERSON_DETAILS.anshi || {}).stops),
    'PERSON_DETAILS must be the lore_detail.js table holding each story line\'s camps/stops'
  );

  // The Repository Structure block names the file that owns each data table, because that is
  // where a contributor is sent to edit it. Rivers/lakes/paleo-sea masks moved to
  // js/china_geo_data.js (HYDRO_DATA) and passes to js/lore_core.js (STRATEGIC_PASSES), but the
  // map_data.js line kept claiming "rivers, passes" — pointing contributors at a file that has
  // never contained either, so the edit would be silently wrong.
  const dataGlobals = {
    'map_data.js': (sandbox.window.DYNASTY_DATA || []).length > 0 && Array.isArray(sandbox.window.CORRIDOR_DATA),
    'china_geo_data.js': Array.isArray(sandbox.window.PROVINCE_OUTLINES) && Boolean(sandbox.window.HYDRO_DATA),
    'lore_core.js': Array.isArray(loreData.STRATEGIC_PASSES) && Array.isArray(loreData.PERSON_PROFILES),
  };
  for (const [label, docSrc] of [
    ['CONTRIBUTING.md', contributingSrc],
    ['CONTRIBUTING_ZH.md', contributingZhSrc],
  ]) {
    for (const [file, ok] of Object.entries(dataGlobals)) {
      assert(
        ok && docSrc.split('\n').some((l) => l.includes(`── ${file} `)),
        `${label} must describe js/${file} in the Repository Structure block`
      );
    }
    const mapDataLine = docSrc.split('\n').find((l) => l.includes('── map_data.js ')) || '';
    assert(
      !/\brivers?\b|水系/.test(mapDataLine),
      `${label} must not credit js/map_data.js with rivers; they live in js/china_geo_data.js as HYDRO_DATA`
    );
    assert(
      !/\bpasses?\b|雄关/.test(mapDataLine),
      `${label} must not credit js/map_data.js with passes; they live in js/lore_core.js as STRATEGIC_PASSES`
    );
  }

  // CUJ 9p: Territorial Ghost Diff (#grp-ghost-diff) Across Main, Protectorate, Rival & Cross-Dynasty Transitions
  const ghostNodes = [];
  ctrl.grpGhostDiff = {
    get innerHTML() {
      return '';
    },
    set innerHTML(_v) {
      ghostNodes.length = 0;
    },
  };
  ctrl._id = () => null;
  const shapeMockPaths = new WeakMap();
  ctrl.projector.shapeToSvgPath = (shape) => {
    if (!shape || !shape.coordinates) return '';
    let p = shapeMockPaths.get(shape);
    if (p === undefined) {
      p = `M${JSON.stringify(shape.coordinates).length}`;
      shapeMockPaths.set(shape, p);
    }
    return p;
  };
  ctrl._svgNode = (tag, attrs, parent) => {
    const node = { tag, attrs, dataset: {} };
    if (parent === ctrl.grpGhostDiff) ghostNodes.push(node);
    return node;
  };

  // 1) Tang peak (669 CE, with 安西都护府/北庭都护府 protectorate) -> Late Tang contraction (820 CE)
  const tangPeakSnap = snapshots[ctrl._resolveSnapKey(tangDyn, 669)];
  const tangLateSnap = snapshots[ctrl._resolveSnapKey(tangDyn, 820)];
  ctrl.lastRenderedSnap = tangLateSnap;
  ctrl._renderGhostDiff(tangPeakSnap, 'fade');
  assert(
    ghostNodes.length > 0 &&
      ghostNodes.some((n) => n.dataset.polityRole === 'protectorate' || n.dataset.polityRole === 'main'),
    `Expected _renderGhostDiff from Tang peak to Late Tang to emit ghost paths for changed main/protectorate polities, got ${JSON.stringify(ghostNodes)}`
  );
  if (ctrl.ghostTimer) {
    clearTimeout(ctrl.ghostTimer);
    ctrl.ghostTimer = null;
  }

  // 2) Cross-dynasty transition: Warring States (-231 BCE, with rival Six States) -> Qin unification (-221 BCE)
  const zgDyn = dynasties.find((d) => d.key === 'zhanguo');
  const qinDyn = dynasties.find((d) => d.key === 'qin');
  const zgSnap = snapshots[ctrl._resolveSnapKey(zgDyn, -231)];
  const qinSnap = snapshots[ctrl._resolveSnapKey(qinDyn, -221)];
  ctrl.lastRenderedSnap = qinSnap;
  ctrl._renderGhostDiff(zgSnap, 'fade');
  assert(
    ghostNodes.length >= 2 && ghostNodes.some((n) => n.dataset.polityRole === 'rival'),
    `Expected _renderGhostDiff from Warring States to Qin unification to include annexed rival states, got ${JSON.stringify(ghostNodes.map((n) => n.dataset))}`
  );
  if (ctrl.ghostTimer) {
    clearTimeout(ctrl.ghostTimer);
    ctrl.ghostTimer = null;
  }

  // 3) Preview mode + _clearPreviewGhost preserves active fade timer but clears preview
  const bsDyn = dynasties.find((d) => d.key === 'beisong');
  const nsDyn = dynasties.find((d) => d.key === 'nansong');
  const bsKey = ctrl._resolveSnapKey(bsDyn, 1100);
  const nsKey = ctrl._resolveSnapKey(nsDyn, 1142);
  ctrl.activeSnapKey = bsKey;
  ctrl.lastRenderedSnap = snapshots[bsKey];
  ctrl._previewStageGhost(nsKey);
  assert(
    ghostNodes.length > 0 && ghostNodes.every((n) => n.attrs.class.includes('is-preview')),
    'Expected _previewStageGhost to render .is-preview ghost paths'
  );
  ctrl._clearPreviewGhost();
  assert.strictEqual(ghostNodes.length, 0, 'Expected _clearPreviewGhost to clear preview paths when no fade timer is active');
  delete ctrl.projector.shapeToSvgPath;

  // 4) Era-aware resolvePlace disambiguation for 江州 (Tang/Song Jiujiang vs Warring States/Han Chongqing) & literary landmarks
  const jzSong = ctrl.resolvePlace('江州', 1102);
  assert(
    jzSong && Math.abs(jzSong.lng - 115.98) < 0.2 && Math.abs(jzSong.lat - 29.71) < 0.2,
    `Expected resolvePlace("江州", 1102) in Northern Song to resolve to Jiujiang (~115.98, 29.71), got ${JSON.stringify(jzSong)}`
  );
  const jzZg = ctrl.resolvePlace('江州', -300);
  assert(
    jzZg && Math.abs(jzZg.lng - 106.55) < 0.2 && Math.abs(jzZg.lat - 29.56) < 0.2,
    `Expected resolvePlace("江州", -300) in Warring States to resolve to Chongqing (~106.55, 29.56), got ${JSON.stringify(jzZg)}`
  );
  for (const [placeName, yr, expLng, expLat] of [
    ['浔阳楼', 1102, 115.98, 29.71],
    ['梁山泊', 1119, 116.09, 35.80],
    ['景阳冈', 1102, 115.92, 36.11],
    ['大名府', 1115, 115.15, 36.28],
    ['风波亭', 1142, 120.14, 30.25],
  ]) {
    const hit = ctrl.resolvePlace(placeName, yr);
    assert(
      hit && Math.abs(hit.lng - expLng) < 0.2 && Math.abs(hit.lat - expLat) < 0.2,
      `Expected resolvePlace("${placeName}", ${yr}) to resolve near [${expLng}, ${expLat}], got ${JSON.stringify(hit)}`
    );
  }

  // 5) Challenge Deck Quality, Strategic Passes & Spoiler Sanitization
  assert.strictEqual(ctrl._stripPromptParenthetical('襄平（辽阳）'), '襄平');
  assert.strictEqual(ctrl._stripPromptParenthetical('山海关（渝关）'), '山海关');
  const scrubbedZibo = ctrl._sanitizeChallengeClue(
    '齐国都城（今山东淄博临淄），姜太公封地，淄博重镇',
    { ancient: '临淄', modern: '山东淄博临淄' },
    '临淄'
  );
  assert(
    !scrubbedZibo.includes('淄博') && !scrubbedZibo.includes('山东'),
    `Expected modern spoilers "山东/淄博" to be scrubbed from clue, got: ${scrubbedZibo}`
  );
  const assertDeckInvariants = (deck) => {
    assert.strictEqual(deck.length, 5, `Expected 5 questions in challenge deck, got ${deck.length}`);
    assert(
      deck.every((q, i) => i === 0 || deck[i - 1].tier <= q.tier) && deck[0].tier === 0,
      `Expected challenge deck to climb from entry to hard tiers, got ${deck.map((q) => q.tier).join(',')}`
    );
    for (let i = 0; i < deck.length; i++) {
      const q = deck[i];
      const evs = ctrl._collectPlaceEventsForDynasty(
        q.dynasty,
        q.settlement.coord[0],
        q.settlement.coord[1],
        { s: q.settlement, km: 0 }
      );
      assert(
        q.settlement.isCapital || q.settlement.remark || q.settlement.isPass || evs.length > 0,
        `Challenge deck item ${q.dynasty.key}:${q.settlement.ancient} lacks capital/remark/events`
      );
      for (let j = i + 1; j < deck.length; j++) {
        const distKm = ctrl.projector.greatCircleKm(
          q.settlement.coord,
          deck[j].settlement.coord
        );
        assert(
          distKm >= 35,
          `Challenge deck items ${q.settlement.ancient} and ${deck[j].settlement.ancient} are too close (${distKm.toFixed(1)} km)`
        );
      }
    }
  };
  const vmMath = vm.runInContext('Math', sandbox);
  const origRandom = vmMath.random;
  try {
    let seed = 0x12345678;
    const nextRand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    vmMath.random = nextRand;
    for (let run = 0; run < 45; run++) {
      const deck = ctrl._buildChallengeDeck();
      assertDeckInvariants(deck);
    }
    const tier0 = (ctrl._challengeBaseTiers && ctrl._challengeBaseTiers[0]) || [];
    const passIdx = tier0.findIndex((q) => q.settlement && q.settlement.isPass);
    assert(passIdx >= 0, 'Expected STRATEGIC_PASSES to be registered in Tier 0 challenge pool');
    let forcedFirst = true;
    vmMath.random = () => {
      if (forcedFirst) {
        forcedFirst = false;
        return (passIdx + 0.5) / tier0.length;
      }
      return nextRand();
    };
    const passDeck = ctrl._buildChallengeDeck();
    assertDeckInvariants(passDeck);
    assert(
      passDeck.some((q) => q.settlement && q.settlement.isPass),
      'Expected STRATEGIC_PASSES to be selectable in _buildChallengeDeck()'
    );
  } finally {
    vmMath.random = origRandom;
  }

  // CUJ 9q: Onboarding Persistence (#2), Traced Prefecture Highlight (#5), Custom Route Dock (#3) & Mobile/Challenge UX (#6)
  assert(
    !appCode.includes("if (this._bootDone) this._dismissTraceOnboarding()") &&
      appCode.includes('_syncTracedPrefecture') &&
      appCode.includes('_renderCustomRouteCard') &&
      appCode.includes('selectCustomRouteStop') &&
      appCode.includes('_syncChallengeScrubberState') &&
      cssSrc.includes('.prefecture-shape.is-traced') &&
      cssSrc.includes('#scrubber-dock.is-challenge-locked') &&
      cssSrc.includes('#journey-card.is-custom-route') &&
      cssSrc.includes('.more-pop-link.more-mobile-only') &&
      indexHtml.includes('id="lnk-more-github"'),
    'app.js, index.html & style.css must implement persistent trace onboarding (#2), traced prefecture highlight (#5), custom route control card (#3), challenge scrubber lock (#6), and mobile-merged GitHub link inside #more-popover'
  );
  const mockPrefNodes = [
    { dataset: { prefTitle: '黄州' }, classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, contains(c) { return this._s.has(c); } } },
    { dataset: { prefTitle: '江州' }, classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, contains(c) { return this._s.has(c); } } },
  ];
  ctrl.grpPrefectures = {
    querySelectorAll: () => mockPrefNodes,
  };
  const song1082Snap = snapshots[ctrl._resolveSnapKey(bsDyn, 1082)];
  ctrl.lastRenderedSnap = song1082Snap;
  ctrl.activeTrace = [114.88, 30.45]; // Huangzhou
  ctrl._syncTracedPrefecture();
  assert(
    mockPrefNodes[0].classList.contains('is-traced') && !mockPrefNodes[1].classList.contains('is-traced'),
    'Expected _syncTracedPrefecture to mark containing prefecture (黄州) with .is-traced'
  );
  ctrl.activeTrace = null;
  ctrl._syncTracedPrefecture();
  assert(
    !mockPrefNodes[0].classList.contains('is-traced'),
    'Expected _syncTracedPrefecture to clear .is-traced when activeTrace is null'
  );
  {
    let pannedCam = null;
    const prevAnim = ctrl._animateCameraTo;
    const prevCam = ctrl.camera;
    ctrl.camera = { x: 430, y: 225, w: 340, h: 422, zoom: 1000 / 340 };
    ctrl._animateCameraTo = (c) => {
      pannedCam = c;
    };
    assert.strictEqual(
      ctrl._ensureCoordInView([108.94, 34.26]),
      false,
      'Expected Chang’an to already lie inside default mobile camera'
    );
    assert.strictEqual(
      ctrl._ensureCoordInView([71.8, 40.7]),
      true,
      'Expected frontier milestone (Dayuan / Fergana) to trigger camera pan on mobile'
    );
    assert(pannedCam && pannedCam.x < 100, 'Expected mobile camera to pan west for frontier milestone');
    ctrl._animateCameraTo = prevAnim;
    ctrl.camera = prevCam;
  }

  // 6) Genealogy heading "今 X" must assert identity, never a far-away neighbour (regression: 岳阳楼 -> "今赤壁")
  const nearestAcrossDynasties = (coord) => {
    let best = null;
    for (const d of dynasties) {
      for (const s of d.settlements || []) {
        const kmv = ctrl.projector.greatCircleKm(coord, s.coord);
        if (kmv < 160 && (!best || kmv < best.km)) best = { s, km: kmv };
      }
    }
    return best;
  };
  const yueyang = loreData.PLACE_GAZETTEER.find((g) => g.name === '岳阳楼');
  const yueyangNear = nearestAcrossDynasties(yueyang.coord);
  assert.strictEqual(
    ctrl._resolveModernIdentity(yueyang.coord[0], yueyang.coord[1], '岳阳楼', '湖南省', { s: { modern: '赤壁' }, km: 87 }),
    '岳阳',
    'Gazetteer landmark must use its own modern field (province prefix stripped), not a far neighbour'
  );
  assert.strictEqual(
    ctrl._resolveModernIdentity(yueyang.coord[0], yueyang.coord[1], '岳阳楼', '湖南省', yueyangNear),
    '岳阳',
    'Gazetteer landmark identity must be stable regardless of the nearest settlement'
  );
  assert.strictEqual(
    ctrl._resolveModernIdentity(yueyang.coord[0] + 1.2, yueyang.coord[1] + 0.9, '', '湖北省', { s: { modern: '赤壁' }, km: 87 }),
    '',
    'A settlement 87 km away must not be asserted as "今赤壁"'
  );
  assert.strictEqual(
    ctrl._resolveModernIdentity(0, 0, '', '陕西省', { s: { modern: '西安' }, km: 4 }),
    '西安',
    'A settlement within 25 km is a valid identity'
  );
  for (let gIdx = 0; gIdx < loreData.PLACE_GAZETTEER.length; gIdx++) {
    if (FAST_MODE && gIdx % 10 !== 0) continue;
    const g = loreData.PLACE_GAZETTEER[gIdx];
    const near = nearestAcrossDynasties(g.coord);
    const identity = ctrl._resolveModernIdentity(g.coord[0], g.coord[1], g.name, '', near);
    const gm = String(g.modern || '');
    assert(
      !identity || gm.includes(identity) || identity.includes(gm.slice(-2)),
      `Heading identity for ${g.name} must derive from its gazetteer modern "${gm}", got "${identity}"`
    );
  }

  // CUJ 17: Historical coups & political turning points across dynasties discoverable via Quick Search
  const expectedCoups = [
    ['沙丘政变', 'qin', -210],
    ['巫蛊之祸', 'xihan', -91],
    ['霍光', 'xihan', -74],
    ['永元之隆', 'donghan', 92],
    ['甘露之变', 'sanguo', 260],
    ['曹髦', 'sanguo', 260],
    ['王敦之乱', 'dongjin', 322],
    ['桓玄', 'dongjin', 404],
    ['景龙政变', 'tang', 707],
    ['唐隆政变', 'tang', 710],
    ['先天政变', 'tang', 713],
    ['马嵬驿兵变', 'tang', 756],
    ['永贞内禅', 'tang', 805],
    ['甘露之变', 'tang', 835],
    ['兴教门之变', 'wudai', 926],
    ['斧声烛影', 'beisong', 976],
    ['苗刘兵变', 'nansong', 1129],
    ['绍熙内禅', 'nansong', 1194],
    ['南坡之变', 'yuan', 1323],
    ['夺门之变', 'ming', 1457],
    ['壬寅宫变', 'ming', 1542],
    ['辛酉政变', 'qing', 1861],
    ['戊戌政变', 'qing', 1898],
  ];
  for (const [kw, dynKey, yr] of expectedCoups) {
    const hits = ctrl._queryQuickSearch(kw);
    assert(
      hits.some((h) => h.dynasty && h.dynasty.key === dynKey && h.year === yr),
      `Expected quick search "${kw}" to match ${dynKey}:${yr}, got ${JSON.stringify(hits[0])}`
    );
  }

  // CUJ 18: UX Friction Polish — same-effective-year milestone stepping, balloon nav, genealogy camera preservation, and pre-rendered HTML sync
  assert(
    indexHtml.includes('value="-403"') &&
      indexHtml.includes('公元前403年 · 周威烈王二十三年') &&
      indexHtml.includes(dynasties[0].summary) &&
      indexHtml.includes(dynasties[0].milestones[0].headline) &&
      appCode.includes('fromYearSync: true') &&
      appCode.includes('preserveGenealogyScroll'),
    'Expected index.html pre-rendered initial state to match -403 Warring States opening milestone and app.js to preserve genealogy camera/scroll'
  );
  ctrl.milestoneBalloon = {
    innerHTML: '',
    classList: { remove() {}, add() {}, contains() { return false; } },
    querySelector: () => null,
  };
  ctrl.grpMilestones = { querySelectorAll: () => [], classList: { contains: () => false } };
  ctrl._positionMilestoneBalloon = () => {};
  ctrl._syncMilestoneSelection = () => {};
  ctrl._highlightCurrentMilestone = () => {};
  ctrl.stopAutoplay = () => {};
  ctrl._animateCameraTo = () => {};
  ctrl.jumpToYear = function (y) {
    this.year = Math.max(this.minYear, Math.min(this.maxYear, Math.round(y)));
    this.dynastyIdx = this._findDynastyIndex(this.year);
    this._syncAutoMilestoneBalloon(this.dynasties[this.dynastyIdx]);
  };
  for (const dynKey of ['sanguo', 'sui', 'wudai', 'roc']) {
    const dynObj = dynasties.find((d) => d.key === dynKey);
    const ms = dynObj.milestones;
    const mPrev = ms[ms.length - 3];
    const mPenult = ms[ms.length - 2];
    const mFinal = ms[ms.length - 1];
    ctrl.activePerson = null;
    ctrl.activeCustomRoute = null;
    ctrl.jumpToYear(mPrev.year);
    ctrl.openMilestoneBalloon(dynObj, mPrev);
    ctrl.stepTimelineNode(1);
    assert(
      ctrl.activeMilestone && ctrl.activeMilestone.milestone === mPenult,
      `Expected stepTimelineNode(1) from ${dynKey}:${mPrev.year} to reach penultimate milestone ${mPenult.year}, got ${ctrl.activeMilestone && ctrl.activeMilestone.milestone && ctrl.activeMilestone.milestone.year}`
    );
    ctrl.stepTimelineNode(1);
    assert(
      ctrl.activeMilestone && ctrl.activeMilestone.milestone === mFinal,
      `Expected stepTimelineNode(1) from ${dynKey}:${mPenult.year} to reach final milestone ${mFinal.year}, got ${ctrl.activeMilestone && ctrl.activeMilestone.milestone && ctrl.activeMilestone.milestone.year}`
    );
    assert(
      !ctrl.milestoneBalloon.innerHTML.includes('ep-prev') &&
        !ctrl.milestoneBalloon.innerHTML.includes('ep-next') &&
        ctrl.milestoneBalloon.innerHTML.includes('ep-close'),
      'Expected #milestone-balloon header to stay clean without moving-target .ep-prev / .ep-next stepper buttons'
    );
    const epPlaceMatch = ctrl.milestoneBalloon.innerHTML.match(/class="ep-place"[^>]*>([\s\S]*?)<\/button>/);
    assert(
      !epPlaceMatch || (!epPlaceMatch[1].includes('（') && !epPlaceMatch[1].includes('(')),
      `Milestone balloon .ep-place button in ${dynKey} must strip parenthetical clutter: ${epPlaceMatch && epPlaceMatch[1]}`
    );
    for (const m of ms) {
      assert(
        !/得胜堡互市|使节出海|天祚帝被俘|未央宫|玄武门|太极宫|大明宫|万岁殿|礼部贡院|紫禁城|南宫·奉天殿|贵州布政司|宣政院辖地|安东都护府|西域都护府|郑国渠|中山堂/.test(m.site || ''),
        `Milestone ${dynKey}:${m.year} site "${m.site}" must be a clean geographic place name, not an event/palace/office note`
      );
    }
  }
  {
    let multiSiteCount = 0;
    for (const d of dynasties) {
      for (const m of d.milestones || []) {
        if (!m.site || !m.site.includes('·')) continue;
        const zhParts = ctrl._splitOutsideParens(m.site, /\s*·\s*/);
        if (zhParts.length < 2) continue;
        multiSiteCount++;
        assert(
          Array.isArray(m.siteCoords) && m.siteCoords.length === zhParts.length,
          `Multi-site milestone ${d.key}:${m.year} [${m.site}] must have siteCoords of length ${zhParts.length}, got ${m.siteCoords && m.siteCoords.length}`
        );
        for (const sc of m.siteCoords) {
          assert(
            Array.isArray(sc) && sc.length === 2 && sc[0] >= 60 && sc[0] <= 145 && sc[1] >= 10 && sc[1] <= 60,
            `Invalid siteCoord ${JSON.stringify(sc)} on ${d.key}:${m.year}`
          );
        }
        const enEntry = enLocale.milestones[`${d.key}:${m.year}`];
        const enParts = ctrl._splitOutsideParens(enEntry && enEntry[1], /\s*(?:·|&|\/|,)\s*/);
        assert.strictEqual(
          enParts.length,
          zhParts.length,
          `EN multi-site count mismatch on ${d.key}:${m.year}: zh=${JSON.stringify(zhParts)} vs en=${JSON.stringify(enParts)}`
        );
      }
    }
    assert(multiSiteCount >= 115, `Expected >=115 multi-site milestones verified, got ${multiSiteCount}`);
    const dhDyn = dynasties.find((d) => d.key === 'donghan');
    const m144 = dhDyn.milestones.find((m) => m.year === 144);
    const m215 = dhDyn.milestones.find((m) => m.year === 215);
    assert.strictEqual(ctrl._getMilestoneAnchors(dhDyn, m144).length, 2, 'donghan:144 must resolve 2 anchors');
    assert.strictEqual(ctrl._getMilestoneAnchors(dhDyn, m215).length, 3, 'donghan:215 must resolve 3 anchors');
    const xhDyn = dynasties.find((d) => d.key === 'xihan');
    const mn110 = xhDyn.milestones.find((m) => m.year === -110);
    assert.strictEqual(
      ctrl._getMilestoneAnchors(xhDyn, mn110).map((a) => a.shortLabel).join('|'),
      '东冶|珠崖',
      'xihan:-110 must split outside parentheses cleanly into 东冶 & 珠崖'
    );
    const xjDyn = dynasties.find((d) => d.key === 'xijin');
    const m299 = xjDyn.milestones.find((m) => m.year === 299);
    assert.strictEqual(
      ctrl._getMilestoneAnchors(xjDyn, m299).length,
      1,
      'xijin:299 [长安 · 关中] must merge co-located region anchor into 1 pin/pill'
    );
    ctrl.openMilestoneBalloon(dhDyn, m215);
    const pillCount = (ctrl.milestoneBalloon.innerHTML.match(/class="ep-place"/g) || []).length;
    assert.strictEqual(pillCount, 3, 'donghan:215 balloon must render 3 independent .ep-place pills');
    assert(
      !ctrl.milestoneBalloon.innerHTML.includes('data-selected="1"') &&
        !ctrl.milestoneBalloon.innerHTML.includes('沿革 ›') &&
        ctrl.milestoneBalloon.innerHTML.includes('南郑 ›') &&
        ctrl.milestoneBalloon.innerHTML.includes('临湘 ›') &&
        ctrl.milestoneBalloon.innerHTML.includes('合肥 ›'),
      `Expected uniform .ep-place pill labels without data-selected or 沿革 suffix on donghan:215, got: ${ctrl.milestoneBalloon.innerHTML}`
    );
    const m195 = dhDyn.milestones.find((m) => m.year === 195);
    assert.strictEqual(
      ctrl._getMilestoneAnchors(dhDyn, m195).map((a) => a.shortLabel).join('|'),
      '曲阿|洛阳',
      'donghan:195 must pair Sun Ce in Qu’a with Emperor Xian returning to Luoyang'
    );
    const mn61 = xhDyn.milestones.find((m) => m.year === -61);
    assert.strictEqual(
      ctrl._getMilestoneAnchors(xhDyn, mn61).length,
      1,
      'xihan:-61 [临羌 · 湟水] (28 km apart) must merge into 1 anchor under <=32 km rule'
    );
    const qingDyn = dynasties.find((d) => d.key === 'qing');
    const m1771 = qingDyn.milestones.find((m) => m.year === 1771);
    const tangDyn = dynasties.find((d) => d.key === 'tang');
    const m713 = tangDyn.milestones.find((m) => m.year === 713);
    const prevAnim = ctrl._animateCameraTo;
    const prevDefCam = ctrl._getDefaultCamera;
    const prevCam = ctrl.camera;
    let capturedCam = null;
    ctrl._animateCameraTo = (c) => {
      capturedCam = c;
    };
    ctrl._getDefaultCamera = () => ({ x: 350, y: 215, w: 500, h: 420, zoom: 2 });
    ctrl.camera = { x: 350, y: 215, w: 500, h: 420, zoom: 2 };
    ctrl.openMilestoneBalloon(qingDyn, m1771);
    ctrl._frameMilestoneAnchors(qingDyn, m1771, { isMapChange: true });
    assert(
      !capturedCam || capturedCam.w <= 500 * 1.04,
      `Continental multi-site qing:1771 [伊犁 · 承德] must NOT blow out camera.w > defCam.w*1.04, got ${capturedCam && capturedCam.w}`
    );
    capturedCam = null;
    ctrl.openMilestoneBalloon(tangDyn, m713);
    ctrl._frameMilestoneAnchors(tangDyn, m713, { isMapChange: false });
    assert(
      capturedCam && capturedCam.w <= 380,
      `Continental multi-site tang:713 [长安 · 忽汗城] click must focus primary anchor (w<=380) rather than continent zoom, got ${capturedCam && capturedCam.w}`
    );
    // Follow each dynasty's map changes from a zoomed view, carrying the settled
    // camera forward. A click can succeed without starting another animation.
    const focusChange = (dyn, m) => {
      capturedCam = null;
      ctrl.openMilestoneBalloon(dyn, m);
      ctrl._frameMilestoneAnchors(dyn, m, { isMapChange: true });
      if (capturedCam) ctrl.camera = capturedCam;
    };
    const inView = (coord) => {
      const [x, y] = ctrl.projector.toScreen(...coord);
      const cam = ctrl.camera;
      return x > cam.x && x < cam.x + cam.w && y > cam.y && y < cam.y + cam.h;
    };
    for (const dyn of dynasties) {
      ctrl.camera = { x: 450, y: 299, w: 300, h: 252, zoom: 1000 / 300 };
      for (const m of dyn.milestones) {
        if (!ctrl._isPhaseChangeYear(dyn, m.year)) continue;
        const width = ctrl.camera.w;
        focusChange(dyn, m);
        const { anchorCoord, anchors } = ctrl.activeMilestone;
        assert(inView(anchorCoord), `${dyn.key}:${m.year} must show the selected site`);
        if (anchors.length === 1) {
          assert.strictEqual(ctrl.camera.w, width, `${dyn.key}:${m.year} must preserve zoom`);
        }
      }
    }
    // Nearby sites should fit together even when returning from a distant event.
    ctrl.camera = ctrl._getDefaultCamera();
    focusChange(dhDyn, dhDyn.milestones.find((m) => m.year === 43));
    const m25 = dhDyn.milestones.find((m) => m.year === 25);
    focusChange(dhDyn, m25);
    assert(m25.siteCoords.every(inView), 'donghan:43 → 25 must show both sites');
    focusChange(dhDyn, m25);
    assert(!capturedCam, 'donghan:25 should stay put when both sites are already in view');
    // Mobile measurement & sibling-pin avoidance checks
    ctrl.milestoneBalloon.offsetWidth = 264;
    ctrl.milestoneBalloon.offsetHeight = 96;
    ctrl.milestoneBalloon.style = {
      left: '310px',
      top: '180px',
      setProperty() {},
    };
    ctrl.milestoneBalloon.dataset = {};
    ctrl._measureMilestoneBalloonSize(190, 54);
    assert.strictEqual(ctrl._milestoneBalloonSize.w, 264, 'Real mobile offsetWidth must be cached');
    assert.strictEqual(ctrl._milestoneBalloonSize.h, 96, 'Real mobile offsetHeight must be cached');
    assert.strictEqual(ctrl.milestoneBalloon.style.left, '310px', 'Measurement must restore prior left');
    ctrl.openMilestoneBalloon(dhDyn, m215);
    ctrl._milestoneBalloonSize = { w: 264, h: 92 };
    ctrl.camera = { x: 430, y: 225, w: 340, h: 610, zoom: 1000 / 340 };
    const prevWinW = sandbox.window.innerWidth;
    sandbox.window.innerWidth = 390;
    Object.getPrototypeOf(ctrl)._positionMilestoneBalloon.call(ctrl, { width: 390, height: 700 });
    sandbox.window.innerWidth = prevWinW;
    assert.strictEqual(
      ctrl.milestoneBalloon.dataset.caret,
      'top',
      `Mobile 390x700 donghan:215 balloon must flip below Linxiang (caret=top) to avoid covering northern sibling pins, got ${ctrl.milestoneBalloon.dataset.caret}`
    );
    delete ctrl.milestoneBalloon.offsetWidth;
    delete ctrl.milestoneBalloon.offsetHeight;
    ctrl._animateCameraTo = prevAnim;
    ctrl._getDefaultCamera = prevDefCam;
    ctrl.camera = prevCam;
  }

  // The event balloon must not cover the event city's own name (e.g. 长安, 徐州).
  {
    const proto = Object.getPrototypeOf(ctrl);
    const viewport = { left: 0, top: 0, width: 1000, height: 700 };
    let nameBox = { left: 506, right: 546, top: 292, bottom: 308, width: 40, height: 16 };
    const city = {
      dataset: { x: '502', y: '297' },
      classList: { contains: () => false },
      querySelector: () => (nameBox ? { getBoundingClientRect: () => nameBox } : null),
    };
    const place = () => {
      const probe = Object.assign(Object.create(proto), {
        activeMilestone: { anchorCoord: [108.94, 34.27], milestone: {} },
        projector: { toScreen: () => [500, 300] },
        camera: { x: 0, y: 0, w: 1000, h: 700 },
        svg: { classList: { contains: () => false }, querySelectorAll: () => [city] },
        milestoneBalloon: { classList: { add() {}, remove() {} }, dataset: {}, style: { setProperty() {} } },
        _milestoneBalloonSize: { w: 260, h: 62 },
        _id: () => null,
      });
      proto._positionMilestoneBalloon.call(probe, viewport);
      return probe.milestoneBalloon;
    };
    // Name right of the pin: the default right-hand balloon would cover it.
    let b = place();
    let left = parseFloat(b.style.left), top = parseFloat(b.style.top);
    assert(
      left >= nameBox.right || left + 260 <= nameBox.left || top >= nameBox.bottom || top + 62 <= nameBox.top,
      `Event balloon must not cover the event city's name, got caret=${b.dataset.caret} at ${left},${top}`
    );
    // Name left of the pin: the right-hand default stays.
    nameBox = { left: 454, right: 494, top: 292, bottom: 308, width: 40, height: 16 };
    assert.strictEqual(place().dataset.caret, 'left', 'Balloon keeps the right-hand default when the name is elsewhere');
    // No visible name: the right-hand default stays.
    nameBox = null;
    assert.strictEqual(place().dataset.caret, 'left', 'Balloon keeps the right-hand default without a city name');
  }

  // CUJ 19: Complete Region/Prefecture Hydration & Transition Era Snapshots (Chu-Han, Gengshi/Chimei, Huang Chao & Late Tang Warlords)
  for (const [sk, snap] of Object.entries(snapshots)) {
    if (!snap || Array.isArray(snap) || sk === 's_prc') continue;
    const preCircuitSnaps = new Set([
      's_xihan_a', 's_xihan_a2', 's_xihan_b1', 's_xihan_b2', 's_xihan_b3a', 's_xihan_b3b', 's_xihan_b3',
      's_tang_0', 's_tang_0b', 's_tang_a0',
    ]);
    if (preCircuitSnaps.has(sk)) {
      assert.strictEqual(
        (snap.regions || []).length,
        0,
        `Pre-circuit snapshot ${sk} must have empty regions`
      );
    } else {
      assert(
        Array.isArray(snap.regions) && snap.regions.length > 0,
        `Snapshot ${sk} must have non-empty regions after _hydrateSnapshots(), got ${(snap.regions || []).length}`
      );
    }
    if (sk.startsWith('s_roc')) {
      assert.strictEqual(
        (snap.prefectures || []).length,
        0,
        `ROC snapshot ${sk} must not carry legacy late-Qing prefectures, got ${(snap.prefectures || []).length}`
      );
      continue;
    }
    const minPref =
      sk === 's_zhanguo_a' || sk === 's_zhanguo_a1'
        ? 2
        : sk === 's_zhanguo_a2'
          ? 3
          : sk === 's_zhanguo_b0' || sk === 's_zhanguo_b1'
            ? 6
            : sk === 's_zhanguo_b' || sk === 's_zhanguo_b2a' || sk === 's_zhanguo_b2'
              ? 14
              : 16;
    assert(
      Array.isArray(snap.prefectures) && snap.prefectures.length >= minPref,
      `Snapshot ${sk} must have >= ${minPref} prefectures after _hydrateSnapshots(), got ${(snap.prefectures || []).length}`
    );
  }
  assert(
    snapshots.s_zhanguo_a.prefectures.length === 2 &&
      snapshots.s_zhanguo_a1.prefectures.length === 2 &&
      snapshots.s_zhanguo_a2.prefectures.length === 3 &&
      snapshots.s_zhanguo_b0.prefectures.length === 6 &&
      snapshots.s_zhanguo_b1.prefectures.length === 6 &&
      snapshots.s_zhanguo_b.prefectures.length === 14 &&
      snapshots.s_zhanguo_b2a.prefectures.length === 14 &&
      snapshots.s_zhanguo_b2.prefectures.length === 15 &&
      snapshots.s_zhanguo_c.prefectures.length === 20 &&
      snapshots.s_zhanguo_c2.prefectures.length === 21 &&
      snapshots.s_zhanguo_c3.prefectures.length === 22 &&
      snapshots.s_zhanguo_d.prefectures.length === 23 &&
      snapshots.s_zhanguo_e1.prefectures.length === 24 &&
      snapshots.s_zhanguo_e2.prefectures.length === 26 &&
      snapshots.s_zhanguo_e4.prefectures.length === 27 &&
      snapshots.s_zhanguo_e5.prefectures.length === 30 &&
      snapshots.s_zhanguo_e6.prefectures.length === 33 &&
      snapshots.s_qin_a.prefectures.length === 36 &&
      snapshots.s_qin_b.prefectures.length === 37 &&
      snapshots.s_qin.prefectures.length === 41 &&
      snapshots.s_xihan_b.prefectures.length >= 50 &&
      snapshots.s_donghan.prefectures.length >= 48,
    'Warring States, Qin, and Han snapshots must reflect chronological commandery (郡) progression including 薛郡'
  );
  // Regression guard: eliminate Qin commandery anachronisms in Han and restore core Central Plains / Yu / Sili / Jing / Hetao units
  for (const qinOnly of ['砀郡', '三川郡', '邯郸郡', '九原郡']) {
    for (const sk of ['s_xihan_a', 's_xihan_b', 's_donghan', 's_donghan_123']) {
      assert(
        !snapshots[sk].prefectures.some((p) => p.title === qinOnly),
        `${sk} must not carry leftover Qin commandery ${qinOnly}`
      );
    }
  }
  for (const sk of ['s_xihan_b', 's_donghan', 's_donghan_123']) {
    assert(
      !snapshots[sk].prefectures.some((p) => p.title === '关中（内史）'),
      `${sk} must use Sanfu (京兆尹/左冯翊/右扶风) rather than 关中（内史）`
    );
  }
  for (const requiredDh of [
    '颍川郡', '汝南郡', '梁国', '沛国', '陈国', '鲁国',
    '京兆尹', '左冯翊', '右扶风', '弘农郡', '河南尹', '河内郡', '陈留郡',
    '魏郡', '赵国', '五原郡', '朔方郡', '南阳郡', '南郡', '江夏郡',
  ]) {
    assert(
      snapshots.s_donghan_123.prefectures.some((p) => p.title === requiredDh),
      `s_donghan_123 must include ${requiredDh}`
    );
  }
  for (const requiredXh of ['河南郡', '沛郡', '淮阳国', '京兆尹', '左冯翊', '右扶风', '弘农郡', '陈留郡', '五原郡', '朔方郡']) {
    assert(
      snapshots.s_xihan_b.prefectures.some((p) => p.title === requiredXh),
      `s_xihan_b must include Western Han unit ${requiredXh}`
    );
  }
  if (!FAST_MODE) {
    const dh123Prefs = snapshots.s_donghan_123.prefectures;
    for (const [city, lng, lat, expectPref] of [
      ['洛阳', 112.45, 34.62, '河南尹'],
      ['长安', 108.94, 34.34, '京兆尹'],
      ['许昌', 113.85, 34.03, '颍川郡'],
      ['平舆', 114.63, 32.96, '汝南郡'],
      ['睢阳', 115.65, 34.41, '梁国'],
      ['相县', 116.80, 33.97, '沛国'],
      ['陈县', 114.89, 33.73, '陈国'],
      ['曲阜', 116.99, 35.60, '鲁国'],
      ['宛', 112.53, 33.00, '南阳郡'],
      ['江陵', 112.19, 30.35, '南郡'],
      ['安陆', 113.69, 31.26, '江夏郡'],
      ['邺', 114.48, 36.25, '魏郡'],
      ['邯郸', 114.49, 36.61, '赵国'],
      ['五原', 109.84, 40.66, '五原郡'],
      ['朔方', 107.05, 40.75, '朔方郡'],
    ]) {
      const pf = dh123Prefs.find((p) => p.title === expectPref);
      assert(
        pf && pointInShape(lng, lat, pf.shape),
        `s_donghan_123 city ${city} [${lng},${lat}] must fall inside ${expectPref}`
      );
    }
  }
  // Regression guard: Three Kingdoms (s_sanguo_a / s_sanguo) Wei & Shu commandery coverage
  assert(
    snapshots.s_sanguo_a.prefectures.length >= 50 && snapshots.s_sanguo.prefectures.length >= 55,
    'Three Kingdoms snapshots must include Wei and Shu commandery layers'
  );
  for (const requiredSg of [
    '河南尹', '京兆郡', '颍川郡', '魏郡', '谯郡',
    '襄阳郡', '淮南郡', '蜀郡', '汉中郡', '梓潼郡',
    '上党郡', '东莱郡', '燕郡',
  ]) {
    assert(
      snapshots.s_sanguo.prefectures.some((p) => p.title === requiredSg),
      `s_sanguo must include ${requiredSg}`
    );
  }
  for (const omittedSg of ['上郡', '五原郡', '朔方郡', '云中郡', '江夏郡', '赵国']) {
    assert(
      !snapshots.s_sanguo.prefectures.some((p) => p.title === omittedSg) &&
        !snapshots.s_sanguo_a.prefectures.some((p) => p.title === omittedSg),
      `Three Kingdoms must omit abandoned/dissolved unit ${omittedSg}`
    );
  }
  if (!FAST_MODE) {
    const sgPrefs = snapshots.s_sanguo.prefectures;
    for (const [city, lng, lat, expectPref] of [
      ['洛阳', 112.45, 34.62, '河南尹'],
      ['长安', 108.94, 34.34, '京兆郡'],
      ['许', 113.85, 34.03, '颍川郡'],
      ['邺', 114.48, 36.25, '魏郡'],
      ['宛', 112.53, 33.00, '南阳郡'],
      ['襄阳', 112.12, 32.01, '襄阳郡'],
      ['谯', 115.78, 33.85, '谯郡'],
      ['寿春', 116.78, 32.58, '淮南郡'],
      ['晋阳', 112.55, 37.87, '太原郡'],
      ['武威', 102.64, 37.93, '武威郡'],
      ['成都', 104.07, 30.57, '蜀郡'],
      ['南郑', 107.02, 33.07, '汉中郡'],
      ['平阳', 111.52, 36.08, '平阳郡'],
      ['长治', 113.12, 36.19, '上党郡'],
      ['离石', 111.15, 37.52, '西河郡'],
      ['安邑', 111.01, 35.12, '河东郡'],
      ['弘农', 110.89, 34.52, '弘农郡'],
      ['陈留', 114.35, 34.80, '陈留郡'],
      ['临淄', 118.31, 36.82, '齐郡'],
      ['蓟', 116.38, 39.90, '燕郡'],
    ]) {
      const pf = sgPrefs.find((p) => p.title === expectPref);
      assert(
        pf && pointInShape(lng, lat, pf.shape),
        `s_sanguo city ${city} [${lng},${lat}] must fall inside ${expectPref}`
      );
    }
  }
  // Regression guard: Western Jin (s_xijin) northern, western, and Sichuan commandery coverage
  assert(
    snapshots.s_xijin.prefectures.length >= 80,
    'Western Jin snapshot must include northern and western commandery layers'
  );
  for (const requiredXj of [
    '平阳郡', '河南尹', '京兆郡', '蜀郡', '建宁郡',
    '淮南郡', '陈留郡', '上党郡', '河东郡', '弘农郡',
  ]) {
    assert(
      snapshots.s_xijin.prefectures.some((p) => p.title === requiredXj),
      `s_xijin must include ${requiredXj}`
    );
  }
  for (const droppedFrontier of ['上郡', '五原郡', '朔方郡', '云中郡']) {
    assert(
      !snapshots.s_xijin.prefectures.some((p) => p.title === droppedFrontier),
      `s_xijin must omit abandoned Han frontier commandery ${droppedFrontier}`
    );
  }
  if (!FAST_MODE) {
    const xjPrefs = snapshots.s_xijin.prefectures;
    for (const [city, lng, lat, expectPref] of [
      ['洛阳', 112.45, 34.62, '河南尹'],
      ['长安', 108.94, 34.34, '京兆郡'],
      ['许', 113.85, 34.03, '颍川郡'],
      ['邺', 114.48, 36.25, '魏郡'],
      ['宛', 112.53, 33.00, '南阳郡'],
      ['襄阳', 112.12, 32.01, '襄阳郡'],
      ['谯', 115.78, 33.85, '谯郡'],
      ['寿春', 116.78, 32.58, '淮南郡'],
      ['晋阳', 112.55, 37.87, '太原郡'],
      ['武威', 102.64, 37.93, '武威郡'],
      ['成都', 104.07, 30.57, '蜀郡'],
      ['南郑', 107.02, 33.07, '汉中郡'],
      ['平阳', 111.52, 36.08, '平阳郡'],
      ['长治', 113.12, 36.19, '上党郡'],
      ['离石', 111.15, 37.52, '西河郡'],
      ['安邑', 111.01, 35.12, '河东郡'],
      ['弘农', 110.89, 34.52, '弘农郡'],
      ['陈留', 114.35, 34.80, '陈留郡'],
      ['临淄', 118.31, 36.82, '齐郡'],
      ['蓟', 116.38, 39.90, '燕郡'],
    ]) {
      const pf = xjPrefs.find((p) => p.title === expectPref);
      assert(
        pf && pointInShape(lng, lat, pf.shape),
        `s_xijin city ${city} [${lng},${lat}] must fall inside ${expectPref}`
      );
    }
  }
  // Regression guard: Early Warring States (-403..-317 BCE) only has 关中（内史）, 上郡, 上党郡; later commanderies appear at historical establishment phases
  for (const earlyZgSnap of ['s_zhanguo_a', 's_zhanguo_a1', 's_zhanguo_a2']) {
    for (const laterCmd of ['汉中郡', '蜀郡', '巴郡', '渔阳郡', '上谷郡', '代郡', '河东郡', '陇西郡', '南阳郡', '太原郡']) {
      assert(
        !snapshots[earlyZgSnap].prefectures.some((p) => p.title === laterCmd) &&
          !snapshots[earlyZgSnap].regions.some((r) => r.title === laterCmd),
        `${earlyZgSnap} must not include post-316 BCE commandery ${laterCmd}`
      );
    }
  }
  assert(
    snapshots.s_zhanguo_b0.prefectures.some((p) => p.title === '汉中郡') &&
      !snapshots.s_zhanguo_b1.prefectures.some((p) => p.title === '渔阳郡') &&
      snapshots.s_zhanguo_b.prefectures.some((p) => p.title === '渔阳郡') &&
      snapshots.s_zhanguo_b.prefectures.some((p) => p.title === '上谷郡') &&
      snapshots.s_zhanguo_b.prefectures.some((p) => p.title === '代郡') &&
      !snapshots.s_zhanguo_b.prefectures.some((p) => p.title === '河东郡') &&
      !snapshots.s_zhanguo_b2a.prefectures.some((p) => p.title === '河东郡') &&
      snapshots.s_zhanguo_b2.prefectures.some((p) => p.title === '河东郡') &&
      !snapshots.s_zhanguo_b2.prefectures.some((p) => p.title === '陇西郡') &&
      snapshots.s_zhanguo_c.prefectures.some((p) => p.title === '陇西郡') &&
      snapshots.s_zhanguo_c.prefectures.some((p) => p.title === '南阳郡') &&
      !snapshots.s_zhanguo_c.prefectures.some((p) => p.title === '太原郡') &&
      !snapshots.s_zhanguo_c2.prefectures.some((p) => p.title === '太原郡') &&
      snapshots.s_zhanguo_c3.prefectures.some((p) => p.title === '太原郡'),
    'Warring States commanderies (汉中郡 -312, 渔阳/上谷/代郡 -300, 河东郡 -286, 陇西/南阳郡 -272, 太原郡 -247) must appear strictly at their historical snapshots'
  );
  // Regression guard: State of Lu (鲁) survives until -250 BCE, annexed by Chu in -249 BCE, becomes Qin 薛郡 in -223 BCE
  assert(
    snapshots.s_zhanguo_a.polities.some((p) => p.title === '鲁') &&
      snapshots.s_zhanguo_c.polities.some((p) => p.title === '鲁') &&
      !snapshots.s_zhanguo_c2.polities.some((p) => p.title === '鲁') &&
      (FAST_MODE ||
        (pointInShape(116.99, 35.6, snapshots.s_zhanguo_c.polities.find((p) => p.title === '鲁').shape) &&
          pointInShape(116.99, 35.6, snapshots.s_zhanguo_c2.polities.find((p) => p.title === '楚').shape) &&
          pointInShape(116.99, 35.6, snapshots.s_zhanguo_e5.polities.find((p) => p.title === '秦').shape))) &&
      snapshots.s_qin_a.prefectures.some((p) => p.title === '薛郡') &&
      loreData.PLACE_LANDMARK_EVENTS.some((ev) => ev.zh.includes('薛仁杲')) &&
      !loreData.PLACE_LANDMARK_EVENTS.some((ev) => ev.zh.includes('薛仁果')),
    'State of Lu (鲁) chronology (-403..-250 -> Chu -249 -> Qin 薛郡 -223) and 薛仁杲 spelling must hold'
  );
  for (const anachronistic of ['会稽郡', '鄣郡', '东海郡', '泗水郡']) {
    assert(
      !snapshots.s_zhanguo_a.prefectures.some((p) => p.title === anachronistic) &&
        !snapshots.s_zhanguo_a.regions.some((r) => r.title === anachronistic),
      `s_zhanguo_a (-403 BCE) must not split State of Yue with post-222 BCE Qin commandery ${anachronistic}`
    );
  }
  for (const qinSnapKey of ['s_zhanguo_e6', 's_qin_a', 's_qin_b', 's_qin', 's_qin_c', 's_qin_d', 's_qin_206', 's_qin_chuhan']) {
    const qSnap = snapshots[qinSnapKey];
    const expectedCmds = qinSnapKey === 's_zhanguo_e6' ? ['泗水郡', '鄣郡', '会稽郡'] : ['泗水郡', '东海郡', '鄣郡', '会稽郡'];
    for (const cmdTitle of expectedCmds) {
      assert(
        qSnap.prefectures.some((p) => p.title === cmdTitle) &&
          qSnap.regions.some((r) => r.title === cmdTitle),
        `${qinSnapKey} must include ${cmdTitle} in both prefectures and regions`
      );
    }
    if (!FAST_MODE) {
      for (const southTitle of ['鄣郡', '会稽郡']) {
        const feat = qSnap.prefectures.find((p) => p.title === southTitle);
        const maxLat = Math.max(...feat.shape.coordinates[0].map((pt) => pt[1]));
        assert(
          maxLat <= 32.3,
          `${qinSnapKey} ${southTitle} must stay south of the Yangtze (maxLat <= 32.3°N), got ${maxLat}`
        );
      }
    }
  }
  const xihanDyn = dynasties.find((d) => d.key === 'xihan');
  assert.strictEqual(ctrl._resolveSnapKey(qinDyn, -206), 's_qin_206', 'Qin at -206 BCE must resolve to s_qin_206');
  assert.strictEqual(ctrl._resolveSnapKey(qinDyn, -205), 's_qin_chuhan', 'Qin at -205 BCE must resolve to s_qin_chuhan');
  assert.strictEqual(ctrl._resolveSnapKey(qinDyn, -204), 's_qin_chuhan', 'Qin at -204 BCE must resolve to s_qin_chuhan');
  assert(
    snapshots.s_qin_chuhan.polities.some((p) => p.title === '汉') &&
      snapshots.s_qin_chuhan.polities.some((p) => p.title === '西楚'),
    's_qin_chuhan must map both Han (Liu Bang) and Western Chu (Xiang Yu)'
  );
  const donghanDyn = dynasties.find((d) => d.key === 'donghan');
  assert.strictEqual(ctrl._resolveSnapKey(xihanDyn, 17), 's_xihan_d', 'Western Han at 17 CE must resolve to s_xihan_d');
  assert.strictEqual(ctrl._resolveSnapKey(xihanDyn, 18), 's_xihan_d2', 'Western Han at 18 CE must resolve to s_xihan_d2');
  assert.strictEqual(ctrl._resolveSnapKey(xihanDyn, 22), 's_xihan_d2', 'Western Han at 22 CE must resolve to s_xihan_d2');
  assert(
    snapshots.s_xihan_d2.polities.some((p) => p.title === '新朝') &&
      snapshots.s_xihan_d2.polities.some((p) => p.title === '赤眉军') &&
      snapshots.s_xihan_d2.polities.some((p) => p.title === '绿林军'),
    's_xihan_d2 must map Xin, Chimei Army, and Lulin Army'
  );
  assert.strictEqual(ctrl._resolveSnapKey(xihanDyn, 24), 's_xihan_e', 'Western Han at 24 CE must resolve to s_xihan_e');
  assert(
    snapshots.s_xihan_e.polities.some((p) => p.title === '更始') &&
      snapshots.s_xihan_e.polities.some((p) => p.title === '刘秀') &&
      snapshots.s_xihan_e.polities.some((p) => p.title === '赤眉军') &&
      snapshots.s_xihan_e.polities.some((p) => p.title === '公孙述（蜀）') &&
      snapshots.s_xihan_e.polities.some((p) => p.title === '隗嚣') &&
      snapshots.s_xihan_e.polities.some((p) => p.title === '窦融'),
    's_xihan_e must map Gengshi, Liu Xiu (Hebei), Chimei, Gongsun Shu (Shu), Wei Xiao, and Dou Rong'
  );
  assert.strictEqual(ctrl._resolveSnapKey(donghanDyn, 25), 's_donghan_a0', 'Eastern Han at 25 CE must resolve to s_donghan_a0');
  assert(
    snapshots.s_donghan_a0.polities.some((p) => p.title === '东汉') &&
      snapshots.s_donghan_a0.polities.some((p) => p.title === '赤眉军') &&
      snapshots.s_donghan_a0.polities.some((p) => p.title === '成家') &&
      snapshots.s_donghan_a0.polities.some((p) => p.title === '隗嚣') &&
      snapshots.s_donghan_a0.polities.some((p) => p.title === '窦融'),
    's_donghan_a0 must map Eastern Han, Chimei (Liu Penzi), Chengjia, Wei Xiao, and Dou Rong'
  );
  assert.strictEqual(ctrl._resolveSnapKey(donghanDyn, 27), 's_donghan_a', 'Eastern Han at 27 CE must resolve to s_donghan_a');
  assert(
    loreData.POLITY_PROFILES.some((r) => r.key === 'gengshi' && r.zh === '更始（玄汉）'),
    'POLITY_PROFILES must include gengshi (更始（玄汉）)'
  );
  assert.strictEqual(ctrl._resolveSnapKey(tangDyn, 881), 's_tang_d1', 'Tang at 881 CE must resolve to s_tang_d1');
  assert(
    snapshots.s_tang_d1.polities.some((p) => p.title === '大齐'),
    's_tang_d1 must map Huang Chao Great Qi rival polity'
  );
  assert.strictEqual(ctrl._resolveSnapKey(tangDyn, 895), 's_tang_d2', 'Tang at 895 CE must resolve to s_tang_d2');
  assert(
    snapshots.s_tang_d2.polities.some((p) => p.title === '宣武（朱温）') &&
      snapshots.s_tang_d2.polities.some((p) => p.title === '河东（李克用）') &&
      snapshots.s_tang_d2.polities.some((p) => p.title === '西川（王建）') &&
      snapshots.s_tang_d2.polities.some((p) => p.title === '淮南（杨行密）'),
    's_tang_d2 must map Late Tang regional warlords (Zhu Wen, Li Keyong, Wang Jian, Yang Xingmi)'
  );

  // CUJ 20: Ming-Qing Transition (1616-1621 Later Jin at Hetu Ala -> 1621-1636 Later Jin holds Shenyang/Liaoyang -> 1636-1643 Qing -> 1643-1644 Dashun & Daxi -> 1644-1645 Qing/Southern Ming/Dashun/Daxi -> 1645-1661 Southern Ming -> 1661-1662 Final Mainland Southern Ming & Ming-Zheng Taiwan -> 1662-1673 Ming-Zheng Taiwan)
  const mingDyn = dynasties.find((d) => d.key === 'ming');
  assert.strictEqual(ctrl._resolveSnapKey(mingDyn, 1620), 's_ming_1616', 'Ming at 1620 CE must resolve to s_ming_1616');
  assert(
    snapshots.s_ming_1616.polities.some((p) => p.title === '后金') &&
      !snapshots.s_ming_1616.polities.some((p) => p.title.includes('1636')),
    's_ming_1616 (1616-1621) must name the Northeast rival polity 后金'
  );
  assert.strictEqual(ctrl._resolveSnapKey(mingDyn, 1625), 's_ming_c0', 'Ming at 1625 CE must resolve to s_ming_c0');
  assert(
    snapshots.s_ming_c0.polities.some((p) => p.title === '后金') &&
      !snapshots.s_ming_c0.polities.some((p) => p.title.includes('1636')),
    's_ming_c0 (1621-1636) must name the Northeast rival polity 后金'
  );
  assert.strictEqual(ctrl._resolveSnapKey(mingDyn, 1640), 's_ming_c', 'Ming at 1640 CE must resolve to s_ming_c');
  assert(
    snapshots.s_ming_c.polities.some((p) => p.title === '清') &&
      !snapshots.s_ming_c.polities.some((p) => p.title.includes('后金')),
    's_ming_c (1636-1643) must name the Northeast rival polity 清 after Hong Taiji proclaimed the Qing Empire in 1636'
  );
  assert.strictEqual(ctrl._resolveSnapKey(mingDyn, 1643), 's_ming_c2', 'Ming at 1643 CE must resolve to s_ming_c2');
  if (!FAST_MODE) {
    const ming1643 = snapshots.s_ming_c2.polities.find((p) => p.title === '明');
    const dashun1643 = snapshots.s_ming_c2.polities.find((p) => p.title === '李自成');
    const daxi1643 = snapshots.s_ming_c2.polities.find((p) => p.title === '大西');
    assert(
      ming1643 && pointInShape(116.401, 39.901, ming1643.shape) && pointInShape(104.071, 30.571, ming1643.shape),
      'In 1643 Beijing ([116.401, 39.901]) and Chengdu ([104.071, 30.571]) must still be inside 明'
    );
    assert(
      dashun1643 &&
        pointInShape(108.941, 34.341, dashun1643.shape) &&
        pointInShape(114.311, 34.801, dashun1643.shape) &&
        !pointInShape(108.941, 34.341, ming1643.shape),
      'In 1643 s_ming_c2 must map Li Zicheng (大顺) in Shaanxi (Xi\'an) and Henan (Kaifeng)'
    );
    assert(
      daxi1643 &&
        pointInShape(114.311, 30.591, daxi1643.shape) &&
        pointInShape(112.941, 28.231, daxi1643.shape) &&
        !pointInShape(114.311, 30.591, ming1643.shape),
      'In 1643 s_ming_c2 must map Zhang Xianzhong (大西) in Wuchang and Changsha'
    );
  }
  assert.strictEqual(ctrl._resolveSnapKey(qingDyn, 1644), 's_qing_a00', 'Qing at 1644 CE must resolve to s_qing_a00');
  if (!FAST_MODE) {
    const q1644 = snapshots.s_qing_a00.polities.find((p) => p.title === '清');
    const nm1644 = snapshots.s_qing_a00.polities.find((p) => p.title === '南明');
    const ds1644 = snapshots.s_qing_a00.polities.find((p) => p.title === '大顺');
    const dx1644 = snapshots.s_qing_a00.polities.find((p) => p.title === '大西');
    assert(
      q1644 &&
        nm1644 &&
        ds1644 &&
        dx1644 &&
        pointInShape(116.401, 39.901, q1644.shape) &&
        !pointInShape(118.801, 32.061, q1644.shape) &&
        !pointInShape(113.261, 23.131, q1644.shape) &&
        pointInShape(118.801, 32.061, nm1644.shape) &&
        pointInShape(113.261, 23.131, nm1644.shape) &&
        pointInShape(108.941, 34.341, ds1644.shape) &&
        pointInShape(104.071, 30.571, dx1644.shape),
      'In 1644 s_qing_a00 must confine 清 to North/Northeast while 南明 holds Nanjing & Guangdong, 大顺 holds Xi\'an, and 大西 holds Chengdu'
    );
  }
  assert.strictEqual(ctrl._resolveSnapKey(qingDyn, 1650), 's_qing_a0', 'Qing at 1650 CE must resolve to s_qing_a0');
  assert.strictEqual(ctrl._resolveSnapKey(qingDyn, 1652), 's_qing_1652', 'Qing at 1652 CE must resolve to s_qing_1652');
  assert.strictEqual(ctrl._resolveSnapKey(qingDyn, 1655), 's_qing_1652', 'Qing at 1655 CE must resolve to s_qing_1652');
  if (!FAST_MODE) {
    const q1650 = snapshots.s_qing_a0.polities.find((p) => p.title === '清');
    const nm1650 = snapshots.s_qing_a0.polities.find((p) => p.title === '南明');
    const q1652 = snapshots.s_qing_1652.polities.find((p) => p.title === '清');
    const nm1652 = snapshots.s_qing_1652.polities.find((p) => p.title === '南明');
    assert(
      pointInShape(118.801, 32.061, q1650.shape) &&
        pointInShape(119.3, 26.08, q1650.shape) &&
        pointInShape(113.261, 23.131, nm1650.shape) &&
        pointInShape(110.291, 25.271, nm1650.shape) &&
        pointInShape(112.572, 26.894, nm1650.shape),
      'In 1645-1652 s_qing_a0 清 must hold Nanjing & Fuzhou while 南明 holds Guangzhou, Guilin & Hengyang'
    );
    assert(
      pointInShape(113.261, 23.131, q1652.shape) &&
        pointInShape(116.623, 23.657, q1652.shape) &&
        pointInShape(110.35, 19.95, q1652.shape) &&
        !pointInShape(113.261, 23.131, nm1652.shape) &&
        pointInShape(110.291, 25.271, nm1652.shape) &&
        pointInShape(112.572, 26.894, nm1652.shape) &&
        pointInShape(106.631, 26.651, nm1652.shape) &&
        pointInShape(102.831, 24.881, nm1652.shape) &&
        !pointInShape(110.291, 25.271, q1652.shape),
      'In 1652-1661 s_qing_1652 清 must hold Guangdong & Hainan while 南明 retains Guilin, Hengyang, Guiyang & Kunming'
    );
  }
  assert.strictEqual(ctrl._resolveSnapKey(qingDyn, 1661), 's_qing_a0b', 'Qing at 1661 CE must resolve to s_qing_a0b');
  assert(
    snapshots.s_qing_a0b.polities.some((p) => p.title === '南明') &&
      snapshots.s_qing_a0b.polities.some((p) => p.title === '明郑'),
    'In 1661 s_qing_a0b must show both mainland 南明 (Yongli/Li Dingguo in western Yunnan) and 明郑 in Taiwan'
  );
  assert.strictEqual(ctrl._resolveSnapKey(qingDyn, 1665), 's_qing_a1', 'Qing at 1665 CE must resolve to s_qing_a1');
  assert(
    snapshots.s_qing_a1.polities.some((p) => p.title === '清') &&
      snapshots.s_qing_a1.polities.some((p) => p.title === '明郑') &&
      !snapshots.s_qing_a1.polities.some((p) => p.title.includes('三藩')),
    's_qing_a1 (1662-1673) must map unified mainland Qing and Southern Ming Tungning Taiwan prior to the Revolt of the Three Feudatories'
  );
  assert.strictEqual(ctrl._resolveSnapKey(qingDyn, 1675), 's_qing_a', 'Qing at 1675 CE must resolve to s_qing_a');
  if (!FAST_MODE) {
    const sanfanPolity = snapshots.s_qing_a.polities.find((p) => p.title === '吴周 · 三藩');
    const qingSanfanMain = snapshots.s_qing_a.polities.find((p) => p.title === '清');
    assert(
      sanfanPolity &&
        pointInShape(102.7, 25.0, sanfanPolity.shape) &&
        pointInShape(112.97, 28.2, sanfanPolity.shape) &&
        pointInShape(104.07, 30.67, sanfanPolity.shape) &&
        pointInShape(119.3, 26.08, sanfanPolity.shape) &&
        pointInShape(113.26, 23.13, sanfanPolity.shape) &&
        !pointInShape(102.7, 25.0, qingSanfanMain.shape) &&
        !pointInShape(112.97, 28.2, qingSanfanMain.shape) &&
        !pointInShape(104.07, 30.67, qingSanfanMain.shape) &&
        !pointInShape(119.3, 26.08, qingSanfanMain.shape),
      's_qing_a (1673-1681) must map Wu Zhou & Three Feudatories across Yunnan, Guizhou, Sichuan, Hunan, Guangxi, Guangdong, and Fujian with zero overlap against Qing'
    );
  }

  // CUJ 21: Mobile vs. Desktop Chronicle Toggle Synchronization (#act-toggle-pane & #act-mobile-chronicle)
  const mockToggleBtn = {
    innerHTML: '',
    title: '',
    isCollapsed: false,
    classList: {
      toggle(cls, val) {
        if (cls === 'is-collapsed') mockToggleBtn.isCollapsed = Boolean(val);
      }
    }
  };
  const mockMobBtn = {
    textContent: '',
    ariaExpanded: 'false',
    setAttribute(k, v) {
      if (k === 'aria-expanded') mockMobBtn.ariaExpanded = v;
    }
  };
  const mockBodyClasses = new Set(['is-pane-collapsed']);
  const mockWorkspaceBody = {
    classList: {
      remove(cls) {
        mockBodyClasses.delete(cls);
      },
      toggle(cls, val) {
        if (val) mockBodyClasses.add(cls);
        else mockBodyClasses.delete(cls);
      }
    }
  };
  const prevIdFn = ctrl._id;
  ctrl._id = (id) => {
    if (id === 'act-toggle-pane') return mockToggleBtn;
    if (id === 'act-mobile-chronicle') return mockMobBtn;
    if (id === 'workspace-body') return mockWorkspaceBody;
    return prevIdFn ? prevIdFn.call(ctrl, id) : null;
  };
  const hadOwnCloseBalloon = Object.prototype.hasOwnProperty.call(ctrl, 'closeMilestoneBalloon');
  const prevCloseBalloonMob = ctrl.closeMilestoneBalloon;
  const hadOwnCloseGen = Object.prototype.hasOwnProperty.call(ctrl, 'closeGenealogyCard');
  const prevCloseGenMob = ctrl.closeGenealogyCard;
  const hadOwnUpdateScale = Object.prototype.hasOwnProperty.call(ctrl, '_updateScaleBar');
  const prevUpdateScaleMob = ctrl._updateScaleBar;
  const hadOwnIsMob = Object.prototype.hasOwnProperty.call(ctrl, '_isMobileViewport');
  const prevIsMobViewport = ctrl._isMobileViewport;
  ctrl.closeMilestoneBalloon = () => {};
  ctrl.closeGenealogyCard = () => {};
  ctrl._updateScaleBar = () => {};
  ctrl.paneCollapsed = true;
  ctrl.mobileChronicleOpen = false;
  ctrl._isMobileViewport = () => true;
  ctrl._syncTogglePaneButton();
  assert(
    mockToggleBtn.isCollapsed === true && mockToggleBtn.innerHTML.includes('史志'),
    `Mobile #act-toggle-pane must show 史志 (collapsed) when mobileChronicleOpen is false, got ${mockToggleBtn.innerHTML}`
  );
  ctrl.toggleMobileChronicle(true);
  assert(
    ctrl.mobileChronicleOpen === true &&
      ctrl.paneCollapsed === false &&
      mockBodyClasses.has('is-mobile-chronicle-open') &&
      !mockBodyClasses.has('is-pane-collapsed') &&
      mockToggleBtn.isCollapsed === false &&
      mockToggleBtn.innerHTML.includes('全图') &&
      mockMobBtn.ariaExpanded === 'true',
    'Opening mobile chronicle must clear is-pane-collapsed, add is-mobile-chronicle-open, and flip #act-toggle-pane to 全图'
  );
  ctrl.toggleMobileChronicle(false);
  assert(
    ctrl.mobileChronicleOpen === false &&
      !mockBodyClasses.has('is-mobile-chronicle-open') &&
      mockToggleBtn.isCollapsed === true &&
      mockToggleBtn.innerHTML.includes('史志') &&
      mockMobBtn.ariaExpanded === 'false',
    'Closing mobile chronicle must remove is-mobile-chronicle-open and flip #act-toggle-pane back to 史志'
  );
  ctrl._id = prevIdFn;
  if (hadOwnCloseBalloon) ctrl.closeMilestoneBalloon = prevCloseBalloonMob;
  else delete ctrl.closeMilestoneBalloon;
  if (hadOwnCloseGen) ctrl.closeGenealogyCard = prevCloseGenMob;
  else delete ctrl.closeGenealogyCard;
  if (hadOwnUpdateScale) ctrl._updateScaleBar = prevUpdateScaleMob;
  else delete ctrl._updateScaleBar;
  if (hadOwnIsMob) ctrl._isMobileViewport = prevIsMobViewport;
  else delete ctrl._isMobileViewport;

  // Manual desktop toggles keep the map fixed, even across SVG fit modes.
  {
    const probe = Object.assign(Object.create(Object.getPrototypeOf(ctrl)), {
      camera: { x: 325, y: 170, w: 400, h: 336, zoom: 2.5 },
      paneCollapsed: false,
      projector: { toScreen: (x, y) => [x, y] },
      _id: (id) => id === 'act-toggle-pane' ? {
        getBoundingClientRect: () => ({ left: 661, top: 344, bottom: 408 }),
      } : null,
      _isMobileViewport: () => false,
      _syncTogglePaneButton() {},
      _applyCamera() {},
      _getUnscaledSvgRect() {
        return { left: 0, top: 0, width: this.paneCollapsed ? 1024 : 683, height: 752 };
      },
    });
    const screen = (x, y) => {
      const { width, height } = probe._getUnscaledSvgRect();
      const c = probe.camera;
      const scale = Math.min(width / c.w, height / c.h);
      return [width / 2 + (x - c.x - c.w / 2) * scale, height / 2 + (y - c.y - c.h / 2) * scale];
    };
    const points = [[400, 220], [640, 430]];
    const initial = points.map(([x, y]) => screen(x, y));
    for (let i = 0; i < 20; i++) {
      probe.toggleChroniclePane();
      assert.strictEqual(probe.camera.zoom, 2.5, 'Resizing must preserve the city and pass detail level');
      points.forEach(([x, y], j) => {
        const [px, py] = screen(x, y);
        assert(Math.hypot(px - initial[j][0], py - initial[j][1]) < 0.01, 'Pane toggle moved the map');
      });
    }
    const initialCamera = probe.camera;
    // At x=928 the pin is 5.6 px past the edge, but its balloon is still visible.
    for (const sx of [880, 928, 1200]) {
      probe.camera = initialCamera;
      probe.toggleChroniclePane();
      probe.activeMilestone = { anchorCoord: [sx, 338] };
      const [before] = screen(sx, 338);
      probe.toggleChroniclePane();
      const [x, y] = screen(sx, 338);
      if (sx === 1200) {
        assert(Math.abs(x - before) < 0.01, 'Do not chase an already offscreen pin');
      } else {
        assert(x > 640 && x < 661 && Math.abs(y - 376) < 0.01, 'Keep the pin clear of the toggle without recentering');
      }
    }

    probe.activeMilestone = null;
    for (const factor of [0.01, 100]) {
      probe.zoomBy(factor, undefined, undefined, false);
      probe.toggleChroniclePane();
      const [before] = screen(400, 220);
      probe.zoomBy(factor, undefined, undefined, false);
      assert(Math.abs(screen(400, 220)[0] - before) < 0.01, 'Zooming further at a limit must not reverse direction');
    }
  }

  // CUJ 22a: Symmetric 3-Person Chronicle Matching (Li Bai × Du Fu × Gao Shi, Cao Cao × Liu Bei × Sun Quan), Monarch Remote-Dispatch Guard & Semicolon Multi-Route Inspect
  {
    const gaoshiProf = ctrl._resolvePersonProfile('gaoshi');
    assert(
      gaoshiProf && gaoshiProf.zh === '高适' && ctrl._collectPersonEvents(gaoshiProf).length >= 5,
      'gaoshi (高适) must resolve in PERSON_PROFILES with >= 5 chronological life events'
    );
    const ldg3 = ctrl._buildPersonTracksAndEvents(
      ctrl._resolvePersonProfiles(['libai', 'dufu', 'gaoshi'])
    );
    const dg2 = ctrl._buildPersonTracksAndEvents(
      ctrl._resolvePersonProfiles(['dufu', 'gaoshi'])
    );
    const lg2 = ctrl._buildPersonTracksAndEvents(
      ctrl._resolvePersonProfiles(['libai', 'gaoshi'])
    );
    assert(
      ldg3.sameTimeCount === 5 &&
        ldg3.events.some(
          (e) => e.isSharedEncounter && e.year === 744 && e.participants.length === 3
        ) &&
        dg2.sameTimeCount === 3 &&
        lg2.sameTimeCount === 1,
      `Expected symmetric encounter matching for ['libai','dufu','gaoshi'] (5 shared encounters including 3-way 744 Suiyang), ['dufu','gaoshi'] (3 shared encounters), and ['libai','gaoshi'] (1 shared encounter), got ldg3=${ldg3.sameTimeCount}, dg2=${dg2.sameTimeCount}, lg2=${lg2.sameTimeCount}`
    );
    const cls3 = ctrl._buildPersonTracksAndEvents(
      ctrl._resolvePersonProfiles(['caocao', 'liubei', 'sunquan'])
    );
    const ls2 = ctrl._buildPersonTracksAndEvents(
      ctrl._resolvePersonProfiles(['liubei', 'sunquan'])
    );
    assert(
      cls3.sameTimeCount >= 3 && ls2.sameTimeCount >= 2,
      `Expected symmetric encounter matching for ['caocao','liubei','sunquan'] (${cls3.sameTimeCount}) and ['liubei','sunquan'] (${ls2.sameTimeCount})`
    );
    const xzEvents = ctrl._collectPersonEvents(ctrl._resolvePersonProfile('tangxuanzong'));
    assert(
      !xzEvents.some((e) => /范阳|大庾岭|潼关/.test(e.siteZh)),
      `tangxuanzong trajectory must not jump to remote-dispatch sites (范阳/大庾岭/潼关), got sites: ${xzEvents.map((e) => e.siteZh).join(',')}`
    );
    const sqEvents = ctrl._collectPersonEvents(ctrl._resolvePersonProfile('sunquan'));
    assert(
      !sqEvents.some((e) => /夷洲/.test(e.siteZh)),
      `sunquan trajectory must not jump to remote-dispatch site 夷洲, got sites: ${sqEvents.map((e) => e.siteZh).join(',')}`
    );
    const multiRouteInspect = ctrl.inspect({
      year: 208,
      place: '许昌,江陵,赤壁;柴桑,樊口,赤壁',
    });
    assert(
      multiRouteInspect.place === '许昌,江陵,赤壁;柴桑,樊口,赤壁' &&
        Array.isArray(multiRouteInspect.route) &&
        multiRouteInspect.route.length === 6 &&
        multiRouteInspect.route[3].trackIdx === 1 &&
        multiRouteInspect.route[3].trackStep === 1 &&
        multiRouteInspect.route[3].distanceFromPrevKm === 0,
      `inspect() on semicolon multi-route must preserve ';' separator, trackIdx/trackStep, and reset distanceFromPrevKm=0 at start of track 1, got ${JSON.stringify(multiRouteInspect.route[3])}`
    );
  }

  // CUJ 22: Complete English Dictionary Coverage, Boot Seed Parity & Non-Zero Oriented Fill Rule Guard
  assert(
    cssSrc.includes('.polity-shape') && /\.polity-shape\s*\{[\s\S]*?fill-rule:\s*nonzero;/m.test(cssSrc),
    'style.css .polity-shape must explicitly set fill-rule: nonzero with opposite outer/hole ring winding so overlapping MultiPolygon sub-polygons never cancel out'
  );
  const sampleRing = [[100, 30], [110, 30], [110, 40], [100, 40], [100, 30]];
  const outerOriented = ctrl.projector._orientRing(sampleRing, false);
  const holeOriented = ctrl.projector._orientRing(sampleRing, true);
  assert(
    outerOriented[1][0] !== holeOriented[1][0] || outerOriented[1][1] !== holeOriented[1][1],
    '_orientRing must orient outer rings and interior hole rings in opposite winding directions'
  );
  const enDict = (enLocale && enLocale.dict) || {};
  for (const [k, snap] of Object.entries(snapshots)) {
    if (!snap || Array.isArray(snap)) continue;
    for (const p of snap.polities || []) {
      assert(
        enDict[p.title],
        `Snapshot ${k} polity "${p.title}" is missing an English translation in EN_LOCALE.dict`
      );
    }
    for (const r of snap.regions || []) {
      assert(
        enDict[r.title],
        `Snapshot ${k} macro-region "${r.title}" is missing an English translation in EN_LOCALE.dict`
      );
    }
    for (const pref of snap.prefectures || []) {
      assert(
        enDict[pref.title],
        `Snapshot ${k} prefecture "${pref.title}" is missing an English translation in EN_LOCALE.dict`
      );
    }
  }
  // Verify non-anachronistic historical state translations
  assert.strictEqual(enDict['魏'], 'Wei', 'dict["魏"] must be "Wei", not anachronistic "Cao Wei"');
  assert.strictEqual(enDict['齐'], 'Qi', 'dict["齐"] must be "Qi", not anachronistic "Southern Qi"');
  assert.strictEqual(enDict['吴'], 'Wu', 'dict["吴"] must be "Wu", not anachronistic "Eastern Wu"');
  assert.strictEqual(enDict['韩'], 'Han', 'dict["韩"] must be "Han", not "Han (Warring States)"');
  assert.strictEqual(enDict['曹魏'], 'Cao Wei', 'dict["曹魏"] must be "Cao Wei"');
  assert.strictEqual(enDict['孙吴'], 'Eastern Wu', 'dict["孙吴"] must be "Eastern Wu"');
  assert.strictEqual(enDict['东吴'], 'Eastern Wu', 'dict["东吴"] must be "Eastern Wu"');
  assert.strictEqual(enDict['杨吴'], 'Yang Wu', 'dict["杨吴"] must be "Yang Wu"');
  assert.strictEqual(enDict['南齐'], 'Southern Qi', 'dict["南齐"] must be "Southern Qi"');
  assert.strictEqual(enDict['刘宋'], 'Liu Song', 'dict["刘宋"] must be "Liu Song"');
  assert.strictEqual(enDict['南梁'], 'Southern Liang', 'dict["南梁"] must be "Southern Liang"');
  for (const d of dynasties) {
    for (const st of d.settlements || []) {
      assert(
        enDict[st.ancient],
        `Dynasty ${d.key} settlement "${st.ancient}" ancient name is missing in EN_LOCALE.dict`
      );
      if (st.modern) {
        assert(
          enDict[st.modern],
          `Dynasty ${d.key} settlement "${st.ancient}" modern location "${st.modern}" is missing in EN_LOCALE.dict`
        );
      }
      if (st.remark) {
        assert(
          enDict[st.remark],
          `Dynasty ${d.key} settlement "${st.ancient}" remark "${st.remark}" is missing in EN_LOCALE.dict`
        );
      }
    }
  }
  assert.strictEqual(
    bootSnaps.s_zhanguo_a.prefectures.length,
    snapshots.s_zhanguo_a.prefectures.length,
    `atlas_boot.js s_zhanguo_a prefecture count (${bootSnaps.s_zhanguo_a.prefectures.length}) must match atlas_snapshots.js (${snapshots.s_zhanguo_a.prefectures.length})`
  );


  // ?hover=<prefecture> deep links: every documented spelling must resolve against that
  // year's real prefecture layer, whatever suffix style the English dictionary uses
  // ("Jiang Zhou" with a space, "Wu Zhou (Jinhua)" with a gloss).
  {
    const fs = require('fs');
    const path = require('path');
    const prefTitlesIn = (year) => {
      const dyn = dynasties[ctrl._findDynastyIndex(year)];
      return (snapshots[ctrl._resolveSnapKey(dyn, year)].prefectures || []).map((p) => p.title);
    };
    const hoverHits = (year, query) => {
      const titles = prefTitlesIn(year);
      return [...new Set(ctrl._matchPrefectureNames(query, titles).map((i) => titles[i]))];
    };
    for (const [year, query, want] of [
      [1415, 'Yingtian Prefecture', ['应天府']], // README.md, README_JA.md
      [1415, 'Yingtian Fu', ['应天府']], // llms.txt; as displayed in the English UI
      [1415, 'Yingtian', ['应天府']],
      [1415, 'Yingtian Pref.', ['应天府']],
      [1415, 'yingtian pref', ['应天府']],
      [1415, '应天', ['应天府']],
      [1083, 'Huangzhou', ['黄州']], // llms.txt, SKILL.md
      [1083, 'Huang Zhou', ['黄州']],
      [1102, 'Wuzhou', ['婺州', '乌州']], // "Wu Zhou (Jinhua)" and "Wu Zhou"
      [1102, 'Wu Zhou', ['乌州']], // the exact displayed name wins
      // Toneless pinyin homophones: both come back and the caller picks the nearest to `place`.
      [1102, 'Jiangzhou', ['绛州', '江州']], // llms.txt, SKILL.md
      [-210, 'Nanyang Commandery', ['南阳郡']],
      [1415, 'Nowhere Prefecture', []],
      [1415, '', []],
    ]) {
      assert.deepStrictEqual(
        hoverHits(year, query).sort(),
        [...want].sort(),
        `?year=${year}&hover=${query} must resolve to ${want.join(' / ') || 'nothing'}`
      );
    }

    let readmeHoverLinks = 0;
    for (const file of ['README.md', 'README_ZH.md', 'README_JA.md', 'README_ZH_HANT.md']) {
      const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
      for (const m of src.matchAll(/\?year=(-?\d+)[^)\s"]*?[&?]hover=([^&)\s"]+)/g)) {
        readmeHoverLinks++;
        const query = decodeURIComponent(m[2]);
        const titles = prefTitlesIn(Number(m[1]));
        assert(
          titles.includes(query) || hoverHits(Number(m[1]), query).length === 1,
          `${file} links to ?year=${m[1]}&hover=${query}, which must name exactly one prefecture of that year`
        );
      }
    }
    assert(readmeHoverLinks >= 4, 'README hover deep links must be covered by this check');
  }

  // CUJ 23: Mobile Chronicle Peek Bar, Drawer Auto-Scroll to Current Milestone & Enhanced Pulse SVG
  {
    const tang = dynasties.find((d) => d.key === 'tang');
    const idx755 = tang.milestones.findIndex((m) => m.year === 755);
    assert(idx755 > 0, 'Expected tang:755 milestone at index > 0');
    const peekClasses = new Set();
    const mockPeekPane = {
      scrollTop: 0,
      scrollHeight: 900,
      clientHeight: 310,
      offsetTop: 0,
      scrolledTo: null,
      scrollTo(opts) {
        this.scrolledTo = opts;
        if (opts && typeof opts.top === 'number') this.scrollTop = opts.top;
      },
      classList: {
        add(c) { peekClasses.add(c); },
        remove(c) { peekClasses.delete(c); },
        contains(c) { return peekClasses.has(c); },
      },
    };
    const mockPills = {
      innerHTML: '',
      classList: { contains: () => false },
      querySelectorAll: () => [],
      querySelector: () => null,
    };
    const mockText = {
      textContent: '',
      attrs: {},
      setAttribute(k, v) { this.attrs[k] = v; },
    };
    const mockListItems = tang.milestones.map((_, idx) => ({
      offsetTop: 120 + idx * 54,
      offsetHeight: 46,
      classList: {
        active: false,
        toggle(c, val) { if (c === 'is-current') this.active = Boolean(val); },
      },
    }));
    const mockUl = { children: mockListItems };
    const mockBanner = { offsetHeight: 56 };
    const mockMobBtn = { textContent: '', setAttribute() {} };
    const prevId = ctrl._id;
    const prevPane = ctrl.paneCollapsed;
    const prevMob = ctrl.mobileChronicleOpen;
    const prevIsMob = ctrl._isMobileViewport;
    const prevPos = ctrl._positionMilestoneBalloon;
    const prevScale = ctrl._updateScaleBar;
    const prevCloseGen = ctrl.closeGenealogyCard;
    const prevCloseBalloon = ctrl.closeMilestoneBalloon;
    const prevHighlight = ctrl._highlightCurrentMilestone;
    const prevSyncSource = ctrl._syncMilestoneSource;
    const prevSvgNode = ctrl._svgNode;
    const prevRescale = ctrl._rescaleSvgTypography;
    ctrl._id = (id) => {
      if (id === 'chronicle-pane') return mockPeekPane;
      if (id === 'mobile-peek-pills') return mockPills;
      if (id === 'mobile-peek-text') return mockText;
      if (id === 'milestone-list') return mockUl;
      if (id === 'dynasty-banner-bar') return mockBanner;
      if (id === 'act-mobile-chronicle') return mockMobBtn;
      if (id === 'workspace-body') return { classList: { remove() {}, toggle() {} } };
      return prevId ? prevId.call(ctrl, id) : null;
    };
    delete ctrl._highlightCurrentMilestone;
    delete ctrl.closeMilestoneBalloon;
    ctrl._syncMilestoneSource = () => {};
    ctrl._isMobileViewport = () => true;
    ctrl._positionMilestoneBalloon = () => {};
    ctrl._updateScaleBar = () => {};
    ctrl.closeGenealogyCard = () => {};
    ctrl.activePerson = null;
    ctrl.activePolity = null;
    ctrl.challenge = null;
    ctrl.mobileChronicleOpen = false;
    ctrl.paneCollapsed = false;
    ctrl._lastHighlightedMilestoneKey = null;
    ctrl.jumpToYear(-403);
    ctrl.jumpToYear(755);
    ctrl.openMilestoneBalloon(tang, tang.milestones[idx755]);
    assert(
      peekClasses.has('has-mobile-peek') &&
        mockPills.innerHTML.includes('ep-place') &&
        mockPills.innerHTML.includes('ep-story-seal') &&
        mockText.textContent.includes('安史之乱') &&
        mockMobBtn.textContent === `史志 · ${tang.milestones.length} ▲`,
      `Expected mobile chronicle peek on tang:755 with place/story pills, headline, and compact button, got pills=${mockPills.innerHTML}, text=${mockText.textContent}, btn=${mockMobBtn.textContent}`
    );
    ctrl.toggleMobileChronicle(true);
    assert(
      ctrl.mobileChronicleOpen === true &&
        mockPeekPane.scrolledTo &&
        mockPeekPane.scrolledTo.top > 0 &&
        mockListItems[idx755].classList.active === true,
      `Expanding mobile chronicle on tang:755 must auto-scroll toward active milestone instead of pinning top=0, got ${JSON.stringify(mockPeekPane.scrolledTo)}, active=${mockListItems[idx755].classList.active}`
    );
    ctrl.toggleMobileChronicle(false);
    assert(
      ctrl.mobileChronicleOpen === false &&
        mockPeekPane.scrollTop === 0 &&
        peekClasses.has('has-mobile-peek'),
      'Collapsing mobile chronicle must reset scrollTop and re-sync mobile peek bar'
    );
    ctrl.closeMilestoneBalloon();
    assert(
      !peekClasses.has('has-mobile-peek') && mockPills.innerHTML === '' && mockText.textContent === '',
      'Closing milestone must clear has-mobile-peek cleanly'
    );
    const svgClasses = new Set();
    ctrl._svgNode = (tag, attrs) => {
      if (attrs && attrs.class) {
        String(attrs.class).split(/\s+/).forEach((c) => svgClasses.add(c));
      }
      return { tag, attrs, dataset: {}, appendChild() {}, setAttribute() {}, classList: { toggle() {}, contains: () => false } };
    };
    ctrl._rescaleSvgTypography = () => {};
    ctrl._renderMilestones(tang);
    assert(
      svgClasses.has('ev-halo-bg') &&
        svgClasses.has('ev-halo') &&
        svgClasses.has('ev-ring') &&
        svgClasses.has('ev-ring-2') &&
        svgClasses.has('ev-core'),
      `Milestone SVG pins must include double-halo and staggered pulse ring layers, got ${[...svgClasses].join(',')}`
    );
    ctrl._id = prevId;
    ctrl._isMobileViewport = prevIsMob;
    ctrl._positionMilestoneBalloon = prevPos;
    ctrl._updateScaleBar = prevScale;
    ctrl.closeGenealogyCard = prevCloseGen;
    ctrl.closeMilestoneBalloon = prevCloseBalloon;
    ctrl._highlightCurrentMilestone = prevHighlight;
    if (prevSyncSource) ctrl._syncMilestoneSource = prevSyncSource;
    else delete ctrl._syncMilestoneSource;
    ctrl._svgNode = prevSvgNode;
    if (prevRescale) ctrl._rescaleSvgTypography = prevRescale;
    else delete ctrl._rescaleSvgTypography;
    ctrl.mobileChronicleOpen = prevMob;
    ctrl.paneCollapsed = prevPane;
    ctrl.activeMilestone = null;
  }

  // Inline person links inside #milestone-balloon (ZH / ZH-TW / EN + nearest-stop resolution)
  {
    const prevLocale = ctrl.locale;
    const prevEn = ctrl.enLocale;
    ctrl.locale = 'zh';
    const dh = dynasties.find((d) => d.key === 'donghan');
    const m200 = dh.milestones.find((m) => m.year === 200);
    ctrl.openMilestoneBalloon(dh, m200);
    const guanduLinks = Array.from(
      ctrl.milestoneBalloon.innerHTML.matchAll(/class="ep-person" data-person-key="([^"]+)"[^>]*>([^<]+)<\/button>/g)
    ).map((x) => `${x[1]}:${x[2]}`);
    assert.deepStrictEqual(
      guanduLinks,
      ['caocao:曹操', 'yuanshao:袁绍', 'sunce:孙策', 'sunquan:孙权'],
      `Expected 4 inline person links on donghan:200 Guandu balloon, got ${JSON.stringify(guanduLinks)}`
    );

    // Adjacent title + name merges cleanly into one button (e.g. 汉高祖刘邦)
    const xh = dynasties.find((d) => d.key === 'xihan');
    const mn202 = xh.milestones.find((m) => m.year === -202);
    ctrl.openMilestoneBalloon(xh, mn202);
    assert(
      ctrl.milestoneBalloon.innerHTML.includes('data-person-key="liubang"') &&
        ctrl.milestoneBalloon.innerHTML.includes('>汉高祖刘邦</button>') &&
        ctrl.milestoneBalloon.innerHTML.includes('data-person-key="hanxin"') &&
        ctrl.milestoneBalloon.innerHTML.includes('data-person-key="xiangyu"'),
      `Expected merged 汉高祖刘邦 + 韩信 + 项羽 links on xihan:-202, got ${ctrl.milestoneBalloon.innerHTML}`
    );

    // Denied non-person aliases never trigger false positives
    const m17 = xh.milestones.find((m) => m.year === 17);
    ctrl.openMilestoneBalloon(xh, m17);
    assert(
      !ctrl.milestoneBalloon.innerHTML.includes('ep-person'),
      `xihan:17 ("新莽末年") must not falsely link 王莽, got ${ctrl.milestoneBalloon.innerHTML}`
    );
    const tangD = dynasties.find((d) => d.key === 'tang');
    const m763 = tangD.milestones.find((m) => m.year === 763);
    ctrl.openMilestoneBalloon(tangD, m763);
    assert(
      !ctrl.milestoneBalloon.innerHTML.includes('ep-person'),
      `tang:763 ("安史之乱平定") must not falsely link 安禄山, got ${ctrl.milestoneBalloon.innerHTML}`
    );
    const qinD = dynasties.find((d) => d.key === 'qin');
    const mn209 = qinD.milestones.find((m) => m.year === -209);
    ctrl.openMilestoneBalloon(qinD, mn209);
    assert(
      ctrl.milestoneBalloon.innerHTML.includes('>陈胜</button>吴广'),
      `qin:-209 must link only 陈胜 without swallowing 吴广, got ${ctrl.milestoneBalloon.innerHTML}`
    );

    // Clicking an inline person link opens that figure at the stop nearest the milestone year
    const prevOpenPerson = ctrl._openPerson;
    let openedArgs = null;
    ctrl._openPerson = (who, idx) => {
      openedArgs = { who, idx };
      return true;
    };
    const m208 = dh.milestones.find((m) => m.year === 208);
    ctrl.openMilestoneBalloon(dh, m208);
    assert(
      ctrl.milestoneBalloon.innerHTML.includes('class="ep-person" data-person-key="liubei"'),
      `Expected clickable .ep-person button for liubei on donghan:208, got ${ctrl.milestoneBalloon.innerHTML}`
    );
    let clickHandler = null;
    const mockBtn = {
      dataset: { personKey: 'liubei' },
      addEventListener(ev, fn) {
        if (ev === 'click') clickHandler = fn;
      },
    };
    ctrl._bindMilestonePills(
      {
        querySelector: () => null,
        querySelectorAll: (sel) => (sel === '.ep-person' ? [mockBtn] : []),
      },
      dh,
      m208,
      [],
      null,
      null
    );
    assert(typeof clickHandler === 'function', 'Expected _bindMilestonePills to bind click listener on .ep-person');
    clickHandler({ stopPropagation() {} });
    assert(
      openedArgs &&
        openedArgs.who === 'liubei' &&
        openedArgs.idx &&
        openedArgs.idx.nearYear === undefined &&
        openedArgs.idx.returnMilestone &&
        openedArgs.idx.returnMilestone.dynastyKey === 'donghan' &&
        openedArgs.idx.returnMilestone.year === 208,
      `Clicking liubei on donghan:208 must invoke _openPerson in overview mode (without nearYear) and returnMilestone, got ${JSON.stringify(openedArgs)}`
    );
    ctrl._openPerson = prevOpenPerson;

    // Verify openPersonChronicle({ returnMilestone }) lands in overview (-1) so bio stays visible and renders return pill
    const m208Idx = dh.milestones.indexOf(m208);
    {
      const prevIdSub = ctrl._id;
      const mockSub = { innerHTML: '' };
      let retClickHandler = null;
      const mockRetBtn = {
        addEventListener(ev, fn) {
          if (ev === 'click') retClickHandler = fn;
        },
      };
      ctrl._id = (id) => {
        if (id === 'genealogy-sub') return mockSub;
        if (id === 'act-return-milestone') return mockRetBtn;
        return prevIdSub.call(ctrl, id);
      };
      assert(
        ctrl.openPersonChronicle('liubei', {
          returnMilestone: { dynastyKey: 'donghan', year: 208, mIdx: m208Idx },
        }),
        'openPersonChronicle must accept { returnMilestone }'
      );
      assert(
        ctrl.activePerson && ctrl.activePersonEventIdx === -1,
        `Expected liubei { returnMilestone } to open in overview (-1), got idx=${ctrl.activePersonEventIdx}`
      );
      assert(
        mockSub.innerHTML.includes('id="act-return-milestone"') &&
          mockSub.innerHTML.includes('返回 208年'),
        `Expected #act-return-milestone pill in person card header, got ${mockSub.innerHTML}`
      );
      assert(typeof retClickHandler === 'function', 'Expected click listener on #act-return-milestone');
      // Clicking return restores the 208 milestone balloon and clears person mode
      retClickHandler({ stopPropagation() {} });
      assert(
        !ctrl.activePerson &&
          !ctrl._returnMilestoneState &&
          ctrl.year === 208 &&
          ctrl.activeMilestone &&
          ctrl.activeMilestone.milestone === m208 &&
          !ctrl.milestoneBalloon.classList.contains('is-hidden'),
        `Clicking #act-return-milestone must restore visible donghan:208 milestone, got year=${ctrl.year}, activePerson=${Boolean(ctrl.activePerson)}`
      );

      // Explicit { nearYear, returnMilestone } still resolves to the closest stop when requested
      assert(
        ctrl.openPersonChronicle('liubei', {
          nearYear: 208,
          returnMilestone: { dynastyKey: 'donghan', year: 208, mIdx: m208Idx },
        }),
        'openPersonChronicle must still accept explicit { nearYear, returnMilestone }'
      );
      assert(
        ctrl.activePerson &&
          ctrl.activePersonEventIdx >= 0 &&
          Math.abs(ctrl.activePerson.events[ctrl.activePersonEventIdx].year - 208) <= 2,
        `Expected explicit liubei { nearYear: 208 } to land on 208 stop, got idx=${ctrl.activePersonEventIdx} year=${ctrl.activePerson && ctrl.activePerson.events[ctrl.activePersonEventIdx] && ctrl.activePerson.events[ctrl.activePersonEventIdx].year}`
      );

      // Direct openPersonChronicle without returnMilestone must not show stale return pill;
      // closing it via closeGenealogyCard() (× / Esc) must restore the current year's auto milestone balloon
      mockSub.innerHTML = '';
      assert(ctrl.openPersonChronicle('sushi', -1), 'Expected direct openPersonChronicle(sushi) to succeed');
      assert(
        !mockSub.innerHTML.includes('act-return-milestone'),
        'Direct openPersonChronicle must not render stale #act-return-milestone pill'
      );
      ctrl.closeGenealogyCard();
      assert(
        ctrl.activeMilestone && !ctrl.milestoneBalloon.classList.contains('is-hidden'),
        'Closing person chronicle via closeGenealogyCard() must restore the current year milestone balloon'
      );
      ctrl._id = prevIdSub;
    }

    // Mobile peek text also renders inline .ep-person links (no extra pills)
    {
      const prevId2 = ctrl._id;
      const mockMobText = { innerHTML: '', textContent: '', setAttribute() {}, querySelectorAll: () => [] };
      const mockMobPills = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
      const mockMobPane = { classList: { add() {}, remove() {} } };
      ctrl._id = (id) => {
        if (id === 'chronicle-pane') return mockMobPane;
        if (id === 'mobile-peek-pills') return mockMobPills;
        if (id === 'mobile-peek-text') return mockMobText;
        return prevId2.call(ctrl, id);
      };
      ctrl._syncMobileChroniclePeek(dh, m208);
      assert(
        mockMobText.innerHTML.includes('class="ep-person" data-person-key="liubei"') &&
          !mockMobPills.innerHTML.includes('ep-person'),
        `Expected inline .ep-person inside #mobile-peek-text only (not pills), got text=${mockMobText.innerHTML}, pills=${mockMobPills.innerHTML}`
      );
      ctrl._id = prevId2;
    }

    // English locale inline person links (including Emperor short titles & possessives)
    ctrl.locale = 'en';
    ctrl.enLocale = enLocale;
    ctrl.openMilestoneBalloon(dh, m200);
    const enGuanduLinks = Array.from(
      ctrl.milestoneBalloon.innerHTML.matchAll(/class="ep-person" data-person-key="([^"]+)"[^>]*>([^<]+)<\/button>/g)
    ).map((x) => `${x[1]}:${x[2]}`);
    assert.deepStrictEqual(
      enGuanduLinks,
      ['caocao:Cao Cao', 'yuanshao:Yuan Shao', 'sunquan:Sun Quan', 'sunce:Sun Ce'],
      `Expected 4 EN inline person links on donghan:200, got ${JSON.stringify(enGuanduLinks)}`
    );
    const qingD = dynasties.find((d) => d.key === 'qing');
    const m1696 = qingD.milestones.find((m) => m.year === 1696);
    ctrl.openMilestoneBalloon(qingD, m1696);
    assert(
      ctrl.milestoneBalloon.innerHTML.includes('data-person-key="kangxi"') &&
        ctrl.milestoneBalloon.innerHTML.includes('>Emperor Kangxi</button>'),
      `Expected EN Emperor Kangxi link on qing:1696, got ${ctrl.milestoneBalloon.innerHTML}`
    );

    // Traditional Chinese (zh-tw) matches simplified source cleanly and renders Traditional text
    ctrl.locale = 'zh-tw';
    ctrl.openMilestoneBalloon(dh, m200);
    assert(
      ctrl.milestoneBalloon.innerHTML.includes('data-person-key="sunquan"') &&
        ctrl.milestoneBalloon.innerHTML.includes('data-person-key="yuanshao"'),
      `Expected zh-tw inline person links on donghan:200, got ${ctrl.milestoneBalloon.innerHTML}`
    );

    ctrl.locale = prevLocale;
    ctrl.enLocale = prevEn;
    ctrl.closeMilestoneBalloon();
  }

  // Interactive deep-link fractional & non-finite stop index guards (hydrated controller)
  {
    const prevYearBeforeStopTest = ctrl.year;
    const prevCameraBeforeStopTest = { ...ctrl.camera };
    try {
      assert(ctrl.openPersonChronicle('liubang', 1.9), 'openPersonChronicle(liubang, 1.9) must succeed');
      assert.strictEqual(
        ctrl.activePersonEventIdx,
        1,
        `openPersonChronicle(liubang, 1.9) must resolve to stop 1, got ${ctrl.activePersonEventIdx}`
      );
      assert.strictEqual(
        ctrl._clampYearToDynasty(
          ctrl.activePerson.events[ctrl.activePersonEventIdx].dynasty,
          ctrl.activePerson.events[ctrl.activePersonEventIdx].year
        ),
        integerStop.year,
        'openPersonChronicle(liubang, 1.9) must match integer stop year'
      );

      assert(ctrl.openPersonChronicle('liubang', Infinity), 'openPersonChronicle(liubang, Infinity) must succeed');
      assert.strictEqual(
        ctrl.activePersonEventIdx,
        -1,
        `openPersonChronicle(liubang, Infinity) must fall back to overview (-1), got ${ctrl.activePersonEventIdx}`
      );

      ctrl.selectPersonEvent(1.9, false);
      assert.strictEqual(ctrl.activePersonEventIdx, 1, 'selectPersonEvent(1.9) must truncate to stop 1');
      ctrl.selectPersonEvent(NaN, false);
      assert.strictEqual(ctrl.activePersonEventIdx, 1, 'selectPersonEvent(NaN) must be ignored');

      assert(ctrl.openJourneyAsPerson('zhangqian', 1.9), 'openJourneyAsPerson(zhangqian, 1.9) must succeed');
      const zqStop1Idx = ctrl.activePerson.events.findIndex((ev) => ev.journeyStopIdx === 1);
      assert.strictEqual(
        ctrl.activePersonEventIdx,
        zqStop1Idx >= 0 ? zqStop1Idx : 1,
        'openJourneyAsPerson(zhangqian, 1.9) must select journeyStopIdx 1'
      );
    } finally {
      ctrl.closeGenealogyCard({ skipMilestoneRestore: true });
      ctrl.jumpToYear(prevYearBeforeStopTest);
      ctrl.camera = prevCameraBeforeStopTest;
    }
  }

  ctx.stats.sweptYears = sweptYears;
  ctx.stats.totalJourneyStops = totalJourneyStops;
}

module.exports = { runApiSearchSuite };
