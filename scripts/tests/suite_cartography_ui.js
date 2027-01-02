'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

async function runCartographyUiSuite(ctx) {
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
    dynasties,
    loreData,
    enLocale,
    hydro,
    indexHtml,
    styleCss,
    appCode,
    readmeSrc,
    readmeZhSrc,
    tangDyn,
    pointInShape,
  } = ctx;

  // 23w. Hygiene & anti-drift guards: zero unreachable snapshots, zero legacy ?journey= links, zero unreferenced assets, and index.html SSR parity
  {
    if (!FAST_MODE) {
      const liveSnapSet = new Set(['neighbors']);
      for (const d of dynasties) {
        for (let y = d.fromYear; y <= d.toYear; y++) {
          if (y === 0) continue;
          liveSnapSet.add(ctrl._resolveSnapKey(d, y));
        }
        for (const p of d.phases || []) {
          if (p.snap) liveSnapSet.add(p.snap);
        }
      }
      const snapsRawCheck = fs.readFileSync(path.join(JS_DIR, 'atlas_snapshots.js'), 'utf8');
      const mRawD = snapsRawCheck.match(/^(\s*const D = )(\{[\s\S]*?\})(;\s*\n\s*const rc =)/m);
      assert(mRawD, 'Expected compact D block in atlas_snapshots.js');
      const parsedRawD = JSON.parse(mRawD[2]);
      let grew = true;
      while (grew) {
        grew = false;
        for (const k of [...liveSnapSet]) {
          const s = parsedRawD.d[k];
          if (!s) continue;
          for (const refField of ['prefRef', 'regionRef']) {
            const target = s[refField];
            assert(!target || parsedRawD.d[target], `Dangling ${refField}="${target}" on snapshot ${k}`);
            if (target && !liveSnapSet.has(target)) {
              liveSnapSet.add(target);
              grew = true;
            }
          }
        }
      }
      const unreachableSnaps = Object.keys(parsedRawD.d).filter((k) => !liveSnapSet.has(k));
      assert.strictEqual(
        unreachableSnaps.length,
        0,
        `Found unreachable legacy snapshots in atlas_snapshots.js: ${unreachableSnaps.join(', ')}`
      );
    }

    const sitemapRaw = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
    assert(
      !indexHtml.includes('?journey=') && !sitemapRaw.includes('?journey='),
      'index.html and sitemap.xml must use canonical ?person= URLs rather than legacy ?journey='
    );
    assert(
      !indexHtml.includes('秦灭东周王室') && !indexHtml.includes('（今江西南安府（今大余））'),
      'index.html must not contain stale Warring States factual error or nested Nan’an double parentheses'
    );
    const ssrMilestoneLis = indexHtml.match(/<ul id="milestone-list">([\s\S]*?)<\/ul>/);
    const ssrCount = ssrMilestoneLis ? (ssrMilestoneLis[1].match(/<li>/g) || []).length : 0;
    assert.strictEqual(
      ssrCount,
      dynasties[0].milestones.length,
      `index.html #milestone-list count (${ssrCount}) must match Warring States milestones (${dynasties[0].milestones.length})`
    );

    const refCorpus = [indexHtml, styleCss, appCode, readmeSrc, readmeZhSrc].join('\n');
    for (const assetFile of fs.readdirSync(path.join(ROOT, 'assets'))) {
      assert(refCorpus.includes(assetFile), `Unreferenced file in assets/: ${assetFile}`);
    }

    const maShanLinkMatch = indexHtml.match(
      /<link (?:data-font-)?href="(https:\/\/fonts\.googleapis\.com\/css2\?family=Ma\+Shan\+Zheng&text=([^"&]+)&display=swap)" rel="stylesheet" media="print" onload="this\.media='all'" \/>/
    );
    assert(maShanLinkMatch, 'Expected non-blocking subsetted Ma Shan Zheng stylesheet <link> in index.html');
    assert(
      !/<link href="https:\/\/fonts\.googleapis\.com[^>]*rel="stylesheet" \/>/.test(indexHtml),
      'Google Fonts stylesheets must not block rendering (media="print" + onload): the host is unreachable for some readers'
    );
    const subsetChars = new Set(decodeURIComponent(maShanLinkMatch[2]));
    const requiredCalligraphyChars = [
      '江山时序',
      ...dynasties.map((d) => d.title || ''),
      ...dynasties.map((d) => (enLocale.dynasties[d.key] && enLocale.dynasties[d.key].name) || ''),
    ].join('');
    for (const ch of requiredCalligraphyChars) {
      assert(subsetChars.has(ch), `Ma Shan Zheng subset missing glyph "${ch}"`);
    }

    const pyHelperSrc = fs.readFileSync(
      path.join(ROOT, 'skills', 'jiangshan-atlas', 'scripts', 'jiangshan.py'),
      'utf8'
    );
    assert(
      pyHelperSrc.includes('public_url = f"{PUBLIC_BASE_URL.rstrip(\'/\')}/?{query}"'),
      'jiangshan.py must derive public_url from PUBLIC_BASE_URL'
    );
  }

  // 23x. Western Jin and Eastern Jin & Sixteen Kingdoms (Book of Jin / 《晋书》 & Tan Qixiang Vol 4)
  if (!FAST_MODE) {
    const jiankang = [118.801, 32.061];
    const jingkou = [119.451, 32.201];
    const dongjinSnaps = [
      's_dongjin_317',
      's_dongjin_a0',
      's_dongjin_a',
      's_dongjin_a2',
      's_dongjin_b',
      's_dongjin_b2',
      's_dongjin_373',
      's_dongjin_c',
      's_dongjin_d0',
      's_dongjin_394',
      's_dongjin_d1',
      's_dongjin_d',
      's_dongjin_e',
      's_dongjin_f',
    ];
    for (const sk of dongjinSnaps) {
      const snap = snapshots[sk];
      assert(snap, `Missing snapshot: ${sk}`);
      const djPol = snap.polities.find((p) => p.title === '东晋');
      assert(djPol && djPol.shape, `${sk} must have 东晋 polity with valid shape`);
      assert(
        pointInShape(jiankang[0], jiankang[1], djPol.shape),
        `${sk}: Jiankang ([118.801, 32.061]) must be inside Eastern Jin (东晋)`
      );
      assert(
        pointInShape(jingkou[0], jingkou[1], djPol.shape),
        `${sk}: Jingkou ([119.451, 32.201]) must be inside Eastern Jin (东晋)`
      );
    }

    // 317-318 CE (s_dongjin_317) must keep unified 汉赵 before the 319 CE split into 前赵 and 后赵 (s_dongjin_a0)
    assert(
      snapshots.s_dongjin_317.polities.some((p) => p.title === '汉赵') &&
        !snapshots.s_dongjin_317.polities.some((p) => p.title === '前赵') &&
        !snapshots.s_dongjin_317.polities.some((p) => p.title === '后赵'),
      's_dongjin_317 (317-318 CE) must show unified 汉赵 before the 319 CE split into 前赵 and 后赵'
    );
    assert(
      snapshots.s_dongjin_a0.polities.some((p) => p.title === '前赵') &&
        snapshots.s_dongjin_a0.polities.some((p) => p.title === '后赵') &&
        !snapshots.s_dongjin_a0.polities.some((p) => p.title === '汉赵'),
      's_dongjin_a0 (319-326 CE) must split 汉赵 into 前赵 and 后赵'
    );
    const djGaochangDyn = dynasties.find((d) => d.key === 'dongjin');
    assert.strictEqual(ctrl._resolveSnapKey(djGaochangDyn, 326), 's_dongjin_a0');
    assert.strictEqual(ctrl._resolveSnapKey(djGaochangDyn, 327), 's_dongjin_327');
    assert.strictEqual(ctrl._resolveSnapKey(djGaochangDyn, 329), 's_dongjin_a');
    assert(
      !pointInShape(89.53, 42.85, snapshots.s_dongjin_a0.polities.find((p) => p.title === '前凉').shape) &&
        snapshots.s_dongjin_327.polities.some((p) => p.title === '前赵') &&
        snapshots.s_dongjin_327.polities.some((p) => p.title === '后赵'),
      '326 CE (s_dongjin_a0) must keep Gaochang outside 前凉, while 327-328 CE (s_dongjin_327) retains split 前赵 and 后赵'
    );

    // Shengle ([111.821, 40.381]) inside Dai (代) across 317-376 CE (s_dongjin_317..s_dongjin_b2)
    const shengle = [111.821, 40.381];
    for (const sk of ['s_dongjin_317', 's_dongjin_a0', 's_dongjin_327', 's_dongjin_a', 's_dongjin_a2', 's_dongjin_350', 's_dongjin_351', 's_dongjin_b', 's_dongjin_b2']) {
      const daiPol = snapshots[sk].polities.find((p) => p.title === '代');
      assert(daiPol && daiPol.shape, `${sk} must include 代 polity`);
      assert(
        pointInShape(shengle[0], shengle[1], daiPol.shape),
        `${sk}: Shengle ([111.821, 40.381]) must be inside 代`
      );
    }

    // 沙州 (issue #267): Gaochang Commandery (327 CE) and the 西域长史 at Haitou (Loulan) belong
    // to 前凉 from 327 CE until 376 CE, and no other polity of those snapshots covers them.
    for (const sk of ['s_dongjin_327', 's_dongjin_a', 's_dongjin_a2', 's_dongjin_350', 's_dongjin_351', 's_dongjin_b', 's_dongjin_b2']) {
      for (const [name, x, y] of [['高昌', 89.53, 42.85], ['楼兰', 89.84, 40.52]]) {
        const holders = snapshots[sk].polities.filter((p) => p.shape && pointInShape(x, y, p.shape)).map((p) => p.title);
        assert(holders.length === 1 && holders[0] === '前凉', `${sk}: ${name} must be inside 前凉 only, found ${holders.join('+')}`);
      }
    }

    // 350 CE (s_dongjin_350) & 351 CE (s_dongjin_351) must show 冉魏, while 351 CE adds 前秦 in Guanzhong and keeps 前燕 in Liaodong
    assert(
      snapshots.s_dongjin_350.polities.some((p) => p.title === '冉魏') &&
        snapshots.s_dongjin_350.polities.some((p) => p.title === '后赵') &&
        !snapshots.s_dongjin_350.polities.some((p) => p.title === '前秦'),
      's_dongjin_350 (350-351 CE) must show 冉魏 in Ye and 后赵 remnants in Guanzhong before 前秦 is founded in 351'
    );
    assert(
      snapshots.s_dongjin_351.polities.some((p) => p.title === '前秦') &&
        snapshots.s_dongjin_351.polities.some((p) => p.title === '冉魏') &&
        pointInShape(114.391, 36.101, snapshots.s_dongjin_351.polities.find((p) => p.title === '冉魏').shape),
      's_dongjin_351 (351-352 CE) must show both 前秦 and 冉魏 (covering Ye)'
    );

    // 385-417 CE must split 后秦 and 西秦 into two separate polities (never merged as "后秦 · 西秦")
    const fuhan = [103.211, 35.601];
    const changan = [108.941, 34.341];
    const jinyang = [112.551, 37.871];
    const zhangzi = [112.881, 36.121];
    const pingliang = [106.66, 35.54];
    const tianshui = [105.72, 34.58];
    {
      const snap385 = snapshots.s_dongjin_385;
      const xy385 = snap385.polities.find((p) => p.title === '西燕');
      const qq385 = snap385.polities.find((p) => p.title === '前秦');
      const hq385 = snap385.polities.find((p) => p.title === '后秦');
      const xq385 = snap385.polities.find((p) => p.title === '西秦');
      assert(xy385 && qq385 && hq385 && xq385, 's_dongjin_385 must have 西燕, 前秦, 后秦, and 西秦 polities');
      assert(!snap385.polities.some((p) => p.title === '代'), 's_dongjin_385 must not show anachronistic 代 before 386 CE restoration');
      assert(pointInShape(changan[0], changan[1], xy385.shape), "s_dongjin_385: Chang'an must be inside 西燕");
      assert(pointInShape(jinyang[0], jinyang[1], qq385.shape), 's_dongjin_385: Jinyang must be inside 前秦');
      assert(pointInShape(111.821, 40.381, qq385.shape), 's_dongjin_385: Shengle must remain inside 前秦 until 386 CE');
      assert(pointInShape(fuhan[0], fuhan[1], xq385.shape), 's_dongjin_385: Fuhan must be inside 西秦');
    }
    for (const sk of ['s_dongjin_d0', 's_dongjin_394', 's_dongjin_397', 's_dongjin_d1', 's_dongjin_399', 's_dongjin_404', 's_dongjin_d', 's_dongjin_410', 's_dongjin_e']) {
      const hq = snapshots[sk].polities.find((p) => p.title === '后秦');
      const xq = snapshots[sk].polities.find((p) => p.title === '西秦');
      assert(hq && xq, `${sk} must have separate 后秦 and 西秦 polities`);
      assert(pointInShape(changan[0], changan[1], hq.shape), `${sk}: Chang'an must be inside 后秦`);
      assert(pointInShape(fuhan[0], fuhan[1], xq.shape), `${sk}: Fuhan must be inside 西秦`);
    }
    {
      const qqD0 = snapshots.s_dongjin_d0.polities.find((p) => p.title === '前秦');
      const xyD0 = snapshots.s_dongjin_d0.polities.find((p) => p.title === '西燕');
      assert(qqD0 && xyD0, 's_dongjin_d0 (386-394) must include 前秦 and 西燕');
      assert(pointInShape(pingliang[0], pingliang[1], qqD0.shape), 's_dongjin_d0: Pingliang must be inside 前秦');
      assert(pointInShape(tianshui[0], tianshui[1], qqD0.shape), 's_dongjin_d0: Tianshui must be inside 前秦');
      assert(pointInShape(zhangzi[0], zhangzi[1], xyD0.shape), 's_dongjin_d0: Zhangzi must be inside 西燕');
      assert(pointInShape(jinyang[0], jinyang[1], xyD0.shape), 's_dongjin_d0: Jinyang must be inside 西燕');

      const snap394 = snapshots.s_dongjin_394;
      assert(
        !snap394.polities.some((p) => p.title === '前秦') && !snap394.polities.some((p) => p.title === '西燕'),
        's_dongjin_394 (394-397) must remove both 前秦 and 西燕 after their 394 CE fall'
      );
      const hq394 = snap394.polities.find((p) => p.title === '后秦');
      const hy394 = snap394.polities.find((p) => p.title === '后燕');
      assert(pointInShape(pingliang[0], pingliang[1], hq394.shape), 's_dongjin_394: Pingliang must shift to 后秦');
      assert(pointInShape(zhangzi[0], zhangzi[1], hy394.shape), 's_dongjin_394: Zhangzi must shift to 后燕');
      assert(pointInShape(jinyang[0], jinyang[1], hy394.shape), 's_dongjin_394: Jinyang must shift to 后燕');
    }

    // 397-413 CE must include 南凉 (covering Ledu [102.4, 36.48]) alongside 北凉
    const ledu = [102.4, 36.48];
    for (const sk of ['s_dongjin_397', 's_dongjin_d1', 's_dongjin_399', 's_dongjin_404', 's_dongjin_d', 's_dongjin_410']) {
      const nl = snapshots[sk].polities.find((p) => p.title === '南凉');
      const bl = snapshots[sk].polities.find((p) => p.title === '北凉');
      assert(nl && bl, `${sk} must include both 南凉 and 北凉 polities`);
      assert(pointInShape(ledu[0], ledu[1], nl.shape), `${sk}: Ledu ([102.4, 36.48]) must be inside 南凉`);
    }

    // 404-413 CE (s_dongjin_404, s_dongjin_d, s_dongjin_410) must include 谯蜀 in Ba-Shu (covering Chengdu [104.071, 30.571])
    for (const sk of ['s_dongjin_404', 's_dongjin_d', 's_dongjin_410']) {
      const qs = snapshots[sk].polities.find((p) => p.title === '谯蜀');
      assert(qs && qs.shape, `${sk} must include 谯蜀 polity`);
      assert(pointInShape(104.071, 30.571, qs.shape), `${sk}: Chengdu ([104.071, 30.571]) must be inside 谯蜀`);
    }
    assert(
      !snapshots.s_dongjin_e.polities.some((p) => p.title === '谯蜀') &&
        pointInShape(104.071, 30.571, snapshots.s_dongjin_e.polities.find((p) => p.title === '东晋').shape),
      's_dongjin_e (413-417 CE) must show 谯蜀 recovered by 东晋'
    );

    // Guzang ([102.641, 37.931]) inside Liangzhou polities (Former/Later/Northern Liang or unified Former Qin)
    const guzang = [102.641, 37.931];
    const guzangCases = [
      ['s_dongjin_317', '前凉'],
      ['s_dongjin_a0', '前凉'],
      ['s_dongjin_a', '前凉'],
      ['s_dongjin_a2', '前凉'],
      ['s_dongjin_350', '前凉'],
      ['s_dongjin_351', '前凉'],
      ['s_dongjin_b', '前凉'],
      ['s_dongjin_b2', '前凉'],
      ['s_dongjin_c', '前秦'],
      ['s_dongjin_385', '后凉'],
      ['s_dongjin_d0', '后凉'],
      ['s_dongjin_394', '后凉'],
      ['s_dongjin_397', '后凉'],
      ['s_dongjin_d1', '后凉'],
      ['s_dongjin_399', '后凉'],
      ['s_dongjin_404', '北凉'],
      ['s_dongjin_d', '北凉'],
      ['s_dongjin_410', '北凉'],
      ['s_dongjin_e', '北凉'],
      ['s_dongjin_f', '北凉'],
    ];
    for (const [sk, expectedTitle] of guzangCases) {
      const snap = snapshots[sk];
      const pol = snap.polities.find((p) => p.title === expectedTitle);
      assert(pol && pol.shape, `${sk} must contain polity "${expectedTitle}"`);
      assert(
        pointInShape(guzang[0], guzang[1], pol.shape),
        `${sk}: Guzang ([102.641, 37.931]) must be inside ${expectedTitle}`
      );
    }

    // Western Jin 304-305 CE (s_xijin) must include 晋, 汉赵, and 成汉; Chengdu inside 成汉
    const chengdu = [104.071, 30.571];
    const xijinSnap = snapshots.s_xijin;
    assert(xijinSnap, 'Missing s_xijin snapshot');
    const chPol = xijinSnap.polities.find((p) => p.title === '成汉');
    assert(chPol && chPol.shape, 's_xijin must include 成汉 polity');
    assert(
      pointInShape(chengdu[0], chengdu[1], chPol.shape),
      's_xijin: Chengdu ([104.071, 30.571]) must be inside 成汉'
    );
    assert(
      xijinSnap.polities.some((p) => p.title === '晋') &&
        xijinSnap.polities.some((p) => p.title === '汉赵'),
      's_xijin must include both 晋 and 汉赵 polities'
    );
    // Western Jin & Han-Zhao Jin-Shaan frontier must align with the Yellow River channel (not bulge west into Shaanxi)
    for (const [sk, shanxiPol] of [
      ['s_xijin_a', '晋'],
      ['s_xijin', '汉赵'],
      ['s_xijin_a2', '汉赵'],
      ['s_xijin_b', '汉赵'],
    ]) {
      const shanxiShape = (snapshots[sk].polities || []).find((p) => p.title === shanxiPol)?.shape;
      const jinShape = (snapshots[sk].polities || []).find((p) => p.title === '晋')?.shape;
      assert(shanxiShape, `${sk}: missing ${shanxiPol}`);
      assert(
        pointInShape(111.14, 37.52, shanxiShape) &&
          !pointInShape(110.30, 36.40, shanxiShape) &&
          !pointInShape(110.45, 37.60, shanxiShape) &&
          (!jinShape || (!pointInShape(110.30, 36.40, jinShape) && !pointInShape(110.45, 37.60, jinShape))),
        `${sk}: 左国城 ([111.14, 37.52]) must stay inside ${shanxiPol} while Shaanxi west of the Yellow River ([110.30, 36.40], [110.45, 37.60]) stays outside 晋 and 汉赵`
      );
    }

    // Capital periods verification for xijin and dongjin
    const xjDyn = dynasties.find((d) => d.key === 'xijin');
    const djDyn = dynasties.find((d) => d.key === 'dongjin');
    const findSt = (d, ancient) => (d.settlements || []).find((s) => s.ancient === ancient);

    const luoyangXJ = findSt(xjDyn, '洛阳');
    assert(luoyangXJ && Array.isArray(luoyangXJ.capitalPeriods), 'xijin: 洛阳 must define capitalPeriods');
    assert.strictEqual(JSON.stringify(luoyangXJ.capitalPeriods), JSON.stringify([[280, 311]]), 'xijin: 洛阳 capitalPeriods must be [[280, 311]]');

    const changanXJ = findSt(xjDyn, '长安');
    assert(changanXJ && Array.isArray(changanXJ.capitalPeriods), 'xijin: 长安 must define capitalPeriods');
    assert.strictEqual(JSON.stringify(changanXJ.capitalPeriods), JSON.stringify([[313, 316]]), 'xijin: 长安 capitalPeriods must be [[313, 316]]');

    const chengduXJ = findSt(xjDyn, '成都');
    assert(chengduXJ && Array.isArray(chengduXJ.capitalPeriods), 'xijin: 成都 must define capitalPeriods');
    assert.strictEqual(JSON.stringify(chengduXJ.capitalPeriods), JSON.stringify([[306, 316]]), 'xijin: 成都 capitalPeriods must be [[306, 316]]');

    const yeDJ = findSt(djDyn, '邺');
    assert(yeDJ && Array.isArray(yeDJ.capitalPeriods), 'dongjin: 邺 must define capitalPeriods');
    assert.strictEqual(JSON.stringify(yeDJ.capitalPeriods), JSON.stringify([[335, 370]]), 'dongjin: 邺 capitalPeriods must be [[335, 370]]');

    const pingchengDJ = findSt(djDyn, '平城');
    assert(pingchengDJ && Array.isArray(pingchengDJ.capitalPeriods), 'dongjin: 平城 must define capitalPeriods');
    assert.strictEqual(JSON.stringify(pingchengDJ.capitalPeriods), JSON.stringify([[398, 420]]), 'dongjin: 平城 capitalPeriods must be [[398, 420]]');

    const guzangDJ = findSt(djDyn, '姑臧');
    assert(guzangDJ && Array.isArray(guzangDJ.capitalPeriods), 'dongjin: 姑臧 must define capitalPeriods');
    assert.strictEqual(JSON.stringify(guzangDJ.capitalPeriods), JSON.stringify([[320, 376], [386, 403], [412, 420]]), 'dongjin: 姑臧 capitalPeriods must match');
  }

  // 23y. Southern and Northern Dynasties (Nanbei / Zizhi Tongjian, Nan Shi, Bei Shi & Tan Qixiang Vol 4)
  if (!FAST_MODE) {
    const jiankang = [118.801, 32.061];
    const jingkou = [119.451, 32.201];
    const nanbeiSnaps = [
      ['s_nanbei_0', '宋', '魏'],
      ['s_nanbei_427', '宋', '魏'],
      ['s_nanbei_0b', '宋', '魏'],
      ['s_nanbei_0c', '宋', '魏'],
      ['s_nanbei_a', '宋', '魏'],
      ['s_nanbei_a2', '宋', '魏'],
      ['s_nanbei_b', '齐', '魏'],
      ['s_nanbei_c', '梁', '魏'],
      ['s_nanbei_d', '梁', '东魏'],
      ['s_nanbei_d1', '梁', '北齐'],
      ['s_nanbei_d2', '梁', '北齐'],
      ['s_nanbei_d3', '梁', '北齐'],
      ['s_nanbei_e', '陈', '北齐'],
      ['s_nanbei_e2', '陈', '北齐'],
      ['s_nanbei_f', '陈', '北周'],
    ];

    // 417 -> 420 CE transition between s_dongjin_f (417-420) and s_nanbei_0 (420-427):
    // 北魏, 西秦, 北燕, 吐谷浑 match 1-to-1; Guanzhong (长安, 潼关, 蒲坂) passed from Jin to 胡夏
    // after Helian Bobo's Nov 418 capture while 宋 retains 洛阳, 南郑, and 建康;
    // and s_dongjin_f (西凉 + 北凉) merges into unified 北凉 in s_nanbei_0 (420-421 conquest of Western Liang).
    {
      const jin417 = snapshots.s_dongjin_f.polities.find((p) => p.title === '东晋');
      const song420 = snapshots.s_nanbei_0.polities.find((p) => p.title === '宋');
      const xia420 = snapshots.s_nanbei_0.polities.find((p) => p.title === '胡夏');
      assert(jin417 && song420 && xia420, 's_dongjin_f/东晋 and s_nanbei_0/宋, 胡夏 must exist');
      assert(
        pointInShape(108.941, 34.341, jin417.shape) &&
          pointInShape(110.25, 34.54, jin417.shape) &&
          pointInShape(112.45, 34.62, jin417.shape) &&
          pointInShape(118.801, 32.061, jin417.shape),
        's_dongjin_f (东晋) must hold Chang’an, Tongguan, Luoyang, and Jiankang'
      );
      assert(
        pointInShape(108.941, 34.341, xia420.shape) &&
          pointInShape(110.25, 34.54, xia420.shape) &&
          pointInShape(110.32, 34.84, xia420.shape) &&
          !pointInShape(108.941, 34.341, song420.shape) &&
          !pointInShape(110.25, 34.54, song420.shape) &&
          pointInShape(112.45, 34.62, song420.shape) &&
          pointInShape(107.02, 33.07, song420.shape) &&
          pointInShape(118.801, 32.061, song420.shape),
        's_nanbei_0 (420 CE) must transfer Chang’an, Tongguan, and Puban to 胡夏 while 宋 keeps Luoyang, Nanzheng, and Jiankang'
      );
    }
    for (const sharedTitle of ['北魏', '西秦', '北燕', '吐谷浑']) {
      const pDj = snapshots.s_dongjin_f.polities.find((p) => p.title === sharedTitle);
      const pNb = snapshots.s_nanbei_0.polities.find((p) => p.title === sharedTitle);
      assert(pDj && pNb, `Both s_dongjin_f and s_nanbei_0 must include ${sharedTitle} at 420 CE`);
      assert.strictEqual(
        JSON.stringify(pDj.shape),
        JSON.stringify(pNb.shape),
        `s_dongjin_f and s_nanbei_0 must share identical polygon geometry for ${sharedTitle} at 420 CE`
      );
    }
    {
      const xl417 = snapshots.s_dongjin_f.polities.find((p) => p.title === '西凉');
      const bl417 = snapshots.s_dongjin_f.polities.find((p) => p.title === '北凉');
      const bl420 = snapshots.s_nanbei_0.polities.find((p) => p.title === '北凉');
      assert(
        xl417 &&
          bl417 &&
          bl420 &&
          !snapshots.s_nanbei_0.polities.some((p) => p.title === '西凉') &&
          pointInShape(94.66, 40.14, xl417.shape) &&
          pointInShape(94.66, 40.14, bl420.shape) &&
          pointInShape(102.64, 37.93, bl417.shape) &&
          pointInShape(102.64, 37.93, bl420.shape),
        's_dongjin_f must split Western Liang (Dunhuang) and Northern Liang (Guzang), merging into Northern Liang in s_nanbei_0'
      );
    }

    // Seamless 580 -> 581 CE transition between s_nanbei_f (577-580) and s_sui_a (581-586):
    // 隋 replaces 北周 with identical borders, while 陈, 西梁, and 吐谷浑 keep 580 CE boundaries until 587/589.
    assert.strictEqual(
      JSON.stringify(snapshots.s_nanbei_f.polities.find((p) => p.title === '北周').shape),
      JSON.stringify(snapshots.s_sui_a.polities.find((p) => p.title === '隋').shape),
      's_nanbei_f (北周) and s_sui_a (隋) must share identical polygon geometry at 581 CE'
    );
    for (const sharedTitle of ['陈', '西梁', '吐谷浑']) {
      const pNb = snapshots.s_nanbei_f.polities.find((p) => p.title === sharedTitle);
      const pSui = snapshots.s_sui_a.polities.find((p) => p.title === sharedTitle);
      assert(pNb && pSui, `Both s_nanbei_f and s_sui_a must include ${sharedTitle}`);
      assert.strictEqual(
        JSON.stringify(pNb.shape),
        JSON.stringify(pSui.shape),
        `s_nanbei_f and s_sui_a must share identical polygon geometry for ${sharedTitle}`
      );
    }
    for (const sk of ['s_sui_a', 's_sui_a2']) {
      const chenPol = snapshots[sk].polities.find((p) => p.title === '陈');
      const suiPol = snapshots[sk].polities.find((p) => p.title === '隋');
      assert(
        chenPol &&
          suiPol &&
          pointInShape(118.801, 32.061, chenPol.shape) &&
          !pointInShape(118.801, 32.061, suiPol.shape),
        `${sk} must keep Jiankang ([118.801, 32.061]) in 陈 and outside 隋 prior to the 589 CE conquest`
      );
    }

    // P0 Northwest Frontier (Hexi Corridor, Longyou/Hehuang, Hetao/Ordos) historical invariants (189-960 CE)
    {
      const hasPolAt = (sk, title, x, y) => {
        const p = (snapshots[sk].polities || []).find((it) => it.title === title);
        return Boolean(p && p.shape && pointInShape(x, y, p.shape));
      };
      // 1) Dunhuang ([94.66, 40.14]) & Yangguan ([94.13, 39.93]) inside Hexi / regular prefectures (25-880 CE)
      for (const [sk, title] of [
        ['s_donghan_a0', '窦融'],
        ['s_donghan_a', '东汉'],
        ['s_donghan_d1', '马腾'],
        ['s_donghan_f', '曹操'],
        ['s_sanguo', '魏'],
        ['s_xijin_a', '晋'],
        ['s_dongjin_a', '前凉'],
        ['s_dongjin_c', '前秦'],
        ['s_dongjin_385', '后凉'],
        ['s_dongjin_399', '西凉（400立）'],
        ['s_nanbei_0', '北凉'],
        ['s_nanbei_a', '北魏'],
        ['s_nanbei_d', '西魏'],
        ['s_nanbei_e', '北周'],
        ['s_sui', '隋'],
        ['s_sui_d', '凉（李轨）'],
        ['s_tang_a1', '唐'],
        ['s_tang_a5y', '唐'],
        ['s_tang_726', '唐'],
        ['s_tang_a5', '唐'],
        ['s_tang_c', '归义军'],
      ]) {
        assert(
          hasPolAt(sk, title, 94.66, 40.14) && hasPolAt(sk, title, 94.13, 39.93),
          `${sk}: Dunhuang ([94.66, 40.14]) and Yangguan ([94.13, 39.93]) must belong to ${title}`
        );
      }
      // 2) Post-215 CE Hetao & Alashan contraction (Jian'an 20): Jiuyuan/Wuyuan ([108.27, 41.10]), Shengle ([111.82, 40.48]), Alashan ([105.60, 39.50]), & Gobi north of Yinshan ([108.50, 42.00]) in Xianbei; Zhongwei ([105.19, 37.51]) & Xinzhou ([112.73, 38.42]) kept
      for (const [sk, coreTitle] of [
        ['s_donghan_e2', '曹操'],
        ['s_donghan_f', '曹操'],
        ['s_sanguo', '魏'],
        ['s_xijin_a', '晋'],
      ]) {
        assert(
          hasPolAt(sk, '鲜卑', 108.27, 41.1) &&
            hasPolAt(sk, '鲜卑', 111.82, 40.48) &&
            hasPolAt(sk, '鲜卑', 105.6, 39.5) &&
            hasPolAt(sk, '鲜卑', 108.5, 42.0) &&
            !hasPolAt(sk, coreTitle, 108.27, 41.1) &&
            !hasPolAt(sk, coreTitle, 105.6, 39.5) &&
            !hasPolAt(sk, coreTitle, 108.5, 42.0) &&
            hasPolAt(sk, coreTitle, 105.19, 37.51) &&
            hasPolAt(sk, coreTitle, 112.73, 38.42),
          `${sk}: Wuyuan, Shengle, Alashan, & Yinshan-north must belong to 鲜卑 after 215 CE while Zhongwei & Xinzhou remain in ${coreTitle}`
        );
      }
      assert(
        snapshots.s_donghan_e.polities.some((p) => p.title === '南匈奴') &&
          !snapshots.s_donghan_e2.polities.some((p) => p.title === '南匈奴'),
        's_donghan_e (214 CE) must retain 南匈奴 while s_donghan_e2 (215-218 CE) removes it'
      );
      // 3) 306-311 CE (s_xijin_a2): Ye in 汉赵, Luoyang/Jinyang in 晋; 311-316 CE (s_xijin_b): Luoyang in 汉赵 while Chang'an (313-316 capital) stays in 晋; 350 CE (s_dongjin_350): Chang'an in 前秦, Ye in 冉魏
      assert(
        hasPolAt('s_xijin_a2', '汉赵', 114.39, 36.1) &&
          hasPolAt('s_xijin_a2', '晋', 112.45, 34.62) &&
          hasPolAt('s_xijin_a2', '晋', 112.55, 37.87),
        's_xijin_a2 (306-311 CE): Ye must belong to 汉赵 while Luoyang and Jinyang belong to 晋'
      );
      assert(
        hasPolAt('s_xijin_b', '汉赵', 112.45, 34.62) && hasPolAt('s_xijin_b', '晋', 108.94, 34.34),
        's_xijin_b (311-316 CE): Luoyang must belong to 汉赵 while Chang\'an stays in 晋'
      );
      assert(
        hasPolAt('s_dongjin_350', '后赵', 108.94, 34.34) &&
          hasPolAt('s_dongjin_350', '冉魏', 114.35, 36.6) &&
          !hasPolAt('s_dongjin_350', '冉魏', 108.94, 34.34) &&
          hasPolAt('s_dongjin_351', '前秦', 108.94, 34.34),
        's_dongjin_350/351 (350–351 CE): Chang\'an shifts from 后赵 in 350 to 前秦 in 351 while Ye belongs to 冉魏'
      );
      // 4) Tuyuhun (吐谷浑) present across Eastern Jin, Northern & Southern Dynasties, Sui, and Early Tang (317-634 CE)
      for (const sk of ['s_dongjin_317', 's_dongjin_c', 's_nanbei_0', 's_nanbei_a', 's_nanbei_e', 's_sui_a', 's_sui', 's_sui_d', 's_tang_0']) {
        assert(
          hasPolAt(sk, '吐谷浑', 99.82, 36.85) &&
            !hasPolAt(sk, '吐谷浑', 96.6, 33.0) &&
            !hasPolAt(sk, '吐谷浑', 91.0, 34.5),
          `${sk}: Qinghai Lake / Fusicheng ([99.82, 36.85]) must belong to 吐谷浑 while Yushu ([96.6, 33.0]) and Hoh Xil ([91.0, 34.5]) stay outside`
        );
      }
      assert(
        hasPolAt('s_sui_c', '隋', 93.51, 42.82) &&
          hasPolAt('s_sui_c', '西海等四郡', 99.82, 36.85) &&
          hasPolAt('s_sui_c', '西海等四郡', 85.53, 38.14) &&
          hasPolAt('s_sui_c', '西海等四郡', 88.17, 39.02) &&
          !hasPolAt('s_sui_c', '西海等四郡', 75.99, 39.47) &&
          hasPolAt('s_sui_c', '吐谷浑', 99.2, 34.1) &&
          !hasPolAt('s_sui_c', '吐谷浑', 92.0, 34.0),
        's_sui_c (609-618 CE): Hami must belong to 隋, Qinghai Lake & Qiemo/Shanshan ([85.53, 38.14], [88.17, 39.02]) to 西海等四郡 while Kashgar stays outside, and Fuyun remnant to southeastern Bayan Har / Hequ ([99.2, 34.1])'
      );
      assert(
        !hasPolAt('s_sanguo_220', '西域长史府', 89.9, 40.5),
        's_sanguo_220 (220-221 CE): 西域长史府 is not yet re-established before 222 CE'
      );
      for (const sk of ['s_sanguo_221', 's_sanguo_a', 's_sanguo', 's_sanguo_b', 's_sanguo_c', 's_xijin_a', 's_xijin', 's_xijin_a2', 's_xijin_b']) {
        assert(
          hasPolAt(sk, '西域长史府', 89.9, 40.5) &&
            hasPolAt(sk, '西域长史府', 89.19, 42.95) &&
            hasPolAt(sk, '西域长史府', 82.96, 41.72) &&
            !hasPolAt(sk, '西域长史府', 79.92, 37.11) &&
            !hasPolAt(sk, '西域长史府', 75.99, 39.47),
          `${sk}: Loulan ([89.9, 40.5]), Turpan ([89.19, 42.95]), and Kucha ([82.96, 41.72]) must belong to 西域长史府 while Hotan ([79.92, 37.11]) and Kashgar ([75.99, 39.47]) stay in western 西域诸国`
        );
      }
      for (const sk of ['s_ming_c', 's_ming_c2']) {
        assert(
          hasPolAt(sk, '清', 111.65, 40.82) &&
            hasPolAt(sk, '清', 109.5, 39.8) &&
            !hasPolAt(sk, '清', 116.4, 39.9) &&
            !hasPolAt(sk, '清', 109.73, 38.29),
          `${sk}: Southern Mongolia / Hohhot ([111.65, 40.82]) and Ordos ([109.5, 39.8]) must belong to 清 while Beijing and Yulin stay outside 清`
        );
      }
      assert(
        hasPolAt('s_qing_a00', '清', 111.65, 40.82) &&
          hasPolAt('s_qing_a00', '清', 109.5, 39.8) &&
          !hasPolAt('s_qing_a00', '清', 104.8, 39.0) &&
          !hasPolAt('s_qing_a00', '大顺', 104.8, 39.0) &&
          !hasPolAt('s_qing_a00', '大顺', 109.5, 39.8) &&
          !hasPolAt('s_qing_a00', '大顺', 111.65, 40.82) &&
          hasPolAt('s_qing_a00', '大顺', 109.73, 38.29) &&
          hasPolAt('s_qing_a00', '大顺', 106.23, 38.49) &&
          hasPolAt('s_qing_a00', '大顺', 102.64, 37.93),
        's_qing_a00 (1644 CE): Ordos and Hohhot must belong to 清, Alxa/Tengger bay ([104.8, 39.0]) stays outside 清 and 大顺, and 大顺 stays south of the Ming Great Wall (Yulin, Ningxia, Wuwei)'
      );
      for (const sk of ['s_ming_b0', 's_ming_b', 's_ming_1616', 's_ming_c0', 's_ming_c', 's_ming_c2']) {
        assert(
          hasPolAt(sk, '明', 116.4, 39.9) &&
            hasPolAt(sk, '明', 119.75, 40.0) &&
            !hasPolAt(sk, '明', 117.93, 40.97) &&
            !hasPolAt(sk, '明', 120.45, 41.57),
          `${sk}: Beijing and Shanhaiguan stay in 明 while Chengde ([117.93, 40.97]) and Chaoyang ([120.45, 41.57]) stay north of the Jizhen Great Wall outside 明`
        );
      }
      assert(
        hasPolAt('s_ming_c', '清', 117.93, 40.97) &&
          hasPolAt('s_ming_c', '明', 120.72, 40.62) &&
          hasPolAt('s_ming_c', '明', 121.13, 41.12),
        's_ming_c (1636-1642 CE): Chengde belongs to 清 while Ningyuan and Jinzhou stay in 明'
      );
      assert(
        hasPolAt('s_ming_c2', '清', 117.93, 40.97) &&
          hasPolAt('s_ming_c2', '清', 121.13, 41.12) &&
          hasPolAt('s_ming_c2', '清', 121.13, 41.02) &&
          hasPolAt('s_ming_c2', '明', 120.72, 40.62),
        's_ming_c2 (1643 CE, post-Songjin): Chengde, Jinzhou, and Songshan belong to 清 while Ningyuan remains in 明'
      );
      assert(
        hasPolAt('s_tang_a1b', '吐谷浑', 99.82, 36.85) &&
          hasPolAt('s_tang_a1b', '吐蕃', 97.5, 34.8) &&
          hasPolAt('s_tang_a3b', '吐蕃', 99.82, 36.85) &&
          !hasPolAt('s_tang_a3b', '吐谷浑', 99.82, 36.85),
        's_tang_a1b..a3 (635-662 CE) must contract 吐谷浑 north of Bayan Har, and s_tang_a3b (663-668 CE) must transfer Qinghai Lake to 吐蕃'
      );
      // 5) Post-763 Eastern Longyou (Qinzhou [105.72, 34.58], Weizhou [104.63, 35.00], Yuanzhou [106.28, 36.01]) in Tubo, Longzhou ([106.86, 34.89]) & Lingzhou in Tang
      for (const sk of ['s_tang_b1', 's_tang_b2', 's_tang_b']) {
        assert(
          hasPolAt(sk, '吐蕃', 105.72, 34.58) &&
            hasPolAt(sk, '吐蕃', 104.63, 35.0) &&
            hasPolAt(sk, '吐蕃', 106.28, 36.01) &&
            hasPolAt(sk, '唐', 106.86, 34.89) &&
            hasPolAt(sk, '唐', 106.28, 38.09),
          `${sk}: Qinzhou, Weizhou, and Yuanzhou must belong to 吐蕃 while Longzhou and Lingzhou stay in 唐`
        );
      }
      // 6) Five Dynasties (907-960 CE): 3 Hexi polities + Dingnan (Xiazhou) vs Shuofang (Lingzhou in Central Plains) + Lanzhou in 吐蕃诸部
      for (const [sk, cpTitle] of [
        ['s_wudai_a', '后梁'],
        ['s_wudai_b1', '后唐'],
        ['s_wudai_b', '后唐'],
        ['s_wudai_c0', '后晋'],
        ['s_wudai_d', '后汉'],
        ['s_wudai_e', '后周'],
        ['s_wudai_e2', '后周'],
      ]) {
        assert(
          hasPolAt(sk, '沙州归义军', 94.66, 40.14) &&
            hasPolAt(sk, '甘州回鹘', 100.45, 38.93) &&
            hasPolAt(sk, '凉州（六谷部）', 102.64, 37.93) &&
            hasPolAt(sk, '吐蕃诸部', 103.83, 36.06) &&
            hasPolAt(sk, '党项（定难军）', 108.78, 37.98) &&
            !hasPolAt(sk, '党项（定难军）', 106.28, 38.09) &&
            hasPolAt(sk, cpTitle, 106.28, 38.09) &&
            hasPolAt(sk, sk === 's_wudai_a' ? '岐' : cpTitle, 104.63, 35.0),
          `${sk}: Five Dynasties NW must map Shazhou, Ganzhou Uyghurs, Liangzhou Liugu, Tibetan Lanzhou, Dingnan Xiazhou, and ${cpTitle} Lingzhou (${sk === 's_wudai_a' ? 'with Weizhou in 岐' : 'and Weizhou'})`
        );
      }
      // 6b) 907-923 s_wudai_a: Li Maozhen's 岐 (Fengxiang/Longdong/Qinzhou) between 后梁, 前蜀, and 党项（定难军）
      const qiPol = (snapshots.s_wudai_a.polities || []).find((p) => p.title === '岐');
      assert(qiPol && qiPol.role === 'rival', 's_wudai_a (907-923): 岐 must be mapped as rival');
      assert(
        hasPolAt('s_wudai_a', '岐', 107.39, 34.52) &&
          hasPolAt('s_wudai_a', '岐', 106.86, 34.89) &&
          hasPolAt('s_wudai_a', '岐', 105.72, 34.58) &&
          hasPolAt('s_wudai_a', '岐', 107.36, 35.33) &&
          hasPolAt('s_wudai_a', '岐', 106.28, 36.01) &&
          hasPolAt('s_wudai_a', '岐', 107.92, 35.5) &&
          hasPolAt('s_wudai_a', '岐', 104.63, 35.0) &&
          hasPolAt('s_wudai_a', '后梁', 108.94, 34.26) &&
          hasPolAt('s_wudai_a', '后梁', 108.71, 34.33) &&
          hasPolAt('s_wudai_a', '后梁', 109.49, 36.59) &&
          hasPolAt('s_wudai_a', '后梁', 106.28, 38.09) &&
          hasPolAt('s_wudai_a', '前蜀', 107.02, 33.07) &&
          hasPolAt('s_wudai_a', '党项（定难军）', 108.78, 37.98),
        's_wudai_a (907-923): Fengxiang/Longzhou/Qinzhou/Jingzhou/Yuanzhou/Ningzhou/Weizhou in 岐; Chang\'an/Xianyang/Yan\'an/Lingzhou in 后梁; Hanzhong in 前蜀; Xiazhou in 党项（定难军）'
      );
    }

    // P1 Northwest Frontier (Eastern Han Juyan & Southern Xiongnu, Riyue Mountain Divide, Wang Mang Xihai, Ming NW) invariants
    {
      const hasPolAt = (sk, title, x, y) => {
        const p = (snapshots[sk].polities || []).find((it) => it.title === title);
        return Boolean(p && p.shape && pointInShape(x, y, p.shape));
      };
      // 1) Eastern Han (25-214 CE): Juyan Oasis ([101.05, 41.95]) & Lingzhou ([106.28, 38.09]) in Han/Hexi/Longyou; Badain Jaran ([102.20, 40.50]) & Yinshan-north ([108.50, 41.80]) in steppe
      assert(
        hasPolAt('s_donghan_a0', '窦融', 101.05, 41.95) &&
          hasPolAt('s_donghan_a0', '窦融', 98.90, 39.98) &&
          hasPolAt('s_donghan_a0', '隗嚣', 106.28, 38.09) &&
          !hasPolAt('s_donghan_a0', '窦融', 102.20, 40.50) &&
          hasPolAt('s_donghan_a0', '匈奴', 102.20, 40.50) &&
          hasPolAt('s_donghan_a0', '匈奴', 108.50, 41.80) &&
          hasPolAt('s_donghan_a', '东汉', 101.05, 41.95) &&
          hasPolAt('s_donghan_a', '东汉', 98.90, 39.98) &&
          hasPolAt('s_donghan_a', '隗嚣', 106.28, 38.09) &&
          !hasPolAt('s_donghan_a', '东汉', 102.20, 40.50) &&
          hasPolAt('s_donghan_a', '匈奴', 102.20, 40.50) &&
          hasPolAt('s_donghan_a', '匈奴', 108.50, 41.80),
        's_donghan_a0 & s_donghan_a: Juyan & Jinta in Dou Rong/Eastern Han, Lingzhou in Wei Xiao, Badain Jaran & Yinshan-north in Xiongnu'
      );
      for (const [sk, hexiPol, steppePol] of [
        ['s_donghan_b2', '东汉', '北匈奴'],
        ['s_donghan_c', '东汉', '北匈奴'],
        ['s_donghan', '东汉', '鲜卑'],
        ['s_donghan_d1', '马腾', '鲜卑'],
        ['s_donghan_d2', '马腾、韩遂', '鲜卑'],
        ['s_donghan_e1', '曹操', '鲜卑'],
      ]) {
        assert(
          hasPolAt(sk, hexiPol, 101.05, 41.95) &&
            hasPolAt(sk, hexiPol, 98.90, 39.98) &&
            hasPolAt(sk, hexiPol, 106.28, 38.09) &&
            !hasPolAt(sk, hexiPol, 102.20, 40.50) &&
            hasPolAt(sk, steppePol, 102.20, 40.50) &&
            hasPolAt(sk, steppePol, 108.50, 41.80),
          `${sk}: Juyan, Jinta, & Lingzhou must belong to ${hexiPol} while Badain Jaran & Yinshan-north belong to ${steppePol}`
        );
      }
      // 2) Southern Xiongnu Tributary (南匈奴, 48-214 CE) in Meiji ([111.05, 39.85]) & Wuyuan ([108.27, 41.10]), excluding Lingzhou ([106.28, 38.09])
      for (const sk of ['s_donghan_b2', 's_donghan_c', 's_donghan', 's_donghan_d1', 's_donghan_d2', 's_donghan_200', 's_donghan_d', 's_donghan_e0', 's_donghan_e1']) {
        assert(
          hasPolAt(sk, '南匈奴', 111.05, 39.85) &&
            hasPolAt(sk, '南匈奴', 108.27, 41.10) &&
            !hasPolAt(sk, '南匈奴', 106.28, 38.09),
          `${sk}: Meiji & Wuyuan must belong to 南匈奴 while Lingzhou stays in Central/Hexi administration`
        );
      }
      // 2b) Battle of Guandu (200-203 CE, s_donghan_200) vs Ye capture (204-207 CE, s_donghan_d)
      assert(
        hasPolAt('s_donghan_200', '曹操', 114.001, 34.751) &&
          hasPolAt('s_donghan_200', '曹操', 116.78, 32.58) &&
          hasPolAt('s_donghan_200', '袁绍', 114.391, 36.101) &&
          !hasPolAt('s_donghan_200', '曹操', 114.391, 36.101) &&
          hasPolAt('s_donghan_200', '孙权', 119.451, 32.201) &&
          hasPolAt('s_donghan_d', '曹操', 114.391, 36.101),
        's_donghan_200 (200-203 CE) must keep Ye under Yuan Shao across the Yellow River while Cao Cao holds Guandu & Shouchun and Sun Quan holds Jiangdong, then pass Ye to Cao Cao in s_donghan_d (204-207 CE)'
      );
      // 3) Riyue Mountain — Linqiang divide & Wang Mang Xihai Commandery (西海郡, 8-23 CE)
      assert(
        hasPolAt('s_xihan_d', '新朝', 100.99, 36.90) && hasPolAt('s_xihan_d', '新朝', 99.85, 36.85),
        's_xihan_d (8-23 CE): Wang Mang Xihai Commandery must encompass Haiyan and Qinghai Lake'
      );
      for (const [sk, corePol] of [
        ['s_xihan_b3a', '汉'],
        ['s_xihan_b', '汉'],
        ['s_donghan_a0', '窦融'],
        ['s_donghan_a', '东汉'],
        ['s_donghan', '东汉'],
        ['s_sanguo', '魏'],
        ['s_xijin_a', '晋'],
      ]) {
        assert(
          hasPolAt(sk, corePol, 101.78, 36.62) &&
            hasPolAt(sk, corePol, 101.26, 36.68) &&
            !hasPolAt(sk, corePol, 100.99, 36.90) &&
            hasPolAt(sk, '西羌', 100.99, 36.90) &&
            hasPolAt(sk, '西羌', 99.85, 36.85),
          `${sk}: Xining & Linqiang must belong to ${corePol} while Haiyan & Qinghai Lake belong to 西羌`
        );
      }
      // 4) Ming Dynasty (1368-1644 CE): 1369-1371 pre-Hexi, 1371-1403 Dongsheng Guard, zero Hami/Dunhuang/Xining ∅ holes, 1513-1644 青海蒙古
      assert(
        hasPolAt('s_ming_0b', '明', 103.83, 36.06) &&
          hasPolAt('s_ming_0b', '北元', 102.64, 37.93) &&
          hasPolAt('s_ming_0b', '北元', 98.51, 39.74),
        's_ming_0b (1369-1371): Lanzhou in 明 while Hexi stays in 北元 before 1372 Feng Sheng campaign'
      );
      for (const sk of ['s_ming_0c', 's_ming_0d', 's_ming_a0']) {
        assert(
          hasPolAt(sk, '明', 101.78, 36.62) && hasPolAt(sk, '明', 111.19, 40.28),
          `${sk}: Xining Guard and front-Hetao Dongsheng Guard ([111.19, 40.28]) must belong to 明`
        );
      }
      for (const sk of Object.keys(snapshots).filter((k) => k.startsWith('s_ming'))) {
        assert(
          snapshots[sk].polities.some((p) => p.shape && pointInShape(93.51, 42.82, p.shape)) &&
            snapshots[sk].polities.some((p) => p.shape && pointInShape(94.66, 40.14, p.shape)) &&
            snapshots[sk].polities.some((p) => p.shape && pointInShape(101.78, 36.62, p.shape)) &&
            !hasPolAt(sk, '明', 100.99, 36.90),
          `${sk}: Hami, Dunhuang, and Xining must have polity coverage and Haiyan must lie west of Ming Riyue border`
        );
      }
      for (const sk of ['s_ming_b', 's_ming_1616', 's_ming_c0', 's_ming_c', 's_ming_c2']) {
        assert(
          hasPolAt(sk, '青海蒙古', 98.85, 36.85) && hasPolAt(sk, '青海蒙古', 100.99, 36.90),
          `${sk}: Qinghai Lake & Qaidam must belong to 青海蒙古 in 1513-1644`
        );
      }

      // P2 Northwest Frontier & Northern Hexi De-Provincialization invariants
      for (const sk of Object.keys(snapshots).filter((k) => /^(s_xihan|s_donghan|s_sanguo|s_xijin|s_dongjin)/.test(k))) {
        const lintanOwners = (snapshots[sk].polities || []).filter((p) => p.shape && pointInShape(103.35, 34.69, p.shape));
        assert.strictEqual(
          lintanOwners.length,
          1,
          `${sk}: Lintan/Zhuoni ([103.35, 34.69], ancient Lintao west) must belong to exactly 1 polity`
        );
      }
      for (const sk of ['s_xihan_b1', 's_xihan_b2', 's_xihan_b3a', 's_xihan_b3b', 's_xihan_b3']) {
        assert(
          hasPolAt(sk, '匈奴', 101.05, 41.95) && !hasPolAt(sk, '汉', 101.05, 41.95),
          `${sk}: pre-102 BCE Juyan ([101.05, 41.95]) must belong to 匈奴 prior to Lu Bode's 102 BCE fortification`
        );
      }
      for (const [sk, hexiPol] of [
        ['s_xihan_b', '汉'],
        ['s_xihan_c', '汉'],
        ['s_xihan_d', '新朝'],
        ['s_xihan_e', '窦融'],
        ['s_donghan_a0', '窦融'],
        ['s_donghan_a', '东汉'],
        ['s_donghan', '东汉'],
        ['s_tang_a5y', '唐'],
        ['s_tang_a5', '唐'],
        ['s_tang_a', '唐'],
        ['s_tang_a6', '唐'],
        ['s_tang_a7', '唐'],
      ]) {
        assert(
          hasPolAt(sk, hexiPol, 101.05, 41.95) &&
            hasPolAt(sk, hexiPol, 101.25, 42.27) &&
            !hasPolAt(sk, hexiPol, 101.05, 42.80) &&
            !hasPolAt(sk, hexiPol, 99.80, 42.10) &&
            !hasPolAt(sk, hexiPol, 102.20, 40.50),
          `${sk}: narrow Ruoshui-Juyan corridor ([101.05, 41.95] & Juyan Hai [101.25, 42.27]) must belong to ${hexiPol} while Mongolia border ([101.05, 42.80]), west Ejina ([99.80, 42.10]), and Badain Jaran ([102.20, 40.50]) stay outside`
        );
      }
      // De-provincialize modern Gansu Mazongshan ([96.80, 41.80]) & modern Minqin-Tengger spike ([103.90, 39.30]) across Han–Five Dynasties + Ming
      const deProvCoreSet = new Set([
        '汉', '新朝', '隗嚣', '窦融', '东汉', '马腾', '马腾、韩遂', '曹操',
        '魏', '晋', '汉赵', '前赵', '后赵', '前凉', '前秦', '后凉', '西凉', '北凉',
        '北魏', '西魏', '北周', '隋', '凉（李轨）', '唐', '武周', '吐蕃', '归义军',
        '沙州归义军', '甘州回鹘', '凉州（六谷部）', '明', '哈密卫', '大顺',
      ]);
      for (const sk of Object.keys(snapshots).filter((k) => /^s_(xihan|donghan|sanguo|xijin|dongjin|nanbei|sui|tang|wudai|ming)(_|$)/.test(k))) {
        const leak = (snapshots[sk].polities || []).find(
          (p) =>
            p.shape &&
            deProvCoreSet.has(p.title) &&
            (pointInShape(96.80, 41.80, p.shape) ||
              pointInShape(103.90, 39.30, p.shape) ||
              pointInShape(102.10, 39.12, p.shape) ||
              pointInShape(105.00, 39.80, p.shape))
        );
        assert(!leak, `${sk}: ${leak ? leak.title : ''} must not inherit modern Gansu Mazongshan ([96.80, 41.80]), Jinchang ([102.10, 39.12]), Minqin-Tengger spike ([103.90, 39.30]), or Helan-west 90-degree desert box ([105.00, 39.80])`);
      }
      for (const sk of ['s_ming_0c', 's_ming_0d', 's_ming_a0', 's_ming_a', 's_ming_1409', 's_ming_a2', 's_ming_b0', 's_ming_b', 's_ming_1616', 's_ming_c0', 's_ming_c']) {
        assert(
          hasPolAt(sk, '明', 103.09, 38.62) && !hasPolAt(sk, '明', 102.00, 38.90),
          `${sk}: Ming must retain Zhenfan Guard ([103.09, 38.62]) while retracting south of [102.00, 38.90] along Yongchang Guard & Ming Great Wall`
        );
      }
      assert(
        hasPolAt('s_xihan_b1', '匈奴', 98.51, 39.74) &&
          hasPolAt('s_xihan_b2', '汉', 98.51, 39.74) &&
          !hasPolAt('s_xihan_b2', '月氏', 98.51, 39.74) &&
          !hasPolAt('s_xihan_e', '刘秀', 108.50, 40.80) &&
          hasPolAt('s_xihan_e', '匈奴', 108.50, 40.80) &&
          hasPolAt('s_xihan_e', '更始', 112.55, 37.87) &&
          !hasPolAt('s_sui_c', '吐蕃', 99.82, 36.85) &&
          !hasPolAt('s_sui_c', '吐谷浑', 99.82, 36.85) &&
          hasPolAt('s_tang_a4', '瀚海·安北都护府（669）', 101.05, 41.95) &&
          !hasPolAt('s_tang_a4', '唐', 101.05, 41.95) &&
          hasPolAt('s_xihan_d2', '赤眉军', 118.83, 35.58) &&
          hasPolAt('s_xihan_d2', '绿林军', 113.07, 31.05) &&
          hasPolAt('s_xihan_d2', '新朝', 108.94, 34.34) &&
          !hasPolAt('s_xihan_e', '刘秀', 118.30, 36.83) &&
          hasPolAt('s_xihan_e', '赤眉军', 118.30, 36.83) &&
          hasPolAt('s_xihan_e', '刘秀', 114.48, 36.61) &&
          hasPolAt('s_xihan_e', '更始', 123.20, 41.20) &&
          !hasPolAt('s_xihan_e', '刘秀', 123.20, 41.20) &&
          hasPolAt('s_xihan_e', '更始', 125.70, 39.00) &&
          !hasPolAt('s_xihan_e', '刘秀', 125.70, 39.00) &&
          hasPolAt('s_xihan_e', '公孙述（蜀）', 104.07, 30.57) &&
          hasPolAt('s_donghan_a0', '赤眉军', 108.94, 34.34) &&
          hasPolAt('s_donghan_a0', '东汉', 112.45, 34.62) &&
          hasPolAt('s_donghan_a0', '东汉', 114.48, 36.61) &&
          hasPolAt('s_donghan_a0', '成家', 104.07, 30.57),
        'P2: pre-121 BCE Xiongnu Hexi, zero s_xihan_b2 Han+Yuezhi overlap, 23-25 CE Liu Xiu out of Hetao & Shandong, 18-22/25-26 CE Lulin-Chimei & Jianwu core polities, zero s_sui_c Xihai+Tubo/Tuyuhun overlap, and 679-689 Anbei Protectorate at Juyan'
      );
    }
    // 427-430 CE (s_nanbei_427) must place Tongwancheng ([108.871, 37.991]) inside 北魏 while keeping 胡夏 and 西秦 until 431 CE
    assert(
      pointInShape(108.871, 37.991, snapshots.s_nanbei_427.polities.find((p) => p.title === '北魏').shape) &&
        snapshots.s_nanbei_427.polities.some((p) => p.title === '胡夏') &&
        snapshots.s_nanbei_427.polities.some((p) => p.title === '西秦'),
      's_nanbei_427 (427-430 CE) must place Tongwancheng inside 北魏 while keeping 胡夏 (in Longdong) and 西秦 until 431 CE'
    );

    for (const [sk, southTitle, northTitle] of nanbeiSnaps) {
      const snap = snapshots[sk];
      assert(snap, `Missing snapshot: ${sk}`);
      const sPol = snap.polities.find((p) => p.title === southTitle);
      assert(sPol && sPol.shape, `${sk} must have Southern Dynasty polity ${southTitle} with valid shape`);
      assert(
        pointInShape(jiankang[0], jiankang[1], sPol.shape),
        `${sk}: Jiankang ([118.801, 32.061]) must be inside Southern Dynasty (${southTitle})`
      );
      assert(
        pointInShape(jingkou[0], jingkou[1], sPol.shape),
        `${sk}: Jingkou ([119.451, 32.201]) must be inside Southern Dynasty (${southTitle})`
      );
      const nPol = snap.polities.find((p) => p.title === northTitle);
      if (nPol && nPol.shape) {
        assert(
          !pointInShape(jiankang[0], jiankang[1], nPol.shape),
          `${sk}: Jiankang must NOT be swallowed by Northern Dynasty (${northTitle})`
        );
        assert(
          !pointInShape(jingkou[0], jingkou[1], nPol.shape),
          `${sk}: Jingkou must NOT be swallowed by Northern Dynasty (${northTitle})`
        );
      }
    }

    // Capital periods & settlement verification for nanbei
    const nbDyn = dynasties.find((d) => d.key === 'nanbei');
    assert(nbDyn, 'Missing nanbei dynasty');
    const findSt = (ancient) => (nbDyn.settlements || []).find((s) => s.ancient === ancient);

    const jiankangNB = findSt('建康');
    assert(jiankangNB && Array.isArray(jiankangNB.capitalPeriods), 'nanbei: 建康 must define capitalPeriods');
    assert.strictEqual(
      JSON.stringify(jiankangNB.capitalPeriods),
      JSON.stringify([[420, 552], [555, 589]]),
      'nanbei: 建康 capitalPeriods must be [[420, 552], [555, 589]]'
    );

    const pingchengNB = findSt('平城');
    assert(pingchengNB && Array.isArray(pingchengNB.capitalPeriods), 'nanbei: 平城 must define capitalPeriods');
    assert.strictEqual(
      JSON.stringify(pingchengNB.capitalPeriods),
      JSON.stringify([[420, 494]]),
      'nanbei: 平城 capitalPeriods must be [[420, 494]]'
    );

    const luoyangNB = findSt('洛阳');
    assert(luoyangNB && Array.isArray(luoyangNB.capitalPeriods), 'nanbei: 洛阳 must define capitalPeriods');
    assert.strictEqual(
      JSON.stringify(luoyangNB.capitalPeriods),
      JSON.stringify([[494, 534]]),
      'nanbei: 洛阳 capitalPeriods must be [[494, 534]]'
    );

    const yeNB = findSt('邺');
    assert(yeNB && Array.isArray(yeNB.capitalPeriods), 'nanbei: 邺 must define capitalPeriods');
    assert.strictEqual(
      JSON.stringify(yeNB.capitalPeriods),
      JSON.stringify([[534, 576]]),
      'nanbei: 邺 capitalPeriods must be [[534, 576]]'
    );

    const changanNB = findSt('长安');
    assert(changanNB && Array.isArray(changanNB.capitalPeriods), 'nanbei: 长安 must define capitalPeriods');
    assert.strictEqual(
      JSON.stringify(changanNB.capitalPeriods),
      JSON.stringify([[535, 581]]),
      'nanbei: 长安 capitalPeriods must be [[535, 581]]'
    );

    const jianglingNB = findSt('江陵');
    assert(jianglingNB && Array.isArray(jianglingNB.capitalPeriods), 'nanbei: 江陵 must define capitalPeriods');
    assert.strictEqual(
      JSON.stringify(jianglingNB.capitalPeriods),
      JSON.stringify([[552, 587]]),
      'nanbei: 江陵 capitalPeriods must be [[552, 587]]'
    );

    const jinyangNB = findSt('晋阳');
    assert(jinyangNB && Array.isArray(jinyangNB.capitalPeriods), 'nanbei: 晋阳 must define capitalPeriods');
    assert.strictEqual(
      JSON.stringify(jinyangNB.capitalPeriods),
      JSON.stringify([[534, 576]]),
      'nanbei: 晋阳 capitalPeriods must be [[534, 576]]'
    );

    const tongwanNB = findSt('统万城');
    assert(tongwanNB && Array.isArray(tongwanNB.capitalPeriods), 'nanbei: 统万城 must define capitalPeriods');
    assert.strictEqual(
      JSON.stringify(tongwanNB.capitalPeriods),
      JSON.stringify([[420, 426]]),
      'nanbei: 统万城 capitalPeriods must be [[420, 426]]'
    );

    const guzangNB = findSt('姑臧');
    assert(guzangNB && Array.isArray(guzangNB.capitalPeriods), 'nanbei: 姑臧 must define capitalPeriods');
    assert.strictEqual(
      JSON.stringify(guzangNB.capitalPeriods),
      JSON.stringify([[420, 439]]),
      'nanbei: 姑臧 capitalPeriods must be [[420, 439]]'
    );

    const longchengNB = findSt('龙城');
    assert(longchengNB && Array.isArray(longchengNB.capitalPeriods), 'nanbei: 龙城 must define capitalPeriods');
    assert.strictEqual(
      JSON.stringify(longchengNB.capitalPeriods),
      JSON.stringify([[420, 436]]),
      'nanbei: 龙城 capitalPeriods must be [[420, 436]]'
    );

    // Verify settlements added
    assert(findSt('东阳城'), 'nanbei: must include 东阳城 (Shandong Qingzhou seat)');
    assert(findSt('东阳'), 'nanbei: must include 东阳 (Zhejiang Jinhua seat)');
    assert(findSt('钟离'), 'nanbei: must include 钟离');

    // Verify 15 phase-change milestones derived from phases
    const expectedMapChanges = [420, 427, 431, 436, 439, 469, 479, 502, 534, 550, 553, 554, 557, 573, 577];
    const actualMapChanges = (nbDyn.milestones || []).filter((m) => ctrl._isPhaseChangeYear(nbDyn, m.year)).map((m) => m.year);
    assert.strictEqual(
      JSON.stringify(actualMapChanges),
      JSON.stringify(expectedMapChanges),
      'nanbei: 15 phase-change milestone years must match'
    );
  }

  // 23z. Sui Dynasty & Tang Dynasty (Zizhi Tongjian, Old/New Book of Tang & Tan Qixiang Vol 5)
  if (!FAST_MODE) {
    const findDyn = (k) => dynasties.find((d) => d.key === k);
    const suiDyn = findDyn('sui');
    const tangDyn = findDyn('tang');
    assert(suiDyn, 'Missing sui dynasty');
    assert(tangDyn, 'Missing tang dynasty');

    const findSt = (dyn, ancient) => (dyn.settlements || []).find((s) => s.ancient === ancient);

    // Sui capitals & periods
    const daxingSui = findSt(suiDyn, '大兴');
    assert(daxingSui && Array.isArray(daxingSui.capitalPeriods), 'sui: 大兴 must define capitalPeriods');
    assert.strictEqual(JSON.stringify(daxingSui.capitalPeriods), JSON.stringify([[581, 618]]), 'sui: 大兴 capitalPeriods must be [[581, 618]]');

    const luoyangSui = findSt(suiDyn, '东都洛阳');
    assert(luoyangSui && Array.isArray(luoyangSui.capitalPeriods), 'sui: 东都洛阳 must define capitalPeriods');
    assert.strictEqual(JSON.stringify(luoyangSui.capitalPeriods), JSON.stringify([[605, 618]]), 'sui: 东都洛阳 capitalPeriods must be [[605, 618]]');

    const jianglingSui = findSt(suiDyn, '江陵');
    assert(jianglingSui && Array.isArray(jianglingSui.capitalPeriods), 'sui: 江陵 must define capitalPeriods');
    assert.strictEqual(JSON.stringify(jianglingSui.capitalPeriods), JSON.stringify([[581, 587]]), 'sui: 江陵 capitalPeriods must be [[581, 587]]');

    // Sui warlord settlements
    for (const w of ['历阳', '金城', '马邑']) {
      assert(findSt(suiDyn, w), `sui: must include late Sui warlord center ${w}`);
    }

    // Sui 5 phase-change milestones (581, 587, 589, 609, 617; 618 merged into tang:618)
    const expectedSuiMapChanges = [581, 587, 589, 609, 617];
    const actualSuiMapChanges = (suiDyn.milestones || []).filter((m) => ctrl._isPhaseChangeYear(suiDyn, m.year)).map((m) => m.year);
    assert.strictEqual(
      JSON.stringify(actualSuiMapChanges),
      JSON.stringify(expectedSuiMapChanges),
      'sui: 5 map change milestone years must match'
    );

    // Tang capitals & periods
    const changanTang = findSt(tangDyn, '长安');
    assert(changanTang && Array.isArray(changanTang.capitalPeriods), 'tang: 长安 must define capitalPeriods');
    assert.strictEqual(
      JSON.stringify(changanTang.capitalPeriods),
      JSON.stringify([[618, 689], [705, 904]]),
      'tang: 长安 capitalPeriods must be [[618, 689], [705, 904]]'
    );

    const luoyangTang = findSt(tangDyn, '东都洛阳');
    assert(luoyangTang && Array.isArray(luoyangTang.capitalPeriods), 'tang: 东都洛阳 must define capitalPeriods');
    assert.strictEqual(
      JSON.stringify(luoyangTang.capitalPeriods),
      JSON.stringify([[690, 704], [904, 907]]),
      'tang: 东都洛阳 capitalPeriods must be [[690, 704], [904, 907]]'
    );

    const taiyuanTang = findSt(tangDyn, '北都太原');
    assert(taiyuanTang && Array.isArray(taiyuanTang.capitalPeriods), 'tang: 北都太原 must define capitalPeriods');
    assert.strictEqual(JSON.stringify(taiyuanTang.capitalPeriods), JSON.stringify([[723, 907]]), 'tang: 北都太原 capitalPeriods must be [[723, 907]]');

    // Tang Six Great Protectorates (六大都护府)
    const sixProtectorates = [
      '安西都护府',
      '北庭都护府',
      '安东都护府',
      '安南都护府',
      '单于大都护府',
      '安北都护府',
    ];
    for (const prot of sixProtectorates) {
      assert(findSt(tangDyn, prot), `tang: must include Six Great Protectorate ${prot}`);
    }

    // Tang warlord settlements
    for (const w of ['洺州', '历阳', '金城']) {
      assert(findSt(tangDyn, w), `tang: must include warlord settlement ${w}`);
    }

    // Tang 31 phase-change milestones derived from phases (907 merged into wudai:907)
    const expectedTangMapChanges = [618, 621, 624, 630, 635, 640, 648, 657, 663, 668, 670, 676, 679, 686, 690, 692, 698, 702, 705, 713, 726, 738, 755, 757, 763, 764, 790, 840, 848, 881, 885];
    const actualTangMapChanges = (tangDyn.milestones || []).filter((m) => ctrl._isPhaseChangeYear(tangDyn, m.year)).map((m) => m.year);
    assert.strictEqual(
      JSON.stringify(actualTangMapChanges),
      JSON.stringify(expectedTangMapChanges),
      'tang: 31 map change milestone years must match'
    );

    // Spatial checks: s_sui_d and s_tang_0 warlords
    const suiD = snapshots.s_sui_d;
    assert(suiD, 'Missing s_sui_d');
    const findPol = (snap, title) => (snap.polities || []).find((p) => p.title === title);

    const tangInSuiD = findPol(suiD, '李渊（唐王）');
    assert(tangInSuiD && pointInShape(108.941, 34.341, tangInSuiD.shape), 's_sui_d: Chang\'an must be inside 李渊（唐王）');
    assert(tangInSuiD && pointInShape(112.551, 37.871, tangInSuiD.shape), 's_sui_d: Taiyuan must be inside 李渊（唐王）');

    const suiInSuiD = findPol(suiD, '隋');
    assert(suiInSuiD && pointInShape(112.451, 34.621, suiInSuiD.shape), 's_sui_d: Luoyang must remain inside 隋');
    assert(suiInSuiD && pointInShape(119.411, 32.391, suiInSuiD.shape), 's_sui_d: Jiangdu must remain inside 隋');
    assert(suiInSuiD && pointInShape(116.401, 39.901, suiInSuiD.shape), 's_sui_d: Zhuojun/Youzhou must remain inside 隋');

    const weiInSuiD = findPol(suiD, '魏（李密）');
    assert(
      weiInSuiD && pointInShape(114.311, 34.801, weiInSuiD.shape) && !pointInShape(112.451, 34.621, weiInSuiD.shape),
      's_sui_d: Kaifeng must be inside 魏（李密） while Luoyang stays outside'
    );

    const xiaInSuiD = findPol(suiD, '夏（窦建德）');
    assert(
      xiaInSuiD && pointInShape(116.12, 38.18, xiaInSuiD.shape) && !pointInShape(116.401, 39.901, xiaInSuiD.shape),
      's_sui_d: Letou must be inside 夏（窦建德） while Zhuojun/Youzhou stays outside'
    );

    const liangInSuiD = findPol(suiD, '梁（萧铣）');
    assert(liangInSuiD && pointInShape(112.241, 30.331, liangInSuiD.shape), 's_sui_d: Jiangling must be inside 梁（萧铣）');

    const tang0 = snapshots.s_tang_0;
    assert(tang0, 'Missing s_tang_0');
    const tangPol0 = findPol(tang0, '唐');
    assert(tangPol0 && pointInShape(108.941, 34.341, tangPol0.shape), 's_tang_0: Chang\'an must be inside 唐');
    assert(tangPol0 && pointInShape(116.401, 39.901, tangPol0.shape), 's_tang_0: Youzhou/Beijing must be inside 唐');

    const zhengInTang0 = findPol(tang0, '郑（王世充）');
    assert(zhengInTang0 && pointInShape(112.451, 34.621, zhengInTang0.shape), 's_tang_0: Luoyang must be inside 郑（王世充）');

    const xiaInTang0 = findPol(tang0, '夏（窦建德）');
    assert(
      xiaInTang0 && pointInShape(116.12, 38.18, xiaInTang0.shape) && !pointInShape(116.401, 39.901, xiaInTang0.shape),
      's_tang_0: Letou must be inside 夏（窦建德） while Youzhou stays outside'
    );

    const liangInTang0 = findPol(tang0, '梁（萧铣）');
    assert(liangInTang0 && pointInShape(114.311, 30.551, liangInTang0.shape), 's_tang_0: Wuchang must be inside 梁（萧铣）');

    const wuInTang0 = findPol(tang0, '吴（杜伏威）');
    assert(
      wuInTang0 && pointInShape(119.411, 32.391, wuInTang0.shape) && !pointInShape(114.311, 30.551, wuInTang0.shape),
      's_tang_0: Jiangdu must be inside 吴（杜伏威） while Wuchang stays outside'
    );

    const tang0b = snapshots.s_tang_0b;
    assert(tang0b, 'Missing s_tang_0b');
    const tangPol0b = findPol(tang0b, '唐');
    assert(
      tangPol0b && pointInShape(114.311, 30.551, tangPol0b.shape) && pointInShape(116.401, 39.901, tangPol0b.shape),
      's_tang_0b: Wuchang and Youzhou must be inside 唐'
    );
    const songFuIn0b = findPol(tang0b, '宋（辅公祏）');
    assert(
      songFuIn0b && pointInShape(118.801, 32.061, songFuIn0b.shape) && !findPol(tang0b, '吴（杜伏威）'),
      's_tang_0b: Danyang must belong to 宋（辅公祏）, not 吴（杜伏威）'
    );

    // High Tang s_tang_a5 core cities inside 唐
    const tangA5 = snapshots.s_tang_a5;
    assert(tangA5, 'Missing s_tang_a5');
    const tangPolA5 = findPol(tangA5, '唐');
    assert(tangPolA5, 's_tang_a5 must have 唐 polity');
    for (const [cName, lng, lat] of [
      ['长安', 108.941, 34.341],
      ['洛阳', 112.451, 34.621],
      ['太原', 112.551, 37.871],
      ['成都', 104.071, 30.571],
      ['广州', 113.261, 23.131],
      ['扬州', 119.411, 32.391],
    ]) {
      assert(pointInShape(lng, lat, tangPolA5.shape), `s_tang_a5: ${cName} must be inside 唐`);
    }
  }

  // 23aa. Mountain-range and boundary-river labels (山川形胜): a deliberately small, household-name set
  {
    const ranges = (sandbox.window.HYDRO_DATA.labels || []).filter((lb) => lb.kind === 'range');
    const expectedRanges = [
      '秦岭', '大巴山', '太行山', '燕山', '阴山', '贺兰山', '祁连山', '天山', '昆仑山', '南岭', '武夷山', '大兴安岭',
      '长白山', '岷山', '大别山', '陇山', '巫山', '葱岭', '燕然山',
      '外兴安岭', '阿尔泰山', '喜马拉雅山', '横断山', '武陵山',
      '吕梁山', '中条山', '泰山', '伏牛山', '恒山', '罗霄山',
    ];
    assert.strictEqual(
      JSON.stringify(ranges.map((r) => r.zh).sort()),
      JSON.stringify([...expectedRanges].sort()),
      'HYDRO_DATA.labels must contain exactly the 30 curated mountain-range labels'
    );
    const deserts = (sandbox.window.HYDRO_DATA.labels || []).filter((lb) => lb.kind === 'desert');
    assert.strictEqual(JSON.stringify(deserts.map((d) => d.zh)), JSON.stringify(['大 漠']), 'Exactly one Gobi watermark label');
    const pamirs = ranges.find((r) => r.zh === '葱岭');
    assert.strictEqual(ctrl._hydroLabelPair(pamirs, 640).zh, '葱岭', 'Pamirs in 640 CE must read 葱岭');
    assert.strictEqual(ctrl._hydroLabelPair(pamirs, 1800).zh, '帕米尔', 'Pamirs in 1800 CE must read 帕米尔');
    const altai = ranges.find((r) => r.zh === '阿尔泰山');
    assert.strictEqual(ctrl._hydroLabelPair(altai, 640).zh, '金山', 'Altai in 640 CE must read 金山');
    assert.strictEqual(ctrl._hydroLabelPair(altai, 1759).zh, '阿尔泰山', 'Altai in 1759 CE must read 阿尔泰山');
    for (const r of ranges) {
      assert(
        typeof r.en === 'string' && r.en.length > 0 && !/[\u4e00-\u9fa5]/.test(r.en),
        `Mountain range ${r.zh} must have a clean English name, got ${JSON.stringify(r.en)}`
      );
      assert(
        Array.isArray(r.coord) && r.coord[0] > 73 && r.coord[0] < 135 && r.coord[1] > 18 && r.coord[1] < 57,
        `Mountain range ${r.zh} label coord must sit inside the map extent, got ${JSON.stringify(r.coord)}`
      );
      assert(Math.abs(r.rot || 0) <= 90, `Mountain range ${r.zh} rotation must stay readable (|rot| <= 90)`);
    }
    const detailRivers = (sandbox.window.HYDRO_DATA.labels || []).filter((lb) => lb.kind === 'river' && lb.tier >= 1);
    const expectedDetailRivers = [
      '鸭绿江', '大同江', '大渡河', '金沙江', '澜沧江', '怒江',
      '乌苏里江', '额尔齐斯河', '嘉陵江', '岷江', '乌江', '钱塘江', '西拉木伦河', '锡尔河', '阿姆河',
      '泗水', '洛水', '北洛河', '颍水', '桑干河', '大凌河', '滦河', '泾水', '闽江', '沅水',
    ];
    assert.strictEqual(
      JSON.stringify(detailRivers.map((lb) => lb.zh).sort()),
      JSON.stringify([...expectedDetailRivers].sort()),
      'Zoom-gated boundary rivers must stay limited to the 25 classic frontier & regional boundary rivers'
    );
    for (const lb of detailRivers) {
      for (const en of lb.eraNames || []) {
        assert(!/[（(]/.test(en.zh), `Boundary river era name must be a single short name, got ${en.zh}`);
      }
    }
    const yaluLabel = detailRivers.find((lb) => lb.zh === '鸭绿江');
    assert.strictEqual(ctrl._hydroLabelPair(yaluLabel, -100).zh, '马訾水', 'Yalu in 100 BCE must resolve to 马訾水');
    assert.strictEqual(ctrl._hydroLabelPair(yaluLabel, 668).zh, '鸭绿水', 'Yalu in 668 CE must resolve to 鸭绿水');
    assert.strictEqual(ctrl._hydroLabelPair(yaluLabel, 1400).zh, '鸭绿江', 'Yalu in 1400 CE must resolve to 鸭绿江');
    const qiantangLabel = detailRivers.find((lb) => lb.zh === '钱塘江');
    assert.strictEqual(ctrl._hydroLabelPair(qiantangLabel, -403).zh, '浙江', 'Qiantang in 403 BCE must resolve to 浙江');
    assert.strictEqual(ctrl._hydroLabelPair(qiantangLabel, 1138).zh, '钱塘江', 'Qiantang in 1138 CE must resolve to 钱塘江');
    const xarLabel = detailRivers.find((lb) => lb.zh === '西拉木伦河');
    assert.strictEqual(ctrl._hydroLabelPair(xarLabel, 500).zh, '饶乐水', 'Xar Moron in 500 CE must resolve to 饶乐水');
    assert.strictEqual(ctrl._hydroLabelPair(xarLabel, 1005).zh, '潢水', 'Xar Moron in 1005 CE must resolve to 潢水');
    assert.strictEqual(ctrl._hydroLabelPair(xarLabel, 1759).zh, '西拉木伦河', 'Xar Moron in 1759 CE must resolve to 西拉木伦河');
    const syrLabel = detailRivers.find((lb) => lb.zh === '锡尔河');
    assert.strictEqual(ctrl._hydroLabelPair(syrLabel, 660).zh, '药杀水', 'Syr Darya in 660 CE must resolve to 药杀水');
    assert.strictEqual(ctrl._hydroLabelPair(syrLabel, 1759).zh, '锡尔河', 'Syr Darya in 1759 CE must resolve to 锡尔河');
    const amuLabel = detailRivers.find((lb) => lb.zh === '阿姆河');
    assert.strictEqual(ctrl._hydroLabelPair(amuLabel, -100).zh, '妫水', 'Amu Darya in 100 BCE must resolve to 妫水');
    assert.strictEqual(ctrl._hydroLabelPair(amuLabel, 1759).zh, '阿姆河', 'Amu Darya in 1759 CE must resolve to 阿姆河');
    const wuLabel = detailRivers.find((lb) => lb.zh === '乌江');
    assert.strictEqual(ctrl._hydroLabelPair(wuLabel, -200).zh, '延江水', 'Wu River in 200 BCE must resolve to 延江水');
    assert.strictEqual(ctrl._hydroLabelPair(wuLabel, 1200).zh, '乌江', 'Wu River in 1200 CE must resolve to 乌江');
    const sangganLabel = detailRivers.find((lb) => lb.zh === '桑干河');
    assert.strictEqual(ctrl._hydroLabelPair(sangganLabel, 400).zh, '漯水', 'Sanggan in 400 CE must resolve to 漯水');
    assert.strictEqual(ctrl._hydroLabelPair(sangganLabel, 936).zh, '桑干河', 'Sanggan in 936 CE must resolve to 桑干河');
    const dalingLabel = detailRivers.find((lb) => lb.zh === '大凌河');
    assert.strictEqual(ctrl._hydroLabelPair(dalingLabel, 400).zh, '白狼水', 'Daling in 400 CE must resolve to 白狼水');
    assert.strictEqual(ctrl._hydroLabelPair(dalingLabel, 1005).zh, '大凌河', 'Daling in 1005 CE must resolve to 大凌河');
    const luanLabel = detailRivers.find((lb) => lb.zh === '滦河');
    assert.strictEqual(ctrl._hydroLabelPair(luanLabel, 400).zh, '濡水', 'Luan in 400 CE must resolve to 濡水');
    assert.strictEqual(ctrl._hydroLabelPair(luanLabel, 1005).zh, '滦河', 'Luan in 1005 CE must resolve to 滦河');
  }

  // 23ab. Ming capitals, Later Jin capitals, and map-change milestones (History of Ming / Ming Shilu)
  {
    const mingD = dynasties.find((d) => d.key === 'ming');
    const mingSt = (name) => (mingD.settlements || []).find((s) => s.ancient === name);
    const capCases = [
      ['应天府', [[1368, 1420]]],
      ['顺天府', [[1421, 1644]]],
      ['赫图阿拉', [[1616, 1621]]],
      ['辽阳', [[1621, 1625]]],
      ['沈阳', [[1625, 1644]]],
    ];
    for (const [name, periods] of capCases) {
      const st = mingSt(name);
      assert(st && st.isCapital, `ming: ${name} must be marked as a capital`);
      assert.strictEqual(JSON.stringify(st.capitalPeriods), JSON.stringify(periods), `ming: ${name} capitalPeriods must be ${JSON.stringify(periods)}`);
    }
    assert(mingSt('辽阳').vanish === undefined, 'ming: 辽阳 must not vanish in 1621 (it became the Later Jin Eastern Capital)');
    assert.strictEqual(ctrl._isSettlementCapital(mingSt('应天府'), 1400), true, 'Nanjing must be the Ming capital in 1400');
    assert.strictEqual(ctrl._isSettlementCapital(mingSt('顺天府'), 1400), false, 'Beijing must not be the Ming capital before 1421');

    const mcYears = (mingD.milestones || []).filter((m) => ctrl._isPhaseChangeYear(mingD, m.year)).map((m) => m.year);
    assert.strictEqual(
      JSON.stringify(mcYears),
      JSON.stringify([1368, 1369, 1371, 1382, 1388, 1407, 1409, 1427, 1449, 1513, 1616, 1621, 1636, 1643, 1644]),
      'ming: map-change milestones must match the phase transitions'
    );

    assert.strictEqual(ctrl._resolveSnapKey(mingD, 1480), 's_ming_b0', 'Ming at 1480 CE must resolve to s_ming_b0');
    if (!FAST_MODE) {
      // Liaodong was Ming from 1371 (Dingliao Garrison at Liaoyang); Naghachu held only Jinshan to the north.
      for (const sk of ['s_ming_0c', 's_ming_0d']) {
        const ming = snapshots[sk].polities.find((p) => p.title === '明');
        const yuan = snapshots[sk].polities.find((p) => p.title === '北元');
        for (const [name, x, y] of [['辽阳', 123.171, 41.271], ['沈阳', 123.431, 41.801], ['广宁', 121.8, 41.6]]) {
          assert(pointInShape(x, y, ming.shape) && !pointInShape(x, y, yuan.shape), `${sk}: ${name} must be inside 明, not 北元`);
        }
        assert(pointInShape(124.03, 42.55, yuan.shape), `${sk}: Kaiyuan ([124.03, 42.55]) north of Ming Liaodong must stay 北元`);
      }
      // Hami Guard survives until Turpan takes it in 1513.
      const hamiAt = (year) => {
        const sk = ctrl._resolveSnapKey(mingD, year);
        return snapshots[sk].polities.filter((p) => pointInShape(93.511, 42.821, p.shape) && p.role !== 'neighbor').map((p) => p.title);
      };
      assert.strictEqual(JSON.stringify(hamiAt(1480)), JSON.stringify(['哈密卫']), 'Hami must be under 哈密卫 in 1480');
      assert.strictEqual(JSON.stringify(hamiAt(1550)), '[]', 'Hami must no longer be a Ming guard in 1550');
    }
    assert(
      !(mingD.milestones || []).find((m) => m.year === 1388).headline.includes('收辽东'),
      'ming 1388: Liaodong was already Ming from 1371; 1387 was the surrender of Naghachu at Jinshan'
    );
    assert(
      !(mingD.milestones || []).find((m) => m.year === 1627).headline.includes('李自成'),
      'ming 1627: Li Zicheng only joined the rebels in 1629-1630'
    );
  }

  // 23ac. Qing snapshots, milestones, and settlements (Draft History of Qing)
  {
    const qingD = dynasties.find((d) => d.key === 'qing');
    assert(qingD, 'qing dynasty definition must exist');

    // s_qing_a1 must have valid caption and note (never undefined)
    assert(
      snapshots.s_qing_a1 && snapshots.s_qing_a1.caption && snapshots.s_qing_a1.note,
      's_qing_a1 must have defined caption and note'
    );
    assert(
      snapshots.s_qing_a1.caption.startsWith('1662'),
      's_qing_a1 caption must start at 1662 (after execution of Yongli Emperor)'
    );
    assert(
      snapshots.s_qing_a && snapshots.s_qing_a.caption.startsWith('1673'),
      's_qing_a caption must start at 1673 (Revolt of Three Feudatories), not 1661'
    );
    assert(
      snapshots.s_qing_f0 && snapshots.s_qing_f0.caption.includes('1864 — 1876'),
      's_qing_f0 caption must cover 1864 — 1876 (s_qing_1876 covers 1876 — 1881)'
    );
    assert(
      snapshots.s_qing_g0 && snapshots.s_qing_g0.caption.includes('1895 — 1898'),
      's_qing_g0 caption must cover 1895 — 1898'
    );

    // All phase transition milestones derive map-change state from phases
    const expectedMapChangeYears = [
      1644, 1645, 1652, 1661, 1662, 1673, 1681, 1683, 1691, 1720, 1755, 1759, 1796, 1853, 1858, 1860, 1864, 1876, 1881, 1895, 1898,
    ];
    const actualMapChangeYears = (qingD.milestones || [])
      .filter((m) => ctrl._isPhaseChangeYear(qingD, m.year))
      .map((m) => m.year);
    assert.strictEqual(
      JSON.stringify(actualMapChangeYears),
      JSON.stringify(expectedMapChangeYears),
      'qing: all 21 phase transition milestones must derive map-change state from phases'
    );

    assert.strictEqual(ctrl._resolveSnapKey(qingD, 1754), 's_qing_c', 'qing 1754 must resolve to s_qing_c');
    assert.strictEqual(ctrl._resolveSnapKey(qingD, 1756), 's_qing_1755', 'qing 1756 must resolve to s_qing_1755');
    if (!FAST_MODE) {
      const q1755 = snapshots.s_qing_1755;
      assert(q1755, 'Missing s_qing_1755');
      const polQing = q1755.polities.find((p) => p.title === '清');
      const polHuibu = q1755.polities.find((p) => p.title === '回部（大小和卓）');
      const polTibet = q1755.polities.find((p) => p.title === '西藏（驻藏大臣）');
      assert(
        polQing && polHuibu && polTibet && !q1755.polities.some((p) => p.title === '准噶尔汗国'),
        's_qing_1755 must include 清, 回部（大小和卓）, 西藏（驻藏大臣） and omit 准噶尔汗国'
      );
      for (const [name, lng, lat] of [
        ['伊犁', 81.321, 43.921],
        ['乌鲁木齐', 87.621, 43.831],
        ['吐鲁番', 89.19, 42.95],
        ['哈密', 93.51, 42.82],
        ['安西州', 95.78, 40.52],
        ['敦煌', 94.661, 40.141],
      ]) {
        assert(pointInShape(lng, lat, polQing.shape) && !pointInShape(lng, lat, polHuibu.shape), `s_qing_1755: ${name} must belong to 清`);
      }
      for (const [name, lng, lat] of [
        ['喀什噶尔', 76.08, 39.47],
        ['叶尔羌', 77.25, 38.41],
        ['和阗', 79.92, 37.11],
        ['阿克苏', 80.26, 41.17],
        ['库车', 82.96, 41.72],
      ]) {
        assert(pointInShape(lng, lat, polHuibu.shape) && !pointInShape(lng, lat, polQing.shape), `s_qing_1755: ${name} must belong to 回部（大小和卓）`);
      }
      assert(pointInShape(91.111, 29.651, polTibet.shape), 's_qing_1755: Lhasa must belong to 西藏（驻藏大臣）');
    }

    // Yanping Fu must be centered at Nanping (not Sanming)
    const qingSt = (name) => (qingD.settlements || []).find((s) => s.ancient === name);
    const yanping = qingSt('延平府');
    assert(yanping && yanping.modern.includes('南平'), 'qing: 延平府 must be centered at Nanping');
    assert(Math.abs(yanping.coord[0] - 118.18) < 0.1 && Math.abs(yanping.coord[1] - 26.64) < 0.1, 'qing: 延平府 coords near Nanping');

    // Key seats and treaty ports
    const kashgar = qingSt('喀什噶尔');
    assert(kashgar && kashgar.appear === 1759, 'qing: 喀什噶尔 must exist from 1759');
    assert.strictEqual(ctrl.inspect({ year: 1800, place: '喀什噶尔' }).polity, '清', 'qing: 喀什噶尔 must resolve to polity 清 in 1800');
    assert.strictEqual(ctrl.inspect({ year: 1885, place: '霍尔果斯' }).polity, '清', 'qing: 霍尔果斯 must resolve to polity 清 in 1885');
    assert.strictEqual(ctrl.inspect({ year: 1870, place: '瑷珲' }).polity, '清', 'qing: 瑷珲 must resolve to polity 清 in 1870');
    assert.strictEqual(ctrl.inspect({ year: 1800, place: '雷州府' }).polity, '清', 'qing: 雷州府 must resolve to polity 清 in 1800');
    assert.strictEqual(ctrl.inspect({ year: 1800, place: '辑安（国内城）' }).polity, '清', 'qing: 辑安（国内城） must resolve to polity 清 in 1800');

    for (const [name, expAppear] of [
      ['吐鲁番', 1759],
      ['安西州', 1759],
      ['阿克苏', 1759],
      ['和阗', 1759],
      ['库车', 1759],
      ['黑城', 1759],
      ['山南', 1727],
      ['噶尔', 1720],
    ]) {
      const st = qingSt(name);
      assert(st && st.appear === expAppear, `qing: ${name} must have appear === ${expAppear}`);
    }

    const taipei = qingSt('台北府');
    assert(taipei && taipei.appear === 1875 && taipei.vanish === 1895, 'qing: 台北府 must exist 1875-1895');

    const qiqi = qingSt('齐齐哈尔');
    assert(qiqi && qiqi.appear === 1699, 'qing: 齐齐哈尔 must exist from 1699');

    const shanghai = qingSt('上海');
    assert(shanghai && shanghai.appear === 1843, 'qing: 上海 must exist from 1843');

    const tianjin = qingSt('天津府');
    assert(tianjin && tianjin.appear === 1725, 'qing: 天津府 must exist from 1725');
  }

  // CUJ 26: Security (Reflected XSS Sanitization), EN inspect(), Person inspect(), Autoplay Mutual Exclusion & IME Guards
  {
    ctrl.locale = 'en';
    const enInsp = ctrl.inspect({ year: 819, place: 'Lantian Pass' });
    assert.strictEqual(enInsp.dynasty.title, 'Tang');
    assert.strictEqual(enInsp.polity, 'Tang');
    assert(enInsp.regions.includes('Guannei Circuit'));
    assert.strictEqual(enInsp.modernProvince, 'Shaanxi');
    assert(enInsp.url.includes('lang=en'));

    const personInsp = ctrl.inspect({ person: 'sushi', stop: 2 });
    assert(
      personInsp.person &&
        personInsp.person.key === 'sushi' &&
        personInsp.person.totalEvents >= 10 &&
        personInsp.person.events[2].site === 'Dongjing Kaifeng' &&
        personInsp.url.includes('person=sushi') &&
        personInsp.url.includes('stop=2'),
      `Expected English inspect({ person: 'sushi', stop: 2 }) to return localized person events, got ${JSON.stringify(personInsp.person)}`
    );
    ctrl.locale = 'zh';

    const xssInspect = ctrl.inspect({
      year: 741,
      place: '长安<img src=x onerror=alert(1)>,洛阳',
    });
    assert(
      xssInspect.route &&
        xssInspect.route.length === 2 &&
        !xssInspect.place.includes('<') &&
        !xssInspect.route[0].place.includes('<'),
      `Expected XSS angle brackets to be stripped from route place tokens, got ${JSON.stringify(xssInspect.place)}`
    );

    // Late Eastern Han & Three Kingdoms (Sanguozhi) territorial & capitalPeriods regression guards
    const sanguoSpotChecks = [
      [{ lng: 118.801, lat: 32.061, year: 220 }, '孙权'], // Jianye 220 CE before imperial title
      [{ lng: 104.071, lat: 30.571, year: 220 }, '刘备'], // Chengdu 220 CE before Shu Han founding (221)
      [{ lng: 104.071, lat: 30.571, year: 221 }, '蜀汉'], // Chengdu 221 CE after Shu Han founding
      [{ lng: 118.801, lat: 32.061, year: 221 }, '孙权'], // Jianye 221-228 CE before Sun Quan's 229 imperial proclamation
      [{ lng: 118.801, lat: 32.061, year: 229 }, '吴'], // Jianye
      [{ lng: 119.451, lat: 32.201, year: 229 }, '吴'], // Jingkou
      [{ lng: 112.121, lat: 32.011, year: 208 }, '刘表'], // Xiangyang on eve of Red Cliffs (208)
      [{ lng: 112.121, lat: 32.011, year: 209 }, '曹操'], // Xiangyang post-208
      [{ lng: 114.30, lat: 30.54, year: 209 }, '孙权'], // Xiakou (southeastern Jiangxia) post-208
      [{ lng: 112.20, lat: 30.35, year: 209 }, '刘备'], // Jiangling / southern Jingzhou (209-210)
      [{ lng: 112.121, lat: 32.011, year: 229 }, '魏'], // Xiangyang in Three Kingdoms
      [{ lng: 123.171, lat: 41.271, year: 196 }, '公孙氏（辽东）'], // Xiangping (Liaodong)
      [{ lng: 123.171, lat: 41.271, year: 220 }, '公孙氏（辽东）'], // Xiangping 220-228
      [{ lng: 123.171, lat: 41.271, year: 229 }, '公孙氏（辽东）'], // Xiangping 229-237 (before 237 Yan title)
      [{ lng: 113.261, lat: 23.131, year: 200 }, '士燮'], // Panyu (Jiaozhou) 189-210
      [{ lng: 113.261, lat: 23.131, year: 211 }, '孙权'], // Panyu submits to Sun Quan 211
      [{ lng: 103.82, lat: 36.06, year: 208 }, '马腾、韩遂'], // Guanlong before Tong Pass
      [{ lng: 103.82, lat: 36.06, year: 211 }, '曹操'], // Guanlong after Tong Pass (211)
      [{ lng: 107.021, lat: 33.071, year: 200 }, '张鲁'], // Nanzheng (Hanzhong) 196-214
      [{ lng: 107.021, lat: 33.071, year: 215 }, '曹操'], // Hanzhong taken by Cao Cao (215)
      [{ lng: 107.021, lat: 33.071, year: 219 }, '刘备'], // Hanzhong taken by Liu Bei (219)
      [{ lng: 111.698, lat: 29.032, year: 215 }, '刘备'], // Wuling west of Xiang River (215)
      [{ lng: 112.941, lat: 28.231, year: 215 }, '孙权'], // Changsha east of Xiang River (215)
    ];
    for (const [opts, expPol] of sanguoSpotChecks) {
      const info = ctrl.inspect(opts);
      assert(
        info && info.polity === expPol,
        `Sanguozhi guard: inspect(${JSON.stringify(opts)}) expected polity "${expPol}", got ${JSON.stringify(info && info.polity)}`
      );
    }
    for (const [sk, expTitles, forbidden] of [
      ['s_sanguo_220', ['魏', '刘备', '孙权', '公孙氏（辽东）'], ['蜀汉', '吴']],
      ['s_sanguo_221', ['魏', '蜀汉', '孙权', '公孙氏（辽东）'], ['刘备', '吴']],
      ['s_sanguo_a', ['魏', '蜀汉', '吴', '公孙氏（辽东）'], ['刘备', '孙权', '燕（公孙氏辽东）']],
    ]) {
      const titles = new Set((snapshots[sk].polities || []).map((p) => p.title));
      for (const t of expTitles) {
        assert(titles.has(t), `${sk} must contain polity "${t}", got ${JSON.stringify([...titles])}`);
      }
      for (const t of forbidden) {
        assert(!titles.has(t), `${sk} must not contain polity "${t}"`);
      }
    }
    const dhDyn = dynasties.find((d) => d.key === 'donghan');
    const sgDyn = dynasties.find((d) => d.key === 'sanguo');
    const dhLuoyang = dhDyn.settlements.find((s) => s.ancient === '洛阳');
    const dhChangan = dhDyn.settlements.find((s) => s.ancient === '长安');
    const dhXu = dhDyn.settlements.find((s) => s.ancient === '许');
    assert(
      ctrl._isSettlementCapital(dhLuoyang, 100) &&
        !ctrl._isSettlementCapital(dhLuoyang, 196) &&
        ctrl._isSettlementCapital(dhChangan, 192) &&
        ctrl._isSettlementCapital(dhXu, 200),
      'Expected donghan capitalPeriods to switch Luoyang (25-189) -> Chang\'an (190-195) -> Xu (196-220)'
    );
    const sgChengdu = sgDyn.settlements.find((s) => s.ancient === '成都');
    const sgWuchang = sgDyn.settlements.find((s) => s.ancient === '武昌');
    const sgJianye = sgDyn.settlements.find((s) => s.ancient === '建业');
    assert(
      ctrl._isSettlementCapital(sgChengdu, 234) &&
        !ctrl._isSettlementCapital(sgChengdu, 265) &&
        ctrl._isSettlementCapital(sgWuchang, 225) &&
        !ctrl._isSettlementCapital(sgWuchang, 234) &&
        ctrl._isSettlementCapital(sgJianye, 234),
      'Expected sanguo capitalPeriods to reflect Chengdu (221-263), Wuchang (221-228, 265-266), and Jianye (229-280)'
    );
    const zgDynCap = dynasties.find((d) => d.key === 'zhanguo');
    const qinDynCap = dynasties.find((d) => d.key === 'qin');
    const wdDynCap = dynasties.find((d) => d.key === 'wudai');
    const nsDynCap = dynasties.find((d) => d.key === 'nansong');
    const zgXianyang = zgDynCap.settlements.find((s) => s.ancient === '咸阳');
    const zgYongcheng = zgDynCap.settlements.find((s) => s.ancient === '雍城');
    const zgYueyang = zgDynCap.settlements.find((s) => s.ancient === '栎阳');
    const zgAnyi = zgDynCap.settlements.find((s) => s.ancient === '安邑');
    const zgJinyang = zgDynCap.settlements.find((s) => s.ancient === '晋阳');
    const zgHandan = zgDynCap.settlements.find((s) => s.ancient === '邯郸');
    const zgYangzhai = zgDynCap.settlements.find((s) => s.ancient === '阳翟');
    const zgDaliang = zgDynCap.settlements.find((s) => s.ancient === '大梁');
    const zgXinzheng = zgDynCap.settlements.find((s) => s.ancient === '新郑');
    const zgChenying = zgDynCap.settlements.find((s) => s.ancient === '陈郢');
    const zgLangya = zgDynCap.settlements.find((s) => s.ancient === '琅琊');
    const zgWu = zgDynCap.settlements.find((s) => s.ancient === '吴');
    const qinXianyang = qinDynCap.settlements.find((s) => s.ancient === '咸阳');
    const wdKaifeng = wdDynCap.settlements.find((s) => s.ancient === '东京开封府');
    const wdLuoyang = wdDynCap.settlements.find((s) => s.ancient === '洛阳');
    const nsLinan = nsDynCap.settlements.find((s) => s.ancient === '临安');
    assert(
      zgXianyang.appear === -350 &&
        !ctrl._isSettlementCapital(zgXianyang, -380) &&
        ctrl._isSettlementCapital(zgXianyang, -330) &&
        ctrl._isSettlementCapital(zgYongcheng, -403) &&
        !ctrl._isSettlementCapital(zgYongcheng, -380) &&
        !ctrl._isSettlementCapital(zgYueyang, -403) &&
        ctrl._isSettlementCapital(zgYueyang, -360) &&
        !ctrl._isSettlementCapital(zgYueyang, -340) &&
        ctrl._isSettlementCapital(zgAnyi, -403) &&
        !ctrl._isSettlementCapital(zgAnyi, -350) &&
        ctrl._isSettlementCapital(zgYangzhai, -403) &&
        !ctrl._isSettlementCapital(zgYangzhai, -350) &&
        ctrl._isSettlementCapital(zgJinyang, -403) &&
        !ctrl._isSettlementCapital(zgJinyang, -380) &&
        !ctrl._isSettlementCapital(zgHandan, -403) &&
        ctrl._isSettlementCapital(zgHandan, -350) &&
        ctrl._isSettlementCapital(zgLangya, -403) &&
        !ctrl._isSettlementCapital(zgLangya, -370) &&
        !ctrl._isSettlementCapital(zgWu, -403) &&
        ctrl._isSettlementCapital(zgWu, -350) &&
        !ctrl._isSettlementCapital(zgWu, -300) &&
        !ctrl._isSettlementCapital(zgDaliang, -380) &&
        ctrl._isSettlementCapital(zgDaliang, -350) &&
        !ctrl._isSettlementCapital(zgXinzheng, -380) &&
        ctrl._isSettlementCapital(zgXinzheng, -350) &&
        ctrl._settlementAncient(zgChenying, -403) === '陈' &&
        ctrl._settlementAncient(zgChenying, -260) === '陈郢' &&
        !ctrl._isSettlementCapital(zgChenying, -300) &&
        ctrl._isSettlementCapital(zgChenying, -260) &&
        !ctrl._isSettlementCapital(zgChenying, -230) &&
        ctrl._isSettlementCapital(qinXianyang, -210) &&
        !ctrl._isSettlementCapital(qinXianyang, -205) &&
        ctrl._isSettlementCapital(wdKaifeng, 915) &&
        !ctrl._isSettlementCapital(wdKaifeng, 928) &&
        ctrl._isSettlementCapital(wdKaifeng, 945) &&
        !ctrl._isSettlementCapital(wdLuoyang, 915) &&
        ctrl._isSettlementCapital(wdLuoyang, 928) &&
        !ctrl._isSettlementCapital(wdLuoyang, 945) &&
        ctrl._isSettlementCapital(nsLinan, 1200) &&
        !ctrl._isSettlementCapital(nsLinan, 1277),
      'Expected zhanguo/qin/wudai/nansong capitalPeriods to track documented capital relocations and dynastic transitions'
    );
    {
      const nsHuining = nsDynCap.settlements.find((s) => s.ancient === '会宁府');
      const nsZhongdu = nsDynCap.settlements.find((s) => s.ancient === '中都');
      const nsBianjing = nsDynCap.settlements.find((s) => s.ancient === '汴京');
      assert(
        ctrl._settlementAncient(nsLinan, 1127) === '杭州' &&
          ctrl._settlementAncient(nsLinan, 1130) === '临安' &&
          !ctrl._isSettlementCapital(nsLinan, 1131) &&
          ctrl._isSettlementCapital(nsLinan, 1138) &&
          nsHuining &&
          ctrl._isSettlementCapital(nsHuining, 1131) &&
          !ctrl._isSettlementCapital(nsHuining, 1153) &&
          nsZhongdu &&
          ctrl._settlementAncient(nsZhongdu, 1131) === '燕京' &&
          !ctrl._isSettlementCapital(nsZhongdu, 1131) &&
          ctrl._settlementAncient(nsZhongdu, 1153) === '中都' &&
          ctrl._isSettlementCapital(nsZhongdu, 1153) &&
          !ctrl._isSettlementCapital(nsZhongdu, 1214) &&
          ctrl._settlementAncient(nsZhongdu, 1271) === '大都' &&
          ctrl._isSettlementCapital(nsZhongdu, 1271) &&
          nsBianjing &&
          !ctrl._isSettlementCapital(nsBianjing, 1200) &&
          ctrl._isSettlementCapital(nsBianjing, 1214) &&
          !ctrl._isSettlementCapital(nsBianjing, 1234),
        'Expected Southern Song & Jin settlements to track Hangzhou->Lin\'an (1129/1138), Huining (1127-1152), Yanjing->Zhongdu->Dadu (1153/1214/1271), and Bianjing (1214-1233)'
      );
      const ms1131 = nsDynCap.milestones.find((m) => m.year === 1131);
      const ms1161 = nsDynCap.milestones.find((m) => m.year === 1161);
      assert(
        ms1131 && ms1131.headline.includes('和尚原') && ms1161 && ms1161.headline.includes('金世宗'),
        'Expected Southern Song milestones to include 1131 Heshangyuan and 1161 Jin Shizong accession'
      );
    }

    sandbox.setInterval = setInterval;
    sandbox.clearInterval = clearInterval;
    delete ctrl.stopAutoplay;
    ctrl.activePerson = {
      profile: ctrl._resolvePersonProfile('sushi'),
      events: ctrl._collectPersonEvents(ctrl._resolvePersonProfile('sushi')),
    };
    ctrl.activePersonEventIdx = 0;
    ctrl.selectPersonEvent = () => {};
    ctrl.jumpToYear = () => {};
    ctrl.closeMilestoneBalloon = () => {};
    ctrl._syncAutoMilestoneBalloon = () => {};
    ctrl.togglePersonAutoplay();
    assert(ctrl.personTimer !== null && !ctrl.playing, 'Expected personTimer to start without timeline playing');
    ctrl.startAutoplay();
    assert(
      ctrl.playing && ctrl.personTimer === null,
      'Expected startAutoplay() to clear personTimer so both timers never run simultaneously'
    );
    ctrl.stopAutoplay();
    assert(!ctrl.playing && ctrl.personTimer === null, 'Expected stopAutoplay() to clear both timers');
    ctrl.activePerson = null;

    assert(
      !fs.existsSync(path.join(ROOT, '.github', 'workflows', 'validate.yml')),
      'Duplicate validate.yml workflow must not exist'
    );
    assert(
      appCode.includes('e.isComposing || e.keyCode === 229'),
      'js/app.js keydown handlers must guard against IME composition events'
    );
  }

  // CUJ 27: Era labels in periods of co-existing regimes — Zizhi Tongjian reference track + regional tracks by location
  {
    ctrl.locale = 'zh';
    const dynByKey = (k) => dynasties.find((d) => d.key === k);
    const dynOf = (y) => dynasties[ctrl._findDynastyIndex(y)];
    const milestoneOf = (k, y, kw) => {
      const m = dynByKey(k).milestones.find((x) => x.year === y && x.headline.includes(kw));
      assert(m, `Missing ${k} milestone ${y} "${kw}"`);
      return m;
    };
    const nanbei = dynByKey('nanbei');

    for (let y = nanbei.fromYear; y < nanbei.toYear; y++) {
      const sp = ctrl._resolveEraSpan(y, nanbei);
      assert(sp[1].startsWith('南朝'), `Reference era for ${y} must follow the Southern Dynasties, got ${sp[1]}`);
    }
    assert.strictEqual(ctrl.formatEraLabel(479, nanbei), '南朝齐高帝·建元元年');
    assert.strictEqual(ctrl.formatEraLabel(523, nanbei), '南朝梁武帝·普通四年');

    const snapPolityTitles = new Set();
    for (const s of Object.values(snapshots)) for (const p of (s && s.polities) || []) snapPolityTitles.add(p.title);
    const regimes = new Set();
    for (const t of loreData.REGIONAL_ERA_TRACKS) {
      regimes.add(t.regime);
      assert(t.polities.length && t.spans.length && t.until >= t.spans[0][0], `Malformed era track ${t.regime}`);
      for (const title of t.polities) {
        assert(snapPolityTitles.has(title), `Era track ${t.regime} polity "${title}" matches no snapshot polity`);
      }
      t.spans.forEach((sp, i) => {
        assert(i === 0 || sp[0] >= t.spans[i - 1][0], `Era track ${t.regime} must be sorted at ${sp[1]}`);
        assert(sp[0] <= t.until && typeof sp[4] === 'string' && sp[4].length >= 3, `Bad span ${JSON.stringify(sp)}`);
      });
      for (let y = t.spans[0][0]; y <= t.until; y++) {
        const lbl = ctrl.formatEraLabel(y, dynOf(y), null, t.regime);
        assert(/年$/.test(lbl) && !/undefined|NaN|·年/.test(lbl), `Bad ${t.regime} era label for ${y}: ${lbl}`);
      }
    }

    for (const d of dynasties) {
      for (const m of d.milestones || []) {
        if (m.eraRegime !== undefined) {
          assert(m.eraRegime === 'reference' || regimes.has(m.eraRegime), `Unknown eraRegime "${m.eraRegime}" on ${d.key} ${m.year}`);
        }
      }
    }

    for (const [k, y, kw, expected] of [
      ['nanbei', 523, '六镇之乱', '北魏孝明帝·正光四年'],
      ['sanguo', 221, '刘备在成都称帝', '蜀汉昭烈帝·章武元年'],
      ['sanguo', 222, '夷陵之战', '吴大帝·黄武元年'],
      ['nanbei', 479, '萧道成', '南朝齐高帝·建元元年'],
      ['nanbei', 553, '尉迟迥', '西魏废帝二年'],
      ['nanbei', 546, '玉壁之战', '西魏文帝·大统十二年'],
      ['wudai', 916, '耶律阿保机', '辽太祖·神册元年'],
      ['beisong', 1038, '元昊', '西夏景宗·天授礼法延祚元年'],
      ['beisong', 1115, '完颜阿骨打', '金太祖·收国元年'],
      ['beisong', 1104, '河湟开边', '北宋徽宗·崇宁三年'],
      ['nansong', 1127, '赵构即位', '南宋高宗·建炎元年'],
      ['nansong', 1131, '和尚原', '南宋高宗·绍兴元年'],
      ['nansong', 1141, '绍兴和议', '南宋高宗·绍兴十一年'],
      ['nansong', 1275, '马可·波罗', '元世祖·至元十二年'],
      ['sanguo', 230, '夷洲', '吴大帝·黄龙二年'],
      ['sanguo', 279, '王濬楼船', '西晋武帝·咸宁五年'],
      ['xijin', 280, '西晋灭吴', '西晋武帝·太康元年'],
      ['nanbei', 529, '陈庆之', '南朝梁武帝·中大通元年'],
      ['beisong', 986, '雍熙北伐', '北宋太宗·雍熙三年'],
      ['beisong', 1123, '燕山府路', '北宋徽宗·宣和五年'],
    ]) {
      assert.strictEqual(ctrl._eventEraLabel(dynByKey(k), milestoneOf(k, y, kw)), expected, `${k} ${y} ${kw}`);
    }

    // Quick search reaches regional-track eras; a bare regime name lists no era rows.
    for (const [q, year, titleKw] of [
      ['太和十八年', 494, '北魏孝文帝'],
      ['正光四年', 523, '北魏孝明帝'],
      ['章武元年', 221, '蜀汉昭烈帝'],
      ['统和二十五年', 1007, '辽圣宗'],
      ['天授礼法延祚元年', 1038, '西夏景宗'],
      ['西魏废帝二年', 553, '西魏废帝'],
      ['普通四年', 523, '南朝梁武帝'],
    ]) {
      const hit = ctrl._queryQuickSearch(q).find((h) => h.kind === 'era');
      assert(hit && hit.year === year && hit.titleZh.includes(titleKw), `Era search "${q}" got ${hit && hit.titleZh}`);
    }
    assert.strictEqual(
      ctrl._queryQuickSearch('太建五年').filter((h) => h.kind === 'era').length,
      1,
      'An era shared by the reference and a regional track must be listed once'
    );
    for (const q of ['北魏', '金', '南宋', 'liao']) {
      assert(!ctrl._queryQuickSearch(q).some((h) => h.kind === 'era'), `Bare regime "${q}" must not list era rows`);
    }

    const frontier = loreData.PLACE_LANDMARK_EVENTS.find((lm) => lm.year === 523 && (lm.zh || '').includes('六镇乱起'));
    assert(frontier, 'Missing 523 Six Garrisons landmark event');
    assert.strictEqual(ctrl.formatEraLabel(523, nanbei, frontier.coord), '北魏孝明帝·正光四年');
    assert.strictEqual(ctrl.inspect({ year: 523, lng: 109.5, lat: 40.95 }).era, '北魏孝明帝·正光四年');

    ctrl.locale = 'en';
    assert(
      ctrl.formatEraLabel(523, nanbei, [109.5, 40.95]).endsWith('Emp. Xiaoming of N. Wei'),
      'English era label must name the regime ruling the location'
    );
    ctrl.locale = 'zh';

    // Async lazy-snapshot hydration updates both milestone balloon and #bubble-text;
    // scrubber pill follows exact-year milestone era while leaving non-milestone years on reference track.
    {
      const bubbleEl = { title: '', style: { setProperty() {} } };
      const bubbleTextEl = { textContent: '' };
      const balloonClasses = new Set();
      const m494 = milestoneOf('nanbei', 494, '北魏孝文帝迁都');
      const snap494Key = ctrl._resolveSnapKey(nanbei, 494);
      const eraCtrl = Object.assign(Object.create(ctrl), {
        _syncAutoMilestoneBalloon: ControllerClass.prototype._syncAutoMilestoneBalloon,
        closeMilestoneBalloon: ControllerClass.prototype.closeMilestoneBalloon,
        locale: 'zh',
        year: 494,
        dynastyIdx: dynasties.indexOf(nanbei),
        activePerson: null,
        challenge: null,
        activeMilestone: null,
        dismissedCalloutIds: new Set(),
        snapshots: { ...snapshots },
        milestoneBalloon: {
          innerHTML: '',
          classList: {
            add: (...c) => c.forEach((x) => balloonClasses.add(x)),
            remove: (...c) => c.forEach((x) => balloonClasses.delete(x)),
            contains: (x) => balloonClasses.has(x),
          },
          querySelector: () => null,
          querySelectorAll: () => [],
        },
        grpMilestones: { querySelectorAll: () => [], classList: { contains: () => false } },
        _id: (id) => (id === 'scrubber-Bubble' ? bubbleEl : id === 'bubble-text' ? bubbleTextEl : null),
        _highlightCurrentMilestone: () => {},
        _updateMilestoneStates: () => {},
        _measureMilestoneBalloonSize: () => {},
        _positionMilestoneBalloon: () => {},
        _positionScrubberBubble: () => {},
      });
      delete eraCtrl.snapshots[snap494Key];
      eraCtrl._syncAutoMilestoneBalloon(nanbei);
      eraCtrl._syncScrubberUi();
      assert(
        eraCtrl.milestoneBalloon.innerHTML.includes('南朝齐明帝·建武元年'),
        'Before lazy snapshot loads, 494 fallback shows reference era'
      );
      eraCtrl.snapshots[snap494Key] = snapshots[snap494Key];
      eraCtrl._syncAutoMilestoneBalloon(nanbei);
      eraCtrl._syncScrubberUi();
      assert(
        eraCtrl.milestoneBalloon.innerHTML.includes('北魏孝文帝·太和十八年'),
        `After lazy snapshot loads, 494 auto callout must refresh to Northern Wei era: ${eraCtrl.milestoneBalloon.innerHTML}`
      );
      assert.strictEqual(
        bubbleTextEl.textContent,
        '公元 494 年 · 北魏孝文帝·太和十八年',
        'Scrubber pill on exact milestone 494 must sync to Northern Wei era'
      );
      // Non-auto manual balloon also refreshes when snapshot finishes loading
      delete eraCtrl.snapshots[snap494Key];
      eraCtrl.openMilestoneBalloon(nanbei, m494, { isAuto: false });
      assert(eraCtrl.milestoneBalloon.innerHTML.includes('南朝齐明帝·建武元年'));
      eraCtrl.snapshots[snap494Key] = snapshots[snap494Key];
      eraCtrl._syncAutoMilestoneBalloon(nanbei);
      assert(
        eraCtrl.milestoneBalloon.innerHTML.includes('北魏孝文帝·太和十八年'),
        'Manual 494 balloon must also refresh once snapshot hydrates'
      );
      // Non-milestone year stays on Zizhi Tongjian reference chronology
      eraCtrl.year = 496;
      eraCtrl._syncScrubberUi();
      assert.strictEqual(
        bubbleTextEl.textContent,
        '公元 496 年 · 南朝齐明帝·建武三年',
        'Non-milestone year 496 scrubber pill must stay on reference chronology'
      );
      // 1616 Later Jin milestone must not attach Ming Shenzong temple title
      const ming = dynByKey('ming');
      eraCtrl.year = 1616;
      eraCtrl.dynastyIdx = dynasties.indexOf(ming);
      eraCtrl.activeMilestone = null;
      eraCtrl._syncScrubberUi();
      assert.strictEqual(bubbleTextEl.textContent, '公元 1616 年 · 后金天命元年');
      assert(
        !bubbleEl.title.includes('明神宗'),
        `Regional milestone scrubber title must not carry Ming temple name: ${bubbleEl.title}`
      );
    }
  }

  // CUJ 28: Timeline autoplay is event-driven — the playhead lands only on event nodes
  // (milestone years + territory-snapshot boundaries), never on empty calendar years, dwells
  // one beat on ordinary events and longer on map-changing nodes, and keeps the event callout.
  {
    const proto = ControllerClass.prototype;
    let tick = null;
    sandbox.setInterval = (fn) => {
      tick = fn;
      return 1;
    };
    sandbox.clearInterval = () => {};
    delete ctrl.stopAutoplay;
    Object.assign(ctrl, { activePerson: null, challenge: null, personTimer: null });
    ctrl.closeMilestoneBalloon = () => {};
    ctrl._syncAutoMilestoneBalloon = () => {};
    const visited = [];
    ctrl.jumpToYear = function (y) {
      this.year = y;
      this.dynastyIdx = this._findDynastyIndex(y);
      visited.push(y);
    };
    ctrl.year = ctrl.minYear;
    ctrl.startAutoplay();
    const stops = proto._autoplayStops.call(ctrl).filter((s) => s.year > ctrl.minYear);
    const stopYears = new Set(stops.map((s) => s.year));
    const yearTicks = new Map();
    let totalTicks = 0;
    while (ctrl.playing && totalTicks < 20000) {
      tick();
      totalTicks++;
      yearTicks.set(ctrl.year, (yearTicks.get(ctrl.year) || 0) + 1);
    }
    assert(!ctrl.playing && ctrl.year === ctrl.maxYear, `Autoplay must stop at ${ctrl.maxYear}, got ${ctrl.year}`);

    const missed = stops.filter((s) => !visited.includes(s.year)).map((s) => s.year);
    assert.strictEqual(missed.length, 0, `Autoplay skipped event nodes ${missed.slice(0, 8).join(', ')}`);
    const strays = visited.filter((y) => !stopYears.has(y) && y !== ctrl.maxYear);
    assert.strictEqual(strays.length, 0, `Autoplay must jump node-to-node, but landed on empty years ${strays.slice(0, 8).join(', ')}`);
    for (const s of stops) {
      const dwell = yearTicks.get(s.year) || 0;
      if (s.hold) assert(dwell >= 10, `Autoplay must hold ~2.8 s on map-changing node ${s.year}, got ${dwell} ticks`);
      else assert(dwell >= 4, `Autoplay must show ordinary event ${s.year} for ~1.1 s, got ${dwell} ticks`);
    }
    for (const y of [-221, 755, 1127]) {
      assert(stops.some((s) => s.year === y && s.hold), `Autoplay must hold on the border change in ${y}`);
    }
    // Snapshot boundaries without a same-year milestone (1335) must not create
    // orphan autoplay stops without an event headline.
    for (const y of [1335]) {
      assert(!stops.some((s) => s.year === y), `Autoplay must not stop on milestone-less snapshot boundary ${y}`);
    }
    // Single-source-of-truth: DYNASTY_DATA milestones must not store redundant isMapChange flags,
    // and _isPhaseChangeYear derives phase transitions across dynasties.
    for (const d of dynasties) {
      for (const m of d.milestones || []) {
        assert(!('isMapChange' in m), `${d.key}:${m.year} milestone must not carry redundant isMapChange`);
      }
    }
    for (const [dKey, py] of [
      ['xihan', -127],
      ['wudai', 936],
      ['beisong', 1038],
      ['nansong', 1141],
    ]) {
      const targetDyn = dynasties.find((d) => d.key === dKey);
      assert(targetDyn && ctrl._isPhaseChangeYear(targetDyn, py), `${dKey}:${py} must be derived as a phase change year`);
    }
    const holdCount = stops.filter((s) => s.hold).length;
    assert(holdCount >= 180 && holdCount < stops.length, `Expected ~180+ map-changing nodes among ${stops.length}, got ${holdCount}`);
    const runMin = (totalTicks * 280) / 60000;
    assert(runMin > 12 && runMin < 18, `A 1× full run should take ~16 min (≈215+ map nodes × 2.8 s + ≈325 events × 1.1 s), got ${runMin.toFixed(1)} min`);

    const tang = dynasties.find((d) => d.key === 'tang');
    Object.assign(ctrl, {
      playing: true,
      year: 755,
      dynastyIdx: dynasties.indexOf(tang),
      activeMilestone: null,
      dismissedCalloutIds: new Set(),
      milestoneBalloon: {
        innerHTML: '',
        classList: { remove() {}, add() {}, contains: () => false },
        querySelector: () => null,
      },
      grpMilestones: { querySelectorAll: () => [], classList: { contains: () => false } },
      _positionMilestoneBalloon: () => {},
      _highlightCurrentMilestone: () => {},
    });
    proto._syncAutoMilestoneBalloon.call(ctrl, tang);
    assert(
      ctrl.activeMilestone && ctrl.activeMilestone.isAuto && ctrl.activeMilestone.milestone.year === 755,
      'The event callout must follow the current milestone while autoplay runs'
    );
    ctrl.milestoneBalloon.innerHTML = 'unchanged';
    proto._syncAutoMilestoneBalloon.call(ctrl, tang);
    assert.strictEqual(ctrl.milestoneBalloon.innerHTML, 'unchanged', 'An auto callout already showing the milestone must not be rebuilt');
    ctrl.locale = 'en';
    proto._syncAutoMilestoneBalloon.call(ctrl, tang);
    assert.notStrictEqual(ctrl.milestoneBalloon.innerHTML, 'unchanged', 'A locale switch must rebuild the auto callout');
    Object.assign(ctrl, { locale: 'zh', playing: false, activeMilestone: null });
    {
      const idx755 = tang.milestones.findIndex((m) => m.year === 755);
      const prevM = tang.milestones[idx755 - 1];
      const nextIdx = tang.milestones.findIndex((m, i) => i > idx755 && tang.milestones[i + 1] && tang.milestones[i + 1].year - m.year > 1);
      const midM = tang.milestones[nextIdx];
      const midId = `tang:${nextIdx}`;
      ctrl.year = midM.year;
      ctrl.dismissedCalloutIds = new Set();
      proto._syncAutoMilestoneBalloon.call(ctrl, tang);
      assert(ctrl.activeMilestone && ctrl.activeMilestone.milestone.year === midM.year, `Expected auto callout on ${midM.year}`);
      // Closing the callout suppresses reopening while staying on the same milestone (exact or trailing year)
      ctrl.dismissedCalloutIds.add(midId);
      proto.closeMilestoneBalloon.call(ctrl);
      proto._syncAutoMilestoneBalloon.call(ctrl, tang);
      assert.strictEqual(ctrl.activeMilestone, null, `Dismissed ${midM.year} callout must stay closed on ${midM.year}`);
      ctrl.year = midM.year + 1;
      proto._syncAutoMilestoneBalloon.call(ctrl, tang);
      assert.strictEqual(ctrl.activeMilestone, null, `Dismissed ${midM.year} callout must stay closed on trailing year ${midM.year + 1}`);
      // Navigating forward to another milestone clears the stale dismissal so returning reopens it
      ctrl.year = tang.milestones[nextIdx + 1].year;
      proto._syncAutoMilestoneBalloon.call(ctrl, tang);
      assert(!ctrl.dismissedCalloutIds.has(midId), 'Navigating forward must prune the previous callout dismissal');
      ctrl.year = midM.year;
      proto._syncAutoMilestoneBalloon.call(ctrl, tang);
      assert(ctrl.activeMilestone && ctrl.activeMilestone.milestone.year === midM.year, `Returning from ahead must reopen ${midM.year} callout`);
      // Navigating backward and returning also reopens the previously dismissed milestone
      ctrl.dismissedCalloutIds.add(midId);
      proto.closeMilestoneBalloon.call(ctrl);
      ctrl.year = prevM.year;
      proto._syncAutoMilestoneBalloon.call(ctrl, tang);
      assert(ctrl.activeMilestone && ctrl.activeMilestone.milestone.year === prevM.year, `Stepping back to ${prevM.year} must open its callout`);
      ctrl.year = midM.year;
      proto._syncAutoMilestoneBalloon.call(ctrl, tang);
      assert(ctrl.activeMilestone && ctrl.activeMilestone.milestone.year === midM.year, `Returning from behind must reopen ${midM.year} callout`);
      Object.assign(ctrl, { activeMilestone: null, dismissedCalloutIds: new Set() });
    }

    // CUJ 28b: Hiding #chk-milestones switches stepping & autoplay to pure-territory snapshots, locks camera pan, and toggles timeline ticks cleanly
    assert(
      styleCss.includes('#scrubber-dock.is-milestones-hidden .band-ev-dot') &&
        styleCss.includes('.band-phase-tick.is-silent-phase') &&
        indexHtml.includes('id="chk-milestones"'),
      'Expected #chk-milestones pure-territory CSS rules and checkbox markup'
    );
    const savedGrpM = ctrl.grpMilestones;
    const savedEnsureView = ctrl._ensureMilestoneInView;
    const savedOpenBalloon = ctrl.openMilestoneBalloon;
    let hiddenFlag = true;
    ctrl.grpMilestones = {
      querySelectorAll: () => [],
      classList: { contains: (cls) => cls === 'is-hidden' && hiddenFlag },
    };
    const tStops = proto._autoplayStops.call(ctrl).filter((s) => s.year > ctrl.minYear);
    assert(
      tStops.length >= 195 && tStops.length < stops.length && tStops.every((s) => s.hold),
      `Pure-territory autoplay must visit only territory transitions (~207 vs ${stops.length}), got ${tStops.length}`
    );
    const tStopYears = new Set(tStops.map((s) => s.year));
    for (const silentY of [617, 881, 1335, 1927]) {
      assert(tStopYears.has(silentY), `Pure-territory mode must include snapshot boundary ${silentY}`);
    }
    for (const narrativeY of [626, 725, 736, 737]) {
      assert(!tStopYears.has(narrativeY), `Pure-territory mode must skip non-snapshot milestone ${narrativeY}`);
    }
    let cameraPanCalls = 0;
    let balloonOpenCalls = 0;
    ctrl._ensureMilestoneInView = () => {
      cameraPanCalls++;
    };
    ctrl.openMilestoneBalloon = () => {
      balloonOpenCalls++;
    };
    ctrl.year = 624;
    ctrl.dynastyIdx = dynasties.indexOf(tang);
    proto.stepTimelineNode.call(ctrl, 1);
    assert.strictEqual(ctrl.year, 630, `Expected forward territory step from 624 to skip 626/627 and land on 630, got ${ctrl.year}`);
    proto.stepTimelineNode.call(ctrl, -1);
    assert.strictEqual(ctrl.year, 624, `Expected backward territory step from 630 to land on 624, got ${ctrl.year}`);
    assert.strictEqual(cameraPanCalls, 0, 'Pure-territory stepping must not auto-pan camera');
    assert.strictEqual(balloonOpenCalls, 0, 'Pure-territory stepping must not open milestone balloon');

    // Chronicle clicks under hidden #chk-milestones must also suppress #milestone-balloon while keeping activeMilestone
    {
      const m755 = tang.milestones.find((m) => m.year === 755);
      const balloonClasses = new Set(['is-hidden']);
      const vfClasses = new Set();
      const savedBalloon = ctrl.milestoneBalloon;
      const savedLocale = ctrl.locale;
      const savedId = ctrl._id;
      const savedUpdateStates = ctrl._updateMilestoneStates;
      const savedMeasure = ctrl._measureMilestoneBalloonSize;
      const savedSyncPeek = ctrl._syncMobileChroniclePeek;
      const savedViewport = {
        classList: {
          add: (c) => vfClasses.add(c),
          remove: (c) => vfClasses.delete(c),
          contains: (c) => vfClasses.has(c),
        },
      };
      ctrl._id = (id) => (id === 'viewport-frame' ? savedViewport : savedId.call(ctrl, id));
      ctrl._updateMilestoneStates = () => {};
      ctrl._measureMilestoneBalloonSize = () => {};
      ctrl._syncMobileChroniclePeek = () => {};
      ctrl.milestoneBalloon = {
        innerHTML: '',
        classList: {
          add: (...cs) => cs.forEach((c) => balloonClasses.add(c)),
          remove: (...cs) => cs.forEach((c) => balloonClasses.delete(c)),
          contains: (c) => balloonClasses.has(c),
        },
        querySelector: () => null,
      };
      try {
        hiddenFlag = true;
        balloonClasses.delete('is-hidden');
        vfClasses.add('has-open-milestone-balloon');
        ctrl.year = 755;
        ctrl.dynastyIdx = dynasties.indexOf(tang);
        savedOpenBalloon.call(ctrl, tang, m755, { fromChronicle: true });
        assert(
          balloonClasses.has('is-hidden') && !vfClasses.has('has-open-milestone-balloon'),
          'Chronicle click when #chk-milestones is hidden must keep #milestone-balloon hidden'
        );
        assert(
          ctrl.activeMilestone && ctrl.activeMilestone.milestone === m755,
          'Chronicle click when #chk-milestones is hidden must still select activeMilestone for list highlight and source'
        );

        hiddenFlag = false;
        ctrl.locale = 'zh';
        savedOpenBalloon.call(ctrl, tang, m755, { fromChronicle: true });
        assert(
          !balloonClasses.has('is-hidden') && vfClasses.has('has-open-milestone-balloon'),
          'Chronicle click when #chk-milestones is visible must open #milestone-balloon'
        );
        assert(
          ctrl.milestoneBalloon.innerHTML.includes('图层 → 重大事件'),
          'Zh close button tooltip must mention 图层 → 重大事件'
        );
        ctrl.locale = 'en';
        savedOpenBalloon.call(ctrl, tang, m755, { fromChronicle: true });
        assert(
          ctrl.milestoneBalloon.innerHTML.includes('Layers → Events'),
          'En close button tooltip must mention Layers → Events'
        );
      } finally {
        ctrl.milestoneBalloon = savedBalloon;
        ctrl.locale = savedLocale;
        ctrl._id = savedId;
        ctrl._updateMilestoneStates = savedUpdateStates;
        ctrl._measureMilestoneBalloonSize = savedMeasure;
        ctrl._syncMobileChroniclePeek = savedSyncPeek;
        hiddenFlag = true;
      }
      assert(
        appCode.includes('fromChronicle: true') &&
          appCode.includes('if (!milestonesHidden) {\n            this._frameMilestoneAnchors(') &&
          appCode.includes('if (!milestonesHidden && ev.coord) this._panToward('),
        'js/app.js must route chronicle list clicks through fromChronicle and guard framing/panning with !milestonesHidden'
      );
    }

    visited.length = 0;
    ctrl.year = ctrl.minYear;
    ctrl.startAutoplay();
    totalTicks = 0;
    while (ctrl.playing && totalTicks < 20000) {
      tick();
      totalTicks++;
    }
    assert(!ctrl.playing && ctrl.year === ctrl.maxYear, `Pure-territory autoplay must reach ${ctrl.maxYear}, got ${ctrl.year}`);
    const tMissed = tStops.filter((s) => !visited.includes(s.year)).map((s) => s.year);
    assert.strictEqual(tMissed.length, 0, `Pure-territory autoplay skipped stops ${tMissed.slice(0, 8).join(', ')}`);
    const tStrays = visited.filter((y) => !tStopYears.has(y) && y !== ctrl.maxYear);
    assert.strictEqual(tStrays.length, 0, `Pure-territory autoplay landed on non-territory years ${tStrays.slice(0, 8).join(', ')}`);

    hiddenFlag = false;
    assert.strictEqual(proto._autoplayStops.call(ctrl).filter((s) => s.year > ctrl.minYear).length, stops.length);
    ctrl.year = 624;
    ctrl.dynastyIdx = dynasties.indexOf(tang);
    proto.stepTimelineNode.call(ctrl, 1);
    assert.strictEqual(ctrl.year, 626, `Restoring events layer must resume stopping at 626, got ${ctrl.year}`);
    // Normal stepTimelineNode must exclude dead focusYear stops and step cleanly between events
    delete ctrl._timelineStepYears;
    ctrl.year = 1197;
    ctrl.dynastyIdx = ctrl._findDynastyIndex(1197);
    proto.stepTimelineNode.call(ctrl, 1);
    assert.strictEqual(ctrl.year, 1206, `Expected forward step from 1197 to skip dead focusYear 1200 and land on 1206, got ${ctrl.year}`);
    proto.stepTimelineNode.call(ctrl, -1);
    assert.strictEqual(ctrl.year, 1197, `Expected backward step from 1206 to return to 1197, got ${ctrl.year}`);
    const deadFocusYears = [-100, 250, 741, 950, 1100, 1200, 1300, 1450, 1800, 2026];
    for (const dy of deadFocusYears) {
      assert(!ctrl._timelineStepYears.includes(dy), `Dead focusYear ${dy} must not appear in _timelineStepYears`);
    }
    const validStepYears = new Set();
    for (const d of dynasties) {
      validStepYears.add(d.fromYear);
      for (const m of d.milestones || []) validStepYears.add(ctrl._clampYearToDynasty(d, m.year));
    }
    for (const sy of ctrl._timelineStepYears) {
      assert(validStepYears.has(sy), `Step year ${sy} must correspond to a dynasty start or milestone`);
    }
    ctrl.year = 2010;
    ctrl.dynastyIdx = ctrl._findDynastyIndex(2010);
    proto.stepTimelineNode.call(ctrl, 1);
    assert.strictEqual(ctrl.year, 2010, `Forward step from final node 2010 must stay on 2010, got ${ctrl.year}`);
    ctrl.grpMilestones = savedGrpM;
    ctrl._ensureMilestoneInView = savedEnsureView;
    ctrl.openMilestoneBalloon = savedOpenBalloon;
  }

  // CUJ 29: Scrubber drag — pointermove bursts coalesce via requestAnimationFrame, unchanged
  // years are skipped, pointerup flushes a pending frame, and pointercancel drops it.
  {
    const proto = ControllerClass.prototype;
    let rafFn = null;
    let rafSeq = 0;
    const cancelled = new Set();
    sandbox.requestAnimationFrame = (fn) => {
      rafFn = fn;
      return ++rafSeq;
    };
    sandbox.cancelAnimationFrame = (id) => {
      cancelled.add(id);
      rafFn = null;
    };
    const flushRaf = () => {
      const fn = rafFn;
      rafFn = null;
      if (fn) fn();
    };
    const handlers = {};
    let rectReads = 0;
    const track = {
      addEventListener(type, fn) {
        handlers[type] = fn;
      },
      setPointerCapture() {},
      getBoundingClientRect() {
        rectReads++;
        return { left: 0, width: 1000 };
      },
    };
    const jumps = [];
    Object.assign(ctrl, {
      challenge: null,
      year: ctrl.minYear,
      _recordGestureClick: () => {},
      stopAutoplay: () => {},
      _clearQuickSearchInput: () => {},
      jumpToYear(y) {
        this.year = y;
        jumps.push(y);
      },
    });
    proto._bindScrubberDrag.call(ctrl, track);

    // 1. pointerdown always jumps (even if already on that year); same year on pointermove is skipped.
    handlers.pointerdown({ pointerId: 1, clientX: 500 });
    assert.strictEqual(jumps.length, 1, 'pointerdown must jump immediately');
    handlers.pointerdown({ pointerId: 1, clientX: 500 });
    assert.strictEqual(jumps.length, 2, 'pointerdown on the current year must still run jumpToYear');
    const y500 = ctrl.year;
    handlers.pointermove({ clientX: 500 });
    flushRaf();
    assert.strictEqual(jumps.length, 2, 'Unchanged year on pointermove must not re-run jumpToYear');

    // 2. Burst of 8 pointermoves within one animation frame produces at most 1 jumpToYear.
    for (const x of [510, 520, 530, 540, 550, 560, 570, 600]) {
      handlers.pointermove({ clientX: x });
    }
    assert.strictEqual(jumps.length, 2, 'pointermove must defer to requestAnimationFrame');
    flushRaf();
    assert.strictEqual(jumps.length, 3, 'A burst of pointermoves in one frame must run jumpToYear once');
    assert.strictEqual(ctrl.year, ctrl._progressToYear(0.6), 'Coalesced frame must land on the latest pointer X');
    assert.strictEqual(rectReads, 2, 'Track bounding rect must be cached across each drag gesture');

    // 3. pointerup flushes an un-rendered pointermove synchronously and cancels its rAF.
    handlers.pointermove({ clientX: 800 });
    const pendingId = rafSeq;
    handlers.pointerup({});
    assert(cancelled.has(pendingId) && rafFn === null, 'pointerup must cancel the pending rAF');
    assert.strictEqual(ctrl.year, ctrl._progressToYear(0.8), 'pointerup must flush the final pointer position');
    assert.notStrictEqual(y500, ctrl.year);

    // 4. pointercancel drops a pending move without jumping.
    handlers.pointerdown({ pointerId: 2, clientX: 200 });
    const y200 = ctrl.year;
    handlers.pointermove({ clientX: 900 });
    handlers.pointercancel({});
    flushRaf();
    assert.strictEqual(ctrl.year, y200, 'pointercancel must discard any un-flushed move');
  }

  // CUJ 29b: Timeline wheel zoom, touch long-press zoom/edge-pan/release, dblclick reset, year-jump follow, and mobile inline year input.
  {
    const makeNode = () => {
      const classes = new Set();
      return {
        style: { setProperty() {} }, attributes: {}, handlers: {}, textContent: '',
        classList: {
          add: (name) => classes.add(name),
          remove: (name) => classes.delete(name),
          contains: (name) => classes.has(name),
          toggle: (name, on) => on ? classes.add(name) : classes.delete(name),
        },
        setAttribute(name, value) { this.attributes[name] = value; },
        getAttribute(name) { return this.attributes[name]; },
        addEventListener(type, fn) { this.handlers[type] = fn; },
        getBoundingClientRect: () => ({ left: 0, width: 1000 }),
        setPointerCapture() {}, focus() {},
        closest: () => null,
      };
    };
    const nodes = Object.fromEntries([
      'scrubber-dock', 'scrubber-rail-wrap',
      'scrubber-viewport', 'scrubber-content',
      'scrubber-Bubble', 'bubble-text', 'scrubber-motion', 'scrubber-track',
      'scrubber-ticks', 'inp-year', 'dynasty-bands',
      'mobile-year-editor', 'act-mobile-era', 'inp-mobile-year',
      'txt-mobile-year-suffix', 'act-mobile-year-go', 'act-mobile-year-close',
    ].map((id) => [id, makeNode()]));
    nodes['scrubber-ticks'].children = [];
    nodes['scrubber-ticks'].appendChild = (el) => nodes['scrubber-ticks'].children.push(el);
    const viewport = nodes['scrubber-viewport'];
    viewport.clientWidth = 1000;
    viewport.scrollLeft = 0;
    const content = nodes['scrubber-content'];
    Object.defineProperty(content, 'clientWidth', {
      get: () => viewport.clientWidth * (parseFloat(content.style.width) || 100) / 100,
    });
    nodes['dynasty-bands'].children = ctrl.dynasties.map(makeNode);
    const navCtrl = Object.assign(Object.create(ControllerClass.prototype), {
      dynasties: ctrl.dynasties, minYear: ctrl.minYear, maxYear: ctrl.maxYear,
      year: 755, locale: 'zh',
      _id: (id) => nodes[id] || null,
      _zh: (text) => text,
      _fitBandLabels() {},
      _estimateLocalTextWidth: () => 100,
      formatEraLabel: () => '测试年号',
      stopAutoplay() {},
      _scheduleUrlSync() {},
      _runWithDeferredTypography() {},
      _syncAutoMilestoneBalloon() {},
    });
    navCtrl.dynastyIdx = navCtrl._findDynastyIndex(755);
    navCtrl._initTimelineBands();
    navCtrl._bindScrubberDrag(nodes['scrubber-track']);
    navCtrl._bindScrubberNavigator();
    navCtrl._syncScrubberUi();

    const checkView = (start, end, message) => {
      assert(Math.abs(navCtrl._scrubberView.start - start) < 1e-4, `${message}: start (${navCtrl._scrubberView.start} vs ${start})`);
      assert(Math.abs(navCtrl._scrubberView.end - end) < 1e-4, `${message}: end (${navCtrl._scrubberView.end} vs ${end})`);
    };

    // 1. Double-click resets full 1× timeline
    navCtrl._setScrubberView(0.2, 0.8);
    assert(parseFloat(content.style.width) > 160, 'Zoom must expand the main rail');
    nodes['scrubber-rail-wrap'].handlers.dblclick();
    checkView(0, 1, 'Double-click on timeline restores full 1× overview');
    assert.strictEqual(content.style.width, '', 'Overview restores original rail width');
    assert.strictEqual(viewport.scrollLeft, 0, 'Overview resets horizontal scroll');

    const hoverBand = nodes['dynasty-bands'].children[0];
    hoverBand.setAttribute('aria-label', '战国（前403–前221）');
    hoverBand.closest = () => hoverBand;
    const track = nodes['scrubber-track'];
    track.contains = (target) => target === track || target === hoverBand;
    const hover = (clientX) => viewport.handlers.pointermove?.({ pointerType: 'mouse', clientX, clientY: 12, target: hoverBand });
    navCtrl._setScrubberView(0.2, 0.8);
    hover(36);
    assert.strictEqual(hoverBand.title, '战国（前403–前221） · 滚轮缩放，双击复原，拖至边缘滚动');
    hover(52);
    assert.strictEqual(hoverBand.title, '战国（前403–前221） · 滚轮缩放，双击复原');
    hover(964);
    assert(hoverBand.title.endsWith('拖至边缘滚动'), 'The right edge also shows the drag hint');
    nodes['scrubber-rail-wrap'].handlers.dblclick();
    assert.strictEqual(hoverBand.title, '战国（前403–前221） · 滚轮缩放，双击复原');
    viewport.handlers.pointerleave?.();

    // 2. Year jump reveals target year and keeps bubble visible at all times
    navCtrl._setScrubberView(0, 0.25);
    assert.strictEqual(nodes['scrubber-Bubble'].style.visibility, '', 'Year bubble remains visible even when playhead is outside view');
    navCtrl.jumpToYear(1415);
    const p1415 = navCtrl._yearToProgress(1415);
    checkView(p1415 - 0.125, p1415 + 0.125, 'A year jump brings the target into view without changing scale');

    // 4. Native horizontal scroll & challenge lock
    viewport.scrollLeft = content.clientWidth * 0.1;
    viewport.handlers.scroll();
    checkView(0.1, 0.35, 'Native horizontal scrolling updates visible window');
    navCtrl.challenge = {};
    nodes['scrubber-rail-wrap'].handlers.dblclick();
    checkView(0.1, 0.35, 'Challenge mode locks timeline zoom reset');
    navCtrl.challenge = null;

    const embedCtrl = Object.assign(Object.create(ControllerClass.prototype), { embed: true });
    embedCtrl._bindScrubberNavigator();
    assert.strictEqual(embedCtrl._scrubberView, undefined, 'Embeds do not bind timeline zoom');

    // 5. Wheel zoom anchors the pointer without moving the selected year.
    navCtrl._setScrubberView(0, 1);
    const wheel = (deltaY, opts = {}) => {
      let prevented = false;
      nodes['scrubber-rail-wrap'].handlers.wheel({
        deltaX: 0, deltaY, deltaMode: 0, clientX: 250,
        preventDefault() { prevented = true; },
        ...opts,
      });
      return prevented;
    };
    assert(wheel(-220), 'Timeline zoom consumes vertical wheel input');
    const wheelSpan = navCtrl._scrubberView.end - navCtrl._scrubberView.start;
    assert(wheelSpan < 1, 'Negative wheel delta zooms in');
    checkView(0.25 * (1 - wheelSpan), 0.25 + 0.75 * wheelSpan, 'Wheel zoom keeps pointer anchored');
    assert.strictEqual(navCtrl.year, 1415, 'Wheel zoom preserves selected year');

    for (let i = 0; i < 8; i++) wheel(-220);
    assert(Math.abs(navCtrl._scrubberView.end - navCtrl._scrubberView.start - 1 / 16) < 1e-6, 'Wheel zoom uses the existing zoom limit');
    assert(!wheel(4, { deltaX: 20 }), 'Horizontal scroll remains native');
    assert(!wheel(-220, { ctrlKey: true }), 'Browser zoom modifier remains native');
    navCtrl.challenge = {};
    assert(!wheel(220), 'Challenge mode locks wheel zoom');
    navCtrl.challenge = null;
    nodes['scrubber-rail-wrap'].handlers.dblclick();
    checkView(0, 1, 'Double-click restores overview after wheel zoom');

    // 5. Touch long-press zoom, edge pan, release restore + intermediate zoom ticks + mobile inline year editor
    const prevDoc = sandbox.document;
    const saved = {
      st: sandbox.setTimeout,
      ct: sandbox.clearTimeout,
      raf: sandbox.requestAnimationFrame,
      caf: sandbox.cancelAnimationFrame,
    };
    let tid = 0, fid = 0;
    const timers = new Map(), frames = new Map();
    sandbox.document = { createElement: () => makeNode() };
    sandbox.setTimeout = (fn, ms) => { timers.set(++tid, { fn, ms }); return tid; };
    sandbox.clearTimeout = (id) => timers.delete(id);
    sandbox.requestAnimationFrame = (fn) => { frames.set(++fid, fn); return fid; };
    sandbox.cancelAnimationFrame = (id) => frames.delete(id);
    const runTimers = () => { const all = [...timers.values()]; timers.clear(); all.forEach((t) => t.fn()); };
    const runFrames = () => { const all = [...frames.values()]; frames.clear(); all.forEach((f) => f()); };
    try {
      navCtrl._setScrubberView(0, 1);
      assert.strictEqual(
        nodes['scrubber-ticks'].children.some((c) => c.className === 'is-zoom-tick'),
        false,
        'Overview mode must not emit intermediate zoom ticks'
      );
      const trackEl = nodes['scrubber-track'];
      const ptrEv = (id, x, pointerType = 'touch', extra = {}) => ({
        pointerType,
        pointerId: id,
        clientX: x,
        target: trackEl,
        preventDefault() {},
        ...extra,
      });

      // a. Moving past HOLD_SLOP (8px) cancels the long-press timer
      trackEl.handlers.pointerdown(ptrEv(21, 400));
      assert([...timers.values()].some((t) => t.ms === 350), 'Touch pointerdown must schedule 350ms hold timer');
      trackEl.handlers.pointermove(ptrEv(21, 420));
      runTimers();
      checkView(0, 1, 'Dragging >8px must cancel hold-zoom');
      trackEl.handlers.pointerup(ptrEv(21, 420));
      runFrames();

      // b. Holding still for 350ms zooms 8x anchored under the finger
      trackEl.handlers.pointerdown(ptrEv(22, 400));
      runTimers();
      checkView(0.35, 0.475, 'Hold zooms 8x around the finger');
      assert(
        nodes['scrubber-ticks'].children.some((c) => c.className === 'is-zoom-tick'),
        'Zoomed timeline must emit intermediate year ticks'
      );

      // c. A second finger is ignored while holding
      trackEl.handlers.pointerdown(ptrEv(23, 100));
      checkView(0.35, 0.475, 'Second finger pointerdown must be ignored');
      trackEl.handlers.pointerup(ptrEv(23, 100));
      assert(
        navCtrl._scrubberView.end - navCtrl._scrubberView.start < 0.2,
        'Second finger release must keep zoomed hold state'
      );

      // d. At 36px from the edge, a held touch can scrub without panning.
      // The mouse drag cases below pan at the same distance.
      for (const x of [36, 964]) {
        trackEl.handlers.pointermove(ptrEv(22, x));
        runFrames();
        checkView(0.35, 0.475, 'Touch does not pan 36px from an edge');
      }

      // A held touch within 24px of the edge still pans.
      trackEl.handlers.pointermove(ptrEv(22, 990));
      runFrames();
      runFrames();
      assert(navCtrl._scrubberView.start > 0.35, 'Dragging near right edge must pan zoomed window');

      // e. Releasing restores pre-hold overview and clears zoom ticks
      trackEl.handlers.pointerup(ptrEv(22, 990));
      runFrames();
      checkView(0, 1, 'Release restores the pre-hold overview');
      assert.strictEqual(
        nodes['scrubber-ticks'].children.some((c) => c.className === 'is-zoom-tick'),
        false,
        'Restoring overview must clear intermediate zoom ticks'
      );

      // f. A mouse click still jumps to the pointed year, and 1× drag needs no edge pan.
      timers.clear();
      trackEl.handlers.pointerdown(ptrEv(24, 400, 'mouse', { button: 0 }));
      assert.strictEqual(navCtrl.year, navCtrl._progressToYear(0.4), 'Mouse click on the overview jumps to the pointed year');
      assert.strictEqual(
        [...timers.values()].some((t) => t.ms === 350),
        false,
        'Mouse pointerdown must not schedule touch hold timer'
      );
      trackEl.handlers.pointermove(ptrEv(24, 990, 'mouse'));
      runFrames();
      assert.strictEqual(frames.size, 0, 'Overview mouse drag does not schedule edge panning');
      trackEl.handlers.pointerup(ptrEv(24, 990, 'mouse'));

      trackEl.getBoundingClientRect = () => ({ left: -viewport.scrollLeft, width: content.clientWidth });
      const roundedStart = navCtrl._yearToProgress(600) + 0.00005;
      for (const [clickX, x, direction] of [[0.2, 36, -1], [964, 964, 1]]) {
        navCtrl._setScrubberView(roundedStart, roundedStart + 0.5);
        const edgeClick = ptrEv(25, clickX, 'mouse', { button: 0, clientY: 12 });
        const clickedYear = navCtrl._progressToYear(roundedStart + edgeClick.clientX / content.clientWidth);
        trackEl.handlers.pointerdown(edgeClick);
        trackEl.handlers.pointermove({ ...edgeClick, clientX: edgeClick.clientX + 1 });
        trackEl.handlers.pointerup(edgeClick);
        runFrames();
        checkView(roundedStart, roundedStart + 0.5, 'An edge click never pans, even when rounding selects a year outside the view');
        assert.strictEqual(navCtrl.year, clickedYear, 'An edge click still selects the pointed year');
        trackEl.handlers.pointerdown(edgeClick);
        trackEl.handlers.pointerup(edgeClick);
        nodes['scrubber-rail-wrap'].handlers.dblclick();
        checkView(0, 1, 'An edge double-click restores the full timeline');
        assert.strictEqual(navCtrl.year, clickedYear, 'An edge double-click keeps the year clicked');

        navCtrl._setScrubberView(0.25, 0.75);
        trackEl.handlers.pointerdown(ptrEv(25, 500, 'mouse', { button: 0 }));
        trackEl.handlers.pointermove(ptrEv(25, x, 'mouse'));
        runFrames();
        const afterDrag = navCtrl.year;
        const afterDragStart = navCtrl._scrubberView.start;
        runFrames();
        const { start, end } = navCtrl._scrubberView;
        assert(direction * (start - afterDragStart) > 0, 'Holding a mouse drag at an edge keeps panning in that direction');
        assert(direction * (navCtrl.year - afterDrag) > 0, 'The selected year continues to follow the mouse as the rail scrolls');
        trackEl.handlers.pointerup(ptrEv(25, x, 'mouse'));
        runFrames();
        checkView(start, end, 'Releasing the mouse stops edge panning and keeps the zoomed view');
      }

      const viewsBeforeRelease = {};
      const viewsAfterRelease = {};
      for (const move of ['queued', 'rendered']) {
        // If an edge-pan frame runs, its 0.006 progress step leaves the same rounded edge.
        const start = roundedStart + (move === 'rendered' ? 0.5 * 0.012 : 0);
        navCtrl._setScrubberView(start, start + 0.5);
        trackEl.handlers.pointerdown(ptrEv(26, 500, 'mouse', { button: 0 }));
        const atEdge = ptrEv(26, -1, 'mouse', { clientY: 12 });
        trackEl.handlers.pointermove(atEdge);
        if (move === 'rendered') runFrames();

        viewsBeforeRelease[move] = { ...navCtrl._scrubberView };
        assert(navCtrl._yearToProgress(600) < viewsBeforeRelease[move].start, 'The rounded edge year lies just before the visible range');
        if (move === 'queued') assert.notStrictEqual(navCtrl.year, 600, 'The queued move has yet to select the edge year');
        else assert.strictEqual(navCtrl.year, 600, 'The rendered move has selected the edge year');

        trackEl.handlers.pointerup(atEdge);
        runFrames();
        assert.strictEqual(navCtrl.year, 600, 'Releasing at the edge leaves the map on the rounded edge year');
        viewsAfterRelease[move] = { ...navCtrl._scrubberView };
      }
      assert.deepStrictEqual(viewsAfterRelease, viewsBeforeRelease, 'Mouse release preserves the zoomed view after either a queued or a rendered edge move');

      // g. Single-finger touchstart, contextmenu, and selectstart prevent native callout/selection
      let tsPrevented = false;
      trackEl.handlers.touchstart({ touches: [{}], cancelable: true, preventDefault() { tsPrevented = true; } });
      assert.strictEqual(tsPrevented, true, 'Single-finger touchstart on scrubber track must call preventDefault');
      let cmPrevented = false;
      trackEl.handlers.contextmenu({ preventDefault() { cmPrevented = true; } });
      assert.strictEqual(cmPrevented, true, 'contextmenu on scrubber track must call preventDefault even outside active scrub');
      let ssPrevented = false;
      trackEl.handlers.selectstart({ preventDefault() { ssPrevented = true; } });
      assert.strictEqual(ssPrevented, true, 'selectstart on scrubber track must call preventDefault');
      const railWrapCss = styleCss.match(/#scrubber-rail-wrap\s*\{[^}]*\}/)?.[0] || '';
      const trackCss = styleCss.match(/#scrubber-track\s*\{[^}]*\}/)?.[0] || '';
      assert(railWrapCss.includes('-webkit-user-select: none'), '#scrubber-rail-wrap must include -webkit-user-select: none');
      assert(trackCss.includes('-webkit-user-select: none'), '#scrubber-track must include -webkit-user-select: none');

      // h. Zoomed timeline panning via tick-strip left-drag and rail right/middle-drag
      const ticksEl = nodes['scrubber-ticks'];
      const selectedYear = navCtrl.year;
      navCtrl._setScrubberView(0.25, 0.75);
      assert.strictEqual(ticksEl.title, '拖动刻度（或右键/中键拖进度条）平移 · 双击复原', 'Zoomed ticks must advertise pan hint');
      let vpCmPrevented = false;
      viewport.handlers.contextmenu({ preventDefault() { vpCmPrevented = true; } });
      assert.strictEqual(vpCmPrevented, true, 'Zoomed viewport contextmenu must preventDefault for right-drag pan');
      let vpMmPrevented = false;
      viewport.handlers.mousedown({ button: 1, preventDefault() { vpMmPrevented = true; } });
      assert.strictEqual(vpMmPrevented, true, 'Zoomed viewport middle mousedown must preventDefault');

      // Left-drag tick strip pans view naturally without moving selected year
      viewport.handlers.pointerdown({ pointerId: 31, pointerType: 'mouse', button: 0, clientX: 500, target: ticksEl, cancelable: true, preventDefault() {} });
      assert(viewport.classList.contains('is-panning'), 'Tick-strip drag must add is-panning class');
      viewport.handlers.pointermove({ pointerId: 31, pointerType: 'mouse', clientX: 300, cancelable: true, preventDefault() {} });
      // content.clientWidth = 2000, dx = -200 => start = 0.25 + 0.1 = 0.35
      checkView(0.35, 0.85, 'Dragging ticks left reveals later dynasties');
      assert.strictEqual(navCtrl.year, selectedYear, 'Tick-strip pan must preserve selected year');
      // Clamp to right boundary
      viewport.handlers.pointermove({ pointerId: 31, pointerType: 'mouse', clientX: -1000, cancelable: true, preventDefault() {} });
      checkView(0.5, 1, 'Tick-strip pan must clamp to timeline end');
      viewport.handlers.pointerup({ pointerId: 31 });
      assert(!viewport.classList.contains('is-panning'), 'Releasing tick-strip pan must clear is-panning class');

      // Right-button and middle-button drag on rail pan without moving year
      for (const btn of [2, 1]) {
        navCtrl._setScrubberView(0.25, 0.75);
        viewport.handlers.pointerdown({ pointerId: 32 + btn, pointerType: 'mouse', button: btn, clientX: 200, target: trackEl, cancelable: true, preventDefault() {} });
        assert(viewport.classList.contains('is-panning'), `Mouse button ${btn} drag on rail must start pan`);
        viewport.handlers.pointermove({ pointerId: 32 + btn, pointerType: 'mouse', clientX: 400, cancelable: true, preventDefault() {} });
        checkView(0.15, 0.65, `Mouse button ${btn} drag right reveals earlier dynasties`);
        assert.strictEqual(navCtrl.year, selectedYear, `Mouse button ${btn} pan must preserve selected year`);
        viewport.handlers.pointerup({ pointerId: 32 + btn });
        assert(!viewport.classList.contains('is-panning'), `Releasing button ${btn} pan must clear is-panning`);
      }

      // Challenge mode locks pan
      navCtrl._setScrubberView(0.25, 0.75);
      navCtrl.challenge = {};
      viewport.handlers.pointerdown({ pointerId: 35, pointerType: 'mouse', button: 0, clientX: 500, target: ticksEl, cancelable: true, preventDefault() {} });
      assert(!viewport.classList.contains('is-panning'), 'Challenge mode must lock tick-strip pan');
      navCtrl.challenge = null;

      // Reset clears pan hint and ignores overview pan
      nodes['scrubber-rail-wrap'].handlers.dblclick();
      assert.strictEqual(ticksEl.title, '', 'Resetting timeline to 1× must clear ticks pan hint');
      viewport.handlers.pointerdown({ pointerId: 36, pointerType: 'mouse', button: 0, clientX: 500, target: ticksEl, cancelable: true, preventDefault() {} });
      assert(!viewport.classList.contains('is-panning'), 'Overview 1× must ignore tick-strip pan');

      // CSS hooks for zoomed tick-strip drag cursor
      assert(styleCss.includes('#scrubber-viewport.is-zoomed #scrubber-ticks'), 'style.css must style zoomed #scrubber-ticks');
      assert(styleCss.includes('#scrubber-viewport.is-panning'), 'style.css must style #scrubber-viewport.is-panning');
    } finally {
      sandbox.document = prevDoc;
      sandbox.setTimeout = saved.st;
      sandbox.clearTimeout = saved.ct;
      sandbox.requestAnimationFrame = saved.raf;
      sandbox.cancelAnimationFrame = saved.caf;
    }

    navCtrl.jumpToYear(755);
    assert.strictEqual(navCtrl._openMobileYearEditor(), true, 'Mobile year editor must open');
    assert.strictEqual(
      nodes['scrubber-dock'].classList.contains('is-mobile-year-editing'),
      true,
      'Dock must gain editing state class'
    );
    assert.strictEqual(
      nodes['mobile-year-editor'].classList.contains('is-hidden'),
      false,
      'Mobile year editor must become visible'
    );
    assert.strictEqual(nodes['inp-mobile-year'].value, '755', 'Editor must prefill current year');
    nodes['inp-mobile-year'].value = '208';
    navCtrl._commitMobileYearEditor();
    assert.strictEqual(navCtrl.year, 208, 'Committing inline mobile year editor must jump to 208');
    assert.strictEqual(
      nodes['mobile-year-editor'].classList.contains('is-hidden'),
      true,
      'Committing must close inline editor'
    );

    assert.strictEqual(navCtrl._openMobileYearEditor(), true);
    navCtrl._mobileYearBce = true;
    nodes['inp-mobile-year'].value = '221';
    navCtrl._commitMobileYearEditor();
    assert.strictEqual(navCtrl.year, -221, 'BCE toggle in mobile year editor must jump to -221');

    console.log('  [timeline zoom] mouse and touch edge pan, wheel zoom, dblclick reset, zoom ticks, inline editor & scroll verified');
  }

  // CUJ 30: Layered top-down overlay dismissal (_dismissTopOverlay) & custom-route + stop-genealogy teardown.
  {
    const proto = ControllerClass.prototype;
    const makeCls = (initial = []) => ({
      _s: new Set(initial),
      add(...cs) {
        cs.forEach((c) => this._s.add(c));
      },
      remove(...cs) {
        cs.forEach((c) => this._s.delete(c));
      },
      toggle(c, f) {
        if (f === undefined ? !this._s.has(c) : f) this._s.add(c);
        else this._s.delete(c);
      },
      contains(c) {
        return this._s.has(c);
      },
    });
    const layersPopover = { classList: makeCls() };
    const layersBtn = { classList: makeCls(['is-active']), setAttribute() {} };
    const genCard = { classList: makeCls() };
    const vf = { classList: makeCls(['has-active-genealogy', 'has-active-journey']) };
    const domMap = {
      'layers-popover': layersPopover,
      'act-layers-menu': layersBtn,
      'genealogy-card': genCard,
      'viewport-frame': vf,
    };
    let routeRedraws = 0;
    let routeCleared = 0;
    let challengeStopped = 0;
    let balloonClosed = 0;
    Object.assign(ctrl, {
      _id: (id) => domMap[id] || null,
      playing: true,
      personTimer: null,
      mobileChronicleOpen: true,
      activePerson: null,
      activeTrace: [108.94, 34.26],
      activeTraceLabel: '长安',
      activeReturnPerson: null,
      activeCustomRoute: [
        { lng: 108.94, lat: 34.26, coord: [108.94, 34.26], year: 755, name: '长安' },
        { lng: 112.45, lat: 34.62, coord: [112.45, 34.62], year: 755, name: '洛阳' },
      ],
      customRouteStopIdx: 0,
      challenge: { variant: 'locate', deck: [], index: 0, score: 0, answered: false },
      activeMilestone: { dynastyKey: 'tang', milestone: { year: 755, coord: [108.94, 34.26] }, isAuto: true },
      milestoneBalloon: { classList: makeCls() },
      grpGenealogy: { innerHTML: '<g/>' },
      grpSettlements: { querySelectorAll: () => [] },
      grpPrefectures: { querySelectorAll: () => [] },
      closeGenealogyCard: proto.closeGenealogyCard,
      _clearActiveTrace: proto._clearActiveTrace,
      _clearActivePerson: proto._clearActivePerson,
      _closeLayersPopover: proto._closeLayersPopover,
      _syncTracedPrefecture: () => {},
      _syncDocumentSeoMeta: () => {},
      _updateAutoplayUi: () => {},
      stopAutoplay() {
        this.playing = false;
      },
      toggleMobileChronicle(f) {
        this.mobileChronicleOpen = Boolean(f);
      },
      _drawCustomRouteOverlay() {
        routeRedraws++;
      },
      _renderCustomRouteCard() {},
      clearCustomRoute() {
        this.activeCustomRoute = null;
        this.customRouteStopIdx = -1;
        routeCleared++;
      },
      stopChallenge() {
        this.challenge = null;
        challengeStopped++;
      },
      closeMilestoneBalloon() {
        this.activeMilestone = null;
        this.milestoneBalloon.classList.add('is-hidden');
        balloonClosed++;
      },
    });

    // 1. Layers popover dismisses first.
    assert.strictEqual(proto._dismissTopOverlay.call(ctrl), true);
    assert(layersPopover.classList.contains('is-hidden'), 'Step 1 must close #layers-popover');
    assert.strictEqual(ctrl.playing, true, 'Closing #layers-popover must not stop autoplay');

    // 2. Active autoplay stops next.
    assert.strictEqual(proto._dismissTopOverlay.call(ctrl), true);
    assert.strictEqual(ctrl.playing, false, 'Step 2 must stop autoplay');
    assert.strictEqual(ctrl.mobileChronicleOpen, true, 'Stopping autoplay must not close mobile drawer');

    // 3. Mobile chronicle drawer closes next.
    assert.strictEqual(proto._dismissTopOverlay.call(ctrl), true);
    assert.strictEqual(ctrl.mobileChronicleOpen, false, 'Step 3 must close mobile chronicle drawer');
    assert(ctrl.activeTrace !== null, 'Closing mobile drawer must leave genealogy card intact');

    // 4. Genealogy card on a custom-route stop closes first and resets customRouteStopIdx to -1
    //    WITHOUT wiping the custom route itself.
    assert.strictEqual(proto._dismissTopOverlay.call(ctrl), true);
    assert.strictEqual(ctrl.activeTrace, null, 'Step 4 must close stop genealogy card');
    assert(genCard.classList.contains('is-hidden'), '#genealogy-card must be hidden');
    assert(Array.isArray(ctrl.activeCustomRoute), 'Custom route must remain active when stop genealogy closes');
    assert.strictEqual(ctrl.customRouteStopIdx, -1, 'Closing stop genealogy must reset customRouteStopIdx to overview (-1)');
    assert.strictEqual(routeRedraws, 1, 'Custom route overlay must redraw in overview state');

    // 5. Next dismissal clears the custom route.
    assert.strictEqual(proto._dismissTopOverlay.call(ctrl), true);
    assert.strictEqual(ctrl.activeCustomRoute, null, 'Step 5 must clear custom route');
    assert.strictEqual(routeCleared, 1);

    // 6. Next dismissal exits challenge mode.
    assert.strictEqual(proto._dismissTopOverlay.call(ctrl), true);
    assert.strictEqual(ctrl.challenge, null, 'Step 6 must stop challenge');
    assert.strictEqual(challengeStopped, 1);

    // 7. Next dismissal closes the milestone callout; subsequent call is a no-op (false).
    assert.strictEqual(proto._dismissTopOverlay.call(ctrl), true);
    assert.strictEqual(balloonClosed, 1, 'Step 7 must close milestone callout');
    assert.strictEqual(proto._dismissTopOverlay.call(ctrl), false, 'When all overlays are closed, _dismissTopOverlay must return false');
  }

  // CUJ 31: Historical neighboring polities (.polity-caption.neighbor) vs. modern country watermarks (.neighbor-caption)
  //         must maintain distinct typography/color hierarchy and dodge collisions or deduplicate identical names
  {
    const proto = ControllerClass.prototype;
    assert(
      /\.polity-caption\.neighbor\s*\{[\s\S]*?font-size:\s*14px;[\s\S]*?font-weight:\s*700;[\s\S]*?fill:\s*#5a2d18;/m.test(
        styleCss
      ),
      'css/style.css .polity-caption.neighbor must use 14px bold (#5a2d18) to distinguish ancient kingdoms from modern country watermarks'
    );
    assert(
      /\.neighbor-caption\s*\{[\s\S]*?font-size:\s*8px;[\s\S]*?font-weight:\s*400;[\s\S]*?fill:\s*#686e73;/m.test(
        styleCss
      ),
      'css/style.css .neighbor-caption must use 8px regular (#686e73) as a subtle background country watermark'
    );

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
    const makeCaptionNode = (clsList, text, x, y, dataset = {}) => {
      const attrs = {
        'data-x': String(x),
        'data-y': String(y),
        'data-base-x': String(x),
        'data-base-y': String(y),
      };
      return {
        classList: makeCls(clsList),
        textContent: text,
        dataset,
        getAttribute: (k) => (k in attrs ? attrs[k] : null),
        setAttribute: (k, v) => {
          attrs[k] = String(v);
        },
      };
    };

    const [fx, fy] = ctrl.projector.toScreen(104.84, 12.38);
    const [kx, ky] = ctrl.projector.toScreen(105.0, 12.87);
    const [cx, cy] = ctrl.projector.toScreen(126.85, 40.38);
    const funanNode = makeCaptionNode(['polity-caption', 'neighbor'], '扶南', fx, fy, {
      polityTitle: '扶南',
      polityRole: 'neighbor',
    });
    const joseonPolNode = makeCaptionNode(['polity-caption', 'neighbor'], '朝鲜', cx, cy, {
      polityTitle: '朝鲜',
      polityRole: 'neighbor',
    });
    const cambodiaWatermark = makeCaptionNode(['neighbor-caption'], '柬埔寨', kx, ky, {
      rawName: '柬埔寨',
    });
    const joseonWatermark = makeCaptionNode(['neighbor-caption'], '朝鲜', cx, cy, {
      rawName: '朝鲜',
    });

    const mockCtrl = {
      camera: { x: 200, y: 200, w: 444, h: 311, zoom: 2.25 },
      projector: ctrl.projector,
      _estimateLocalTextWidth: proto._estimateLocalTextWidth,
      svg: {
        classList: makeCls(),
        querySelectorAll: () => [],
      },
      grpSettlements: { classList: makeCls(), querySelectorAll: () => [] },
      grpPrefectures: { classList: makeCls(), querySelectorAll: () => [] },
      grpCorridors: { classList: makeCls(), querySelectorAll: () => [] },
      grpMilestones: { classList: makeCls(), querySelectorAll: () => [] },
      grpPolities: {
        classList: makeCls(),
        querySelectorAll: (sel) =>
          sel === '.polity-caption' ? [funanNode, joseonPolNode] : [],
      },
      grpNeighbors: {
        querySelectorAll: (sel) =>
          sel === '.neighbor-caption' ? [cambodiaWatermark, joseonWatermark] : [],
      },
      grpProvNames: { querySelectorAll: () => [] },
    };

    proto._rescaleSvgTypography.call(mockCtrl);

    // 扶南 stays anchored while 柬埔寨 dodges vertically/horizontally away from 扶南
    const finalFunanY = parseFloat(funanNode.getAttribute('data-y'));
    const finalCambodiaY = parseFloat(cambodiaWatermark.getAttribute('data-y'));
    assert(
      Math.abs(finalFunanY - fy) < 0.2,
      'Ancient neighbor polity 扶南 must remain anchored at its historical territory center'
    );
    assert(
      !cambodiaWatermark.classList.contains('is-crowded-hidden') &&
        Math.hypot(
          parseFloat(cambodiaWatermark.getAttribute('data-x')) - finalFunanY * 0 - fx,
          finalCambodiaY - finalFunanY
        ) >= 9.0,
      `Modern watermark 柬埔寨 must dodge co-located ancient polity 扶南 (got dy=${(finalCambodiaY - finalFunanY).toFixed(1)})`
    );
    // Same-named modern watermark 朝鲜 hides when historical polity 朝鲜 is active
    assert(
      joseonWatermark.classList.contains('is-crowded-hidden'),
      'Modern watermark 朝鲜 must hide when an active historical polity with the identical name (朝鲜) is displayed'
    );

    // CUJ 31b: a zoom-gated range label must reappear after zooming out past the gate and back in
    //          (regression: the hidden state used to stay locked across zoomOnly frames).
    const [qx, qy] = ctrl.projector.toScreen(107.4, 33.62);
    const qinlingNode = makeCaptionNode(['hydro-label', 'is-range', 'is-crowded-hidden'], '秦岭', qx, qy, {});
    const rangeAttrs = { 'data-rot': '-2' };
    const baseGet = qinlingNode.getAttribute;
    qinlingNode.getAttribute = (k) => (k in rangeAttrs ? rangeAttrs[k] : baseGet(k));
    const hydroCtrl = {
      ...mockCtrl,
      camera: { x: 300, y: 200, w: 400, h: 280, zoom: 2.5 },
      grpPolities: { classList: makeCls(), querySelectorAll: () => [] },
      grpNeighbors: { querySelectorAll: () => [] },
      grpRivers: { classList: makeCls(), querySelectorAll: () => [qinlingNode] },
    };
    proto._rescaleSvgTypography.call(hydroCtrl);
    assert(!qinlingNode.classList.contains('is-crowded-hidden'), '秦岭 must be visible on first landing at zoom 2.5');
    hydroCtrl.camera = { x: 0, y: 0, w: 1000, h: 700, zoom: 1 };
    proto._rescaleSvgTypography.call(hydroCtrl, { zoomOnly: true });
    assert(qinlingNode.classList.contains('is-crowded-hidden'), '秦岭 must hide below the pass gate');
    hydroCtrl.camera = { x: 300, y: 200, w: 400, h: 280, zoom: 2.5 };
    proto._rescaleSvgTypography.call(hydroCtrl, { zoomOnly: true });
    assert(
      !qinlingNode.classList.contains('is-crowded-hidden'),
      '秦岭 must reappear after zooming back in past the pass gate (zoomOnly frame)'
    );

    // CUJ 31c: Polity and region captions sit in dedicated SVG label groups above rivers/borders/corridors
    const idxPref = indexHtml.indexOf('<g id="grp-prefectures"></g>');
    const idxRiv = indexHtml.indexOf('<g id="grp-rivers"></g>');
    const idxCorr = indexHtml.indexOf('<g id="grp-corridors"></g>');
    const idxProvNames = indexHtml.indexOf('<g id="grp-prov-names"');
    const idxRegLbl = indexHtml.indexOf('<g id="grp-region-labels"></g>');
    const idxPolLbl = indexHtml.indexOf('<g id="grp-polity-labels"></g>');
    const idxSettle = indexHtml.indexOf('<g id="grp-settlements"></g>');
    assert(
      idxPref > 0 &&
        idxRiv > idxPref &&
        idxCorr > idxRiv &&
        idxProvNames > idxCorr &&
        idxRegLbl > idxProvNames &&
        idxPolLbl > idxRegLbl &&
        idxSettle > idxPolLbl,
      'index.html must order #grp-region-labels and #grp-polity-labels above borders/rivers/corridors and below #grp-settlements'
    );
    assert(
      styleCss.includes('#grp-polity-labels.is-hidden') &&
        styleCss.includes('#grp-region-labels.is-hidden') &&
        styleCss.includes('#grp-polity-labels.has-polity-focus .polity-caption:not(.is-focused)') &&
        styleCss.includes('#atlas-svg.is-awaiting-snapshot #grp-polity-labels') &&
        styleCss.includes('#atlas-svg.is-awaiting-snapshot #grp-region-labels'),
      'css/style.css must synchronize hidden, snapshot-awaiting, and focus styles on #grp-polity-labels and #grp-region-labels'
    );
    const fakeNode = (tag, attrs = {}) => {
      const cls = new Set(String(attrs.class || '').split(/\s+/).filter(Boolean));
      const children = [];
      const el = {
        tagName: tag,
        attributes: { ...attrs },
        dataset: {},
        children,
        textContent: '',
        classList: {
          add: (...c) => c.forEach((x) => cls.add(x)),
          remove: (...c) => c.forEach((x) => cls.delete(x)),
          toggle: (x, force) => (force === undefined ? (cls.has(x) ? cls.delete(x) : cls.add(x)) : force ? cls.add(x) : cls.delete(x)),
          contains: (x) => cls.has(x),
        },
        setAttribute: (k, v) => {
          el.attributes[k] = String(v);
          if (k === 'class') {
            cls.clear();
            String(v).split(/\s+/).filter(Boolean).forEach((x) => cls.add(x));
          }
        },
        getAttribute: (k) => (k in el.attributes ? el.attributes[k] : null),
        appendChild: (c) => {
          c.parentNode = el;
          children.push(c);
          return c;
        },
        querySelectorAll: (sel) => {
          const want = sel.split(',').map((s) => s.trim().replace(/^\./, ''));
          const out = [];
          const walk = (n) => {
            for (const ch of n.children || []) {
              if (want.some((w) => ch.classList && ch.classList.contains(w))) out.push(ch);
              walk(ch);
            }
          };
          walk(el);
          return out;
        },
      };
      return el;
    };
    const mockGrpPol = fakeNode('g');
    const mockGrpPolLbl = fakeNode('g');
    const mockGrpPref = fakeNode('g');
    const mockGrpRegLbl = fakeNode('g');
    const zCtrl = Object.create(proto);
    Object.assign(zCtrl, {
      locale: 'zh',
      year: 317,
      projector: ctrl.projector,
      svg: fakeNode('svg'),
      mapKey: fakeNode('div'),
      grpPolities: mockGrpPol,
      grpPolityLabels: mockGrpPolLbl,
      grpPrefectures: mockGrpPref,
      grpRegionLabels: mockGrpRegLbl,
      prefClipPath: fakeNode('path'),
      _svgNode: (tag, attrs, parent) => {
        const n = fakeNode(tag, attrs);
        if (parent) parent.appendChild(n);
        return n;
      },
      _mapText: (s) => s,
      trTerm: (s) => s,
      _zh: (s) => s,
      _clearHoveredPrefecture: () => {},
      _buildPrefectureBoundaryPath: () => '',
      _buildRegionBoundaryPath: () => '',
      _renderLegendBox: () => {},
      _syncTracedPrefecture: () => {},
      _rescaleSvgTypography: () => {},
    });
    const fakeSnap = {
      polities: [
        {
          title: '东晋',
          role: 'main',
          tint: '#6b9e78',
          anchor: [115.0, 29.5],
          shape: { type: 'Polygon', coordinates: [[[110, 25], [120, 25], [120, 33], [110, 33], [110, 25]]] },
        },
        {
          title: '汉赵',
          role: 'rival',
          tint: '#b87664',
          anchor: [111.5, 36.5],
          shape: { type: 'Polygon', coordinates: [[[106, 34], [116, 34], [116, 40], [106, 40], [106, 34]]] },
        },
      ],
      regions: [
        {
          title: '司州',
          category: '州',
          anchor: [113.0, 35.0],
          shape: { type: 'Polygon', coordinates: [[[110, 34], [115, 34], [115, 37], [110, 37], [110, 34]]] },
        },
      ],
      prefectures: [],
    };
    zCtrl._renderPolitiesAndPrefectures(dynasties[0], fakeSnap);
    assert.strictEqual(mockGrpPol.querySelectorAll('.polity-caption').length, 0, 'polity captions must not sit inside #grp-polities');
    assert.strictEqual(mockGrpPolLbl.querySelectorAll('.polity-caption').length, 2, 'polity captions must render inside #grp-polity-labels');
    assert.strictEqual(mockGrpPref.querySelectorAll('.region-caption').length, 0, 'region captions must not sit inside #grp-prefectures');
    assert.strictEqual(mockGrpRegLbl.querySelectorAll('.region-caption').length, 1, 'region captions must render inside #grp-region-labels');
    zCtrl._setPolityFocus('东晋');
    assert(
      mockGrpPol.classList.contains('has-polity-focus') &&
        mockGrpPolLbl.classList.contains('has-polity-focus') &&
        mockGrpPolLbl.children[0].classList.contains('is-focused') &&
        !mockGrpPolLbl.children[1].classList.contains('is-focused'),
      '_setPolityFocus must highlight matching .polity-caption inside #grp-polity-labels'
    );
    {
      const realProj = new sandbox.window.MercatorProjector(1000, 700, {
        west: 66,
        east: 142,
        south: 14,
        north: 55,
      });
      const zgPol = fakeNode('g');
      const zgPolLbl = fakeNode('g');
      const zgCtrl = Object.assign(Object.create(ControllerClass.prototype), {
        year: -403,
        projector: realProj,
        svg: fakeNode('svg'),
        mapKey: fakeNode('div'),
        grpPolities: zgPol,
        grpPolityLabels: zgPolLbl,
        grpPrefectures: fakeNode('g'),
        grpRegionLabels: fakeNode('g'),
        prefClipPath: fakeNode('path'),
        _svgNode: (tag, attrs, parent) => {
          const n = fakeNode(tag, attrs);
          if (parent) parent.appendChild(n);
          return n;
        },
        _mapText: (s) => s,
        trTerm: (s) => s,
        _zh: (s) => s,
        _clearHoveredPrefecture: () => {},
        _buildPrefectureBoundaryPath: () => '',
        _buildRegionBoundaryPath: () => '',
        _renderLegendBox: () => {},
        _syncTracedPrefecture: () => {},
        _rescaleSvgTypography: () => {},
      });
      const zgSnap = snapshots.s_zhanguo_a;
      zgCtrl._renderPolitiesAndPrefectures(dynasties[0], zgSnap);
      const weiCaptions = zgPolLbl.querySelectorAll('.polity-caption').filter(
        (n) => n.dataset && n.dataset.polityTitle === '魏'
      );
      assert.strictEqual(
        weiCaptions.length,
        2,
        `Split MultiPolygon Wei in s_zhanguo_a must render 2 captions (west & east blocks), got ${weiCaptions.length}`
      );
      const weiGeoCoords = weiCaptions.map((n) => {
        const [lng, lat] = realProj.toGeo(
          parseFloat(n.getAttribute('data-x')),
          parseFloat(n.getAttribute('data-y'))
        );
        assert(
          pointInShape(lng, lat, n._polShape),
          `Wei caption at [${lng.toFixed(2)}, ${lat.toFixed(2)}] must sit inside its own Polygon part`
        );
        return lng;
      });
      assert(
        weiGeoCoords.some((lng) => lng < 112) && weiGeoCoords.some((lng) => lng > 113),
        `Wei captions must cover both western and eastern territories (got lngs=${weiGeoCoords.map((x) => x.toFixed(2)).join(', ')})`
      );
      const tintOf = (t) => (zgSnap.polities.find((p) => p.title === t) || {}).tint;
      assert.strictEqual(tintOf('中山'), '#4f8f44', '中山 must use green #4f8f44 to contrast with brick-red 赵');
      assert.strictEqual(tintOf('义渠'), '#c4942b', '义渠 must use ochre-gold #c4942b to contrast with charcoal 秦');
      assert.strictEqual(tintOf('周'), '#2585a3', '周 must use cerulean #2585a3 to contrast with orange 韩');
      assert.strictEqual(tintOf('鲁'), '#c4516c', '鲁 must use rose #c4516c to contrast with teal 齐');
    }

    // CUJ 31d: Progressive Tier-2 prefecture density — spacious at mid-zoom, monotonically unlocked across zoomOnly frames, 100% visible at deep zoom (desktop & mobile)
    const tangActive = (tangDyn.settlements || []).filter(
      (s) => (s.appear === undefined || 787 >= s.appear) && (s.vanish === undefined || 787 < s.vanish)
    );
    const makeTangSettlementNodes = () =>
      tangActive.map((item) => {
        const [sx, sy] = ctrl.projector.toScreen(item.coord[0], item.coord[1]);
        const isCap = Boolean(item.isCapital);
        const isT2 = !isCap && item.tier === 2;
        const nameEl = {
          textContent: item.ancient,
          attrs: {},
          setAttribute(k, v) {
            this.attrs[k] = String(v);
          },
          getAttribute(k) {
            return this.attrs[k] || null;
          },
        };
        const cls = makeCls(['settlement-node', ...(isCap ? ['is-capital'] : isT2 ? ['is-tier2'] : [])]);
        const attrs = { 'data-x': sx.toFixed(1), 'data-y': sy.toFixed(1) };
        return {
          _item: item,
          classList: cls,
          dataset: {
            tier: isCap ? '0' : isT2 ? '2' : '1',
            remark: item.remark || '',
            prefAlign: item.align || 'r',
            ...(item.align ? { explicitAlign: '1' } : {}),
            lng: String(item.coord[0]),
            lat: String(item.coord[1]),
          },
          getAttribute: (k) => (k in attrs ? attrs[k] : null),
          setAttribute: (k, v) => {
            attrs[k] = String(v);
          },
          querySelector: (sel) => (sel === '.name' ? nameEl : null),
        };
      });
    const tangNodes = makeTangSettlementNodes();
    const jnT2Nodes = tangNodes.filter(
      (n) =>
        n.classList.contains('is-tier2') &&
        n._item.coord[0] >= 115 &&
        n._item.coord[0] <= 122.5 &&
        n._item.coord[1] >= 27.5 &&
        n._item.coord[1] <= 33.2
    );
    const [jndX, jndY] = ctrl.projector.toScreen(120.2, 29.8);
    const jndRegion = makeCaptionNode(['region-caption'], '江南东道', jndX, jndY, {});
    const progCtrl = {
      ...mockCtrl,
      camera: { x: 280, y: 200, w: 1000 / 2.35, h: 700 / 2.35, zoom: 2.35 },
      svg: {
        classList: makeCls(),
        querySelectorAll: (sel) =>
          sel === '.settlement-node'
            ? tangNodes
            : sel === '.region-caption'
              ? [jndRegion]
              : [],
      },
      grpPolities: { classList: makeCls(), querySelectorAll: () => [] },
      grpNeighbors: { querySelectorAll: () => [] },
    };
    proto._rescaleSvgTypography.call(progCtrl);
    const visAt235 = jnT2Nodes.filter((n) => !n.classList.contains('is-label-crowded')).length;
    assert(
      visAt235 >= 5 && visAt235 <= Math.floor(jnT2Nodes.length * 0.65),
      `Mid-zoom (z=2.35) must thin dense Jiangnan Tier-2 labels for breathing room (got ${visAt235}/${jnT2Nodes.length})`
    );
    assert(
      !jndRegion.classList.contains('is-crowded-hidden'),
      'Macro-region caption 江南东道 must settle before minor Tier-2 prefectures and remain visible at z=2.35'
    );
    for (const majorSeat of ['魏州', '青州', '苏州', '杭州', '洪州', '潭州']) {
      const seatNode = tangNodes.find((n) => n._item.ancient === majorSeat);
      assert(
        seatNode && !seatNode.classList.contains('is-label-crowded'),
        `Circuit/jiedushi seat ${majorSeat} must win priority at mid-zoom z=2.35`
      );
    }
    // Zooming in via zoomOnly frames must progressively unlock crowded Tier-2 labels up to 100%
    progCtrl.camera = { x: 350, y: 240, w: 1000 / 3.6, h: 700 / 3.6, zoom: 3.6 };
    proto._rescaleSvgTypography.call(progCtrl, { zoomOnly: true });
    const visAt36 = jnT2Nodes.filter((n) => !n.classList.contains('is-label-crowded')).length;
    progCtrl.camera = { x: 420, y: 280, w: 1000 / 12, h: 700 / 12, zoom: 12 };
    proto._rescaleSvgTypography.call(progCtrl, { zoomOnly: true });
    const allT2Nodes = tangNodes.filter((n) => n.classList.contains('is-tier2'));
    const visAt12 = allT2Nodes.filter((n) => !n.classList.contains('is-label-crowded')).length;
    assert(
      visAt36 > visAt235 && visAt12 === allT2Nodes.length,
      `Zooming in via zoomOnly must monotonically reveal Tier-2 labels up to 100% at z=12 (${visAt235} -> ${visAt36} -> ${visAt12}/${allT2Nodes.length})`
    );
    // Narrow mobile viewport (390px) compatibility: thinned at z=3.5, 100% revealed at deep pinch zoom (z=18, w=55.6)
    const prevInnerW = sandbox.window.innerWidth;
    try {
      sandbox.window.innerWidth = 390;
      const mobNodes = makeTangSettlementNodes();
      const mobCtrl = {
        ...progCtrl,
        _lastTypographyWidth: undefined,
        _lastViewportWidth: undefined,
        _lastZoomStateKey: undefined,
        _lastTier2Bucket: undefined,
        camera: { x: 320, y: 220, w: 1000 / 3.5, h: 700 / 3.5, zoom: 3.5 },
        svg: {
          classList: makeCls(),
          querySelectorAll: (sel) => (sel === '.settlement-node' ? mobNodes : []),
        },
      };
      proto._rescaleSvgTypography.call(mobCtrl);
      const mobT2 = mobNodes.filter((n) => n.classList.contains('is-tier2'));
      const mobMid = mobT2.filter((n) => !n.classList.contains('is-label-crowded')).length;
      mobCtrl.camera = { x: 420, y: 280, w: 1000 / 18, h: 700 / 18, zoom: 18 };
      proto._rescaleSvgTypography.call(mobCtrl, { zoomOnly: true });
      const mobDeep = mobT2.filter((n) => !n.classList.contains('is-label-crowded')).length;
      assert(
        mobMid < mobT2.length && mobDeep === mobT2.length,
        `Narrow mobile (390px) must thin Tier-2 labels at z=3.5 (${mobMid}/${mobT2.length}) and reveal 100% at z=18 (${mobDeep}/${mobT2.length})`
      );
    } finally {
      sandbox.window.innerWidth = prevInnerW;
    }

    // CUJ 31e: Domestic polity names outrank city/capital labels (Warring States ZH/EN mobile & zoom-in recovery)
    {
      const zgDyn = dynasties.find((d) => d.key === 'zhanguo');
      assert(zgDyn, 'Expected zhanguo dynasty');
      const realProj = new sandbox.window.MercatorProjector(1000, 700, {
        west: 66,
        east: 142,
        south: 14,
        north: 55,
      });
      const prevW = sandbox.window.innerWidth;
      try {
        sandbox.window.innerWidth = 390;
        const trEn = (s) => (enLocale.terms && enLocale.terms[s]) || s;
        for (const [snapKey, year] of [
          ['s_zhanguo_a', -403],
          ['s_zhanguo_b', -300],
          ['s_zhanguo_c', -260],
        ]) {
          const snap = snapshots[snapKey];
          assert(snap, `Expected snapshot ${snapKey}`);
          const activeSettlements = (zgDyn.settlements || []).filter(
            (st) => (st.appear === undefined || year >= st.appear) && (st.vanish === undefined || year < st.vanish)
          );
          for (const locale of ['zh', 'en']) {
            const sNodes = activeSettlements.map((item) => {
              const [sx, sy] = realProj.toScreen(item.coord[0], item.coord[1]);
              const isCap =
                Boolean(item.isCapital) &&
                (!item.capitalPeriods || item.capitalPeriods.some(([a, b]) => year >= a && year <= b));
              const isT2 = !isCap && item.tier === 2;
              const nameText = locale === 'en' ? trEn(item.ancient) : item.ancient;
              const nameEl = {
                textContent: nameText,
                attrs: {},
                setAttribute(k, v) {
                  this.attrs[k] = String(v);
                },
                getAttribute(k) {
                  return this.attrs[k] || null;
                },
              };
              const attrs = { 'data-x': sx.toFixed(1), 'data-y': sy.toFixed(1) };
              return {
                _item: item,
                classList: makeCls(['settlement-node', ...(isCap ? ['is-capital'] : isT2 ? ['is-tier2'] : [])]),
                dataset: {
                  tier: isCap ? '0' : isT2 ? '2' : '1',
                  remark: item.remark || '',
                  prefAlign: item.align || 'r',
                  ...(item.align ? { explicitAlign: '1' } : {}),
                  lng: String(item.coord[0]),
                  lat: String(item.coord[1]),
                },
                getAttribute: (k) => (k in attrs ? attrs[k] : null),
                setAttribute: (k, v) => {
                  attrs[k] = String(v);
                },
                querySelector: (sel) => (sel === '.name' ? nameEl : null),
              };
            });
            const pNodes = (snap.polities || [])
              .filter((p) => p.anchor)
              .map((pol) => {
                const [px, py] = realProj.toScreen(pol.anchor[0], pol.anchor[1]);
                const pNode = makeCaptionNode(
                  ['polity-caption', pol.role || 'rival'],
                  locale === 'en' ? trEn(pol.title) : pol.title,
                  px.toFixed(1),
                  py.toFixed(1),
                  { polityTitle: pol.title, polityRole: pol.role || 'rival' }
                );
                pNode._polShape = pol.shape;
                return pNode;
              });
            const makePinNode = (clsList, lng, lat) => {
              const [mx, my] = realProj.toScreen(lng, lat);
              const attrs = { 'data-x': mx.toFixed(1), 'data-y': my.toFixed(1) };
              return {
                classList: makeCls(clsList),
                getAttribute: (k) => (k in attrs ? attrs[k] : null),
                setAttribute: (k, v) => {
                  attrs[k] = String(v);
                },
              };
            };
            const pinNodes =
              snapKey === 's_zhanguo_c' && locale === 'zh'
                ? [
                    makePinNode(['milestone-pin', 'is-past'], 112.47, 34.55),
                    makePinNode(['milestone-pin', 'is-current'], 112.451, 34.621),
                  ]
                : [];
            const zgCtrl = {
              ...mockCtrl,
              projector: realProj,
              locale,
              camera: { x: 350, y: 260, w: 1000 / 2.94, h: 700 / 2.94, zoom: 2.94 },
              svg: {
                classList: makeCls(),
                querySelectorAll: (sel) =>
                  sel === '.settlement-node' ? sNodes : sel === '.milestone-pin' ? pinNodes : [],
              },
              grpPolities: { classList: makeCls(), querySelectorAll: () => [] },
              grpPolityLabels: {
                classList: makeCls(),
                querySelectorAll: (sel) => (sel === '.polity-caption' ? pNodes : []),
              },
              grpNeighbors: { querySelectorAll: () => [] },
            };
            proto._rescaleSvgTypography.call(zgCtrl);

            const s = (1 / Math.sqrt(2.94)) * 1.46;
            const domesticPolBoxes = [];
            for (const pNode of pNodes) {
              if (pNode.classList.contains('neighbor')) continue;
              const px = parseFloat(pNode.getAttribute('data-x'));
              const py = parseFloat(pNode.getAttribute('data-y'));
              const bx = parseFloat(pNode.getAttribute('data-base-x'));
              const by = parseFloat(pNode.getAttribute('data-base-y'));
              if (pNode._polShape) {
                const [lngP, latP] = realProj.toGeo(px, py);
                assert(
                  pointInShape(lngP, latP, pNode._polShape),
                  `${snapKey} (${locale}) domestic polity ${pNode.textContent} jumped outside its territory`
                );
              }
              if (pNode.dataset.polityTitle === '魏') {
                assert(
                  Math.hypot(px - bx, py - by) <= 18,
                  `${snapKey} (${locale}) Wei must not be evicted far from its anchor (dist=${Math.hypot(px - bx, py - by).toFixed(1)})`
                );
              }
              const isProt = pNode.classList.contains('protectorate');
              const isRiv = pNode.classList.contains('rival');
              let pHw;
              let pHh;
              if (locale === 'en') {
                const enPx = isProt ? 9.5 : isRiv ? 11 : 13;
                const enLs = enPx * (isProt ? 0.02 : 0.04);
                pHw = (proto._estimateLocalTextWidth(pNode.textContent, enPx, enLs) * 0.56 + 3.0) * s;
                pHh = (enPx * 0.54 + 1.0) * s;
              } else {
                const zhPx = isProt ? 12 : isRiv ? 15 : 19;
                const zhLs = isProt ? 1.2 : isRiv ? 2.4 : 3.2;
                pHw =
                  (proto._estimateLocalTextWidth(pNode.textContent, zhPx, pNode.textContent.length > 1 ? zhLs : 0) *
                    0.5 +
                    2.0) *
                  s;
                pHh = (zhPx * 0.52 + 2.0) * s;
              }
              domesticPolBoxes.push({
                title: pNode.textContent,
                x1: px - pHw,
                y1: py - pHh,
                x2: px + pHw,
                y2: py + pHh,
              });
            }

            const visibleSettlementBoxes = [];
            for (const sNode of sNodes) {
              if (sNode.classList.contains('is-tier2') || sNode.classList.contains('is-label-crowded')) continue;
              const nameEl = sNode.querySelector('.name');
              const dir = sNode.dataset.appliedDir || 'r';
              const cx = parseFloat(sNode.getAttribute('data-x'));
              const cy = parseFloat(sNode.getAttribute('data-y'));
              const f1 = sNode.classList.contains('is-capital') ? 9.6 : 8.2;
              const wLocal = proto._estimateLocalTextWidth(nameEl.textContent, f1, 0.45) + 7;
              const box =
                dir === 'l'
                  ? { x1: cx - (5.5 + wLocal) * s, y1: cy - 5.5 * s, x2: cx - 3.5 * s, y2: cy + 5.5 * s }
                  : dir === 'b'
                    ? { x1: cx - wLocal * 0.52 * s, y1: cy + 2.2 * s, x2: cx + wLocal * 0.52 * s, y2: cy + 12.5 * s }
                    : dir === 't'
                      ? { x1: cx - wLocal * 0.52 * s, y1: cy - 13.5 * s, x2: cx + wLocal * 0.52 * s, y2: cy - 2.2 * s }
                      : { x1: cx + 3.5 * s, y1: cy - 5.5 * s, x2: cx + (5.5 + wLocal) * s, y2: cy + 5.5 * s };
              const cArea = Math.max(1e-4, (box.x2 - box.x1) * (box.y2 - box.y1));
              for (const pb of domesticPolBoxes) {
                const ox = Math.min(box.x2, pb.x2) - Math.max(box.x1, pb.x1);
                const oy = Math.min(box.y2, pb.y2) - Math.max(box.y1, pb.y1);
                if (ox > 0 && oy > 0) {
                  const pArea = Math.max(1e-4, (pb.x2 - pb.x1) * (pb.y2 - pb.y1));
                  const ratio = Math.max((ox * oy) / cArea, (ox * oy) / pArea);
                  assert(
                    ratio <= 0.15,
                    `${snapKey} (${locale}) visible city "${nameEl.textContent}" overlaps polity "${pb.title}" by ${(ratio * 100).toFixed(1)}%`
                  );
                }
              }
              if (sNode.classList.contains('is-capital')) {
                for (const sb of visibleSettlementBoxes) {
                  const ox = Math.min(box.x2, sb.box.x2) - Math.max(box.x1, sb.box.x1);
                  const oy = Math.min(box.y2, sb.box.y2) - Math.max(box.y1, sb.box.y1);
                  if (ox > 0 && oy > 0) {
                    const ratio = Math.max(
                      (ox * oy) / cArea,
                      (ox * oy) / Math.max(1e-4, (sb.box.x2 - sb.box.x1) * (sb.box.y2 - sb.box.y1))
                    );
                    assert(
                      ratio <= 0.2,
                      `${snapKey} (${locale}) visible capital "${nameEl.textContent}" overlaps "${sb.name}" by ${(ratio * 100).toFixed(1)}%`
                    );
                  }
                }
                visibleSettlementBoxes.push({ name: nameEl.textContent, box });
              }
            }
            if (snapKey === 's_zhanguo_b' && locale === 'zh') {
              const zhaoBox = domesticPolBoxes.find((b) => b.title === '赵');
              const zhongshanBox = domesticPolBoxes.find((b) => b.title === '中山');
              assert(zhaoBox && zhongshanBox, 'Expected 赵 and 中山 in s_zhanguo_b');
              const ox = Math.min(zhaoBox.x2, zhongshanBox.x2) - Math.max(zhaoBox.x1, zhongshanBox.x1);
              const oy = Math.min(zhaoBox.y2, zhongshanBox.y2) - Math.max(zhaoBox.y1, zhongshanBox.y1);
              assert(!(ox > 0 && oy > 0), 'Expected 赵 and 中山 captions not to overlap in s_zhanguo_b on mobile');
            }

            if (snapKey === 's_zhanguo_c' && locale === 'zh') {
              const luoyangNode = sNodes.find((n) => n._item.ancient === '洛阳');
              assert(
                luoyangNode && luoyangNode.classList.contains('is-polity-covered'),
                'Expected 洛阳 dot icon inside 周 caption box to receive is-polity-covered at mobile overview z=2.94'
              );
              assert(
                pinNodes[0].classList.contains('is-polity-covered') &&
                  pinNodes[1].classList.contains('is-polity-covered') &&
                  styleCss.includes('.milestone-pin.is-polity-covered:not(.is-current):not(.is-active)') &&
                  styleCss.includes('.milestone-pin.is-polity-covered.is-current .ev-core') &&
                  styleCss.includes('.milestone-pin.is-polity-covered.is-current .ev-halo'),
                'Expected both inactive and active milestone pins inside 周 box to receive is-polity-covered (CSS hides inactive pins and expands the halo ring around active pins without obscuring glyph strokes)'
              );
              const crowdedAtOverview = sNodes.filter(
                (n) => n.classList.contains('is-capital') && n.classList.contains('is-label-crowded')
              ).length;
              assert(
                crowdedAtOverview >= 1,
                'Expected at least one tightly overlapping capital (e.g., 洛阳) to yield to polity name on mobile overview'
              );
              zgCtrl.camera = { x: 350, y: 260, w: 1000 / 1.6, h: 700 / 1.6, zoom: 1.6 };
              proto._rescaleSvgTypography.call(zgCtrl);
              const crowdedAtWide = sNodes.filter(
                (n) => n.classList.contains('is-capital') && n.classList.contains('is-label-crowded')
              ).length;
              assert(
                crowdedAtWide >= 2,
                `Expected >= 2 capitals to yield at wide mobile overview z=1.6 (got ${crowdedAtWide})`
              );
              zgCtrl.camera = { x: 450, y: 290, w: 1000 / 4.5, h: 700 / 4.5, zoom: 4.5 };
              proto._rescaleSvgTypography.call(zgCtrl, { zoomOnly: true });
              const crowdedAtMidZoom = sNodes.filter(
                (n) => n.classList.contains('is-capital') && n.classList.contains('is-label-crowded')
              ).length;
              zgCtrl.camera = { x: 450, y: 290, w: 1000 / 12, h: 700 / 12, zoom: 12 };
              proto._rescaleSvgTypography.call(zgCtrl, { zoomOnly: true });
              const crowdedAtDeepZoom = sNodes.filter(
                (n) => n.classList.contains('is-capital') && n.classList.contains('is-label-crowded')
              ).length;
              assert(
                crowdedAtMidZoom < crowdedAtWide && crowdedAtDeepZoom === 0,
                `Zooming in via zoomOnly must monotonically restore yielded capital labels (${crowdedAtWide} -> ${crowdedAtMidZoom} -> ${crowdedAtDeepZoom})`
              );
              assert(
                !luoyangNode.classList.contains('is-polity-covered'),
                'Zooming in to z=12 must clear is-polity-covered from 洛阳 so its red capital icon reappears'
              );
            }
          }
        }
      } finally {
        sandbox.window.innerWidth = prevW;
      }
    }
  }

  // CUJ 32: Timeline & Person Chronicle Playback Speed Control (1x -> 2x -> 0.25x -> 0.5x -> 1x)
  {
    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const styleCss = fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
    assert(
      indexHtml.includes('class="playback-controls-group"') &&
        indexHtml.includes('id="act-play-speed"') &&
        indexHtml.includes('id="lbl-play-speed"'),
      'index.html must include #act-play-speed and #lbl-play-speed inside .playback-controls-group in #scrubber-dock'
    );
    assert(
      styleCss.includes('grid-template-rows: 28px auto;') &&
        styleCss.includes('grid-column: 1 / -1;'),
      'style.css must define 2-row mobile timeline layout with full-width #scrubber-rail-wrap under @media (max-width: 640px)'
    );

    const proto = ControllerClass.prototype;
    let scheduledMs = [];
    let clearedIds = [];
    let nextTimerId = 100;
    sandbox.setInterval = (fn, ms) => {
      scheduledMs.push(ms);
      return ++nextTimerId;
    };
    sandbox.clearInterval = (id) => {
      clearedIds.push(id);
    };

    const speedBtn = {
      disabled: false,
      title: '',
      _attrs: {},
      setAttribute(k, v) {
        this._attrs[k] = String(v);
      },
      getAttribute(k) {
        return this._attrs[k] || null;
      },
      classList: {
        _s: new Set(),
        toggle(c, f) {
          if (f === undefined ? !this._s.has(c) : f) this._s.add(c);
          else this._s.delete(c);
        },
        contains(c) {
          return this._s.has(c);
        },
      },
    };
    const speedLbl = { textContent: '1×' };
    const domMap = {
      'act-play-speed': speedBtn,
      'lbl-play-speed': speedLbl,
    };
    ctrl._id = (id) => domMap[id] || null;

    ctrl.locale = 'zh';
    ctrl.challenge = null;
    ctrl.playing = true;
    ctrl.playInterval = 99;
    ctrl.playHoldTicks = 3;
    ctrl.playSpeed = 1;
    proto._updatePlaySpeedUi.call(ctrl);
    assert.strictEqual(speedLbl.textContent, '1×', 'Initial speed label must be 1×');
    assert(
      !speedBtn.classList.contains('is-custom-speed'),
      '1× default speed must not have is-custom-speed active highlight'
    );

    // Cycle 1 -> 2 -> 4 -> 0.5 -> 1 while timeline autoplay is running
    assert.strictEqual(proto.cyclePlaySpeed.call(ctrl), 2, 'First click must switch speed to 2×');
    assert.strictEqual(speedLbl.textContent, '2×', 'Label must update to 2×');
    assert(
      speedBtn.classList.contains('is-custom-speed'),
      'Non-1× speed must highlight #act-play-speed with .is-custom-speed'
    );
    assert.strictEqual(scheduledMs[scheduledMs.length - 1], 140, '2× speed must reschedule tick interval to 140ms');
    assert.strictEqual(ctrl.playHoldTicks, 3, 'Changing speed live must preserve the current dwell (playHoldTicks)');

    assert.strictEqual(proto.cyclePlaySpeed.call(ctrl), 4, 'Second click must switch speed to 4×');
    assert.strictEqual(speedLbl.textContent, '4×', 'Label must update to 4×');
    assert.strictEqual(scheduledMs[scheduledMs.length - 1], 70, '4× speed must reschedule tick interval to 70ms');

    assert.strictEqual(proto.cyclePlaySpeed.call(ctrl), 0.5, 'Third click must switch speed to 0.5×');
    assert.strictEqual(scheduledMs[scheduledMs.length - 1], 560, '0.5× speed must reschedule tick interval to 560ms');

    ctrl.locale = 'en';
    proto._updatePlaySpeedUi.call(ctrl);
    assert(
      speedBtn.getAttribute('aria-label') === 'Playback speed 0.5×' &&
        speedBtn.title.includes('Playback speed 0.5×'),
      'English locale must localize #act-play-speed aria-label and title'
    );

    ctrl.locale = 'zh';
    assert.strictEqual(proto.cyclePlaySpeed.call(ctrl), 1, 'Fourth click must return speed to 1×');
    assert.strictEqual(scheduledMs[scheduledMs.length - 1], 280, '1× speed must restore 280ms tick interval');
    assert(
      !speedBtn.classList.contains('is-custom-speed'),
      'Returning to 1× must remove .is-custom-speed'
    );

    // Verify Person Chronicle autoplay also respects playSpeed and live rescheduling
    ctrl.playing = false;
    ctrl.playInterval = null;
    ctrl.activePerson = { name: '苏轼', events: [{ year: 1037 }, { year: 1082 }] };
    ctrl.activePersonEventIdx = 0;
    ctrl.personTimer = 77;
    proto.setPlaySpeed.call(ctrl, 2);
    assert.strictEqual(
      scheduledMs[scheduledMs.length - 1],
      1300,
      '2× speed during Person Chronicle autoplay must reschedule personTimer to 1300ms'
    );
    proto.setPlaySpeed.call(ctrl, 1);
    ctrl.activePerson = null;
    ctrl.personTimer = null;

    // Verify Quiz Mode lock disables #act-play-speed and blocks cyclePlaySpeed
    proto._syncChallengeScrubberState.call(ctrl, true);
    assert.strictEqual(speedBtn.disabled, true, 'Quiz mode lock must disable #act-play-speed');
    ctrl.challenge = { active: true };
    assert.strictEqual(
      proto.cyclePlaySpeed.call(ctrl),
      1,
      'cyclePlaySpeed() must be a no-op while Quiz Mode challenge is active'
    );
    ctrl.challenge = null;
    proto._syncChallengeScrubberState.call(ctrl, false);
    assert.strictEqual(speedBtn.disabled, false, 'Unlocking Quiz mode must re-enable #act-play-speed');
  }

  // CUJ 33: Qin & Western Han Historical Accuracy against 《史记》 and 《汉书》
  if (!FAST_MODE) {
    const hasPt = (snapKey, polTitle, lng, lat) => {
      const pol = snapshots[snapKey].polities.find((p) => p.title === polTitle);
      return Boolean(pol && pointInShape(lng, lat, pol.shape));
    };

    // 1. 秦初三十六郡 (-221..-215 BCE): 南海郡 not yet founded; 番禺 & 桂林 in 南越; 肤施 & 陇西 in 秦; 九原 in 匈奴
    assert(
      !snapshots.s_qin_a.prefectures.some((p) => p.title === '南海郡') &&
        !snapshots.s_qin_b.prefectures.some((p) => p.title === '南海郡') &&
        snapshots.s_qin.prefectures.some((p) => p.title === '南海郡'),
      '南海郡 must only appear in s_qin (-214 BCE) after Qin conquers Lingnan, restoring 36 commanderies in s_qin_a'
    );
    assert(
      hasPt('s_qin_a', '岭南百越', 113.261, 23.131) &&
        hasPt('s_qin_a', '岭南百越', 110.291, 25.271) &&
        !hasPt('s_qin_a', '秦', 113.261, 23.131) &&
        hasPt('s_qin_b', '岭南百越', 113.261, 23.131) &&
        hasPt('s_qin', '秦', 113.261, 23.131) &&
        hasPt('s_qin', '秦', 110.291, 25.271),
      'Lingnan (Panyu & Guilin) must belong to Nanyue in s_qin_a/s_qin_b (-221..-214 BCE) and Qin in s_qin (-214..-206 BCE)'
    );
    assert(
      hasPt('s_qin_a', '秦', 110.261, 37.501) &&
        hasPt('s_qin_a', '秦', 111.19, 40.27) &&
        hasPt('s_qin_a', '秦', 103.861, 35.381) &&
        hasPt('s_qin_a', '匈奴', 109.841, 40.661) &&
        hasPt('s_qin_b', '秦', 109.841, 40.661),
      's_qin_a must keep Fushi (Shangjun), Yunzhong, and Longxi inside Qin while Jiuyuan (Hetao) stays in Xiongnu until Meng Tian (-215 BCE, s_qin_b)'
    );

    // 2. 楚汉之争 (s_qin_chuhan, -205..-202 BCE): 三川郡、颍川郡、东郡、上郡、陇西 in 汉; 云中 in 赵、代; 九原 in 匈奴
    assert(
      hasPt('s_qin_chuhan', '汉', 112.451, 34.621) &&
        hasPt('s_qin_chuhan', '汉', 113.38, 34.79) &&
        hasPt('s_qin_chuhan', '汉', 113.471, 34.151) &&
        hasPt('s_qin_chuhan', '汉', 114.311, 34.801) &&
        hasPt('s_qin_chuhan', '汉', 115.03, 35.76) &&
        hasPt('s_qin_chuhan', '汉', 110.261, 37.501) &&
        hasPt('s_qin_chuhan', '汉', 103.861, 35.381) &&
        hasPt('s_qin_chuhan', '赵、代', 111.19, 40.27) &&
        hasPt('s_qin_chuhan', '匈奴', 109.841, 40.661) &&
        hasPt('s_qin_chuhan', '闽越', 120.66, 28.01) &&
        hasPt('s_qin_chuhan', '南越', 105.851, 21.031),
      's_qin_chuhan must cover Sanchuan (Luoyang, Xingyang), Yingchuan (Yangzhai), Dongjun (Daliang, Puyang), Shangjun (Fushi), Longxi, Yunzhong, Jiuyuan, Dongou, and Jiaozhi'
    );

    // 2b. 戏下分封 (s_qin_206, -206 BCE): Han confined to Ba-Shu-Hanzhong, Guanzhong in 三秦, Central Plains in 诸侯
    assert(
      hasPt('s_qin_206', '汉', 107.02, 33.07) &&
        hasPt('s_qin_206', '汉', 104.07, 30.67) &&
        hasPt('s_qin_206', '三秦', 108.71, 34.33) &&
        !hasPt('s_qin_206', '汉', 108.71, 34.33) &&
        hasPt('s_qin_206', '诸侯', 112.451, 34.621) &&
        hasPt('s_qin_206', '三齐', 118.35, 36.82) &&
        hasPt('s_qin_206', '常山、代', 114.48, 36.61),
      's_qin_206 (-206 BCE) must confine Han to Ba-Shu-Hanzhong, map Guanzhong as Three Qins, Central Plains as Feudal Kings, Qi as Three Qis, and Zhao-Dai as Changshan & Dai'
    );

    // 3. 西汉初 (s_xihan_a -202..-175 BCE; s_xihan_a2 -174..-128 BCE) & 汉武帝北伐南征: 河南地 (朔方) in 匈奴 until -127 BCE; 河西前174归匈奴
    assert(
      hasPt('s_xihan_a', '汉', 110.261, 37.501) &&
        hasPt('s_xihan_a', '汉', 111.19, 40.27) &&
        hasPt('s_xihan_a', '汉', 103.861, 35.381) &&
        hasPt('s_xihan_a', '匈奴', 107.401, 40.751) &&
        hasPt('s_xihan_a2', '汉', 108.941, 34.341) &&
        hasPt('s_xihan_a2', '匈奴', 107.401, 40.751) &&
        hasPt('s_xihan_a2', '匈奴', 102.641, 37.931) &&
        hasPt('s_xihan_a2', '匈奴', 94.661, 40.141) &&
        !snapshots.s_xihan_a2.polities.some((p) => p.title === '月氏') &&
        hasPt('s_xihan_b1', '汉', 107.401, 40.751),
      's_xihan_a / s_xihan_a2 must keep Hetao in Xiongnu until -127 BCE while moving Hexi (Wuwei, Dunhuang) from Yuezhi into Xiongnu in -174 BCE'
    );
    assert(
      hasPt('s_xihan_a', '南越', 113.261, 23.131) &&
        hasPt('s_xihan_a', '南越', 111.28, 23.48) &&
        hasPt('s_xihan_a', '南越', 109.416, 24.326) &&
        hasPt('s_xihan_b2', '南越', 113.261, 23.131) &&
        hasPt('s_xihan_b3a', '汉', 113.261, 23.131) &&
        hasPt('s_xihan_b3a', '汉', 111.28, 23.48) &&
        hasPt('s_xihan_b3a', '闽越', 119.3, 26.08) &&
        !hasPt('s_xihan_b3a', '汉', 109.577, 19.521) &&
        hasPt('s_xihan_b3a', '滇', 102.751, 24.671) &&
        hasPt('s_xihan_b3b', '汉', 119.3, 26.08) &&
        hasPt('s_xihan_b3b', '汉', 109.577, 19.521) &&
        hasPt('s_xihan_b3b', '滇', 102.751, 24.671) &&
        hasPt('s_xihan_b3', '汉', 102.751, 24.671) &&
        hasPt('s_xihan_b3', '汉', 102.26, 27.89),
      '4-stage Western Han expansion (-111 Nanyue -> -110 Minyue & Hainan -> -109 Southwest Yi/Yizhou -> -108 Wiman Joseon) must match milestones'
    );
    for (const sk of ['s_zhanguo_a', 's_qin', 's_xihan_a', 's_xihan_b3a', 's_xihan_b3b']) {
      assert(
        hasPt(sk, '滇', 102.751, 24.671) &&
          hasPt(sk, '夜郎', 105.95, 26.25) &&
          hasPt(sk, '邛都', 102.26, 27.89),
        `${sk} must contain Southwest Yi polities 滇, 夜郎, and 邛都 at their core sites`
      );
    }
    for (const [sk, snap] of Object.entries(snapshots)) {
      if (/^s_(zhanguo|qin|xihan)_?/.test(sk)) {
        assert(
          !snap.polities.some((p) => p.title === '泰人诸部'),
          `${sk} must not label Southwest China as 泰人诸部`
        );
      }
    }
    assert(
      hasPt('s_qin_a', '秦', 115.5, 27.5) &&
        hasPt('s_qin_b', '秦', 115.5, 27.5) &&
        hasPt('s_qin', '秦', 115.5, 27.5) &&
        hasPt('s_qin_c', '楚（张楚 · 怀王）', 115.5, 27.5) &&
        hasPt('s_qin_d', '楚（怀王 · 项羽）', 115.5, 27.5) &&
        hasPt('s_qin_chuhan', '西楚', 115.5, 27.5) &&
        hasPt('s_xihan_a', '汉', 115.0, 25.8) &&
        hasPt('s_xihan_a2', '汉', 115.0, 25.8) &&
        hasPt('s_xihan_b1', '汉', 115.0, 25.8) &&
        hasPt('s_xihan_b2', '汉', 115.0, 25.8) &&
        hasPt('s_xihan_b3a', '汉', 115.0, 25.8),
      'Central and southern Jiangxi (Gan River basin) must not leave a hollow gap between Qin/Chu/Han and Nanyue/Minyue'
    );
    for (const sk of ['s_qin_d', 's_qin_chuhan', 's_xihan_a', 's_xihan_a2', 's_xihan_b1', 's_xihan_b2']) {
      const nyTitle = sk === 's_qin_d' ? '南海（赵佗）' : '南越';
      const ny = snapshots[sk].polities.find((p) => p.title === nyTitle);
      const my = snapshots[sk].polities.find((p) => p.title === '闽越');
      assert(
        ny && ny.role === 'rival' && ny.tint === '#7d5a38' && my && my.role === 'rival' && my.tint === '#9b7653',
        `${sk} must keep Nanyue and Minyue as rival polities with unified tints (#7d5a38 / #9b7653)`
      );
    }
    {
      const myB3a = snapshots.s_xihan_b3a.polities.find((p) => p.title === '闽越');
      assert(
        myB3a && myB3a.role === 'rival' && myB3a.tint === '#9b7653' &&
          !snapshots.s_xihan_b3b.polities.some((p) => p.title === '闽越'),
        's_xihan_b3a (-111 BCE) must keep Minyue as a rival polity until its -110 BCE annexation in s_xihan_b3b'
      );
    }

    // 4. 西域都护府 (-60 BCE, s_xihan_c) vs 西域诸国 (-111..-61 BCE, s_xihan_b3a..s_xihan_b); 乐浪郡 (-108 BCE); 敦煌 & 居延
    assert(
      !snapshots.s_xihan_b3a.polities.some((p) => p.title === '西域都护府') &&
        !snapshots.s_xihan_b3b.polities.some((p) => p.title === '西域都护府') &&
        !snapshots.s_xihan_b3.polities.some((p) => p.title === '西域都护府') &&
        !snapshots.s_xihan_b.polities.some((p) => p.title === '西域都护府') &&
        snapshots.s_xihan_b3a.polities.some((p) => p.title === '西域诸国' && p.role === 'neighbor') &&
        snapshots.s_xihan_b3b.polities.some((p) => p.title === '西域诸国' && p.role === 'neighbor') &&
        snapshots.s_xihan_b3.polities.some((p) => p.title === '西域诸国' && p.role === 'neighbor') &&
        snapshots.s_xihan_b.polities.some((p) => p.title === '西域诸国' && p.role === 'neighbor') &&
        snapshots.s_xihan_c.polities.some((p) => p.title === '西域都护府' && p.role === 'protectorate'),
      'Protectorate of the Western Regions (西域都护府) must not appear before -60 BCE (s_xihan_c)'
    );
    // Eastern Han: Protector-General 91–107, withdrawn 107–123, Chief Clerk (西域长史) from 123.
    const xiyuRole = (sk, title) => (snapshots[sk].polities.find((p) => p.title === title) || {}).role;
    assert(
      xiyuRole('s_donghan', '西域都护府') === 'protectorate' &&
        xiyuRole('s_donghan_107', '西域诸国（役属北匈奴）') === 'neighbor' &&
        !snapshots.s_donghan_107.polities.some((p) => /都护|长史/.test(p.title)) &&
        xiyuRole('s_donghan_123', '西域长史府') === 'protectorate' &&
        !snapshots.s_donghan_123.polities.some((p) => p.title === '西域都护府'),
      'Eastern Han Western Regions: 西域都护府 in 91–107, 西域诸国（役属北匈奴） in 107–123, 西域长史府 from 123'
    );
    // Uyghur Khaganate falls in 840: Ordu-Baliq [102.66, 47.43] passes to 黠戛斯; 回鹘 survives west of the Altai.
    assert(hasPt('s_tang_b2', '回鹘', 102.66, 47.43), 's_tang_b2 (790–819): Ordu-Baliq must still be 回鹘');
    assert(hasPt('s_tang_b', '回鹘', 102.66, 47.43), 's_tang_b (820–840): Ordu-Baliq must still be 回鹘');
    for (const sk of ['s_tang_840', 's_tang_c', 's_tang_d1', 's_tang_d2']) {
      assert(
        hasPt(sk, '黠戛斯', 102.66, 47.43) && !hasPt(sk, '回鹘', 102.66, 47.43) && hasPt(sk, '回鹘', 86.0, 48.0),
        `${sk}: after 840 Ordu-Baliq must belong to 黠戛斯 and 回鹘 must remain only west of the Altai`
      );
    }
    // Mid-late Tang autonomous fanzhen (763–880 CE) with Yuanhe Restoration split at 820 CE
    const tangDynFz = dynasties.find((d) => d.key === 'tang');
    assert.strictEqual(ctrl._resolveSnapKey(tangDynFz, 817), 's_tang_b2', 'Tang 817 CE must resolve to s_tang_b2');
    assert.strictEqual(ctrl._resolveSnapKey(tangDynFz, 822), 's_tang_b', 'Tang 822 CE must resolve to s_tang_b');
    const roleAt = (sk, title) => {
      const f = snapshots[sk].polities.find((p) => p.title === title);
      return f ? f.role : null;
    };
    for (const sk of ['s_tang_b0', 's_tang_b1', 's_tang_b2', 's_tang_b', 's_tang_840', 's_tang_c', 's_tang_d1']) {
      assert(
        roleAt(sk, '卢龙') === 'protectorate' &&
          roleAt(sk, '成德') === 'protectorate' &&
          roleAt(sk, '魏博') === 'protectorate',
        `${sk}: Hebei Three Garrisons must use role protectorate`
      );
      assert(
        hasPt(sk, '卢龙', 116.4, 39.9) &&
          hasPt(sk, '卢龙', 118.88, 39.88) &&
          !hasPt(sk, '卢龙', 120.45, 41.57) &&
          !hasPt(sk, '唐', 120.45, 41.57) &&
          !hasPt(sk, '卢龙', 122.2, 41.2) &&
          !hasPt(sk, '唐', 122.2, 41.2) &&
          hasPt(sk, '成德', 114.57, 38.14) &&
          hasPt(sk, '魏博', 115.15, 36.28) &&
          hasPt(sk, '魏博', 115.98, 36.45) &&
          hasPt(sk, '魏博', 114.06, 35.4),
        `${sk}: 幽州/平州/恒州/魏州/博州/卫州 must sit inside 卢龙/成德/魏博 while post-761 lost Liaoxi (营州/辽河下游) stays outside 卢龙 and 唐`
      );
      for (const [city, pt] of [
        ['汴州', [114.31, 34.8]],
        ['北都太原', [112.55, 37.87]],
        ['徐州', [117.18, 34.26]],
        ['扬州', [119.41, 32.39]],
        ['定州', [114.99, 38.51]],
        ['颍州', [115.81, 32.89]],
        ['滑州', [114.52, 35.57]],
        ['德州', [116.36, 37.45]],
      ]) {
        if (sk === 's_tang_d1' && city === '汴州') {
          assert(hasPt('s_tang_d1', '大齐', pt[0], pt[1]), 's_tang_d1: 汴州 must belong to 大齐');
          continue;
        }
        assert(hasPt(sk, '唐', pt[0], pt[1]), `${sk}: loyal Tang hub ${city} must remain inside 唐`);
      }
    }
    for (const sk of ['s_tang_b1', 's_tang_b2']) {
      assert(
        roleAt(sk, '淄青') === 'protectorate' &&
          hasPt(sk, '淄青', 118.47, 36.7) &&
          hasPt(sk, '淄青', 120.76, 37.8) &&
          hasPt(sk, '淄青', 117.0, 36.67) &&
          hasPt(sk, '淄青', 116.08, 35.62),
        `${sk}: 青州, 登州, 齐州 & 巨野泽 must sit inside 淄青 (protectorate)`
      );
    }
    assert(
      roleAt('s_tang_b2', '淮西') === 'protectorate' &&
        hasPt('s_tang_b2', '淮西', 114.36, 33.0) &&
        hasPt('s_tang_b2', '淮西', 114.07, 32.12) &&
        hasPt('s_tang_b2', '淮西', 115.05, 32.13),
      's_tang_b2: 蔡州, 申州 & 光州 must sit inside 淮西 (protectorate)'
    );
    assert(
      !snapshots.s_tang_b.polities.some((p) => p.title === '淄青' || p.title === '淮西') &&
        hasPt('s_tang_b', '唐', 118.47, 36.7) &&
        hasPt('s_tang_b', '唐', 120.76, 37.8) &&
        hasPt('s_tang_b', '唐', 117.0, 36.67) &&
        hasPt('s_tang_b', '唐', 116.08, 35.62) &&
        hasPt('s_tang_b', '唐', 114.36, 33.0) &&
        hasPt('s_tang_b', '唐', 114.07, 32.12) &&
        hasPt('s_tang_b', '唐', 115.05, 32.13),
      's_tang_b (820–840): Yuanhe Restoration must return 青州, 登州, 齐州, 巨野泽, 蔡州, 申州, and 光州 to 唐'
    );
    assert(
      !hasPt('s_xihan_b3', '汉', 125.751, 39.031) &&
        hasPt('s_xihan_b', '汉', 125.751, 39.031) &&
        hasPt('s_xihan_c', '汉', 125.751, 39.031) &&
        hasPt('s_xihan_d', '新朝', 125.751, 39.031) &&
        !hasPt('s_xihan_b2', '汉', 94.661, 40.141) &&
        hasPt('s_xihan_b2', '汉', 98.51, 39.74) &&
        hasPt('s_xihan_b3a', '汉', 94.661, 40.141) &&
        hasPt('s_xihan_b', '汉', 94.661, 40.141) &&
        hasPt('s_xihan_b', '汉', 100.45, 38.93) &&
        hasPt('s_xihan_c', '汉', 100.45, 38.93) &&
        !hasPt('s_xihan_b3', '汉', 101.05, 41.95) &&
        hasPt('s_xihan_b', '汉', 101.05, 41.95) &&
        hasPt('s_xihan_c', '汉', 101.05, 41.95) &&
        hasPt('s_xihan_d', '新朝', 101.05, 41.95) &&
        !hasPt('s_xihan_b', '汉', 102.20, 40.50),
      'Lelang Commandery (-108 BCE), Dunhuang, Zhangye, and post-102 BCE CHGIS Juyan oasis must lie inside Han/Xin while Badain Jaran desert stays outside'
    );
  }

  // CUJ 34: Traditional Chinese (zh-tw) Runtime Conversion, Historical Polysemy Protection & Bidirectional Search
  {
    const conv = sandbox.window.ZH_HANT_CONV;
    assert(conv && typeof conv.toHant === 'function' && typeof conv.toHans === 'function', 'window.ZH_HANT_CONV must be loaded');
    const polysemyPairs = [
      ['咸阳', '咸陽'],
      ['并州刺史', '并州刺史'],
      ['九州合并', '九州合併'],
      ['台州与天台山', '台州與天台山'],
      ['台湾台北', '臺灣臺北'],
      ['余姚与余杭', '餘姚與餘杭'],
      ['范仲淹在范阳郡', '范仲淹在范陽郡'],
      ['钟山与钟繇', '鍾山與鍾繇'],
      ['吕后、韦后与皇太后', '呂后、韋后與皇太后'],
      ['后汉与后周', '後漢與後周'],
      ['诸葛亮北伐与远征', '諸葛亮北伐與遠征'],
      ['魏征进谏', '魏徵進諫'],
      ['庆历新政与万历', '慶曆新政與萬曆'],
      ['中国历史历代', '中國歷史歷代'],
      ['匈奴单于与于阗、于谦', '匈奴單于與于闐、于謙'],
      ['陆游与游牧民族', '陸游與游牧民族'],
      ['岳飞与五岳', '岳飛與五嶽'],
      ['秃发乌孤与剃发易服', '禿髮烏孤與剃髮易服'],
      ['韩侂胄与甲胄', '韓侂冑與甲冑'],
      ['党项羌', '党項羌'],
      // 繁體化稽核（docs/zh-hant-worklog.md）：全語料一簡多繁逐條校對的回歸用例
      ['西汉文帝后元与西汉高后', '西漢文帝後元與西漢高后'],
      ['乾隆与干隆、干封、干道', '乾隆與乾隆、乾封、乾道'],
      ['湖南岳阳与南岳衡山', '湖南岳陽與南嶽衡山'],
      ['重大历史事件与唐大历', '重大歷史事件與唐大曆'],
      ['武周圣历与辽应历', '武周聖曆與遼應曆'],
      ['秦灭两周置三川郡', '秦滅兩周置三川郡'],
      ['萨布素发起雅克萨之战', '薩布素發起雅克薩之戰'],
      ['西域南道交汇总枢纽', '西域南道交匯總樞紐'],
      ['唐廷于于阗置毗沙都督府', '唐廷於于闐置毗沙都督府'],
      ['于少保与于忠肃', '于少保與于忠肅'],
      ['桓温西征收复', '桓溫西征收復'],
      ['乌孙赤谷城', '烏孫赤谷城'],
      ['婺州改宁越府', '婺州改寧越府'],
      ['曲氏高昌与交州曲氏', '麴氏高昌與交州曲氏'],
      ['秦始皇并六国，幽、并四州并起', '秦始皇併六國，幽、并四州並起'],
      ['高渐离击筑', '高漸離擊筑'],
      ['东晋升平', '東晉升平'],
      ['冉闵复姓冉', '冉閔復姓冉'],
      ['云台山与天台山', '雲臺山與天台山'],
      ['祁山卤城', '祁山鹵城'],
    ];
    for (const [hans, expectedHant] of polysemyPairs) {
      const actual = conv.toHant(hans);
      assert.strictEqual(
        actual,
        expectedHant,
        `ZH_HANT_CONV.toHant("${hans}") expected "${expectedHant}", got "${actual}"`
      );
      assert.strictEqual(
        conv.toHant(actual),
        expectedHant,
        `ZH_HANT_CONV.toHant must be idempotent on "${actual}"`
      );
    }

    // Runtime-hydrated target phrases must also stay idempotent without duplicated source keys
    for (const targetPhrase of ['乾隆', '互動地圖', '仙遊寺', '主幹道', '七星巖']) {
      assert.strictEqual(
        conv.toHant(targetPhrase),
        targetPhrase,
        `ZH_HANT_CONV.toHant must auto-hydrate idempotency for "${targetPhrase}"`
      );
    }

    // Default 采->採, 游->遊, 占->佔 fixes & protected historical exceptions
    const caiYouZhanPairs = [
      ['汉武帝采司马迁', '漢武帝採司馬遷'],
      ['采菊东篱下', '採菊東籬下'],
      ['采取措施', '採取措施'],
      ['游牧于额济纳河', '游牧於額濟納河'],
      ['开展游击战争', '開展游擊戰爭'],
      ['柴桑游说孙权', '柴桑游說孫權'],
      ['《滇游日记九》', '《滇遊日記九》'],
      ['颁占田制', '頒占田制'],
      ['东占常州、再占杭州', '東佔常州、再佔杭州'],
      ['采石矶大捷', '采石磯大捷'],
      ['占城新州港', '占城新州港'],
      ['马占山江桥抗战', '馬占山江橋抗戰'],
      ['陆游与长江中下游', '陸游與長江中下游'],
    ];
    for (const [hans, expectedHant] of caiYouZhanPairs) {
      const actual = conv.toHant(hans);
      assert.strictEqual(actual, expectedHant, `ZH_HANT_CONV.toHant("${hans}") expected "${expectedHant}", got "${actual}"`);
      assert.strictEqual(conv.toHant(actual), expectedHant, `ZH_HANT_CONV.toHant must stay idempotent on "${actual}"`);
    }

    const prevLocale = ctrl.locale;
    ctrl.locale = 'zh-tw';
    const tangInsp = ctrl.inspect({ year: 741, place: '長安' });
    assert(
      tangInsp &&
        tangInsp.era === '唐玄宗·開元二十九年' &&
        tangInsp.dynasty.title === '唐' &&
        tangInsp.resolvedName === '長安' &&
        tangInsp.polity === '唐' &&
        tangInsp.regions.includes('關內道') &&
        tangInsp.modernProvince === '陝西省' &&
        tangInsp.nearestCity &&
        tangInsp.nearestCity.remark === '唐都，百萬人口國際都會' &&
        tangInsp.url.includes('lang=zh-tw'),
      `Expected Traditional Chinese inspect payload for 741 長安, got ${JSON.stringify(tangInsp)}`
    );

    // Traditional Chinese search & resolvePlace must work in any UI locale (including newly audited variants & Taiwan terms)
    const hantToHansPairs = [
      ['餘姚與餘杭', '余姚与余杭'],
      ['龍巖與七星巖', '龙岩与七星岩'],
      ['祁山鹵城', '祁山卤城'],
      ['龐勛、高繼沖與祖沖之', '庞勋、高继冲与祖冲之'],
      ['鎌倉幕府與甯越郡', '镰仓幕府与宁越郡'],
      ['西元前214年與寮國、汶萊', '公元前214年与老挝、文莱'],
    ];
    for (const [hant, expectedHans] of hantToHansPairs) {
      assert.strictEqual(
        conv.toHans(hant),
        expectedHans,
        `ZH_HANT_CONV.toHans("${hant}") expected "${expectedHans}", got "${conv.toHans(hant)}"`
      );
    }

    for (const loc of ['zh', 'zh-tw', 'en']) {
      ctrl.locale = loc;
      const rChangAn = ctrl.resolvePlace('長安', 741);
      const rXianYang = ctrl.resolvePlace('咸陽', -221);
      const rTongGuan = ctrl.resolvePlace('潼關', 756);
      const rLongYan = ctrl.resolvePlace('龍巖', 1734);
      const rLuCheng = ctrl.resolvePlace('鹵城', 231);
      assert(
        rChangAn && rChangAn.name === '长安' &&
          rXianYang && rXianYang.name === '咸阳' &&
          rTongGuan && rTongGuan.name === '潼关' &&
          rLongYan && rLongYan.name.includes('龙岩') &&
          rLuCheng && rLuCheng.name === '木门道',
        `Expected Traditional place resolution to succeed in locale=${loc}`
      );
      const qSuShi = ctrl._queryQuickSearch('蘇軾');
      const qQingLi = ctrl._queryQuickSearch('慶曆四年');
      const qPangXun = ctrl._queryQuickSearch('龐勛');
      const qGaoJiChong = ctrl._queryQuickSearch('高繼沖');
      const qBce214 = ctrl._queryQuickSearch('西元前214年');
      const qQiXingYan = ctrl._queryQuickSearch('七星巖');
      assert(
        qSuShi.length > 0 && qSuShi[0].personKey === 'sushi' &&
          qQingLi.length > 0 && qQingLi[0].year === 1044 &&
          qPangXun.length > 0 && qPangXun[0].year === 868 &&
          qGaoJiChong.length > 0 &&
          qBce214.length > 0 && qBce214[0].year === -214 &&
          qQiXingYan.length > 0,
        `Expected Traditional quick search for 蘇軾, 慶曆四年, 龐勛, 高繼沖, 西元前214年, 七星巖 to succeed in locale=${loc}`
      );
    }
    ctrl.locale = prevLocale;
  }

  // CUJ 35: Yuan Dynasty Historical Accuracy against 《元史》 (History of Yuan)
  if (!FAST_MODE) {
    const hasPolPt = (snapKey, polTitle, lng, lat) => {
      const pol = snapshots[snapKey].polities.find((p) => p.title === polTitle);
      return Boolean(pol && pointInShape(lng, lat, pol.shape));
    };
    const hasRegPt = (snapKey, regTitle, lng, lat) => {
      const reg = (snapshots[snapKey].regions || []).find((r) => r.title === regTitle);
      return Boolean(reg && pointInShape(lng, lat, reg.shape));
    };
    const hasPrefPt = (snapKey, prefTitle, lng, lat) => {
      const pref = (snapshots[snapKey].prefectures || []).find((p) => p.title === prefTitle);
      return Boolean(pref && pointInShape(lng, lat, pref.shape));
    };

    // 1. Northwest frontier: Beshbalik ([89.181, 44.001]) & Qocho ([89.53, 42.85]) inside Yuan (not Chagatai)
    for (const sk of ['s_yuan_a', 's_yuan', 's_yuan_1351', 's_yuan_b', 's_yuan_c']) {
      const beitingTitle = sk === 's_yuan_a' ? '别失八里' : '北庭都护府';
      const zhengdongTitle = sk === 's_yuan_a' ? '高丽' : '征东行省';
      assert(
        hasPolPt(sk, '元', 89.181, 44.001) &&
          hasPolPt(sk, '元', 89.53, 42.85) &&
          !hasPolPt(sk, '察合台汗国', 89.181, 44.001) &&
          !hasPolPt(sk, '察合台汗国', 89.53, 42.85) &&
          hasRegPt(sk, beitingTitle, 89.181, 44.001) &&
          hasRegPt(sk, beitingTitle, 89.53, 42.85) &&
          hasRegPt(sk, zhengdongTitle, 126.55, 37.97),
        `${sk} must place Beshbalik and Qocho inside Yuan / Beiting and Kaesong inside Zhengdong`
      );
    }

    // 2. 《元史·地理志》 provincial boundaries: Jiqing & Hangzhou in 江浙行省 (pre-1284 江淮行省), Kaizhou in 中书省（腹里）, Shanzhou in 河南江北行省 (pre-1291 河南), Xiningzhou in 甘肃行省 (pre-1281 河西), Hainan in 湖广行省
    for (const sk of ['s_yuan_a', 's_yuan', 's_yuan_1351', 's_yuan_b', 's_yuan_c']) {
      const jzTitle = sk === 's_yuan_a' ? '江淮行省' : '江浙行省';
      const hnTitle = sk === 's_yuan_a' ? '河南' : '河南江北行省';
      const gsTitle = sk === 's_yuan_a' ? '河西' : '甘肃行省';
      assert(
        hasRegPt(sk, jzTitle, 118.801, 32.061) &&
          !hasRegPt(sk, hnTitle, 118.801, 32.061) &&
          hasRegPt(sk, hnTitle, 118.317, 32.301) &&
          hasRegPt(sk, jzTitle, 120.151, 30.271) &&
          hasRegPt(sk, '中书省（腹里）', 115.03, 35.76) &&
          !hasRegPt(sk, hnTitle, 115.03, 35.76) &&
          hasRegPt(sk, hnTitle, 111.17, 34.78) &&
          !hasRegPt(sk, '中书省（腹里）', 111.17, 34.78) &&
          hasRegPt(sk, gsTitle, 101.78, 36.62) &&
          hasRegPt(sk, '湖广行省', 109.577, 19.521) &&
          hasRegPt(sk, '湖广行省', 109.18, 18.36),
        `${sk} regions must align Jiqing, Hangzhou, Kaizhou, Shanzhou, Xiningzhou, and Hainan with History of Yuan Geography Treatise`
      );
    }

    // 3. Circuit (路) chronology between s_yuan_a (1279–1288) and s_yuan (1288–1351) + restored frontier circuits
    assert(
      hasPrefPt('s_yuan_a', '安西路', 108.941, 34.341) &&
        hasPrefPt('s_yuan_a', '鄂州路', 114.311, 30.551) &&
        hasPrefPt('s_yuan_a', '太原路', 112.551, 37.871) &&
        hasPrefPt('s_yuan_a', '建康路', 118.801, 32.061) &&
        hasPrefPt('s_yuan_a', '潭州路', 112.971, 28.201) &&
        hasPrefPt('s_yuan_a', '南剑路', 118.18, 26.64) &&
        hasPrefPt('s_yuan', '奉元路', 108.941, 34.341) &&
        hasPrefPt('s_yuan', '武昌路', 114.311, 30.551) &&
        hasPrefPt('s_yuan', '冀宁路', 112.551, 37.871) &&
        hasPrefPt('s_yuan', '集庆路', 118.801, 32.061) &&
        hasPrefPt('s_yuan', '天临路', 112.971, 28.201) &&
        hasPrefPt('s_yuan', '延平路', 118.18, 26.64) &&
        hasPrefPt('s_yuan', '辽阳路', 123.241, 41.271) &&
        hasPrefPt('s_yuan', '大宁路', 121.13, 41.1) &&
        hasPrefPt('s_yuan', '和林路', 102.851, 47.201) &&
        hasPrefPt('s_yuan', '亦集乃路', 101.14, 41.76) &&
        hasPrefPt('s_yuan', '播州宣慰司', 106.93, 27.72) &&
        hasPrefPt('s_yuan', '泉州路', 118.681, 24.871) &&
        hasPrefPt('s_yuan', '汀州路', 116.36, 25.84) &&
        hasPrefPt('s_yuan', '漳州路', 117.02, 25.08),
      's_yuan_a and s_yuan prefectures must reflect pre-1301 vs post-1301 circuit renamings and cover frontier circuits'
    );

    // 4. Late Yuan Red Turban & warlord territories in s_yuan_1351 (1351–1356), s_yuan_b (1356–1363), and s_yuan_c (1363–1368)
    assert(
      hasPolPt('s_yuan_1351', '红巾军（刘福通）', 115.801, 32.901) &&
        hasPolPt('s_yuan_1351', '红巾军（刘福通）', 115.78, 33.87) &&
        hasPolPt('s_yuan_1351', '天完', 114.311, 30.551) &&
        hasPolPt('s_yuan_1351', '天完', 115.891, 28.681) &&
        hasPolPt('s_yuan_1351', '张士诚', 119.45, 32.78) &&
        hasPolPt('s_yuan_1351', '方国珍', 121.13, 28.85) &&
        hasPolPt('s_yuan_1351', '元', 121.55, 29.87) &&
        hasPolPt('s_yuan_1351', '元', 120.66, 28.01) &&
        hasPolPt('s_yuan_1351', '元', 118.801, 32.061) &&
        hasPolPt('s_yuan_1351', '元', 120.62, 31.3) &&
        hasPolPt('s_yuan_1351', '元', 106.551, 29.561),
      's_yuan_1351 (1351–1355) must isolate early Liu Futong, Xu Shouhui Tianwan, Zhang Shicheng Gaoyou, and Fang Guozhen pockets while keeping Jiqing, Pingjiang, and Chongqing under Yuan'
    );
    assert(
      hasPolPt('s_yuan_b', '宋（韩林儿）', 115.78, 33.87) &&
        hasPolPt('s_yuan_b', '宋（韩林儿）', 115.801, 32.901) &&
        hasPolPt('s_yuan_b', '宋（韩林儿）', 116.964, 33.647) &&
        hasPolPt('s_yuan_b', '宋（韩林儿）', 116.78, 32.58) &&
        hasPolPt('s_yuan_b', '宋（韩林儿）', 114.311, 34.801) &&
        hasPolPt('s_yuan_b', '周（张士诚）', 120.62, 31.3) &&
        hasPolPt('s_yuan_b', '周（张士诚）', 119.45, 32.78) &&
        hasPolPt('s_yuan_b', '周（张士诚）', 120.087, 30.894) &&
        hasPolPt('s_yuan_b', '周（张士诚）', 120.151, 30.271) &&
        hasPolPt('s_yuan_b', '朱元璋', 118.801, 32.061) &&
        hasPolPt('s_yuan_b', '朱元璋', 118.317, 32.301) &&
        hasPolPt('s_yuan_b', '朱元璋', 118.497, 31.571) &&
        hasPolPt('s_yuan_b', '朱元璋', 119.92, 28.45) &&
        hasPolPt('s_yuan_b', '方国珍', 121.55, 29.87) &&
        hasPolPt('s_yuan_b', '方国珍', 120.66, 28.01) &&
        hasPolPt('s_yuan_b', '天完 · 陈汉', 114.311, 30.551) &&
        hasPolPt('s_yuan_b', '天完 · 陈汉', 115.891, 28.681),
      's_yuan_b must accurately partition Song (Han Lin\'er), Zhou (Zhang Shicheng), Wu (Zhu Yuanzhang), Fang Guozhen, and Tianwan/Chen Han'
    );
    assert(
      hasPolPt('s_yuan_c', '吴（朱元璋）', 118.801, 32.061) &&
        hasPolPt('s_yuan_c', '吴（朱元璋）', 114.311, 30.551) &&
        hasPolPt('s_yuan_c', '吴（朱元璋）', 115.891, 28.681) &&
        hasPolPt('s_yuan_c', '吴（朱元璋）', 116.78, 32.58) &&
        hasPolPt('s_yuan_c', '东吴（张士诚）', 120.62, 31.3) &&
        hasPolPt('s_yuan_c', '方国珍', 121.55, 29.87) &&
        hasPolPt('s_yuan_c', '陈友定', 119.3, 26.08) &&
        hasPolPt('s_yuan_c', '陈友定', 118.681, 24.871) &&
        !hasPolPt('s_yuan_c', '陈友定', 113.261, 23.131) &&
        !hasPolPt('s_yuan_c', '陈友定', 110.291, 25.271) &&
        hasPolPt('s_yuan_c', '元', 113.261, 23.131) &&
        hasPolPt('s_yuan_c', '元', 110.291, 25.271) &&
        hasPolPt('s_yuan_c', '元', 109.577, 19.521),
      's_yuan_c must keep Zhou (Zhang Shicheng) and Fang Guozhen until 1367 and restrict Chen Youding strictly to Fujian while Guangdong/Guangxi/Hainan stay in Yuan'
    );
    // Five Dynasties: Guizhou is not Chu's; 桂管 (Guilin, Liuzhou, Wuzhou, Lianzhou) is Chu's until 951, Nan Han's afterwards.
    for (const sk of ['s_wudai_a', 's_wudai_b', 's_wudai_c', 's_wudai_d']) {
      const nhTitle = sk === 's_wudai_a' ? '清海军' : '南汉';
      assert(
        hasPolPt(sk, '马楚', 110.29, 25.27) &&
          hasPolPt(sk, '马楚', 109.4, 24.3) &&
          hasPolPt(sk, '马楚', 111.3, 23.48) &&
          hasPolPt(sk, '马楚', 112.38, 24.78) &&
          hasPolPt(sk, nhTitle, 108.3, 22.8) &&
          hasPolPt(sk, nhTitle, 111.5, 23.43) &&
          hasPolPt(sk, '黔中诸部（羁縻）', 106.7, 26.6) &&
          !hasPolPt(sk, '马楚', 106.9, 27.7),
        `${sk}: 桂管 must be 楚, Yongzhou and Fengzhou ${nhTitle}, and Guizhou outside 楚`
      );
    }
    for (const sk of ['s_wudai_e', 's_wudai_e2']) {
      assert(
        hasPolPt(sk, '南汉', 110.29, 25.27) &&
          hasPolPt(sk, '武平', 112.94, 28.2) &&
          hasPolPt(sk, '黔中诸部（羁縻）', 106.7, 26.6),
        `${sk}: after 951 Guilin is 南汉 and Guizhou is outside 武平`
      );
    }
    // 荆南 (江陵, 峡, 归) is its own state and 施州 is Shu's; 鄂州 is Wu / Southern Tang's, and so are 黄 and 蕲 until 958.
    for (const [sk, south] of [['s_wudai_a', '吴'], ['s_wudai_c', '南唐'], ['s_wudai_e', '南唐']]) {
      assert(
        hasPolPt(sk, '荆南', 112.2, 30.35) &&
          hasPolPt(sk, '荆南', 110.75, 30.95) &&
          !hasPolPt(sk, '荆南', 109.48, 30.3) &&
          hasPolPt(sk, south, 114.3, 30.55) &&
          hasPolPt(sk, south, 114.87, 30.45) &&
          hasPolPt(sk, south, 115.43, 30.23),
        `${sk}: Jiangling and Guizhou (秭归) must be 荆南, Shizhou not; Ezhou, Huangzhou and Qizhou must be ${south}`
      );
    }
    // 大宁 (宁城) is 明 under the 大宁都司 in 1388-1407, and outside 明 again in 1616-1644 as in 1449-1616.
    assert(
      hasPolPt('s_ming_a0', '明', 119.0, 41.6) &&
        !hasPolPt('s_ming_a0', '北元', 119.0, 41.6) &&
        !hasPolPt('s_ming_b', '明', 119.0, 41.6) &&
        !hasPolPt('s_ming_1616', '明', 119.0, 41.6) &&
        !hasPolPt('s_ming_c0', '明', 119.0, 41.6) &&
        !hasPolPt('s_ming_c2', '明', 119.0, 41.6),
      '大宁 must be 明 in 1388-1407 and outside 明 in 1449-1644'
    );
    // 1616-1621 后金崛起辽东：赫图阿拉/萨尔浒归后金，辽阳/沈阳仍属明；1621 沈辽之战后辽阳/沈阳改隶后金，明退守关宁锦。
    assert(
      hasPolPt('s_ming_1616', '明', 123.171, 41.271) &&
        hasPolPt('s_ming_1616', '明', 123.431, 41.801) &&
        hasPolPt('s_ming_1616', '后金', 124.801, 41.701) &&
        hasPolPt('s_ming_1616', '后金', 124.101, 41.901) &&
        !hasPolPt('s_ming_1616', '明', 124.801, 41.701) &&
        !hasPolPt('s_ming_1616', '明', 124.101, 41.901),
      's_ming_1616 (1616-1621): 明 holds Liaoyang & Shenyang; 后金 holds Hetu Ala & Sarhū'
    );
    assert(
      hasPolPt('s_ming_c0', '后金', 123.171, 41.271) &&
        hasPolPt('s_ming_c0', '后金', 123.431, 41.801) &&
        !hasPolPt('s_ming_c0', '明', 123.171, 41.271) &&
        !hasPolPt('s_ming_c0', '明', 123.431, 41.801) &&
        hasPolPt('s_ming_c0', '明', 120.721, 40.621),
      's_ming_c0 (1621-1636): 后金 holds Liaoyang & Shenyang after Shen-Liao; 明 holds Ningyuan'
    );
    // 外东北 / 黑龙江流域 (特林奴儿干、外东北) 1409–1449 年设奴儿干都司作为羁縻都司（role: 'protectorate'），明本土仍止于辽东。
    for (const sk of ['s_ming_a0', 's_ming_a']) {
      assert(
        !hasPolPt(sk, '明', 139.88, 52.86) &&
          !hasPolPt(sk, '明', 132.0, 48.0) &&
          hasPolPt(sk, '女真诸部', 139.88, 52.86) &&
          hasPolPt(sk, '女真诸部', 132.0, 48.0) &&
          hasPolPt(sk, '明', 123.17, 41.27),
        `${sk}: Outer Manchuria (Telin/Heilongjiang) must belong to 女真诸部 before 1409 Nurgan, while Liaoyang stays in 明`
      );
    }
    for (const sk of ['s_ming_1409', 's_ming_a2']) {
      const nurganPol = (snapshots[sk].polities || []).find((p) => p.title === '奴儿干都司');
      assert(
        nurganPol &&
          nurganPol.role === 'protectorate' &&
          pointInShape(139.88, 52.86, nurganPol.shape) &&
          pointInShape(132.0, 48.0, nurganPol.shape) &&
          pointInShape(142.8, 50.0, nurganPol.shape) &&
          !(snapshots[sk].regions || []).some((r) => r.title === '奴儿干都司'),
        `${sk}: Nurgan (奴儿干都司) must be a protectorate (羁縻) covering Telin, Heilongjiang, and Sakhalin, not a direct region`
      );
      assert(
        !hasPolPt(sk, '明', 139.88, 52.86) &&
          !hasPolPt(sk, '明', 132.0, 48.0) &&
          hasPolPt(sk, '明', 123.17, 41.27),
        `${sk}: direct 明 territory stops at Liaoyang (辽东都司) while Nurgan is protectorate`
      );
    }
    // 唐黑水都督府 (726–755): 725 无黑水都督府，726–755 覆盖伯力与黑龙江下游（不含库页岛），755 安史之乱后撤除。
    const tangDynHeishui = dynasties.find((d) => d.key === 'tang');
    assert.strictEqual(ctrl._resolveSnapKey(tangDynHeishui, 725), 's_tang_a5y');
    assert.strictEqual(ctrl._resolveSnapKey(tangDynHeishui, 726), 's_tang_726');
    assert.strictEqual(ctrl._resolveSnapKey(tangDynHeishui, 740), 's_tang_a5');
    assert.strictEqual(ctrl._resolveSnapKey(tangDynHeishui, 755), 's_tang_b0a');
    assert(
      !snapshots.s_tang_a5y.polities.some((p) => p.title === '黑水都督府') &&
        !snapshots.s_tang_b0a.polities.some((p) => p.title === '黑水都督府'),
      '黑水都督府 must be absent before 726 and after 755'
    );
    for (const sk of ['s_tang_726', 's_tang_a5']) {
      const hs = snapshots[sk].polities.find((p) => p.title === '黑水都督府');
      assert(
        hs &&
          hs.role === 'protectorate' &&
          hasPolPt(sk, '黑水都督府', 135.07, 48.48) &&
          hasPolPt(sk, '黑水都督府', 139.88, 52.86) &&
          !hasPolPt(sk, '黑水都督府', 142.8, 50.0),
        `${sk}: 黑水都督府 must be a protectorate covering Boli ([135.07,48.48]) and lower Amur ([139.88,52.86]), excluding Sakhalin ([142.8,50.0])`
      );
    }
    // Neighbour names must fit the snapshot's years.
    for (const [sk, has, lacks] of [
      ['s_zhanguo_a', '波斯（阿契美尼德）', '安息'],
      ['s_zhanguo_a', '波斯（阿契美尼德）', '塞琉古（条支）'],
      ['s_zhanguo_a', '波斯（阿契美尼德）', '孔雀帝国'],
      ['s_zhanguo_a', '波斯（阿契美尼德）', '大夏（巴克特里亚）'],
      ['s_sanguo', '萨珊波斯', '安息'],
      ['s_nanbei_e', '突厥', '柔然'],
      ['s_tang_a5', '倭马亚王朝（大食）', '萨珊波斯'],
      ['s_tang_b', '室利佛逝', '三佛齐'],
      ['s_wudai_c', '高丽', '新罗'],
      ['s_wudai_c', '日本（平安）', '大和（日本）'],
      ['s_nansong_e', '日本（镰仓幕府）', '日本（平安）'],
      ['s_ming_0c', '高丽', '朝鲜'],
      ['s_ming_a', '日本（室町幕府）', '萨法维波斯'],
      ['s_ming_c', '日本（江户幕府）', '日本（战国）'],
      ['s_qing_g', '大韩帝国', '朝鲜'],
      ['s_zhanguo_b0', '巴克特里亚（塞琉古）', '大夏（巴克特里亚）'],
      ['s_zhanguo_c', '巴克特里亚（塞琉古）', '大夏（巴克特里亚）'],
      ['s_zhanguo_c2', '大夏（巴克特里亚）', '巴克特里亚（塞琉古）'],
      ['s_xihan_b1', '大月氏 · 大夏', '大夏（巴克特里亚）'],
      ['s_xihan_b', '三韩', '三韩（辰国）'],
      ['s_beisong_b0', '大瞿越（安南）', '大越（安南）'],
      ['s_beisong_c', '大越（安南）', '大瞿越（安南）'],
      ['s_nansong_a', '大越（安南）', '大瞿越（安南）'],
      ['s_qing_a00', '马来诸邦', '马来亚（英属）'],
      ['s_qing_d', '马来诸邦', '马来亚（英属）'],
      ['s_qing_e', '马来诸邦', '马来亚（英属）'],
      ['s_qing_d', '大越（后黎朝）', '越南（阮朝）'],
      ['s_qing_e', '越南', '大越（后黎朝）'],
      ['s_qing_d', '锡兰（荷属）', '锡兰（英属）'],
      ['s_qing_e', '锡兰（英属）', '锡兰（荷属）'],
      ['s_qing_e2', '锡兰（英属）', '锡兰（荷属）'],
      ['s_qing_d', '交趾支那', '交趾支那（法属）'],
      ['s_qing_e3', '交趾支那', '交趾支那（法属）'],
      ['s_qing_e4', '交趾支那（法属）', '交趾支那'],
    ]) {
      const titles = snapshots[sk].polities.map((p) => p.title);
      assert(titles.includes(has) && !titles.includes(lacks), `${sk}: expected neighbour ${has}, not ${lacks}`);
    }
    // 秦/凤/阶/成 are 后蜀's in 947-955 and 后周's from 955; 泉/漳 form 清源军 from 947.
    for (const sk of ['s_wudai_d', 's_wudai_e']) {
      assert(
        hasPolPt(sk, '后蜀', 105.72, 34.58) && hasPolPt(sk, '后蜀', 106.52, 33.91) && hasPolPt(sk, '后蜀', 104.93, 33.4),
        `${sk}: Qinzhou, Fengzhou and Jiezhou must be 后蜀 in 947-955`
      );
    }
    assert(hasPolPt('s_wudai_955', '后周', 105.72, 34.58) && !hasPolPt('s_wudai_955', '后蜀', 106.52, 33.91), 's_wudai_955: Qin and Feng must be 后周');
    for (const sk of ['s_wudai_d', 's_wudai_e', 's_wudai_955', 's_wudai_e1', 's_wudai_e2']) {
      assert(
        hasPolPt(sk, '清源军', 118.6, 24.9) && hasPolPt(sk, '清源军', 117.65, 24.5) && !hasPolPt(sk, '南唐', 118.6, 24.9),
        `${sk}: Quanzhou and Zhangzhou must be 清源军, not 南唐`
      );
    }
    assert(
      hasPolPt('s_wudai_e1', '南唐', 114.3, 30.55) && hasPolPt('s_wudai_e1', '后周', 114.87, 30.45),
      's_wudai_e1 (958): Ezhou stays 南唐 while Huangzhou passes to 后周'
    );
    // 1367: Zhang Shicheng and Fang Guozhen are absorbed by 吴（朱元璋）; 1335 on: Kamakura and the Ilkhanate are gone.
    const yuanTitles = (sk) => snapshots[sk].polities.map((p) => p.title);
    assert(
      hasPolPt('s_yuan_1367', '吴（朱元璋）', 120.62, 31.3) &&
        hasPolPt('s_yuan_1367', '吴（朱元璋）', 121.55, 29.87) &&
        !yuanTitles('s_yuan_1367').includes('周（张士诚）') &&
        !yuanTitles('s_yuan_1367').includes('方国珍') &&
        yuanTitles('s_yuan_1367').includes('明夏'),
      's_yuan_1367: Pingjiang and Qingyuan must be 吴（朱元璋）, with no 周 / 方国珍 polity and 明夏 under 明升'
    );
    for (const sk of ['s_yuan_1335', 's_yuan_1351', 's_yuan_b', 's_yuan_c', 's_yuan_1367']) {
      assert(
        yuanTitles(sk).includes('日本（南北朝）') &&
          !yuanTitles(sk).includes('日本（镰仓幕府）') &&
          !yuanTitles(sk).includes('伊利汗国') &&
          !yuanTitles(sk).includes('蒲甘'),
        `${sk}: after 1335 the map must not show Kamakura Japan, the Ilkhanate or Pagan`
      );
    }

    // 5. Mongol Empire & Western Liao / Yuan interior continuity (zero Lop Nor / Qilian hollow cavities or vertical keyhole cuts)
    assert(
      hasPolPt('s_nansong_a0', '西辽', 90.5, 40.2) &&
        hasPolPt('s_nansong_a', '西辽', 90.5, 40.2) &&
        hasPolPt('s_nansong_b0', '西辽', 90.5, 40.2) &&
        hasPolPt('s_nansong_c', '大蒙古国', 90.5, 40.2) &&
        hasPolPt('s_nansong_c', '大蒙古国', 86.0, 40.0) &&
        hasPolPt('s_nansong_d', '大蒙古国', 90.5, 40.2) &&
        hasPolPt('s_nansong_d', '大蒙古国', 86.0, 40.0) &&
        hasPolPt('s_nansong_e0', '大蒙古国', 90.5, 40.2) &&
        hasPolPt('s_nansong_e0', '大蒙古国', 86.0, 40.0) &&
        hasPolPt('s_nansong_e0', '吐蕃诸部', 100.0, 38.0) &&
        hasPolPt('s_nansong_e', '大蒙古国', 90.5, 40.2) &&
        hasPolPt('s_nansong_e', '大蒙古国', 86.0, 40.0) &&
        hasPolPt('s_nansong_e', '大蒙古国', 100.0, 38.0) &&
        hasPolPt('s_nansong_b', '大蒙古国', 90.5, 40.2) &&
        hasPolPt('s_nansong_b', '大蒙古国', 100.16, 25.69) &&
        snapshots.s_nansong_b.polities.find((p) => p.title === '大蒙古国').shape.coordinates.length === 2 &&
        hasPolPt('s_nansong_f', '元', 90.5, 40.2) &&
        hasPolPt('s_nansong_f', '元', 100.16, 25.69) &&
        hasPolPt('s_nansong_g', '元', 100.0, 28.0) &&
        hasPolPt('s_yuan_1351', '元', 90.5, 40.2) &&
        hasPolPt('s_yuan_b', '元', 90.5, 40.2) &&
        hasPolPt('s_yuan_c', '元', 90.5, 40.2),
      'Mongol Empire, Western Liao, and Yuan snapshots must have zero hollow interior cavities at Lop Nor [90.5, 40.2], Eastern Tarim [86, 40], Qilian [100, 38], or Hengduan [100, 28]'
    );
  }

  // CUJ 36: Northern & Southern Song Historical Accuracy against 《宋史》《辽史》《金史》
  {
    if (!FAST_MODE) {
    const hasPolPt = (snapKey, polTitle, lng, lat) => {
      const pol = snapshots[snapKey].polities.find((p) => p.title === polTitle);
      return Boolean(pol && pointInShape(lng, lat, pol.shape));
    };
    const hasRegPt = (snapKey, regTitle, lng, lat) => {
      const reg = (snapshots[snapKey].regions || []).find((r) => r.title === regTitle);
      return Boolean(reg && pointInShape(lng, lat, reg.shape));
    };
    const hasPrefPt = (snapKey, prefTitle, lng, lat) => {
      const pref = (snapshots[snapKey].prefectures || []).find((p) => p.title === prefTitle);
      return Boolean(pref && pointInShape(lng, lat, pref.shape));
    };

    // 1. Ten Kingdoms unification chronology (960–979): Jingnan vs Wuping (960–963), Southern Tang vs Wuyue vs Qingyuanjun in Fujian (960–978)
    assert(
      !snapshots.s_beisong_a0.polities.some((p) => p.title === '湖南') &&
        hasPolPt('s_beisong_a0', '荆南', 112.241, 30.331) &&
        hasPolPt('s_beisong_a0', '武平', 112.941, 28.231) &&
        hasPolPt('s_beisong_a0', '武平', 111.698, 29.032) &&
        hasPolPt('s_beisong_a', '宋', 112.241, 30.331) &&
        hasPolPt('s_beisong_a', '宋', 112.941, 28.231),
      's_beisong_a0 (960–963) must distinguish Jingnan (Jiangling) and Wuping (Tanzhou/Langzhou) before the 963 Jinghu campaign'
    );
    for (const sk of ['s_beisong_a0', 's_beisong_a', 's_beisong_a2', 's_beisong_a3']) {
      assert(
        hasPolPt(sk, '南唐', 118.32, 27.04) &&
          hasPolPt(sk, '南唐', 116.35, 25.84) &&
          !hasPolPt(sk, '吴越', 118.32, 27.04) &&
          hasPolPt(sk, '吴越', 119.301, 26.081) &&
          hasPolPt(sk, '吴越', 120.151, 30.271) &&
          hasPolPt(sk, '清源军', 118.681, 24.871) &&
          hasPolPt(sk, '清源军', 117.65, 24.51),
        `${sk} (960–975) must place Jianzhou & Tingzhou in Southern Tang, Fuzhou & Hangzhou in Wuyue, and Quanzhou & Zhangzhou in Qingyuanjun`
      );
    }
    assert(
      hasPolPt('s_beisong_a4', '宋', 118.32, 27.04) &&
        hasPolPt('s_beisong_a4', '宋', 116.35, 25.84) &&
        hasPolPt('s_beisong_a4', '吴越', 119.301, 26.081) &&
        hasPolPt('s_beisong_a4', '清源军', 118.681, 24.871) &&
        hasPolPt('s_beisong_a5', '宋', 119.301, 26.081) &&
        hasPolPt('s_beisong_a5', '宋', 120.151, 30.271) &&
        hasPolPt('s_beisong_a5', '宋', 118.681, 24.871),
      's_beisong_a4 (975–978) must keep Qingyuanjun and Wuyue independent after Southern Tang falls, and s_beisong_a5 (978–979) must annex both into Song'
    );

    // 2. Song–Liao & Northern Han border (Sixteen Prefectures of Yanyun: Shuozhou, Yingzhou, Daizhou, Yizhou, Bazhou)
    for (const sk of ['s_beisong_a0', 's_beisong_a', 's_beisong_a2', 's_beisong_a3', 's_beisong_a4', 's_beisong_a5']) {
      assert(
        hasPolPt(sk, '北汉', 112.96, 39.07) &&
          hasPolPt(sk, '北汉', 112.551, 37.871) &&
          hasPolPt(sk, '辽', 112.43, 39.33) &&
          hasPolPt(sk, '辽', 113.19, 39.55) &&
          hasPolPt(sk, '宋', 115.49, 39.35) &&
          hasPolPt(sk, '宋', 116.39, 39.12),
        `${sk} (960–979) must place Daizhou & Taiyuan in Northern Han, Shuozhou & Yingzhou in Liao, and Yizhou & Bazhou in Song`
      );
    }
    for (const sk of ['s_beisong_b0', 's_beisong_b', 's_beisong_b1', 's_beisong_b2', 's_beisong_c']) {
      assert(
        hasPolPt(sk, '宋', 112.96, 39.07) &&
          hasPolPt(sk, '宋', 116.39, 39.12) &&
          hasPolPt(sk, '辽', 112.43, 39.33) &&
          hasPolPt(sk, '辽', 113.19, 39.55) &&
          hasPolPt(sk, '辽', 115.49, 39.35),
        `${sk} (979–1125) must place Daizhou & Bazhou in Song and Shuozhou, Yingzhou, & Yizhou in Liao`
      );
    }

    // 3. Dingnan Jiedushi / Lingzhou (1002) & Xihe (1072) / Hehuang (1104) expansions + Qilian Mountain seam
    for (const sk of ['s_beisong_a0', 's_beisong_a', 's_beisong_a2', 's_beisong_a3', 's_beisong_a4', 's_beisong_a5']) {
      assert(
        hasPolPt(sk, '宋', 106.28, 38.09) &&
          hasPolPt(sk, '党项（定难军）', 108.78, 37.98) &&
          !hasPolPt(sk, '党项（定难军）', 106.28, 38.09),
        `${sk} (960–979) must keep Lingzhou inside Song and Xiazhou inside Dingnan Jiedushi`
      );
    }
    assert(
      hasPolPt('s_beisong_b0', '党项（定难军）', 106.28, 38.09) &&
        hasPolPt('s_beisong_b0', '党项（定难军）', 106.231, 38.491) &&
        hasPolPt('s_beisong_b', '吐蕃诸部', 103.861, 35.381) &&
        hasPolPt('s_beisong_b', '吐蕃诸部', 101.778, 36.617) &&
        hasPolPt('s_beisong_b1', '宋', 103.861, 35.381) &&
        hasPolPt('s_beisong_b1', '宋', 103.21, 35.6) &&
        hasPolPt('s_beisong_b1', '宋', 104.04, 34.43) &&
        hasPolPt('s_beisong_b1', '宋', 103.83, 36.06) &&
        !hasPolPt('s_beisong_b1', '吐蕃诸部', 103.861, 35.381) &&
        hasPolPt('s_beisong_b1', '吐蕃诸部', 101.778, 36.617),
      's_beisong_b0..b1 must reflect Li Jiqian capturing Lingzhou (1002) and Wang Shao recovering Xihe (Xizhou/Hezhou/Minzhou/Lanzhou) in 1072'
    );
    for (const sk of ['s_beisong_b2', 's_beisong_c', 's_beisong_d']) {
      assert(
        hasPolPt(sk, '宋', 101.778, 36.617) &&
          !hasPolPt(sk, '吐蕃诸部', 101.778, 36.617) &&
          hasRegPt(sk, '熙河路', 101.778, 36.617),
        `${sk} (1104–1127) must place Xiningzhou (Qingtang) inside Song and Xihe Circuit after the 1104 Hehuang Expansion`
      );
    }

    // 4. Late Northern Song (s_beisong_d), Hainan Island circuit (广南西路), and full-phase simplified prefectures
    assert(
      hasPolPt('s_beisong_d', '耶律大石', 81.28, 43.92) &&
        snapshots.s_beisong_d.regions.some((r) => r.title === '上京路') &&
        snapshots.s_beisong_d.regions.some((r) => r.title === '燕京路') &&
        !snapshots.s_beisong_d.regions.some((r) => r.title.endsWith('道')),
      's_beisong_d (1125–1127) must include Western Liao and rename former Liao circuits from 道 to Jin 路'
    );
    for (const sk of ['s_beisong_a3', 's_beisong_a4', 's_beisong_a5', 's_beisong_b0', 's_beisong_b', 's_beisong_b1', 's_beisong_b2', 's_beisong_c', 's_beisong_d', 's_nansong_1127', 's_nansong_1130', 's_nansong_1134', 's_nansong_a0', 's_nansong_a', 's_nansong_b0', 's_nansong_c', 's_nansong_d', 's_nansong_e0', 's_nansong_e', 's_nansong_b', 's_nansong_f', 's_nansong_g']) {
      assert(
        hasRegPt(sk, '广南西路', 109.577, 19.521),
        `${sk} must include Hainan Island ([109.577, 19.521]) inside 广南西路`
      );
    }
    for (const sk of ['s_beisong_a0', 's_beisong_a', 's_beisong_a2', 's_beisong_a3', 's_beisong_a4', 's_beisong_a5', 's_beisong_b0', 's_beisong_b', 's_beisong_b1', 's_beisong_b2', 's_beisong_c', 's_beisong_d', 's_nansong_1127', 's_nansong_1130', 's_nansong_1134', 's_nansong_a0', 's_nansong_a', 's_nansong_b0', 's_nansong_c', 's_nansong_d', 's_nansong_e0', 's_nansong_e', 's_nansong_b', 's_nansong_f', 's_nansong_g']) {
      const prefs = snapshots[sk].prefectures || [];
      assert(
        prefs.length >= 130 &&
          !prefs.some((p) => p.title.endsWith('道') || p.title === '倒塌岭节度使司' || p.title === '西北路') &&
          hasPrefPt(sk, '开封府', 114.351, 34.791) &&
          hasPrefPt(sk, '成都府', 104.061, 30.671),
        `${sk} prefectures must be populated (>=130), free of macro-circuits, and include Kaifengfu & Chengdufu`
      );
    }

    // 5. Southern Song (1127–1279): Treaty of Shaoxing border (Qinzhou, Fengzhou, Chengzhou, Jiezhou, Junzhou), Lintao exclusivity, and Jin capital chronology
    const mcPol = snapshots.s_nansong_c.polities.find((p) => p.title === '大蒙古国');
    assert(
      mcPol &&
        (mcPol.shape.type === 'Polygon' || mcPol.shape.coordinates.length === 1) &&
        hasPolPt('s_nansong_c', '金', 103.861, 35.381) &&
        hasPolPt('s_nansong_c', '金', 103.83, 36.06),
      's_nansong_c (1215–1227) must keep Lintao Circuit (Lintaofu & Lanzhou) inside Jin rather than a disconnected Mongol exclave'
    );
    for (const sk of ['s_nansong_1127', 's_nansong_1130', 's_nansong_1134', 's_nansong_a0', 's_nansong_a', 's_nansong_b0', 's_nansong_c', 's_nansong_d', 's_nansong_e0']) {
      assert(
        !hasPolPt(sk, '吐蕃诸部', 103.861, 35.381) && !hasPolPt(sk, '吐蕃诸部', 103.83, 36.06),
        `${sk} must not overlap 吐蕃诸部 onto Lintaofu or Lanzhou`
      );
    }
    const nansongDyn = dynasties.find((d) => d.key === 'nansong');
    assert.strictEqual(ctrl._resolveSnapKey(nansongDyn, 1130), 's_nansong_1127', 'nansong 1130 must resolve to s_nansong_1127');
    assert.strictEqual(ctrl._resolveSnapKey(nansongDyn, 1131), 's_nansong_1130', 'nansong 1131 must resolve to s_nansong_1130');
    assert.strictEqual(ctrl._resolveSnapKey(nansongDyn, 1134), 's_nansong_1134', 'nansong 1134 must resolve to s_nansong_1134');
    assert.strictEqual(ctrl._resolveSnapKey(nansongDyn, 1137), 's_nansong_1134', 'nansong 1137 must resolve to s_nansong_1134');
    assert.strictEqual(ctrl._resolveSnapKey(nansongDyn, 1138), 's_nansong_a0', 'nansong 1138 must resolve to s_nansong_a0');
    assert.strictEqual(ctrl._resolveSnapKey(nansongDyn, 1141), 's_nansong_a', 'nansong 1141 must resolve to s_nansong_a');
    for (const [label, x, y] of [
      ['西安', 108.94, 34.34],
      ['宝鸡', 107.14, 34.36],
      ['延安', 109.49, 36.59],
      ['兰州', 103.83, 36.06],
      ['襄阳', 112.14, 32.01],
    ]) {
      assert(
        hasPolPt('s_nansong_1127', '南宋', x, y) && !hasPolPt('s_nansong_1127', '金', x, y),
        `s_nansong_1127 (1127–1130): ${label} must belong to 南宋 before the 1130 Battle of Fuping`
      );
    }
    assert(
      hasPolPt('s_nansong_1127', '金', 112.55, 37.87) &&
        !hasPolPt('s_nansong_1127', '南宋', 112.55, 37.87) &&
        hasPolPt('s_nansong_1127', '金', 114.31, 34.80) &&
        !hasPolPt('s_nansong_1127', '南宋', 114.31, 34.80),
      's_nansong_1127 (1127–1130) must place Taiyuan and Kaifeng in 金'
    );
    for (const [label, x, y] of [
      ['襄阳', 112.14, 32.01],
      ['随州', 113.38, 31.69],
      ['郢州', 112.59, 31.17],
      ['唐州', 112.83, 32.69],
      ['邓州', 112.09, 32.69],
      ['信阳', 114.07, 32.13],
      ['大名府', 115.15, 36.28],
      ['德州', 116.30, 37.45],
      ['陕州', 111.19, 34.65],
      ['开封', 114.31, 34.80],
      ['洛阳', 112.45, 34.62],
      ['济南', 117.00, 36.67],
    ]) {
      assert(
        hasPolPt('s_nansong_1130', '伪齐', x, y) && !hasPolPt('s_nansong_1130', '南宋', x, y) && !hasPolPt('s_nansong_1130', '金', x, y),
        `s_nansong_1130 (1131–1133): ${label} must belong to 伪齐 after Fuping and before Yue Fei's 1134 campaign`
      );
    }
    for (const [label, x, y] of [
      ['太原', 112.55, 37.87],
      ['真定', 114.57, 38.14],
      ['邢州', 114.50, 37.07],
      ['相州', 114.35, 36.10],
      ['河间', 116.10, 38.44],
      ['沧州', 116.86, 38.30],
      ['析津府', 116.401, 39.901],
      ['延安', 109.49, 36.59],
      ['庆阳', 107.64, 36.01],
      ['兰州', 103.83, 36.06],
      ['西安', 108.94, 34.34],
      ['凤翔', 107.39, 34.52],
      ['宝鸡', 107.14, 34.36],
    ]) {
      assert(
        hasPolPt('s_nansong_1130', '金', x, y) && !hasPolPt('s_nansong_1130', '伪齐', x, y) &&
          hasPolPt('s_nansong_1134', '金', x, y) && !hasPolPt('s_nansong_1134', '伪齐', x, y),
        `s_nansong_1130/1134: ${label} must remain in 金 north/west of Puppet Qi`
      );
    }
    for (const [label, x, y] of [
      ['和尚原(audit)', 107.14, 34.26],
      ['和尚原(map_data)', 107.10, 34.33],
      ['大散关', 107.11, 34.22],
      ['商州', 109.94, 33.87],
      ['秦州', 105.721, 34.581],
    ]) {
      for (const sk of ['s_nansong_1130', 's_nansong_1134', 's_nansong_a0']) {
        assert(
          hasPolPt(sk, '南宋', x, y) && !hasPolPt(sk, '金', x, y) && !hasPolPt(sk, '伪齐', x, y),
          `${sk}: ${label} must belong to 南宋 (Wu Jie's Qinling defense line)`
        );
      }
    }
    for (const [label, x, y] of [
      ['襄阳', 112.14, 32.01],
      ['随州', 113.38, 31.69],
      ['郢州', 112.59, 31.17],
      ['唐州', 112.83, 32.69],
      ['邓州', 112.09, 32.69],
      ['信阳', 114.07, 32.13],
    ]) {
      assert(
        hasPolPt('s_nansong_1134', '南宋', x, y) && !hasPolPt('s_nansong_1134', '伪齐', x, y) && !hasPolPt('s_nansong_1134', '金', x, y),
        `s_nansong_1134 (1134–1137): ${label} must belong to 南宋 after Yue Fei's 1134 campaign`
      );
      assert(
        hasPolPt('s_nansong_a0', '南宋', x, y) && !hasPolPt('s_nansong_a0', '金', x, y),
        `s_nansong_a0 (1138–1140): ${label} must belong to 南宋 after Jin abolished Puppet Qi`
      );
    }
    for (const [label, x, y] of [
      ['大名府', 115.15, 36.28],
      ['德州', 116.30, 37.45],
      ['陕州', 111.19, 34.65],
      ['开封', 114.31, 34.80],
      ['洛阳', 112.45, 34.62],
      ['济南', 117.00, 36.67],
    ]) {
      assert(
        hasPolPt('s_nansong_1134', '伪齐', x, y) && !hasPolPt('s_nansong_1134', '金', x, y),
        `s_nansong_1134 (1134–1137): ${label} must belong to 伪齐`
      );
      assert(
        hasPolPt('s_nansong_a0', '金', x, y) && !hasPolPt('s_nansong_a0', '南宋', x, y),
        `s_nansong_a0 (1138–1140): ${label} must belong to 金 directly`
      );
    }
    for (const [label, x, y] of [
      ['西安', 108.94, 34.34],
      ['凤翔', 107.39, 34.52],
      ['宝鸡', 107.14, 34.36],
    ]) {
      assert(
        hasPolPt('s_nansong_a0', '金', x, y) && !hasPolPt('s_nansong_a0', '南宋', x, y),
        `s_nansong_a0 (1138–1140): ${label} must belong to 金 directly`
      );
    }
    assert(
      !snapshots.s_nansong_a0.polities.some((p) => p.title === '伪齐') &&
        hasPolPt('s_nansong_a0', '金', 112.55, 37.87),
      's_nansong_a0 (1138–1140) must omit Puppet Qi and place Taiyuan in Jin'
    );
    assert(
      hasPolPt('s_nansong_1130', '南宋', 112.19, 30.35) &&
        hasPolPt('s_nansong_1130', '南宋', 113.69, 31.26) &&
        hasPolPt('s_nansong_1130', '南宋', 110.74, 32.06) &&
        hasPolPt('s_nansong_1130', '南宋', 105.721, 34.581) &&
        hasPolPt('s_nansong_a', '南宋', 112.14, 32.01) &&
        hasPolPt('s_nansong_a', '南宋', 113.38, 31.69) &&
        hasPolPt('s_nansong_a', '南宋', 112.59, 31.17) &&
        hasPolPt('s_nansong_a', '南宋', 114.07, 32.13) &&
        hasPolPt('s_nansong_a', '金', 112.83, 32.69) &&
        hasPolPt('s_nansong_a', '金', 112.09, 32.69),
      's_nansong_1130 retains Jingzhou/DeAn/Fangzhou/Qinzhou in Southern Song; s_nansong_a retains Xiangyang/Sui/Ying/Xinyang in Song while ceding Tang/Deng to Jin'
    );
    assert(
      hasPolPt('s_nansong_1127', '南宋', 105.721, 34.581) &&
        hasRegPt('s_nansong_1127', '秦凤路', 105.721, 34.581) &&
        snapshots.s_nansong_1127.regions.some((r) => r.title === '永兴军路') &&
        snapshots.s_nansong_1127.regions.some((r) => r.title === '熙河路') &&
        !snapshots.s_nansong_1127.regions.some((r) => ['京兆府路', '凤翔路', '临洮路', '庆原路'].includes(r.title)) &&
        snapshots.s_nansong_1127.regions.some((r) => r.title === '燕京路') &&
        !snapshots.s_nansong_1127.regions.some((r) => r.title === '中都路') &&
        hasPrefPt('s_nansong_1127', '析津府', 116.401, 39.901),
      's_nansong_1127 (1127–1130, pre-Fuping) must retain Song Shaanxi circuits (永兴军路/秦凤路/熙河路) and name Beijing as Yanjing Circuit / Xijinfu'
    );
    for (const sk of ['s_nansong_1130', 's_nansong_1134', 's_nansong_a0']) {
      assert(
        hasPolPt(sk, '南宋', 105.721, 34.581) &&
          hasRegPt(sk, '利州路', 105.721, 34.581) &&
          snapshots[sk].regions.some((r) => r.title === '京兆府路') &&
          snapshots[sk].regions.some((r) => r.title === '凤翔路') &&
          snapshots[sk].regions.some((r) => r.title === '燕京路') &&
          !snapshots[sk].regions.some((r) => r.title === '中都路') &&
          hasPrefPt(sk, '析津府', 116.401, 39.901),
        `${sk} (pre-Shaoxing Treaty & pre-1153 Zhongdu) must keep Qinzhou in Southern Song / Lizhou Circuit and name Beijing as Yanjing Circuit / Xijinfu`
      );
    }
    for (const [sk, northPol] of [
      ['s_nansong_a', '金'],
      ['s_nansong_b0', '金'],
      ['s_nansong_c', '金'],
      ['s_nansong_d', '大蒙古国'],
      ['s_nansong_e0', '大蒙古国'],
      ['s_nansong_e', '大蒙古国'],
      ['s_nansong_b', '大蒙古国'],
    ]) {
      assert(
        hasPolPt(sk, northPol, 105.721, 34.581) &&
          hasPolPt(sk, northPol, 106.96, 34.28) &&
          !hasPolPt(sk, '南宋', 105.721, 34.581) &&
          hasPolPt(sk, '南宋', 106.52, 33.91) &&
          hasPolPt(sk, '南宋', 105.73, 33.74) &&
          hasPolPt(sk, '南宋', 104.92, 33.4) &&
          hasPolPt(sk, '南宋', 104.04, 34.43) &&
          hasPolPt(sk, '南宋', 111.51, 32.65) &&
          hasRegPt(sk, '凤翔路', 105.721, 34.581) &&
          hasRegPt(sk, '利州路', 106.52, 33.91) &&
          hasRegPt(sk, '利州路', 105.73, 33.74) &&
          hasRegPt(sk, '利州路', 104.92, 33.4),
        `${sk} (post-1142 Treaty of Shaoxing) must place Qinzhou & Dasanguan in ${northPol} / Fengxiang Circuit and Fengzhou, Chengzhou, Jiezhou, Minzhou, & Junzhou in Southern Song / Lizhou Circuit`
      );
    }
    // 1259–1275: after Möngke's Sichuan campaign the Mongols hold Chengdu, Hanzhong and Lizhou,
    // while Southern Song keeps Diaoyu Fortress, Chongqing and Kuizhou.
    for (const [sk, northPol] of [['s_nansong_1259', '大蒙古国'], ['s_nansong_f', '元']]) {
      assert(
        hasPolPt(sk, northPol, 104.071, 30.571) &&
          hasPolPt(sk, northPol, 107.02, 33.07) &&
          hasPolPt(sk, northPol, 105.84, 32.44) &&
          hasPolPt(sk, '南宋', 106.281, 30.031) &&
          hasPolPt(sk, '南宋', 106.55, 29.56) &&
          hasPolPt(sk, '南宋', 109.47, 31.02) &&
          !hasPolPt(sk, '南宋', 104.071, 30.571),
        `${sk} (1259–1275) must place Chengdu, Hanzhong & Lizhou in ${northPol} and Diaoyu Fortress, Chongqing & Kuizhou in Southern Song`
      );
    }
    assert(hasPolPt('s_nansong_b', '南宋', 104.071, 30.571), 's_nansong_b (1253–1258) must keep Chengdu in Southern Song');
    for (const sk of ['s_nansong_e0', 's_nansong_e', 's_nansong_b', 's_nansong_1259', 's_nansong_f']) {
      assert(
        snapshots[sk].regions.some((r) => r.title === '辽东路') &&
          snapshots[sk].regions.some((r) => r.title === '燕京路') &&
          snapshots[sk].regions.some((r) => r.title === '河南路') &&
          !snapshots[sk].regions.some((r) => r.title === '上京路' || r.title === '中都路' || r.title === '南京（河南）路'),
        `${sk} (post-1234 fall of Jin) must replace Jin imperial circuits with Mongol circuits (辽东路, 燕京路, 河南路)`
      );
    }
    {
      // 1234–1247 Tibet stays independent (吐蕃诸部) until the 1247 Liangzhou Accord; 1271–1276 renames 大蒙古国 to 元.
      const tuboE0 = snapshots.s_nansong_e0.polities.find((p) => p.title === '吐蕃诸部');
      assert(
        tuboE0 &&
          tuboE0.role === 'neighbor' &&
          !tuboE0.tint &&
          pointInShape(91.111, 29.651, tuboE0.shape) &&
          !hasPolPt('s_nansong_e0', '大蒙古国', 91.111, 29.651) &&
          !snapshots.s_nansong_e0.regions.some((r) => /吐蕃|总制院|宣政院/.test(r.title)),
        's_nansong_e0 (1234–1247) must keep Tibet uncolored under 吐蕃诸部 before the 1247 Liangzhou Accord'
      );
      for (const sk of ['s_nansong_e', 's_nansong_b']) {
        assert(
          hasPolPt(sk, '大蒙古国', 91.111, 29.651) &&
            !snapshots[sk].polities.some((p) => p.title === '吐蕃诸部') &&
            snapshots[sk].regions.some((r) => r.title === '吐蕃辖地') &&
            !snapshots[sk].regions.some((r) => r.title.includes('宣政院')),
          `${sk} (1247–1271) must place Lhasa inside 大蒙古国 with neutral region 吐蕃辖地`
        );
      }
      const fYuan = snapshots.s_nansong_f.polities.find((p) => p.title === '元');
      assert(
        fYuan &&
          fYuan.role === 'rival' &&
          fYuan.tint === '#4b6587' &&
          pointInShape(116.401, 39.901, fYuan.shape) &&
          pointInShape(91.111, 29.651, fYuan.shape) &&
          !snapshots.s_nansong_f.polities.some((p) => p.title === '大蒙古国') &&
          snapshots.s_nansong_f.regions.some((r) => r.title === '总制院辖地') &&
          !snapshots.s_nansong_f.regions.some((r) => r.title.includes('宣政院')),
        's_nansong_f (1271–1276) must label the northern empire 元 (#4b6587) with 总制院辖地'
      );
      assert(
        snapshots.s_nansong_g.regions.some((r) => r.title === '总制院辖地') &&
          !snapshots.s_nansong_g.regions.some((r) => r.title.includes('宣政院')),
        's_nansong_g (1276–1279) must label Tibet 总制院辖地 prior to 1288'
      );
    }

    // 6. Liao & Jin northeastern and western frontiers beyond modern borders (Issue #167)
    for (const [sk, polName] of [
      ['s_wudai_b', '契丹'],
      ['s_wudai_b2', '契丹'],
      ['s_wudai_c', '契丹'],
      ['s_wudai_c0', '契丹'],
      ['s_wudai_c2', '契丹'],
      ['s_wudai_d', '辽'],
      ['s_wudai_e', '辽'],
      ['s_wudai_e1', '辽'],
      ['s_wudai_e2', '辽'],
    ]) {
      assert(
        hasPolPt(sk, polName, 133.5, 44.5) &&
          hasPolPt(sk, polName, 138.0, 49.5) &&
          hasPolPt(sk, polName, 110.0, 46.5),
        `${sk} must extend ${polName} east to the Sea of Japan / Lower Amur and west across the Mongolian steppe for a seamless transition into Northern Song`
      );
    }
    for (const [sk, polName, eastReg, northReg] of [
      ['s_beisong_a0', '辽', '东京道', '上京道'],
      ['s_beisong_a', '辽', '东京道', '上京道'],
      ['s_beisong_a2', '辽', '东京道', '上京道'],
      ['s_beisong_a3', '辽', '东京道', '上京道'],
      ['s_beisong_a4', '辽', '东京道', '上京道'],
      ['s_beisong_a5', '辽', '东京道', '上京道'],
      ['s_beisong_b0', '辽', '东京道', '上京道'],
      ['s_beisong_b', '辽', '东京道', '上京道'],
      ['s_beisong_b1', '辽', '东京道', '上京道'],
      ['s_beisong_b2', '辽', '东京道', '上京道'],
      ['s_beisong_c', '金', '东京道', '上京道'],
      ['s_beisong_d', '金', '东京路', '上京路'],
    ]) {
      assert(
        hasPolPt(sk, polName, 134.5, 44.8) &&
          hasPolPt(sk, polName, 135.5, 48.5) &&
          hasPolPt(sk, polName, 138.0, 49.5) &&
          !hasPolPt(sk, '蒙古诸部', 134.5, 44.8) &&
          !hasPolPt(sk, '蒙古诸部', 135.5, 48.5) &&
          hasRegPt(sk, eastReg, 134.5, 44.8) &&
          hasRegPt(sk, northReg, 135.5, 48.5),
        `${sk} must extend ${polName} (${eastReg} / ${northReg}) beyond the modern Heilongjiang–Ussuri border to the Sea of Japan and Lower Amur without overlapping 蒙古诸部`
      );
    }
    for (const sk of ['s_nansong_1127', 's_nansong_1130', 's_nansong_1134', 's_nansong_a0', 's_nansong_a', 's_nansong_b0']) {
      assert(
        hasPolPt(sk, '金', 133.5, 44.8) &&
          hasPolPt(sk, '金', 136.0, 48.8) &&
          hasPolPt(sk, '金', 139.0, 51.0) &&
          hasPolPt(sk, '金', 126.5, 54.0) &&
          hasPolPt(sk, '金', 132.0, 53.5) &&
          hasPolPt(sk, '金', 122.0, 50.5) &&
          !hasPolPt(sk, '金', 112.5, 44.5) &&
          !hasPolPt(sk, '蒙古诸部', 136.0, 48.8) &&
          !hasPolPt(sk, '大蒙古国', 136.0, 48.8) &&
          hasRegPt(sk, '上京路', 136.0, 48.8) &&
          hasRegPt(sk, '上京路', 126.5, 54.0) &&
          hasRegPt(sk, '上京路', 122.0, 50.5) &&
          hasPrefPt(sk, '蒲与路', 126.5, 54.0) &&
          hasPrefPt(sk, '胡里改路', 136.0, 48.8) &&
          hasPrefPt(sk, '恤品路', 133.5, 44.8),
        `${sk} must extend Jin (上京路, 蒲与路, 胡里改路, 恤品路) across the Amur and Ussuri rivers and follow the historical Jin Frontier Trench in the west rather than modern borders`
      );
    }

    // CUJ 37: Warring States (Zizhi Tongjian) territorial & settlement alignment across all 17 snapshots
    for (const sk of ['s_zhanguo_a', 's_zhanguo_a1', 's_zhanguo_a2']) {
      assert(
        hasPolPt(sk, '蜀', 104.071, 30.571) &&
          hasPolPt(sk, '蜀', 105.84, 32.44) &&
          hasPolPt(sk, '巴', 106.551, 29.561) &&
          hasPolPt(sk, '巴', 105.97, 31.58) &&
          hasPolPt(sk, '蜀', 107.021, 33.071) &&
          hasPolPt(sk, '楚', 109.03, 32.69) &&
          hasPolPt(sk, '楚', 110.23, 32.22) &&
          hasPolPt(sk, '巴', 106.83, 32.35) &&
          !hasPolPt(sk, '楚', 105.84, 32.44),
        `${sk} must split 蜀 (Chengdu, Jiameng, Nanzheng) and 巴 (Jiangzhou, Langzhong, south of the Micang range) and keep 楚's Hanzhong commandery (西城, 上庸) on the lower Han`
      );
      // 南郑: 秦 walled it in 451 BCE, it revolted in 441, 秦 and 蜀 fought over it in 387 (史记·秦本纪 /
      // 六国年表), and 华阳国志 has 蜀 holding 褒汉 under 周显王 (368-321). 楚's 汉中 is the lower Han
      // valley, lost at 丹阳 in 312 BCE.
      // The 巴|蜀 border follows the Fu–Jialing divide: 蜀's Jinniu road (梓潼) and 僰道 stay in 蜀; 遂宁 and 泸州 are 巴.
      assert(
        hasPolPt(sk, '蜀', 105.17, 31.64) &&
          hasPolPt(sk, '蜀', 104.63, 28.77) &&
          hasPolPt(sk, '巴', 105.57, 30.5) &&
          hasPolPt(sk, '巴', 105.44, 28.87),
        `${sk}: Zitong and Bodao must be 蜀; Suining and Luzhou must be 巴`
      );
    }
    assert(
      hasPolPt('s_zhanguo_a', '郑', 113.741, 34.401) &&
        hasPolPt('s_zhanguo_a', '韩', 113.471, 34.211) &&
        !hasPolPt('s_zhanguo_a', '韩', 113.741, 34.401) &&
        !snapshots.s_zhanguo_a1.polities.some((p) => p.title === '郑') &&
        hasPolPt('s_zhanguo_a1', '韩', 113.741, 34.401) &&
        hasPolPt('s_zhanguo_a1', '韩', 113.471, 34.211),
      'Xinzheng ([113.741, 34.401]) must belong to State of Zheng (郑) in s_zhanguo_a (-403..-376 BCE) while Yangzhai stays in 韩, then transfer to 韩 in s_zhanguo_a1 (-375..-331 BCE)'
    );
    {
      const zgDynReg = dynasties.find((d) => d.key === 'zhanguo');
      assert.strictEqual(ctrl._resolveSnapKey(zgDynReg, -403), 's_zhanguo_a', 'zhanguo at -403 BCE must resolve to s_zhanguo_a');
      assert.strictEqual(ctrl._resolveSnapKey(zgDynReg, -375), 's_zhanguo_a1', 'zhanguo at -375 BCE must resolve to s_zhanguo_a1');
      const zhengPol403 = ctrl._resolvePolity('郑', -403);
      assert(zhengPol403 && zhengPol403.key === 'zheng_state', '郑 at -403 BCE must resolve to zheng_state profile');
    }
    assert(
      hasPolPt('s_zhanguo_a', '魏', 110.44, 35.48) &&
        hasPolPt('s_zhanguo_a', '秦', 110.92, 34.63) &&
        hasPolPt('s_zhanguo_a1', '魏', 110.44, 35.48) &&
        hasPolPt('s_zhanguo_a1', '秦', 110.92, 34.63) &&
        hasPolPt('s_zhanguo_a2', '秦', 110.44, 35.48) &&
        hasPolPt('s_zhanguo_a2', '秦', 110.92, 34.63),
      'Shaoliang (Hexi Commandery) must belong to 魏 in s_zhanguo_a & s_zhanguo_a1 (-403..-331 BCE) and transfer to 秦 in s_zhanguo_a2 (-330 BCE), while Hangu Pass ([110.92, 34.63]) is held by 秦 as its eastern gate from s_zhanguo_a onward'
    );
    for (const sk of ['s_zhanguo_a', 's_zhanguo_a1', 's_zhanguo_a2', 's_zhanguo_b0', 's_zhanguo_b1', 's_zhanguo_b', 's_zhanguo_b2a']) {
      assert(
        hasPolPt(sk, '宋', 115.65, 34.42) &&
          hasPolPt(sk, '宋', 115.57, 35.07) &&
          hasPolPt(sk, '宋', 117.18, 34.26),
        `${sk} (-403..-287 BCE) must include State of Song (宋) covering Shangqiu, Dingtao, and Pengcheng`
      );
    }
    for (const sk of ['s_zhanguo_b2', 's_zhanguo_c', 's_zhanguo_c2', 's_zhanguo_d', 's_zhanguo_e1', 's_zhanguo_e2', 's_zhanguo_e3']) {
      assert(
        hasPolPt(sk, '魏', 114.351, 34.791) &&
          hasPolPt(sk, '魏', 115.65, 34.42) &&
          hasPolPt(sk, '楚', 117.18, 34.26) &&
          hasPolPt(sk, '楚', 114.881, 33.781) &&
          !hasPolPt(sk, '秦', 114.881, 33.781),
        `${sk} (post-286 BCE Song partition) must place Daliang & Shangqiu in 魏 and Pengcheng & Chenying in 楚`
      );
    }
    assert(
      hasPolPt('s_zhanguo_e4', '秦', 114.351, 34.791) &&
        hasPolPt('s_zhanguo_e4', '秦', 115.65, 34.42) &&
        hasPolPt('s_zhanguo_e4', '楚', 114.881, 33.781) &&
        hasPolPt('s_zhanguo_e4', '楚', 117.18, 34.26) &&
        !hasPolPt('s_zhanguo_e4', '秦', 114.881, 33.781),
      's_zhanguo_e4 (-225 BCE fall of Wei) must transfer Daliang & Shangqiu to 秦 while keeping Chenying & Pengcheng in 楚'
    );
    assert(hasPolPt('s_zhanguo_a', '越', 119.98, 35.65), 's_zhanguo_a must include Langya ([119.98, 35.65]) inside 越');
    assert(hasPolPt('s_zhanguo_a1', '越', 119.98, 35.65), 's_zhanguo_a1 must include Langya ([119.98, 35.65]) inside 越');
    for (const sk of [
      's_zhanguo_a2',
      's_zhanguo_b0',
      's_zhanguo_b1',
      's_zhanguo_b',
      's_zhanguo_b2a',
      's_zhanguo_b2',
      's_zhanguo_c',
      's_zhanguo_c2',
      's_zhanguo_c3',
      's_zhanguo_d',
      's_zhanguo_e1',
      's_zhanguo_e2',
      's_zhanguo_e3',
      's_zhanguo_e4',
      's_zhanguo_e5',
      's_zhanguo_e6',
    ]) {
      assert(
        hasPolPt(sk, '齐', 119.98, 35.65) && !hasPolPt(sk, '楚', 119.98, 35.65),
        `${sk} (-330..-222 BCE) must place Langya ([119.98, 35.65]) inside 齐 rather than 楚`
      );
    }
    for (const sk of ['s_zhanguo_b', 's_zhanguo_b2a', 's_zhanguo_b2', 's_zhanguo_c', 's_zhanguo_c2', 's_zhanguo_c3', 's_zhanguo_d', 's_zhanguo_e1']) {
      assert(
        hasPolPt(sk, '赵', 111.201, 40.251) && hasPolPt(sk, '赵', 114.551, 40.151),
        `${sk} (-300..-229 BCE) must include both Yunzhong and Dai inside 赵`
      );
    }
    for (const sk of ['s_zhanguo_e2', 's_zhanguo_e3', 's_zhanguo_e4', 's_zhanguo_e5']) {
      assert(
        hasPolPt(sk, '代', 111.201, 40.251) &&
          hasPolPt(sk, '代', 114.551, 40.151) &&
          !hasPolPt(sk, '秦', 111.201, 40.251),
        `${sk} (-228..-223 BCE) must keep both Yunzhong and Dai ([114.551, 40.151]) in 代 along the Yinshan corridor`
      );
    }
    assert(
      hasPolPt('s_zhanguo_e5', '秦', 116.78, 32.58) &&
        hasPolPt('s_zhanguo_e5', '燕', 123.17, 41.27) &&
        hasPolPt('s_zhanguo_e5', '代', 114.551, 40.151) &&
        !snapshots.s_zhanguo_e5.polities.some((p) => p.title === '楚'),
      's_zhanguo_e5 (-223 BCE fall of Chu) must annex Chu into 秦 while keeping 燕 and 代 intact'
    );
    assert(
      hasPolPt('s_zhanguo_e6', '秦', 116.78, 32.58) &&
        hasPolPt('s_zhanguo_e6', '秦', 111.201, 40.251) &&
        hasPolPt('s_zhanguo_e6', '秦', 114.551, 40.151) &&
        hasPolPt('s_zhanguo_e6', '秦', 123.17, 41.27) &&
        !snapshots.s_zhanguo_e6.polities.some((p) => ['楚', '代', '燕'].includes(p.title)),
      's_zhanguo_e6 (-222 BCE fall of Yan & Dai) must absorb 燕 and 代 (including Yunzhong) into 秦'
    );
    for (const sk of ['s_qin_a', 's_qin_b', 's_qin', 's_xihan_a', 's_xihan_a2', 's_xihan_b1', 's_xihan_b2', 's_xihan_b3a', 's_xihan_b3b', 's_xihan_b3', 's_xihan_b', 's_xihan_c', 's_xihan_d']) {
      const mainPol = snapshots[sk].polities[0];
      const mainRing = mainPol.shape.type === 'Polygon' ? mainPol.shape.coordinates[0] : mainPol.shape.coordinates[0][0];
      assert(
        mainRing.length >= 1200,
        `${sk} main polity (${mainPol.title}) must use high-resolution outer border aligned with commanderies/provinces (>=1200 vertices, got ${mainRing.length})`
      );
    }
    // Han-to-Tang northern/central Vietnam borders: align Truong Son west edge (no Laos spill) & historical southern limits
    for (const [sk, pol] of [['s_xihan_b', '汉'], ['s_xihan_c', '汉'], ['s_donghan', '东汉'], ['s_donghan_123', '东汉']]) {
      assert(
        hasPolPt(sk, pol, 105.85, 21.03) &&
          hasPolPt(sk, pol, 107.2, 16.8) &&
          hasPolPt(sk, pol, 107.59, 16.46) &&
          hasPolPt(sk, pol, 108.33, 15.88) &&
          !hasPolPt(sk, pol, 104.05, 20.41) &&
          !hasPolPt(sk, pol, 104.7, 18.5),
        `${sk} (${pol}) must include Rinan Commandery to Xianglin (~15.6N) without spilling into Laos (Sam Neua / Bolikhamsai)`
      );
    }
    for (const [sk, pol] of [['s_donghan_d1', '士燮'], ['s_sanguo_a', '吴'], ['s_xijin', '晋']]) {
      assert(
        hasPolPt(sk, pol, 105.85, 21.03) &&
          hasPolPt(sk, pol, 105.69, 18.67) &&
          !hasPolPt(sk, pol, 107.59, 16.46) &&
          !hasPolPt(sk, pol, 104.05, 20.41) &&
          !hasPolPt(sk, pol, 104.7, 18.5),
        `${sk} (${pol}) post-Linyi border must stop north of Hue (~17.5N) and stay east of Laos`
      );
    }
    for (const [sk, pol] of [['s_sui', '隋'], ['s_sui_c', '隋']]) {
      assert(
        hasPolPt(sk, pol, 105.85, 21.03) &&
          hasPolPt(sk, pol, 107.59, 16.46) &&
          !hasPolPt(sk, pol, 108.33, 15.88) &&
          !hasPolPt(sk, pol, 104.05, 20.41) &&
          !hasPolPt(sk, pol, 105.5, 17.4),
        `${sk} (${pol}) Daye Linyi campaign must follow coastal Vietnam to Hue (~16.2N) without spilling into Laos`
      );
    }
    for (const [sk, pol] of [
      ['s_dongjin_a', '东晋'],
      ['s_nanbei_c', '梁'],
      ['s_sui_d', '隋'],
      ['s_tang_a1', '唐'],
      ['s_tang_a5', '唐'],
      ['s_tang_b1', '唐'],
      ['s_tang_c', '唐'],
      ['s_tang_d2', '静海军'],
    ]) {
      assert(
        hasPolPt(sk, pol, 105.85, 21.03) &&
          hasPolPt(sk, pol, 105.69, 18.67) &&
          hasPolPt(sk, pol, 105.9, 18.34) &&
          !hasPolPt(sk, pol, 106.62, 17.47) &&
          !hasPolPt(sk, pol, 107.18, 16.75) &&
          !hasPolPt(sk, pol, 104.7, 18.5) &&
          !hasPolPt(sk, pol, 105.5, 17.4),
        `${sk} (${pol}) must stop at Hoanh Son (~18.0N) without covering Dong Hoi/Quang Tri or spilling into Laos`
      );
    }
    // Eastern Jin / Sixteen Kingdoms border fixes: Yalu/Goguryeo, Sichuan-Guizhou, Hanshui-Dabie, Shazhou west
    for (const [sk, nePol] of [
      ['s_dongjin_317', '慕容鲜卑'],
      ['s_dongjin_a', '前燕'],
      ['s_dongjin_b', '前燕'],
      ['s_dongjin_373', '前秦'],
      ['s_dongjin_c', '前秦'],
      ['s_dongjin_384', '后燕'],
      ['s_dongjin_404', '后燕'],
      ['s_dongjin_410', '北燕'],
    ]) {
      assert(
        !hasPolPt(sk, nePol, 125.75, 39.03) &&
          !hasPolPt(sk, nePol, 126.18, 41.12) &&
          hasPolPt(sk, '高句丽', 125.75, 39.03) &&
          hasPolPt(sk, '高句丽', 126.18, 41.12),
        `${sk}: Pyongyang ([125.75, 39.03]) and Guoneicheng ([126.18, 41.12]) must belong to 高句丽, not ${nePol}`
      );
    }
    for (const sk of ['s_dongjin_373', 's_dongjin_c']) {
      assert(
        hasPolPt(sk, '前秦', 104.07, 30.57) &&
          hasPolPt(sk, '前秦', 104.64, 28.75) &&
          hasPolPt(sk, '前秦', 106.55, 29.56) &&
          hasPolPt(sk, '前秦', 112.53, 33.0) &&
          hasPolPt(sk, '东晋', 106.93, 27.72) &&
          hasPolPt(sk, '东晋', 112.14, 32.04) &&
          hasPolPt(sk, '东晋', 114.07, 32.13) &&
          hasPolPt(sk, '东晋', 116.78, 32.58),
        `${sk}: Sichuan-Guizhou & Hanshui-Dabie frontier must keep Chengdu/Yibin/Chongqing/Nanyang in 前秦 and Zunyi/Xiangyang/Xinyang/Shouyang in 东晋`
      );
    }
    assert(
      hasPolPt('s_dongjin_c', '前秦', 94.66, 40.14) &&
        hasPolPt('s_dongjin_c', '前秦', 93.86, 40.35) &&
        !hasPolPt('s_dongjin_c', '前秦', 91.8, 39.8),
      's_dongjin_c: 前秦 Shazhou western edge must include Dunhuang/Yumenguan without the 91.6E vertical block'
    );
    }
  }

  // Batch 1 regressions: BCE-to-CE caption strip, Western Han year-8 era, and PRC 2026 upper bound
  {
    const stripped = ctrl._stripLegendCaptionYear('前 60 — 公元 8 · 设西域都护府：西域三十六国正式纳入版图');
    assert.strictEqual(
      stripped,
      '设西域都护府：西域三十六国正式纳入版图',
      `BCE-to-CE legend caption must strip both endpoints cleanly, got: ${stripped}`
    );
    const xihanDyn = dynasties.find((d) => d.key === 'xihan');
    const yr8Span = ctrl._resolveEraSpan(8, xihanDyn);
    assert(
      yr8Span && yr8Span[1] === '西汉居摄',
      `Year 8 CE in Western Han must resolve to 西汉居摄 (not 初始), got: ${JSON.stringify(yr8Span)}`
    );
    const prcDyn = dynasties.find((d) => d.key === 'prc');
    assert.strictEqual(prcDyn && prcDyn.toYear, 2026, 'PRC toYear must be 2026 to match inp-year and SEO bounds');
    assert.strictEqual(ctrl.maxYear, 2026, 'Controller maxYear must be 2026');
    const inpYear = ctrl._id('inp-year');
    if (inpYear && typeof inpYear.getAttribute === 'function') {
      ctrl._applyLocale();
      assert.strictEqual(inpYear.getAttribute('max'), String(ctrl.maxYear), 'inp-year max must sync with ctrl.maxYear');
    }
  }

  // Batch 2 regressions: settlement appear/eraNames calibration & anachronistic neighbor/lease labels
  {
    const findSt = (dk, ancient) => (dynasties.find((d) => d.key === dk).settlements || []).find((s) => s.ancient === ancient);
    assert.strictEqual(findSt('xihan', '临羌').appear, -61, 'xihan 临羌 must appear in -61 BCE');
    assert.strictEqual(ctrl._settlementAncient(findSt('sui', '东都洛阳'), 581), '洛阳');
    assert.strictEqual(ctrl._settlementAncient(findSt('sui', '江都'), 581), '广陵');
    assert.strictEqual(ctrl._settlementAncient(findSt('sui', '涿郡'), 581), '幽州');
    assert.strictEqual(ctrl._settlementAncient(findSt('tang', '北都太原'), 618), '太原');
    assert.strictEqual(ctrl._settlementAncient(findSt('tang', '安北都护府'), 650), '燕然都护府');
    assert.strictEqual(ctrl._settlementAncient(findSt('tang', '安北都护府'), 665), '瀚海都护府');
    assert.strictEqual(ctrl._settlementAncient(findSt('tang', '单于大都护府'), 657), '单于都护府');
    assert.strictEqual(ctrl._settlementAncient(findSt('tang', '单于大都护府'), 663), '云中都护府');
    assert.strictEqual(ctrl._settlementAncient(findSt('ming', '顺天府'), 1368), '北平府');
    assert.strictEqual(findSt('ming', '嘉峪关').appear, 1372);
    assert.strictEqual(findSt('ming', '山海关').appear, 1381);
    assert.strictEqual(findSt('ming', '土木堡').appear, 1449);
    assert.strictEqual(findSt('ming', '贵阳府').appear, 1413);
    assert.strictEqual(ctrl._settlementAncient(findSt('ming', '贵阳府'), 1450), '贵州');

    const titlesOf = (sk) => new Set((snapshots[sk].polities || []).map((p) => p.title));
    assert(titlesOf('s_zhanguo_a').has('阿拉伯诸部') && titlesOf('s_qin').has('阿拉伯诸部'));
    for (const sk of Object.keys(snapshots)) {
      assert(!titlesOf(sk).has('大食诸部'), `${sk} must not use anachronistic 大食诸部`);
    }
    assert(titlesOf('s_tang_0').has('东印度诸邦') && !titlesOf('s_tang_0').has('波罗王朝'));
    assert(titlesOf('s_tang_a5').has('波罗王朝'));
    assert(titlesOf('s_nanbei_0').has('犍陀罗诸邦') && titlesOf('s_nanbei_0').has('笈多帝国'));
    assert(titlesOf('s_nanbei_d1').has('北印度诸邦') && !titlesOf('s_nanbei_d1').has('笈多帝国'));
    assert(!titlesOf('s_sui_c').has('扶南') && !titlesOf('s_sui_d').has('扶南'));
    assert(titlesOf('s_qing_f0').has('交趾支那（法属）') && titlesOf('s_qing_1876').has('交趾支那（法属）'));
    assert(titlesOf('s_qing_f').has('法属印度支那'));
    assert(titlesOf('s_qing_g').has('旅大（俄租 · 1905日占）') && !titlesOf('s_qing_g').has('旅大（俄租）'));
  }

  // PR-3A regression: Northern Song 清源军 (960-977) retracted to Quanzhou-Zhangzhou western border
  {
    const hasPol = (sk, title, lng, lat) => {
      const p = (snapshots[sk].polities || []).find((x) => x.title === title);
      return Boolean(p && pointInShape(lng, lat, p.shape));
    };
    for (const [sk, westOwner] of [
      ['s_beisong_a0', '南唐'],
      ['s_beisong_a', '南唐'],
      ['s_beisong_a2', '南唐'],
      ['s_beisong_a3', '南唐'],
      ['s_beisong_a4', '宋'],
    ]) {
      for (const [label, lng, lat] of [
        ['寻乌东', 115.95, 25.15],
        ['武平', 116.1, 25.1],
        ['上杭', 116.42, 25.05],
        ['永定', 116.73, 24.72],
      ]) {
        assert(
          hasPol(sk, westOwner, lng, lat) && !hasPol(sk, '清源军', lng, lat),
          `${sk}: ${label} ([${lng}, ${lat}]) must belong to ${westOwner}, not 清源军`
        );
      }
      for (const [label, lng, lat] of [
        ['龙岩', 117.03, 25.09],
        ['漳州', 117.65, 24.51],
        ['泉州', 118.67, 24.87],
      ]) {
        assert(
          hasPol(sk, '清源军', lng, lat),
          `${sk}: ${label} ([${lng}, ${lat}]) must remain inside 清源军`
        );
      }
    }
  }

  // Batch 1 regression: Warring States-Qing chronology & copy errata
  {
    const dynOf = (key) => dynasties.find((d) => d.key === key);
    const msOf = (dKey, year) => dynOf(dKey).milestones.find((m) => m.year === year);

    const zgSeat = dynOf('zhanguo').seat;
    assert(!zgSeat.startsWith('咸阳'), `zhanguo.seat must not start with 咸阳: ${zgSeat}`);
    for (const cap of ['雍城', '栎阳', '咸阳', '洛阳']) {
      assert(zgSeat.includes(cap), `zhanguo.seat must include ${cap}: ${zgSeat}`);
    }

    assert(msOf('xihan', -195).headline.includes('前196'));
    assert(!msOf('xihan', -91).headline.includes('太史令'));
    assert(msOf('donghan', 211).headline.includes('平定关中') && msOf('donghan', 211).headline.includes('214'));
    assert(!msOf('sanguo', 255).headline.includes('司马懿卒后'));
    assert(msOf('dongjin', 395).headline.includes('397'));
    assert(msOf('dongjin', 399).headline.includes('天师道'));
    assert(msOf('dongjin', 404).headline.startsWith('刘裕京口起兵讨平篡晋'));
    assert(!msOf('nansong', 1275).headline.includes('南返冬都'));
    assert(msOf('qing', 1669).headline.includes('1661'));
    assert(loreData.PLACE_LANDMARK_EVENTS.find((e) => e.id === 'qing:1750').zh.includes('次年'));
    assert(loreData.PLACE_LANDMARK_EVENTS.find((e) => e.id === 'qing:1787').zh.includes('次年'));
    assert(msOf('qing', 1792).headline.includes('次年'));
    assert(msOf('qing', 1876).headline.includes('1877—1878'));

    assert(
      snapshots.s_donghan_b0.caption.includes('（40）'),
      `s_donghan_b0 caption must note (40) for Lu Fang: ${snapshots.s_donghan_b0.caption}`
    );
    assert(
      snapshots.s_donghan_e1.caption.includes('平定关中') && !snapshots.s_donghan_e1.caption.includes('平定关陇'),
      `s_donghan_e1 caption must say 平定关中: ${snapshots.s_donghan_e1.caption}`
    );
  }

  // Batch 2A regression: Warring States-Tang anachronistic labels & capital stars
  {
    const polTitles = (sk) => new Set((snapshots[sk].polities || []).map((p) => p.title));
    const regTitles = (sk) => new Set((snapshots[sk].regions || []).map((r) => r.title));
    const findSt = (dk, ancient) => (dynasties.find((d) => d.key === dk).settlements || []).find((s) => s.ancient === ancient);

    // Warring States & Qin
    assert(!regTitles('s_zhanguo_a').has('上郡') && regTitles('s_zhanguo_a2').has('上郡'));
    assert(!polTitles('s_zhanguo_a').has('南越') && polTitles('s_zhanguo_a').has('岭南百越'));
    assert(!polTitles('s_zhanguo_a').has('闽越') && polTitles('s_zhanguo_a').has('闽越诸部'));
    for (const cmd of ['会稽郡', '鄣郡', '东海郡', '泗水郡']) {
      assert(!regTitles('s_zhanguo_e5').has(cmd), `s_zhanguo_e5 must not have ${cmd}`);
    }
    assert(polTitles('s_qin_d').has('南海（赵佗）') && !polTitles('s_qin_d').has('南越'));
    assert(polTitles('s_qin_chuhan').has('南越'));

    // Western & Eastern Han
    assert.strictEqual((snapshots.s_xihan_a.regions || []).length, 0);
    assert(polTitles('s_xihan_a').has('古朝鲜（前194卫氏）') && !polTitles('s_xihan_a').has('卫氏朝鲜'));
    assert(regTitles('s_xihan_b').has('交趾刺史部') && !regTitles('s_xihan_b').has('交州'));
    assert(regTitles('s_donghan').has('交趾刺史部') && regTitles('s_donghan_d').has('交州'));

    // Three Kingdoms, Western & Eastern Jin, Northern & Southern Dynasties
    assert(!regTitles('s_sanguo_b').has('广州') && regTitles('s_sanguo_c').has('广州'));
    assert(!regTitles('s_sanguo_c').has('宁州') && regTitles('s_sanguo_c').has('南中'));
    assert(!regTitles('s_xijin_a').has('江州') && !regTitles('s_xijin_a').has('湘州'));
    assert(regTitles('s_xijin').has('江州') && !regTitles('s_xijin').has('湘州'));
    assert.strictEqual(findSt('dongjin', '统万城').appear, 413);
    assert.strictEqual(JSON.stringify(findSt('nanbei', '邺').capitalPeriods), JSON.stringify([[534, 576]]));
    assert.strictEqual(JSON.stringify(findSt('nanbei', '晋阳').capitalPeriods), JSON.stringify([[534, 576]]));
    assert.strictEqual(findSt('nanbei', '伏俟城').appear, 540);
    assert(findSt('dongjin', '仇池') && findSt('nanbei', '仇池'));

    // Sui & Tang
    assert(regTitles('s_sui_a').has('关中诸州') && !regTitles('s_sui_a').has('雍州诸郡'));
    assert.strictEqual((snapshots.s_tang_0.regions || []).length, 0);
    assert(polTitles('s_tang_a2').has('漠北铁勒（647置燕然）'));
    assert(polTitles('s_tang_a3').has('燕然都护府'));
    assert(polTitles('s_tang_a3b').has('瀚海都护府'));
    assert(polTitles('s_tang_a4').has('瀚海·安北都护府（669）'));
    assert(!snapshots.s_tang_a4.caption.includes('六大都护府'));
    assert(ctrl._isSettlementCapital(findSt('tang', '益州'), 881));
    assert(polTitles('s_tang_d1').has('河西回鹘部') && polTitles('s_tang_d2').has('甘州回鹘'));
    assert.strictEqual(ctrl._polityProfileFor('西凉（400立）', 399)?.key, 'xiliang_li');
    assert.strictEqual(ctrl._polityProfileFor('漠北铁勒（647置燕然）', 640)?.key, 'anbei_duhufu');
    assert.strictEqual(ctrl._polityProfileFor('河西回鹘部', 881)?.key, 'ganzhou_uyghur');

    // Five Dynasties – Qing anachronistic label calibration (Batch 2B, zero date parens)
    assert(regTitles('s_wudai_a').has('幽燕') && !regTitles('s_wudai_a').has('燕云十六州'));
    for (const r of ['河南', '关西', '河东', '河北']) {
      assert(regTitles('s_wudai_a').has(r) && !regTitles('s_wudai_a').has(r + '道'));
    }
    assert(polTitles('s_wudai_a').has('清海军') && polTitles('s_wudai_b1').has('南汉'));
    assert.strictEqual(ctrl._settlementAncient(findSt('wudai', '东京开封府'), 915), '东都开封府');
    assert.strictEqual(ctrl._settlementAncient(findSt('wudai', '东京开封府'), 923), '汴州');
    assert.strictEqual(ctrl._settlementAncient(findSt('wudai', '东京开封府'), 945), '东京开封府');
    assert(polTitles('s_beisong_d').has('耶律大石') && polTitles('s_nansong_1127').has('耶律大石'));
    assert(polTitles('s_nansong_1130').has('西辽') && polTitles('s_nansong_1134').has('西辽'));
    assert(regTitles('s_nansong_a').has('燕京·中都路') && polTitles('s_nansong_a').has('日本'));
    assert.strictEqual(findSt('nansong', '钓鱼城').appear, 1243);
    assert.strictEqual(findSt('nansong', '崖山').appear, 1278);
    assert.strictEqual(findSt('nansong', '哈拉和林').appear, 1220);
    assert(!ctrl.formatEraLabel(1206, dynasties.find((d) => d.key === 'yuan')).includes('元太祖'));
    for (const sk of ['s_nansong_g', 's_yuan_a']) {
      for (const r of ['岭北行省', '辽阳行省', '四川行省', '甘肃行省', '河南江北行省']) {
        assert(!regTitles(sk).has(r), `${sk} must not show anachronistic ${r}`);
      }
    }
    assert(polTitles('s_yuan_c').has('东吴（张士诚）'));
    assert(regTitles('s_ming_0a').has('北平') && regTitles('s_ming_0a').has('直隶'));
    assert(!regTitles('s_ming_0a').has('北直隶') && !regTitles('s_ming_0a').has('南直隶'));
    assert(regTitles('s_ming_a').has('北京') && regTitles('s_ming_1409').has('北京'));
    assert(regTitles('s_ming_0c').has('贵州宣慰司') && regTitles('s_ming_a0').has('贵州都司') && regTitles('s_ming_1409').has('贵州'));
    assert(polTitles('s_ming_c2').has('李自成'));
    const mingDyn2b = dynasties.find((d) => d.key === 'ming');
    assert(mingDyn2b.seat.includes('应天府') && mingDyn2b.seat.includes('顺天府'));
    const wallMing = (sandbox.window.CORRIDOR_DATA || []).find((w) => w.key === 'wall_ming');
    assert(wallMing && wallMing.span[0] === 1449, 'wall_ming must begin in 1449');
    for (const r of ['江南东', '江南西', '湖广北', '湖广南', '陇右', '宁古塔', '索伦部']) {
      assert(regTitles('s_qing_a00').has(r), `s_qing_a00 must show ${r}`);
    }
    assert(regTitles('s_qing_b1').has('黑龙江') && regTitles('s_qing_d').has('吉林'));
    assert.strictEqual(findSt('qing', '台湾府').appear, 1684);
    assert(polTitles('s_qing_c').has('西藏') && polTitles('s_qing_1755').has('西藏（驻藏大臣）'));
    assert.strictEqual(findSt('qing', '山南').appear, 1727);
    assert(polTitles('s_qing_f0').has('日本') && polTitles('s_qing_1876').has('日本帝国'));
    assert(polTitles('s_qing_g').has('大韩帝国'));
    assert.strictEqual(ctrl._polityProfileFor('清海军', 907)?.key, 'nanhan');
    assert.strictEqual(ctrl._polityProfileFor('张士诚', 1351)?.key, 'zhangshicheng_zhou');
    assert.strictEqual(ctrl._polityProfileFor('东吴（张士诚）', 1363)?.key, 'zhangshicheng_zhou');
    assert.strictEqual(ctrl._polityProfileFor('天完 · 陈汉', 1356)?.key, 'chenhan');
    assert.strictEqual(ctrl._polityProfileFor('朱元璋', 1356)?.key, 'zhuyuanzhang_wu');
    assert.strictEqual(ctrl._polityProfileFor('明玉珍', 1356)?.key, 'mingxia');
    assert.strictEqual(ctrl._polityProfileFor('李自成', 1643)?.key, 'dashun');

    // Batch 3A: High-ROI long-span polygon calibrations (123–189 CE, 352–370 CE, 121–111 BCE)
    const ptInPol = (sk, title, lng, lat) => {
      const p = (snapshots[sk].polities || []).find((x) => x.title === title);
      return Boolean(p && pointInShape(lng, lat, p.shape));
    };
    assert(
      ptInPol('s_donghan_123', '西域长史府', 89.53, 42.85) &&
        ptInPol('s_donghan_123', '西域长史府', 93.51, 42.83) &&
        ptInPol('s_donghan_123', '西域长史府', 88.17, 39.02) &&
        !ptInPol('s_donghan_123', '西域长史府', 82.96, 41.72) &&
        !ptInPol('s_donghan_123', '西域长史府', 75.99, 39.47) &&
        !ptInPol('s_donghan_123', '西域长史府', 79.92, 37.11) &&
        ptInPol('s_donghan_123', '西域诸国', 82.96, 41.72) &&
        ptInPol('s_donghan_123', '西域诸国', 75.99, 39.47) &&
        ptInPol('s_donghan_123', '西域诸国', 79.92, 37.11),
      's_donghan_123 must limit 西域长史府 to eastern Xinjiang (Turpan/Hami/Loulan) and assign western Tarim to 西域诸国'
    );
    assert(
      ptInPol('s_dongjin_b', '东晋', 112.45, 34.62) &&
        !ptInPol('s_dongjin_b', '前燕', 112.45, 34.62) &&
        ptInPol('s_dongjin_b', '前燕', 114.48, 36.25) &&
        ptInPol('s_dongjin_b', '前燕', 113.85, 34.04) &&
        ptInPol('s_dongjin_b', '前秦', 111.17, 34.78),
      's_dongjin_b must place Luoyang in 东晋 while keeping Ye/Xuchang in 前燕 and Hongnong in 前秦'
    );
    assert(
      ptInPol('s_xihan_b2', '汉', 102.64, 37.93) &&
        ptInPol('s_xihan_b2', '汉', 100.45, 38.93) &&
        ptInPol('s_xihan_b2', '汉', 98.51, 39.74) &&
        !ptInPol('s_xihan_b2', '汉', 94.661, 40.141) &&
        !ptInPol('s_xihan_b2', '汉', 93.86, 40.35),
      's_xihan_b2 must hold Wuwei/Zhangye/Jiuquan while keeping Dunhuang and Yumen Pass outside 汉 until 111 BCE'
    );
    const xihanB2Prefs = new Set((snapshots.s_xihan_b2.prefectures || []).map((p) => p.title));
    assert(
      xihanB2Prefs.has('武威郡') &&
        xihanB2Prefs.has('酒泉郡') &&
        !xihanB2Prefs.has('张掖郡') &&
        !xihanB2Prefs.has('敦煌郡') &&
        !xihanB2Prefs.has('合浦郡') &&
        !xihanB2Prefs.has('珠崖郡') &&
        !xihanB2Prefs.has('儋耳郡'),
      's_xihan_b2 must include Wuwei/Jiuquan commanderies and exclude 111/110 BCE commanderies'
    );
    const wallHanHexi = (sandbox.window.CORRIDOR_DATA || []).find((w) => w.key === 'wall_han_hexi');
    assert(
      wallHanHexi && wallHanHexi.span[0] === -111,
      'wall_han_hexi must start in 111 BCE so it does not protrude west into Xiongnu territory in 121 BCE'
    );
    assert(
      ptInPol('s_nansong_c', '金', 117.0, 36.65) &&
        !ptInPol('s_nansong_c', '大蒙古国', 117.0, 36.65) &&
        ptInPol('s_nansong_c', '金', 118.48, 36.68) &&
        ptInPol('s_nansong_c', '金', 117.12, 36.19) &&
        ptInPol('s_nansong_c', '金', 116.59, 35.41) &&
        ptInPol('s_nansong_c', '金', 120.75, 37.81) &&
        ptInPol('s_nansong_c', '大蒙古国', 116.86, 38.3) &&
        ptInPol('s_nansong_c', '大蒙古国', 114.57, 38.14) &&
        ptInPol('s_nansong_c', '大蒙古国', 112.55, 37.87) &&
        ptInPol('s_nansong_c', '大蒙古国', 116.401, 39.901),
      's_nansong_c (1215–1227) must keep Shandong inside Jin while Hebei/Shanxi/Zhongdu remain Mongol'
    );
    assert(
      ptInPol('s_qing_a0', '南明', 104.07, 30.57) &&
        !ptInPol('s_qing_a0', '清', 104.07, 30.57) &&
        ptInPol('s_qing_a0', '南明', 106.55, 29.56) &&
        ptInPol('s_qing_a0', '南明', 105.44, 28.87) &&
        ptInPol('s_qing_a0', '南明', 104.64, 28.75) &&
        ptInPol('s_qing_a0', '清', 107.03, 33.07) &&
        ptInPol('s_qing_a0', '清', 105.84, 32.44) &&
        ptInPol('s_qing_a0', '清', 105.97, 31.56) &&
        ptInPol('s_qing_a0', '清', 118.8, 32.06) &&
        ptInPol('s_qing_a0', '清', 119.3, 26.08),
      's_qing_a0 (1645–1652) must place Chengdu/Chongqing/Luzhou/Yibin in 南明 while keeping Hanzhong/Guangyuan/Baoning/Nanjing/Fuzhou in 清'
    );
    const kuchaDonghan = (dynasties.find((d) => d.key === 'donghan')?.settlements || []).find((s) => s.ancient === '龟兹');
    // Guard against verbose 3-4 line legend captions across all snapshots (ZH <= 40.0w, EN <= 120 chars after year prefix)
    const stripCapYear = (raw) =>
      String(raw || '')
        .trim()
        .replace(
          /^(?:(?:c\.\s*)?(?:(?:公元前|前|公元)\s*)?\d+\s*(?:BCE|CE|AD)?\s*(?:[—–\-]\s*(?:(?:(?:公元前|前|公元)\s*)?\d+|今|Present))?\s*(?:BCE|CE|AD|年)?)\s*[·：:\-—–]\s*/i,
          ''
        );
    const capDispW = (s) => {
      let w = 0;
      for (const ch of s) w += /[\x00-\x7f]/.test(ch) ? 0.52 : 1;
      return w;
    };
    const enCapDict = (enLocale && enLocale.dict) || {};
    for (const [sk, snap] of Object.entries(snapshots)) {
      if (!snap || !snap.caption) continue;
      const zhW = capDispW(stripCapYear(snap.caption));
      assert(zhW <= 40.0, `Snapshot ${sk} legend caption too wide (${zhW.toFixed(1)}w > 40.0w): ${snap.caption}`);
      const enCap = enCapDict[snap.caption];
      if (enCap) {
        const enLen = stripCapYear(enCap).length;
        assert(enLen <= 120, `Snapshot ${sk} EN legend caption too long (${enLen}c > 120c): ${enCap}`);
      }
    }
    assert(
      kuchaDonghan && !String(kuchaDonghan.remark || '').includes('西域长史府'),
      'Eastern Han Kucha remark must reflect Ban Chao protectorate seat rather than Chief Clerk seat'
    );
  }
}

module.exports = { runCartographyUiSuite };
