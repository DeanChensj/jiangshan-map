'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { applyHashesToIndexHtml, computeAssetHashes } = require('../sync_version');

async function runStoryPerfSuite(ctx) {
  ctx.ensureHydrated();
  const {
    ROOT,
    JS_DIR,
    FAST_MODE,
    sandbox,
    ControllerClass,
    ctrl,
    provinces,
    snapshots,
    snapKeys,
    bootSnapshots,
    dynasties,
    corridors,
    loreData,
    enLocale,
    indexHtml,
    cssSrc,
    appCode,
    zgDyn,
    qinDyn,
    xihanDyn,
    tangDyn,
    bsDyn,
    qingDyn,
    rocDyn,
    pointInShape,
    getCachedPersonEvents,
  } = ctx;
  const zgSnap = snapshots[ctrl._resolveSnapKey(zgDyn, -231)];
  const bsKey = ctrl._resolveSnapKey(bsDyn, 1100);
  const origLocale = ctrl.locale;
  try {
  // CUJ 41: Polity Base Anchor & _rescaleSvgTypography Polygon Containment Invariant
  if (!FAST_MODE) {
    for (const [sid, snap] of Object.entries(snapshots)) {
      for (const pol of snap.polities || []) {
        if (pol.anchor && pol.shape) {
          const pName = pol.title || pol.name;
          assert(
            sandbox.window.MercatorProjector.pointInShape(pol.anchor[0], pol.anchor[1], pol.shape),
            `Polity "${pName}" in snapshot "${sid}" has base anchor ${JSON.stringify(pol.anchor)} outside its own polygon`
          );
        }
      }
    }
  }
  {
    const proto = ControllerClass.prototype;
    const realProj = new sandbox.window.MercatorProjector(1000, 700, {
      west: 66,
      east: 142,
      south: 14,
      north: 55,
    });
    const makeCls = (initial = []) => {
      const s = new Set(initial);
      return {
        add: (...items) => items.forEach((x) => s.add(x)),
        remove: (...items) => items.forEach((x) => s.delete(x)),
        toggle: (x, f) => {
          const on = f === undefined ? !s.has(x) : Boolean(f);
          if (on) s.add(x);
          else s.delete(x);
          return on;
        },
        contains: (x) => s.has(x),
      };
    };
    const zgSnap = snapshots.s_zhanguo_a;
    const zgDyn = dynasties.find((d) => d.key === 'zhanguo');
    for (const camW of [740, 340]) {
      const sNodes = (zgDyn.settlements || []).map((st) => {
        const [sx, sy] = realProj.toScreen(st.coord[0], st.coord[1]);
        const isCap = st.tier === 1 || st.capital;
        const isPass = st.tier === 'pass' || st.pass;
        const isT2 = st.tier === 2;
        const cls = ['settlement-node'];
        if (isCap) cls.push('is-capital');
        if (isPass) cls.push('is-pass');
        if (isT2) cls.push('is-tier2');
        const attrs = { 'data-x': String(sx), 'data-y': String(sy) };
        const nameAttrs = {};
        const nameEl = {
          textContent: st.ancient,
          getAttribute: (k) => nameAttrs[k] || null,
          setAttribute: (k, v) => { nameAttrs[k] = String(v); },
        };
        return {
          classList: makeCls(cls),
          dataset: {
            align: st.align || 'r',
            explicitAlign: st.align ? '1' : '0',
            lng: String(st.coord[0]),
            lat: String(st.coord[1]),
          },
          getAttribute: (k) => attrs[k] || null,
          setAttribute: (k, v) => { attrs[k] = String(v); },
          querySelector: (sel) => (sel === '.city-name' ? nameEl : null),
        };
      });
      const pNodes = (zgSnap.polities || []).map((pol) => {
        const [px, py] = realProj.toScreen(pol.anchor[0], pol.anchor[1]);
        const cls = ['polity-caption'];
        if (pol.role === 'neighbor') cls.push('neighbor');
        else if (pol.role === 'vassal' || pol.role === 'protectorate') cls.push('vassal');
        const attrs = {
          'data-x': String(px),
          'data-y': String(py),
          'data-base-x': String(px),
          'data-base-y': String(py),
        };
        return {
          classList: makeCls(cls),
          textContent: pol.title || pol.name,
          dataset: { polityTitle: pol.title || pol.name, polityRole: pol.role || 'primary' },
          _polShape: pol.shape,
          getAttribute: (k) => attrs[k] || null,
          setAttribute: (k, v) => { attrs[k] = String(v); },
        };
      });
      const mockCtrl = {
        camera: { x: 395, y: 310, w: camW, h: camW * 0.7, zoom: 1000 / camW },
        projector: realProj,
        _estimateLocalTextWidth: proto._estimateLocalTextWidth,
        svg: {
          classList: makeCls(),
          querySelectorAll: (sel) => (sel === '.settlement-node' ? sNodes : []),
        },
        grpSettlements: { classList: makeCls(), querySelectorAll: () => [] },
        grpPrefectures: { classList: makeCls(), querySelectorAll: () => [] },
        grpCorridors: { classList: makeCls(), querySelectorAll: () => [] },
        grpMilestones: { classList: makeCls(), querySelectorAll: () => [] },
        grpPolities: {
          classList: makeCls(),
          querySelectorAll: (sel) => (sel === '.polity-caption' ? pNodes : []),
        },
        grpNeighbors: { querySelectorAll: () => [] },
        grpProvNames: { querySelectorAll: () => [] },
      };
      proto._rescaleSvgTypography.call(mockCtrl);
      assert(pNodes.length >= 15, `Expected >= 15 polity captions at -403 BCE, got ${pNodes.length}`);
      for (const pNode of pNodes) {
        if (pNode._polShape) {
          const px = parseFloat(pNode.getAttribute('data-x'));
          const py = parseFloat(pNode.getAttribute('data-y'));
          const [lngP, latP] = realProj.toGeo(px, py);
          assert(
            sandbox.window.MercatorProjector.pointInShape(lngP, latP, pNode._polShape),
            `Polity caption "${pNode.textContent}" at -403 BCE (camW=${camW}) jumped outside its territory polygon to [${lngP.toFixed(2)}, ${latP.toFixed(2)}]`
          );
        }
      }
    }
  }

  // CUJ 42: Mobile Layout, Single-Row Collapsed Chronicle Bar & iOS Search Input Auto-Zoom Prevention
  assert(
    !cssSrc.includes('grid-template-rows: 1fr 40px') &&
      cssSrc.includes('grid-template-rows: 1fr auto') &&
      cssSrc.includes('#workspace-body:not(.is-mobile-chronicle-open) #chronicle-pane .seat-row') &&
      cssSrc.includes('#workspace-body.is-mobile-chronicle-open #chronicle-pane #dynasty-seat') &&
      !appCode.includes('cap-hint-tag') &&
      !cssSrc.includes('.cap-hint-tag') &&
      cssSrc.includes('#inp-map-search,\n  #inp-year {\n    font-size: 16px;') &&
      cssSrc.includes('overscroll-behavior: contain;') &&
      cssSrc.includes('#atlas-shell.is-mobile-search-open') &&
      indexHtml.includes('id="act-clear-search"') &&
      appCode.includes('if (!this._isMobileViewport()) searchInp.focus();'),
    'css/style.css, index.html & js/app.js must use single-row collapsed mobile chronicle bar, omit removed .cap-hint-tag, prevent iOS Safari auto-zoom (#inp-map-search font-size: 16px), support mobile search containment/clear button, and avoid synchronous searchInp.focus() on mobile chip clicks'
  );

  // Legend cleanup: deduplicate redundant stage year spans and omit redundant .key-note prose
  assert.strictEqual(
    ctrl._stripLegendCaptionYear('战国初期（前403—前331年 · 三家分晋、田氏代齐与魏霸中原）'),
    '战国初期 · 三家分晋、田氏代齐与魏霸中原',
    'ZH parenthesized date span must collapse cleanly in legend heading'
  );
  assert.strictEqual(
    ctrl._stripLegendCaptionYear('Early Warring States (403–331 BCE: Partition of Jin, Tian Qi & Hegemony of Wei)'),
    'Early Warring States · Partition of Jin, Tian Qi & Hegemony of Wei',
    'EN parenthesized date span must collapse cleanly in legend heading'
  );
  assert.strictEqual(
    ctrl._stripLegendCaptionYear('679 — 686 · 裴行俭复四镇：碎叶代焉耆为四镇之一'),
    '裴行俭复四镇：碎叶代焉耆为四镇之一',
    'Leading numeric date span must strip cleanly in legend heading'
  );
  assert(
    !appCode.includes('key-note') && !cssSrc.includes('.key-note'),
    'Legend must not render or style redundant .key-note prose'
  );

  // CUJ 43: Wu Zhou (武周, 690–705) Interregnum Snapshots, Shendu Luoyang Capital & Polity Profile
  {
    const tangDyn = dynasties.find((d) => d.key === 'tang');
    assert.strictEqual(
      tangDyn.focusYear,
      741,
      'tang.focusYear must sit in Li-Tang High Tang (741) rather than inside Wu Zhou (690–704)'
    );
    assert.strictEqual(ctrl._resolveSnapKey(tangDyn, 669), 's_tang_a4');
    assert.strictEqual(ctrl._resolveSnapKey(tangDyn, 670), 's_tang_a4b');
    assert.strictEqual(ctrl._resolveSnapKey(tangDyn, 676), 's_tang_a6');
    assert.strictEqual(ctrl._resolveSnapKey(tangDyn, 679), 's_tang_a');
    assert.strictEqual(ctrl._resolveSnapKey(tangDyn, 685), 's_tang_a');
    assert.strictEqual(ctrl._resolveSnapKey(tangDyn, 689), 's_tang_a7');
    assert.strictEqual(ctrl._resolveSnapKey(tangDyn, 690), 's_tang_wz0');
    assert.strictEqual(ctrl._resolveSnapKey(tangDyn, 692), 's_tang_wz1');
    assert.strictEqual(ctrl._resolveSnapKey(tangDyn, 697), 's_tang_wz1');
    assert.strictEqual(ctrl._resolveSnapKey(tangDyn, 700), 's_tang_wz1b');
    assert.strictEqual(ctrl._resolveSnapKey(tangDyn, 702), 's_tang_wz2');
    assert.strictEqual(ctrl._resolveSnapKey(tangDyn, 704), 's_tang_wz2');
    assert.strictEqual(ctrl._resolveSnapKey(tangDyn, 705), 's_tang_a5z');
    assert.strictEqual(ctrl._resolveSnapKey(tangDyn, 713), 's_tang_a5y');
    assert.strictEqual(ctrl._resolveSnapKey(tangDyn, 738), 's_tang_a5');

    for (const sk of ['s_tang_wz0', 's_tang_wz1', 's_tang_wz2']) {
      const wzMain = snapshots[sk].polities.find((p) => p.role === 'main');
      assert(
        wzMain && wzMain.title === '武周' && wzMain.tint === '#9b3b4a',
        `${sk} main polity must be 武周 (#9b3b4a), got ${JSON.stringify(wzMain && { title: wzMain.title, tint: wzMain.tint })}`
      );
      for (const prot of snapshots[sk].polities.filter((p) => p.role === 'protectorate')) {
        assert.strictEqual(
          prot.tint,
          '#9b3b4a',
          `${sk} protectorate "${prot.title}" must use Wu Zhou tint #9b3b4a`
        );
      }
    }
    assert(
      snapshots.s_tang_wz2.polities.some((p) => p.title === '北庭都护府'),
      's_tang_wz2 (702–705) must include 北庭都护府 established by Wu Zetian in 702 CE'
    );

    const changAnItem = tangDyn.settlements.find((s) => s.ancient === '长安');
    const luoyangItem = tangDyn.settlements.find((s) => s.modern === '洛阳');
    assert.strictEqual(ctrl._isSettlementCapital(changAnItem, 689), true);
    assert.strictEqual(ctrl._isSettlementCapital(changAnItem, 695), false);
    assert.strictEqual(ctrl._isSettlementCapital(changAnItem, 705), true);
    assert.strictEqual(ctrl._isSettlementCapital(luoyangItem, 689), false);
    assert.strictEqual(ctrl._isSettlementCapital(luoyangItem, 690), true);
    assert.strictEqual(ctrl._isSettlementCapital(luoyangItem, 704), true);
    assert.strictEqual(ctrl._isSettlementCapital(luoyangItem, 705), false);
    assert.strictEqual(ctrl._settlementAncient(luoyangItem, 689), '东都洛阳');
    assert.strictEqual(ctrl._settlementAncient(luoyangItem, 695), '神都洛阳');
    assert.strictEqual(ctrl._settlementAncient(luoyangItem, 705), '东都洛阳');
    // 龟兹 is not the Anxi seat while the Four Garrisons are lost (670–679, 686–692); the seat is
    // labelled at 西州 only for 670–679 (whether it moved there again in 686 is disputed).
    const anxiSeat = tangDyn.settlements.find((s) => s.ancient === '安西都护府');
    const xizhouItem = tangDyn.settlements.find((s) => s.ancient === '西州');
    const beitingSeat = tangDyn.settlements.find((s) => s.ancient === '北庭都护府');
    for (const [yr, kucha, xizhou] of [[650, '龟兹', '西州（安西都护府）'], [669, '安西都护府', '西州'], [673, '龟兹', '西州（安西都护府）'], [681, '安西都护府', '西州'], [688, '龟兹', '西州'], [692, '安西都护府', '西州']]) {
      assert.strictEqual(ctrl._settlementAncient(anxiSeat, yr), kucha);
      assert.strictEqual(ctrl._settlementAncient(xizhouItem, yr), xizhou);
    }
    assert.strictEqual(ctrl._settlementAncient(beitingSeat, 669), '庭州');
    assert.strictEqual(ctrl._settlementAncient(beitingSeat, 705), '北庭都护府');

    // Tang Fuzhou / Quanzhou name migration (711 CE): early Tang 泉州 sits at modern Fuzhou until 711
    const fuzhouTang = tangDyn.settlements.find((s) => s.ancient === '福州');
    const quanzhouTang = tangDyn.settlements.find((s) => s.ancient === '泉州');
    assert.strictEqual(ctrl._settlementAncient(fuzhouTang, 650), '泉州');
    assert.strictEqual(ctrl._settlementAncient(fuzhouTang, 705), '泉州');
    assert.strictEqual(ctrl._settlementAncient(fuzhouTang, 715), '闽州');
    assert.strictEqual(ctrl._settlementAncient(fuzhouTang, 741), '福州');
    assert.strictEqual(quanzhouTang.appear, 699);
    assert.strictEqual(ctrl._settlementAncient(quanzhouTang, 705), '武荣州');
    assert.strictEqual(ctrl._settlementAncient(quanzhouTang, 715), '泉州');
    assert.strictEqual(ctrl._settlementAncient(quanzhouTang, 741), '泉州');

    // Northern Song Taiyuan: destroyed 979, rebuilt at Tangmingzhen 982 (并州 -> 太原府 in 1059)
    const beisongDyn = ctrl.dynasties.find((d) => d.key === 'beisong');
    const tyOld = beisongDyn.settlements.find((s) => s.ancient === '太原');
    const tyNew = beisongDyn.settlements.find((s) => s.ancient === '太原府');
    assert(tyOld && tyOld.vanish === 979, 'beisong: old 太原 must vanish in 979');
    assert(tyNew && tyNew.appear === 982, 'beisong: rebuilt 太原府 must appear in 982');
    assert.strictEqual(ctrl._settlementAncient(tyNew, 1000), '并州');
    assert.strictEqual(ctrl._settlementAncient(tyNew, 1100), '太原府');

    // Yecheng (Linzhang) through Northern & Southern Dynasties -> Xiangzhou (Anyang) in Sui (580 CE)
    for (const dk of ['donghan', 'sanguo', 'xijin', 'dongjin', 'nanbei']) {
      const d = ctrl.dynasties.find((x) => x.key === dk);
      const ye = d.settlements.find((s) => s.ancient === '邺' || s.ancient === '邺城');
      assert(ye && ye.modern === '邯郸·临漳' && ye.coord[0] === 114.351 && ye.coord[1] === 36.321, `${dk}: 邺/邺城 must sit at Linzhang [114.351,36.321]`);
    }
    const suiDyn = ctrl.dynasties.find((d) => d.key === 'sui');
    const suiXiang = suiDyn.settlements.find((s) => s.ancient === '相州');
    assert(suiXiang && suiXiang.modern === '安阳' && suiXiang.coord[0] === 114.391 && suiXiang.coord[1] === 36.101, 'sui: 相州 must sit at Anyang [114.391,36.101]');

    ctrl.locale = 'zh';
    const wzInspZh = ctrl.inspect({ year: 695, place: '洛阳' });
    assert.strictEqual(wzInspZh.polity, '武周');
    assert.strictEqual(wzInspZh.resolvedName, '神都洛阳');
    assert.strictEqual(wzInspZh.nearestCity && wzInspZh.nearestCity.ancient, '神都洛阳');
    assert.strictEqual(Boolean(wzInspZh.nearestCity && wzInspZh.nearestCity.isCapital), true);
    const revInspZh = ctrl.inspect({ year: 705, place: '洛阳' });
    assert.strictEqual(revInspZh.polity, '唐');
    assert.strictEqual(revInspZh.resolvedName, '东都洛阳');
    // 江宁 and 天京 share one site: the nearest city is the one on the map that year.
    const tianjingInsp = ctrl.inspect({ year: 1860, lng: 118.801, lat: 32.061 });
    assert.strictEqual(tianjingInsp.nearestCity && tianjingInsp.nearestCity.ancient, '天京');
    assert.strictEqual(Boolean(tianjingInsp.nearestCity && tianjingInsp.nearestCity.isCapital), true);
    assert.strictEqual(ctrl.inspect({ year: 1870, lng: 118.801, lat: 32.061 }).nearestCity.ancient, '江宁');

    ctrl.locale = 'en';
    assert.strictEqual(ctrl.formatEraLabel(695, tangDyn), 'Wu Zhou · Wu Zetian');
    assert.strictEqual(ctrl.formatEraLabel(705, tangDyn), 'Tang · Emp. Zhongzong');
    assert.strictEqual(
      ctrl.formatEraLabel(15, dynasties.find((d) => d.key === 'xihan')),
      'Xin · Wang Mang'
    );
    const wzInspEn = ctrl.inspect({ year: 695, place: 'Shendu Luoyang' });
    assert.strictEqual(wzInspEn.polity, 'Wu Zhou');
    assert.strictEqual(wzInspEn.resolvedName, 'Shendu Luoyang');
    assert(
      !/[\u4e00-\u9fff]/.test(JSON.stringify(wzInspEn)),
      `English inspect(695, Shendu Luoyang) leaked CJK: ${JSON.stringify(wzInspEn)}`
    );

    const wzHitsZh = ctrl._queryQuickSearch('武周');
    assert(
      wzHitsZh.length > 0 && wzHitsZh[0].kind === 'polity' && wzHitsZh[0].polityKey === 'wuzhou',
      `Quick search for "武周" must rank curated polity wuzhou #1, got ${JSON.stringify(wzHitsZh[0])}`
    );
    const wzHitsEn = ctrl._queryQuickSearch('Wu Zhou');
    assert(
      wzHitsEn.length > 0 && wzHitsEn[0].kind === 'polity' && wzHitsEn[0].polityKey === 'wuzhou',
      `Quick search for "Wu Zhou" must rank curated polity wuzhou #1, got ${JSON.stringify(wzHitsEn[0])}`
    );
    const wzResolved = ctrl._resolvePolity('武周', 695);
    assert(
      wzResolved && wzResolved.curated && wzResolved.key === 'wuzhou' && wzResolved.from === 690 && wzResolved.matchTo === 704,
      `_resolvePolity("武周", 695) must resolve curated wuzhou profile (690–704), got ${JSON.stringify(wzResolved)}`
    );
    const wzStages = ctrl._polityStages(wzResolved);
    assert(
      wzStages.length === 2 && wzStages[0].from === 690 && wzStages[0].to === 701 && wzStages[1].from === 702 && wzStages[1].to === 704,
      `Wu Zhou polity stages must be [690–701, 702–704], got ${JSON.stringify(wzStages)}`
    );
    ctrl.locale = 'zh';
  }

  // Deep links (?year=383): <head> avoids preloading the 786 KB monolithic bundle (per-dynasty
  // chunks load on demand), and pending snapshots hide borders and the key until rendered.
  {
    assert(
      !/link\.href = 'js\/atlas_snapshots\.js/.test(indexHtml) &&
        indexHtml.indexOf('deeplink-boot') < indexHtml.indexOf('css/style.css'),
      'index.html must mark deeplink-boot before the stylesheet without preloading monolithic atlas_snapshots.js'
    );
    const flags = () => {
      const set = new Set();
      return { add: (c) => set.add(c), remove: (c) => set.delete(c), contains: (c) => set.has(c) };
    };
    const saved = { svg: ctrl.svg, mapKey: ctrl.mapKey, snapshots: ctrl.snapshots };
    try {
      ctrl.svg = { classList: flags() };
      ctrl.mapKey = { classList: flags() };
      ctrl.snapshots = { s_loaded: {} };
      ctrl._markAwaitingSnapshot('s_loaded');
      assert(!ctrl.svg.classList.contains('is-awaiting-snapshot'), 'a loaded snapshot hides nothing');
      ctrl._markAwaitingSnapshot('s_pending');
      assert(
        ctrl.svg.classList.contains('is-awaiting-snapshot') && ctrl.mapKey.classList.contains('is-awaiting-snapshot'),
        'a pending snapshot hides the borders and the key until it is rendered'
      );
    } finally {
      ctrl.svg = saved.svg;
      ctrl.mapKey = saved.mapKey;
      ctrl.snapshots = saved.snapshots;
    }
  }

  // Deep links fetch the borders before the relief image, the terrain tiles and the lore bundles.
  {
    assert(
      indexHtml.includes('<image id="terrain-relief-img" data-href="assets/terrain_relief.webp"') &&
        !/<image id="terrain-relief-img"[^>]*\shref=/.test(indexHtml) &&
        indexHtml.indexOf("relief.href = 'assets/terrain_relief.webp'") > 0 &&
        indexHtml.indexOf("relief.href = 'assets/terrain_relief.webp'") < indexHtml.indexOf('css/style.css'),
      'index.html: #terrain-relief-img takes its href from data-href (deep links wait for the borders); other pages preload it from <head>'
    );
    const flags = () => {
      const set = new Set();
      return { add: (c) => set.add(c), remove: (c) => set.delete(c), contains: (c) => set.has(c) };
    };
    const saved = {
      svg: ctrl.svg,
      held: ctrl._deferredLoadsHeld,
      released: ctrl._deferredLoadsReleased,
      setTimeout: sandbox.setTimeout,
      document: sandbox.document,
    };
    const timers = [];
    try {
      sandbox.setTimeout = (fn, ms) => timers.push(ms);
      sandbox.document = undefined;
      ctrl._deferredLoadsHeld = false;
      ctrl._deferredLoadsReleased = false;
      ctrl.svg = { classList: flags() };
      ctrl._holdDeferredLoads();
      assert(!ctrl._deferredLoadsHeld && timers.length === 0, 'nothing is held back when the borders are already drawn');
      ctrl.svg.classList.add('is-awaiting-snapshot');
      ctrl._holdDeferredLoads();
      assert(
        ctrl._deferredLoadsHeld === true &&
          ctrl.svg.classList.contains('is-terrain-pending') &&
          ctrl._terrainReady() === false &&
          timers.length === 1 &&
          timers[0] === 6000,
        'awaited borders hold back the relief and terrain tiles, with a 6 s fallback release'
      );
      ctrl._releaseDeferredLoads();
      assert(
        ctrl._deferredLoadsHeld === false && ctrl._deferredLoadsReleased === true,
        'the hold is released once'
      );
    } finally {
      ctrl.svg = saved.svg;
      ctrl._deferredLoadsHeld = saved.held;
      ctrl._deferredLoadsReleased = saved.released;
      sandbox.setTimeout = saved.setTimeout;
      sandbox.document = saved.document;
    }
  }

  // CUJ 45: High-resolution terrain tiles — reset view stays on the base relief, Data Saver is
  // respected, every indexed tile exists, and the base relief shares the tiles' projection.
  {
    assert(
      indexHtml.includes('<g id="terrain-relief-layer">') &&
        indexHtml.includes('<g id="grp-terrain-tiles"></g>') &&
        indexHtml.includes('<g id="grp-paleo-sea"></g>') &&
        cssSrc.includes('#terrain-relief-layer {\n  opacity: 0.62;') &&
        cssSrc.includes('.paleo-sea {\n  fill: #e6dfd1;'),
      'index.html must wrap #terrain-relief-img, #grp-terrain-tiles, and #grp-paleo-sea in #terrain-relief-layer so .paleo-sea (#e6dfd1) composites seamlessly with open water'
    );
    const terrainIdx = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'terrain', 'index.json'), 'utf8'));
    assert(
      terrainIdx.tileSize === 512 && Object.keys(terrainIdx.levels).length > 0,
      'assets/terrain/index.json must declare 512 px tiles and at least one level'
    );
    for (const [z, list] of Object.entries(terrainIdx.levels)) {
      for (const xy of list) {
        const [x, y] = xy.split('_');
        assert(
          fs.existsSync(path.join(ROOT, 'assets', 'terrain', z, x, `${y}.webp`)),
          `assets/terrain/index.json lists ${z}/${x}/${y}.webp but the file is missing`
        );
      }
    }
    const buildPy = fs.readFileSync(path.join(ROOT, 'scripts', 'build_terrain_tiles.py'), 'utf8');
    assert(
      buildPy.includes('PROJ_W, PROJ_H, WEST, EAST, SOUTH, NORTH = 1000, 700, 66, 142, 14, 55') &&
        buildPy.includes('BASE_RECT = (-80, -40, 1160, 780)') &&
        indexHtml.includes('x="-80" y="-40" width="1160" height="780"') &&
        appCode.includes('new MercatorProjector(1000, 700, {\n        west: 66,\n        east: 142,\n        south: 14,\n        north: 55,'),
      'scripts/build_terrain_tiles.py base-relief constants must mirror the app projector and the #terrain-relief-img rect'
    );
    const proto = ControllerClass.prototype;
    const tCtrl = {
      projector: new sandbox.window.MercatorProjector(1000, 700, { west: 66, east: 142, south: 14, north: 55 }),
      _terrainTileSize: terrainIdx.tileSize,
      _terrainIndex: new Map(Object.entries(terrainIdx.levels).map(([z, l]) => [Number(z), new Set(l)])),
      _getDefaultCamera: () => ({ x: 350, y: 215, w: 500, h: 420, zoom: 2 }),
      _isMobileViewport: () => false,
    };
    // Camera width in SVG units on a ~1400 CSS px wide map.
    const level = (w) => proto._terrainTileLevel.call(tCtrl, { w }, 1400 / w, 'free');
    assert.strictEqual(level(500), null, 'The default (reset) camera must stay on the base relief without loading tiles');
    const zDeep = level(125);
    assert(zDeep !== null && tCtrl._terrainIndex.has(zDeep), `Max zoom must select an indexed tile level, got ${zDeep}`);
    assert(level(300) !== null && level(300) <= zDeep, 'Zooming in must never select a coarser tile level');
    const origNav = sandbox.navigator;
    sandbox.navigator = { connection: { saveData: true } };
    assert.strictEqual(level(125), null, 'Data Saver must skip terrain tiles');
    sandbox.navigator = { connection: { effectiveType: 'slow-2g' } };
    assert.strictEqual(level(125), null, 'Slow 2G links must skip terrain tiles');
    sandbox.navigator = origNav;

    // Viewports using the 1 px/unit mobile preview must hand off to z5/z6 tiles immediately in
    // the mid-zoom band (cam.w=250 on a 390 px screen -> 1.56 px/unit <= 1.70), while the
    // unzoomed default view skips even fetching assets/terrain/index.json.
    const mobCtrl = {
      ...tCtrl,
      _getDefaultCamera: () => ({ x: 430, y: 225, w: 340, h: 420, zoom: 1000 / 340 }),
      _isMobileViewport: () => true,
      _usingMobileRelief: false,
    };
    assert.strictEqual(
      proto._terrainTileLevel.call(mobCtrl, { w: 250 }, 390 / 250, 'free'),
      null,
      '2 px/unit HD base needs no tiles at 1.56 px/unit'
    );
    mobCtrl._usingMobileRelief = true;
    const zMobMid = proto._terrainTileLevel.call(mobCtrl, { w: 250 }, 390 / 250, 'free');
    assert(
      zMobMid !== null && mobCtrl._terrainIndex.has(zMobMid),
      `1 px/unit mobile preview must hand off to tiles immediately at cam.w=250 (got ${zMobMid})`
    );
    let idxLoads = 0;
    const lazyIdxCtrl = {
      terrainTileLayer: {},
      terrainMode: true,
      camera: { x: 430, y: 225, w: 340, h: 420 },
      _terrainIndex: null,
      _terrainReady: () => true,
      _getDefaultCamera: () => ({ x: 430, y: 225, w: 340, h: 420, zoom: 1000 / 340 }),
      _loadTerrainIndex: () => {
        idxLoads++;
        return Promise.resolve(null);
      },
    };
    proto._updateTerrainTiles.call(lazyIdxCtrl);
    assert.strictEqual(
      idxLoads,
      0,
      '_updateTerrainTiles must not fetch assets/terrain/index.json at unzoomed default camera'
    );
    lazyIdxCtrl.camera.w = 250;
    proto._updateTerrainTiles.call(lazyIdxCtrl);
    assert.strictEqual(
      idxLoads,
      1,
      '_updateTerrainTiles must fetch assets/terrain/index.json once zoomed past 0.8 * defaultW'
    );
    const ldJsonPos = indexHtml.indexOf('application/ld+json');
    const trackPos = indexHtml.indexOf('js/atlas_track.js');
    const bootScriptTags = [
      'js/china_geo_data.js',
      'js/atlas_boot.js',
      'js/map_data.js',
      'js/lore_core.js',
      'js/app.js',
      'js/atlas_search.js',
    ];
    for (const relPath of bootScriptTags) {
      const m = indexHtml.match(
        new RegExp(`<script\\b([^>]*?)\\bsrc="${relPath.replace('.', '\\.')}"([^>]*)><\\/script>`)
      );
      assert(
        m && /\bdefer\b/i.test(`${m[1]} ${m[2]}`) && m.index > 0 && m.index < ldJsonPos && m.index < trackPos,
        `Boot script ${relPath} must be discovered in <head> via <script defer> before JSON-LD and atlas_track.js`
      );
    }
    const stampedIndexHtml = applyHashesToIndexHtml(indexHtml, computeAssetHashes(ROOT));
    assert(
      !/<script\b[^>]*\bsrc="js\/atlas_api\.js(?:\?v=[^"]*)?"[^>]*><\/script>/.test(indexHtml) &&
        /\[?&\]\(\?:place\|lng\|hover\|route\)=/.test(indexHtml) &&
        indexHtml.includes("'js/atlas_api.js'") &&
        stampedIndexHtml.includes('data-v-api="') &&
        stampedIndexHtml.includes("'js/atlas_api.js?v="),
      'index.html must lazy-load js/atlas_api.js via deploy-stamped data-v-api and preload it only for place/lng/hover/route deep links'
    );
    // _ensureSearchIndex must reuse precomputed p.evCount instead of sweeping _collectPersonEvents x144
    const savedSearchIdx = ctrl.searchIndex;
    const savedCollect = ctrl._collectPersonEvents;
    let collectCalls = 0;
    ctrl._collectPersonEvents = function (...args) {
      collectCalls++;
      return savedCollect.apply(this, args);
    };
    try {
      ctrl.searchIndex = null;
      const rebuilt = ctrl._ensureSearchIndex();
      assert(
        Array.isArray(rebuilt) && rebuilt.length > 5000 && collectCalls === 0,
        `_ensureSearchIndex must reuse precomputed p.evCount with 0 _collectPersonEvents calls (got ${collectCalls})`
      );
    } finally {
      ctrl._collectPersonEvents = savedCollect;
      ctrl.searchIndex = savedSearchIdx;
    }
  }

  // CUJ 44: Strict Zero-Side-Effect Pan/Scrub/Hover Performance Invariants (Issue #196)
  assert(
    cssSrc.includes('mix-blend-mode: multiply') &&
      cssSrc.includes('backdrop-filter:') &&
      cssSrc.includes('#atlas-svg.is-scrubbing *') &&
      cssSrc.includes('#atlas-svg.is-scrubbing .cap-breath-ring'),
    'css/style.css must preserve all resting visual styles (multiply blend + backdrop-filter) while suppressing infinite SVG animations/transitions during is-scrubbing'
  );
  {
    const proto = ControllerClass.prototype;
    const testProj = new sandbox.window.MercatorProjector(1000, 700, {
      west: 66,
      east: 142,
      south: 14,
      north: 55,
    });
    const makeCls = () => {
      const s = new Set();
      return {
        add: (...c) => c.forEach((x) => s.add(x)),
        remove: (...c) => c.forEach((x) => s.delete(x)),
        contains: (c) => s.has(c),
        toggle: (c, f) => {
          const on = f === undefined ? !s.has(c) : Boolean(f);
          if (on) s.add(c);
          else s.delete(c);
          return on;
        },
      };
    };

    // Hover cards are measured, centred above the pointer with one 16 px gap
    // for every pointer type, flip 56 px below near the top edge, and stay
    // inside the map. Placement must not read computed styles on hover.
    const frameRect = { left: 100, top: 50, width: 800, height: 600 };
    let tipSize = { width: 240, height: 70 };
    const priorComputedStyle = sandbox.window.getComputedStyle;
    sandbox.window.getComputedStyle = () => {
      throw new Error('Hover placement must not read computed styles');
    };
    const hoverCtrl = Object.assign(Object.create(proto), {
      locale: 'zh',
      _id: () => ({ getBoundingClientRect: () => frameRect }),
      hoverTip: {
        innerHTML: '', style: {}, classList: makeCls(),
        querySelector: () => null,
        getBoundingClientRect: () => tipSize,
      },
    });
    for (const pointerType of ['mouse', 'touch']) for (const [x, y, width, height] of [
      [400, 300, 240, 70], [400, 12, 240, 70], [400, 100, 240, 70],
      [12, 12, 240, 70], [788, 12, 240, 70],
      [12, 588, 240, 70], [788, 588, 240, 70], [700, 300, 300, 160],
    ]) {
      tipSize = { width, height };
      hoverCtrl._showHoverTip({
        clientX: x + frameRect.left, clientY: y + frameRect.top, pointerType, target: {},
      }, '<b>开封府</b>');
      const left = parseFloat(hoverCtrl.hoverTip.style.left);
      const top = parseFloat(hoverCtrl.hoverTip.style.top);
      assert(left >= 8 && top >= 8 && left + width <= 792 && top + height <= 592,
        'Wrapped hover cards must fit inside the map');
      if (x - width * 0.5 >= 8 && x + width * 0.5 <= 792) {
        assert(Math.abs(left + width * 0.5 - x) < 1e-7,
          'Hover cards must center over their hovered point when there is room');
      }
      if (y - 16 - height >= 8) {
        assert(Math.abs(top + height - (y - 16)) < 1e-7,
          `${pointerType} hover cards must sit 16 px above the pointer`);
      } else {
        assert.strictEqual(top, y + 56, `${pointerType} hover cards must flip 56 px below the pointer near the top edge`);
      }
    }
    // City labels can move above, beside or below the dot as zoom changes.
    // A high label must remain readable; near the top, keep the fallback.
    tipSize = { width: 240, height: 70 };
    for (const [placement, y, labelTop] of [
      ['above', 300, 260], ['beside', 300, 294], ['below', 300, 320],
      ['near the top edge', 100, 12],
    ]) {
      const nameEl = { getBoundingClientRect: () => ({ top: frameRect.top + labelTop }) };
      hoverCtrl._showHoverTip({ clientX: 400 + frameRect.left, clientY: y + frameRect.top }, '<b>开封府</b>', nameEl);
      const top = parseFloat(hoverCtrl.hoverTip.style.top);
      const anchorTop = Math.min(y, labelTop);
      if (anchorTop - 16 - tipSize.height >= 8) {
        assert(top + tipSize.height <= labelTop - 16,
          `Tooltip must stay at least 16 px above a city name ${placement}`);
        assert(Math.abs(top + tipSize.height - (anchorTop - 16)) < 1e-7,
          `City name ${placement} must use the higher anchor`);
      } else {
        assert.strictEqual(top, y + 56, 'High city names must fall back 56 px below the pointer');
      }
    }
    if (priorComputedStyle === undefined) delete sandbox.window.getComputedStyle;
    else sandbox.window.getComputedStyle = priorComputedStyle;

    // 44a. Pure camera pan commits exact viewBox (no stage CSS transform checkerboarding) and suppresses infinite pulse animations via is-camera-moving
    let viewBoxWrites = 0;
    let committedVb = '';
    const hoveredMockPref = { classList: makeCls() };
    hoveredMockPref.classList.add('is-hovered');
    const panCtrl = Object.assign(Object.create(proto), {
      camera: { x: 100, y: 80, w: 600, h: 420, zoom: 1000 / 600 },
      projector: testProj,
      svg: {
        classList: makeCls(),
        setAttribute: (k, v) => {
          if (k === 'viewBox') {
            viewBoxWrites++;
            committedVb = v;
          }
        },
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 1200, height: 840 }),
        querySelectorAll: () => [],
      },
      _stageWrap: { style: { transform: '' } },
      hoverTip: { classList: makeCls() },
      grpSettlements: { classList: makeCls(), querySelectorAll: () => [] },
      grpPrefectures: { classList: makeCls(), querySelectorAll: () => [] },
      grpPolities: { classList: makeCls(), querySelectorAll: () => [] },
      grpCorridors: { classList: makeCls(), querySelectorAll: () => [] },
      grpMilestones: { classList: makeCls(), querySelectorAll: () => [] },
      grpRivers: { classList: makeCls(), querySelectorAll: () => [] },
      grpProvNames: { classList: makeCls(), querySelectorAll: () => [] },
      grpNeighbors: { classList: makeCls(), querySelectorAll: () => [] },
      grpJourney: { querySelectorAll: () => [] },
      _id: () => null,
      _camRaf: null,
      _cameraSettleTimer: null,
      _cameraViewportRect: null,
      _lastCameraViewBox: null,
      _baseViewBoxCam: null,
      _hoveredPrefEl: hoveredMockPref,
      _hoverRaf: null,
      _pendingHoverEvent: null,
      _typoDirty: true,
      _lastTypographyWidth: undefined,
    });
    panCtrl._applyCamera(true);
    assert(viewBoxWrites === 1 && panCtrl._stageWrap.style.transform === '', 'Initial _applyCamera(true) must commit baseline viewBox directly');
    panCtrl.dragState = { rect: { left: 0, top: 0, width: 1200, height: 840 } };
    for (let step = 1; step <= 5; step++) {
      panCtrl.camera.x = 100 + step * 3;
      panCtrl.camera.y = 80 + step * 2;
      panCtrl._applyCamera(false);
    }
    assert(
      viewBoxWrites === 6 &&
        committedVb === '115.0 90.0 600.0 420.0' &&
        panCtrl._stageWrap.style.transform === '' &&
        panCtrl.svg.classList.contains('is-camera-moving') &&
        panCtrl._cameraSettleTimer !== null &&
        !hoveredMockPref.classList.contains('is-hovered'),
      `Expected pure pan frames to update exact viewBox without CSS translate3d while adding is-camera-moving and clearing hovered prefecture (writes=${viewBoxWrites}, vb="${committedVb}", transform="${panCtrl._stageWrap.style.transform}")`
    );
    clearTimeout(panCtrl._cameraSettleTimer);
    panCtrl.dragState = null;
    panCtrl._finishCameraMotion();
    assert(
      !panCtrl.svg.classList.contains('is-camera-moving'),
      'Expected _finishCameraMotion to remove is-camera-moving after pan settles'
    );

    // 44b. Lazy secondary prefecture deferral when hidden + DOM reuse across intra-dynasty phases when visible
    let prefPathCreates = 0;
    const makeEl = (tag) => {
      const el = {
        tagName: tag,
        attrs: {},
        dataset: {},
        style: {},
        children: [],
        parentNode: null,
        classList: makeCls(),
        textContent: '',
        get firstChild() {
          return this.children[0] || null;
        },
        setAttribute(k, v) {
          this.attrs[k] = String(v);
          if (k === 'class') {
            const parts = String(v).split(/\s+/).filter(Boolean);
            parts.forEach((c) => this.classList.add(c));
            if (parts.includes('prefecture-shape')) prefPathCreates++;
          }
        },
        getAttribute(k) {
          return this.attrs[k];
        },
        appendChild(ch) {
          if (ch.parentNode && Array.isArray(ch.parentNode.children)) {
            const idx = ch.parentNode.children.indexOf(ch);
            if (idx >= 0) ch.parentNode.children.splice(idx, 1);
          }
          ch.parentNode = this;
          this.children.push(ch);
          return ch;
        },
        querySelectorAll(sel) {
          const out = [];
          const want = sel.replace(/^\./, '');
          const walk = (n) => {
            for (const c of n.children || []) {
              if (c.classList && c.classList.contains(want)) out.push(c);
              walk(c);
            }
          };
          walk(this);
          return out;
        },
      };
      Object.defineProperty(el, 'innerHTML', {
        get: () => '',
        set: () => {
          for (const c of el.children) c.parentNode = null;
          el.children = [];
        },
      });
      return el;
    };
    const grpPol = makeEl('g');
    const grpPref = makeEl('g');
    grpPref.classList.add('is-hidden');
    const lazyCtrl = Object.assign(Object.create(proto), {
      locale: 'zh',
      enLocale: { terms: {}, dynasties: {} },
      projector: testProj,
      grpPolities: grpPol,
      grpPrefectures: grpPref,
      _svgNode(tag, attrs, parent) {
        const n = makeEl(tag);
        for (const [k, v] of Object.entries(attrs || {})) n.setAttribute(k, v);
        if (parent) parent.appendChild(n);
        return n;
      },
      _setPolityFocus: () => {},
      _renderLegendBox: () => {},
      _syncTracedPrefecture: () => {},
      _rescaleSvgTypography: () => {},
    });
    const tangDyn = dynasties.find((d) => d.key === 'tang') || dynasties[0];
    const tangPhases = (tangDyn.phases || []).map((ph) => snapshots[ph.snap]).filter(Boolean);
    const tangSnap0 = tangPhases[0] || snapshots[tangDyn.snapshot] || snapshots[snapKeys[0]];
    const tangSnap1 =
      tangPhases.find((s) => s !== tangSnap0 && s.prefectures === tangSnap0.prefectures) || tangSnap0;
    lazyCtrl._renderPolitiesAndPrefectures(tangDyn, tangSnap0);
    assert(
      grpPref.children.length === 0 && lazyCtrl._deferredPrefectureSnap === tangSnap0 && prefPathCreates === 0,
      'Hidden #grp-prefectures must defer prefecture SVG DOM creation during _renderPolitiesAndPrefectures'
    );
    // Map captions use half-width brackets (they cost ~3 characters a pair in letter-spaced
    // labels); the title in the data, used for lookups and panels, keeps full-width ones.
    const bracketCaps = grpPol
      .querySelectorAll('.polity-caption')
      .filter((cap) => /（/.test(cap.dataset.polityTitle));
    assert(
      bracketCaps.length >= 3 &&
        bracketCaps.every(
          (cap) =>
            cap.textContent === lazyCtrl._mapText(cap.dataset.polityTitle) &&
            !/[（）]/.test(cap.textContent)
        ),
      `Polity captions must render （） as (), got ${JSON.stringify(bracketCaps.map((cap) => cap.textContent))}`
    );
    assert(
      proto._mapText.call({ locale: 'zh' }, '马腾 · 韩遂（关陇）') === '马腾·韩遂(关陇)' &&
        proto._mapText.call({ locale: 'en' }, 'Mongols · Moghulistan') === 'Mongols · Moghulistan' &&
        proto._mapText.call({ locale: 'zh' }, null) === '',
      'Map text must tighten " · " to "·" in Chinese and leave English separators alone'
    );
    grpPref.classList.remove('is-hidden');
    const expectedPrefCount = (tangSnap0.prefectures || []).length;
    assert(
      lazyCtrl._materializeDeferredPrefectures() === true &&
        lazyCtrl._deferredPrefectureSnap === null &&
        grpPref.querySelectorAll('.prefecture-boundary-mesh').length === 1 &&
        grpPref.querySelectorAll('.prefecture-shape').length === expectedPrefCount &&
        prefPathCreates === expectedPrefCount,
      '_materializeDeferredPrefectures must materialize 1 deduplicated .prefecture-boundary-mesh plus all prefecture hit-target paths on demand when layer becomes visible'
    );
    const prevShapesGroup = lazyCtrl._prefShapesGroup;
    lazyCtrl._renderPolitiesAndPrefectures(tangDyn, tangSnap1);
    assert(
      lazyCtrl._prefShapesGroup === prevShapesGroup &&
        prefPathCreates === expectedPrefCount &&
        grpPref.querySelectorAll('.prefecture-boundary-mesh').length === 1 &&
        grpPref.querySelectorAll('.prefecture-shape').length === expectedPrefCount,
      `Scrubbing between intra-dynasty phases sharing snap.prefectures must reuse .prefecture-boundary-mesh + .prefecture-shape DOM without recreating ${expectedPrefCount} SVG paths (got prefPathCreates=${prefPathCreates})`
    );

    // 44c. Solution 1 (Issue #196): single smoothed boundary mesh deduplication, idle fill:none/stroke:none hit targets, toggleTerrainMode hides #grp-rivers, and viewportFrame camera-motion class
    const meshEls = grpPref.querySelectorAll('.prefecture-boundary-mesh');
    const meshD = meshEls[0].getAttribute('d') || '';
    const rawCombinedCmds = (tangSnap0.prefectures || []).reduce((acc, p) => {
      const pd = testProj.shapeToSvgPath(p.shape);
      const m = pd.match(/[LQ]/g);
      return acc + (m ? m.length : 0);
    }, 0);
    const meshCmds = (meshD.match(/[LQ]/g) || []).length;
    assert(
      meshCmds > 0 && meshCmds < rawCombinedCmds,
      `Deduplicated .prefecture-boundary-mesh must shrink prefecture stroke commands without gaps (got meshCmds=${meshCmds} vs rawCombinedCmds=${rawCombinedCmds})`
    );
    assert(
      lazyCtrl._buildPrefectureBoundaryPath(tangSnap0.prefectures) === meshD,
      '_buildPrefectureBoundaryPath must return cached WeakMap string identically on repeat calls'
    );

    const idlePrefRule = cssSrc.match(/(?:^|\n)\.prefecture-shape\s*\{([^}]+)\}/);
    assert(
      idlePrefRule &&
        /fill:\s*none\s*;/.test(idlePrefRule[1]) &&
        /stroke:\s*none\s*;/.test(idlePrefRule[1]) &&
        /pointer-events:\s*fill\s*;/.test(idlePrefRule[1]),
      '.prefecture-shape base CSS must use fill:none, stroke:none, and pointer-events:fill to avoid 300+ GPU fill/stroke draw calls per frame'
    );
    assert(
      !cssSrc.includes('.prefecture-shape:not(:hover):not(.is-hovered)') &&
        cssSrc.includes('#atlas-svg:not(.is-mobile-zoomed-detail) .prefecture-boundary-mesh') &&
        cssSrc.includes('#viewport-frame.is-camera-moving #map-key'),
      'css/style.css must target .prefecture-boundary-mesh on mobile and suspend backdrop-filter under #viewport-frame.is-camera-moving'
    );

    let typoRescales = 0;
    const terrainCtrl = Object.assign(Object.create(proto), {
      terrainMode: true,
      svg: { classList: makeCls() },
      camera: { x: 0, y: 0, w: 500, h: 420, zoom: 2 },
      grpTerrain: { classList: makeCls() },
      grpRivers: { classList: makeCls() },
      grpCorridors: { classList: makeCls() },
      grpSettlements: { classList: makeCls() },
      _typoDirty: false,
      _id: () => null,
      _rescaleSvgTypography() {
        typoRescales++;
      },
    });
    terrainCtrl.svg.classList.add('terrain-active');
    terrainCtrl.toggleTerrainMode(false);
    assert(
      terrainCtrl.grpTerrain.classList.contains('is-hidden') &&
        terrainCtrl.grpRivers.classList.contains('is-hidden') &&
        !terrainCtrl.svg.classList.contains('terrain-active') &&
        typoRescales === 1,
      'toggleTerrainMode(false) must hide both #grp-terrain and #grp-rivers and refresh typography collision boxes'
    );
    terrainCtrl.toggleTerrainMode(true);
    assert(
      !terrainCtrl.grpTerrain.classList.contains('is-hidden') &&
        !terrainCtrl.grpRivers.classList.contains('is-hidden') &&
        terrainCtrl.svg.classList.contains('terrain-active') &&
        typoRescales === 2,
      'toggleTerrainMode(true) must unhide both #grp-terrain and #grp-rivers'
    );

    const vpCls = makeCls();
    panCtrl.viewportFrame = { classList: vpCls };
    panCtrl.dragState = { rect: { left: 0, top: 0, width: 1200, height: 840 } };
    panCtrl.camera.x += 5;
    panCtrl._applyCamera(false);
    assert(
      vpCls.contains('is-camera-moving'),
      '_applyCamera motion frames must add is-camera-moving to #viewport-frame'
    );
    clearTimeout(panCtrl._cameraSettleTimer);
    panCtrl.dragState = null;
    panCtrl._finishCameraMotion();
    assert(
      !vpCls.contains('is-camera-moving'),
      '_finishCameraMotion must remove is-camera-moving from #viewport-frame'
    );

    // 44d. Issue #196 follow-up: modern province boundary topology simplification, regional tiling, terrain fill:none hit targets, and butt/bevel caps
    const grpProv = makeEl('g');
    const grpProvNames = makeEl('g');
    const provCtrl = Object.assign(Object.create(proto), {
      locale: 'zh',
      enLocale: { terms: {}, dynasties: {} },
      projector: testProj,
      provinces,
      grpProvinces: grpProv,
      grpProvNames,
      _svgNode(tag, attrs, parent) {
        const n = makeEl(tag);
        for (const [k, v] of Object.entries(attrs || {})) n.setAttribute(k, v);
        if (parent) parent.appendChild(n);
        return n;
      },
    });
    provCtrl._buildModernProvinces();
    const pb = provCtrl._buildProvinceBoundaryPaths();
    let rawFillCmds = 0;
    let simpFillCmds = 0;
    const nonDashProvs = provinces.filter((p) => !String(p.code).includes('_JD'));
    for (const p of nonDashProvs) {
      const rawD = testProj.multiRingsToSvgPath(p.rings);
      const simpD = pb.provPaths.get(p) || '';
      assert(
        simpD.startsWith('M') && simpD.endsWith('Z'),
        `Expected topology-simplified polygon path for ${p.title} to be a valid closed SVG path`
      );
      rawFillCmds += (rawD.match(/L/g) || []).length;
      simpFillCmds += (simpD.match(/L/g) || []).length;
    }
    assert(
      pb.provPaths.size === nonDashProvs.length && simpFillCmds < rawFillCmds * 0.5,
      `Expected province polygon RDP simplification to cover all ${nonDashProvs.length} provinces and shrink vertices by >50% (got simpFillCmds=${simpFillCmds} vs rawFillCmds=${rawFillCmds})`
    );
    const boundCmds = (pb.combined.match(/L/g) || []).length;
    const boundMoves = (pb.combined.match(/M/g) || []).length;
    assert(
      boundCmds > 800 && boundCmds < rawFillCmds * 0.35,
      `Expected deduplicated+simplified province boundary commands to shrink >65% vs raw rings (got boundCmds=${boundCmds} vs rawFillCmds=${rawFillCmds})`
    );
    console.log(
      `  [perf #196] modern provinces: fillL ${rawFillCmds} -> ${simpFillCmds} (-${((1 - simpFillCmds / rawFillCmds) * 100).toFixed(1)}%), boundaryL=${boundCmds} (M=${boundMoves}, intBytes=${pb.interior.length}, outBytes=${pb.outer.length}, tiles=${pb.tiles.length})`
    );
    const casingEls = grpProv.querySelectorAll('.province-boundary-casing');
    const intEls = grpProv.querySelectorAll('.province-boundary-interior');
    const outEls = grpProv.querySelectorAll('.province-boundary-outer');
    const dashEls = grpProv.querySelectorAll('.maritime-dash');
    assert(
      casingEls.length >= 4 &&
        intEls.length >= 4 &&
        outEls.length >= 4 &&
        dashEls.length >= 1 &&
        grpProvNames.children.length === nonDashProvs.length,
      `Expected _buildModernProvinces to emit regional tiled boundary paths plus ${nonDashProvs.length} labels (casing=${casingEls.length}, interior=${intEls.length}, outer=${outEls.length}, dash=${dashEls.length})`
    );
    const lastCasingIdx = grpProv.children.indexOf(casingEls[casingEls.length - 1]);
    const firstIntIdx = grpProv.children.indexOf(intEls[0]);
    const lastOutIdx = grpProv.children.indexOf(outEls[outEls.length - 1]);
    const firstDashIdx = grpProv.children.indexOf(dashEls[0]);
    assert(
      lastCasingIdx < firstIntIdx && firstIntIdx < lastOutIdx && lastOutIdx < firstDashIdx,
      'Province z-order must stack casing tiles below interior/outer tiles and maritime-dash on top'
    );
    const terrainProvRule = cssSrc.match(
      /#atlas-svg\.terrain-active\s+\.province-shape:not\(\.maritime-dash\)\s*\{([^}]+)\}/
    );
    assert(
      terrainProvRule &&
        /fill:\s*none\s*;/.test(terrainProvRule[1]) &&
        /pointer-events:\s*fill\s*;/.test(terrainProvRule[1]) &&
        cssSrc.includes('#atlas-svg.is-camera-moving .province-boundary-casing') &&
        cssSrc.includes('stroke-linecap: butt;') &&
        cssSrc.includes('stroke-linejoin: bevel;'),
      'css/style.css must eliminate terrain-mode .province-shape fills, switch boundary caps/joins to butt/bevel, and hide .province-boundary-casing during camera motion'
    );
  }

  // CUJ 45: Issue #205 — Historically accurate Taiwan naming across all 185 snapshots & locales
  {
    const conv = sandbox.window.ZH_HANT_CONV;
    assert.strictEqual(conv.toHant('台湾（荷占）'), '臺灣（荷佔）');
    assert.strictEqual(conv.toHant('臺灣（荷佔）'), '臺灣（荷佔）');
    assert.strictEqual(conv.toHans('臺灣（荷佔）'), '台湾（荷占）');
    assert.strictEqual(conv.toHant('承天府（东宁）'), '承天府（東寧）');
    assert.strictEqual(conv.toHant('瑠求'), '瑠求');

    for (const [sk, snap] of Object.entries(snapshots)) {
      if (!snap || Array.isArray(snap)) continue;
      for (const grp of ['polities', 'regions', 'prefectures']) {
        for (const f of snap[grp] || []) {
          assert(
            f.title !== '台湾原住民' && f.title !== '台湾（日本占领）',
            `Stale anachronistic Taiwan label "${f.title}" found in ${sk}.${grp}`
          );
        }
      }
    }
    for (const bsKey of ['s_zhanguo_a']) {
      for (const f of bootSnapshots[bsKey].polities || []) {
        assert(f.title !== '台湾原住民', `atlas_boot.js ${bsKey} still contains 台湾原住民`);
      }
    }

    const earlyMingSet = new Set([
      's_ming_0a', 's_ming_0b', 's_ming_0c', 's_ming_0d',
      's_ming_a0', 's_ming_a', 's_ming_1409', 's_ming_a2', 's_ming_b0',
    ]);
    const lateMingDutchSet = new Set(['s_ming_c0', 's_ming_c', 's_ming_c2']);
    const qingDutchSet = new Set(['s_qing_a00', 's_qing_a0', 's_qing_1652']);
    const qingMingZhengSet = new Set(['s_qing_a0b', 's_qing_a1', 's_qing_a', 's_qing_a2']);
    const qingRuleSet = new Set([
      's_qing_b1', 's_qing_b', 's_qing_c', 's_qing_1755', 's_qing_d',
      's_qing_e', 's_qing_e2', 's_qing_e3', 's_qing_e4',
      's_qing_f0', 's_qing_1876', 's_qing_f',
    ]);
    const jpOccSet = new Set([
      's_qing_g0', 's_qing_g',
      's_roc_a0', 's_roc_w1', 's_roc_w2', 's_roc_w3', 's_roc_w3b', 's_roc_w4',
      's_roc_a', 's_roc_b0', 's_roc', 's_roc_1938',
    ]);
    const rocPost45Set = new Set(['s_roc_c', 's_roc_d', 's_roc_1948']);
    const ptInShape = sandbox.window.MercatorProjector.pointInShape;

    for (const [sk, snap] of Object.entries(snapshots)) {
      if (!snap || Array.isArray(snap) || sk === 's_prc') continue;
      for (const [tx, ty] of [[120.21, 23.0], [120.95, 23.75]]) {
        const pHits = (snap.polities || []).filter((p) => ptInShape(tx, ty, p.shape)).map((p) => p.title);
        const rHits = (snap.regions || []).filter((r) => ptInShape(tx, ty, r.shape)).map((r) => r.title);
        const fHits = (snap.prefectures || []).filter((f) => ptInShape(tx, ty, f.shape)).map((f) => f.title);
        assert.strictEqual(pHits.length, 1, `${sk} at [${tx},${ty}] must match exactly 1 polity, got [${pHits.join(',')}]`);

        let expPol = null;
        let expReg = [];
        let expPref = [];
        if (/^s_(zhanguo|qin|xihan|donghan)(_|$)/.test(sk)) expPol = '岛夷诸部';
        else if (/^s_(sanguo|xijin|dongjin|nanbei)(_|$)/.test(sk)) expPol = '夷洲';
        else if (/^s_(sui|tang|wudai|beisong|nansong)(_|$)/.test(sk)) expPol = '流求';
        else if (/^s_yuan(_|$)/.test(sk)) expPol = '瑠求';
        else if (earlyMingSet.has(sk)) expPol = '小琉球';
        else if (sk === 's_ming_b' || sk === 's_ming_1616') expPol = '东番';
        else if (lateMingDutchSet.has(sk) || qingDutchSet.has(sk)) expPol = '台湾（荷占）';
        else if (qingMingZhengSet.has(sk)) {
          expPol = '明郑';
          expPref = ['承天府（东宁）'];
        } else if (qingRuleSet.has(sk)) {
          expPol = '清';
          expReg = ['台湾'];
          expPref = ['台湾府'];
        } else if (jpOccSet.has(sk)) {
          expPol = '台湾（日占）';
        } else if (rocPost45Set.has(sk)) {
          expPol = '中华民国';
          expReg = ['台湾'];
        }
        assert.strictEqual(pHits[0], expPol, `${sk} Taiwan polity expected "${expPol}", got "${pHits[0]}"`);
        assert.deepStrictEqual(Array.from(rHits), expReg, `${sk} Taiwan regions expected ${JSON.stringify(expReg)}, got ${JSON.stringify(rHits)}`);
        assert.deepStrictEqual(Array.from(fHits), expPref, `${sk} Taiwan prefectures expected ${JSON.stringify(expPref)}, got ${JSON.stringify(fHits)}`);
      }
    }

    const dutchPol1630 = ctrl._resolvePolity('台湾（荷占）', 1630);
    const dutchPol1650 = ctrl._resolvePolity('台湾（荷占）', 1650);
    const mzPol1670 = ctrl._resolvePolity('明郑', 1670);
    assert(
      dutchPol1630 && dutchPol1630.key === 'taiwan_dutch' &&
      dutchPol1650 && dutchPol1650.key === 'taiwan_dutch' &&
      mzPol1670 && mzPol1670.key === 'mingzheng',
      'Expected polity encyclopedia profiles to resolve 台湾（荷占） (1630/1650) and 明郑 (1670)'
    );

    ctrl._searchIndex = null;
    for (const q of ['夷洲', '流求', '瑠求', '小琉球', '东番', '东宁', '赤嵌', 'tayouan']) {
      if (!['tayouan'].includes(q)) {
        const rp = ctrl.resolvePlace(q, 1650);
        assert(
          rp && Math.abs(rp.lng - 120.21) < 0.2 && Math.abs(rp.lat - 23.0) < 0.2,
          `resolvePlace("${q}") failed: ${JSON.stringify(rp)}`
        );
      }
      const sh = ctrl._queryQuickSearch(q);
      assert(sh.length > 0, `_queryQuickSearch("${q}") returned empty`);
    }

    const twEraSamples = [
      [-300, '岛夷诸部', null, 'Island Yi Tribes', '島夷諸部'],
      [100, '岛夷诸部', null, 'Island Yi Tribes', '島夷諸部'],
      [230, '夷洲', null, 'Yizhou', '夷洲'],
      [700, '流求', null, 'Liuqiu', '流求'],
      [1300, '瑠求', null, 'Liuqiu', '瑠求'],
      [1410, '小琉球', null, 'Xiaoliuqiu', '小琉球'],
      [1603, '东番', null, 'Dongfan', '東番'],
      [1630, '台湾（荷占）', null, 'Taiwan (Dutch-ruled)', '臺灣（荷佔）'],
      [1650, '台湾（荷占）', null, 'Taiwan (Dutch-ruled)', '臺灣（荷佔）'],
      [1670, '明郑', '承天府（东宁）(府)', 'Ming Zheng (Tungning)', '明鄭'],
      [1750, '清', '台湾府', 'Qing', '清'],
      [1900, '台湾（日占）', null, 'Taiwan (Japanese-occupied)', '臺灣（日佔）'],
      [1920, '台湾（日占）', null, 'Taiwan (Japanese-occupied)', '臺灣（日佔）'],
      [1947, '中华民国', null, 'Republic of China', '中華民國'],
      [2026, '中华人民共和国', '台南', "People's Republic of China", '中華人民共和國'],
    ];
    const savedLoc = ctrl.locale;
    for (const [yr, zhPol, zhPref, enPol, twPol] of twEraSamples) {
      ctrl.locale = 'zh';
      const izh = ctrl.inspect({ year: yr, lng: 120.21, lat: 23.0 });
      assert.strictEqual(izh.polity, zhPol, `inspect(${yr}, zh) polity expected "${zhPol}", got "${izh.polity}"`);
      if (zhPref) {
        assert(izh.prefectures.includes(zhPref), `inspect(${yr}, zh) expected prefecture "${zhPref}", got ${JSON.stringify(izh.prefectures)}`);
      } else {
        assert.strictEqual(izh.prefectures.length, 0, `inspect(${yr}, zh) expected 0 prefectures, got ${JSON.stringify(izh.prefectures)}`);
      }
      ctrl.locale = 'en';
      const ien = ctrl.inspect({ year: yr, lng: 120.21, lat: 23.0 });
      assert.strictEqual(ien.polity, enPol, `inspect(${yr}, en) polity expected "${enPol}", got "${ien.polity}"`);
      assert(!/[\u4e00-\u9fff]/.test(JSON.stringify(ien)), `CJK leak in inspect(${yr}, en): ${JSON.stringify(ien)}`);
      ctrl.locale = 'zh-tw';
      const itw = ctrl.inspect({ year: yr, lng: 120.21, lat: 23.0 });
      assert.strictEqual(itw.polity, twPol, `inspect(${yr}, zh-tw) polity expected "${twPol}", got "${itw.polity}"`);
    }
    ctrl.locale = savedLoc;
  }

  // Verify 1901 Boxer Protocol milestone, Gengshi/Liu Xiu dissolved seams, and Five Dynasties Jiaozhou/Liaoxi/Hetao fixes
  {
    const qingDyn = dynasties.find((d) => d.key === 'qing');
    const m1901 = qingDyn && qingDyn.milestones.find((m) => m.year === 1901);
    assert(m1901 && m1901.headline.includes('辛丑条约'), 'qing:1901 Boxer Protocol milestone must exist');
    const rocDyn = dynasties.find((d) => d.key === 'roc');
    const m1912 = rocDyn && rocDyn.milestones.find((m) => m.year === 1912);
    assert(m1912 && m1912.headline.includes('清帝溥仪退位'), 'roc:1912 milestone must include Qing abdication');

    const gs23 = snapshots.s_xihan_e.polities.find((p) => p.title === '更始');
    const lx23 = snapshots.s_xihan_e.polities.find((p) => p.title === '刘秀');
    assert(gs23.shape.coordinates.length <= 6, 's_xihan_e 更始 must keep its mainland dissolved (no extra seam pieces)');
    assert.strictEqual(lx23.shape.type, 'Polygon', 's_xihan_e 刘秀 must be a single dissolved Polygon');

    for (const sid of ['s_tang_d2', 's_wudai_a', 's_wudai_b1', 's_wudai_b', 's_wudai_b2', 's_wudai_c0']) {
      assert(
        snapshots[sid].polities.some((p) => p.title === '静海军'),
        `${sid} must include 静海军`
      );
    }
    for (const sid of ['s_wudai_c', 's_wudai_c2', 's_wudai_d', 's_wudai_e', 's_wudai_e1', 's_wudai_e2']) {
      assert(
        snapshots[sid].polities.some((p) => p.title === '安南'),
        `${sid} must include 安南`
      );
    }
    const chuA = snapshots.s_wudai_a.polities.find((p) => p.title === '马楚');
    assert.strictEqual(chuA.shape.type, 'Polygon', 's_wudai_a 马楚 must be a single dissolved Polygon');

    for (const [sid, title, maxPieces] of [
      ['s_yuan_b', '元', 3],
      ['s_yuan_b', '天完 · 陈汉', 1],
      ['s_yuan_c', '元', 4],
      ['s_yuan_c', '吴（朱元璋）', 1],
      ['s_ming_0a', '北元', 1],
      ['s_ming_0a', '明', 4],
      ['s_ming_0b', '明', 4],
      ['s_sui_d', '魏（李密）', 1],
      ['s_tang_0', '梁（萧铣）', 3],
      ['s_tang_0', '吴（杜伏威）', 2],
      ['s_tang_d1', '大齐', 2],
    ]) {
      const pol = snapshots[sid].polities.find((p) => p.title === title);
      assert(pol && pol.shape, `${sid} ${title} must exist`);
      const pieces = pol.shape.type === 'MultiPolygon' ? pol.shape.coordinates.length : 1;
      assert(pieces <= maxPieces, `${sid} ${title} must be dissolved to <= ${maxPieces} pieces (got ${pieces})`);
    }
    assert.strictEqual(ctrl._resolveSnapKey(qinDyn, -210), 's_qin', 'Qin at -210 BCE must resolve to s_qin');
    assert.strictEqual(ctrl._resolveSnapKey(qinDyn, -209), 's_qin_c', 'Qin at -209 BCE must resolve to s_qin_c');
    assert.strictEqual(ctrl._resolveSnapKey(qinDyn, -207), 's_qin_d', 'Qin at -207 BCE must resolve to s_qin_d');
    assert.strictEqual(ctrl._resolveSnapKey(qinDyn, -206), 's_qin_206', 'Qin at -206 BCE must resolve to s_qin_206');
    assert.strictEqual(ctrl._resolveSnapKey(qinDyn, -205), 's_qin_chuhan', 'Qin at -205 BCE must resolve to s_qin_chuhan');
    const nansongDyn = dynasties.find((d) => d.key === 'nansong');
    for (const [yr, expectedSnap] of [
      [1234, 's_nansong_e0'],
      [1246, 's_nansong_e0'],
      [1247, 's_nansong_e'],
      [1258, 's_nansong_b'],
      [1259, 's_nansong_1259'],
      [1270, 's_nansong_1259'],
      [1271, 's_nansong_f'],
      [1275, 's_nansong_f'],
      [1276, 's_nansong_g'],
    ]) {
      assert.strictEqual(
        ctrl._resolveSnapKey(nansongDyn, yr),
        expectedSnap,
        `Southern Song at ${yr} must resolve to ${expectedSnap}`
      );
    }
    assert(
      snapshots.s_qin_c.polities.some((p) => p.title === '秦') &&
        snapshots.s_qin_c.polities.some((p) => p.title === '楚（张楚 · 怀王）') &&
        !snapshots.s_qin_c.polities.some((p) => p.title === '南越'),
      's_qin_c (-209..-208 BCE) must show Qin (holding Lingnan) and restored Chu/Six Kingdoms before Zhao Tuo secedes'
    );
    assert(
      snapshots.s_qin_d.polities.some((p) => p.title === '秦') &&
        snapshots.s_qin_d.polities.some((p) => p.title === '楚（怀王 · 项羽）') &&
        snapshots.s_qin_d.polities.some((p) => p.title === '南海（赵佗）'),
      's_qin_d (-207 BCE) must show Qin, Chu (King Huai & Xiang Yu), and Zhao Tuo Nanhai in Lingnan'
    );

    // Southern Dynasties, Ten Kingdoms, Late Tang & Western Han curated milestone/landmark split
    for (const [dk, yr, kw] of [
      ['nanbei', 551, '陈霸先'],
      ['nanbei', 578, '吕梁之战'],
      ['tang', 783, '泾原兵变'],
      ['wudai', 910, '钱镠'],
      ['wudai', 927, '马殷'],
    ]) {
      const d = dynasties.find((x) => x.key === dk);
      const m = d && d.milestones.find((x) => x.year === yr);
      assert(m && m.headline.includes(kw), `Expected timeline milestone ${dk}:${yr} containing "${kw}"`);
      assert.strictEqual(ctrl._getMilestoneAnchors(d, m).length, 2, `Expected 2 spatial anchors on ${dk}:${yr}`);
    }
    const xihanDyn = dynasties.find((x) => x.key === 'xihan');
    const changanXihanEvs = ctrl._collectPlaceEventsForDynasty(xihanDyn, 108.941, 34.341, null);
    assert(
      changanXihanEvs.some((e) => e.year === -81 && e.text.includes('苏武')) &&
        changanXihanEvs.some((e) => e.year === -81 && e.text.includes('盐铁会议')) &&
        changanXihanEvs.some((e) => e.year === -2 && e.text.includes('浮屠经')),
      'Western Han Chang\'an place events must preserve both 81 BCE landmarks (Su Wu & Salt-and-Iron Debate) and 2 BCE Buddhist transmission'
    );

    // Issue #222: Zero-widening compact timeline band fallback (_fitBandLabels)
    const makeBandCell = (clientWidth, regularWidth, compactWidth) => {
      const classes = new Set();
      const clsList = {
        add: (...names) => names.forEach((n) => classes.add(n)),
        remove: (...names) => names.forEach((n) => classes.delete(n)),
        toggle: (n, force) => (force === undefined ? (classes.has(n) ? classes.delete(n) : classes.add(n)) : force ? classes.add(n) : classes.delete(n)),
        contains: (n) => classes.has(n),
      };
      const lbl = {
        get scrollWidth() {
          return classes.has('is-compact') ? compactWidth : regularWidth;
        },
      };
      return {
        clientWidth,
        scrollWidth: regularWidth,
        classList: clsList,
        querySelector: (sel) => (sel === '.band-label' ? lbl : null),
      };
    };
    const cell1440 = makeBandCell(27, 25, 21); // 1440px laptop: fits at full 12px
    const cell1280 = makeBandCell(23, 25, 21); // 1280px laptop: fits via .is-compact
    const cellMob = makeBandCell(9, 25, 21);   // 390px mobile: cleanly hides via .is-narrow
    const prevIdFn = ctrl._id;
    ctrl._id = (id) => {
      if (id === 'dynasty-bands') return { children: [cell1440, cell1280, cellMob] };
      if (id === 'scrubber-ticks') return { children: [] };
      return null;
    };
    ctrl._fitBandLabels();
    ctrl._id = prevIdFn;
    assert(
      !cell1440.classList.contains('is-compact') && !cell1440.classList.contains('is-narrow'),
      '1440px short dynasty cell (27px vs 25px text) must render at full 12px without hiding'
    );
    assert(
      cell1280.classList.contains('is-compact') && !cell1280.classList.contains('is-narrow'),
      '1280px short dynasty cell (23px) must step into .is-compact (21px) without hiding'
    );
    assert(
      !cellMob.classList.contains('is-compact') && cellMob.classList.contains('is-narrow'),
      'Mobile ultra-narrow dynasty cell (9px) must hide cleanly via .is-narrow'
    );

    // First-screen & China mobile GFW resilience regression guards:
    // 1) stylesheet precedes JSON-LD; zero external <script defer> or immediate Google Fonts connections; mobile relief exists
    const mobReliefPath = path.join(ROOT, 'assets', 'terrain_relief_mobile.webp');
    assert(
      indexHtml.indexOf('css/style.css') < indexHtml.indexOf('application/ld+json') &&
        !/<script\b[^>]*\bdefer\b[^>]*\bsrc=["']https?:/i.test(indexHtml) &&
        !/\shref="https:\/\/fonts\.googleapis\.com/.test(indexHtml) &&
        !/\shref="https:\/\/fonts\.gstatic\.com/.test(indexHtml) &&
        !indexHtml.includes("relief.fetchPriority = 'low'") &&
        fs.existsSync(mobReliefPath) &&
        fs.statSync(mobReliefPath).size < 150 * 1024,
      'index.html must never block DOMContentLoaded on external <script defer>, must defer Google Fonts via data-font-href, and must ship <150 KB terrain_relief_mobile.webp'
    );
    // 2) _restoreFromQuery on Chinese ?person=sushi or ?year=741&place=长安 must NOT fetch i18n_dict.js or zh_hant.js
    {
      const savedLoc = sandbox.location;
      const savedHasEn = ctrl._hasEnDict;
      const savedHasHant = ctrl._hasZhHant;
      const savedEnsureEn = ctrl._ensureEnglishLocale;
      const savedEnsureHant = ctrl._ensureZhHant;
      const savedOpenPerson = ctrl.openPersonChronicle;
      const savedLocate = ctrl.locate;
      const savedArmUrl = ctrl._armUrlSync;
      const savedSetTimeout = sandbox.setTimeout;
      let enFetches = 0;
      let hantFetches = 0;
      try {
        sandbox.setTimeout = () => 0;
        ctrl.locale = 'zh';
        ctrl._hasEnDict = () => false;
        ctrl._hasZhHant = () => false;
        ctrl._ensureEnglishLocale = () => {
          enFetches++;
          return Promise.resolve();
        };
        ctrl._ensureZhHant = () => {
          hantFetches++;
          return Promise.resolve();
        };
        ctrl.openPersonChronicle = () => {};
        ctrl.locate = () => {};
        ctrl._armUrlSync = () => {};
        sandbox.location = { ...savedLoc, search: '?person=sushi' };
        ctrl._restoreFromQuery();
        assert.strictEqual(
          enFetches + hantFetches,
          0,
          `Chinese ?person=sushi must not fetch i18n_dict.js (${enFetches}) or zh_hant.js (${hantFetches})`
        );
        sandbox.location = { ...savedLoc, search: '?year=741&place=%E9%95%BF%E5%AE%89' };
        ctrl._restoreFromQuery({ skipLinkedYearJump: true });
        assert.strictEqual(
          enFetches + hantFetches,
          0,
          `Simplified Chinese ?year=741&place=长安 must not fetch i18n_dict.js (${enFetches}) or zh_hant.js (${hantFetches})`
        );
        // Mixed/Traditional query whose prefix ("南京") would otherwise substring-match modern Nanjing
        // must still fetch zh_hant.js so "南京應天府" resolves accurately to Northern Song Shangqiu.
        const savedZhHantGlobal = sandbox.window.ZH_HANT_CONV;
        delete sandbox.window.ZH_HANT_CONV;
        ctrl._resolvePlaceCache = new Map();
        try {
          sandbox.location = { ...savedLoc, search: '?year=1100&place=%E5%8D%97%E4%BA%AC%E6%87%89%E5%A4%A9%E5%BA%9C' };
          ctrl._restoreFromQuery({ skipLinkedYearJump: true });
          assert.strictEqual(
            hantFetches,
            1,
            'Traditional ?year=1100&place=南京應天府 must fetch zh_hant.js instead of settling on substring "南京"'
          );
        } finally {
          sandbox.window.ZH_HANT_CONV = savedZhHantGlobal;
          ctrl._resolvePlaceCache = new Map();
        }
      } finally {
        sandbox.location = savedLoc;
        ctrl._hasEnDict = savedHasEn;
        ctrl._hasZhHant = savedHasHant;
        ctrl._ensureEnglishLocale = savedEnsureEn;
        ctrl._ensureZhHant = savedEnsureHant;
        ctrl.openPersonChronicle = savedOpenPerson;
        ctrl.locate = savedLocate;
        ctrl._armUrlSync = savedArmUrl;
        sandbox.setTimeout = savedSetTimeout;
      }
    }

    // 6-era boundary & gap regression checks (195 Donghan, 322 Dongjin, 676 Tang, 1410 Ming, 1650 Qing, 1918 ROC)
    const ptIn = sandbox.window.MercatorProjector.pointInShape;
    const dz195 = snapshots.s_donghan_d1.polities.find((p) => p.title === '董卓');
    const mt195 = snapshots.s_donghan_d1.polities.find((p) => p.title === '马腾');
    assert(
      !ptIn(106.5, 38.0, dz195.shape) && ptIn(106.5, 38.0, mt195.shape),
      's_donghan_d1 (195 CE): Northern Ningxia [106.5, 38.0] must belong to 马腾, not a Dong Zhuo horn'
    );
    for (const [sk, mainTitle] of [['s_tang_a', '唐'], ['s_tang_wz1', '武周']]) {
      const mPol = snapshots[sk].polities.find((p) => p.title === mainTitle);
      assert(ptIn(120.5, 41.2, mPol.shape), `${sk}: Yingzhou / Liaoxi Corridor [120.5, 41.2] must be inside ${mainTitle}`);
    }
    for (const [sk, fengTitle] of [
      ['s_roc_w1', '奉系（张作霖）'],
      ['s_roc_w2', '奉系（张作霖）'],
      ['s_roc_w3', '北洋政府 · 奉系（张作霖）'],
      ['s_roc_w3b', '北洋政府 · 奉系（张作霖）'],
      ['s_roc_w4', '安国军政府 · 奉系（张作霖）'],
    ]) {
      const fPol = snapshots[sk].polities.find((p) => p.title === fengTitle);
      assert(
        fPol && ptIn(120.0, 49.2, fPol.shape) && ptIn(121.5, 46.0, fPol.shape),
        `${sk}: Hulunbuir [120.0, 49.2] and Hinggan [121.5, 46.0] must be covered by ${fengTitle} (no hollow gap)`
      );
    }

    // Dynasty transition & usurpation causality chain checks
    for (const [dk, yr, kw, expAnchors] of [
      ['zhanguo', -272, '义渠', 2],
      ['qin', -221, '王贲受齐王建降', 1],
      ['xihan', 6, '假皇帝', 1],
      ['donghan', 216, '魏王', 2],
      ['dongjin', 350, '石虎', 1],
      ['dongjin', 414, '南凉', 2],
      ['nanbei', 474, '新亭', 2],
      ['nanbei', 479, '萧道成', 1],
      ['nanbei', 500, '东昏侯', 2],
      ['nanbei', 502, '萧衍', 1],
      ['nanbei', 528, '尔朱荣', 1],
      ['nanbei', 530, '孝庄帝', 2],
      ['nanbei', 532, '韩陵之战', 2],
      ['nanbei', 534, '宇文泰', 3],
      ['nanbei', 550, '八柱国', 2],
      ['nanbei', 557, '王僧辩', 2],
      ['tang', 684, '徐敬业', 2],
      ['tang', 904, '朱温劫唐昭宗', 2],
      ['wudai', 923, '魏州', 1],
      ['wudai', 942, '称孙不称臣', 1],
      ['wudai', 947, '石重贵', 2],
      ['wudai', 951, '后汉隐帝', 3],
      ['nansong', 1141, '岳飞', 1],
      ['nansong', 1271, '阿里不哥', 1],
      ['yuan', 1279, '陆秀夫', 1],
    ]) {
      const d = dynasties.find((x) => x.key === dk);
      const m = d && d.milestones.find((x) => x.year === yr);
      assert(m && m.headline.includes(kw), `Expected transition milestone ${dk}:${yr} containing "${kw}"`);
      assert.strictEqual(ctrl._getMilestoneAnchors(d, m).length, expAnchors, `Expected ${expAnchors} anchors on ${dk}:${yr}`);
    }

    // Issue #299 regression check: #milestone-list hover style must be distinct from .is-current,
    // and clicking a visible milestone item must not force-scroll #chronicle-pane to 42% height.
    {
      const cssSrc = fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
      assert(
        !cssSrc.includes('#milestone-list li:hover,\n#milestone-list li.is-current'),
        'css/style.css must not share identical styles between #milestone-list li:hover and #milestone-list li.is-current (#299)'
      );
      assert(
        cssSrc.includes('#milestone-list li:not(.polity-empty):not(.is-current):hover') &&
          cssSrc.includes('box-shadow: inset 3px 0 0 var(--vermilion)'),
        'css/style.css must differentiate #milestone-list li hover from .is-current (#299)'
      );
      assert(
        /#milestone-list li\.polity-empty\s*\{[^}]*pointer-events:\s*none/s.test(cssSrc),
        'css/style.css must disable pointer-events on #milestone-list li.polity-empty'
      );
      const appSrc = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');
      assert(
        appSrc.includes('this._suppressChronicleAutoScroll = true') &&
          appSrc.includes('const suppressCenterScroll = Boolean(this._suppressChronicleAutoScroll)'),
        'js/app.js must suppress forced center-scrolling when clicking a visible item in #milestone-list (#299)'
      );
      assert(
        !appSrc.includes("li.className = 'polity-empty';\n          li.innerHTML = `<span class=\"ev-yr\">—</span>"),
        'js/app.js must render polity-empty as plain text without an event-row dash span'
      );
    }

    // Discussion #366: the highlighted milestone shows its sources (Chinese locales only, lazy data).
    {
      const srcCtx = { window: {} };
      vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js', 'milestone_sources.js'), 'utf8'), srcCtx);
      const data = srcCtx.window.ATLAS_MILESTONE_SOURCES;
      const html316 = ctrl._milestoneSourceHtml(data['xijin:316']);
      const text316 = html316.replace(/<[^>]+>/g, '');
      assert.strictEqual(
        text316,
        '据《资治通鉴》卷89、91 《晋书》卷86、108',
        'xijin:316 source line omits repeated 卷 per work, in citation order'
      );
      assert(!html316.includes('<a '), 'the line is plain text: Wikisource is unreachable for many readers');
      assert.strictEqual(ctrl._milestoneSourceHtml(undefined), '', 'a milestone without sources gets no line');

      assert.strictEqual(
        ctrl._milestoneSourceHtml(data['tang:686']).replace(/<[^>]+>/g, ''),
        '据《资治通鉴》卷201、202、204 《新唐书》卷221上 等',
        'tang:686 source line caps display to 2 works with trailing 等'
      );
      assert.strictEqual(
        ctrl._milestoneSourceText(data['tang:686']),
        '据《资治通鉴》卷201、202、204 《新唐书》卷221上 《全唐文》卷219 《旧唐书》卷93 《唐会要》卷73',
        'tang:686 plain-text source preserves full work list for hover tooltip'
      );
      assert.strictEqual(
        ctrl._milestoneSourceHtml(data['xijin:280']).replace(/<[^>]+>/g, ''),
        '据《资治通鉴》卷81 《晋书》卷3、26、42、43 等',
        'xijin:280 source line caps display to 2 works with trailing 等'
      );

      const xijin = dynasties.find((d) => d.key === 'xijin');
      const lineNode = () => ({
        className: '',
        innerHTML: '',
        remove() {
          this.parent.kids.splice(this.parent.kids.indexOf(this), 1);
        },
      });
      const makeListEl = (dyn) => {
        // Array.from keeps the mocks in this realm; sandbox arrays fail deepStrictEqual on prototype.
        const rows = Array.from(dyn.milestones, () => ({
          kids: [],
          appendChild(n) {
            n.parent = this;
            this.kids.push(n);
          },
        }));
        return {
          rows,
          el: {
            children: rows,
            querySelectorAll: () => rows.flatMap((li) => li.kids.filter((k) => k.className === 'ev-src')),
          },
        };
      };
      const { rows: lis, el: listEl } = makeListEl(xijin);
      let activeListEl = listEl;
      const saved = {
        _id: ctrl._id,
        locale: ctrl.locale,
        year: ctrl.year,
        activePolity: ctrl.activePolity,
        activeMilestone: ctrl.activeMilestone,
        document: sandbox.document,
        sources: sandbox.window.ATLAS_MILESTONE_SOURCES,
      };
      try {
        ctrl._id = (id) => (id === 'milestone-list' ? activeListEl : saved._id.call(ctrl, id));
        sandbox.document = { ...(saved.document || {}), createElement: lineNode };
        sandbox.window.ATLAS_MILESTONE_SOURCES = data;
        ctrl.activePolity = null;
        ctrl.activeMilestone = null;
        const linesAt = () => lis.map((li, i) => (li.kids.length ? xijin.milestones[i].year : null)).filter((y) => y !== null);

        ctrl.locale = 'zh';
        ctrl.year = 316;
        ctrl._syncMilestoneSource(xijin);
        assert.deepStrictEqual(linesAt(), [316], 'zh: exactly the highlighted milestone carries the source line');
        const src316Node = lis.find((li) => li.kids.length).kids[0];
        assert(!src316Node.title, 'xijin:316 (<=2 works) omits redundant hover tooltip title');
        ctrl.year = 313;
        ctrl._syncMilestoneSource(xijin);
        assert.deepStrictEqual(linesAt(), [313], 'moving the highlight moves the line instead of adding another');
        ctrl.locale = 'en';
        ctrl._syncMilestoneSource(xijin);
        assert.deepStrictEqual(linesAt(), [], 'en: no source line');
        ctrl.locale = 'zh';
        ctrl.activePolity = { key: 'nantang' };
        ctrl._syncMilestoneSource(xijin);
        assert.deepStrictEqual(linesAt(), [], 'polity focus lists related events, not milestones: no line');

        // >2 works attaches full citation text to .ev-src title for hover inspection
        ctrl.activePolity = null;
        const tang = dynasties.find((d) => d.key === 'tang');
        const { rows: tangRows, el: tangListEl } = makeListEl(tang);
        activeListEl = tangListEl;
        ctrl.year = 686;
        ctrl._syncMilestoneSource(tang);
        const src686Node = tangRows.flatMap((li) => li.kids)[0];
        assert(src686Node, 'tang:686 attaches an .ev-src node');
        assert.strictEqual(
          src686Node.title,
          ctrl._milestoneSourceText(data['tang:686']),
          'tang:686 (>2 works) sets full citation list on .ev-src title'
        );
        activeListEl = listEl;

        // Discussion #438 regression: an explicitly opened non-chronicle landmark event (idx === -1)
        // must not fall back to highlighting the preceding chronicle milestone.
        ctrl.activePolity = null;
        ctrl.year = 646;
        ctrl.activeMilestone = {
          dynastyKey: 'tang',
          milestone: { year: 646, headline: '参天可汗道', site: '回鹘' },
          idx: -1,
          year: 646,
          isAuto: false,
        };
        assert.strictEqual(
          ctrl._activeMilestoneIndex(tang),
          -1,
          'Explicit non-chronicle landmark event (idx === -1) must not highlight an earlier chronicle milestone (#438)'
        );
      } finally {
        ctrl._id = saved._id;
        ctrl.locale = saved.locale;
        ctrl.year = saved.year;
        ctrl.activePolity = saved.activePolity;
        ctrl.activeMilestone = saved.activeMilestone;
        sandbox.document = saved.document;
        sandbox.window.ATLAS_MILESTONE_SOURCES = saved.sources;
      }

      // Person bio primary-source citations (仅卷次 in single-profile #genealogy-lore, Chinese locales only)
      const pData = srcCtx.window.ATLAS_PERSON_SOURCES;
      assert(pData && Object.keys(pData).length > 200, 'ATLAS_PERSON_SOURCES exposes >200 primary-sourced entries');
      assert.strictEqual(
        ctrl._milestoneSourceHtml(pData.dufu, 4).replace(/<[^>]+>/g, ''),
        '据《旧唐书》卷190下 《新唐书》卷201',
        'dufu bio source renders primary works and chapters cleanly'
      );
      assert.strictEqual(ctrl._milestoneSourceNeedsTooltip(pData.dufu, 4), false, 'dufu needs no tooltip');
      assert.strictEqual(
        ctrl._milestoneSourceHtml(pData.chairong, 4).replace(/<[^>]+>/g, ''),
        '据《旧五代史》卷114–119',
        'chairong preserves chapter range 卷114–119'
      );
      assert.strictEqual(
        ctrl._milestoneSourceHtml(pData.anshi, 4).replace(/<[^>]+>/g, ''),
        '据《资治通鉴》卷217–222',
        'anshi preserves chapter range 卷217–222'
      );
      const chibiHtml = ctrl._milestoneSourceHtml(pData.chibi, 4);
      assert.strictEqual(
        chibiHtml.replace(/<[^>]+>/g, ''),
        '据《三国志》卷1、32、35、47等 《资治通鉴》卷65–66',
        'chibi caps per-work chapters at 4 with trailing 等'
      );
      assert(!chibiHtml.includes('<a '), 'person bio source line renders plain text with no external URLs');
      assert.strictEqual(ctrl._milestoneSourceNeedsTooltip(pData.chibi, 4), true, 'chibi triggers full-citation tooltip');
      assert.strictEqual(
        ctrl._milestoneSourceText(pData.chibi),
        '据《三国志》卷1、32、35、47、54 《资治通鉴》卷65–66',
        'chibi full-citation tooltip preserves all 5 chapters'
      );
      assert.strictEqual(
        ctrl._milestoneSourceHtml(pData.yuxi, 4).replace(/<[^>]+>/g, ''),
        '据《资治通鉴》卷9、36、41、60等 《史记》卷81',
        'yuxi parses chained chapters and caps at 4 per work'
      );
      assert.strictEqual(ctrl._milestoneSourceNeedsTooltip(pData.yuxi, 4), true, 'yuxi triggers full-citation tooltip');
      assert.strictEqual(
        ctrl._milestoneSourceHtml(pData.qingming, 4).replace(/<[^>]+>/g, ''),
        '据《清明上河图历代题跋》 《天水冰山录》 等',
        'qingming preserves full colophon work title'
      );
      assert.strictEqual(pData.dengxiaoping, undefined, 'secondary-only modern person entries stay excluded');

      const loreKids = [];
      const mockLoreEl = {
        classList: { contains: () => false },
        querySelectorAll: () => loreKids.filter((k) => k.className === 'ev-src'),
        appendChild(n) {
          n.parent = this;
          loreKids.push(n);
        },
      };
      const makeBioNode = () => ({
        className: '',
        innerHTML: '',
        title: '',
        remove() {
          const i = this.parent.kids ? this.parent.kids.indexOf(this) : loreKids.indexOf(this);
          if (i >= 0) loreKids.splice(i, 1);
        },
      });
      const bioSaved = {
        _id: ctrl._id,
        locale: ctrl.locale,
        activePerson: ctrl.activePerson,
        _applyZhHantDom: ctrl._applyZhHantDom,
        document: sandbox.document,
        personSources: sandbox.window.ATLAS_PERSON_SOURCES,
      };
      try {
        let zhHantCalls = 0;
        ctrl._id = (id) => (id === 'genealogy-lore' ? mockLoreEl : bioSaved._id.call(ctrl, id));
        sandbox.document = { ...(bioSaved.document || {}), createElement: makeBioNode };
        sandbox.window.ATLAS_PERSON_SOURCES = pData;
        ctrl._applyZhHantDom = () => {
          zhHantCalls += 1;
        };
        ctrl.activePerson = { isMulti: false, profiles: [{ key: 'chibi' }] };

        ctrl.locale = 'zh';
        ctrl._syncPersonBioSource({ key: 'chibi' });
        ctrl._syncPersonBioSource({ key: 'chibi' });
        assert.strictEqual(loreKids.length, 1, 'zh: repeated _syncPersonBioSource stays idempotent with 1 .ev-src');
        assert.strictEqual(
          loreKids[0].title,
          ctrl._milestoneSourceText(pData.chibi),
          'chibi .ev-src sets full-citation tooltip title'
        );

        ctrl.locale = 'zh-tw';
        ctrl._syncPersonBioSource({ key: 'dufu' });
        assert.strictEqual(loreKids.length, 1, 'zh-tw: replaces .ev-src cleanly');
        assert.strictEqual(zhHantCalls, 1, 'zh-tw: converts .ev-src DOM node to Traditional Chinese');
        assert(!loreKids[0].title, 'dufu needs no tooltip title');

        ctrl.locale = 'en';
        ctrl._syncPersonBioSource({ key: 'dufu' });
        assert.strictEqual(loreKids.length, 0, 'en: clears .ev-src and renders none');

        ctrl.locale = 'zh';
        ctrl.activePerson = { isMulti: true, profiles: [{ key: 'dufu' }, { key: 'libai' }] };
        ctrl._syncPersonBioSource({ key: 'dufu' });
        assert.strictEqual(loreKids.length, 0, 'multi-person mode: renders no single-profile bio source');
      } finally {
        ctrl._id = bioSaved._id;
        ctrl.locale = bioSaved.locale;
        ctrl.activePerson = bioSaved.activePerson;
        ctrl._applyZhHantDom = bioSaved._applyZhHantDom;
        sandbox.document = bioSaved.document;
        sandbox.window.ATLAS_PERSON_SOURCES = bioSaved.personSources;
      }
    }

    // Discussion #297 regression check: Event Storyline Mod (点事溯局 · ?event=anshi)
    {
      const anshiProf = ctrl._resolvePersonProfile('anshi');
      assert(
        anshiProf && anshiProf.isStory === true && Array.isArray(anshiProf.stops) && anshiProf.stops.length === 10,
        'anshi must resolve as an Event Storyline (isStory: true) with 10 chronological stops (#297)'
      );
      assert.strictEqual(
        ctrl._resolvePersonProfile('安史之乱')?.key,
        'anshi',
        '_resolvePersonProfile("安史之乱") must resolve to the anshi storyline profile'
      );
      for (const sq of ['安史之乱', '安史', 'An Lushan Rebellion', 'anshizhiluan']) {
        const sqHits = ctrl._queryQuickSearch(sq);
        assert(
          sqHits.length > 0 && sqHits[0].kind === 'story' && sqHits[0].storyKey === 'anshi',
          `Quick search for "${sq}" must surface the An-Shi storyline (kind="story") at index 0`
        );
      }
      const anshiEvs = ctrl._collectPersonEvents(anshiProf);
      assert.strictEqual(anshiEvs.length, 10, 'anshi storyline must collect all 10 stops');
      assert(
        Array.isArray(anshiProf.camps) &&
          anshiProf.camps.length === 2 &&
          anshiEvs.filter((e) => Boolean(e.actZh)).length === 3,
        'anshi storyline must define 2 opposing camps and 3 act section dividers'
      );
      assert(
        anshiEvs[6].siteZh === '睢阳' && !anshiEvs[6].fromCoord && Array.isArray(anshiEvs[7].fromCoord),
        'Stop 7 (Suiyang siege) must be stationary while Stop 8 (Lingwu -> Chang’an) has fromCoord (#297)'
      );
      assert(
        Array.isArray(anshiEvs[2].prongs) &&
          anshiEvs[2].fromStopIdx === 1 &&
          Array.isArray(anshiEvs[7].prongs) &&
          anshiEvs[7].fromStopIdx === 5 &&
          Array.isArray(anshiEvs[8].prongs) &&
          anshiEvs[8].fromStopIdx === -1,
        'Two-camp battle stops (Tongguan, Chang’an, Yecheng) must distinguish explicit predecessor stops from unnumbered camp beads'
      );
      const tangDyn = dynasties.find((d) => d.key === 'tang');
      const m755 = tangDyn.milestones.find((m) => m.year === 755);
      const m756 = tangDyn.milestones.find((m) => m.year === 756);
      const st755 = ctrl._findStoryForMilestone(tangDyn, m755);
      assert(
        st755 && st755.key === 'anshi' && st755.stopIdx === -1,
        'Only the 755 outbreak milestone should expose the canonical [始末] storyline entry (#297)'
      );
      assert.strictEqual(
        ctrl._findStoryForMilestone(tangDyn, m756),
        null,
        'Subsequent An-Shi milestones (e.g., 756) must not repeat the [始末] badge (#297)'
      );
      ctrl.openPersonChronicle('anshi', 2);
      const stParams = ctrl._urlStateParams();
      assert.strictEqual(stParams.get('event'), 'anshi', 'Storyline deep-link must use ?event=anshi (#297)');
      assert.strictEqual(stParams.get('stop'), '2', 'Storyline active stop must serialize 0-based ?stop=2 (#297)');
      assert.strictEqual(stParams.has('person'), false, 'Storyline deep-link must not emit ?person=anshi (#297)');
      ctrl.closeGenealogyCard();

      const jingkangProf = ctrl._resolvePersonProfile('jingkang');
      assert(
        jingkangProf && jingkangProf.isStory === true && Array.isArray(jingkangProf.stops) && jingkangProf.stops.length === 10,
        'jingkang must resolve as an Event Storyline (isStory: true) with 10 chronological stops'
      );
      for (const sq of ['靖康之变', '靖康', '建炎南渡', 'jingkang', 'jingkangzhibian']) {
        const sqHits = ctrl._queryQuickSearch(sq);
        assert(
          sqHits.length > 0 && sqHits[0].kind === 'story' && sqHits[0].storyKey === 'jingkang',
          `Quick search for "${sq}" must surface the Jingkang storyline (kind="story") at index 0`
        );
      }
      const beisongDyn = dynasties.find((d) => d.key === 'beisong');
      const nansongDyn = dynasties.find((d) => d.key === 'nansong');
      const mBs1127 = beisongDyn.milestones.find((m) => m.year === 1127);
      const mNs1127 = nansongDyn.milestones.find((m) => m.year === 1127);
      assert(
        ctrl._findStoryForMilestone(beisongDyn, mBs1127)?.key === 'jingkang' &&
          ctrl._findStoryForMilestone(nansongDyn, mNs1127) === null,
        'Only the single canonical Northern Song 1127 (靖康之变) milestone must expose the [始末] storyline entry'
      );

      const chuhanProf = ctrl._resolvePersonProfile('chuhan');
      assert(
        chuhanProf && chuhanProf.isStory === true && Array.isArray(chuhanProf.stops) && chuhanProf.stops.length === 10,
        'chuhan must resolve as an Event Storyline (isStory: true) with 10 chronological stops'
      );
      for (const sq of ['楚汉之争', '楚汉', '楚汉争霸', '鸿门宴', '霸王别姬', 'chuhan']) {
        const sqHits = ctrl._queryQuickSearch(sq);
        assert(
          sqHits.length > 0 && sqHits[0].kind === 'story' && sqHits[0].storyKey === 'chuhan',
          `Quick search for "${sq}" must surface the Chu-Han storyline (kind="story") at index 0`
        );
      }

      // The map card's picker only ranks eligible single-person results.
      {
        const results = (q, excluded = ['libai']) => ctrl._queryQuickSearch(q, new Set(excluded));
        const du = results('杜甫');
        assert(du.some((item) => item.personProfile?.key === 'dufu'), 'Compare must find Du Fu');
        const su = results('Su Shi');
        assert(su.some((item) => item.personProfile?.key === 'sushi'), 'Compare must find cross-era figures by English name');
        for (const items of [du, su, results('李'), results('李白'), results('传国玉玺'), results('楚汉之争')]) {
          assert(items.every(({ kind, personProfile: p }) =>
            kind === 'person' && p?.key !== 'libai' && !p?.isRelic && !p?.isStory),
          'Compare must exclude selected people, relics, stories, and other result kinds');
        }
        assert(!results('杜甫', ['libai', 'dufu']).some((item) => item.personProfile?.key === 'dufu'));
        assert(results('李白 杜甫').every((item) => item.kind !== 'multi_person'));
        assert(ctrl._queryQuickSearch('李白 杜甫').some((item) => item.kind === 'multi_person'),
          'Compare must not change the normal multi-person search syntax');
        if (typeof ctrl._getCompareSuggestions === 'function') {
          const prevPerson = ctrl.activePerson;
          ctrl.activePerson = { profiles: [{ key: 'adhoc_汉成帝', zh: '汉成帝' }] };
          assert(
            ctrl._comparisonProfiles() === null,
            'Compare must not offer a button for non-shareable adhoc_* monarch profiles'
          );
          ctrl.activePerson = { profiles: [ctrl._resolvePersonProfile('libai')] };
          const sug = ctrl._getCompareSuggestions(3);
          assert(
            sug.length === 3 &&
              new Set(sug.map((s) => s.personProfile?.key)).size === 3 &&
              sug.some((s) => s.personProfile?.key === 'dufu') &&
              sug.every((s) => s.kind === 'person' && s.personProfile?.key && s.personProfile.key !== 'libai' && !s.personProfile.isStory && !s.personProfile.isRelic),
            'Compare suggestions must return 3 distinct eligible person candidates excluding the active person'
          );
          const prevCompare = ctrl._personCompare;
          const suggest = (anchor, stopYear, selected = []) => {
            const keys = [anchor, ...selected];
            ctrl.activePerson = { profiles: keys.map((key) => ctrl._resolvePersonProfile(key)) };
            ctrl._personCompare = { keys: new Set(keys), stopYear };
            return ctrl._getCompareSuggestions().map((item) => item.personProfile);
          };
          try {
            const huangzhou = suggest('sushi', 1080);
            const changzhou = suggest('sushi', 1101);
            assert.strictEqual(huangzhou.map((p) => p.key).join(','), 'shenkuo,simaguang,xuxiake',
              'Huangzhou recommendations should prioritize 1080 candidates and retain a cross-era choice');
            assert.strictEqual(changzhou.map((p) => p.key).join(','), 'wanyanaguda,liqingzhao,xuxiake',
              'A different selected stop should use its own year');
            assert(!suggest('sushi', 1080, ['shenkuo']).some((p) => p.key === 'shenkuo'));
            const bce = suggest('liubang', -206);
            assert.strictEqual(bce[0].key, 'xiangyu',
              'Han Xin’s placeholder birth date should not outrank a documented BCE lifespan');
            const lateQing = suggest('cixi', 1900);
            assert(lateQing.some((p) => p.dynastyKey === 'qing'), 'Historical recommendations include Qing figures');
            assert(lateQing.every((p) => p.dynastyKey !== 'roc' && p.dynastyKey !== 'prc'),
              'The historical-stop ranking does not suggest figures from later eras');
            assert.strictEqual(suggest('sunzhongshan', 1912).map((p) => p.key).join(','),
              suggest('sunzhongshan').map((p) => p.key).join(','),
              'Post-Qing routes keep the existing overview ranking');
            assert(results('孙中山').some((item) => item.personProfile?.key === 'sunzhongshan'),
              'The era cutoff does not suppress existing people in typed compare search');

            const session = ctrl._personCompare;
            const input = { value: '' };
            let renders = 0;
            let hidden = false;
            let interacting = false;
            const chip = {};
            const list = {
              classList: { contains: () => hidden },
              contains: (target) => target === chip,
              matches: () => interacting,
            };
            const refreshCtrl = Object.assign(Object.create(ControllerClass.prototype), {
              _personCompare: session,
              _id: (id) => id === 'inp-map-search' ? input : list,
              _renderQuickSearchDropdown: () => renders++,
            });
            const prevDocument = sandbox.document;
            try {
              sandbox.document = { activeElement: input };
              refreshCtrl._refreshCompareSuggestions(session);
              refreshCtrl._refreshCompareSuggestions({ ...session });
              input.value = '李';
              refreshCtrl._refreshCompareSuggestions(session);
              input.value = '';
              sandbox.document.activeElement = chip;
              refreshCtrl._refreshCompareSuggestions(session);
              sandbox.document.activeElement = input;
              interacting = true;
              refreshCtrl._refreshCompareSuggestions(session);
              interacting = false;
              hidden = true;
              refreshCtrl._refreshCompareSuggestions(session);
              hidden = false;
              refreshCtrl._personCompare = null;
              refreshCtrl._refreshCompareSuggestions(session);
              assert.strictEqual(renders, 1, 'Late lore refresh must not disrupt typing, focus, or a closed picker');
            } finally {
              sandbox.document = prevDocument;
            }
          } finally {
            ctrl.activePerson = prevPerson;
            ctrl._personCompare = prevCompare;
          }
        }
      }

      const qintongyiProf = ctrl._resolvePersonProfile('qintongyi');
      assert(
        qintongyiProf && qintongyiProf.isStory === true && Array.isArray(qintongyiProf.stops) && qintongyiProf.stops.length === 10,
        'qintongyi must resolve as an Event Storyline (isStory: true) with 10 chronological stops'
      );
      assert(
        !loreData.HISTORICAL_JOURNEYS.some((j) => j.key === 'qinshihuang') &&
          !ctrl._resolvePersonProfile('qinshihuang').journeyKey,
        'The Qin unification is told by the qintongyi storyline, not a Qin Shi Huang journey'
      );
      for (const sq of ['秦灭六国', '扫六合', '六王毕', 'qinmieliuguo', 'qintongyi']) {
        const sqHits = ctrl._queryQuickSearch(sq);
        assert(
          sqHits.length > 0 && sqHits[0].kind === 'story' && sqHits[0].storyKey === 'qintongyi',
          `Quick search for "${sq}" must surface the Qin unification storyline (kind="story") at index 0`
        );
      }
      const zhanguoDyn = dynasties.find((d) => d.key === 'zhanguo');
      assert.strictEqual(
        ctrl._findStoryForMilestone(zhanguoDyn, zhanguoDyn.milestones.find((m) => m.year === -230))?.key,
        'qintongyi',
        'The 230 BCE fall of Han must carry the [始末] entry for the Qin unification storyline'
      );

      const changzhengProf = ctrl._resolvePersonProfile('changzheng');
      assert(
        changzhengProf && changzhengProf.isStory === true && Array.isArray(changzhengProf.stops) && changzhengProf.stops.length === 10,
        'changzheng must resolve as an Event Storyline (isStory: true) with 10 chronological stops'
      );
      for (const sq of ['红军长征', '长征', '四渡赤水', '飞夺泸定桥', 'changzheng', 'Long March']) {
        const sqHits = ctrl._queryQuickSearch(sq);
        assert(
          sqHits.length > 0 && sqHits[0].kind === 'story' && sqHits[0].storyKey === 'changzheng',
          `Quick search for "${sq}" must surface the Long March storyline (kind="story") at index 0`
        );
      }
      const rocDyn = dynasties.find((d) => d.key === 'roc');
      assert.strictEqual(
        ctrl._findStoryForMilestone(rocDyn, rocDyn.milestones.find((m) => m.year === 1935))?.key,
        'changzheng',
        'The 1935 Zunyi Conference milestone must carry the [始末] entry for the Long March storyline'
      );

      const taipingProf = ctrl._resolvePersonProfile('taiping');
      assert(
        taipingProf && taipingProf.isStory === true && Array.isArray(taipingProf.stops) && taipingProf.stops.length === 10,
        'taiping must resolve as an Event Storyline (isStory: true) with 10 chronological stops'
      );
      for (const sq of ['太平天国', '太平', '金田起义', '天京事变', 'taiping', 'Taiping Rebellion']) {
        const sqHits = ctrl._queryQuickSearch(sq);
        assert(
          sqHits.length > 0 && sqHits[0].kind === 'story' && sqHits[0].storyKey === 'taiping',
          `Quick search for "${sq}" must surface the Taiping storyline (kind="story") at index 0`
        );
      }
      const qingDynForStory = dynasties.find((d) => d.key === 'qing');
      assert.strictEqual(
        ctrl._findStoryForMilestone(qingDynForStory, qingDynForStory.milestones.find((m) => m.year === 1851))?.key,
        'taiping',
        'The 1851 Jintian Uprising milestone must carry the single canonical [始末] entry for Taiping'
      );
      for (const otherY of [1853, 1856, 1864]) {
        assert.strictEqual(
          ctrl._findStoryForMilestone(qingDynForStory, qingDynForStory.milestones.find((m) => m.year === otherY)),
          null,
          `Qing milestone ${otherY} must not duplicate the taiping [始末] badge`
        );
      }

      const jingnanProf = ctrl._resolvePersonProfile('jingnan');
      assert(
        jingnanProf && jingnanProf.isStory === true && Array.isArray(jingnanProf.stops) && jingnanProf.stops.length === 7,
        'jingnan must resolve as an Event Storyline (isStory: true) with 7 chronological stops'
      );
      for (const sq of ['靖难之役', '靖难', '金川门之变', 'jingnan', 'Jingnan Campaign']) {
        const sqHits = ctrl._queryQuickSearch(sq);
        assert(
          sqHits.length > 0 && sqHits[0].kind === 'story' && sqHits[0].storyKey === 'jingnan',
          `Quick search for "${sq}" must surface the Jingnan storyline (kind="story") at index 0`
        );
      }
      const mingDynForStory = dynasties.find((d) => d.key === 'ming');
      assert.strictEqual(
        ctrl._findStoryForMilestone(mingDynForStory, mingDynForStory.milestones.find((m) => m.year === 1399))?.key,
        'jingnan',
        'The 1399 Jingnan Uprising milestone must carry the single canonical [始末] entry for Jingnan'
      );
      assert.strictEqual(
        ctrl._findStoryForMilestone(mingDynForStory, mingDynForStory.milestones.find((m) => m.year === 1402)),
        null,
        'Ming milestone 1402 must not duplicate the jingnan [始末] badge'
      );

      const chibiProf = ctrl._resolvePersonProfile('chibi');
      assert(
        chibiProf && chibiProf.isStory === true && Array.isArray(chibiProf.stops) && chibiProf.stops.length === 8,
        'chibi must resolve as an Event Storyline (isStory: true) with 8 chronological stops'
      );
      for (const sq of ['赤壁之战', '赤壁', '火烧赤壁', 'chibi', 'Battle of Red Cliffs']) {
        const sqHits = ctrl._queryQuickSearch(sq);
        assert(
          sqHits.length > 0 && sqHits[0].kind === 'story' && sqHits[0].storyKey === 'chibi',
          `Quick search for "${sq}" must surface the Battle of Red Cliffs storyline (kind="story") at index 0`
        );
      }
      const donghanDynForStory = dynasties.find((d) => d.key === 'donghan');
      assert.strictEqual(
        ctrl._findStoryForMilestone(donghanDynForStory, donghanDynForStory.milestones.find((m) => m.year === 208))?.key,
        'chibi',
        'The 208 Battle of Red Cliffs milestone must carry the single canonical [始末] entry for Chibi'
      );
      for (const otherY of [207, 211]) {
        assert.strictEqual(
          ctrl._findStoryForMilestone(donghanDynForStory, donghanDynForStory.milestones.find((m) => m.year === otherY)),
          null,
          `Donghan milestone ${otherY} must not duplicate the chibi [始末] badge`
        );
      }

      // Universal Event Storyline (`isStory: true`) invariants:
      // 1) Must declare `dynastyKey` and a 2-char Chinese stem alias searchable as `kind: "story"`.
      // 2) Must map to EXACTLY ONE `[始末]` milestone across all dynasties in `_findStoryForMilestone`.
      const allStoryProfiles = (loreData.PERSON_PROFILES || []).filter((p) => p && p.isStory);
      assert(allStoryProfiles.length >= 5, 'Expected at least 5 Event Storylines (anshi, jingkang, qintongyi, chuhan, changzheng)');
      for (const sp of allStoryProfiles) {
        assert(
          typeof sp.dynastyKey === 'string' && dynasties.some((d) => d.key === sp.dynastyKey),
          `Storyline "${sp.key}" must specify a valid dynastyKey in PERSON_PROFILES`
        );
        const twoCharStem = (sp.aliases || []).find((a) => /^[\u4e00-\u9fa5]{2}$/.test(a));
        assert(
          twoCharStem,
          `Storyline "${sp.key}" (${sp.zh}) must include a 2-character Chinese stem alias in PERSON_PROFILES.aliases`
        );
        const stemHits = ctrl._queryQuickSearch(twoCharStem);
        assert(
          stemHits.length > 0 && stemHits[0].kind === 'story' && stemHits[0].storyKey === sp.key,
          `2-char stem alias "${twoCharStem}" must rank storyline "${sp.key}" (kind="story") first in quick search`
        );
        let badgeCount = 0;
        for (const d of dynasties) {
          for (const m of d.milestones || []) {
            if (ctrl._findStoryForMilestone(d, m)?.key === sp.key) badgeCount++;
          }
        }
        assert.strictEqual(
          badgeCount,
          1,
          `Storyline "${sp.key}" (${sp.zh}) must have EXACTLY 1 [始末] milestone badge in _findStoryForMilestone (found ${badgeCount})`
        );
      }

      // Xuanzang's curated route must preserve the locations and chronology while
      // distinguishing the documented companions and the two assemblies.
      ctrl.openPersonChronicle('xuanzang', -1);
      const xuanzangStops = ctrl.activePerson.events.filter((e) => e.src === 'J');
      assert.strictEqual(xuanzangStops.length, 12, 'Xuanzang keeps the twelve existing stops');
      const xuanzangDeparture = xuanzangStops.find((e) => e.year === 627 && e.siteZh === '长安');
      const xuanzangGuazhou = xuanzangStops.find((e) => e.year === 627 && e.siteZh === '瓜州');
      const xuanzangKannauj = xuanzangStops.find((e) => e.year === 642 && e.siteZh === '曲女城');
      assert(xuanzangDeparture && xuanzangDeparture.textZh.includes('秦州僧孝达同行') &&
        xuanzangDeparture.textEn.includes('with the monk Xiaoda'), 'The departure was not a literal solo journey');
      assert(xuanzangGuazhou && xuanzangGuazhou.textZh.includes('分别后独行') &&
        xuanzangGuazhou.textZh.includes('绕过第五烽') && xuanzangGuazhou.textEn.includes('bypassing the fifth'),
        'Guazhou must distinguish the guided crossing from the subsequent solo travel');
      assert(xuanzangKannauj && xuanzangKannauj.textZh.includes('会后另赴钵罗耶伽无遮大施') &&
        xuanzangKannauj.textEn.includes('separate grand almsgiving at Prayaga'),
        'Kannauj debate and Prayaga almsgiving must remain distinct');
      assert.strictEqual(xuanzangKannauj.journeySourceKey, 'journey:xuanzang:642');
      assert.deepStrictEqual(Array.from(xuanzangKannauj.coord), [79.92, 27.05]);
      ctrl.closeGenealogyCard();

      ctrl.openPersonChronicle('sushi', 5);
      const sushiEvs = ctrl.activePerson.events;
      assert.strictEqual(
        ctrl._getSoloStepOriginCoord(ctrl.activePerson, sushiEvs, 1, sushiEvs[1]),
        null,
        'Co-located consecutive stops (Meizhou #1 -> Meizhou #2) must not draw a redundant movement vector'
      );
      const mizhouOrigin = ctrl._getSoloStepOriginCoord(ctrl.activePerson, sushiEvs, 5, sushiEvs[5]);
      assert(
        Array.isArray(mizhouOrigin) && mizhouOrigin[0] === sushiEvs[4].coord[0] && mizhouOrigin[1] === sushiEvs[4].coord[1],
        'Solo person step 6 (Mizhou) must resolve step 5 (Hangzhou) as its single-step movement origin'
      );
      ctrl.closeGenealogyCard();

      ctrl.openPersonChronicle(['libai', 'dufu', 'gaoshi'], -1);
      const ldgEvs = ctrl.activePerson.events;
      const luoyangIdx = ldgEvs.findIndex(
        (e) => e.isSharedEncounter && e.year === 744 && e.siteZh === '洛阳'
      );
      const suiyangIdx = ldgEvs.findIndex(
        (e) => e.isSharedEncounter && e.year === 744 && e.siteZh === '睢阳'
      );
      assert(luoyangIdx >= 0 && suiyangIdx >= 0, 'Must locate 744 Luoyang and 744 Suiyang encounters');
      ctrl.selectPersonEvent(luoyangIdx, false);
      const luoyangLegs = ctrl._getMultiStepLegs(ctrl.activePerson, luoyangIdx, ldgEvs[luoyangIdx]);
      assert.strictEqual(
        luoyangLegs.length,
        2,
        '744 Luoyang shared encounter (Li Bai x Du Fu) must resolve 2 converging single-step legs'
      );
      assert(
        luoyangLegs[0].originIdx >= 0 &&
          !ldgEvs[luoyangLegs[0].originIdx].isSharedEncounter &&
          ldgEvs[luoyangLegs[0].originIdx].personKey === 'libai',
        'Li Bai leg into 744 Luoyang must anchor to his solo 742 Chang’an pin rather than the later 752 Du Fu x Gao Shi shared pin'
      );
      const suiyangLegs = ctrl._getMultiStepLegs(ctrl.activePerson, suiyangIdx, ldgEvs[suiyangIdx]);
      assert.strictEqual(
        suiyangLegs.length,
        3,
        '744 Suiyang 3-way encounter (Li Bai x Du Fu x Gao Shi) must resolve 3 converging legs'
      );
      assert(
        suiyangLegs[0].bias < 0 && suiyangLegs[1].bias > 0 && suiyangLegs[2].bias === 0,
        'Co-origin legs (Li Bai & Du Fu from Luoyang -> Suiyang) must have opposite curve bias while Gao Shi (from Jizhou) has 0 bias'
      );
      assert.strictEqual(
        ctrl._getNavigablePersonEventIdxs().length,
        ldgEvs.length,
        'By default _getNavigablePersonEventIdxs must include all multi-person events'
      );
      const prevSvgNode = ctrl._svgNode;
      const prevGrpJourney = ctrl.grpJourney;
      const prevTypo = ctrl._rescaleSvgTypography;
      const prevLoc = ctrl.locale;
      const recordedSvg = [];
      try {
        ctrl.locale = 'zh';
        ctrl.grpJourney = { innerHTML: '', querySelectorAll: () => [] };
        ctrl._rescaleSvgTypography = () => {};
        ctrl._svgNode = (tag, attrs = {}) => {
          const node = {
            tag,
            attrs,
            style: {},
            dataset: {},
            textContent: '',
            appendChild() {},
            setAttribute(k, v) {
              this.attrs[k] = v;
            },
          };
          recordedSvg.push(node);
          return node;
        };
        ctrl.selectPersonEvent(-1, false);
        const multiNums = recordedSvg.filter((n) => n.attrs && n.attrs.class === 'jn-num');
        assert(
          multiNums.length >= 10,
          `Multi-person overview must render numbered map pins (.jn-num), got ${multiNums.length}`
        );
        assert.strictEqual(
          ControllerClass.PERSON_TRACK_PALETTE[0],
          '#9e3a26',
          'PERSON_TRACK_PALETTE must use muted mineral pigment tones'
        );

        // Simultaneous peer coordinate anchors on multi-person single step (e.g. Du Fu 759 Qinzhou -> Li Bai @ Baidicheng)
        recordedSvg.length = 0;
        const qinzhouIdx = ldgEvs.findIndex((e) => e.year === 759 && e.siteZh === '秦州');
        assert(qinzhouIdx >= 0, 'Must locate 759 Qinzhou stop in Li Bai x Du Fu x Gao Shi');
        ctrl.selectPersonEvent(qinzhouIdx, false);
        const ldgSyncAnchors = ctrl._getSimultaneousPeerAnchors(
          ctrl.activePerson,
          qinzhouIdx,
          ctrl.activePerson.events[qinzhouIdx]
        );
        assert(
          ldgSyncAnchors.some((a) => a.profile.key === 'libai' && a.ev.siteZh.includes('白帝')) &&
            ldgSyncAnchors.some((a) => a.profile.key === 'gaoshi' && a.ev.siteZh.includes('扬州')),
          'At 759 CE Qinzhou (Du Fu), _getSimultaneousPeerAnchors must anchor Li Bai at Baidicheng (759) and Gao Shi at Yangzhou (757)'
        );
        const peerSyncLabels = recordedSvg.filter(
          (n) => n.attrs && String(n.attrs.class || '').includes('is-peer-sync-label')
        );
        assert(
          peerSyncLabels.some((n) => n.textContent.includes('白帝城·李白')),
          'Single-step map must light up simultaneous peer coordinate with concise "<City>·<Name>" label'
        );
        ctrl.closeGenealogyCard();

        // Chronological tie-break: Liu Bang @ Xianyang (206 BCE, stop 4) must anchor Xiang Yu at prior Julu (207 BCE) rather than future Chenxian
        const prevId = ctrl._id;
        const fakeHeading = { innerHTML: '', textContent: '' };
        const fakeSub = { innerHTML: '' };
        const fakeLore = {
          innerHTML: '',
          classList: {
            hidden: true,
            add(c) {
              if (c === 'is-hidden') this.hidden = true;
            },
            remove(c) {
              if (c === 'is-hidden') this.hidden = false;
            },
          },
          querySelectorAll: () => [],
        };
        const fakeBody = { scrollTop: 99 };
        const prevDoc = sandbox.document;
        try {
          sandbox.document = {
            createElement: () => ({
              className: '',
              dataset: {},
              style: { setProperty() {} },
              innerHTML: '',
              addEventListener() {},
              querySelector: () => null,
              querySelectorAll: () => [],
              scrollIntoView() {
                fakeBody.scrollTop = 500;
              },
            }),
          };
          const fakeTimeline = {
            innerHTML: '',
            children: [],
            appendChild(ch) {
              this.children.push(ch);
            },
          };
          ctrl._id = (id) => {
            if (id === 'genealogy-heading') return fakeHeading;
            if (id === 'genealogy-sub') return fakeSub;
            if (id === 'genealogy-lore') return fakeLore;
            if (id === 'genealogy-timeline') return fakeTimeline;
            if (id === 'genealogy-body') return fakeBody;
            return null;
          };
          ctrl.openPersonChronicle(['liubang', 'xiangyu'], -1);
          assert(
            fakeHeading.innerHTML.includes('mp-title-person') &&
              !fakeHeading.innerHTML.includes('mp-title-solo') &&
              !fakeHeading.innerHTML.includes('mp-title-remove'),
            'Multi-person #genealogy-heading must render read-only person labels without solo/remove buttons'
          );
          assert(
            fakeSub.innerHTML.includes('act-person-overview') &&
              fakeSub.innerHTML.includes('is-hidden') &&
              !fakeSub.innerHTML.includes('act-person-shared-only'),
            'Multi-person #genealogy-sub must keep #act-person-overview hidden in overview mode and exclude act-person-shared-only'
          );
          assert(
            fakeLore.classList.hidden === false &&
              fakeLore.innerHTML.includes('同世交集') &&
              fakeLore.innerHTML.includes('mp-span-chart') &&
              fakeLore.innerHTML.includes('际会：') &&
              fakeLore.innerHTML.includes('mp-meet-stop') &&
              !fakeLore.innerHTML.includes('mp-inline-link') &&
              !fakeLore.innerHTML.includes('is-shared-jump'),
            'Multi-person #genealogy-lore must render Co-Lifespan ruler (同世交集) and static encounter labels (际会：) without inline jump buttons'
          );
          assert.strictEqual(
            fakeBody.scrollTop,
            0,
            'Multi-person overview open must keep scrollTop at 0 instead of clipping top rows via firstSharedLi.scrollIntoView'
          );
          const lxEvs = ctrl.activePerson.events;
          const xianyangIdx = lxEvs.findIndex(
            (e) => e.personKey === 'liubang' && e.siteZh.includes('咸阳')
          );
          const xyAnchors = ctrl._getSimultaneousPeerAnchors(
            ctrl.activePerson,
            xianyangIdx,
            lxEvs[xianyangIdx]
          );
          assert(
            xyAnchors.length === 1 && xyAnchors[0].ev.siteZh.includes('巨鹿'),
            'At Liu Bang’s entry into Xianyang (206 BCE), Xiang Yu’s simultaneous anchor must be prior Julu (207 BCE) rather than future Chenxian'
          );

          // 1. 2-person incomplete (Liu Bang × Han Xin): no overlap/Gantt, preserve Liu Bang's known dates + Han Xin's ?—前196 + encounters
          ctrl.openPersonChronicle(['liubang', 'hanxin'], -1);
          assert(
            fakeLore.innerHTML.includes('生卒并观') &&
              fakeLore.innerHTML.includes('刘邦') &&
              fakeLore.innerHTML.includes('前256—前195') &&
              fakeLore.innerHTML.includes('韩信') &&
              fakeLore.innerHTML.includes('？—前196') &&
              fakeLore.innerHTML.includes('际会：'),
            'Incomplete-date comparison must show concise Lifespans header preserving available dates for all compared people and attested encounters'
          );
          assert(
            !fakeLore.innerHTML.includes('共处 ') &&
              !fakeLore.innerHTML.includes('不计算共处年数') &&
              !fakeLore.innerHTML.includes('mp-span-overlap') &&
              !fakeLore.innerHTML.includes('mp-span-chart'),
            'Incomplete-date comparison must not compute exact overlap, render verbose notice, or render a Gantt chart'
          );
          ctrl.locale = 'en';
          ctrl._renderPersonChronicleCard(false);
          assert(
            fakeLore.innerHTML.includes('Lifespans') &&
              fakeLore.innerHTML.includes('256–195 BCE') &&
              fakeLore.innerHTML.includes('?–196 BCE') &&
              !fakeLore.innerHTML.includes(' yrs (') &&
              !fakeLore.innerHTML.includes('mp-span-overlap') &&
              !fakeLore.innerHTML.includes('mp-span-chart'),
            'English incomplete-date comparison must preserve available dates and omit exact overlap/Gantt chart'
          );
          ctrl.locale = 'zh';

          // 2. 3-person mixed (Liu Bang × Xiang Yu × Han Xin): skip partial Gantt chart and list all three
          ctrl.openPersonChronicle(['liubang', 'xiangyu', 'hanxin'], -1);
          assert(
            !fakeLore.innerHTML.includes('mp-span-chart') &&
              !fakeLore.innerHTML.includes('mp-span-overlap') &&
              fakeLore.innerHTML.includes('前256—前195') &&
              fakeLore.innerHTML.includes('前232—前202') &&
              fakeLore.innerHTML.includes('？—前196'),
            'Mixed 3-person comparison must skip partial Gantt chart and show all three date spans in compact text'
          );

          // 3. Adhoc monarch fallback (Liu Bang × 汉和帝): adhoc monarch must show explicit fallback label instead of bare name
          const adhocMonarch = ctrl._resolvePersonProfile('汉和帝');
          assert(
            adhocMonarch && String(adhocMonarch.key || '').startsWith('adhoc_'),
            'Expected 汉和帝 to resolve as an adhoc_ monarch profile'
          );
          ctrl.openPersonChronicle(['liubang', '汉和帝'], -1);
          assert(
            !fakeLore.innerHTML.includes('mp-span-chart') &&
              !fakeLore.innerHTML.includes('mp-span-overlap') &&
              fakeLore.innerHTML.includes('前256—前195') &&
              fakeLore.innerHTML.includes('汉和帝') &&
              fakeLore.innerHTML.includes('（？—？）'),
            'Adhoc monarch comparison must exclude synthetic reign window and show explicit （？—？） fallback'
          );
          ctrl.locale = 'en';
          ctrl._renderPersonChronicleCard(false);
          assert(
            fakeLore.innerHTML.includes(' (?–?)') &&
              fakeLore.innerHTML.includes('256–195 BCE') &&
              !fakeLore.innerHTML.includes('mp-span-chart'),
            'English adhoc monarch comparison must show explicit (?–?) fallback'
          );
          ctrl.locale = 'zh';
        } finally {
          ctrl.locale = 'zh';
          ctrl._id = prevId;
          sandbox.document = prevDoc;
        }
        ctrl.closeGenealogyCard();

        // Curated journey & Batch 1–4B standalone/interactive biographies & reusable #genealogy-lore person bio card
        const journeyBioKeys = ['zhangqian', 'zhugeliang', 'liuyu', 'xuanzang', 'libai', 'sushi', 'wangyangming'];
        const batch1BioKeys = [
          'shangyang', 'baiqi', 'wangjian', 'wangben', 'qinshihuang', 'xiangyu',
          'liubang', 'hanxin', 'zhangliang', 'hanwudi', 'huoqubing', 'simaqian', 'wangmang',
          'liuxiu', 'banchao', 'caocao', 'hanxiandi', 'zhouyu',
          'liubei', 'sunquan', 'guanyu', 'simayi', 'zhangfei',
        ];
        const batch2BioKeys = [
          'yanghu', 'duyu', 'zuti', 'liukun', 'huanwen',
          'xiaoyan', 'gaohuan', 'yuwentai', 'yangjian', 'yangguang',
          'lishimin', 'wuzetian', 'tangxuanzong', 'dufu', 'gaoshi', 'baijuyi',
          'licunxu', 'chairong',
        ];
        const batch3BioKeys = [
          'zhaokuangyin', 'fanzhongyan', 'liyuanhao', 'simaguang', 'shenkuo',
          'zhaogou', 'yuefei', 'xinqiji', 'wentianxiang',
          'genghiskhan', 'kublaikhan', 'marcopolo',
          'zhuyuanzhang', 'zhudi', 'qijiguang', 'yudayou', 'huzongxian', 'hairui', 'zhangjuzheng', 'xuxiake', 'lizicheng',
          'huangtaiji', 'kangxi', 'yongzheng', 'qianlong', 'lihongzhang', 'zuozongtang',
          'sunzhongshan', 'maozedong',
        ];
        const batch4aBioKeys = [
          'mengzi', 'sunbin', 'quyuan', 'limu',
          'mengtian', 'lisi', 'chensheng',
          'hanwendi', 'xiaohe', 'weiqing', 'suwu',
          'lvbu', 'yuanshao', 'luxun', 'zhaoyun', 'jiangwei', 'dengai',
          'wangxizhi', 'xiean', 'xiexuan', 'taoyuanming', 'fujian',
          'xiaowendi', 'zuchongzhi', 'lidaoyuan',
        ];
        const batch4bBioKeys = [
          'lijing', 'weizheng', 'direnjie', 'wangwei', 'guoziyi', 'yanzhenqing', 'hanyu', 'liuzongyuan', 'liuyuxi', 'anlushan', 'huangchao',
          'liyu_nt', 'ouyangxiu', 'wanganshi', 'kouzhun', 'baozheng', 'liqingzhao', 'luyou', 'hanshizhong', 'yeluchucai',
          'xuda', 'zhenghe', 'yuqian', 'yuanchonghuan', 'zhengchenggong', 'nurhaci', 'linzexu', 'zengguofan', 'hongxiuquan', 'jiangjieshi', 'dengxiaoping',
        ];
        const batch5BioKeys = [
          'qinxiaogong', 'qinzhaoxiangwang', 'zhanghan', 'zhaogao', 'gongsunshu', 'dongzhuo', 'sunce',
          'zhonghui', 'simayan', 'wangjun', 'liuyuan', 'liuyao', 'simarui', 'shile', 'ranmin', 'wangmeng', 'juqumengxun',
          'tuobatao', 'songwendi', 'houjing', 'weixiaokuan', 'chenbaxian',
          'liyuan', 'doujiande', 'wangshichong', 'houjunji', 'anqingxu',
          'zhuwen', 'yelvabaoji', 'guowei', 'songzhenzong', 'zenggong', 'songhuizong', 'qinhui', 'zhuxi',
          'yuanchengzong', 'zhangshicheng', 'changyuchun', 'fengsheng', 'fuyoude', 'zhangxianzhong', 'wusangui', 'zhangzuolin',
        ];
        for (const pk of [...journeyBioKeys, ...batch1BioKeys, ...batch2BioKeys, ...batch3BioKeys, ...batch4aBioKeys, ...batch4bBioKeys, ...batch5BioKeys]) {
          const prof = ctrl._resolvePersonProfile(pk);
          assert(
            prof && typeof prof.descZh === 'string' && prof.descZh.length >= 40 && typeof prof.descEn === 'string' && prof.descEn.length >= 40,
            `Person profile "${pk}" must expose hydrated descZh and descEn`
          );
          assert(
            !/今|[（）()]/.test(prof.descZh) && !/[（）()]/.test(prof.descEn),
            `Person profile "${pk}" biography must use ancient place names without 今 or parentheses`
          );
        }
        // Full 100% PERSON_PROFILES biography completeness invariant
        for (const p of Object.values(sandbox.window.ATLAS_LORE_DATA.PERSON_PROFILES || {})) {
          const prof = ctrl._resolvePersonProfile(p.key);
          assert(
            prof && typeof prof.descZh === 'string' && prof.descZh.length >= 40 && typeof prof.descEn === 'string' && prof.descEn.length >= 40,
            `Every registered profile "${p.key}" must expose hydrated descZh and descEn`
          );
          if (!prof.isStory) {
            assert(
              !/今|[（）()]/.test(prof.descZh) && !/[（）()]/.test(prof.descEn),
              `Non-story profile "${p.key}" biography must omit 今 and parentheses`
            );
          }
        }
        {
          const prevId2 = ctrl._id;
          const prevDoc2 = sandbox.document;
          const prevLoc2 = ctrl.locale;
          const prevLoreLoaded = ctrl._isLoreDetailLoaded;
          const bioLore = {
            innerHTML: '',
            classList: {
              hidden: true,
              add(c) {
                if (c === 'is-hidden') this.hidden = true;
              },
              remove(c) {
                if (c === 'is-hidden') this.hidden = false;
              },
            },
            querySelectorAll: () => [],
          };
          const bioTimeline = {
            innerHTML: '',
            children: [],
            appendChild(ch) {
              this.children.push(ch);
            },
          };
          const bioBody = { scrollTop: 0 };
          let detailReady = true;
          try {
            sandbox.document = {
              createElement: () => ({
                className: '',
                dataset: {},
                style: { setProperty() {} },
                innerHTML: '',
                addEventListener() {},
                querySelector: () => null,
                querySelectorAll: () => [],
                scrollIntoView() {},
              }),
            };
            ctrl._id = (id) => {
              if (id === 'genealogy-lore') return bioLore;
              if (id === 'genealogy-timeline') return bioTimeline;
              if (id === 'genealogy-body') return bioBody;
              return null;
            };
            ctrl._isLoreDetailLoaded = () => detailReady;
            ctrl.locale = 'zh';
            ctrl.openPersonChronicle('zhangqian', -1);
            assert(
              !bioLore.classList.hidden &&
                bioLore.innerHTML.includes('人物小传') &&
                bioLore.innerHTML.includes('pass-lore-desc') &&
                bioLore.innerHTML.includes('凿空'),
              'Curated journey #genealogy-lore must render ZH biography inside .pass-lore-desc'
            );
            ctrl.locale = 'en';
            ctrl._renderPersonChronicleCard(true);
            assert(
              bioLore.innerHTML.includes('Biography') &&
                bioLore.innerHTML.includes('pass-lore-desc') &&
                bioLore.innerHTML.includes('Silk Road'),
              'Curated journey #genealogy-lore must render EN biography inside .pass-lore-desc'
            );
            ctrl.locale = 'zh';
            ctrl.openPersonChronicle('zhaotuo', -1);
            assert(bioLore.innerHTML.includes('对汉称王，国内仍沿用帝号'),
              'Zhao Tuo biography must distinguish domestic and diplomatic titles');
            ctrl.locale = 'en';
            ctrl._renderPersonChronicleCard(true);
            assert(bioLore.innerHTML.includes('addressed Han as king but retained the imperial title at home'),
              'The English Zhao Tuo biography must preserve the same distinction');
            ctrl.locale = 'zh';
            ctrl.openPersonChronicle('zhangqian', -1);
            // Cache key must include lore_detail load state so async hydration refreshes bio prose
            ctrl.locale = 'zh';
            detailReady = false;
            const zqProf = ctrl._resolvePersonProfile('zhangqian');
            const origDescZh = zqProf.descZh;
            zqProf.descZh = '';
            ctrl._renderPersonChronicleCard(false);
            assert(
              !bioLore.innerHTML.includes('pass-lore-desc'),
              'Before lore_detail hydration, bio prose is absent'
            );
            detailReady = true;
            zqProf.descZh = origDescZh;
            ctrl._renderPersonChronicleCard(true);
            assert(
              bioLore.innerHTML.includes('pass-lore-desc') && bioLore.innerHTML.includes('凿空'),
              'personCardKey must invalidate when lore_detail finishes loading so preserveScroll=true refreshes bio'
            );
            // Non-journey profile with descZh reuses bio card; clearing descZh/descEn must omit .pass-lore-desc
            ctrl.openPersonChronicle('caocao', -1);
            assert(
              bioLore.innerHTML.includes('人物小传') &&
                bioLore.innerHTML.includes('pass-lore-desc') &&
                bioLore.innerHTML.includes('官渡之战'),
              'Non-journey person carrying descZh (caocao) must reuse .pass-lore-desc biography card'
            );
            const ccProf = ctrl._resolvePersonProfile('caocao');
            const origCcZh = ccProf.descZh;
            const origCcEn = ccProf.descEn;
            try {
              ccProf.descZh = '';
              ccProf.descEn = '';
              ctrl._renderPersonChronicleCard(false);
              assert(
                !bioLore.innerHTML.includes('pass-lore-desc'),
                'Non-journey person without descZh must not render an empty .pass-lore-desc box'
              );
            } finally {
              ccProf.descZh = origCcZh;
              ccProf.descEn = origCcEn;
            }
          } finally {
            ctrl._id = prevId2;
            sandbox.document = prevDoc2;
            ctrl.locale = prevLoc2;
            ctrl._isLoreDetailLoaded = prevLoreLoaded;
            ctrl.closeGenealogyCard();
          }
        }

        // Solo multi-visit capital stacking (.jn-stack-ring) & >6-year scraped arrow suppression
        recordedSvg.length = 0;
        ctrl.openPersonChronicle('hanwudi', -1);
        const wudiEvs = ctrl.activePerson.events;
        const wudiNodes = recordedSvg.filter(
          (n) => n.tag === 'g' && String(n.attrs.class || '').includes('journey-node')
        );
        const wudiStackRings = recordedSvg.filter(
          (n) => n.attrs && n.attrs.class === 'jn-stack-ring'
        );
        assert(
          wudiNodes.length < wudiEvs.length && wudiStackRings.length >= 1,
          'Solo chronicle with repeated Chang’an events (hanwudi) must collapse co-located pins into a concentric .jn-stack-ring node'
        );
        const longGapIdx = wudiEvs.findIndex(
          (ev, idx) => idx > 0 && Math.abs(ev.year - wudiEvs[idx - 1].year) > 6
        );
        assert(
          longGapIdx > 0 &&
            ctrl._getSoloStepOriginCoord(
              ctrl.activePerson,
              wudiEvs,
              longGapIdx,
              wudiEvs[longGapIdx]
            ) === null,
          'Non-journey scraped solo events separated by >6 years must suppress misleading cross-country trajectory arrows'
        );
        const wudiOvThreads = recordedSvg.filter(
          (n) =>
            n.tag === 'path' &&
            String(n.attrs.class || '').includes('journey-track-thread is-overview')
        );
        assert.strictEqual(
          wudiOvThreads.length,
          0,
          'Scraped non-journey solo profiles (e.g. hanwudi, caocao) must stay pins-only in overview mode to prevent decree fly-lines and warlord cobwebs'
        );
        ctrl.closeGenealogyCard();

        // Curated journeys & relics (journeyKey || isRelic):
        // 1. Co-located same-city stops must not use manual coordinate jitter (>= 0.08 deg)
        // 2. Overview mode must render a continuous .journey-track-thread.is-overview path
        // 3. Every overview segment start/end point must snap within < 0.35px of a visible .journey-node pin center
        // 4. Region-line dimming (.has-person-overview-lines) must never dim .region-caption labels
        assert(
          cssSrc.includes('#viewport-frame.has-person-overview-lines .region-shape') &&
            !/#viewport-frame\.has-(?:active-person|person-overview-lines)[^{]*\.region-caption/.test(
              cssSrc
            ),
          'Overview region-border softening (.has-person-overview-lines) must not dim .region-caption text'
        );
        const curatedProfiles = ControllerClass.PERSON_PROFILES.filter(
          (p) => !p.isStory && (p.journeyKey || p.isRelic)
        );
        assert(
          curatedProfiles.length >= 7,
          'Expected at least 7 curated journey/relic profiles'
        );
        for (const cp of curatedProfiles) {
          const jStops = Array.isArray(cp.stops)
            ? cp.stops
            : (
                ControllerClass.HISTORICAL_JOURNEYS.find((j) => j.key === cp.journeyKey) || {}
              ).stops || [];
          for (let i = 0; i < jStops.length; i++) {
            const baseA = String(jStops[i].ancientZh || '')
              .replace(/\s*[（(][^）)]*[）)]\s*/g, '')
              .trim();
            for (let j = i + 1; j < jStops.length; j++) {
              const baseB = String(jStops[j].ancientZh || '')
                .replace(/\s*[（(][^）)]*[）)]\s*/g, '')
                .trim();
              if (baseA && baseA === baseB) {
                const dist = Math.hypot(
                  jStops[i].coord[0] - jStops[j].coord[0],
                  jStops[i].coord[1] - jStops[j].coord[1]
                );
                assert(
                  dist < 0.08,
                  `Curated journey "${cp.key}" co-city stops "${baseA}" (#${i + 1} vs #${j + 1}) must share canonical coordinates (<0.08 deg, got ${dist.toFixed(3)}) so concentric stack rings and trajectory endpoints stay aligned`
                );
              }
            }
            if (Array.isArray(jStops[i].via)) {
              for (const wp of jStops[i].via) {
                assert(
                  Array.isArray(wp) &&
                    wp.length === 2 &&
                    wp[0] >= 60 &&
                    wp[0] <= 135 &&
                    wp[1] >= 15 &&
                    wp[1] <= 55,
                  `Curated journey "${cp.key}" stop #${i + 1} has invalid via waypoint [${wp}]`
                );
              }
            }
          }
          // Closed-loop Western Regions journeys returning to Chang'an (zhangqian, xuanzang) must separate outbound & inbound corridors
          if (
            jStops.length >= 4 &&
            Math.hypot(
              jStops[0].coord[0] - jStops[jStops.length - 1].coord[0],
              jStops[0].coord[1] - jStops[jStops.length - 1].coord[1]
            ) < 0.08
          ) {
            const retVia = jStops[jStops.length - 1].via || [];
            assert(
              retVia.length >= 2 && retVia[retVia.length - 1][1] < jStops[1].coord[1] - 0.5,
              `Closed-loop journey "${cp.key}" final return leg must define >=2 via waypoints separated south of outbound stop #2`
            );
          }

          recordedSvg.length = 0;
          ctrl.openPersonChronicle(cp.key, -1);
          const ovThreads = recordedSvg.filter(
            (n) =>
              n.tag === 'path' &&
              String(n.attrs.class || '').includes('journey-track-thread is-overview')
          );
          assert.strictEqual(
            ovThreads.length,
            1,
            `Curated journey "${cp.key}" in overview mode must render a continuous .journey-track-thread.is-overview path`
          );
          const pinPts = recordedSvg
            .filter((n) => n.tag === 'g' && String(n.attrs.class || '').includes('journey-node'))
            .map((n) => [parseFloat(n.attrs['data-x']), parseFloat(n.attrs['data-y'])]);
          const dStr = String(ovThreads[0].attrs.d || '');
          const moveMatches = [...dStr.matchAll(/M(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g)];
          assert(moveMatches.length >= 3, `Curated journey "${cp.key}" must have >= 3 overview trajectory legs`);
          for (const m of moveMatches) {
            const mx = parseFloat(m[1]);
            const my = parseFloat(m[2]);
            assert(
              pinPts.some(([px, py]) => Math.hypot(px - mx, py - my) < 0.35),
              `Curated journey "${cp.key}" overview segment start (${mx},${my}) must snap to a visible .journey-node center`
            );
          }
          const subSegs = dStr.split(/(?=M-?\d)/).filter(Boolean);
          for (const segD of subSegs) {
            const nums = [...segD.matchAll(/-?\d+(?:\.\d+)?/g)].map((x) => parseFloat(x[0]));
            const ex = nums[nums.length - 2];
            const ey = nums[nums.length - 1];
            assert(
              pinPts.some(([px, py]) => Math.hypot(px - ex, py - ey) < 0.35),
              `Curated journey "${cp.key}" overview segment end (${ex},${ey}) must snap to a visible .journey-node center (no dangling arrowhead)`
            );
          }
          ctrl.closeGenealogyCard();
        }
      } finally {
        ctrl.locale = prevLoc;
        ctrl._svgNode = prevSvgNode;
        ctrl.grpJourney = prevGrpJourney;
        ctrl._rescaleSvgTypography = prevTypo;
      }
    }
  }

  {
    // js/atlas_track.js: anonymous click & feature counter. It is run here against a fake
    // controller in the real load order: the deferred script executes first, then app.js's
    // window listener (registered earlier, while parsing) creates the controller.
    const trackSrc = fs.readFileSync(path.join(JS_DIR, 'atlas_track.js'), 'utf8');
    assert(
      /<script defer src="js\/atlas_track\.js"><\/script>/.test(indexHtml),
      'atlas_track.js must load with defer so it stays out of the first-paint budget'
    );

    const bootTracker = ({ hostname = 'deanchen.me', search = '', doNotTrack = null } = {}) => {
      const listeners = { window: {}, document: {} };
      const on = (bag) => (type, fn) => (bag[type] = bag[type] || []).push(fn);
      const fire = (bag, type, ev) => (bag[type] || []).forEach((fn) => fn(ev));
      const timers = [];
      const beacons = [];
      class FakeApp {
        constructor() {
          this.locale = 'en';
          this.activeTrace = null;
          this.activePerson = null;
          this.dynasties = [
            { key: 'zhanguo' },
            { key: 'tang' },
            { key: 'beisong' },
            { key: 'ming' },
            { key: 'qing' },
            { key: 'roc' },
          ];
          this.dynastyIdx = 0;
          this.playing = false;
          this.isScrubbing = false;
          this._scrubberPointerDown = false;
          this.challenge = null;
        }
        openGenealogyAt(lng, lat) {
          this.activeTrace = [lng, lat];
        }
        openPersonChronicle(profiles) {
          this.activePerson = { profiles };
          return true;
        }
        _revealScrubberYear() {}
      }
      const win = { innerWidth: 1280, addEventListener: on(listeners.window) };
      const box = {
        window: win,
        document: { readyState: 'interactive', visibilityState: 'visible', addEventListener: on(listeners.document) },
        location: { hostname, search },
        navigator: {
          doNotTrack,
          sendBeacon: (url, blob) => beacons.push({ url, body: JSON.parse(blob.parts[0]) }),
        },
        Blob: class {
          constructor(parts) {
            this.parts = parts;
          }
        },
        URLSearchParams,
        setTimeout: (fn) => timers.push(fn),
        setInterval: () => 0,
      };
      vm.createContext(box);
      win.addEventListener('DOMContentLoaded', () => {
        win.atlasApp = new FakeApp();
      });
      vm.runInContext(trackSrc, box, { filename: 'atlas_track.js' });
      fire(listeners.document, 'DOMContentLoaded');
      fire(listeners.window, 'DOMContentLoaded');
      return {
        win,
        app: win.atlasApp,
        FakeApp,
        beacons,
        runTimers: () => timers.splice(0).forEach((fn) => fn()),
        click: (props) => {
          const el = { dataset: {}, classList: [], tagName: 'BUTTON', parentElement: null, closest() { return el; }, ...props };
          return fire(listeners.document, 'click', { target: el });
        },
        flush: () => {
          beacons.length = 0;
          fire(listeners.window, 'pagehide');
          const out = {};
          for (const b of beacons) for (const [kind, name, n] of b.body.ev) out[`${kind}/${name}`] = n;
          return out;
        },
      };
    };

    const t = bootTracker({ search: '?person=sushi&lang=en' });
    const hooks = t.win.__ATLAS_TRACK_HOOKS;
    assert(Array.isArray(hooks) && hooks.length >= 5, 'atlas_track.js must expose its feature hooks');
    for (const method of hooks) {
      assert.strictEqual(
        typeof ControllerClass.prototype[method],
        'function',
        `atlas_track.js hooks a controller method that no longer exists: ${method}`
      );
    }
    const ctrlSrc = ['app.js', 'atlas_person.js', 'atlas_genealogy.js', 'atlas_quiz.js', 'atlas_quiz_era.js']
      .map((f) => fs.readFileSync(path.join(JS_DIR, f), 'utf8'))
      .join('\n');
    for (const needle of [
      'this.activeTrace = ',
      'this.activePerson = ',
      'this.activePolity = ',
      'this.eraFocus = ',
      'this._scrubberView = ',
      'this._scrubberPointerDown = ',
      '.finished = true',
      'act-return-person',
      'act-return-story',
      'lnk-story-topic',
      'lnk-person-topic',
      'lnk-place-topic',
    ]) {
      assert(ctrlSrc.includes(needle), `atlas_track.js relies on controller code that no longer exists: ${needle}`);
    }
    assert(
      /class="topic-inline-link"[^>]*data-track="\$\{topicTrack\}"/.test(ctrlSrc),
      'atlas_person.js must expose data-track on inline person/story topic guide links'
    );
    assert(
      /class="topic-inline-link"[^>]*data-track="lnk-place-topic"/.test(ctrlSrc),
      'atlas_genealogy.js must expose data-track="lnk-place-topic" on inline place topic guide links'
    );
    assert(
      indexHtml.includes('id="milestone-list"') && indexHtml.includes('id="genealogy-timeline"'),
      'atlas_track.js counts clicks on rows inside #milestone-list and #genealogy-timeline'
    );
    for (const d of dynasties) {
      assert(
        /^dyn:[a-z0-9_-]+$/i.test(`dyn:${d.key}`),
        `Dynasty key "${d.key}" must form a valid track name`
      );
    }

    const { app } = t;
    // One user action is many calls: the app re-invokes openGenealogyAt after each lazy bundle
    // loads and on every year change while the card stays open.
    app.openGenealogyAt(108.94, 34.26);
    app.openGenealogyAt(108.94, 34.26);
    app.openGenealogyAt(108.94, 34.26);
    app.activeTrace = null;
    app.openGenealogyAt(108.94, 34.26);
    app.openGenealogyAt(112.45, 34.62);

    // The quiz bundle is lazy: its methods reach the prototype long after the hooks are set up,
    // and until then the app relies on `typeof this.startChallenge` being 'undefined'.
    assert.strictEqual(typeof app.startChallenge, 'undefined', 'A hook must not make an unloaded lazy method look present');
    assert.strictEqual(typeof app.startEraChallenge, 'undefined', 'A hook must not make unloaded startEraChallenge look present');
    assert.strictEqual(typeof app._finishEraChallenge, 'undefined', 'A hook must not make unloaded _finishEraChallenge look present');
    t.FakeApp.prototype.startChallenge = function (opts = {}) {
      if (opts && opts.variant === 'era') {
        this.startEraChallenge(opts);
        return;
      }
      this.challenge = { variant: 'locate', finished: false };
    };
    t.FakeApp.prototype._finishChallenge = function () {
      this.challenge.finished = true;
    };
    t.FakeApp.prototype.startEraChallenge = function () {
      this.challenge = { variant: 'era', finished: false };
    };
    t.FakeApp.prototype._finishEraChallenge = function () {
      this.challenge.finished = true;
    };
    app.startChallenge();
    app._finishChallenge();
    app._finishChallenge();
    app.startChallenge({ variant: 'era' });
    app._finishEraChallenge();
    app._finishEraChallenge();
    app.startEraChallenge();
    app._finishEraChallenge();
    app.challenge = null;

    assert.strictEqual(typeof app.openAnnotateBar, 'undefined', 'A hook must not make unloaded annotate methods look present');
    t.FakeApp.prototype.openAnnotateBar = function () {};
    t.FakeApp.prototype._createPinItem = function () {};
    app.openAnnotateBar();
    app._annot = {};
    app._createPinItem();

    app.openPersonChronicle([{ key: 'sushi' }]);
    // Opening a place card from a chronicle clears it; the return button brings it back.
    app.activePerson = null;
    t.click({ id: 'act-return-person' });
    app.openPersonChronicle([{ key: 'sushi' }]);
    t.runTimers();
    app.openPersonChronicle([{ key: 'libai' }, { key: 'dufu' }]);
    app.openPersonChronicle([{ key: 'anshi', isStory: true }]);

    // Initial landing dynasty must not count on idle redraws.
    app._revealScrubberYear();

    // Intentional visit to Tang counts once per transition.
    app.dynastyIdx = 1;
    app._revealScrubberYear();
    app._revealScrubberYear();

    // Dragging across Beisong to Ming must skip Beisong and record Ming on release.
    app._scrubberPointerDown = true;
    app.isScrubbing = true;
    app.dynastyIdx = 2;
    app._revealScrubberYear();
    app.dynastyIdx = 3;
    app._scrubberPointerDown = false;
    app.isScrubbing = false;
    app._revealScrubberYear();

    // Autoplay and quiz jumps must not count as manual dynasty visits.
    app.playing = true;
    app.dynastyIdx = 4;
    app._revealScrubberYear();
    app.playing = false;
    app.challenge = { finished: false };
    app.dynastyIdx = 5;
    app._revealScrubberYear();
    app.challenge = null;

    // Revisiting a dynasty already seen in this session must not recount, while
    // deliberately returning to the initial landing dynasty counts once.
    app.dynastyIdx = 1;
    app._revealScrubberYear();
    app.dynastyIdx = 0;
    app._revealScrubberYear();
    app.dynastyIdx = 3;
    app._revealScrubberYear();
    app.dynastyIdx = 0;
    app._revealScrubberYear();

    t.click({ id: 'act-step-next' });
    t.click({ id: 'act-step-next' });
    t.click({ id: 'act-challenge' });
    t.click({ tagName: 'DIV', classList: ['is-active', 'key-entry'] });
    // Ignored close/clear/duplicate buttons and clicks outside app containers must be dropped.
    for (const ignoredId of ['act-close-genealogy', 'act-annotate', 'act-annot-close', 'act-clear-search']) {
      t.click({ id: ignoredId });
    }
    for (const ignoredCls of ['band-cell', 'ep-close', 'tt-trace-btn']) {
      t.click({ tagName: 'DIV', classList: ['is-active', ignoredCls] });
    }
    const extEl = {
      id: 'ext-injected-btn',
      dataset: {},
      classList: [],
      tagName: 'BUTTON',
      closest: (sel) => (sel.includes('#atlas-shell') ? null : extEl),
    };
    t.click({
      closest: (sel) => (sel.includes('#atlas-shell') ? null : extEl),
    });
    t.click({ tagName: 'LI', parentElement: { closest: () => ({ id: 'milestone-list' }) } });
    t.click({ tagName: 'A', id: 'lnk-more-support' });
    t.click({ tagName: 'A', dataset: { track: 'lnk-story-topic' } });
    t.click({ tagName: 'A', dataset: { track: 'lnk-person-topic' } });
    t.click({ tagName: 'A', dataset: { track: 'lnk-place-topic' } });

    assert.deepStrictEqual(
      t.flush(),
      {
        'entry/person': 1,
        'feat/place_card': 3,
        'feat/quiz_start': 1,
        'feat/quiz_finish': 1,
        'feat/quiz_era_start': 2,
        'feat/quiz_era_finish': 2,
        'feat/annot:open': 1,
        'feat/annot:flag': 1,
        'feat/person:sushi': 1,
        'feat/multi:dufu.libai': 1,
        'feat/story:anshi': 1,
        'feat/dyn:zhanguo': 1,
        'feat/dyn:tang': 1,
        'feat/dyn:ming': 1,
        'btn/act-return-person': 1,
        'btn/act-step-next': 2,
        'btn/act-challenge': 1,
        'btn/c.key-entry': 1,
        'btn/li.milestone-list': 1,
        'btn/lnk-more-support': 1,
        'btn/lnk-story-topic': 1,
        'btn/lnk-person-topic': 1,
        'btn/lnk-place-topic': 1,
      },
      'atlas_track.js must count each feature once per open and each named control once per click'
    );
    assert.strictEqual(t.beacons.length, 1, 'One page view sends one beacon per flush');
    assert.strictEqual(t.beacons[0].url, 'https://stats.deanchen.me/e');
    assert.deepStrictEqual(
      { v: t.beacons[0].body.v, l: t.beacons[0].body.l, w: t.beacons[0].body.w },
      { v: 1, l: 'en', w: 'd' }
    );
    assert.deepStrictEqual(t.flush(), {}, 'Nothing is sent when nothing happened since the last flush');

    // Browser-extension classes injected onto site elements or standalone controls must be ignored.
    const extNoiseClasses = [
      'sweezy-custom-cursor-hover',
      'ucunnic',
      'eye-protector-processed',
      'custom-cursor-on-hover',
    ];
    for (const extCls of extNoiseClasses) {
      t.click({ tagName: 'BUTTON', classList: [extCls] });
    }
    t.click({ tagName: 'BUTTON', classList: ['eye-protector-processed', 'key-entry'] });
    t.click({ tagName: 'BUTTON', classList: ['sweezy-custom-cursor-hover', 'sr-cycle-btn'] });
    t.click({
      tagName: 'BUTTON',
      classList: ['is-active', 'ucunnic', 'custom-cursor-on-hover', 'ep-person'],
    });
    t.click({ id: 'act-step-next', classList: ['sweezy-custom-cursor-hover'] });
    t.click({ tagName: 'A', dataset: { track: 'lnk-person-topic' }, classList: ['ucunnic'] });
    t.click({
      tagName: 'LI',
      classList: ['is-current', 'eye-protector-processed'],
      parentElement: { closest: () => ({ id: 'milestone-list' }) },
    });
    t.click({
      tagName: 'BUTTON',
      classList: ['eye-protector-processed'],
      parentElement: { closest: () => ({ id: 'genealogy-card' }) },
    });
    const extFlush = t.flush();
    for (const extCls of extNoiseClasses) {
      assert.strictEqual(
        extFlush[`btn/c.${extCls}`],
        undefined,
        `atlas_track.js must filter browser-extension class ${extCls}`
      );
    }
    assert.deepStrictEqual(
      extFlush,
      {
        'btn/c.key-entry': 1,
        'btn/c.sr-cycle-btn': 1,
        'btn/c.ep-person': 1,
        'btn/act-step-next': 1,
        'btn/lnk-person-topic': 1,
        'btn/li.milestone-list': 1,
        'btn/button.genealogy-card': 1,
      },
      'atlas_track.js must preserve real site classes, ids, data-track, and host fallbacks when extension classes are present'
    );

    for (const opts of [{ hostname: 'localhost' }, { hostname: '' }, { doNotTrack: '1' }]) {
      const off = bootTracker(opts);
      off.click({ id: 'act-music' });
      off.app.openGenealogyAt(108.94, 34.26);
      assert.deepStrictEqual(off.flush(), {}, `Tracker must stay off for ${JSON.stringify(opts)}`);
      assert.strictEqual(
        Object.getOwnPropertyDescriptor(off.app, 'openGenealogyAt'),
        undefined,
        'A disabled tracker must not touch the controller'
      );
    }

    // Verify topics/assets/topics.js reports data-track link clicks (e.g. support links) via stats beacon.
    {
      const topicSrc = fs.readFileSync(path.join(ROOT, 'topics/assets/topics.js'), 'utf8');
      const topicBeacons = [];
      const docListeners = new Map();
      const tDoc = {
        documentElement: { lang: 'zh-CN' },
        title: '关于江山时序',
        body: null,
        querySelectorAll: () => [],
        querySelector: () => null,
        getElementById: () => null,
        addEventListener: (ev, fn) => {
          const list = docListeners.get(ev) || [];
          list.push(fn);
          docListeners.set(ev, list);
        },
      };
      const tWin = {
        location: { hostname: 'deanchen.me', protocol: 'https:', pathname: '/jiangshan-map/topics/about.html', search: '' },
        navigator: {
          webdriver: false,
          doNotTrack: '0',
          globalPrivacyControl: false,
          sendBeacon: (url, blob) => topicBeacons.push({ url, blob }),
        },
        innerWidth: 1280,
        document: tDoc,
        localStorage: null,
      };
      vm.runInNewContext(topicSrc, {
        window: tWin,
        document: tDoc,
        location: tWin.location,
        navigator: tWin.navigator,
        URLSearchParams,
        Blob: class MockBlob {
          constructor(parts) {
            this.text = parts.join('');
          }
        },
        WeakMap,
        console,
      });
      for (const fn of docListeners.get('DOMContentLoaded') || []) fn();
      const fireClick = (attrs) => {
        const a = { getAttribute: (k) => (k in attrs ? attrs[k] : null) };
        for (const fn of docListeners.get('click') || []) {
          fn({ target: { closest: (sel) => (sel === 'a[href]' ? a : null) } });
        }
      };
      fireClick({ href: 'https://deanchen.me/support/', 'data-track': 'topic-support-page' });
      fireClick({ href: 'https://ko-fi.com/deanchensj', 'data-track': 'topic-support-kofi' });
      fireClick({ href: 'https://example.com/', 'data-track': 'bad name!' });
      fireClick({ href: '../?year=741' });
      const parsedTopicEvs = topicBeacons.map((b) => JSON.parse(b.blob.text).ev[0]);
      assert.deepStrictEqual(
        parsedTopicEvs,
        [
          ['feat', 'topic:about', 1],
          ['btn', 'topic-support-page', 1],
          ['btn', 'topic-support-kofi', 1],
          ['btn', 'topic-open-map', 1],
        ],
        'topics.js must report valid data-track clicks and ignore malformed track names'
      );
    }
  }
  } finally {
    ctrl.locale = origLocale;
  }
}

module.exports = { runStoryPerfSuite };
