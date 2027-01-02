'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function assertEnglishIndexHasNoCjk(index, gazetteer) {
  const hasCjk = (value) => /[\u4e00-\u9fff]/.test(value || '');
  const leaks = index.filter((entry) => hasCjk(entry.titleEn) || hasCjk(entry.subEn));
  const first = leaks[0];
  let hint = '';
  if (first && first.kind === 'gazetteer') {
    const place = gazetteer.find((g) =>
      g.name === first.titleZh && g.coord[0] === first.coord[0] && g.coord[1] === first.coord[1]);
    if (place) {
      const keys = [];
      if (hasCjk(first.titleEn)) keys.push(JSON.stringify(place.name));
      if (hasCjk(first.subEn)) keys.push(JSON.stringify(place.modern));
      hint = `\nPLACE_GAZETTEER: add or correct English translations in js/i18n_dict.js (EN_LOCALE.dict) for ${keys.join(' and ')}; keep the source name/modern fields in js/lore_detail.js.`;
    }
  }
  assert.strictEqual(
    leaks.length,
    0,
    `English searchIndex must have 0 CJK leaks in titleEn/subEn, found ${leaks.length}: ${JSON.stringify(first)}${hint}`
  );
}

async function runSearchRuntimeSuite(ctx) {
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

    // CUJ 38: Compositor Stage Wrapper, Deferred Typography Coalescing, Anti-Flicker Zoom & Zero Layout Thrashing Invariants (Issue #158)
    assert(
      indexHtml.includes('<div id="svg-stage-wrap">') &&
        cssSrc.includes('#svg-stage-wrap') &&
        cssSrc.includes('transform-origin: 0 0;') &&
        cssSrc.includes('contain: layout style;') &&
        cssSrc.includes('text-rendering: geometricPrecision;') &&
        cssSrc.includes('#atlas-svg.is-camera-moving *') &&
        !cssSrc.includes('#atlas-svg.is-camera-moving text') &&
        /\.neighbor-caption\.is-crowded-hidden[\s\S]*?display:\s*none;/m.test(cssSrc) &&
        appCode.includes('_commitStageTransform') &&
        appCode.includes('_runWithDeferredTypography') &&
        appCode.includes('if (this._camRaf !== null) return;') &&
        appCode.includes('_lastLegendKey') &&
        appCode.includes('this.isScrubbing') &&
        appCode.includes('this._zoomScaleNodes') &&
        appCode.includes('node.dataset.appliedDir') &&
        !appCode.includes("class: 'fade-enter'") &&
        !appCode.includes("disc.getBoundingClientRect()") &&
        !appCode.includes("label.getBoundingClientRect()"),
      'Expected #svg-stage-wrap compositor wrapper, geometricPrecision text rendering, deferred typography coalescing, no is-camera-moving text stroke stripping, _camRaf settle guard, _lastLegendKey cache, display:none on crowded captions, scrubbing flicker guards, and zero .jn-disc/.jn-label getBoundingClientRect calls'
    );
    {
      let typoExecCount = 0;
      const prevInstanceRescale = ctrl._rescaleSvgTypography;
      ctrl._deferTypographyDepth = 0;
      ctrl._typoDirty = false;
      ctrl._rescaleSvgTypography = function () {
        if (this._deferTypographyDepth > 0) {
          this._typoDirty = true;
          return;
        }
        this._typoDirty = false;
        typoExecCount++;
      };
      ctrl._runWithDeferredTypography(() => {
        ctrl._rescaleSvgTypography();
        ctrl._runWithDeferredTypography(() => {
          ctrl._rescaleSvgTypography();
          ctrl._rescaleSvgTypography();
        });
        ctrl._rescaleSvgTypography();
      });
      ctrl._rescaleSvgTypography = prevInstanceRescale;
      assert.strictEqual(
        typoExecCount,
        1,
        `Nested _runWithDeferredTypography blocks must coalesce multiple _rescaleSvgTypography calls into 1 pass, got ${typoExecCount}`
      );
      assert(
        appCode.includes('const zoomOnly = Boolean(') &&
          appCode.includes('if (zoomOnly && node.dataset.chosenDir)') &&
          appCode.includes("if (zoomOnly && node.dataset.placed === '1')"),
        'Expected zoomOnly direction/position lock in _rescaleSvgTypography to prevent label flipping during zoom'
      );
    }

    // CUJ 39: Quick Search Anti-Fake-Person, City-vs-Era Ranking, Quiz Clue Integrity & Person Chronicle Site Disentangling
    {
      for (const nonPersonQ of [
        '黄巾起义',
        '八王之乱',
        '鸦片战争',
        '科举',
        '丝绸之路',
        '都护府',
        '突厥',
        '吐蕃',
        '契丹',
        '女真',
        '红巾军',
      ]) {
        assert.strictEqual(
          ctrl._resolvePersonProfile(nonPersonQ),
          null,
          `_resolvePersonProfile("${nonPersonQ}") must not fabricate a fake person profile`
        );
        const qHits = ctrl._queryQuickSearch(nonPersonQ);
        assert(
          qHits.length > 0 && !qHits.some((h) => h.kind === 'person'),
          `Quick search for "${nonPersonQ}" must return historical events/regions/eras without fabricating a person hit`
        );
      }

      for (const cityQ of [
        '长安',
        '建康',
        '绍兴',
        '大同',
        '永嘉',
        '建安',
        '保定',
        '咸宁',
        '永昌',
        '建宁',
        '永安',
        '兴元',
        '大庆',
      ]) {
        const cHits = ctrl._queryQuickSearch(cityQ);
        assert(
          cHits.length > 0 && cHits[0].kind === 'city',
          `Famous city "${cityQ}" must rank #1 as kind="city" above same-named era, got ${JSON.stringify(cHits[0])}`
        );
      }
      // Every indexed city entry jumps to a year when its settlement is drawn (appear <= year < vanish)
      for (const item of ctrl._ensureSearchIndex()) {
        if (item.kind !== 'city') continue;
        const s = item.dynasty.settlements.find(
          (st) => st.ancient === item.titleZh && st.coord === item.coord
        );
        assert(
          s &&
            (s.vanish === undefined || item.year < s.vanish) &&
            (s.appear === undefined || item.year >= s.appear),
          `Indexed city "${item.titleZh}" (${item.dynasty.key}) vanishes in ${s && s.vanish} / appears in ${s && s.appear} but jumps to ${item.year}`
        );
      }
      for (const vanishedQ of ['襄国', '平阳', '棘城', '东阳城', '交州', '夏州']) {
        const vHit = ctrl
          ._queryQuickSearch(vanishedQ)
          .find((h) => h.kind === 'city' && h.titleZh === vanishedQ);
        assert(vHit, `Expected city search hit for "${vanishedQ}"`);
        const vSettlement = vHit.dynasty.settlements.find((s) => s.ancient === vHit.titleZh);
        assert(
          vSettlement &&
            vHit.year < vSettlement.vanish &&
            (vSettlement.appear === undefined || vHit.year >= vSettlement.appear),
          `City "${vanishedQ}" vanishes in ${vSettlement && vSettlement.vanish} but its search hit jumps to ${vHit.year}`
        );
      }
      for (const explicitEraQ of ['长安元年', '建康元年', '绍兴元年', '大同元年', '建安元年']) {
        const eHits = ctrl._queryQuickSearch(explicitEraQ);
        assert(
          eHits.length > 0 && eHits[0].kind === 'era',
          `Explicit era query "${explicitEraQ}" must rank #1 as kind="era", got ${JSON.stringify(eHits[0])}`
        );
      }

      // First-principles ontological bucket ranking & core regime recall (齐/宋/汉/唐)
      const qiHits = ctrl._queryQuickSearch('齐');
      assert(
        qiHits.length >= 6 &&
          qiHits[0].bucket === 'regime' &&
          qiHits[0].titleZh.includes('齐国') &&
          qiHits.slice(0, 5).some((h) => h.titleZh === '南齐') &&
          qiHits.slice(0, 5).some((h) => h.titleZh === '北齐'),
        `"齐" search must prioritize regime hits (齐国/南齐/北齐) in top 5, got ${JSON.stringify(qiHits.slice(0, 5).map((h) => h.titleZh))}`
      );
      assert(
        !qiHits.some((h) => h.kind === 'era'),
        `"齐" 1-char search must not return false-positive monarch/era substring hits like 魏齐王·正始元年`
      );
      assert.strictEqual(
        qiHits.filter((h) => h.titleZh === '齐郡').length,
        1,
        `"齐" search must consolidate cross-dynasty 齐郡 rows into 1 entry`
      );
      const qiJunHit = qiHits.find((h) => h.titleZh === '齐郡');
      assert(
        qiJunHit && qiJunHit.subZh && qiJunHit.subZh.startsWith('历'),
        `Consolidated 齐郡 entry must display multi-dynasty subtitle ("历..."), got "${qiJunHit && qiJunHit.subZh}"`
      );
      assert(
        qiHits.some((h) => h.bucket === 'person_era') &&
          qiHits.some((h) => h.bucket === 'geo') &&
          qiHits.some((h) => h.bucket === 'event'),
        `"齐" search must surface diverse ontological buckets (regime, person_era, geo, event)`
      );

      for (const [regQ, expectedTitles] of [
        ['宋', ['北宋', '南宋', '宋国', '刘宋']],
        ['汉', ['西汉', '东汉', '蜀汉']],
        ['唐', ['唐', '南唐', '后唐']],
      ]) {
        const rHits = ctrl._queryQuickSearch(regQ);
        assert(
          rHits.length > 0 && rHits[0].bucket === 'regime',
          `"${regQ}" search must rank regime bucket #1, got ${JSON.stringify(rHits[0])}`
        );
        for (const expT of expectedTitles) {
          assert(
            rHits.some((h) => h.titleZh.includes(expT)),
            `"${regQ}" search must recall core regime "${expT}", got ${JSON.stringify(rHits.map((h) => h.titleZh))}`
          );
        }
      }

      const clueChecks = [
        [{ ancient: '宛（南阳）', modern: '南阳' }, '宛', '秦置南阳郡治', '秦置南阳郡治'],
        [{ ancient: '晋阳', modern: '太原' }, '晋阳', '秦置太原郡治', '秦置太原郡治'],
        [{ ancient: '南郑（汉中）', modern: '汉中' }, '南郑', '汉中王刘邦都此 / 东汉汉中郡治', '汉中王刘邦都此 / 东汉汉中郡治'],
        [{ ancient: '临湘（长沙）', modern: '长沙' }, '临湘', '西汉长沙国都 / 东汉长沙郡治', '西汉长沙国都 / 东汉长沙郡治'],
        [{ ancient: '穰', modern: '南阳·邓州' }, '穰', '南阳穰县', '南阳穰县'],
        [{ ancient: '乐浪', modern: '平壤（朝鲜）' }, '乐浪', '朝鲜四郡之一', '朝鲜四郡之一'],
        [{ ancient: '徐闻', modern: '湛江·雷州' }, '徐闻', '雷州半岛极南重镇，汉代海丝远航始发港', '雷州半岛极南重镇，汉代海丝远航始发港'],
        [{ ancient: '彭城（徐州）', modern: '徐州' }, '彭城', '徐州治所', '徐州治所'],
        [{ ancient: '番禺', modern: '广州' }, '番禺', '南海郡治所 / 广州治所', '南海郡治所 / 广州治所'],
      ];
      for (const [sMock, disp, rawText, expected] of clueChecks) {
        assert.strictEqual(
          ctrl._sanitizeChallengeClue(rawText, sMock, disp),
          expected,
          `Quiz clue sanitization for "${disp}" must preserve historical geography "${expected}"`
        );
      }

      for (const j of loreData.HISTORICAL_JOURNEYS) {
        for (const st of j.stops) {
          assert(
            !/[·→]/.test(ctrl._stripPromptParenthetical(st.ancientZh)),
            `Journey "${j.key}" stop "${st.ancientZh}" must not stitch multiple cities onto one coordinate`
          );
        }
      }
      const sushiJ = loreData.HISTORICAL_JOURNEYS.find((j) => j.key === 'sushi');
      assert(
        sushiJ.stops.some((s) => s.ancientZh === '徐州' && s.year === 1077) &&
          sushiJ.stops.some((s) => s.ancientZh === '湖州' && s.year === 1079),
        'Su Shi journey must separate Xuzhou (1077) and Huzhou (1079) into distinct geocoded stops'
      );

      for (const p of loreData.PERSON_PROFILES) {
        const pEvs = getCachedPersonEvents(p);
        for (const ev of pEvs) {
          assert(
            !/[·→]/.test(ctrl._stripPromptParenthetical(ev.siteZh)),
            `Person "${p.zh}" event (${ev.year}) must resolve to a single site rather than compound "${ev.siteZh}"`
          );
        }
      }
      const lijingEvs = ctrl._collectPersonEvents(ctrl._resolvePersonProfile('李靖'));
      assert.strictEqual(lijingEvs[0].siteZh, '江陵', 'Li Jing 621 CE event must locate at 江陵 (not 虎牢 · 江陵)');
      const sunbinEvs = ctrl._collectPersonEvents(ctrl._resolvePersonProfile('孙膑'));
      assert(
        sunbinEvs.some((e) => e.year === -341 && e.siteZh === '马陵'),
        'Sun Bin -341 BCE event must locate at 马陵 (not 马陵 · 安邑)'
      );
      const shangyangEvs = ctrl._collectPersonEvents(ctrl._resolvePersonProfile('商鞅'));
      assert(
        shangyangEvs.some((e) => e.year === -341 && e.siteZh === '安邑') &&
          shangyangEvs.some((e) => e.year === -338 && e.siteZh === '商邑'),
        'Shang Yang -341 and -338 BCE events must locate at 安邑 and 商邑'
      );
      const jiangweiEvs = ctrl._collectPersonEvents(ctrl._resolvePersonProfile('姜维'));
      assert(
        jiangweiEvs.some((e) => e.year === 255 && e.siteZh === '狄道' && Math.abs(e.coord[0] - 104.62) < 1),
        'Jiang Wei 255 CE event must locate at 狄道 in Longxi (not 寿春)'
      );
      const tangXianzu = ctrl._resolvePersonProfile('汤显祖');
      assert.strictEqual(tangXianzu?.key, 'tangxianzu');
      for (const name of ['湯顯祖', '汤若士', 'Tang Xianzu']) {
        assert.strictEqual(ctrl._resolvePersonProfile(name), tangXianzu, `Tang Xianzu must resolve for "${name}"`);
        const firstHit = ctrl._queryQuickSearch(name)[0];
        assert(firstHit?.kind === 'person' && firstHit.personKey === 'tangxianzu',
          `Tang Xianzu must lead map search results for "${name}"`);
      }
      assert.deepStrictEqual(Array.from(tangXianzu.span), [1550, 1616]);
      const tangEvents = ctrl._collectPersonEvents(tangXianzu);
      assert.deepStrictEqual(
        Array.from(tangEvents, (ev) => [ev.year, ev.siteZh]),
        [[1591, '雷州府徐闻县'], [1593, '处州府遂昌县'], [1598, '抚州临川']],
        'Tang Xianzu must reuse the 1598 Linchuan landmark exactly once after the Xuwen and Suichang posts'
      );
      assert(
        tangEvents[2].textZh.includes('《牡丹亭》题词署万历戊戌秋') &&
          tangEvents[2].textEn.includes('preface to The Peony Pavilion is dated autumn 1598'),
        "The 1598 person's landmark must preserve the independently dated preface in both languages"
      );

      const simaqian = ctrl._resolvePersonProfile('司马迁');
      const hanwudi = ctrl._resolvePersonProfile('汉武帝');
      const simaEvents = ctrl._collectPersonEvents(simaqian);
      const wuEvents = ctrl._collectPersonEvents(hanwudi);
      assert.deepStrictEqual(
        Array.from(simaEvents, (ev) => [ev.year, ev.siteZh]),
        [
          [-145, '夏阳龙门（韩城）'],
          [-126, '会稽'],
          [-126, '九疑山'],
          [-126, '长沙罗县'],
          [-126, '曲阜'],
          [-126, '彭城'],
          [-126, '长安'],
          [-111, '邛都'],
          [-110, '河洛之间'],
          [-109, '东郡瓠子'],
          [-104, '长安'],
          [-99, '长安'],
          [-91, '长安'],
        ],
        'Sima Qian must keep the southern tour, southwest mission, Heluo meeting, and Huzi breach in order'
      );
      assert.strictEqual(JSON.stringify(simaEvents[6].via), '[[115.65,34.44],[112.53,33],[110.33,33.62]]', 'Southern tour returns via Liang, Nanyang, and Wu Pass');
      assert.strictEqual(simaEvents[6].journeySourceKey, 'journey:simaqian:-126-6');
      assert.deepStrictEqual(
        Array.from(ctrl._getSoloStepOriginCoord({ profile: simaqian, isMulti: false }, simaEvents, 7, simaEvents[7]) || []),
        [108.93, 34.27],
        'Southwest mission (-111) keeps Chang\'an origin despite >6-year gap so its Hanzhong–Chengdu via renders'
      );
      assert.strictEqual(JSON.stringify(simaEvents[8].via), '[[104.07,30.67],[107.03,33.07],[110.25,34.58]]', 'Heluo return (-110) routes past Tongguan rather than piercing Chang\'an pins');
      assert.strictEqual(simaEvents[8].journeySourceKey, 'journey:simaqian:-110');
      assert.strictEqual(simaEvents[9].journeySourceKey, 'journey:simaqian:-109');
      assert(simaEvents[8].textZh.includes('具体会面地点未详') && simaEvents[8].textEn.includes('exact meeting site is unknown'));
      const taishan = wuEvents.find((ev) => ev.year === -110 && ev.siteZh === '泰山');
      assert.strictEqual(wuEvents.length, 23);
      assert(taishan && taishan.month === 4 && !taishan.textZh.includes('司马'), 'Emperor Wu retains the distinct Mount Tai rites');
      const heluoStop = simaqian.stops.find((st) => st.year === -110);
      assert(!Object.hasOwn(heluoStop, 'month'), 'The Heluo meeting has no independently established month');
      const comparedSimaWu = ctrl._buildPersonTracksAndEvents([simaqian, hanwudi]);
      for (const site of ['河洛之间', '泰山']) {
        const stop = comparedSimaWu.events.find((ev) => ev.year === -110 && ev.siteZh === site);
        assert(stop && !stop.isSharedEncounter, `Sima Qian and Emperor Wu must not merge their distinct -110 BCE stops at ${site}`);
      }

      const yuxiProfile = ctrl._resolvePersonProfile('传国玉玺');
      assert(
        yuxiProfile && yuxiProfile.isRelic && ctrl._resolvePersonProfile('玉玺') === yuxiProfile && ctrl._resolvePersonProfile('和氏璧') === yuxiProfile,
        'Heirloom Seal of the Realm (传国玉玺) must resolve by canonical name and aliases (玉玺, 和氏璧)'
      );
      const yuxiEvs = ctrl._collectPersonEvents(yuxiProfile);
      assert.strictEqual(yuxiEvs.length, 13, '传国玉玺 must have 13 curated Zizhi Tongjian stops (-283 to 936)');
      assert.strictEqual(yuxiEvs[0].year, -283);
      assert.strictEqual(yuxiEvs[12].year, 936);
      assert(
        yuxiEvs.every((e) => e.quoteZh && e.quoteZh.includes('《资治通鉴')),
        'Every 传国玉玺 stop must cite Zizhi Tongjian (《资治通鉴》)'
      );
      const qinDynForSeal = dynasties.find((d) => d.key === 'qin');
      const m221 = qinDynForSeal.milestones.find((m) => m.year === -221);
      assert.strictEqual(ctrl._findRelicStopForMilestone(qinDynForSeal, m221), 1);

      const qmProfile = ctrl._resolvePersonProfile('清明上河图');
      assert(
        qmProfile &&
          qmProfile.isRelic &&
          qmProfile.key === 'qingming' &&
          ctrl._resolvePersonProfile('上河图') === qmProfile &&
          ctrl._resolvePersonProfile('qingming') === qmProfile,
        'Along the River During the Qingming Festival (清明上河图) must resolve by canonical name and aliases'
      );
      const qmEvs = ctrl._collectPersonEvents(qmProfile);
      assert.strictEqual(qmEvs.length, 9, '清明上河图 must have 9 curated provenance stops (1101 to 1953)');
      assert.strictEqual(qmEvs[0].year, 1101);
      assert.strictEqual(qmEvs[8].year, 1953);
      assert.strictEqual(
        ctrl._formatPersonSpan(qmProfile.span, false, qmProfile.spanUnknown),
        '（1101—今）',
        'Ongoing relic qingming must display span as （1101—今）'
      );
      assert.strictEqual(
        ctrl._resolvePersonProfile('玉玺'),
        yuxiProfile,
        'Searching 玉玺 must still resolve to yuxi and not qingming'
      );

      // Multi-person unified chronicle & era-synchronized map rendering (no cross-era Tang+Song stitching)
      delete ctrl.selectPersonEvent;
      assert(
        ctrl.openPersonChronicle(['libai', 'sushi'], -1) === true,
        'openPersonChronicle(["libai","sushi"]) must succeed'
      );
      assert.strictEqual(ctrl.year, 701, 'Opening libai,sushi at overview must jump to 701 CE (Tang)');
      assert.strictEqual(
        ctrl.grpGhostDiff.innerHTML,
        '',
        'Person chronicle must clear #grp-ghost-diff so previous dynasty dashed borders never stitch onto the map'
      );
      const tangVisTracks = ctrl._getVisiblePersonTracks();
      assert.strictEqual(
        tangVisTracks.length,
        1,
        'At 701 CE (Tang), _getVisiblePersonTracks for libai,sushi must return only Li Bai (1 track)'
      );
      assert.strictEqual(tangVisTracks[0].profile.key, 'libai');
      const sushiFirstIdx = ctrl.activePerson.events.findIndex((e) => e.personKey === 'sushi');
      assert(sushiFirstIdx >= 0, 'Combined libai,sushi events must contain Su Shi stops');
      ctrl.selectPersonEvent(sushiFirstIdx, true);
      assert.strictEqual(
        ctrl.year,
        ctrl.activePerson.events[sushiFirstIdx].year,
        'Selecting Su Shi event must advance map year to Northern Song'
      );
      const songVisTracks = ctrl._getVisiblePersonTracks();
      assert.strictEqual(
        songVisTracks.length,
        1,
        'At Northern Song year, _getVisiblePersonTracks for libai,sushi must return only Su Shi (1 track)'
      );
      assert.strictEqual(songVisTracks[0].profile.key, 'sushi');
      assert(
        ctrl.openPersonChronicle(['libai', 'dufu'], -1) === true &&
          ctrl._getVisiblePersonTracks().length === 2,
        'Contemporaries (libai,dufu) must show both tracks together on the Tang map'
      );
      assert(
        ctrl.openPersonChronicle(['liqingzhao', 'yuefei'], -1) === true &&
          ctrl._getVisiblePersonTracks().length === 2,
        'Contemporaries (liqingzhao,yuefei) must show both tracks together on the Song map'
      );
      ctrl.closeGenealogyCard();

      // URL address bar preservation & ?lang=en sync on language toggle
      const origHistory = sandbox.window.history;
      const origSearch = sandbox.location.search;
      const origHash = sandbox.location.hash;
      const origLocale = ctrl.locale;
      const replacedUrls = [];
      sandbox.window.history = {
        state: { page: 1 },
        replaceState(st, _title, url) {
          replacedUrls.push(url);
          const qIdx = url.indexOf('?');
          const hIdx = url.indexOf('#');
          sandbox.location.search =
            qIdx >= 0 ? url.slice(qIdx, hIdx >= 0 ? hIdx : undefined) : '';
        },
      };
      try {
        // 1. User specifies ?year=317&place=建康: toggling to EN appends lang=en without touching year/place
        sandbox.location.search = '?year=317&place=%E5%BB%BA%E5%BA%B7';
        sandbox.location.hash = '';
        ctrl.locale = 'en';
        ctrl._syncUrlLangParam();
        assert.strictEqual(
          sandbox.location.search,
          '?year=317&place=%E5%BB%BA%E5%BA%B7&lang=en',
          'Switching to EN must update address bar with lang=en while preserving user-specified URL params'
        );

        // 2. Switching to zh-tw updates lang=zh-tw while preserving user-specified URL params
        ctrl.locale = 'zh-tw';
        ctrl._syncUrlLangParam();
        assert.strictEqual(
          sandbox.location.search,
          '?year=317&place=%E5%BB%BA%E5%BA%B7&lang=zh-tw',
          'Switching to zh-tw must update address bar with lang=zh-tw while preserving user-specified URL params'
        );

        // 3. Switching back to zh removes lang param while keeping user-specified URL params intact
        ctrl.locale = 'zh';
        ctrl._syncUrlLangParam();
        assert.strictEqual(
          sandbox.location.search,
          '?year=317&place=%E5%BB%BA%E5%BA%B7',
          'Switching to zh must remove lang param while preserving user-specified URL params'
        );

        // 4. Bare homepage: switching to EN sets ?lang=en; switching back to zh restores clean pathname
        sandbox.location.search = '';
        ctrl.locale = 'en';
        ctrl._syncUrlLangParam();
        assert.strictEqual(sandbox.location.search, '?lang=en', 'Bare URL + EN must set ?lang=en');
        ctrl.locale = 'zh';
        ctrl._syncUrlLangParam();
        assert.strictEqual(sandbox.location.search, '', 'Bare URL + zh must clear query string');

        // 4a. Default locale follows the browser when ?lang= is absent; manual switches persist in
        // localStorage (?lang= > localStorage > browser primary); on a non-Chinese browser, choosing
        // Simplified must be written as lang=zh so a refresh does not flip back to English.
        const savedNav = sandbox.navigator;
        const savedDefault = ctrl.defaultLocale;
        const savedStorage = sandbox.localStorage;
        const savedEmbed = ctrl.embed;
        const detect = (nav) => {
          sandbox.navigator = nav;
          return ctrl._detectDefaultLocale();
        };
        try {
          assert.strictEqual(detect({ language: 'en-US', languages: ['en-US', 'zh-CN'], userAgent: 'Mozilla/5.0 Chrome/120' }), 'en');
          assert.strictEqual(detect({ language: 'de-DE', userAgent: 'Mozilla/5.0 Firefox/120' }), 'en');
          assert.strictEqual(detect({ language: 'zh-CN', languages: ['zh-CN', 'en'], userAgent: 'Mozilla/5.0' }), 'zh');
          assert.strictEqual(detect({ language: 'zh-TW', userAgent: 'Mozilla/5.0' }), 'zh-tw');
          assert.strictEqual(detect({ languages: ['zh-Hant-HK'], userAgent: 'Mozilla/5.0' }), 'zh-tw');
          assert.strictEqual(
            detect({ language: 'en-US', userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' }),
            'zh',
            'Crawlers keep the x-default Simplified Chinese root'
          );
          assert.strictEqual(detect({ language: 'en-US', userAgent: 'Mozilla/5.0 HeadlessChrome/120' }), 'zh');
          assert.strictEqual(ctrl._parseLangParam('EN'), 'en');
          assert.strictEqual(ctrl._parseLangParam('zh-CN'), 'zh');
          assert.strictEqual(ctrl._parseLangParam('zh-HK'), 'zh-tw');
          assert.strictEqual(ctrl._parseLangParam('fr'), null);
          const store = new Map();
          sandbox.localStorage = {
            getItem: (k) => (store.has(k) ? store.get(k) : null),
            setItem: (k, v) => store.set(k, String(v)),
          };
          ctrl.embed = false;
          assert.strictEqual(ctrl._readStoredLocale(), null);
          ctrl._saveStoredLocale('zh');
          assert.strictEqual(store.get('jiangshan_locale'), 'zh');
          assert.strictEqual(ctrl._readStoredLocale(), 'zh');
          ctrl._saveStoredLocale('zh-Hant');
          assert.strictEqual(store.get('jiangshan_locale'), 'zh-tw');
          assert.strictEqual(ctrl._readStoredLocale(), 'zh-tw');
          ctrl._saveStoredLocale('fr');
          assert.strictEqual(store.get('jiangshan_locale'), 'zh-tw', 'Unknown locale must not overwrite stored preference');
          store.set('jiangshan_locale', 'bogus');
          assert.strictEqual(ctrl._readStoredLocale(), null);
          store.set('jiangshan_locale', 'zh');
          assert.strictEqual(
            ctrl._parseLangParam('en') || ctrl._readStoredLocale() || 'zh',
            'en',
            'Explicit ?lang= must take precedence over stored localStorage preference'
          );
          assert.strictEqual(
            ctrl._parseLangParam('') || ctrl._readStoredLocale() || 'en',
            'zh',
            'Stored preference must override non-Chinese browser default when ?lang= is absent'
          );
          ctrl.embed = true;
          assert.strictEqual(ctrl._readStoredLocale(), null, 'Embed mode must ignore stored locale');
          ctrl._saveStoredLocale('en');
          assert.strictEqual(store.get('jiangshan_locale'), 'zh', 'Embed mode must not persist locale');
          ctrl.embed = false;
          sandbox.localStorage = {
            getItem() {
              throw new Error('blocked');
            },
            setItem() {
              throw new Error('blocked');
            },
          };
          assert.strictEqual(ctrl._readStoredLocale(), null, 'Storage errors must fail closed to null');
          ctrl._saveStoredLocale('en');
          ctrl.defaultLocale = 'en';
          sandbox.location.search = '?lang=en';
          ctrl.locale = 'zh';
          ctrl._syncUrlLangParam();
          assert.strictEqual(sandbox.location.search, '?lang=zh', 'Non-Chinese default + zh must pin ?lang=zh');
          ctrl.locale = 'en';
          ctrl._syncUrlLangParam();
          assert.strictEqual(sandbox.location.search, '?lang=en');
          sandbox.location.search = '';
        } finally {
          sandbox.navigator = savedNav;
          ctrl.defaultLocale = savedDefault;
          sandbox.localStorage = savedStorage;
          ctrl.embed = savedEmbed;
        }

        // 4b. Once armed, the URL mirrors restorable state (refresh/share land on the same view)
        // and one-shot params (place, q, quiz) are dropped because they no longer describe the screen.
        const urlSaved = {
          armed: ctrl._urlSyncArmed,
          year: ctrl.year,
          polity: ctrl.activePolity,
          trace: ctrl.activeTrace,
          person: ctrl.activePerson,
          personIdx: ctrl.activePersonEventIdx,
        };
        try {
          ctrl._urlSyncArmed = false;
          ctrl._scheduleUrlSync();
          assert(!ctrl._urlSyncTimer, 'A clean home load must not write the URL before the user interacts');

          ctrl._urlSyncArmed = true;
          Object.assign(ctrl, { activePerson: null, activePolity: null, activeTrace: null, year: 741 });
          sandbox.location.search = '?year=317&place=%E5%BB%BA%E5%BA%B7&q=x&quiz=1&terrain=0';
          ctrl.locale = 'en';
          ctrl._writeUrlState();
          assert.strictEqual(sandbox.location.search, '?year=741&terrain=0&lang=en', 'URL must carry the current year, keep terrain/lang and drop one-shot params');

          ctrl.locale = 'zh';
          Object.assign(ctrl, { year: 450, activePolity: { key: 'beiwei', curated: true } });
          ctrl._writeUrlState();
          assert.strictEqual(sandbox.location.search, '?year=450&polity=beiwei&terrain=0', 'An open curated profile must be shareable via ?polity=');

          ctrl.activePolity = { key: 'fallback_x', curated: false };
          ctrl._writeUrlState();
          assert.strictEqual(sandbox.location.search, '?year=450&terrain=0', 'Uncurated fallback profiles are not restorable and must not be written');

          Object.assign(ctrl, { activePolity: null, activeTrace: [108.94, 34.26] });
          ctrl._writeUrlState();
          assert.strictEqual(sandbox.location.search, '?year=450&trace=108.940,34.260&terrain=0', 'An open place card must round-trip via ?trace=lng,lat');

          ctrl.activePolity = { key: 'beiwei', curated: true };
          ctrl._writeUrlState();
          assert.strictEqual(sandbox.location.search, '?year=450&polity=beiwei&trace=108.940,34.260&terrain=0', 'A place card opened on top of a profile must be kept alongside ?polity=');
          ctrl.activePolity = null;

          const beaconCorpus =
            require('fs').readFileSync(path.join(ROOT, 'index.html'), 'utf8') +
            require('fs').readFileSync(path.join(JS_DIR, 'atlas_track.js'), 'utf8');
          assert(
            /(?:data-cf-beacon='[^']*|setAttribute\('data-cf-beacon',\s*'[^']*)"spa":\s*false/.test(beaconCorpus),
            'Cloudflare beacon must keep "spa": false, or every URL state write is counted as a pageview'
          );

          Object.assign(ctrl, { activePerson: { profiles: [{ key: 'libai' }, { key: 'dufu' }] }, activePersonEventIdx: 3 });
          ctrl._writeUrlState();
          assert.strictEqual(sandbox.location.search, '?year=450&person=libai,dufu&stop=3&terrain=0', 'Person trajectories (incl. pairs and the current stop) must be shareable');

          Object.assign(ctrl, { activePerson: { profiles: [{ key: 'adhoc_1' }] }, activeTrace: null });
          ctrl._writeUrlState();
          assert.strictEqual(sandbox.location.search, '?year=450&terrain=0', 'Ad-hoc people cannot be restored by key and must not be written');

          ctrl.activePerson = null;
          ctrl.locale = 'en';
          ctrl._syncUrlLangParam();
          assert.strictEqual(sandbox.location.search, '?year=450&terrain=0&lang=en', 'Language toggles go through the same state writer once armed');
          ctrl.locale = 'zh';
        } finally {
          ctrl._urlSyncArmed = urlSaved.armed;
          ctrl.year = urlSaved.year;
          ctrl.activePolity = urlSaved.polity;
          ctrl.activeTrace = urlSaved.trace;
          ctrl.activePerson = urlSaved.person;
          ctrl.activePersonEventIdx = urlSaved.personIdx;
          if (ctrl._urlSyncTimer) clearTimeout(ctrl._urlSyncTimer);
          ctrl._urlSyncTimer = null;
          sandbox.location.search = '';
        }

        // 4c. Embed mode (?embed=1): README-only feature, so the main site must stay untouched.
        const embedSaved = {
          embed: ctrl.embed,
          minYear: ctrl.minYear,
          maxYear: ctrl.maxYear,
          bandClip: ctrl._bandClip,
          armed: ctrl._urlSyncArmed,
          year: ctrl.year,
          trace: ctrl.activeTrace,
          polity: ctrl.activePolity,
          person: ctrl.activePerson,
        };
        try {
          assert.strictEqual(ctrl._parseEmbedParams(new URLSearchParams('year=1104')), null, 'Without embed=1 the site must not enter embed mode');
          // Compare as JSON: the object comes from the vm sandbox, whose Object.prototype differs.
          assert.strictEqual(
            JSON.stringify(ctrl._parseEmbedParams(new URLSearchParams('embed=1&year=1104&from=1072&to=1126&autoplay=1'))),
            JSON.stringify({ from: 1072, to: 1126, lock: false, autoplay: true, year: 1104 }),
            'Embed params must parse from/to/lock/autoplay/year'
          );

          const fullLo = ctrl.dynasties[0].fromYear;
          const fullHi = ctrl.dynasties[ctrl.dynasties.length - 1].toYear;
          const applyRange = (qs) => {
            Object.assign(ctrl, { minYear: fullLo, maxYear: fullHi, _bandClip: undefined });
            ctrl.embed = ctrl._parseEmbedParams(new URLSearchParams(qs));
            ctrl._applyEmbedYearRange();
          };
          applyRange('embed=1&from=1126&to=1072');
          assert(ctrl.minYear === 1072 && ctrl.maxYear === 1126, 'A reversed from/to must be swapped into a valid range');
          applyRange('embed=1&from=-9999&to=99999');
          assert(ctrl.minYear === fullLo && ctrl.maxYear === fullHi && !ctrl._bandClip, 'from/to beyond the atlas must clamp and leave the timeline unzoomed');
          applyRange('embed=1&year=1104&lock=1');
          assert(ctrl.minYear === 1104 && ctrl.maxYear === 1104, 'lock=1 must freeze the year bounds at year');

          applyRange('embed=1&from=1072&to=1126');
          ctrl._initTimelineBands();
          assert(Math.abs(ctrl._yearToProgress(1072)) < 1e-9, 'A zoomed embed timeline must start at from');
          assert(Math.abs(ctrl._yearToProgress(1099) - 0.5) < 0.02, 'A zoomed embed timeline must be linear over [from, to]');
          assert(Math.abs(ctrl._progressToYear(0.5) - 1099) <= 1, 'Scrubbing a zoomed embed timeline must map back to years inside [from, to]');
          assert(ctrl.bandWeights.filter((w) => w > 0).length === 1, 'Only dynasties overlapping [from, to] may take room on the zoomed timeline');

          ctrl._urlSyncArmed = true;
          Object.assign(ctrl, { year: 1104, activeTrace: [101.778, 36.617], activePolity: null, activePerson: null });
          sandbox.location.search = '?embed=1&year=1104&trace=101.778,36.617&from=1072&to=1126';
          ctrl._writeUrlState();
          ctrl._syncUrlLangParam();
          assert.strictEqual(sandbox.location.search, '?embed=1&year=1104&trace=101.778,36.617&from=1072&to=1126', 'An embed must never rewrite the URL (the host page owns its address bar)');
          const openUrl = ctrl._embedOpenUrl();
          assert(openUrl.endsWith('?year=1104&trace=101.778,36.617'), `The "open in atlas" link must carry the view without embed params, got ${openUrl}`);

          for (const readme of ['README.md', 'README_ZH.md']) {
            const text = require('fs').readFileSync(path.join(ROOT, readme), 'utf8');
            assert(text.includes('embed=1') && text.includes('from=1072&to=1126'), `${readme} must document embed mode`);
          }
        } finally {
          Object.assign(ctrl, {
            embed: embedSaved.embed,
            minYear: embedSaved.minYear,
            maxYear: embedSaved.maxYear,
            _bandClip: embedSaved.bandClip,
            _urlSyncArmed: embedSaved.armed,
            year: embedSaved.year,
            activeTrace: embedSaved.trace,
            activePolity: embedSaved.polity,
            activePerson: embedSaved.person,
          });
          ctrl._initTimelineBands();
          sandbox.location.search = '';
        }

        // 4d. Anti-wrapper guard (<script id="atlas-wrapper-guard"> in index.html):
        //     hard-blocks unauthorized mini-program <web-view> shells and non-embed cross-origin
        //     iframes, shows a provenance banner on unofficial mirrors, and allows normal social
        //     browsers (WeChat chat, etc.), same-origin iframes, and official ?embed=1 embeds.
        {
          const indexHtmlText = require('fs').readFileSync(path.join(ROOT, 'index.html'), 'utf8');
          const guardMatch = indexHtmlText.match(
            /<script\s+id="atlas-wrapper-guard">([\s\S]*?)<\/script>/
          );
          assert(guardMatch, 'index.html must contain <script id="atlas-wrapper-guard">');
          assert(!/[↗✓]/.test(guardMatch[1]), 'Anti-wrapper guard UI copy must not contain ↗ or ✓ symbols');
          const listeners = {};
          const classSet = new Set();
          const guardSandbox = {
            URLSearchParams,
            navigator: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 MicroMessenger/8.0.42 NetType/WIFI Language/zh_CN' },
            location: { hostname: 'deanchen.me', protocol: 'https:', origin: 'https://deanchen.me', pathname: '/jiangshan-map/', search: '' },
            document: {
              referrer: '',
              body: null,
              documentElement: {
                classList: {
                  add: (c) => classSet.add(c),
                  remove: (c) => classSet.delete(c),
                  contains: (c) => classSet.has(c),
                },
              },
              addEventListener: (ev, fn) => {
                (listeners[ev] = listeners[ev] || []).push(fn);
              },
            },
          };
          guardSandbox.window = guardSandbox;
          guardSandbox.self = guardSandbox;
          guardSandbox.top = guardSandbox;
          vm.runInNewContext(guardMatch[1], guardSandbox, { filename: 'atlas-wrapper-guard' });

          const guard = guardSandbox.__ATLAS_WRAPPER_GUARD;
          assert(guard && typeof guard.detectWrapperContext === 'function', 'Guard API must be exposed on window.__ATLAS_WRAPPER_GUARD');
          assert.strictEqual(guardSandbox.__ATLAS_GUARD_BLOCKED, undefined, 'Normal WeChat chat browser on official host must not be blocked');

          const baseEnv = {
            ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
            referrer: '',
            hostname: 'deanchen.me',
            protocol: 'https:',
            search: '',
            inIframe: false,
            sameOriginTop: true,
            wxjsEnv: '',
            miniProgramBridge: false,
          };

          // Allowed contexts (zero false positives)
          assert.strictEqual(guard.detectWrapperContext(baseEnv), null, 'Official site in Safari must be allowed');
          assert.strictEqual(
            guard.detectWrapperContext({ ...baseEnv, ua: 'Mozilla/5.0 Mobile MicroMessenger/8.0.42 NetType/WIFI Language/zh_CN' }),
            null,
            'Normal WeChat chat / Moments WebView must be allowed'
          );
          assert.strictEqual(
            guard.detectWrapperContext({ ...baseEnv, ua: 'Mozilla/5.0 Mobile QQ/8.9.70' }),
            null,
            'Normal QQ chat WebView must be allowed'
          );
          assert.strictEqual(
            guard.detectWrapperContext({ ...baseEnv, inIframe: true, sameOriginTop: true }),
            null,
            'Same-origin iframe (e.g. topics/*.html or deanchen.me blog) must be allowed'
          );
          assert.strictEqual(
            guard.detectWrapperContext({ ...baseEnv, inIframe: true, sameOriginTop: false, search: '?embed=1&year=1104' }),
            null,
            'Official cross-origin ?embed=1 iframe must be allowed'
          );
          for (const okHost of ['deanchen.me', 'www.deanchen.me', 'localhost', '127.0.0.1', '[::1]']) {
            assert.strictEqual(
              guard.detectWrapperContext({ ...baseEnv, hostname: okHost }),
              null,
              `Official/dev host ${okHost} must be allowed`
            );
          }
          assert.strictEqual(
            guard.detectWrapperContext({ ...baseEnv, hostname: '', protocol: 'file:' }),
            null,
            'Local file:// open must be allowed'
          );

          const expectVerdict = (env, expected, msg) =>
            assert.strictEqual(
              JSON.stringify(guard.detectWrapperContext(env)),
              JSON.stringify(expected),
              msg
            );

          // P0: Mini-program <web-view> hard blocks (even with ?embed=1)
          expectVerdict(
            { ...baseEnv, ua: 'Mozilla/5.0 MicroMessenger/8.0.42 miniProgram/wx123', search: '?embed=1' },
            { kind: 'miniprogram', mode: 'block' },
            'WeChat MiniProgram UA must hard-block even when ?embed=1 is set'
          );
          expectVerdict(
            { ...baseEnv, ua: 'Mozilla/5.0 MicroMessenger/8.0.42', wxjsEnv: 'miniprogram' },
            { kind: 'miniprogram', mode: 'block' },
            'WeChat MiniProgram __wxjs_environment must hard-block'
          );
          expectVerdict(
            { ...baseEnv, referrer: 'https://servicewechat.com/wx1234567890abcdef/1/page-frame.html' },
            { kind: 'miniprogram', mode: 'block' },
            'WeChat MiniProgram servicewechat.com referrer must hard-block'
          );
          expectVerdict(
            { ...baseEnv, ua: 'Mozilla/5.0 ToutiaoMicroApp/2.80.0' },
            { kind: 'miniprogram', mode: 'block' },
            'Douyin/Toutiao MiniApp UA must hard-block'
          );
          expectVerdict(
            { ...baseEnv, ua: 'Mozilla/5.0 swan/2.25.0' },
            { kind: 'miniprogram', mode: 'block' },
            'Baidu SmartProgram UA must hard-block'
          );
          expectVerdict(
            { ...baseEnv, miniProgramBridge: true },
            { kind: 'miniprogram', mode: 'block' },
            'Detected MiniProgram JS bridge must hard-block'
          );

          // P0: Unauthorized cross-origin full-app iframe hard block
          expectVerdict(
            { ...baseEnv, inIframe: true, sameOriginTop: false, search: '?year=741' },
            { kind: 'iframe', mode: 'block' },
            'Cross-origin iframe without ?embed=1 must hard-block'
          );

          // P1: Unofficial mirror hostname provenance banner
          expectVerdict(
            { ...baseEnv, hostname: 'copycat-atlas.example.com' },
            { kind: 'mirror', mode: 'banner' },
            'Unofficial mirror domain must trigger non-dismissible provenance banner'
          );

          // Canonical URL builder strips embed params while preserving deep-link state
          assert.strictEqual(
            guard.buildOfficialUrl('?embed=1&year=741&from=618&to=907&lock=1&autoplay=1'),
            'https://deanchen.me/jiangshan-map/?year=741',
            'buildOfficialUrl must point to official origin and strip embed params'
          );
          assert.strictEqual(
            guard.buildOfficialUrl(''),
            'https://deanchen.me/jiangshan-map/',
            'buildOfficialUrl with empty search must return canonical root URL'
          );

          // Late WeixinJSBridgeReady re-check must activate hard block
          guardSandbox.__wxjs_environment = 'miniprogram';
          assert(Array.isArray(listeners.WeixinJSBridgeReady) && listeners.WeixinJSBridgeReady.length > 0, 'Guard must listen to WeixinJSBridgeReady');
          listeners.WeixinJSBridgeReady.forEach((fn) => fn());
          assert.strictEqual(guardSandbox.__ATLAS_GUARD_BLOCKED, 'miniprogram', 'Late WeixinJSBridgeReady MiniProgram detection must set __ATLAS_GUARD_BLOCKED');
          assert(guardSandbox.atlasApp && guardSandbox.atlasApp.__guardBlocked === true, 'Hard block must seed window.atlasApp sentinel to prevent controller boot');
          assert(classSet.has('is-wrapper-blocked'), 'Late block must add is-wrapper-blocked to <html>');

          // Mirror hostname must queue a __ATLAS_MIXINS wrapper that canonicalizes _embedOpenUrl
          const mirrorSandbox = {
            URLSearchParams,
            navigator: { userAgent: 'Mozilla/5.0 Safari/604.1' },
            location: { hostname: 'fake-mirror.example.com', protocol: 'https:', origin: 'https://fake-mirror.example.com', pathname: '/jiangshan-map/', search: '' },
            document: {
              referrer: '',
              body: null,
              documentElement: { classList: { add() {}, remove() {}, contains() { return false; } } },
              addEventListener() {},
            },
          };
          mirrorSandbox.window = mirrorSandbox;
          mirrorSandbox.self = mirrorSandbox;
          mirrorSandbox.top = mirrorSandbox;
          vm.runInNewContext(guardMatch[1], mirrorSandbox, { filename: 'atlas-wrapper-guard-mirror' });
          assert(Array.isArray(mirrorSandbox.__ATLAS_MIXINS) && mirrorSandbox.__ATLAS_MIXINS.length === 1, 'Unofficial mirror must register __ATLAS_MIXINS _embedOpenUrl canonicalizer');
          function FakeCtrl() {}
          FakeCtrl.prototype._embedOpenUrl = () => 'https://fake-mirror.example.com/jiangshan-map/?year=1104&trace=101.778,36.617';
          mirrorSandbox.__ATLAS_MIXINS[0](FakeCtrl);
          assert.strictEqual(
            new FakeCtrl()._embedOpenUrl(),
            'https://deanchen.me/jiangshan-map/?year=1104&trace=101.778,36.617',
            'Mirror mixin must rewrite embed open-link back to official origin'
          );

          // Mirror hostname must enforce noindex/nofollow and lock canonical + og:url
          const makeSeoDom = ({ includeHeadMeta = true, includeDupRobots = false, includeBody = false } = {}) => {
            const attrsMap = new WeakMap();
            const makeEl = (tag, initAttrs = {}) => {
              const el = {
                tagName: tag.toUpperCase(),
                children: [],
                parentNode: null,
                firstChild: null,
                className: '',
                id: initAttrs.id || '',
                textContent: '',
                setAttribute(k, v) {
                  const a = attrsMap.get(this) || {};
                  a[k] = String(v);
                  attrsMap.set(this, a);
                  if (k === 'id') this.id = String(v);
                },
                getAttribute(k) {
                  const a = attrsMap.get(this) || {};
                  return Object.prototype.hasOwnProperty.call(a, k) ? a[k] : null;
                },
                appendChild(child) {
                  child.parentNode = this;
                  this.children.push(child);
                  this.firstChild = this.children[0] || null;
                  return child;
                },
                insertBefore(child, ref) {
                  child.parentNode = this;
                  const idx = ref ? this.children.indexOf(ref) : -1;
                  if (idx >= 0) this.children.splice(idx, 0, child);
                  else this.children.push(child);
                  this.firstChild = this.children[0] || null;
                  return child;
                },
                removeChild(child) {
                  const idx = this.children.indexOf(child);
                  if (idx >= 0) this.children.splice(idx, 1);
                  child.parentNode = null;
                  this.firstChild = this.children[0] || null;
                },
                addEventListener() {},
              };
              for (const [k, v] of Object.entries(initAttrs)) el.setAttribute(k, v);
              return el;
            };
            const head = makeEl('head');
            const robots1 = includeHeadMeta ? head.appendChild(makeEl('meta', { name: 'robots', content: 'index, follow' })) : null;
            const robots2 = includeHeadMeta && includeDupRobots ? head.appendChild(makeEl('meta', { name: 'robots', content: 'all' })) : null;
            const canon = includeHeadMeta ? head.appendChild(makeEl('link', { id: 'lnk-canonical', rel: 'canonical', href: 'https://mirror.example/jiangshan/' })) : null;
            const ogUrl = includeHeadMeta ? head.appendChild(makeEl('meta', { id: 'og-url', property: 'og:url', content: 'https://mirror.example/jiangshan/' })) : null;
            const mobileAgent = includeHeadMeta ? head.appendChild(makeEl('meta', { name: 'mobile-agent', content: 'format=html5;url=https://mirror.example/map/topics/tang.html' })) : null;
            const body = includeBody ? makeEl('body') : null;
            const listeners = {};
            const doc = {
              referrer: '',
              head,
              body,
              documentElement: { lang: 'zh-CN', classList: { add() {}, remove() {}, contains() { return false; } } },
              createElement: (tag) => makeEl(tag),
              getElementById(id) {
                const all = [...head.children, ...(body ? body.children : [])];
                return all.find((el) => el.id === id) || null;
              },
              querySelectorAll(sel) {
                if (/robots/i.test(sel)) {
                  return head.children.filter((el) => (el.getAttribute('name') || '').toLowerCase() === 'robots');
                }
                return [];
              },
              querySelector(sel) {
                if (/canonical/.test(sel)) return head.children.find((el) => el.getAttribute('rel') === 'canonical') || null;
                if (/og:url/.test(sel)) return head.children.find((el) => el.getAttribute('property') === 'og:url') || null;
                if (/mobile-agent/.test(sel)) return head.children.find((el) => el.getAttribute('name') === 'mobile-agent') || null;
                return null;
              },
              addEventListener(ev, fn) {
                (listeners[ev] = listeners[ev] || []).push(fn);
              },
            };
            return { doc, head, body, robots1, robots2, canon, ogUrl, mobileAgent, listeners, makeEl };
          };

          const seoMirrorDom = makeSeoDom({ includeHeadMeta: true, includeDupRobots: true, includeBody: false });
          const seoMirrorSandbox = {
            URLSearchParams,
            navigator: { userAgent: 'Mozilla/5.0 Safari/604.1' },
            location: { hostname: 'fake-mirror.example.com', protocol: 'https:', origin: 'https://fake-mirror.example.com', pathname: '/jiangshan/', search: '?year=741' },
            document: seoMirrorDom.doc,
          };
          seoMirrorSandbox.window = seoMirrorSandbox;
          seoMirrorSandbox.self = seoMirrorSandbox;
          seoMirrorSandbox.top = seoMirrorSandbox;
          vm.runInNewContext(guardMatch[1], seoMirrorSandbox, { filename: 'atlas-wrapper-guard-seo-mirror' });
          assert.strictEqual(seoMirrorDom.robots1.getAttribute('content'), 'noindex, nofollow', 'Mirror guard must overwrite meta[name=robots] to noindex, nofollow');
          assert.strictEqual(seoMirrorDom.doc.querySelectorAll('meta[name="robots"]').length, 1, 'Mirror guard must deduplicate robots meta tags');
          assert.strictEqual(seoMirrorDom.canon.getAttribute('href'), 'https://deanchen.me/jiangshan-map/?year=741', 'Mirror guard must lock canonical href back to official origin');
          assert.strictEqual(seoMirrorDom.ogUrl.getAttribute('content'), 'https://deanchen.me/jiangshan-map/?year=741', 'Mirror guard must lock og:url back to official origin');

          // Two-phase parsing: script runs in <head> before static <meta name="robots"> is parsed, then DOMContentLoaded deduplicates
          const twoPhaseDom = makeSeoDom({ includeHeadMeta: false, includeBody: false });
          const twoPhaseSandbox = {
            URLSearchParams,
            navigator: { userAgent: 'Mozilla/5.0 Safari/604.1' },
            location: { hostname: 'fake-mirror.example.com', protocol: 'https:', origin: 'https://fake-mirror.example.com', pathname: '/jiangshan/', search: '?year=741' },
            document: twoPhaseDom.doc,
          };
          twoPhaseSandbox.window = twoPhaseSandbox;
          twoPhaseSandbox.self = twoPhaseSandbox;
          twoPhaseSandbox.top = twoPhaseSandbox;
          vm.runInNewContext(guardMatch[1], twoPhaseSandbox, { filename: 'atlas-wrapper-guard-two-phase' });
          assert.strictEqual(twoPhaseDom.doc.querySelectorAll('meta[name="robots"]').length, 1, 'Early head phase inserts robots=noindex meta');
          twoPhaseDom.head.appendChild(twoPhaseDom.makeEl('meta', { name: 'robots', content: 'index, follow' }));
          const lateCanon = twoPhaseDom.head.appendChild(twoPhaseDom.makeEl('link', { id: 'lnk-canonical', rel: 'canonical', href: 'https://fake-mirror.example.com/jiangshan/' }));
          const lateOgUrl = twoPhaseDom.head.appendChild(twoPhaseDom.makeEl('meta', { id: 'og-url', property: 'og:url', content: 'https://fake-mirror.example.com/jiangshan/' }));
          twoPhaseDom.doc.body = twoPhaseDom.makeEl('body');
          (twoPhaseDom.listeners.DOMContentLoaded || []).forEach((fn) => fn());
          const finalRobots = twoPhaseDom.doc.querySelectorAll('meta[name="robots"]');
          assert.strictEqual(finalRobots.length, 1, 'DOMContentLoaded must deduplicate static robots meta after early insertion');
          assert.strictEqual(finalRobots[0].getAttribute('content'), 'noindex, nofollow', 'Final deduplicated robots meta must remain noindex, nofollow');
          assert.strictEqual(lateCanon.getAttribute('href'), 'https://deanchen.me/jiangshan-map/?year=741', 'DOMContentLoaded must lock late-parsed canonical href');
          assert.strictEqual(lateOgUrl.getAttribute('content'), 'https://deanchen.me/jiangshan-map/?year=741', 'DOMContentLoaded must lock late-parsed og:url');

          // Official host must keep index, follow untouched
          const seoOfficialDom = makeSeoDom({ includeHeadMeta: true, includeDupRobots: false, includeBody: true });
          const seoOfficialSandbox = {
            URLSearchParams,
            navigator: { userAgent: 'Mozilla/5.0 Safari/604.1' },
            location: { hostname: 'deanchen.me', protocol: 'https:', origin: 'https://deanchen.me', pathname: '/jiangshan-map/', search: '' },
            document: seoOfficialDom.doc,
          };
          seoOfficialSandbox.window = seoOfficialSandbox;
          seoOfficialSandbox.self = seoOfficialSandbox;
          seoOfficialSandbox.top = seoOfficialSandbox;
          vm.runInNewContext(guardMatch[1], seoOfficialSandbox, { filename: 'atlas-wrapper-guard-seo-official' });
          assert.strictEqual(seoOfficialDom.robots1.getAttribute('content'), 'index, follow', 'Official host must keep index, follow untouched');

          // Topics mirror guard (topics/assets/topics.js)
          const topicsJsText = require('fs').readFileSync(path.join(ROOT, 'topics/assets/topics.js'), 'utf8');
          assert(!/[↗✓]/.test(topicsJsText.slice(topicsJsText.indexOf('OFFICIAL_TOPIC_ORIGIN'))), 'topics.js mirror guard must not contain ↗ or ✓ symbols');
          const runTopicsGuard = (loc) => {
            const dom = makeSeoDom({ includeHeadMeta: true, includeDupRobots: false, includeBody: true });
            const sb = {
              WeakMap,
              Blob: function () {},
              navigator: { userAgent: 'Mozilla/5.0 Safari/604.1' },
              location: loc,
              document: dom.doc,
              localStorage: { getItem: () => null, setItem() {} },
            };
            sb.window = sb;
            vm.runInNewContext(topicsJsText, sb, { filename: 'topics-mirror-guard' });
            (dom.listeners.DOMContentLoaded || []).forEach((fn) => fn());
            return { sb, dom };
          };
          for (const okLoc of [
            { hostname: 'deanchen.me', protocol: 'https:', pathname: '/jiangshan-map/topics/tang.html' },
            { hostname: 'www.deanchen.me', protocol: 'https:', pathname: '/jiangshan-map/topics/tang.html' },
            { hostname: 'localhost', protocol: 'http:', pathname: '/topics/tang.html' },
            { hostname: '127.0.0.1', protocol: 'http:', pathname: '/topics/tang.html' },
            { hostname: '', protocol: 'file:', pathname: '/Users/test/topics/tang.html' },
          ]) {
            const { sb, dom } = runTopicsGuard(okLoc);
            assert.strictEqual(sb.__TOPIC_MIRROR_GUARD.applyTopicMirrorGuard(), false, `Topics guard must be no-op on ${okLoc.protocol}//${okLoc.hostname}`);
            assert.strictEqual(dom.robots1.getAttribute('content'), 'index, follow', `Topics official host ${okLoc.hostname} must preserve index, follow`);
            assert.strictEqual(dom.mobileAgent.getAttribute('content'), 'format=html5;url=https://mirror.example/map/topics/tang.html', `Topics official host ${okLoc.hostname} must leave mobile-agent untouched`);
            assert.strictEqual(dom.doc.getElementById('official-source-banner'), null, `Topics official host ${okLoc.hostname} must not show mirror banner`);
          }
          const { sb: tMirrorSb, dom: tMirrorDom } = runTopicsGuard({
            hostname: 'fake-mirror.example.com',
            protocol: 'https:',
            pathname: '/map/topics/tang.html',
          });
          assert.strictEqual(tMirrorSb.__TOPIC_MIRROR_GUARD.buildOfficialTopicUrl('/map/topics/tang.html'), 'https://deanchen.me/jiangshan-map/topics/tang.html');
          assert.strictEqual(tMirrorDom.robots1.getAttribute('content'), 'noindex, nofollow', 'Topics mirror must set meta[name=robots] to noindex, nofollow');
          assert.strictEqual(tMirrorDom.canon.getAttribute('href'), 'https://deanchen.me/jiangshan-map/topics/tang.html', 'Topics mirror must lock canonical URL');
          assert.strictEqual(tMirrorDom.ogUrl.getAttribute('content'), 'https://deanchen.me/jiangshan-map/topics/tang.html', 'Topics mirror must lock og:url');
          assert.strictEqual(tMirrorDom.mobileAgent.getAttribute('content'), 'format=html5;url=https://deanchen.me/jiangshan-map/topics/tang.html', 'Topics mirror must lock mobile-agent URL');
          assert(tMirrorDom.doc.getElementById('official-source-banner'), 'Topics mirror must mount #official-source-banner');
        }

        // 5. _effectiveRenderedLocale distinguishes pending English dict from loaded English dict
        const savedEnLocale = ctrl.enLocale;
        ctrl.locale = 'en';
        ctrl._setEnglishLocale({ dict: {} });
        assert.strictEqual(
          ctrl._effectiveRenderedLocale(),
          'en-pending',
          '_effectiveRenderedLocale must return en-pending when i18n_dict.js has not loaded yet'
        );
        ctrl._setEnglishLocale(savedEnLocale);
        assert.strictEqual(
          ctrl._effectiveRenderedLocale(),
          'en',
          '_effectiveRenderedLocale must return en once i18n_dict.js is loaded'
        );

        // 5b. Lazy lore detail loading (_isLoreDetailLoaded / _ensureLoreDetail) & zero-jump cold-boot search
        {
          for (const p of loreData.PERSON_PROFILES) {
            const actualEvCount = ctrl._collectPersonEvents(p).length;
            assert.strictEqual(
              p.evCount,
              actualEvCount,
              `PERSON_PROFILES[${p.key}].evCount (${p.evCount}) in js/lore_core.js must match _collectPersonEvents (${actualEvCount})`
            );
          }
          const fullShowcaseSig = ctrl
            ._getSearchShowcasePool()
            .map((x) => `${x.titleZh}|${x.subZh}|${x.titleEn}|${x.subEn}`)
            .join('\n');
          const fullSushiSubZh = ctrl._queryQuickSearch('苏轼')[0].subZh;
          const savedLoreSentinel = sandbox.window.ATLAS_LORE_DETAIL_LOADED;
          const savedLandmarks = sandbox.window.ATLAS_LORE_DATA.PLACE_LANDMARK_EVENTS;
          const savedGazetteer = sandbox.window.ATLAS_LORE_DATA.PLACE_GAZETTEER;
          const savedJourneys = sandbox.window.ATLAS_LORE_DATA.HISTORICAL_JOURNEYS;
          const savedLoreLoaded = ctrl._loreDetailLoaded;
          const savedLorePromise = ctrl._loreDetailPromise;
          const savedLoadScriptOnce = ctrl._loadScriptOnce;
          let requestedSrc = null;
          try {
            sandbox.window.ATLAS_LORE_DETAIL_LOADED = false;
            delete sandbox.window.ATLAS_LORE_DATA.PLACE_LANDMARK_EVENTS;
            delete sandbox.window.ATLAS_LORE_DATA.PLACE_GAZETTEER;
            delete sandbox.window.ATLAS_LORE_DATA.HISTORICAL_JOURNEYS;
            ctrl._loreDetailLoaded = false;
            ctrl._loreDetailPromise = null;
            ctrl.searchIndex = null;
            ctrl._loadScriptOnce = () => ({ then() { return this; } });
            assert.strictEqual(
              ctrl._isLoreDetailLoaded(),
              false,
              '_isLoreDetailLoaded() must return false when lore_detail.js has not loaded yet'
            );
            const coldShowcaseSig = ctrl
              ._getSearchShowcasePool()
              .map((x) => `${x.titleZh}|${x.subZh}|${x.titleEn}|${x.subEn}`)
              .join('\n');
            assert.strictEqual(
              coldShowcaseSig,
              fullShowcaseSig,
              'Cold-boot search showcase pool before lore_detail.js loads must match post-load showcase pool with zero count jump'
            );
            const coldSushi = ctrl._queryQuickSearch('苏轼')[0];
            assert.strictEqual(
              coldSushi && coldSushi.subZh,
              fullSushiSubZh,
              `Cold-boot search for 苏轼 must match post-load subtitle (${fullSushiSubZh}), got ${coldSushi && coldSushi.subZh}`
            );
            const coldShuhan = ctrl._queryQuickSearch('蜀汉')[0];
            assert(
              coldShuhan && coldShuhan.kind === 'polity' && coldShuhan.polityKey === 'shuhan',
              'Cold-boot search for 蜀汉 must resolve polity shuhan from lore_core.js before lore_detail.js loads'
            );
            ctrl._loreDetailPromise = null;
            ctrl.searchIndex = [{ dummy: true }];
            ctrl._resolvePlaceCache = new Map([['stale', null]]);
            ctrl._loadScriptOnce = (src) => {
              requestedSrc = src;
              sandbox.window.ATLAS_LORE_DATA.PLACE_LANDMARK_EVENTS = savedLandmarks;
              sandbox.window.ATLAS_LORE_DATA.PLACE_GAZETTEER = savedGazetteer;
              sandbox.window.ATLAS_LORE_DATA.HISTORICAL_JOURNEYS = savedJourneys;
              sandbox.window.ATLAS_LORE_DETAIL_LOADED = true;
              return {
                then(cb) {
                  return Promise.resolve(cb());
                },
              };
            };
            ctrl._ensureLoreDetail();
            assert(
              requestedSrc && requestedSrc.startsWith('js/lore_detail.js'),
              `_ensureLoreDetail() must request js/lore_detail.js, got ${requestedSrc}`
            );
            assert.strictEqual(
              ctrl._isLoreDetailLoaded(),
              true,
              '_isLoreDetailLoaded() must return true after _ensureLoreDetail() resolves'
            );
            assert.strictEqual(
              ctrl.searchIndex,
              null,
              '_ensureLoreDetail() must invalidate searchIndex so newly loaded landmarks/polities are indexed'
            );
            assert.strictEqual(
              ctrl._resolvePlaceCache,
              null,
              '_ensureLoreDetail() must invalidate _resolvePlaceCache so newly loaded PLACE_GAZETTEER entries resolve'
            );
          } finally {
            sandbox.window.ATLAS_LORE_DETAIL_LOADED = savedLoreSentinel;
            sandbox.window.ATLAS_LORE_DATA.PLACE_LANDMARK_EVENTS = savedLandmarks;
            sandbox.window.ATLAS_LORE_DATA.PLACE_GAZETTEER = savedGazetteer;
            sandbox.window.ATLAS_LORE_DATA.HISTORICAL_JOURNEYS = savedJourneys;
            ctrl._loreDetailLoaded = savedLoreLoaded;
            ctrl._loreDetailPromise = savedLorePromise;
            ctrl._loadScriptOnce = savedLoadScriptOnce;
            ctrl.searchIndex = null;
            ctrl._resolvePlaceCache = null;
          }
        }
        // 5b. Failed _ensureFullSnapshots() must stay retryable instead of permanently setting _fullSnapshotsLoaded
        {
          const savedFullLoaded = ctrl._fullSnapshotsLoaded;
          const savedFullPromise = ctrl._fullSnapshotsPromise;
          const savedFullSentinel = sandbox.window.ATLAS_FULL_SNAPSHOTS_LOADED;
          const savedSnapshots = sandbox.window.ATLAS_SNAPSHOTS;
          const savedLoadScriptOnce = ctrl._loadScriptOnce;
          let calls = 0;
          try {
            ctrl._fullSnapshotsLoaded = false;
            ctrl._fullSnapshotsPromise = null;
            sandbox.window.ATLAS_FULL_SNAPSHOTS_LOADED = false;
            sandbox.window.ATLAS_SNAPSHOTS = { s_zhanguo_a: savedSnapshots.s_zhanguo_a };
            ctrl._loadScriptOnce = () => {
              calls += 1;
              if (calls >= 2) {
                sandbox.window.ATLAS_FULL_SNAPSHOTS_LOADED = true;
                sandbox.window.ATLAS_SNAPSHOTS = savedSnapshots;
              }
              return Promise.resolve();
            };
            await ctrl._ensureFullSnapshots();
            assert.strictEqual(
              ctrl._fullSnapshotsLoaded,
              false,
              '_ensureFullSnapshots() must not set _fullSnapshotsLoaded when script load failed'
            );
            assert.strictEqual(
              ctrl._fullSnapshotsPromise,
              null,
              '_ensureFullSnapshots() must clear _fullSnapshotsPromise on failed load so later calls retry'
            );
            await ctrl._ensureFullSnapshots();
            assert.strictEqual(calls, 2, '_ensureFullSnapshots() must retry after a failed load');
            assert.strictEqual(
              ctrl._fullSnapshotsLoaded,
              true,
              '_ensureFullSnapshots() must mark _fullSnapshotsLoaded after retry succeeds'
            );
          } finally {
            sandbox.window.ATLAS_FULL_SNAPSHOTS_LOADED = savedFullSentinel;
            sandbox.window.ATLAS_SNAPSHOTS = savedSnapshots;
            ctrl._fullSnapshotsLoaded = savedFullLoaded;
            ctrl._fullSnapshotsPromise = savedFullPromise;
            ctrl._loadScriptOnce = savedLoadScriptOnce;
          }
        }
        // 5c. Per-dynasty snapshot chunk loading, failure non-caching, and retryability
        {
          const savedFullLoaded = ctrl._fullSnapshotsLoaded;
          const savedFullPromise = ctrl._fullSnapshotsPromise;
          const savedLoadedChunks = ctrl._loadedDynastyChunks;
          const savedChunkPromises = ctrl._dynastyChunkPromises;
          const savedSnapCache = ctrl.snapshotCache;
          const savedCtrlSnapshots = ctrl.snapshots;
          const savedFullSentinel = sandbox.window.ATLAS_FULL_SNAPSHOTS_LOADED;
          const savedWinSnapshots = sandbox.window.ATLAS_SNAPSHOTS;
          const savedLoadScriptOnce = ctrl._loadScriptOnce;
          const requestedSrcs = [];
          try {
            ctrl._fullSnapshotsLoaded = false;
            ctrl._fullSnapshotsPromise = null;
            ctrl._loadedDynastyChunks = new Set();
            ctrl._dynastyChunkPromises = {};
            ctrl.snapshotCache = {};
            const tangSnap = savedWinSnapshots.s_tang_a;
            const bootOnly = { s_zhanguo_a: savedWinSnapshots.s_zhanguo_a };
            sandbox.window.ATLAS_FULL_SNAPSHOTS_LOADED = false;
            sandbox.window.ATLAS_SNAPSHOTS = bootOnly;
            ctrl.snapshots = bootOnly;
            ctrl._loadScriptOnce = (src) => {
              requestedSrcs.push(src);
              if (requestedSrcs.length >= 2) {
                bootOnly.s_tang_a = tangSnap;
              }
              return Promise.resolve();
            };
            const firstRes = await ctrl._fetchSnapshot('s_tang_a');
            assert.strictEqual(requestedSrcs.length, 1, '_fetchSnapshot must request dynasty chunk once');
            assert(
              /^js\/snapshots\/tang\.js(\?|$)/.test(requestedSrcs[0]),
              `_fetchSnapshot("s_tang_a") must request js/snapshots/tang.js, got ${requestedSrcs[0]}`
            );
            assert.strictEqual(
              ctrl.snapshotCache.s_tang_a,
              undefined,
              '_fetchSnapshot() must not cache empty placeholder in snapshotCache on failed load'
            );
            assert.strictEqual(firstRes.polities.length, 0);
            const secondRes = await ctrl._fetchSnapshot('s_tang_a');
            assert.strictEqual(requestedSrcs.length, 2, '_fetchSnapshot() must retry after failed dynasty chunk load');
            assert.strictEqual(secondRes, tangSnap, '_fetchSnapshot() must return decoded tang snapshot after retry');
            assert.strictEqual(
              ctrl._fullSnapshotsLoaded,
              false,
              'loading a single dynasty chunk must not falsely mark _fullSnapshotsLoaded = true'
            );
          } finally {
            sandbox.window.ATLAS_FULL_SNAPSHOTS_LOADED = savedFullSentinel;
            sandbox.window.ATLAS_SNAPSHOTS = savedWinSnapshots;
            ctrl.snapshots = savedCtrlSnapshots;
            ctrl.snapshotCache = savedSnapCache;
            ctrl._loadedDynastyChunks = savedLoadedChunks;
            ctrl._dynastyChunkPromises = savedChunkPromises;
            ctrl._fullSnapshotsLoaded = savedFullLoaded;
            ctrl._fullSnapshotsPromise = savedFullPromise;
            ctrl._loadScriptOnce = savedLoadScriptOnce;
          }
        }
        // 6. WebMCP (navigator.modelContext) registration & Stdio MCP server (scripts/mcp_server.js)
        const registeredWebMcpTools = [];
        const origNav = sandbox.navigator;
        sandbox.navigator = {
          modelContext: {
            registerTool(t) {
              registeredWebMcpTools.push(t);
            },
          },
        };
        const returnedTools = ctrl._registerWebMcpTools();
        assert.strictEqual(
          registeredWebMcpTools.length,
          3,
          'WebMCP must register 3 tools (jiangshan_locate, jiangshan_inspect, jiangshan_open_person)'
        );
        assert.strictEqual(
          returnedTools.map((t) => t.name).join(','),
          'jiangshan_locate,jiangshan_inspect,jiangshan_open_person',
          'WebMCP tool names must match expected list'
        );
        sandbox.navigator = origNav;

        const { spawnSync } = require('child_process');
        const mcpServerPath = path.join(ROOT, 'scripts', 'mcp_server.js');
        assert(fs.existsSync(mcpServerPath), 'scripts/mcp_server.js must exist');
        new vm.Script(fs.readFileSync(mcpServerPath, 'utf8'), { filename: 'mcp_server.js' });
        if (!FAST_MODE) {
          const mcpMod = require(mcpServerPath);
          assert.strictEqual(
            mcpMod.createMcpRuntime().ctrl._hasEnDict(),
            true,
            'MCP runtime must mark English dictionary as loaded (_hasEnDict() === true)'
          );
          const mcpPinyinCases = [
            { query: 'nanjingtiaoyue', year: 1842, title: '南京条约' },
            { query: 'nán jīng tiáo yuē', year: 1842, title: '南京条约' },
            { query: 'nibuchutiaoyue', year: 1689, title: '尼布楚条约' },
          ];
          const mcpRequests = [
            { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } },
            { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
            {
              jsonrpc: '2.0',
              id: 3,
              method: 'tools/call',
              params: { name: 'inspect_place', arguments: { year: 755, place: '范阳' } },
            },
            {
              jsonrpc: '2.0',
              id: 4,
              method: 'tools/call',
              params: { name: 'inspect_person', arguments: { person: '苏轼', stop: 6 } },
            },
            {
              jsonrpc: '2.0',
              id: 5,
              method: 'tools/call',
              params: { name: 'search_atlas', arguments: { query: '长安', limit: 3 } },
            },
            ...mcpPinyinCases.map(({ query }, index) => ({
              jsonrpc: '2.0',
              id: 6 + index,
              method: 'tools/call',
              params: { name: 'search_atlas', arguments: { query } },
            })),
            {
              jsonrpc: '2.0',
              id: 100,
              method: 'tools/call',
              params: { name: 'search_atlas', arguments: { query: '赤壁', limit: 3 } },
            },
            {
              jsonrpc: '2.0',
              id: 101,
              method: 'tools/call',
              params: { name: 'search_atlas', arguments: { query: '后唐', limit: 3 } },
            },
            {
              jsonrpc: '2.0',
              id: 102,
              method: 'tools/call',
              params: { name: 'inspect_person', arguments: { person: '苏轼', stop: '6' } },
            },
            ...[
              { person: 'dufu,libai', lang: 'en', includeSources: true },
              { person: 'sushi', includeSources: true },
              { person: 'sushi' },
            ].map((args, index) => ({
              jsonrpc: '2.0',
              id: 103 + index,
              method: 'tools/call',
              params: { name: 'inspect_person', arguments: args },
            })),
          ]
            .map((r) => JSON.stringify(r))
            .join('\n') + '\n';
          const mcpProc = spawnSync(process.execPath, [mcpServerPath], {
            input: mcpRequests,
            encoding: 'utf8',
            timeout: 15000,
          });
          assert.strictEqual(mcpProc.status, 0, `mcp_server.js exited with ${mcpProc.status}: ${mcpProc.stderr}`);
          const mcpLines = mcpProc.stdout
            .trim()
            .split('\n')
            .map((line) => JSON.parse(line));
          assert.strictEqual(
            mcpLines.length,
            11 + mcpPinyinCases.length,
            'mcp_server.js must return a JSON-RPC response for every request'
          );
          assert.strictEqual(mcpLines[0].result.serverInfo.name, 'jiangshan-atlas-mcp');
          assert.deepStrictEqual(
            mcpLines[1].result.tools.map((t) => t.name),
            ['inspect_place', 'inspect_person', 'search_atlas']
          );
          const fanyangRes = JSON.parse(mcpLines[2].result.content[0].text);
          assert.strictEqual(fanyangRes.year, 755);
          assert.strictEqual(fanyangRes.resolvedName, '幽州');
          assert.strictEqual(fanyangRes.polity, '大燕');
          assert(fanyangRes.regions.includes('河北道'), 'inspect_place(755, 范阳) must return 河北道');
          const sushiRes = JSON.parse(mcpLines[3].result.content[0].text);
          assert.strictEqual(
            sushiRes.resolvedName,
            '徐州',
            'inspect_person(苏轼, stop=6) must return resolvedName="徐州"'
          );
          assert.strictEqual(
            sushiRes.person.events[7].site,
            '湖州',
            'inspect_person(苏轼, stop=6) event[7].site must be "湖州"'
          );
          const searchRes = JSON.parse(mcpLines[4].result.content[0].text);
          assert.strictEqual(searchRes.results[0].kind, 'city', 'search_atlas(长安) must rank city #1');
          for (const [index, { query, year, title }] of mcpPinyinCases.entries()) {
            const pinyinRes = JSON.parse(mcpLines[5 + index].result.content[0].text);
            assert(
              pinyinRes.results.some(item => item.kind === 'event' &&
                item.year === year && item.titleZh.includes(title)),
              `MCP search_atlas(${query}) must find the ${year} ${title} event`
            );
          }
          const chibiSearchRes = JSON.parse(mcpLines[5 + mcpPinyinCases.length].result.content[0].text);
          assert.strictEqual(chibiSearchRes.results[0].kind, 'story');
          assert.strictEqual(chibiSearchRes.results[0].storyKey, 'chibi');
          const houtangSearchRes = JSON.parse(mcpLines[6 + mcpPinyinCases.length].result.content[0].text);
          assert.strictEqual(houtangSearchRes.results[0].kind, 'polity');
          assert.strictEqual(houtangSearchRes.results[0].polityKey, 'houtang');
          const strStopRes = JSON.parse(mcpLines[7 + mcpPinyinCases.length].result.content[0].text);
          assert.strictEqual(strStopRes.resolvedName, '徐州', 'inspect_person(苏轼, stop="6") must accept string stop');
          const resultById = (id) => JSON.parse(mcpLines.find((r) => r.id === id).result.content[0].text);
          const comparison = resultById(103).person.events;
          const shared744 = comparison.filter((e) => e.year === 744 && e.isSharedEncounter);
          assert.deepStrictEqual(shared744.map((e) => e.site), ['Luoyang', 'Suiyang']);
          // The comparison starts with Du Fu, but the copied encounter in Suiyang displays
          // Li Bai's own journey text. Its citation must follow that text, not the first track.
          assert.deepStrictEqual(shared744.map((e) => e.citations[0].sourceKey), [
            'journey:dufu:744', 'journey:libai:744-2',
          ]);
          const suShiStops = resultById(104).person.events;
          const dengzhou = suShiStops.find((e) => e.year === 1085 && e.citations);
          const hangzhou = suShiStops.find((e) => e.year === 1089 && e.citations);
          assert.notStrictEqual(dengzhou.citations[0].note, hangzhou.citations[0].note);
          assert(!('url' in dengzhou.citations[0]), 'Never substitute a generic work URL');
          assert(!('url' in hangzhou.citations[0]), 'Never substitute a generic work URL');
          assert(resultById(105).person.events.every((e) => !('citations' in e)),
            'An opt-in request must not leak sources into a later default request');
        }

        // CUJ 40: English Mode Zero-CJK Leak & Clue Integrity Guard
        ctrl.locale = 'en';
        ctrl.searchIndex = null;
        const enIdx = ctrl._ensureSearchIndex();
        assertEnglishIndexHasNoCjk(enIdx, ControllerClass.PLACE_GAZETTEER);
        {
          // #969: exercise the contributor's actual indexing path without adding
          // any historical records. A translated name cannot fix an untranslated
          // modern location, and neither field may leak CJK into English results.
          const fixture = { name: '校验测试古地名', modern: '校验测试今地名', coord: [0, 0] };
          const savedGazetteer = sandbox.window.ATLAS_LORE_DATA.PLACE_GAZETTEER;
          const savedLocale = ctrl.enLocale;
          const savedIndex = ctrl.searchIndex;
          const testEntry = (translations) => {
            ctrl._setEnglishLocale({ ...savedLocale, dict: { ...savedLocale.dict, ...translations } });
            ctrl.searchIndex = null;
            const entry = ctrl._ensureSearchIndex().find((e) =>
              e.kind === 'gazetteer' && e.titleZh === fixture.name);
            assert(entry, 'Synthetic gazetteer entry must be indexed');
            return entry;
          };
          try {
            sandbox.window.ATLAS_LORE_DATA.PLACE_GAZETTEER = [...savedGazetteer, fixture];
            const nameOnly = testEntry({ [fixture.name]: 'Test site' });
            assert.strictEqual(nameOnly.titleEn, 'Test site');
            assert.strictEqual(nameOnly.subEn, 'Now ' + fixture.modern);
            assert.throws(
              () => assertEnglishIndexHasNoCjk([nameOnly], [fixture]),
              (error) => error.message.includes('EN_LOCALE.dict') &&
                error.message.includes('for "' + fixture.modern + '"')
            );
            const modernOnly = testEntry({ [fixture.modern]: 'Test modern place' });
            assert.throws(
              () => assertEnglishIndexHasNoCjk([modernOnly], [fixture]),
              (error) => error.message.includes('for "' + fixture.name + '"')
            );
            const translated = testEntry({
              [fixture.name]: 'Test site', [fixture.modern]: 'Test modern place',
            });
            assert.strictEqual(translated.subEn, 'Now Test modern place');
            assertEnglishIndexHasNoCjk([translated], [fixture]);
          } finally {
            sandbox.window.ATLAS_LORE_DATA.PLACE_GAZETTEER = savedGazetteer;
            ctrl._setEnglishLocale(savedLocale);
            ctrl.searchIndex = savedIndex;
          }
        }
        for (const qStr of ['741', '208 BCE', 'Taizong', 'Yongle', '贞观', '开元二十九年']) {
          const eraHits = ctrl._matchEraResults(qStr);
          assert(eraHits.length > 0, `_matchEraResults("${qStr}") must return hits`);
          for (const h of eraHits) {
            assert(
              !/[\u4e00-\u9fff]/.test(h.titleEn || '') && !/[\u4e00-\u9fff]/.test(h.subEn || ''),
              `Era hit for "${qStr}" leaked CJK in English fields: ${JSON.stringify({ titleEn: h.titleEn, subEn: h.subEn })}`
            );
          }
        }
        assert.strictEqual(ctrl.trTerm('函谷关'), 'Hangu Pass');
        {
          const savedLocDeck = ctrl.locale;
          ctrl.locale = 'zh-tw';
          ctrl._buildChallengeDeck();
          const twPass = ctrl._challengeBaseTiers[0].find((x) => x.settlement.passKey === 'hanguguan');
          assert(twPass && twPass.settlement.ancient === '函谷關', 'Expected zh-tw challenge base tier to localize Hangu Pass as 函谷關');
          ctrl.locale = 'zh';
          ctrl._buildChallengeDeck();
          const hansPass = ctrl._challengeBaseTiers[0].find((x) => x.settlement.passKey === 'hanguguan');
          assert(hansPass && hansPass.settlement.ancient === '函谷关', 'Expected zh challenge base tier to invalidate zh-tw cache and restore 函谷关');
          ctrl.locale = savedLocDeck;
        }
        assert.strictEqual(ctrl.trTerm('南郑'), 'Nanzheng');
        assert.strictEqual(ctrl.trTerm('刺史部'), 'Inspectorate Region');
        const donghanDyn = dynasties.find((d) => d.key === 'donghan');
        const nanzhengSettle = donghanDyn.settlements.find((s) => s.ancient.startsWith('南郑'));
        const clueEn = ctrl._sanitizeChallengeClue(
          ctrl.trTerm(nanzhengSettle.remark),
          nanzhengSettle,
          'Nanzheng'
        );
        assert(
          clueEn.includes('Hanzhong Commandery') && !clueEn.includes('this site'),
          `English quiz clue for Nanzheng must preserve "Hanzhong Commandery", got "${clueEn}"`
        );

        // Verify #map-key legend box re-renders cleanly after async i18n_dict.js load (en-pending -> en) with 0 CJK leaks
        const checkedEnTerms = new Set();
        const assertEnTermNoCjk = (rawTerm, ctxLabel) => {
          if (!rawTerm || checkedEnTerms.has(rawTerm)) return;
          checkedEnTerms.add(rawTerm);
          const enVal = ctrl.trTerm(rawTerm);
          assert(!/[\u4e00-\u9fff]/.test(enVal), `${ctxLabel}: "${enVal}"`);
        };
        for (const [sid, snap] of Object.entries(snapshots)) {
          if (snap.caption) {
            assertEnTermNoCjk(snap.caption, `Snapshot ${sid} caption leaked CJK in English mode`);
          }
          if (snap.note) {
            assertEnTermNoCjk(snap.note, `Snapshot ${sid} note leaked CJK in English mode`);
          }
          for (const pol of snap.polities || []) {
            if (pol.title) {
              assertEnTermNoCjk(pol.title, `Snapshot ${sid} polity "${pol.title}" leaked CJK in English mode`);
            }
          }
        }
        {
          const savedEn = ctrl.enLocale;
          const savedDoc = sandbox.document;
          const savedMapKey = ctrl.mapKey;
          const makeNode = (tag = 'div', text = '') => {
            let htmlVal = '';
            const n = {
              tag,
              className: '',
              textContent: text,
              style: {},
              children: [],
              get innerHTML() {
                return htmlVal;
              },
              set innerHTML(v) {
                htmlVal = String(v);
                if (v === '') this.children.length = 0;
              },
              get firstChild() {
                return this.children[0] || null;
              },
              appendChild(c) {
                this.children.push(c);
                return c;
              },
              addEventListener() {},
              setAttribute() {},
              classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
            };
            return n;
          };
          sandbox.document = {
            createElement: (tag) => makeNode(tag),
            createTextNode: (txt) => makeNode('#text', String(txt)),
          };
          ctrl.mapKey = makeNode('div');
          const zgSnap0 = snapshots.s_zhanguo_a;
          ctrl.dynastyIdx = 0;
          ctrl.year = -403;
          ctrl.locale = 'en';
          ctrl._setEnglishLocale({ strings: {}, dynasties: {}, milestones: {}, corridors: {}, dict: {} });
          ctrl._lastLegendSnap = null;
          ctrl._lastLegendKey = null;
          ControllerClass.prototype._renderLegendBox.call(ctrl, zgSnap0);
          assert(
            String(ctrl._lastLegendKey).includes(':en-pending:'),
            `Cold-boot _renderLegendBox before i18n_dict.js loads must tag _lastLegendKey with en-pending, got "${ctrl._lastLegendKey}"`
          );
          ctrl._setEnglishLocale(savedEn);
          ControllerClass.prototype._renderLegendBox.call(ctrl, zgSnap0);
          assert(
            String(ctrl._lastLegendKey).includes(':en:') &&
              !String(ctrl._lastLegendKey).includes('en-pending'),
            `Post-i18n _renderLegendBox must update _lastLegendKey to :en:, got "${ctrl._lastLegendKey}"`
          );
          const collectText = (n) => {
            if (!n) return '';
            let s = (n.textContent || '') + ' ' + (n.innerHTML || '');
            for (const c of n.children || []) s += ' ' + collectText(c);
            return s;
          };
          const legendRenderedText = collectText(ctrl.mapKey);
          sandbox.document = savedDoc;
          ctrl.mapKey = savedMapKey;
          assert(
            legendRenderedText.includes('Warring States') &&
              !legendRenderedText.includes('战国') &&
              !/[\u4e00-\u9fff]/.test(legendRenderedText),
            `#map-key after en-pending -> en transition must contain zero CJK characters, got "${legendRenderedText}"`
          );
        }

        // CUJ 41: Curated Atlas Enrichment (11 Textbook Events, 9 Household Figures & Dual Intersections, 7 Frontier Cities)
        ctrl.locale = 'zh';
        for (const [qText, expectedYear] of [
          ['五铢钱', -118],
          ['犯强汉者虽远必诛', -36],
          ['汉委奴国王', 57],
          ['至道十五路', 997],
          ['武经总要', 1044],
          ['葡萄牙', 1553],
          ['皇舆全览图', 1718],
          ['轮船招商局', 1872],
          ['保路', 1911],
        ]) {
          const evHits = ctrl._queryQuickSearch(qText);
          assert(
            evHits.some((h) => h.kind === 'event' && h.year === expectedYear),
            `Expected quick search "${qText}" to return event at year ${expectedYear}, got ${JSON.stringify(evHits.slice(0, 3))}`
          );
        }
        for (const [pKey, minStops] of [
          ['yanghu', 4],
          ['duyu', 6],
          ['zuti', 5],
          ['liukun', 5],
          ['zuchongzhi', 4],
          ['lidaoyuan', 4],
          ['shenkuo', 5],
          ['yeluchucai', 4],
          ['marcopolo', 5],
        ]) {
          const prof = loreData.PERSON_PROFILES.find((p) => p.key === pKey);
          assert(prof, `Missing curated PERSON_PROFILE "${pKey}"`);
          const stops = ctrl._collectPersonEvents(prof);
          assert(
            stops.length >= minStops,
            `Expected "${pKey}" to collect >=${minStops} stops, got ${stops.length}`
          );
        }
        // Exact five stops and their static source links remain present; 1075 geography is deferred.
        {
          const prof = loreData.PERSON_PROFILES.find((p) => p.key === 'shenkuo');
          const stops = ctrl._collectPersonEvents(prof);
          const { resolvePersonEventSourceKey } = require('../topics/pages/person');
          for (const [year, phrase] of [[1063, '许将榜'], [1072, '卫朴'], [1075, '使契丹图抄'], [1081, '石油烟煤'], [1088, '梦溪笔谈']]) {
            const id = `beisong:${year}`;
            const lm = loreData.PLACE_LANDMARK_EVENTS.find((e) => e.id === id);
            const stop = stops.find((e) => e.year === year && e.src === (year === 1088 ? 'M' : 'L') && e.textZh === lm.zh);
            assert(stop && stop.textZh.includes(phrase), `Missing corrected Shen Kuo stop ${id}`);
            if (year !== 1088) assert.deepStrictEqual(Array.from(stop.coord), Array.from(lm.coord));
            assert.strictEqual(resolvePersonEventSourceKey(prof, stop, new Map(), loreData), `${year === 1088 ? 'milestone' : 'event'}:${id}`);
            if (year === 1088) {
              const standalone = { ...stop, src: 'L', coord: lm.coord, textZh: lm.zh };
              assert.strictEqual(resolvePersonEventSourceKey(prof, standalone, new Map(), loreData), `event:${id}`);
            }
            assert(ctrl._queryQuickSearch(phrase).some((h) => h.kind === 'event' && h.year === year), phrase);
          }
        }
        ctrl.openPersonChronicle('羊祜,杜预', -1);
        assert(
          ctrl.activePerson &&
            ctrl.activePerson.isMulti &&
            ctrl.activePerson.sameTimeCount >= 2 &&
            ctrl.activePerson.events.filter((e) => e.isSharedEncounter).length >= 2,
          'openPersonChronicle("羊祜,杜预") must resolve >=2 shared Luoyang/Xiangyang stops'
        );
        ctrl.openPersonChronicle('祖逖,刘琨', -1);
        assert(
          ctrl.activePerson &&
            ctrl.activePerson.isMulti &&
            ctrl.activePerson.events.some((e) => e.isSharedEncounter && e.year === 298),
          'openPersonChronicle("祖逖,刘琨") must resolve their shared 298 CE Luoyang rooster-crow stop'
        );
        ctrl.closeGenealogyCard();
        for (const [dKey, ancName] of [
          ['tang', '姚州'],
          ['yuan', '澎湖巡检司'],
          ['ming', '乌思藏都司'],
          ['ming', '奴儿干都司'],
          ['ming', '大员'],
          ['qing', '乌里雅苏台'],
          ['qing', '科布多'],
        ]) {
          const dynObj = dynasties.find((d) => d.key === dKey);
          assert(
            dynObj && dynObj.settlements.some((s) => s.ancient === ancName),
            `Expected ${dKey} settlements to contain frontier anchor "${ancName}"`
          );
        }
        const qufuZg = dynasties[0].settlements.find((s) => s.ancient === '曲阜');
        assert(
          qufuZg && Array.isArray(qufuZg.capitalPeriods) && qufuZg.capitalPeriods[0][1] === -249,
          'Warring States Qufu must cap capitalPeriods at -249 BCE when Chu annexed Lu'
        );

        // Canonical place-name hygiene: zero parentheticals in s.ancient, STRATEGIC_PASSES.ancientZh, PLACE_GAZETTEER.name, and HISTORICAL_JOURNEYS.ancientZh
        for (const d of dynasties) {
          for (const s of d.settlements || []) {
            assert(
              !/[（()）]/.test(s.ancient),
              `Settlement ${d.key}:${s.ancient} must not contain parenthetical disambiguators in canonical ancient name`
            );
          }
        }
        for (const p of sandbox.window.ATLAS_LORE_DATA.STRATEGIC_PASSES || []) {
          assert(
            !/[（()）]/.test(p.ancientZh) && !/[（()）]/.test(p.ancientEn),
            `Strategic pass ${p.key} (${p.ancientZh} / ${p.ancientEn}) must not contain parentheticals`
          );
        }
        for (const g of sandbox.window.ATLAS_LORE_DATA.PLACE_GAZETTEER || []) {
          assert(
            !/[（()）]/.test(g.name),
            `Gazetteer entry ${g.name} must not contain parentheticals in canonical name`
          );
        }
        for (const j of sandbox.window.ATLAS_LORE_DATA.HISTORICAL_JOURNEYS || []) {
          for (const st of j.stops || []) {
            assert(
              !/[（()）]/.test(st.ancientZh) && !/[（()）]/.test(st.ancientEn),
              `Journey stop ${j.key}:${st.ancientZh} (${st.ancientEn}) must not contain parentheticals`
            );
          }
        }

        // Era-specific pass names (_passName) and settlement alias resolution
        const niangzi = sandbox.window.ATLAS_LORE_DATA.STRATEGIC_PASSES.find((p) => p.key === 'niangziguan');
        const wusheng = sandbox.window.ATLAS_LORE_DATA.STRATEGIC_PASSES.find((p) => p.key === 'wushengguan');
        const shanhai = sandbox.window.ATLAS_LORE_DATA.STRATEGIC_PASSES.find((p) => p.key === 'shanhaiguan');
        const meiguan = sandbox.window.ATLAS_LORE_DATA.STRATEGIC_PASSES.find((p) => p.key === 'meiguan');
        assert.strictEqual(ctrl._passName(niangzi, -403, 'zh'), '井陉关');
        assert.strictEqual(ctrl._passName(niangzi, -403, 'en'), 'Jingxing Pass');
        assert.strictEqual(ctrl._passName(niangzi, 741, 'zh'), '娘子关');
        assert.strictEqual(ctrl._passName(wusheng, -403, 'zh'), '冥阨');
        assert.strictEqual(ctrl._passName(wusheng, 1140, 'zh'), '武阳关');
        assert.strictEqual(ctrl._passName(wusheng, 1500, 'zh'), '武胜关');
        assert.strictEqual(ctrl._passName(shanhai, 755, 'zh'), '临渝关');
        assert.strictEqual(ctrl._passName(shanhai, 1644, 'zh'), '山海关');
        assert.strictEqual(ctrl._passName(meiguan, -210, 'zh'), '横浦关');
        assert.strictEqual(ctrl._passName(meiguan, 800, 'zh'), '梅关');

        // Era-specific pass locations (_passLocation): Yumen Pass (Han Dunhuang -> Sui-Tang Guazhou) and Hangu Pass (Qin Lingbao -> Han Xin'an)
        const yumenPass = sandbox.window.ATLAS_LORE_DATA.STRATEGIC_PASSES.find((p) => p.key === 'yumenguan');
        const hanguPass = sandbox.window.ATLAS_LORE_DATA.STRATEGIC_PASSES.find((p) => p.key === 'hanguguan');
        assert.deepStrictEqual(Array.from(ctrl._passLocation(yumenPass, -102).coord), [93.86, 40.35]);
        assert.strictEqual(ctrl._passLocation(yumenPass, -102).modernZh, '甘肃敦煌西北');
        assert.deepStrictEqual(Array.from(ctrl._passLocation(yumenPass, 611).coord), [96.35, 40.55]);
        assert.strictEqual(ctrl._passLocation(yumenPass, 611).modernZh, '甘肃瓜州东（双塔水库）');
        assert.deepStrictEqual(Array.from(ctrl._passLocation(hanguPass, -241).coord), [110.92, 34.63]);
        assert.deepStrictEqual(Array.from(ctrl._passLocation(hanguPass, -100).coord), [112.14, 34.73]);
        assert.strictEqual(ctrl._passLocation(hanguPass, -100).modernZh, '河南新安');
        const yumen611 = ctrl.resolvePlace('玉门关', 611);
        assert(yumen611 && yumen611.coord[0] === 96.35 && yumen611.coord[1] === 40.55, `Expected 玉门关 at 611 to resolve to [96.35,40.55], got ${JSON.stringify(yumen611)}`);
        const hangu100 = ctrl.resolvePlace('函谷关', 100);
        assert(hangu100 && hangu100.coord[0] === 112.14 && hangu100.coord[1] === 34.73, `Expected 函谷关 at 100 to resolve to [112.14,34.73], got ${JSON.stringify(hangu100)}`);
        const xihanDyn = ctrl.dynasties.find((d) => d.key === 'xihan');
        assert.notStrictEqual(
          ctrl._settlementMask(xihanDyn, -120),
          ctrl._settlementMask(xihanDyn, -100),
          '_settlementMask must change across -114 when Hangu Pass relocates from Lingbao to Xin\'an'
        );
        // Pinning a relocated pass site and switching dynasties keeps heading/lore bound to the pinned site
        const ymOldInTang = ctrl._findNearbyPass(93.86, 40.35, 30, 741);
        assert(ymOldInTang && ymOldInTang.pass.key === 'yumenguan' && ymOldInTang.loc.modernZh === '甘肃敦煌西北');
        const ymNewInHan = ctrl._findNearbyPass(96.35, 40.55, 30, -102);
        assert(ymNewInHan && ymNewInHan.pass.key === 'yumenguan' && ymNewInHan.loc.modernZh === '甘肃瓜州东（双塔水库）');
        const hgOldInHan = ctrl._findNearbyPass(110.92, 34.63, 30, -100);
        assert(hgOldInHan && hgOldInHan.pass.key === 'hanguguan' && hgOldInHan.loc.modernZh === '河南灵宝');

        for (const [aliasQ, yr, expAnc] of [
          ['鲁都', -403, '曲阜'],
          ['曾国', -403, '随'],
          ['东莱', -403, '之罘'],
          ['平江府', 1080, '苏州'],
          ['辑安（国内城）', 1800, '辑安'],
        ]) {
          const r = ctrl.resolvePlace(aliasQ, yr);
          assert(r && r.name === expAnc, `Expected alias "${aliasQ}" at ${yr} to resolve to "${expAnc}", got ${JSON.stringify(r)}`);
          const qHits = ctrl._queryQuickSearch(aliasQ);
          assert(qHits.some((h) => h.titleZh === expAnc), `Expected quick search "${aliasQ}" to hit "${expAnc}"`);
        }

        // CUJ 42: Search Empty-State Solo Preservation + Multi-Person (2–3 Person) Discovery
        ctrl.locale = 'zh';
        ctrl.searchIndex = null;
        const scPool = ctrl._getSearchShowcasePool();
        assert.strictEqual(
          ctrl.searchIndex,
          null,
          '_getSearchShowcasePool() must stay lightweight and avoid synchronously building searchIndex'
        );
        const allStoryProfiles = loreData.PERSON_PROFILES.filter((p) => p.isStory);
        const expectedPoolLen = 29 + allStoryProfiles.length;
        assert(
          scPool.length === expectedPoolLen && scPool[0].kind === 'person' && scPool[0].personKey === 'sushi',
          `Showcase pool must keep solo Su Shi at index 0 and auto-include all ${allStoryProfiles.length} stories (expected ${expectedPoolLen}, got ${scPool.length})`
        );
        for (const soloKey of [
          'sushi',
          'liuyu',
          'zhugeliang',
          'lishimin',
          'huoqubing',
          'qinshihuang',
          'libai',
          'yuefei',
          'caocao',
          'liubang',
          'xinqiji',
          'genghiskhan',
          'xuanzang',
          'zhuyuanzhang',
          'wangyangming',
          'zhangjuzheng',
          'kangxi',
          'maozedong',
          'zhangqian',
          'dufu',
          'xuxiake',
        ]) {
          const soloHit = scPool.find((item) => item.kind === 'person' && item.personKey === soloKey);
          assert(soloHit, `Showcase pool must include solo figure "${soloKey}"`);
          assert(
            !/[\u4e00-\u9fff]/.test(soloHit.titleEn) && !/[\u4e00-\u9fff]/.test(soloHit.subEn),
            `Solo showcase "${soloKey}" must have CJK-free English strings: ${soloHit.titleEn} / ${soloHit.subEn}`
          );
        }
        assert(
          appCode.includes('let showcaseIdx = -1;') &&
            appCode.includes('advanceShowcase: true'),
          'Search showcase must randomize initial index on first open and auto-advance when re-focused from hidden state'
        );
        for (const sp of allStoryProfiles) {
          const hit = scPool.find((item) => item.kind === 'story' && item.storyKey === sp.key);
          assert(hit && hit.subZh && hit.subEn, `Showcase pool must include storyline "${sp.key}" with bilingual subtitles`);
          assert(
            !hit.subZh.includes('史事始末') && !hit.subEn.includes('Storyline'),
            `Storyline showcase "${sp.key}" must omit redundant "史事始末" / "Storyline" from subtitle: ${hit.subZh} / ${hit.subEn}`
          );
          assert(
            !/[\u4e00-\u9fff]/.test(hit.titleEn) && !/[\u4e00-\u9fff]/.test(hit.subEn),
            `Storyline showcase "${sp.key}" must have CJK-free English strings: ${hit.titleEn} / ${hit.subEn}`
          );
        }
        // Synthetic new isStory profile must auto-enter the showcase pool without editing showcaseSpecs.
        const savedPoolCache = ctrl._showcasePoolCache;
        loreData.PERSON_PROFILES.push({
          key: '__synth_story__',
          zh: '合成测试史事',
          en: 'Synthetic Test Story',
          isStory: true,
          dynastyKey: 'ming',
          span: [1399, 1402],
          aliases: ['合成测试'],
          evCount: 10,
        });
        try {
          ctrl._showcasePoolCache = null;
          const nextPool = ctrl._getSearchShowcasePool();
          assert.strictEqual(
            nextPool.length,
            expectedPoolLen + 1,
            '_getSearchShowcasePool() must auto-append newly registered isStory profiles'
          );
          const synthHit = nextPool.find((item) => item.kind === 'story' && item.storyKey === '__synth_story__');
          assert(
            synthHit && synthHit.subZh.includes('1399—1402') && synthHit.subEn.includes('10 key scenes'),
            `Auto-included storyline must format bilingual summary fields: ${JSON.stringify(synthHit)}`
          );
        } finally {
          loreData.PERSON_PROFILES.pop();
          ctrl._showcasePoolCache = savedPoolCache;
        }
        for (const relicKey of ['qingming', 'yuxi']) {
          const rHit = scPool.find((item) => item.kind === 'person' && item.personKey === relicKey);
          assert(rHit && rHit.subZh && rHit.subEn, `Showcase pool must include relic "${relicKey}"`);
          assert(
            !/[\u4e00-\u9fff]/.test(rHit.titleEn) && !/[\u4e00-\u9fff]/.test(rHit.subEn),
            `Relic showcase "${relicKey}" must have CJK-free English strings: ${rHit.titleEn} / ${rHit.subEn}`
          );
          if (relicKey === 'qingming') {
            assert(
              !rHit.subZh.includes('历 10 朝') && !rHit.subEn.includes('Heshi Bi Jade'),
              `Qingming Scroll subtitle must not leak yuxi-specific metadata: ${rHit.subZh} / ${rHit.subEn}`
            );
          }
        }
        const qinStoryHit = scPool.find((item) => item.kind === 'story' && item.storyKey === 'qintongyi');
        assert(
          qinStoryHit.subZh.includes('前238—前221') && qinStoryHit.subEn.includes('238–221 BCE'),
          `BCE storyline subtitle must format negative years cleanly: ${qinStoryHit.subZh} / ${qinStoryHit.subEn}`
        );
        const kangxiHit = scPool.find((item) => item.kind === 'person' && item.personKey === 'kangxi');
        assert(
          kangxiHit && kangxiHit.subZh.includes('爱新觉罗·玄烨'),
          `Manchu figure subtitle must preserve full clan·given name without splitting on unspaced dot: ${kangxiHit && kangxiHit.subZh}`
        );
        for (const pairKey of [
          'libai,dufu',
          'libai,dufu,gaoshi',
          'caocao,liubei,sunquan',
          'yanghu,duyu',
          'zuti,liukun',
          'zhugeliang,simayi',
        ]) {
          const hit = scPool.find(
            (item) => item.kind === 'multi_person' && item.personKeys.join(',') === pairKey
          );
          assert(hit, `Showcase pool must include multi-person encounter "${pairKey}"`);
          assert(
            !/[\u4e00-\u9fff]/.test(hit.titleEn) && !/[\u4e00-\u9fff]/.test(hit.subEn),
            `Multi-person showcase "${pairKey}" must have CJK-free English strings: ${hit.titleEn} / ${hit.subEn}`
          );
        }
        const zhChips = Array.from(ctrl._getSearchSampleQueries());
        assert.deepStrictEqual(zhChips, ['长安', '函谷关', '贞观', '建康']);
        assert.strictEqual(ctrl._queryQuickSearch('长安')[0].kind, 'city');
        assert.strictEqual(ctrl._queryQuickSearch('函谷关')[0].kind, 'pass');
        assert.strictEqual(ctrl._queryQuickSearch('贞观')[0].kind, 'era');
        assert.strictEqual(ctrl._queryQuickSearch('建康')[0].kind, 'city');
        assert.strictEqual(ctrl._queryQuickSearch('霍去病')[0].kind, 'person');
        assert.strictEqual(ctrl._queryQuickSearch('安史之乱')[0].kind, 'story');
        assert.strictEqual(ctrl._queryQuickSearch('李白 杜甫')[0].kind, 'multi_person');
        assert(
          appCode.includes('let storyShowcaseIdx = -1;') &&
            appCode.includes("showcasePool.filter((item) => item.kind === 'story')") &&
            appCode.includes("showcasePool.filter((item) => item.kind === 'person')") &&
            appCode.includes('guideLi.appendChild(cycleBtn)') &&
            !appCode.includes('sr-eg-pill'),
          'Empty search showcase must partition into fixed storyline + person rows (no multi_person or .sr-eg-pill) with unified .sr-cycle-btn in guideLi'
        );
        assert(
          ctrl._searchPlaceholder(false).length <= 22 &&
            ctrl._searchPlaceholder(false).includes('史事') &&
            ctrl._searchPlaceholder(true).includes('李白 杜甫'),
          'Chinese compact placeholder must fit desktop pill, mention 史事, and expanded placeholder must hint dual-person syntax'
        );

        ctrl.locale = 'en';
        const enChips = Array.from(ctrl._getSearchSampleQueries());
        // English chips are short enough not to ellipsize next to the shuffle button.
        assert.deepStrictEqual(enChips, ["Chang'an", 'Hangu Pass', 'Zhenguan', 'Jiankang']);
        assert.strictEqual(ctrl._queryQuickSearch("Chang'an")[0].kind, 'city');
        assert.strictEqual(ctrl._queryQuickSearch('Hangu Pass')[0].kind, 'pass');
        assert.strictEqual(ctrl._queryQuickSearch('Zhenguan')[0].kind, 'era');
        assert.strictEqual(ctrl._queryQuickSearch('Jiankang')[0].kind, 'city');
        assert.strictEqual(ctrl._queryQuickSearch('Huo Qubing')[0].kind, 'person');
        assert.strictEqual(ctrl._queryQuickSearch('An-Shi Rebellion')[0].kind, 'story');
        assert.strictEqual(ctrl._queryQuickSearch('Li Bai, Du Fu')[0].kind, 'multi_person');
        assert(
          ctrl._searchPlaceholder(false).length <= 28,
          `English compact placeholder must fit the collapsed pill without ellipsis: ${ctrl._searchPlaceholder(false)}`
        );
        const enPairHit = ctrl._queryQuickSearch('Li Bai, Du Fu, Gao Shi')[0];
        assert(
          enPairHit &&
            enPairHit.kind === 'multi_person' &&
            enPairHit.titleEn === 'Li Bai × Du Fu × Gao Shi',
          `English multi-person chip "Li Bai, Du Fu, Gao Shi" must resolve cleanly to Li Bai × Du Fu × Gao Shi, got ${JSON.stringify(enPairHit)}`
        );
        assert(
          !/[\u4e00-\u9fff]/.test(ctrl._searchPlaceholder(false)) &&
            !/[\u4e00-\u9fff]/.test(ctrl._searchPlaceholder(true)),
          'English search placeholders must contain zero CJK characters'
        );
        const prevInnerWidth = sandbox.window.innerWidth;
        try {
          sandbox.window.innerWidth = 375;
          ctrl.locale = 'zh';
          assert(
            ctrl._searchPlaceholder(false).length <= 14 &&
              ctrl._searchPlaceholder(false).includes('史事') &&
              ctrl._searchPlaceholder(true).length <= 20,
            `Mobile ZH placeholders must fit 375px pill cleanly: ${ctrl._searchPlaceholder(false)} / ${ctrl._searchPlaceholder(true)}`
          );
          ctrl.locale = 'en';
          assert(
            ctrl._searchPlaceholder(false).length <= 24 &&
              ctrl._searchPlaceholder(true).length <= 42 &&
              !/[\u4e00-\u9fff]/.test(ctrl._searchPlaceholder(false)) &&
              !/[\u4e00-\u9fff]/.test(ctrl._searchPlaceholder(true)),
            `Mobile EN placeholders must fit 375px pill cleanly: ${ctrl._searchPlaceholder(false)} / ${ctrl._searchPlaceholder(true)}`
          );
        } finally {
          sandbox.window.innerWidth = prevInnerWidth;
        }
        ctrl.locale = 'zh';

        // Selecting prefecture/region search results (e.g. 朔州) must open Place Genealogy and frame mobile above the bottom sheet.
        {
          const saved = {
            innerWidth: sandbox.window.innerWidth,
            setTimeout: sandbox.setTimeout,
            year: ctrl.year,
            dynastyIdx: ctrl.dynastyIdx,
            camera: ctrl.camera,
            stopAutoplay: ctrl.stopAutoplay,
            clearCustomRoute: ctrl.clearCustomRoute,
            _clearQuickSearchInput: ctrl._clearQuickSearchInput,
            jumpToYear: ctrl.jumpToYear,
            _id: ctrl._id,
            grpPrefectures: ctrl.grpPrefectures,
            grpRegionLabels: ctrl.grpRegionLabels,
            _materializeDeferredPrefectures: ctrl._materializeDeferredPrefectures,
            _getViewportAspect: ctrl._getViewportAspect,
            _animateCameraTo: ctrl._animateCameraTo,
            _openGenealogy: ctrl._openGenealogy,
            _setHoveredPrefecture: ctrl._setHoveredPrefecture,
          };
          const genCalls = [];
          const camCalls = [];
          try {
            sandbox.window.innerWidth = 390;
            sandbox.setTimeout = () => 0;
            ctrl.camera = { x: 0, y: 0, w: 1000, h: 1200, zoom: 1 };
            ctrl.stopAutoplay = () => {};
            ctrl.clearCustomRoute = () => {};
            ctrl._clearQuickSearchInput = () => {};
            ctrl.jumpToYear = (y) => {
              ctrl.year = y;
              ctrl.dynastyIdx = ctrl._findDynastyIndex(y);
            };
            ctrl._id = (id) => (id === 'chk-prefectures' ? { checked: true } : null);
            ctrl.grpPrefectures = { classList: { remove() {} }, querySelector: () => null };
            ctrl.grpRegionLabels = { classList: { remove() {} } };
            ctrl._materializeDeferredPrefectures = () => false;
            ctrl._getViewportAspect = () => 1.2;
            ctrl._animateCameraTo = (cam) => camCalls.push(cam);
            ctrl._openGenealogy = (lng, lat, label) => genCalls.push([lng, lat, label]);
            ctrl._setHoveredPrefecture = () => {};

            ctrl.jumpToYear(1100);
            const prefHit = ctrl._queryQuickSearch('朔州').find((h) => h.kind === 'prefecture');
            assert(prefHit, 'Expected Northern Song 朔州 prefecture hit');
            ctrl._selectSearchResult(prefHit);

            ctrl.jumpToYear(383);
            const regHit = ctrl._queryQuickSearch('朔州').find((h) => h.kind === 'region');
            assert(regHit, 'Expected Eastern Jin 朔州 region hit');
            ctrl._selectSearchResult(regHit);

            assert.deepStrictEqual(genCalls, [
              [prefHit.coord[0], prefHit.coord[1], prefHit.titleZh],
              [regHit.coord[0], regHit.coord[1], regHit.titleZh],
            ]);
            for (const [idx, hit] of [prefHit, regHit].entries()) {
              const [, ty] = ctrl.projector.toScreen(hit.coord[0], hit.coord[1]);
              const cam = camCalls[idx];
              const yFrac = (ty - cam.y) / cam.h;
              assert(
                yFrac > 0.08 && yFrac < 0.35,
                `Mobile ${hit.kind} search hit must frame above bottom sheet (yFrac=${yFrac.toFixed(3)})`
              );
            }
          } finally {
            sandbox.window.innerWidth = saved.innerWidth;
            sandbox.setTimeout = saved.setTimeout;
            ctrl.year = saved.year;
            ctrl.dynastyIdx = saved.dynastyIdx;
            ctrl.camera = saved.camera;
            ctrl.stopAutoplay = saved.stopAutoplay;
            ctrl.clearCustomRoute = saved.clearCustomRoute;
            ctrl._clearQuickSearchInput = saved._clearQuickSearchInput;
            ctrl.jumpToYear = saved.jumpToYear;
            ctrl._id = saved._id;
            ctrl.grpPrefectures = saved.grpPrefectures;
            ctrl.grpRegionLabels = saved.grpRegionLabels;
            ctrl._materializeDeferredPrefectures = saved._materializeDeferredPrefectures;
            ctrl._getViewportAspect = saved._getViewportAspect;
            ctrl._animateCameraTo = saved._animateCameraTo;
            ctrl._openGenealogy = saved._openGenealogy;
            ctrl._setHoveredPrefecture = saved._setHoveredPrefecture;
          }
        }

        // CUJ 43: Polity focus — per-regime profile (割据/并立政权) inside the chronicle pane
        const polProfiles = loreData.POLITY_PROFILES || [];
        assert(polProfiles.length >= 105, `Expected >= 105 curated polity profiles, got ${polProfiles.length}`);
        const NON_DYNASTIC_POLITIES = new Set(['jiefangqu']);
        const polKeySet = new Set();
        for (const p of polProfiles) {
          assert(!polKeySet.has(p.key), `Duplicate polity key ${p.key}`);
          polKeySet.add(p.key);
          const nonDynastic = NON_DYNASTIC_POLITIES.has(p.key);
          assert(
            p.zh && p.en && (nonDynastic || (p.seatZh && p.seatEn)) && p.summaryZh && p.summaryEn && p.from <= p.to,
            `Polity ${p.key} must define bilingual name, seat, summary and a valid span`
          );
          assert(
            !/[\u4e00-\u9fff]/.test(`${p.en}${p.seatEn || ''}${p.summaryEn}${p.rulersEn || ''}`),
            `Polity ${p.key} English fields must be CJK-free`
          );
          const pDesc = { ...p, curated: true };
          assert(
            nonDynastic ? !ctrl._polityRulers(pDesc) : Boolean(ctrl._polityRulers(pDesc)),
            nonDynastic
              ? `Polity ${p.key} must not expose a ruler/dynasty lineage`
              : `Polity ${p.key} must expose non-empty ruler lineage via rulersZh/rulersEn or monarchPrefix`
          );
          const pEvents = ctrl._polityEvents(pDesc);
          assert(
            pEvents.length >= 3,
            `Curated polity ${p.key} (${p.zh}) must surface >= 3 historical events, got ${pEvents.length}`
          );
          if (!FAST_MODE) {
            assert(
              ctrl._polityStages({ ...p, curated: true }).length > 0,
              `Polity ${p.key} titles ${JSON.stringify(p.titles)} must be drawn on at least one snapshot within its window`
            );
          } else {
            const [mf, mt] = ctrl._polityWindow(p);
            const hasSnapPol = ctrl
              ._polityPhaseRuns()
              .some((r) => r.to >= mf && r.from <= mt && ctrl._polityPolsInSnap(p, snapshots[r.snapKey]).length > 0);
            assert(
              hasSnapPol,
              `Polity ${p.key} titles ${JSON.stringify(p.titles)} must be drawn on at least one snapshot within its window`
            );
          }
          for (const q of polProfiles) {
            if (q === p) continue;
            const shared = p.titles.filter((t) => q.titles.includes(t));
            if (!shared.length) continue;
            const [pf, pt] = ctrl._polityWindow(p);
            const [qf, qt] = ctrl._polityWindow(q);
            assert(pt < qf || qt < pf, `Polities ${p.key}/${q.key} share title ${shared} with overlapping year windows`);
          }
        }
        for (const [title, yr, expKey] of [
          ['宋', 450, 'liusong'],
          ['齐', -300, 'qi_state'],
          ['齐', 490, 'nanqi'],
          ['吴', 250, 'sunwu'],
          ['吴', 920, 'yangwu'],
          ['魏', -350, 'wei_state'],
          ['魏', 240, 'caowei'],
          ['晋', 910, 'houtang'],
        ]) {
          const r = ctrl._resolvePolity(title, yr);
          assert(r.curated && r.key === expKey, `Title "${title}" at ${yr} must resolve to ${expKey}, got ${r.key}`);
        }
        const bwDesc = ctrl._resolvePolity('北魏', 450);
        const bwEvents = ctrl._polityEvents(bwDesc);
        assert(ctrl._polityStages(bwDesc).length >= 5, 'Northern Wei must expose >= 5 distinct territorial stages');
        assert(
          bwEvents.length >= 10 && bwEvents.every((e) => e.year >= 386 && e.year <= 534) && bwEvents.some((e) => e.year === 439),
          `Northern Wei events must stay within 386–534 and include the 439 unification, got ${bwEvents.map((e) => e.year)}`
        );
        assert(ctrl._polityRulers(bwDesc).startsWith('道武帝 → 明元帝'), `Northern Wei rulers must derive from era tracks, got ${ctrl._polityRulers(bwDesc)}`);
        assert.strictEqual(ctrl._polityRulers(ctrl._resolvePolity('后周', 955)), '太祖郭威 → 世宗柴荣 → 恭帝柴宗训');
        assert(
          ctrl._polityRulers(ctrl._resolvePolity('宋', 450)).startsWith('武帝 → 少帝 → 文帝'),
          `Liu Song rulers must derive from monarchPrefix era spans, got ${ctrl._polityRulers(ctrl._resolvePolity('宋', 450))}`
        );
        for (const [title, yr, expKey] of [
          ['曹操', 205, 'caowei'],
          ['孙策', 198, 'sunwu'],
          ['沙州归义军', 920, 'guiyijun'],
          ['党项（定难军）', 900, 'xixia'],
          ['西凉', 405, 'xiliang_li'],
          ['清源军', 965, 'qingyuanjun'],
          ['伪齐', 1135, 'weiqi'],
        ]) {
          const r = ctrl._resolvePolity(title, yr);
          assert(r.curated && r.key === expKey, `Title "${title}" at ${yr} must resolve to ${expKey}, got ${r.key}`);
        }
        const dzDesc = ctrl._resolvePolity('董卓', 191);
        assert(
          !dzDesc.curated && dzDesc.from === 189 && dzDesc.to === 195 && dzDesc.keywords.includes('董卓'),
          `Uncurated warlord must derive its on-map span 189–195 and name keyword, got ${JSON.stringify(dzDesc)}`
        );
        assert(ctrl._polityEvents(dzDesc).length >= 3, 'Uncurated warlord must still surface related events');
        assert(
          ctrl._polityEvents(ctrl._resolvePolity('吐蕃', 750)).some((e) => e.year === 822),
          'Tubo polity events must include the 822 Changqing Treaty'
        );
        assert(
          ctrl._polityEvents(ctrl._resolvePolity('西夏', 1044)).some((e) => e.year === 1044),
          'Western Xia polity events must include the 1044 Qingli Peace'
        );
        assert(
          ctrl._polityEvents(ctrl._resolvePolity('赵', -260)).some((e) => e.year === -222),
          'Zhao polity events must include the 222 BCE fall of Dai'
        );
        const jinEvents = ctrl._polityEvents(ctrl._resolvePolity('金', 1127));
        assert(
          jinEvents.length >= 25 &&
            !jinEvents.some((e) =>
              ((e.milestone && e.milestone.headline) || (e.landmark && e.landmark.zh) || '').includes('金石书画')
            ),
          'Jurchen Jin polity events must exclude Li Qingzhao epigraphy false positive'
        );
        const evText = (e) => (e.milestone && e.milestone.headline) || (e.landmark && e.landmark.zh) || '';
        const dashunEvs = ctrl._polityEvents(ctrl._resolvePolity('大顺', 1644));
        assert(
          dashunEvs.length >= 5 && !dashunEvs.some((e) => evText(e).includes('建元大顺')),
          'Dashun polity events must exclude Zhang Xianzhong reign-era false positive'
        );
        const nxnEvs = ctrl._polityEvents(ctrl._resolvePolity('南匈奴', 100));
        assert(
          nxnEvs.length >= 3 && !nxnEvs.some((e) => /诛大将军窦宪|班超/.test(evText(e))),
          'Southern Xiongnu polity events must exclude Ban Chao and Dou Xian purge false positives'
        );
        const cjEvs = ctrl._polityEvents(ctrl._resolvePolity('成家', 30));
        assert(
          cjEvs.length >= 3 && !cjEvs.some((e) => evText(e).includes('刘永')),
          'Chengjia polity events must exclude Wu Han campaign against Liu Yong'
        );
        const mkEvs = ctrl._polityEvents(ctrl._resolvePolity('伪满洲国', 1932));
        assert(
          mkEvs.length >= 3 &&
            mkEvs.some((e) => evText(e).includes('江桥抗战')) &&
            !mkEvs.some((e) => evText(e).includes('收回台湾')),
          'Manchukuo polity events must include Jiangqiao and exclude Taiwan retrocession'
        );
        const whwEvs = ctrl._polityEvents(ctrl._resolvePolity('威海卫（英租）', 1900));
        assert(
          whwEvs.length >= 1 && !whwEvs.some((e) => evText(e).includes('戊戌六君子')),
          'Weihaiwei lease events must exclude Wuxu Six Martyrs false positive'
        );
        if (sandbox.window.ZH_HANT_CONV) {
          assert.strictEqual(
            sandbox.window.ZH_HANT_CONV.toHant('东察合台'),
            '東察合台',
            'ZH_HANT_CONV must preserve 察合台 in 東察合台'
          );
          assert.strictEqual(
            sandbox.window.ZH_HANT_CONV.toHant('清 · 被占地区'),
            '清 · 被佔地區',
            'ZH_HANT_CONV must convert 被占 to 被佔'
          );
        }
        const dynByKey = (k) => ctrl.dynasties.find((d) => d.key === k);
        for (const [title, dk, expMain] of [
          ['唐', 'tang', true],
          ['宋', 'beisong', true],
          ['汉', 'xihan', true],
          ['东晋', 'dongjin', true],
          ['南宋（闽广行朝）', 'nansong', true],
          ['中华民国', 'roc', true],
          ['唐（李渊）', 'sui', false],
          ['汉', 'qin', false],
          ['更始', 'xihan', false],
          ['南汉', 'beisong', false],
          ['魏', 'sanguo', false],
        ]) {
          assert.strictEqual(
            ctrl._isEraMainPolity(title, dynByKey(dk)),
            expMain,
            `"${title}" in ${dk} must ${expMain ? '' : 'not '}be the era's own regime`
          );
        }
        ctrl.locale = 'en';
        const xxRulersEn = ctrl._polityRulers(ctrl._resolvePolity('西夏', 1100));
        assert(
          xxRulersEn.startsWith('Emp. Jingzong → ') && !xxRulersEn.includes(' of W. Xia'),
          `English rulers must drop the repeated regime suffix, got ${xxRulersEn}`
        );
        ctrl.locale = 'zh';

        const polSaved = {};
        for (const k of ['_id', 'jumpToYear', '_zoomToPolity', '_renderLegendBox', 'toggleMobileChronicle', 'toggleChroniclePane', '_isMobileViewport', '_syncDocumentSeoMeta', 'year', 'dynastyIdx', 'grpPolities', 'lastRenderedSnap', 'paneCollapsed', 'eraFocus', '_closeLayersPopover', 'activeMilestone', 'playing', 'personTimer', 'mobileChronicleOpen', 'activePerson', 'activeTrace', 'activeCustomRoute', 'challenge']) {
          polSaved[k] = ctrl[k];
        }
        const polDocSaved = sandbox.document;
        const polMockEl = () => {
          let html = '';
          const el = {
            textContent: '', dataset: {}, scrollTop: 0, children: [],
            style: { setProperty() {}, removeProperty() {} },
            get innerHTML() { return html; },
            set innerHTML(v) { html = String(v); if (v === '') el.children.length = 0; },
            appendChild(c) { el.children.push(c); return c; },
            addEventListener() {}, setAttribute() {}, getAttribute() { return null; }, querySelector: () => null, querySelectorAll: () => [],
            classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
          };
          return el;
        };
        const polEls = new Map();
        try {
          ctrl._id = (id) => {
            if (!polEls.has(id)) polEls.set(id, polMockEl());
            return polEls.get(id);
          };
          sandbox.document = { createElement: () => polMockEl(), title: '' };
          ctrl.grpPolities = polMockEl();
          ctrl._zoomToPolity = () => {};
          ctrl._renderLegendBox = () => {};
          ctrl.toggleMobileChronicle = () => {};
          ctrl.toggleChroniclePane = () => {};
          ctrl._isMobileViewport = () => false;
          ctrl._syncDocumentSeoMeta = () => {};
          ctrl.paneCollapsed = false;
          ctrl._fullSnapshotsLoaded = true;
          // Mirror jumpToYear's pane contract: full re-render on dynasty change, highlight otherwise.
          // Call prototype methods directly; earlier CUJs leave instance-level stubs behind.
          const ctrlProto = Object.getPrototypeOf(ctrl);
          ctrl.jumpToYear = (y) => {
            const prev = ctrl.dynastyIdx;
            ctrl.year = y;
            ctrl.dynastyIdx = ctrl._findDynastyIndex(y);
            const cur = ctrl.dynasties[ctrl.dynastyIdx];
            ctrl.lastRenderedSnap = ctrl.snapshots[ctrl._resolveSnapKey(cur, y)];
            if (prev !== ctrl.dynastyIdx) ctrlProto._renderChroniclePane.call(ctrl, cur);
            else ctrlProto._highlightCurrentMilestone.call(ctrl, cur);
          };
          ctrl.activePolity = null;
          ctrl.jumpToYear(100);
          const ntDesc = ctrl.openPolityByKey('nantang');
          assert(ntDesc && ctrl.activePolity && ctrl.activePolity.key === 'nantang', 'openPolityByKey(nantang) must activate Southern Tang');
          assert(ctrl.year >= 937 && ctrl.year <= 975, `openPolityByKey must jump into Southern Tang's reign, got ${ctrl.year}`);
          assert.strictEqual(polEls.get('dynasty-title').textContent, '南唐');
          assert(polEls.get('dynasty-summary').textContent.includes('李煜'), 'Pane summary must show the curated Southern Tang history');
          const collectMockText = (node) =>
            (node ? String(node.textContent || '') : '') +
            ((node && node.children) || []).map(collectMockText).join('');
          const ntRows = polEls.get('dynasty-monarchs-list').children;
          assert.strictEqual(ntRows.length, 3, `Pane must render 3 Southern Tang rows in monarch table, got ${ntRows.length}`);
          assert.strictEqual(polEls.get('txt-monarchs-label').textContent, '历代帝王');
          assert(
            collectMockText(ntRows[0]).includes('烈祖') && collectMockText(ntRows[0]).includes('李昪'),
            'First Southern Tang monarch table row must include 烈祖 and 李昪'
          );
          assert(
            !polEls.get('polity-extra').innerHTML.includes('polity-rulers'),
            'Southern Tang must not duplicate rulers inline inside polity-extra'
          );
          assert(polEls.get('milestone-list').children.length >= 5, 'Pane must list Southern Tang related events');
          assert.strictEqual(polEls.get('txt-milestones-heading').textContent, '相关大事');
          ctrl.jumpToYear(970);
          assert(ctrl.activePolity && ctrl.activePolity.key === 'nantang', 'Polity focus must persist across a dynasty boundary inside its reign (五代 -> 北宋)');
          ctrl.jumpToYear(990);
          assert(!ctrl.activePolity, 'Polity focus must auto-exit once the timeline leaves its reign');
          assert.strictEqual(polEls.get('txt-milestones-heading').textContent, '重大事件');
          ctrl.jumpToYear(1100);
          ctrl.openPolity('西夏');
          assert(ctrl.activePolity.key === 'xixia', 'Legend click on 西夏 must open the Western Xia profile');
          ctrl.closePolity();
          assert(!ctrl.activePolity && polEls.get('dynasty-title').textContent === ctrl.dynastyName(ctrl.dynasties[ctrl.dynastyIdx]), 'closePolity must restore the era overview');
          ctrl.openPolity('西夏');
          const mainRes = ctrl.openPolity('宋');
          assert(
            mainRes === null && !ctrl.activePolity && polEls.get('dynasty-title').textContent === ctrl.dynastyName(ctrl.dynasties[ctrl.dynastyIdx]),
            'Clicking the era\'s own regime (宋 in 北宋) must return to the era overview, not open a fabricated rival profile'
          );
          ctrl.lastRenderedSnap = ctrl.snapshots[ctrl._resolveSnapKey(ctrl.dynasties[ctrl.dynastyIdx], ctrl.year)];
          assert.strictEqual(ctrl._eraFocusTitle(), '宋', 'Clicking the era regime must focus its realm on the map');
          ctrl.openPolity('西夏');
          assert(!ctrl.eraFocus && ctrl.activePolity.key === 'xixia', 'Opening a rival profile must drop the era-regime focus');
          ctrl.openPolity('宋');
          ctrl.clearEraFocus();
          assert(!ctrl.eraFocus && ctrl._eraFocusTitle() === null, 'Second click on the focused era chip must clear the focus');
          ctrl.openPolity('宋');
          ctrl.jumpToYear(1300);
          assert(!ctrl.eraFocus, 'Era-regime focus must not survive leaving its dynasty');
          ctrl.jumpToYear(1100);
          ctrl._closeLayersPopover = () => false;
          Object.assign(ctrl, { activeMilestone: null, playing: false, personTimer: null, mobileChronicleOpen: false, activePerson: null, activeTrace: null, activeCustomRoute: null, challenge: null });
          polEls.set('genealogy-card', { ...polMockEl(), classList: { add() {}, remove() {}, toggle() {}, contains: (c) => c === 'is-hidden' } });
          ctrl.openPolity('西夏');
          assert(ctrl._dismissTopOverlay() === true && !ctrl.activePolity, 'Escape must exit a regime profile');
          ctrl.openPolity('宋');
          assert(ctrl._dismissTopOverlay() === true && !ctrl.eraFocus, 'Escape must clear the era-regime focus');
          // Role-aware fallback copy and ruler-row labels
          assert(
            ctrl.openPolityByKey('nantang') && polEls.get('txt-monarchs-label').textContent === '历代帝王',
            'Imperial dynasty nantang must use 历代帝王 table label'
          );
          assert(
            ctrl.openPolityByKey('chengjia') && polEls.get('polity-extra').innerHTML.includes('>帝系<'),
            'Inline imperial regime chengjia must still use 帝系 label'
          );
          ctrl.openPolityByKey('manchukuo');
          assert(polEls.get('polity-extra').innerHTML.includes('>统治<'), 'Occupation regime manchukuo must use 统治 label');
          ctrl.openPolityByKey('anxi_duhufu');
          assert(polEls.get('polity-extra').innerHTML.includes('>历任<'), 'Protectorate anxi_duhufu must use 历任 label');
          ctrl.openPolityByKey('beiyang_zhixi');
          assert(polEls.get('polity-extra').innerHTML.includes('>主政<'), 'Warlord clique beiyang_zhixi must use 主政 label');
          ctrl.jumpToYear(1900);
          ctrl.openPolity('威海卫（英租）');
          assert(
            polEls.get('dynasty-seat').textContent.includes('近代租借地') &&
              !polEls.get('dynasty-seat').textContent.includes('并立政权'),
            `Weihaiwei must render leased territory copy, got ${polEls.get('dynasty-seat').textContent}`
          );
          ctrl.openPolity('台湾（日占）');
          assert(
            polEls.get('dynasty-seat').textContent.includes('被占地区'),
            `Japanese-occupied Taiwan must render occupied territory copy, got ${polEls.get('dynasty-seat').textContent}`
          );
          ctrl.jumpToYear(1730);
          ctrl.openPolity('西藏');
          assert(
            polEls.get('dynasty-seat').textContent.includes('边疆辖区') &&
              !polEls.get('dynasty-seat').textContent.includes('并立政权'),
            `Qing Tibet Amban must render frontier jurisdiction copy, got ${polEls.get('dynasty-seat').textContent}`
          );
          ctrl.jumpToYear(1915);
          ctrl.openPolity('外蒙古（自治）');
          assert(
            polEls.get('dynasty-seat').textContent.includes('边疆自治地区'),
            `Outer Mongolia must render autonomous frontier copy, got ${polEls.get('dynasty-seat').textContent}`
          );
          // P2 regressions: zhangchu/xichu split, mingzheng rulers, title slashes/commas, EN dict, uncuratedExtraKws cleanup
          const zcProf = loreData.POLITY_PROFILES.find((p) => p.key === 'zhangchu');
          const xcProf = loreData.POLITY_PROFILES.find((p) => p.key === 'xichu');
          assert(
            zcProf && zcProf.from === -209 && zcProf.to === -206 && zcProf.titles.includes('楚（张楚 · 怀王）'),
            'zhangchu profile must cover -209..-206 and own Chu (Zhangchu / King Huai) titles'
          );
          assert(
            xcProf && xcProf.from === -206 && xcProf.to === -202 && !xcProf.matchFrom && xcProf.titles.length === 1 && xcProf.titles[0] === '西楚',
            'xichu profile must cover -206..-202 without overlapping -209 Zhangchu stage'
          );
          const zcEvents = ctrl._polityEvents(zcProf);
          const xcEvents = ctrl._polityEvents(xcProf);
          const evPayloadText = (e) => JSON.stringify(e.milestone || e.landmark || {});
          assert(
            zcEvents.length >= 3 && zcEvents.some((e) => e.year === -209 && /大泽乡|陈胜/.test(evPayloadText(e))),
            `zhangchu must collect >=3 events including 209 BCE Dazexiang/Chen Sheng, got ${zcEvents.length}`
          );
          assert(
            ctrl._polityStages(zcProf).length === 2,
            'zhangchu must span 2 map stages (s_qin_c and s_qin_d)'
          );
          assert(
            xcEvents.length >= 3 && !xcEvents.some((e) => e.year === -209),
            `xichu must collect >=3 events without -209 Zhangchu leakage, got ${xcEvents.length}`
          );
          const mzSummary = loreData.POLITY_SUMMARIES && loreData.POLITY_SUMMARIES.mingzheng;
          assert(
            mzSummary && mzSummary.rulersZh.includes('延平王郑经') && !mzSummary.rulersZh.includes('潮王郑经'),
            'mingzheng rulersZh must use inherited title 延平王郑经 rather than 潮王郑经'
          );
          for (const wsKey of ['qin_state', 'han_state', 'yan_state', 'zhao_state']) {
            const s = loreData.POLITY_SUMMARIES && loreData.POLITY_SUMMARIES[wsKey];
            assert(s && s.rulersZh && s.rulersEn, `${wsKey} must define rulersZh and rulersEn`);
            const zhCount = s.rulersZh.split('→').length;
            const enCount = s.rulersEn.split('→').length;
            assert.strictEqual(zhCount, enCount, `${wsKey} rulersZh (${zhCount}) and rulersEn (${enCount}) counts must match`);
          }
          assert(
            loreData.POLITY_SUMMARIES.qin_state.rulersZh.includes('惠公 → 出公 → 献公 → 孝公'),
            'qin_state rulersZh must include Dukes Hui, Chu, and Xian before Duke Xiao'
          );
          assert(
            loreData.POLITY_SUMMARIES.han_state.rulersZh.includes('哀侯 → 懿侯 → 昭侯'),
            'han_state rulersZh must include Marquis Yi between Marquis Ai and Marquis Zhao'
          );
          const qinStateEvs = ctrl._polityEvents(ctrl._resolvePolity('秦', -380));
          assert(
            !qinStateEvs.some((e) => e.year === -400) && !qinStateEvs.some((e) => e.year === -300),
            'qin_state events must exclude -400 (先秦) and -300 (秦开) false positives'
          );
          assert(
            qinStateEvs.some((e) => e.year === -239),
            'qin_state events must still include -239 (秦相吕不韦…先秦百家思想)'
          );
          const yanStateEvs = ctrl._polityEvents(ctrl._resolvePolity('燕', -280));
          assert(
            !yanStateEvs.some((e) => e.year === -223),
            'yan_state events must exclude -223 (项燕) false positive'
          );
          const polMonarchsMap = loreData.POLITY_MONARCHS || {};
          const polMonarchKeys = Object.keys(polMonarchsMap);
          assert.strictEqual(polMonarchKeys.length, 46, `Expected 46 POLITY_MONARCHS entries, got ${polMonarchKeys.length}`);
          const regionalTracks = loreData.REGIONAL_ERA_TRACKS || [];
          const personKeySet = new Set((loreData.PERSON_PROFILES || []).map((p) => p && p.key).filter(Boolean));
          for (const mk of polMonarchKeys) {
            const prof = polProfiles.find((p) => p.key === mk);
            assert(prof, `POLITY_MONARCHS key ${mk} must exist in POLITY_PROFILES`);
            assert(
              !(Array.isArray(prof.monarchPrefix) && prof.monarchPrefix.length),
              `POLITY_MONARCHS key ${mk} must not collide with monarchPrefix`
            );
            const trackHit = regionalTracks.find(
              (t) =>
                (t.polities || []).some((pt) => (prof.titles || []).includes(pt)) &&
                t.spans.length &&
                t.spans[0][0] <= prof.to &&
                t.until >= prof.from
            );
            assert(
              !trackHit,
              `POLITY_MONARCHS key ${mk} must not overlap REGIONAL_ERA_TRACKS (${trackHit && trackHit.regime})`
            );
            const rows = polMonarchsMap[mk];
            assert(Array.isArray(rows) && rows.length >= 2, `POLITY_MONARCHS.${mk} must have >= 2 entries`);
            for (const row of rows) {
              const [f, t, titleZh, en, , explicitKey] = row;
              assert(
                Number.isInteger(f) && Number.isInteger(t) && f <= t && titleZh && en,
                `POLITY_MONARCHS.${mk} entry ${JSON.stringify(row)} has invalid span or empty labels`
              );
              assert(
                !/[\u4e00-\u9fff]/.test(en),
                `POLITY_MONARCHS.${mk} English label "${en}" must be CJK-free`
              );
              if (explicitKey) {
                assert(personKeySet.has(explicitKey), `POLITY_MONARCHS.${mk} explicitKey "${explicitKey}" not found`);
              }
            }
          }
          const qinDesc = ctrl._resolvePolity('秦', -380);
          const qinMonarchs = ctrl._getPolityMonarchs(qinDesc);
          assert.strictEqual(qinMonarchs.length, 11, `qin_state must list 11 monarchs, got ${qinMonarchs.length}`);
          assert.strictEqual(ctrl._polityMonarchLabel(qinDesc), '历代君主');
          assert(
            qinMonarchs.find((m) => m.titleZh === '孝公')?.personKey === 'qinxiaogong' &&
              qinMonarchs.find((m) => m.titleZh === '昭襄王')?.personKey === 'qinzhaoxiangwang' &&
              qinMonarchs.find((m) => m.titleZh === '秦王政')?.personKey === 'qinshihuang',
            'qin_state must link qinxiaogong, qinzhaoxiangwang, and qinshihuang'
          );
          const qianqinDesc = ctrl._resolvePolity('前秦', 380);
          const qianqinMonarchs = ctrl._getPolityMonarchs(qianqinDesc);
          assert.strictEqual(qianqinMonarchs.length, 6, `qianqin must list 6 monarchs, got ${qianqinMonarchs.length}`);
          assert.strictEqual(ctrl._polityMonarchLabel(qianqinDesc), '历代帝王');
          assert.strictEqual(qianqinMonarchs.find((m) => m.personalName === '苻坚')?.personKey, 'fujian');
          const nantangMonarchs = ctrl._getPolityMonarchs(ctrl._resolvePolity('南唐', 970));
          assert.strictEqual(nantangMonarchs.length, 3);
          assert.strictEqual(nantangMonarchs.find((m) => m.personalName === '李煜')?.personKey, 'liyu_nt');
          const qianshuMonarchs = ctrl._getPolityMonarchs(ctrl._resolvePolity('前蜀', 915));
          assert.strictEqual(
            qianshuMonarchs.find((m) => m.personalName === '王建')?.personKey || null,
            null,
            'Former Shu Wang Jian must not accidentally link to Qin general wangjian'
          );
          for (const [skipTitle, skipYr] of [
            ['伪满洲国（日占）', 1932],
            ['台湾（荷占）', 1640],
            ['关内日占区', 1940],
            ['吐谷浑', 500],
            ['蜀', -350],
            ['闽越', -150],
          ]) {
            const skipDesc = ctrl._resolvePolity(skipTitle, skipYr);
            assert.strictEqual(
              ctrl._getPolityMonarchs(skipDesc).length,
              0,
              `${skipTitle} (${skipYr}) must not render an imperial/monarch table`
            );
          }
          for (const [tTitle, tYr, expLen, expLabel, expName, expKey] of [
            ['南越', -180, 5, '历代君主', '赵佗', 'zhaotuo'],
            ['吐蕃', 641, 9, '历代君主', '松赞干布', 'songzanganbu'],
            ['南诏', 794, 10, '历代君主', '', null],
            ['大理', 1120, 23, '历代帝王', '', null],
            ['南明', 1650, 4, '历代帝王', '', null],
            ['明郑', 1662, 3, '历代君主', '郑成功', 'zhengchenggong'],
            ['北元', 1370, 3, '历代帝王', '妥懽帖睦尔', 'yuanshundi'],
          ]) {
            const tDesc = ctrl._resolvePolity(tTitle, tYr);
            const tMonarchs = ctrl._getPolityMonarchs(tDesc);
            assert.strictEqual(tMonarchs.length, expLen, `${tTitle} must list ${expLen} monarchs, got ${tMonarchs.length}`);
            assert.strictEqual(ctrl._polityMonarchLabel(tDesc), expLabel, `${tTitle} must use label ${expLabel}`);
            if (expKey) {
              assert(
                tMonarchs.some((m) => (m.personalName === expName || m.titleZh === expName) && m.personKey === expKey),
                `${tTitle} must link ${expName} to ${expKey}`
              );
            }
          }
          // The Nanyue overview distinguishes the domestic title from diplomatic titulature.
          ctrl.jumpToYear(-180);
          ctrl.openPolity('南越');
          assert.strictEqual(ctrl.activePolity.key, 'nanyue');
          assert(polEls.get('dynasty-summary').textContent.includes('对汉称王，国内仍沿用帝号'));
          ctrl.locale = 'en';
          ctrlProto._renderChroniclePane.call(ctrl, ctrl.dynasties[ctrl.dynastyIdx]);
          assert(polEls.get('dynasty-summary').textContent.includes('retained the imperial title at home while addressing Han as king'));
          ctrl.locale = 'zh';
          ctrl.closePolity();
          // The Song overview preserves the 286 BCE conquest year and attributes the tripartite campaign to the Shiji account.
          ctrl.jumpToYear(-300);
          ctrl.openPolityByKey('song_state');
          assert.strictEqual(ctrl.activePolity.key, 'song_state');
          assert(polEls.get('dynasty-summary').textContent.includes('前286年齐灭宋；《史记·宋微子世家》另载齐、魏、楚伐宋并三分其地'));
          ctrl.locale = 'en';
          ctrlProto._renderChroniclePane.call(ctrl, ctrl.dynasties[ctrl.dynastyIdx]);
          assert(polEls.get('dynasty-summary').textContent.includes('Qi conquered Song in 286 BCE; the Shiji’s account of Song’s ruling house also records a campaign and partition by Qi, Wei and Chu'));
          ctrl.locale = 'zh';
          ctrl.closePolity();
          // Bare-name monarch with personKey (松赞干布) must render as clickable link in Chinese mode
          const prevLocaleSaved = ctrl.locale;
          try {
            ctrl.locale = 'zh';
            ctrl.openPolityByKey('tubo');
            const tuboFirstRow = polEls.get('dynasty-monarchs-list').children[0];
            const firstNameGroup = tuboFirstRow && tuboFirstRow.children[0];
            const firstNameEl = firstNameGroup && firstNameGroup.children[0];
            assert(
              firstNameEl && firstNameEl.className === 'monarch-person-link' && firstNameEl.textContent === '松赞干布',
              'Bare-name monarch 松赞干布 must render as a clickable monarch-person-link in Chinese mode'
            );
          } finally {
            ctrl.locale = prevLocaleSaved;
          }
          for (const [sid, snap] of Object.entries(snapshots)) {
            for (const pol of snap.polities || []) {
              assert(
                !/\//.test(pol.title || ''),
                `Polity title "${pol.title}" in ${sid} must not contain /`
              );
            }
          }
          assert(
            snapshots.s_roc_w3.polities.some((p) => p.title === '外蒙古（自治 · 苏控）') &&
              snapshots.s_sui_c.polities.some((p) => p.title === '西海等四郡'),
            's_roc_w3 must use 外蒙古（自治 · 苏控） and s_sui_c must use 西海等四郡'
          );
          assert(
            enLocale.dict['外蒙古（自治 · 苏控）'] &&
              enLocale.dict['西海等四郡'] &&
              (enLocale.dict['西域都护（伊吾、南道）'] || '').includes('Yiwu'),
            'EN dict must cover 外蒙古（自治 · 苏控）, 西海等四郡, and Yiwu in 西域都护（伊吾、南道）'
          );
          for (const [title, yr, forbiddenRegex] of [
            ['吴（杜伏威）', 620, /李渊|瓦岗/],
            ['秦（薛举）', 618, /李渊|大兴/],
            ['凉（李轨）', 618, /李渊/],
            ['晋系（阎锡山）', 1925, /直皖战争|直奉战争/],
            ['新疆（杨增新）', 1925, /北伐/],
            ['川滇黔军阀（刘湘、唐继尧）', 1925, /北伐/],
          ]) {
            const uEvs = ctrl._polityEvents(ctrl._resolvePolity(title, yr));
            assert(
              !uEvs.some((e) => forbiddenRegex.test(evPayloadText(e))),
              `Uncurated polity ${title} must not leak unrelated events matching ${forbiddenRegex}`
            );
          }
          ctrl.closePolity();
        } finally {
          for (const [k, v] of Object.entries(polSaved)) ctrl[k] = v;
          sandbox.document = polDocSaved;
          ctrl.activePolity = null;
        }

        const ntHit = ctrl._queryQuickSearch('南唐')[0];
        assert(ntHit && ntHit.kind === 'polity' && ntHit.polityKey === 'nantang', `Search 南唐 must rank the regime first, got ${JSON.stringify(ntHit && ntHit.titleZh)}`);
        const tbHit = ctrl._queryQuickSearch('拓跋魏').find((h) => h.kind === 'polity');
        assert(tbHit && tbHit.polityKey === 'beiwei', 'Alias 拓跋魏 must resolve to Northern Wei');
        ctrl.locale = 'en';
        const enPolHit = ctrl._queryQuickSearch('Southern Tang')[0];
        assert(enPolHit && enPolHit.polityKey === 'nantang', 'English search "Southern Tang" must resolve to the regime');
        ctrl.locale = 'zh';
      } finally {
        sandbox.window.history = origHistory;
        sandbox.location.search = origSearch;
        sandbox.location.hash = origHash;
        ctrl.locale = origLocale;
      }
    }

  // CUJ 46: Default-View Reset Camera Auto-Hide, Topic Link Affordance & Desktop-Split / Mobile-Merged Header Menu
  {
    assert(
      !indexHtml.includes('github-pill-group') &&
        !indexHtml.includes('locale-pill-group') &&
        indexHtml.includes('id="act-locale-menu"') &&
        indexHtml.includes('id="locale-popover"') &&
        ['data-locale="zh"', 'data-locale="zh-tw"', 'data-locale="en"'].every((k) => indexHtml.includes(k)) &&
        indexHtml.includes('id="act-github-star"') &&
        indexHtml.includes('id="act-more-menu"') &&
        indexHtml.includes('more-menu-btn') &&
        indexHtml.includes('id="lnk-more-github"') &&
        indexHtml.includes('more-mobile-only') &&
        /<a id="lnk-dynasty-topic"[^>]*>图志<\/a>/.test(indexHtml),
      'index.html must use compact #act-locale-menu + #locale-popover, split #act-github-star and #act-more-menu on desktop, merge #lnk-more-github into #more-popover on mobile, and keep #lnk-dynasty-topic text clean without arrows'
    );
    assert(
      cssSrc.includes('#viewport-frame.is-camera-moved .canvas-reset-btn') &&
        cssSrc.includes('.locale-popover') &&
        cssSrc.includes('.more-pop-link.more-mobile-only'),
      'css/style.css must gate #act-reset-camera visibility via .is-camera-moved, style .locale-popover, and show .more-mobile-only menu items on <= 640px mobile'
    );

    const toggled = new Set();
    const vpStub = {
      classList: {
        contains: (c) => toggled.has(c),
        add: (...items) => items.forEach((c) => toggled.add(c)),
        remove: (...items) => items.forEach((c) => toggled.delete(c)),
        toggle: (c, force) => {
          const on = force === undefined ? !toggled.has(c) : Boolean(force);
          if (on) toggled.add(c);
          else toggled.delete(c);
          return on;
        },
      },
    };
    const proto = Object.getPrototypeOf(ctrl);
    const camCtrl = Object.assign(Object.create(proto), {
      viewportFrame: vpStub,
      _stageWrap: null,
      svg: {
        classList: { add() {}, remove() {}, contains: () => false },
        setAttribute() {},
      },
      hoverTip: { classList: { add() {}, remove() {} } },
      _cancelPendingHover() {},
      _clearHoveredPrefecture() {},
      _getUnscaledSvgRect: () => ({ left: 0, top: 0, width: 1200, height: 840 }),
      _rescaleSvgTypography() {},
      _updateScaleBar() {},
      _scheduleTerrainTiles() {},
      _id: () => null,
      _syncMobileOverlayState() {},
      activeMilestone: null,
      activeCustomRoute: null,
      flyRaf: null,
      _camRaf: null,
      _lastCameraViewBox: null,
    });
    camCtrl.camera = camCtrl._getDefaultCamera();
    camCtrl._applyCamera(true);
    assert.strictEqual(
      toggled.has('is-camera-moved'),
      false,
      'Reset camera button must remain hidden on initial default camera'
    );

    camCtrl.camera = { ...camCtrl._getDefaultCamera(), w: 300, h: 252, zoom: 1000 / 300 };
    camCtrl._applyCamera(false);
    clearTimeout(camCtrl._cameraSettleTimer);
    assert.strictEqual(
      toggled.has('is-camera-moved'),
      true,
      'Zooming away from default camera must reveal #act-reset-camera via .is-camera-moved'
    );

    camCtrl.camera = camCtrl._getDefaultCamera();
    camCtrl.activeCustomRoute = [{ ancient: '长安' }];
    camCtrl._syncResetCameraUi();
    assert.strictEqual(
      toggled.has('is-camera-moved'),
      true,
      'An active custom route must keep #act-reset-camera visible even when camera matches default bounds'
    );

    camCtrl.clearCustomRoute();
    assert.strictEqual(
      toggled.has('is-camera-moved'),
      false,
      'Clearing an active custom route while at default camera must hide #act-reset-camera'
    );

    const locClasses = new Set(['is-hidden']);
    const locBtnClasses = new Set();
    const locAttrs = { 'aria-expanded': 'false' };
    const makePopItem = (code) => {
      const cls = new Set(code === 'zh' ? ['is-selected'] : []);
      const attrs = { 'aria-checked': code === 'zh' ? 'true' : 'false' };
      return {
        dataset: { locale: code },
        classList: {
          toggle: (c, f) => (f ? cls.add(c) : cls.delete(c)),
          contains: (c) => cls.has(c),
        },
        setAttribute: (k, v) => {
          attrs[k] = v;
        },
        getAttribute: (k) => attrs[k],
      };
    };
    const locItems = ['zh', 'zh-tw', 'en'].map(makePopItem);
    const locPopoverStub = {
      classList: {
        contains: (c) => locClasses.has(c),
        add: (c) => locClasses.add(c),
        remove: (c) => locClasses.delete(c),
      },
      querySelectorAll: () => locItems,
    };
    const locBtnStub = {
      classList: {
        contains: (c) => locBtnClasses.has(c),
        add: (c) => locBtnClasses.add(c),
        remove: (c) => locBtnClasses.delete(c),
      },
      setAttribute: (k, v) => {
        locAttrs[k] = v;
      },
    };
    const locMap = { 'locale-popover': locPopoverStub, 'act-locale-menu': locBtnStub };
    const locCtrl = Object.assign(Object.create(proto), {
      locale: 'en',
      _id: (id) => locMap[id] || null,
    });
    locCtrl._zh = (s) => s;
    locPopoverStub.classList.remove('is-hidden');
    locBtnStub.classList.add('is-active');
    locAttrs['aria-expanded'] = 'true';
    assert.strictEqual(proto._closeLocalePopover.call(locCtrl), true, '_closeLocalePopover must close an open #locale-popover');
    assert(locPopoverStub.classList.contains('is-hidden') && !locBtnStub.classList.contains('is-active') && locAttrs['aria-expanded'] === 'false', 'Closing #locale-popover must reset classes and aria-expanded');
    locPopoverStub.querySelectorAll().forEach((item) => {
      const active = item.dataset.locale === 'en';
      item.classList.toggle('is-selected', active);
      item.setAttribute('aria-checked', active ? 'true' : 'false');
    });
    assert(
      !locItems[0].classList.contains('is-selected') &&
        locItems[2].classList.contains('is-selected') &&
        locItems[2].getAttribute('aria-checked') === 'true',
      'Selecting en in #locale-popover must update is-selected and aria-checked'
    );
  }

  // Cold-boot behavior without lazy js/atlas_person.js, js/atlas_genealogy.js, or js/atlas_api.js attached yet
  {
    const coldSandbox = {
      console,
      addEventListener: () => {},
      ATLAS_LORE_DATA: {
        PERSON_PROFILES: loreData.PERSON_PROFILES,
        CHINESE_ERA_SPANS: loreData.CHINESE_ERA_SPANS,
        REGIONAL_ERA_TRACKS: loreData.REGIONAL_ERA_TRACKS,
        PLACE_GAZETTEER: loreData.PLACE_GAZETTEER,
      },
    };
    coldSandbox.window = coldSandbox;
    vm.createContext(coldSandbox);
    for (const rel of ['js/app.js', 'js/atlas_search.js']) {
      vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), coldSandbox, {
        filename: path.basename(rel),
      });
    }
    const ColdClass = coldSandbox.window.HistoricalAtlasController;
    assert.strictEqual(typeof ColdClass.prototype._buildPersonTracksAndEvents, 'undefined');
    assert.strictEqual(typeof ColdClass.prototype.openGenealogyAt, 'undefined');
    assert.strictEqual(typeof ColdClass.prototype.openPolity, 'undefined');
    assert.strictEqual(typeof ColdClass.prototype.openPolityByKey, 'undefined');
    assert.strictEqual(typeof ColdClass.prototype._renderPolityPane, 'undefined');
    assert.strictEqual(typeof ColdClass.prototype.openPersonChronicle, 'undefined');
    assert.strictEqual(typeof ColdClass.prototype.locate, 'undefined');
    assert.strictEqual(typeof ColdClass.prototype.resolvePlace, 'undefined');
    assert.strictEqual(typeof ColdClass.prototype.inspect, 'undefined');
    assert.strictEqual(typeof ColdClass.prototype.clearCustomRoute, 'undefined');
    assert.strictEqual(typeof ColdClass.prototype._registerWebMcpTools, 'undefined');
    assert.strictEqual(typeof ColdClass.prototype._parseYearList, 'function');
    assert.strictEqual(typeof ColdClass.prototype._matchPrefectureNames, 'function');
    assert.strictEqual(typeof ColdClass.prototype._restoreFromQuery, 'function');
    assert.strictEqual(typeof ColdClass.prototype._isApiLoaded, 'function');
    assert.strictEqual(typeof ColdClass.prototype._ensureApi, 'function');
    for (const fn of [
      '_attachHeaderPopoverListeners',
      '_attachLayerAndControlListeners',
      '_attachTimelineListeners',
      '_attachKeyboardListeners',
      '_attachViewportListeners',
      '_attachHoverAndResizeListeners',
      '_inspectPointTooltip',
    ]) {
      assert.strictEqual(typeof ColdClass.prototype[fn], 'function', `${fn} must exist on prototype`);
    }
    {
      const prevAdd = coldSandbox.addEventListener;
      let keydownHandler = null;
      let dismissed = 0;
      let focused = 0;
      let selected = 0;
      const searchStub = {
        focus: () => {
          focused++;
        },
        select: () => {
          selected++;
        },
      };
      try {
        coldSandbox.addEventListener = (type, fn) => {
          if (type === 'keydown') keydownHandler = fn;
        };
        const kbCtrl = Object.assign(Object.create(ColdClass.prototype), {
          challenge: null,
          _id: (id) => (id === 'inp-map-search' ? searchStub : null),
          _dismissTopOverlay: () => {
            dismissed++;
          },
        });
        kbCtrl._attachKeyboardListeners();
        assert.strictEqual(typeof keydownHandler, 'function', '_attachKeyboardListeners must bind keydown');
        keydownHandler({ key: 'Escape', target: {} });
        assert.strictEqual(dismissed, 1, 'Escape keydown must invoke _dismissTopOverlay standalone');

        let prevented = 0;
        const evPrevent = () => {
          prevented++;
        };
        keydownHandler({ key: '/', target: { tagName: 'BODY' }, preventDefault: evPrevent });
        assert.deepStrictEqual([prevented, focused, selected], [1, 1, 1], '/ shortcut must focus and select #inp-map-search');

        keydownHandler({ key: 'k', metaKey: true, target: { tagName: 'BODY' }, preventDefault: evPrevent });
        assert.deepStrictEqual([prevented, focused, selected], [2, 2, 2], 'Cmd+K shortcut must focus and select #inp-map-search');

        keydownHandler({ key: '/', target: { tagName: 'INPUT' }, preventDefault: evPrevent });
        assert.deepStrictEqual([prevented, focused, selected], [2, 2, 2], '/ inside INPUT must not hijack focus');

        kbCtrl.challenge = { active: true };
        keydownHandler({ key: '/', target: { tagName: 'BODY' }, preventDefault: evPrevent });
        assert.deepStrictEqual([prevented, focused, selected], [2, 2, 2], '/ during active challenge must not focus search');
      } finally {
        coldSandbox.addEventListener = prevAdd;
      }
    }

    const loadedScripts = [];
    let openedPersonArgs = null;
    let openedGenArgs = null;
    const coldCtrl = Object.assign(Object.create(ColdClass.prototype), {
      locale: 'zh',
      dynasties: ctrl.dynasties,
      dynastyIdx: 0,
      year: -221,
      activeCustomRoute: null,
      activeMilestone: null,
      camera: { x: 0, y: 0, w: 1000, h: 700, zoom: 1 },
      _loreDetailLoaded: false,
      _id: () => null,
      _zh: (s) => s,
      _isLoreDetailLoaded: () => false,
      _syncMobileOverlayState: () => {},
      _getDefaultCamera: () => ({ x: 0, y: 0, w: 1000, h: 700, zoom: 1 }),
      _animateCameraTo: () => {},
      _lazyAssetUrl: (relPath, key) => `${relPath}?v=${key}`,
      _loadScriptOnce(url) {
        loadedScripts.push(url);
        if (url.startsWith('js/atlas_person.js')) {
          ColdClass.prototype.openPersonChronicle = function (who, idx) {
            openedPersonArgs = [who, idx];
            return true;
          };
        } else if (url.startsWith('js/atlas_genealogy.js')) {
          ColdClass.prototype.openGenealogyAt = function (lng, lat, label, opts) {
            openedGenArgs = [lng, lat, label, opts];
            return true;
          };
        } else if (url.startsWith('js/atlas_api.js')) {
          ColdClass.prototype.locate = function (opts) {
            return { located: opts };
          };
          ColdClass.prototype.resolvePlace = function (place, year) {
            return { name: place, year };
          };
          ColdClass.prototype.inspect = function (opts) {
            return { inspected: opts };
          };
          ColdClass.prototype.clearCustomRoute = function () {};
        }
        return Promise.resolve();
      },
    });
    // Guarded clearCustomRoute() callers must not throw before atlas_api.js loads
    coldCtrl.resetCamera();
    assert.strictEqual(coldCtrl._isApiLoaded(), false);
    const coldPool = coldCtrl._getSearchShowcasePool();
    assert(
      Array.isArray(coldPool) && coldPool.length >= 10 && coldPool.some((x) => x.kind === 'multi_person'),
      'Cold search showcase pool must populate solo and multi-person entries before atlas_person.js loads'
    );
    coldCtrl.closeGenealogyCard();
    if (typeof coldCtrl._syncTracedPrefecture === 'function') coldCtrl._syncTracedPrefecture();

    const pDone = Promise.resolve(coldCtrl._openPerson('libai', 2)).then((ok) => {
      assert.strictEqual(ok, true, '_openPerson must resolve true after lazy loading atlas_person.js');
      assert.deepStrictEqual(openedPersonArgs, ['libai', 2]);
      assert(loadedScripts.some((u) => u.startsWith('js/atlas_person.js?')));
      assert(loadedScripts.some((u) => u.startsWith('js/atlas_api.js?')));
      assert.strictEqual(coldCtrl._isApiLoaded(), true);
    });
    const gDone = Promise.resolve(coldCtrl._openGenealogy(108.94, 34.26, '长安', { testFlag: 1 })).then((ok) => {
      assert.strictEqual(ok, true, '_openGenealogy must resolve true after lazy loading atlas_genealogy.js');
      assert.deepStrictEqual(openedGenArgs, [108.94, 34.26, '长安', { testFlag: 1 }]);
      assert(loadedScripts.some((u) => u.startsWith('js/atlas_genealogy.js?')));
    });
    await Promise.all([pDone, gDone]);

    // Real async lazy-load & mid-flight cancellation checks for _openPolity / _openPolityByKey
    const runColdPolityCase = async ({ initState = {}, invoke, midFlight }) => {
      delete ColdClass.prototype.openGenealogyAt;
      delete ColdClass.prototype.openPolity;
      delete ColdClass.prototype.openPolityByKey;
      let resolveLoad = null;
      const caseScripts = [];
      let polCall = null;
      let polKeyCall = null;
      const caseCtrl = Object.assign(Object.create(ColdClass.prototype), {
        locale: 'zh',
        dynasties: ctrl.dynasties,
        dynastyIdx: 0,
        year: 1038,
        activePerson: null,
        activePolity: null,
        challenge: null,
        _lazyAssetUrl: (relPath, key) => `${relPath}?v=${key}`,
        _showLazyLoadFailure: () => {
          throw new Error('Unexpected lazy load failure during cold polity test');
        },
        _loadScriptOnce(url) {
          caseScripts.push(url);
          return new Promise((resolve) => {
            resolveLoad = () => {
              ColdClass.prototype.openGenealogyAt = () => true;
              ColdClass.prototype.openPolity = (title, opts) => {
                polCall = [title, opts];
                return { zh: title };
              };
              ColdClass.prototype.openPolityByKey = (key) => {
                polKeyCall = key;
                return { key };
              };
              resolve();
            };
          });
        },
        ...initState,
      });
      const pending = invoke(caseCtrl);
      assert(pending && typeof pending.then === 'function', 'Cold polity open must return a Promise');
      assert(caseScripts.some((u) => u.startsWith('js/atlas_genealogy.js?')));
      assert.strictEqual(polCall, null, 'openPolity must wait for deferred atlas_genealogy.js');
      assert.strictEqual(polKeyCall, null, 'openPolityByKey must wait for deferred atlas_genealogy.js');
      if (midFlight) midFlight(caseCtrl);
      resolveLoad();
      const result = await pending;
      return { result, polCall, polKeyCall };
    };

    const polAsync = await runColdPolityCase({
      invoke: (c) => c._openPolity('西夏', { zoom: false }),
    });
    assert.deepStrictEqual(polAsync.result, { zh: '西夏' });
    assert.deepStrictEqual(polAsync.polCall, ['西夏', { zoom: false }]);

    const existingPerson = { key: 'sushi' };
    const polKeyWithPerson = await runColdPolityCase({
      initState: { activePerson: existingPerson },
      invoke: (c) => c._openPolityByKey('nantang'),
    });
    assert.deepStrictEqual(polKeyWithPerson.result, { key: 'nantang' });
    assert.strictEqual(polKeyWithPerson.polKeyCall, 'nantang');

    const polCancelYear = await runColdPolityCase({
      invoke: (c) => c._openPolity('西夏', { zoom: false }),
      midFlight: (c) => {
        c.year = 1127;
      },
    });
    assert.strictEqual(polCancelYear.result, null);
    assert.strictEqual(polCancelYear.polCall, null);

    const polKeyCancelClose = await runColdPolityCase({
      invoke: (c) => c._openPolityByKey('nantang'),
      midFlight: (c) => {
        c.closePolity();
      },
    });
    assert.strictEqual(polKeyCancelClose.result, null);
    assert.strictEqual(polKeyCancelClose.polKeyCall, null);

    const polKeyCancelPerson = await runColdPolityCase({
      invoke: (c) => c._openPolityByKey('nantang'),
      midFlight: (c) => {
        c.activePerson = { key: 'libai' };
      },
    });
    assert.strictEqual(polKeyCancelPerson.result, null);
    assert.strictEqual(polKeyCancelPerson.polKeyCall, null);

    const polCancelChallenge = await runColdPolityCase({
      invoke: (c) => c._openPolity('西夏', { zoom: false }),
      midFlight: (c) => {
        c.challenge = { active: true };
      },
    });
    assert.strictEqual(polCancelChallenge.result, null);
    assert.strictEqual(polCancelChallenge.polCall, null);

    // Cold-boot _restoreFromQuery & window.atlasAPI lazy-loading verification without atlas_api.js
    const apiCode = fs.readFileSync(path.join(ROOT, 'js', 'atlas_api.js'), 'utf8');
    const makeApiBootSandbox = (searchStr, userAgent = 'Mozilla/5.0 Chrome/120.0.0.0', hasModelContext = false) => {
      const listeners = {};
      const fetched = [];
      let registeredTools = 0;
      const sb = {
        console,
        URLSearchParams,
        setTimeout,
        clearTimeout,
        location: { origin: 'https://deanchen.me', pathname: '/jiangshan-map/', search: searchStr, hash: '' },
        navigator: hasModelContext
          ? {
              userAgent,
              language: 'zh-CN',
              modelContext: {
                registerTool() {
                  registeredTools++;
                },
              },
            }
          : { userAgent, language: 'zh-CN' },
        addEventListener: (ev, fn) => {
          (listeners[ev] = listeners[ev] || []).push(fn);
        },
        ATLAS_LORE_DATA: {
          PERSON_PROFILES: loreData.PERSON_PROFILES,
          CHINESE_ERA_SPANS: loreData.CHINESE_ERA_SPANS,
          REGIONAL_ERA_TRACKS: loreData.REGIONAL_ERA_TRACKS,
          PLACE_GAZETTEER: loreData.PLACE_GAZETTEER,
        },
      };
      sb.window = sb;
      vm.createContext(sb);
      for (const rel of ['js/app.js', 'js/atlas_search.js']) {
        vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sb, {
          filename: path.basename(rel),
        });
      }
      const Cls = sb.window.HistoricalAtlasController;
      const origProto = Cls.prototype;
      const protoCtrl = Object.assign(Object.create(origProto), {
        locale: 'zh',
        minYear: -403,
        maxYear: 2026,
        year: -403,
        dynasties: ctrl.dynasties,
        dynastyIdx: 0,
        snapshots: ctrl.snapshots,
        _fullSnapshotsLoaded: true,
        _isLoreDetailLoaded: () => true,
        _hasEnDict: () => true,
        _hasZhHant: () => true,
        _id: () => null,
        _zh: (s) => s,
        _armUrlSync: () => {},
        jumpToYear: (y) => {
          protoCtrl.year = y;
        },
        _lazyAssetUrl: (relPath, key) => `${relPath}?v=${key}`,
        _loadScriptOnce(url) {
          fetched.push(url);
          if (url.startsWith('js/atlas_api.js')) {
            vm.runInContext(apiCode, sb, { filename: 'atlas_api.js' });
            origProto.locate = function (opts) {
              return { okLocate: opts };
            };
            origProto.resolvePlace = function (place, year) {
              return { name: place, year };
            };
            origProto.inspect = function (opts) {
              return { okInspect: opts };
            };
            if (hasModelContext) {
              const origReg = origProto._registerWebMcpTools;
              origProto._registerWebMcpTools = function () {
                const res = origReg.call(this);
                return res;
              };
            }
          }
          return Promise.resolve();
        },
      });
      return {
        sb,
        Cls,
        protoCtrl,
        fetched,
        getRegisteredTools: () => registeredTools,
      };
    };

    // 1) Normal ?year=741 browser boot must NOT fetch atlas_api.js
    const yrBoot = makeApiBootSandbox('?year=741');
    yrBoot.protoCtrl._restoreFromQuery();
    await new Promise((r) => setTimeout(r, 60));
    assert.strictEqual(
      yrBoot.fetched.some((u) => u.startsWith('js/atlas_api.js')),
      false,
      'Normal browser ?year=741 must not lazy-load js/atlas_api.js'
    );

    // 2) ?year=763&place=剑外,巴峡 MUST lazy-load atlas_api.js
    const placeBoot = makeApiBootSandbox('?year=763&place=%E5%89%91%E5%A4%96,%E5%B7%B4%E5%B3%A1');
    placeBoot.protoCtrl._restoreFromQuery();
    await new Promise((r) => setTimeout(r, 20));
    assert(
      placeBoot.fetched.some((u) => u.startsWith('js/atlas_api.js')),
      '?place= deep-link must lazy-load js/atlas_api.js'
    );

    // 3) ?route=长安,洛阳 MUST lazy-load atlas_api.js
    const routeBoot = makeApiBootSandbox('?route=%E9%95%BF%E5%AE%89,%E6%B4%9B%E9%98%B3');
    routeBoot.protoCtrl._restoreFromQuery();
    await new Promise((r) => setTimeout(r, 20));
    assert(
      routeBoot.fetched.some((u) => u.startsWith('js/atlas_api.js')),
      '?route= deep-link must lazy-load js/atlas_api.js'
    );

    // 4) Headless UA on ?year=741 MUST lazy-load atlas_api.js for #atlas-inspect-json compatibility
    const headlessBoot = makeApiBootSandbox('?year=741', 'HeadlessChrome/120.0.0.0');
    headlessBoot.protoCtrl._restoreFromQuery();
    await new Promise((r) => setTimeout(r, 60));
    assert(
      headlessBoot.fetched.some((u) => u.startsWith('js/atlas_api.js')),
      'Headless Chrome ?year=741 must lazy-load js/atlas_api.js for #atlas-inspect-json'
    );

    // 5) window.atlasAPI stub on cold boot does not load atlas_api.js until called; WebMCP loads only with navigator.modelContext
    const runBootAtlasApp = (hasModelContext) => {
      const fetched = [];
      let registered = 0;
      const domListeners = {};
      const sb = {
        console,
        URLSearchParams,
        setTimeout,
        clearTimeout,
        DYNASTY_DATA: ctrl.dynasties,
        ATLAS_SNAPSHOTS: ctrl.snapshots,
        PROVINCE_OUTLINES: [],
        HYDRO_DATA: { rivers: [], lakes: [] },
        localStorage: { getItem: () => null, setItem: () => {} },
        history: { replaceState: () => {} },
        performance: { now: () => 0 },
        requestAnimationFrame: () => {},
        document: {
          documentElement: { classList: { add: () => {}, remove: () => {} } },
          getElementById: () => null,
          querySelectorAll: () => [],
          addEventListener: () => {},
        },
        location: { origin: 'https://deanchen.me', pathname: '/jiangshan-map/', search: '', hash: '' },
        navigator: hasModelContext
          ? {
              userAgent: 'Mozilla/5.0',
              language: 'zh-CN',
              modelContext: {
                registerTool() {
                  registered++;
                },
              },
            }
          : { userAgent: 'Mozilla/5.0', language: 'zh-CN' },
        addEventListener: (ev, fn) => {
          (domListeners[ev] = domListeners[ev] || []).push(fn);
        },
        ATLAS_LORE_DATA: {
          PERSON_PROFILES: loreData.PERSON_PROFILES,
          CHINESE_ERA_SPANS: loreData.CHINESE_ERA_SPANS,
          REGIONAL_ERA_TRACKS: loreData.REGIONAL_ERA_TRACKS,
          PLACE_GAZETTEER: loreData.PLACE_GAZETTEER,
        },
      };
      sb.window = sb;
      vm.createContext(sb);
      for (const rel of ['js/app.js', 'js/atlas_search.js']) {
        vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sb, {
          filename: path.basename(rel),
        });
      }
      const Cls = sb.window.HistoricalAtlasController;
      Object.assign(Cls.prototype, {
        _bindDom() {
          this.grpSettlements = { firstChild: true };
          this.svg = { classList: { contains: () => false, add: () => {}, remove: () => {} } };
        },
        _applyCamera() {},
        _rescaleSvgTypography() {},
        _buildTerrainRivers() {},
        _buildModernProvinces() {},
        _buildNeighborCountries() {},
        _buildScrubberBands() {},
        _attachListeners() {},
        applyLocale() {},
        jumpToYear() {},
        _holdDeferredLoads() {},
        _releaseDeferredLoads() {},
        _restoreFromQuery() {},
        _isLoreDetailLoaded() {
          return true;
        },
        _isPersonLoaded() {
          return true;
        },
        _lazyAssetUrl: (relPath, key) => `${relPath}?v=${key}`,
        _loadScriptOnce(url) {
          fetched.push(url);
          if (url.startsWith('js/atlas_api.js')) {
            Cls.prototype.locate = (opts) => ({ okLocate: opts });
            Cls.prototype.resolvePlace = (place, year) => ({ name: place, year });
            Cls.prototype.inspect = (opts) => ({ okInspect: opts });
            Cls.prototype._registerWebMcpTools = () => {
              if (sb.navigator && sb.navigator.modelContext) sb.navigator.modelContext.registerTool({});
              return [{}];
            };
          }
          return Promise.resolve();
        },
      });
      domListeners.DOMContentLoaded.forEach((fn) => fn());
      if (sb.window.atlasApp) sb.window.atlasApp._fullSnapshotsLoaded = true;
      return { sb, fetched, getRegistered: () => registered };
    };

    const coldApp = runBootAtlasApp(false);
    assert.strictEqual(
      coldApp.fetched.length,
      0,
      'bootAtlasApp() without navigator.modelContext must not fetch js/atlas_api.js'
    );
    assert.deepStrictEqual(
      await coldApp.sb.window.atlasAPI.resolvePlace('长安', 741),
      { name: '长安', year: 741 },
      'window.atlasAPI.resolvePlace must lazy-load atlas_api.js and resolve cleanly'
    );
    assert(coldApp.fetched.some((u) => u.startsWith('js/atlas_api.js')));
    assert.deepStrictEqual(
      coldApp.sb.window.atlasAPI.inspect({ year: 741, place: '长安' }),
      { okInspect: { year: 741, place: '长安' } },
      'window.atlasAPI.inspect must run synchronously once atlas_api.js is loaded'
    );

    const webMcpApp = runBootAtlasApp(true);
    await new Promise((r) => setTimeout(r, 20));
    assert(
      webMcpApp.fetched.some((u) => u.startsWith('js/atlas_api.js')) && webMcpApp.getRegistered() === 1,
      'bootAtlasApp() with navigator.modelContext must lazy-load atlas_api.js and register WebMCP tools'
    );

    // Offline resilience: failed lazy fetch shows retry card, cancels cleanly on close, and auto-recovers on 'online'.
    const onlineListeners = new Set();
    let removedCount = 0;
    const offlineSandbox = {
      console,
      addEventListener: (ev, fn) => {
        if (ev === 'online') onlineListeners.add(fn);
      },
      removeEventListener: (ev, fn) => {
        if (ev === 'online' && onlineListeners.delete(fn)) removedCount++;
      },
      ATLAS_LORE_DATA: {
        PERSON_PROFILES: loreData.PERSON_PROFILES,
        CHINESE_ERA_SPANS: loreData.CHINESE_ERA_SPANS,
        REGIONAL_ERA_TRACKS: loreData.REGIONAL_ERA_TRACKS,
        PLACE_GAZETTEER: loreData.PLACE_GAZETTEER,
      },
    };
    offlineSandbox.window = offlineSandbox;
    vm.createContext(offlineSandbox);
    for (const rel of ['js/app.js', 'js/atlas_search.js']) {
      vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), offlineSandbox, {
        filename: path.basename(rel),
      });
    }
    const OfflineClass = offlineSandbox.window.HistoricalAtlasController;
    const makeDomNode = () => {
      const classes = new Set(['is-hidden']);
      let html = '';
      const listeners = {};
      return {
        textContent: '',
        get innerHTML() {
          return html;
        },
        set innerHTML(v) {
          html = String(v);
        },
        classList: {
          add: (...c) => c.forEach((x) => classes.add(x)),
          remove: (...c) => c.forEach((x) => classes.delete(x)),
          contains: (c) => classes.has(c),
        },
        addEventListener: (ev, fn) => {
          (listeners[ev] = listeners[ev] || []).push(fn);
        },
        _listeners: listeners,
      };
    };
    const retryBtnNode = makeDomNode();
    const domNodes = {
      'genealogy-card': makeDomNode(),
      'txt-genealogy-kicker': makeDomNode(),
      'genealogy-heading': makeDomNode(),
      'genealogy-sub': makeDomNode(),
      'genealogy-lore': makeDomNode(),
      'genealogy-timeline': makeDomNode(),
      'genealogy-foot': makeDomNode(),
      'viewport-frame': makeDomNode(),
      'act-retry-lazy': retryBtnNode,
    };
    let shouldFailLazy = true;
    let recoveredGenArgs = null;
    let retryAttempts = 0;
    const offCtrl = Object.assign(Object.create(OfflineClass.prototype), {
      locale: 'zh',
      activeCustomRoute: null,
      activeMilestone: null,
      _id: (id) => domNodes[id] || null,
      _zh: (s) => s,
      _syncMobileOverlayState: () => {},
      _lazyAssetUrl: (relPath, key) => `${relPath}?v=${key}`,
      _loadScriptOnce() {
        retryAttempts++;
        if (!shouldFailLazy) {
          OfflineClass.prototype.openGenealogyAt = function (lng, lat, label, opts) {
            recoveredGenArgs = [lng, lat, label, opts];
            return true;
          };
        }
        return Promise.resolve();
      },
    });
    const offOk = await offCtrl._openGenealogy(108.94, 34.26, '长安');
    assert.strictEqual(offOk, false, 'Offline _openGenealogy must return false cleanly when bundle fails to load');
    assert.strictEqual(
      domNodes['genealogy-card'].classList.contains('is-hidden'),
      false,
      'Offline failure must surface #genealogy-card instead of failing silently'
    );
    assert(
      domNodes['genealogy-sub'].innerHTML.includes('id="act-retry-lazy"'),
      'Offline failure card must render #act-retry-lazy retry action'
    );
    assert.strictEqual(onlineListeners.size, 1, 'Offline failure must register one online auto-recovery listener');

    // Clicking #act-retry-lazy must disable the button, show 重试中…, and guard double clicks
    const retryClicks = retryBtnNode._listeners.click || [];
    assert.strictEqual(retryClicks.length, 1, '#act-retry-lazy must bind a single click handler');
    const attemptsBeforeClick = retryAttempts;
    retryBtnNode.disabled = false;
    retryClicks[0]({ stopPropagation: () => {} });
    assert.strictEqual(retryBtnNode.disabled, true, '#act-retry-lazy must disable immediately on click');
    assert.strictEqual(retryBtnNode.textContent, '重试中…', '#act-retry-lazy must show 重试中… while loading');
    assert.strictEqual(retryAttempts, attemptsBeforeClick + 1, 'First click must invoke retryFn once');
    retryClicks[0]({ stopPropagation: () => {} });
    assert.strictEqual(retryAttempts, attemptsBeforeClick + 1, 'Second click while disabled must not re-trigger retryFn');
    await Promise.resolve();

    offCtrl.closeGenealogyCard();
    assert.strictEqual(onlineListeners.size, 0, 'closeGenealogyCard must clear pending online auto-retry listener');
    assert(removedCount >= 1, 'closeGenealogyCard must remove the online listener from window');

    await offCtrl._openGenealogy(108.94, 34.26, '长安');
    assert.strictEqual(onlineListeners.size, 1);
    retryBtnNode.disabled = false;
    retryBtnNode.textContent = '重试';
    shouldFailLazy = false;
    for (const fn of Array.from(onlineListeners)) {
      onlineListeners.delete(fn);
      await fn();
    }
    assert.strictEqual(retryBtnNode.disabled, true, 'Online auto-retry must also disable #act-retry-lazy');
    assert.strictEqual(retryBtnNode.textContent, '重试中…', 'Online auto-retry must update #act-retry-lazy to 重试中…');
    assert.deepStrictEqual(
      JSON.parse(JSON.stringify(recoveredGenArgs)),
      [108.94, 34.26, '长安', {}],
      'Reconnecting online must automatically retry and open the deferred genealogy view'
    );
  }

  // CUJ: Quick Search Enter/Arrow debounce flush & timer cancellation (Issue #677)
  {
    let nextTimerId = 1;
    const pendingTimers = new Map();
    const fakeSetTimeout = (fn, delay) => {
      const id = nextTimerId++;
      pendingTimers.set(id, { fn, delay });
      return id;
    };
    const fakeClearTimeout = (id) => {
      if (id !== null && id !== undefined) pendingTimers.delete(id);
    };
    const flushAllTimers = () => {
      const entries = Array.from(pendingTimers.entries());
      pendingTimers.clear();
      for (const [, entry] of entries) entry.fn();
    };
    const pendingDebounceCount = () =>
      Array.from(pendingTimers.values()).filter((t) => t.delay === 75).length;

    const makeElement = (initialHidden = false) => {
      const classes = new Set(initialHidden ? ['is-hidden'] : []);
      const listeners = {};
      const children = [];
      let html = '';
      const el = {
        value: '',
        placeholder: '',
        title: '',
        style: {
          setProperty: () => {},
          removeProperty: () => {},
        },
        get innerHTML() {
          return html;
        },
        set innerHTML(v) {
          html = String(v);
          children.length = 0;
        },
        appendChild: (child) => {
          children.push(child);
          return child;
        },
        querySelectorAll: (sel) => {
          if (sel === 'li:not(.sr-section-head):not(.sr-search-guide)') {
            return children.filter(
              (c) =>
                !c.classList.contains('sr-section-head') &&
                !c.classList.contains('sr-search-guide')
            );
          }
          return [];
        },
        contains: (target) => target === el || children.includes(target),
        setAttribute: () => {},
        scrollIntoView: () => {},
        classList: {
          add: (...c) => c.forEach((x) => classes.add(x)),
          remove: (...c) => c.forEach((x) => classes.delete(x)),
          toggle: (c, force) => {
            if (force === undefined) {
              if (classes.has(c)) classes.delete(c);
              else classes.add(c);
              return classes.has(c);
            }
            if (force) classes.add(c);
            else classes.delete(c);
            return Boolean(force);
          },
          contains: (c) => classes.has(c),
        },
        addEventListener: (ev, fn) => {
          (listeners[ev] = listeners[ev] || []).push(fn);
        },
        dispatch: (ev, eventObj = {}) => {
          let prevented = false;
          const payload = Object.assign(
            {
              preventDefault: () => {
                prevented = true;
              },
              stopPropagation: () => {},
            },
            eventObj
          );
          for (const fn of listeners[ev] || []) fn(payload);
          return prevented;
        },
        _children: children,
      };
      return el;
    };

    const docListeners = {};
    const searchInp = makeElement(false);
    const searchList = makeElement(true);
    const searchBox = makeElement(false);
    const clearSearchBtn = makeElement(true);
    const atlasShell = makeElement(false);
    const domById = {
      'inp-map-search': searchInp,
      'map-search-results': searchList,
      'map-search-box': searchBox,
      'act-clear-search': clearSearchBtn,
      'atlas-shell': atlasShell,
    };
    const fakeDoc = {
      activeElement: null,
      createElement: () => makeElement(false),
      addEventListener: (ev, fn) => {
        (docListeners[ev] = docListeners[ev] || []).push(fn);
      },
    };
    searchInp.focus = () => {
      const wasFocused = fakeDoc.activeElement === searchInp;
      fakeDoc.activeElement = searchInp;
      if (!wasFocused) searchInp.dispatch('focus');
    };
    searchInp.blur = () => {
      if (fakeDoc.activeElement === searchInp) {
        fakeDoc.activeElement = null;
        searchInp.dispatch('blur');
      }
    };

    const qsSandbox = {
      console,
      innerWidth: 1280,
      document: fakeDoc,
      setTimeout: fakeSetTimeout,
      clearTimeout: fakeClearTimeout,
      addEventListener: () => {},
      removeEventListener: () => {},
      ATLAS_EVENT_PINYIN: {},
      ATLAS_LORE_DATA: {
        PERSON_PROFILES: loreData.PERSON_PROFILES,
        CHINESE_ERA_SPANS: loreData.CHINESE_ERA_SPANS,
        REGIONAL_ERA_TRACKS: loreData.REGIONAL_ERA_TRACKS,
        PLACE_GAZETTEER: loreData.PLACE_GAZETTEER,
      },
    };
    qsSandbox.window = qsSandbox;
    vm.createContext(qsSandbox);
    for (const rel of ['js/app.js', 'js/atlas_search.js']) {
      vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), qsSandbox, {
        filename: path.basename(rel),
      });
    }
    const QsClass = qsSandbox.window.HistoricalAtlasController;
    const selectedItems = [];
    const qsCtrl = Object.assign(Object.create(QsClass.prototype), {
      locale: 'zh',
      _id: (id) => domById[id] || null,
      _zh: (s) => s,
      _closeLayersPopover: () => {},
      _closeMorePopover: () => {},
      _closeLocalePopover: () => {},
      _scheduleSearchWarmup: () => {},
      _hasEnDict: () => true,
      _isLoreDetailLoaded: () => true,
      _isPersonLoaded: () => true,
      _hasZhHant: () => true,
      _canMatchEventPinyin: () => false,
      _getSearchShowcasePool: () => ctrl._getSearchShowcasePool(),
      _getSearchSampleQueries: () => ctrl._getSearchSampleQueries(),
      _queryQuickSearch: (q) => ctrl._queryQuickSearch(q),
      _selectSearchResult: (item) => {
        selectedItems.push(item);
        qsCtrl._clearQuickSearchInput();
      },
    });
    qsCtrl._attachQuickSearchListeners();

    // 1. Issue #677 exact repro: 贞观元年 rendered, paste 开元元年 and press Enter within 75ms
    searchInp.focus();
    searchInp.value = '贞观元年';
    searchInp.dispatch('input');
    assert.strictEqual(pendingDebounceCount(), 1, 'input should schedule 75ms debounce timer');
    flushAllTimers();
    assert(
      searchList._children.some((li) => li.innerHTML.includes('贞观')),
      '贞观元年 search results should render after 75ms'
    );

    searchInp.value = '开元元年';
    searchInp.dispatch('input');
    assert.strictEqual(pendingDebounceCount(), 1, 'new input should schedule pending 75ms debounce timer');
    const enterPrevented = searchInp.dispatch('keydown', { key: 'Enter' });
    assert.strictEqual(enterPrevented, true, 'Enter on valid pending query must call preventDefault');
    assert.strictEqual(selectedItems.length, 1, 'Enter within 75ms must select the new query result');
    assert.strictEqual(
      selectedItems[0].year,
      713,
      `Immediate Enter after pasting 开元元年 must jump to 713 CE, got ${selectedItems[0].year}`
    );
    assert.strictEqual(
      pendingDebounceCount(),
      0,
      'Selecting via Enter must cancel pending search debounce timer'
    );
    assert.strictEqual(qsCtrl._searchInputTimer, null);
    flushAllTimers();
    assert.strictEqual(
      searchList.classList.contains('is-hidden'),
      true,
      'Dropdown must remain hidden after flushing timers post-selection'
    );

    // 2. Empty-to-valid immediate Enter
    selectedItems.length = 0;
    searchInp.focus();
    searchInp.value = '不存在的年号xyz';
    searchInp.dispatch('input');
    flushAllTimers();
    searchInp.value = '开元元年';
    searchInp.dispatch('input');
    searchInp.dispatch('keydown', { key: 'Enter' });
    assert.strictEqual(selectedItems.length, 1, 'Empty-to-valid immediate Enter must select new result');
    assert.strictEqual(selectedItems[0].year, 713);

    // 3. Valid-to-empty immediate Enter must NOT select stale result
    selectedItems.length = 0;
    searchInp.focus();
    searchInp.value = '贞观元年';
    searchInp.dispatch('input');
    flushAllTimers();
    searchInp.value = '不存在的年号xyz';
    searchInp.dispatch('input');
    searchInp.dispatch('keydown', { key: 'Enter' });
    assert.strictEqual(
      selectedItems.length,
      0,
      'Valid-to-empty immediate Enter must not select stale previous result'
    );
    flushAllTimers();

    // 4. Immediate ArrowDown within 75ms operates on flushed new results
    selectedItems.length = 0;
    const changanHits = ctrl._queryQuickSearch('长安');
    assert(changanHits.length >= 2, 'Test fixture 长安 must return at least 2 hits');
    searchInp.focus();
    searchInp.value = '贞观元年';
    searchInp.dispatch('input');
    flushAllTimers();
    searchInp.value = '长安';
    searchInp.dispatch('input');
    searchInp.dispatch('keydown', { key: 'ArrowDown' });
    searchInp.dispatch('keydown', { key: 'Enter' });
    assert.strictEqual(selectedItems.length, 1);
    assert.strictEqual(
      `${selectedItems[0].kind}:${selectedItems[0].titleZh}:${selectedItems[0].year}`,
      `${changanHits[1].kind}:${changanHits[1].titleZh}:${changanHits[1].year}`,
      'ArrowDown + Enter within 75ms must select index 1 of new query results'
    );

    // 5. Already-rendered ArrowDown + Enter preserves activeSearchIdx
    selectedItems.length = 0;
    searchInp.focus();
    searchInp.value = '长安';
    searchInp.dispatch('input');
    flushAllTimers();
    searchInp.dispatch('keydown', { key: 'ArrowDown' });
    searchInp.dispatch('keydown', { key: 'Enter' });
    assert.strictEqual(selectedItems.length, 1);
    assert.strictEqual(
      `${selectedItems[0].kind}:${selectedItems[0].titleZh}:${selectedItems[0].year}`,
      `${changanHits[1].kind}:${changanHits[1].titleZh}:${changanHits[1].year}`,
      'Already-rendered ArrowDown + Enter must preserve index 1 selection'
    );

    // 6. Escape within 75ms cancels pending timer so dropdown does not reopen
    searchInp.focus();
    searchInp.value = '开元元年';
    searchInp.dispatch('input');
    assert.strictEqual(pendingDebounceCount(), 1);
    searchInp.dispatch('keydown', { key: 'Escape' });
    assert.strictEqual(pendingDebounceCount(), 0, 'Escape must cancel pending 75ms debounce timer');
    assert.strictEqual(qsCtrl._searchInputTimer, null);
    assert.strictEqual(searchList.classList.contains('is-hidden'), true);
    flushAllTimers();
    assert.strictEqual(
      searchList.classList.contains('is-hidden'),
      true,
      'Dropdown must stay hidden after Escape even if timers flush'
    );

    // 7. IME composition guard: Enter with isComposing or keyCode 229 must not flush or select
    selectedItems.length = 0;
    searchInp.focus();
    searchInp.value = '开元元年';
    searchInp.dispatch('input');
    assert.strictEqual(pendingDebounceCount(), 1);
    searchInp.dispatch('keydown', { key: 'Enter', isComposing: true });
    searchInp.dispatch('keydown', { key: 'Enter', keyCode: 229 });
    assert.strictEqual(selectedItems.length, 0, 'IME composing Enter must not trigger search selection');
    assert.strictEqual(pendingDebounceCount(), 1, 'IME composing Enter must leave debounce timer intact');
    qsCtrl._closeQuickSearch();
    assert.strictEqual(pendingDebounceCount(), 0);
    assert.strictEqual(qsCtrl._searchInputTimer, null);

    // 8. Cold-start loading state while lazy lore_detail bundle is pending
    {
      const savedIsLoreLoaded = qsCtrl._isLoreDetailLoaded;
      const savedEnsureLore = qsCtrl._ensureLoreDetail;
      const savedQueryFn = qsCtrl._queryQuickSearch;
      const savedLocale = qsCtrl.locale;
      const savedEnLocale = qsCtrl.enLocale;
      const savedCompare = qsCtrl._personCompare;
      const savedEndCompare = qsCtrl._endPersonCompare;
      const flushMicrotasks = async () => {
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
      };
      try {
        qsCtrl.enLocale = ctrl.enLocale || { dynasties: {} };
        qsCtrl._endPersonCompare = () => {
          qsCtrl._personCompare = null;
        };
        let loreLoaded = false;
        let ensureCalls = 0;
        let resolveLore = null;
        const resetPending = () => {
          loreLoaded = false;
          ensureCalls = 0;
          resolveLore = null;
          searchInp.value = '';
        };
        qsCtrl._isLoreDetailLoaded = () => loreLoaded;
        qsCtrl._ensureLoreDetail = () => {
          ensureCalls++;
          return new Promise((resolve) => {
            resolveLore = resolve;
          });
        };
        qsCtrl._queryQuickSearch = (q) => {
          if (loreLoaded && q === '马嵬坡') {
            return [
              {
                kind: 'gazetteer',
                titleZh: '马嵬坡',
                titleEn: 'Mawei Slope',
                subZh: '今陕西咸阳兴平',
                subEn: 'Now Xingping, Shaanxi',
                dynasty: null,
                coord: [108.35, 34.28],
              },
            ];
          }
          return [];
        };

        // 8A: loading -> match
        resetPending();
        qsCtrl.locale = 'zh';
        qsCtrl._personCompare = null;
        searchInp.focus();
        searchInp.value = '马嵬坡';
        searchInp.dispatch('input');
        flushAllTimers();
        assert(
          searchList._children[0].innerHTML.includes('正在检索名胜与史料…') &&
            !searchList._children[0].innerHTML.includes('未找到'),
          'Cold-start empty search with pending lore_detail must show loading text instead of empty state'
        );
        loreLoaded = true;
        resolveLore();
        await flushMicrotasks();
        assert(
          searchList._children[0].innerHTML.includes('马嵬坡'),
          'Dropdown must replace loading state with newly loaded gazetteer match'
        );
        qsCtrl._closeQuickSearch();

        // 8B: loading -> genuinely empty
        resetPending();
        searchInp.focus();
        searchInp.value = '不存在的冷启动地名xyz';
        searchInp.dispatch('input');
        flushAllTimers();
        assert(
          searchList._children[0].innerHTML.includes('正在检索名胜与史料…'),
          'Cold-start empty query must show loading text before lore_detail settles'
        );
        loreLoaded = true;
        resolveLore();
        await flushMicrotasks();
        assert(
          searchList._children[0].innerHTML.includes('未找到匹配的古今地名、州府、年号或事件'),
          'Dropdown must transition from loading text to empty message when query genuinely has no hits'
        );
        qsCtrl._closeQuickSearch();

        // 8C: loading -> failed fetch (no infinite retry loop)
        resetPending();
        searchInp.focus();
        searchInp.value = '不存在的冷启动地名xyz';
        searchInp.dispatch('input');
        flushAllTimers();
        assert.strictEqual(ensureCalls, 1, 'Pending search should call _ensureLoreDetail once');
        assert(
          searchList._children[0].innerHTML.includes('正在检索名胜与史料…'),
          'Failed-fetch case should initially show loading text'
        );
        // Simulate _loadScriptOnce resolving onerror with loreLoaded still false
        resolveLore();
        await flushMicrotasks();
        assert.strictEqual(
          ensureCalls,
          1,
          'Settling a failed lazy load must not re-trigger _ensureLoreDetail in an infinite loop'
        );
        assert(
          searchList._children[0].innerHTML.includes('未找到匹配的古今地名、州府、年号或事件'),
          'Settling a failed lazy load must transition from loading text to empty message'
        );
        qsCtrl._closeQuickSearch();

        // 8D: English locale & compare mode strings
        resetPending();
        qsCtrl.locale = 'en';
        qsCtrl._personCompare = null;
        searchInp.focus();
        searchInp.value = 'maweipo';
        searchInp.dispatch('input');
        flushAllTimers();
        assert(
          searchList._children[0].innerHTML.includes('Searching landmarks &amp; archives…'),
          'English cold-start empty search must show English loading text'
        );
        resolveLore();
        await flushMicrotasks();
        qsCtrl._closeQuickSearch();

        resetPending();
        qsCtrl.locale = 'en';
        qsCtrl._personCompare = { count: 1, keys: new Set(['libai']) };
        searchInp.focus();
        searchInp.value = 'unknownperson';
        searchInp.dispatch('input');
        flushAllTimers();
        assert(
          searchList._children[0].innerHTML.includes('Searching figures…'),
          'English compare-mode cold-start empty search must show figure loading text'
        );
        resolveLore();
        await flushMicrotasks();
        qsCtrl._closeQuickSearch();

        resetPending();
        qsCtrl.locale = 'zh';
        qsCtrl._personCompare = { count: 1, keys: new Set(['libai']) };
        searchInp.focus();
        searchInp.value = '不存在人物xyz';
        searchInp.dispatch('input');
        flushAllTimers();
        assert(
          searchList._children[0].innerHTML.includes('正在检索人物…'),
          'Chinese compare-mode cold-start empty search must show figure loading text'
        );
        resolveLore();
        await flushMicrotasks();
        qsCtrl._closeQuickSearch();
      } finally {
        qsCtrl._isLoreDetailLoaded = savedIsLoreLoaded;
        qsCtrl._ensureLoreDetail = savedEnsureLore;
        qsCtrl._queryQuickSearch = savedQueryFn;
        qsCtrl.locale = savedLocale;
        qsCtrl.enLocale = savedEnLocale;
        qsCtrl._personCompare = savedCompare;
        qsCtrl._endPersonCompare = savedEndCompare;
      }
    }
  }

  // P0/P1 Audit Regression Guards (resolvePlace, inspect, era/multi-person search, zh-Hant, narrator, multi-person, genealogy, annotate, feedback)
  {
    const prevLoc = ctrl.locale;
    const prevYear = ctrl.year;
    const prevActivePerson = ctrl.activePerson;
    const prevActivePersonIdx = ctrl.activePersonEventIdx;
    const prevActiveTrace = ctrl.activeTrace;
    const prevActiveTraceLabel = ctrl.activeTraceLabel;
    try {
      ctrl.locale = 'zh';
      // 1. resolvePlace exact province/region priority & active settlement period
      const hn = ctrl.resolvePlace('海南省', 2026);
      assert(hn && hn.name.startsWith('海南') && hn.name !== '海南州' && hn.lat < 21, '海南省 must resolve to Hainan, not Qinghai 海南州');
      const qh = ctrl.resolvePlace('青海省', 2026);
      assert(qh && qh.name.startsWith('青海') && qh.name !== '伏俟城', '青海省 must resolve to Qinghai Province');
      const hlj = ctrl.resolvePlace('黑龙江', 2026);
      assert(hlj && hlj.name.startsWith('黑龙江'), '黑龙江 must resolve to Heilongjiang Province');
      assert.strictEqual(ctrl.resolvePlace('河东道', 741).name, '河东道', '河东道 must resolve to Tang Hedong Circuit');
      assert(ctrl.resolvePlace('Guangxi', 2026).name.startsWith('广西'), 'Guangxi must not be hijacked by Yulin (Guangxi)');
      assert(ctrl.resolvePlace('Anhui', 2026).name.startsWith('安徽'), 'Anhui must not be hijacked by Dazexiang (Anhui)');
      assert.strictEqual(ctrl.resolvePlace('南京', 1855).name, '天京', '南京 in 1855 must prefer active settlement 天京 over vanished 江宁');

      // 2. inspect inline year:place recomputes dynasty/snapshot
      ctrl.year = -403;
      const inlineSingle = ctrl.inspect({ place: '819:长安' });
      assert.strictEqual(inlineSingle.year, 819);
      assert.strictEqual(inlineSingle.dynasty.key, 'tang', 'inspect({ place: "819:长安" }) must resolve dynasty to tang');
      const inlineRoute = ctrl.inspect({ place: '1079:开封,1080:杭州' });
      assert.strictEqual(inlineRoute.dynasty.key, 'beisong', 'Multi-stop inline year:place must resolve top-level dynasty to beisong');

      // 3. Era search & Chinese numeral parsing regressions
      const ysHits = ctrl._matchEraResults('元寿三年');
      assert(ysHits.every((h) => h.year !== 0 && !h.subZh.includes('公元前0年')), 'Era parser must never emit year 0 / 公元前0年');
      const kyHits = ctrl._matchEraResults('开元年');
      assert(kyHits.some((h) => h.titleZh.includes('开元')) && !kyHits.some((h) => h.titleZh.includes('开皇')), '开元年 must not be split into 开 + 元年');
      const q2Hits = ctrl._matchEraResults('前2年');
      assert.strictEqual(q2Hits.length, 1, 'Direct year 前2年 must not fall through into 前元');
      assert(ctrl._matchEraResults('Zhenguan 5').some((h) => h.year === 631), 'Latin era+year Zhenguan 5 must match 631 CE');
      assert(ctrl._matchEraResults('梁武帝').some((h) => h.score === 122), '南朝 prefix must strip cleanly so 梁武帝 scores 122');
      assert.strictEqual(ctrl._parseChineseNumber('十十'), null);
      assert.strictEqual(ctrl._parseChineseNumber('十一二'), null);
      assert.strictEqual(ctrl._parseChineseNumber('二十三'), 23);

      // 4. Dynasty compound queries must not be hijacked by fuzzy multi-person matching
      for (const dq of ['Wei, Shu, Wu', 'Sui & Tang', '宋、元']) {
        assert(!ctrl._queryQuickSearch(dq).some((h) => h.kind === 'multi_person'), `Query "${dq}" must not return multi_person`);
      }

      // 5. zh_hant CHAR_T2S fidelity, _applyZhHantDom proper-noun preservation & zh-tw quiz clue sanitization
      assert.strictEqual(
        sandbox.window.ZH_HANT_CONV.toHans('劃钁靦縕轀麼蘊醞諮'),
        '划镢腼缊辒么蕴酝咨',
        'CHAR_T2S must map common Trad->Simp without Extension A collisions'
      );
      {
        const prevDoc = sandbox.document;
        const mkText = (v) => ({ nodeType: 3, nodeValue: v });
        const tNorm = mkText('时间轴');
        const tProper1 = mkText('王濬');
        const tProper2 = mkText('麴氏高昌');
        const tProper3 = mkText('南朝宋昇明');
        const fakeRoot = { nodeType: 1, tagName: 'DIV', id: 'atlas-shell', childNodes: [tNorm, tProper1, tProper2, tProper3] };
        sandbox.document = { getElementById: (id) => (id === 'atlas-shell' ? fakeRoot : null) };
        try {
          ctrl.locale = 'zh-tw';
          ctrl._applyZhHantDom(fakeRoot);
          assert.strictEqual(tNorm.nodeValue, '時間軸');
          assert.strictEqual(tProper1.nodeValue, '王濬');
          assert.strictEqual(tProper2.nodeValue, '麴氏高昌');
          ctrl.locale = 'zh';
          ctrl._applyZhHantDom(fakeRoot);
          assert.strictEqual(tNorm.nodeValue, '时间轴', '_applyZhHantDom must restore converted zh-tw text back to zh');
          assert.strictEqual(tProper1.nodeValue, '王濬', '_applyZhHantDom must not corrupt 王濬 to 王浚');
          assert.strictEqual(tProper2.nodeValue, '麴氏高昌', '_applyZhHantDom must not corrupt 麴氏高昌 to 曲氏高昌');
          assert.strictEqual(tProper3.nodeValue, '南朝宋昇明', '_applyZhHantDom must not corrupt 南朝宋昇明 to 南朝宋升明');
        } finally {
          if (prevDoc === undefined) delete sandbox.document;
          else sandbox.document = prevDoc;
        }
      }
      ctrl.locale = 'zh';
      {
        const jzJiangxi = ctrl._queryQuickSearch('江州').filter(
          (h) => (h.kind === 'region' || h.kind === 'prefecture') && h.titleZh === '江州' && h.coord && h.coord[1] > 25
        );
        assert.strictEqual(jzJiangxi.length, 1, 'Same-province Jiangxi 江州 centroid drift must stay merged');
        const ytfPrefs = ctrl._queryQuickSearch('应天府').filter((h) => h.kind === 'prefecture' && h.titleZh === '应天府');
        assert(ytfPrefs.length >= 2, 'Distinct homonymous prefectures 应天府 (Song Shangqiu vs Ming Nanjing) must stay separate');
      }
      ctrl.locale = 'zh-tw';
      const zgD = dynasties.find((d) => d.key === 'zhanguo');
      const jlSettle = zgD.settlements.find((s) => s.ancient === '金陵邑');
      const twClue = ctrl._sanitizeChallengeClue(ctrl.trTerm(jlSettle.remark), jlSettle, '金陵邑');
      assert(!twClue.includes('南京'), `zh-tw quiz clue must sanitize modern city leak: ${twClue}`);

      // 6. Narrator speaks Person Chronicle event body and preserves English punctuation
      ctrl.locale = 'zh';
      const sushiState = ctrl._buildPersonTracksAndEvents([ctrl._resolvePersonProfile('sushi')]);
      ctrl.activePerson = sushiState;
      ctrl.activePersonEventIdx = 0;
      ctrl.playSpeed = 1;
      const pSpoken = ctrl._buildNarrationText({ forceIntro: true });
      assert(pSpoken.includes('苏轼') && pSpoken.length > 15, 'Narrator must speak Person Chronicle event textZh');
      ctrl.locale = 'en';
      const enSpoken = ctrl._cleanSpokenText("Battle of Guandu: Yuan Shao's depot at Chang'an — 200 CE");
      assert(enSpoken.includes("Yuan Shao's") && enSpoken.includes("Chang'an") && !/[\u4e00-\u9fff，]/.test(enSpoken));
      ctrl.activePerson = null;

      // 7. Multi-person chronological sort & 0-event profile crash safety
      ctrl.locale = 'zh';
      const fhState = ctrl._buildPersonTracksAndEvents([
        ctrl._resolvePersonProfile('fujian'),
        ctrl._resolvePersonProfile('huanwen'),
      ]);
      for (let i = 1; i < fhState.events.length; i++) {
        assert(fhState.events[i].year >= fhState.events[i - 1].year, 'Merged multi-person events must stay chronologically sorted');
      }
      const zeroTrackState = ctrl._buildPersonTracksAndEvents([
        ctrl._resolvePersonProfile('caocao'),
        { key: 'empty_test', zh: '无事人', en: 'Empty', tokens: ['__NO_MATCH__'], span: [200, 220] },
        ctrl._resolvePersonProfile('liubei'),
      ]);
      assert.strictEqual(zeroTrackState.tracks.length, 2);
      assert.strictEqual(zeroTrackState.tracks[1].personIdx, 1, 'Compacted track personIdx must match tracks[] index');

      // 8. Liu Yu 404-417 Eastern Jin stops must not leak into Southern & Northern Dynasties row
      const nbDyn = dynasties.find((d) => d.key === 'nanbei');
      const nbPlaceEvs = ctrl._collectPlaceEventsForDynasty(nbDyn, 118.801, 32.061, null);
      assert(!nbPlaceEvs.some((e) => e.year < 420), 'nanbei genealogy row must not include pre-420 Liu Yu Eastern Jin stops');

      // 9. Western Jin 316 CE included in _polityPhaseRuns, Feedback context reads activeTraceLabel, Annotate calls stopChallenge
      assert(ctrl._polityPhaseRuns().some((r) => r.dynasty.key === 'xijin' && r.from <= 316 && r.to >= 316));
      {
        const djIdx = dynasties.findIndex((d) => d.key === 'dongjin');
        const mockCtrl = Object.create(ControllerClass.prototype);
        let focusCleared = false;
        let chronicleRebuilt = false;
        let chromeReset = false;
        Object.assign(mockCtrl, {
          dynasties,
          snapshots,
          minYear: ctrl.minYear,
          maxYear: ctrl.maxYear,
          year: 380,
          dynastyIdx: djIdx,
          activeSnapKey: ctrl._resolveSnapKey(dynasties[djIdx], 400),
          activePolity: { zh: '前秦', from: 351, to: 394 },
          grpSettlements: { firstChild: {} },
          lastRenderedSnap: null,
          activeSettlementMask: 'm',
          activeHydroMask: 'h',
          _scheduleUrlSync() {},
          _resetPolityPaneChrome() { chromeReset = true; },
          _setPolityFocus(p) { if (p === null) focusCleared = true; },
          _runWithDeferredTypography(fn) { fn(); },
          _renderChroniclePane() { chronicleRebuilt = true; },
          _renderLegendBox() {},
          _settlementMask() { return 'm'; },
          _hydroMask() { return 'h'; },
          _highlightCurrentMilestone() {},
          _updateMilestoneStates() {},
          _renderCorridors() {},
          _syncAutoMilestoneBalloon() {},
          _revealScrubberYear() {},
          _syncScrubberUi() {},
          _id() { return null; },
        });
        mockCtrl.jumpToYear(400);
        assert.strictEqual(mockCtrl.activePolity, null, 'Expired polity within same dynasty must clear activePolity');
        assert(chromeReset && focusCleared && chronicleRebuilt, 'Expired polity within same dynasty must reset chrome, clear map focus, and re-render chronicle pane');
      }
      ctrl.activeTrace = [108.94, 34.34];
      ctrl.activeTraceLabel = '长安';
      assert(ctrl._buildFeedbackContext().includes('长安'), 'Feedback context must include traced place label');
      assert(!appCode.includes('this.endChallenge'), 'atlas_annotate.js must call stopChallenge(), not nonexistent endChallenge()');
      {
        const annotSrc = fs.readFileSync(path.join(ROOT, 'js', 'atlas_annotate.js'), 'utf8');
        assert(
          !annotSrc.includes('annotate-marker-menu') &&
            !annotSrc.includes('annot-marker-drop') &&
            !annotSrc.includes('annot-caret'),
          'atlas_annotate.js must not retain removed drop marker style or marker submenu'
        );
        assert(
          annotSrc.includes('act-annot-export') &&
            annotSrc.includes('exportAnnotatedMap') &&
            annotSrc.includes('deanchen.me/jiangshan-map') &&
            annotSrc.includes('html[lang=') &&
            annotSrc.includes('clearTimeout(st._exportTimer)') &&
            annotSrc.includes('loadExportAssetDataUrl') &&
            annotSrc.includes("clone.classList.remove('is-terrain-pending')"),
          'atlas_annotate.js must expose #act-annot-export PNG export with inline terrain relief, locale CSS rewrite, timer cleanup, and restrained site watermark'
        );
        const styleSrc = fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
        assert(!styleSrc.includes('#annotate-marker-menu'), 'css/style.css must remove #annotate-marker-menu styles');
        assert(
          styleSrc.includes('@media (max-width: 1180px)') &&
            styleSrc.includes('#annotate-bar .annot-btn-lbl'),
          'css/style.css must collapse #annotate-bar button labels on narrow desktop viewports'
        );
        const mobileBlock = styleSrc.slice(styleSrc.indexOf('@media (max-width: 900px)'));
        assert(
          /#act-person-compare\s*\{\s*display:\s*none;\s*\}/.test(mobileBlock),
          'css/style.css must hide #act-person-compare inside @media (max-width: 900px)'
        );
      }
      assert(!fs.existsSync(path.join(ROOT, '_shot_144.html')), 'Temporary _shot_144.html must not exist at repo root');

      // 10. P2 regression guards: synthetic milestone badges, Mercator/coord bounds, embed year-0 & step clamp,
      //     partial 2-stop fallback, inline year propagation, 3-track convergence clustering, zh-Hant idempotence, failed snap retry
      {
        const dhDyn = dynasties.find((d) => d.key === 'donghan');
        const xjDyn = dynasties.find((d) => d.key === 'xijin');
        assert.strictEqual(ctrl._findStoryForMilestone(dhDyn, { year: 208, headline: 'synthetic' }), null, 'Synthetic landmark at 208 must not attach Red Cliffs story badge');
        assert.strictEqual(ctrl._findRelicStopForMilestone(xjDyn, { year: 311, headline: 'synthetic' }), null, 'Synthetic landmark at 311 must not attach Relic badge');

        const [sxPole, syPole] = Object.getPrototypeOf(ctrl.projector).toScreen.call(ctrl.projector, 116, 95);
        assert(Number.isFinite(sxPole) && Number.isFinite(syPole), 'MercatorProjector must clamp latitude to avoid Infinity/NaN');
        const badCoord = ctrl.inspect({ year: 741, lng: 999, lat: 999 });
        assert.strictEqual(badCoord.coord, null, 'Out-of-range explicit lng/lat must be rejected');

        const embCtrl = Object.create(ControllerClass.prototype);
        Object.assign(embCtrl, { minYear: -403, maxYear: 2026, embed: { from: -200, to: 0, lock: false, year: null } });
        embCtrl._applyEmbedYearRange();
        assert.deepStrictEqual([embCtrl.minYear, embCtrl.maxYear], [-200, -1], 'Embed to=0 must normalize to -1');
        const embRev = Object.create(ControllerClass.prototype);
        Object.assign(embRev, { minYear: -403, maxYear: 2026, embed: { from: 0, to: -200, lock: false, year: null } });
        embRev._applyEmbedYearRange();
        assert.deepStrictEqual([embRev.minYear, embRev.maxYear], [-200, -1], 'Reversed embed from=0&to=-200 must normalize to [-200, -1]');
        const embZero = Object.create(ControllerClass.prototype);
        Object.assign(embZero, { minYear: -403, maxYear: 2026, embed: { from: 0, to: 0, lock: true, year: 0 } });
        embZero._applyEmbedYearRange();
        assert.deepStrictEqual([embZero.minYear, embZero.maxYear], [1, 1], 'Embed year=0 must normalize to 1');

        const stepEmbed = Object.create(ControllerClass.prototype);
        let jumped = 0;
        Object.assign(stepEmbed, {
          dynasties,
          minYear: 618,
          maxYear: 907,
          year: 907,
          dynastyIdx: dynasties.findIndex((d) => d.key === 'tang'),
          _recordGestureClick() {},
          stopAutoplay() {},
          _isMilestonesHidden() { return false; },
          jumpToYear() { jumped++; },
        });
        stepEmbed.stepTimelineNode(1);
        assert.strictEqual(jumped, 0, 'stepTimelineNode(+1) at embed maxYear must not jump outside bounds');
        stepEmbed.year = 618;
        stepEmbed.stepTimelineNode(-1);
        assert.strictEqual(jumped, 0, 'stepTimelineNode(-1) at embed minYear must not jump outside bounds');

        ctrl.year = -403;
        const mixedInline = ctrl.inspect({ place: '755:范阳,洛阳;长安,成都' });
        assert.strictEqual(mixedInline.route.length, 4);
        assert(mixedInline.route.every((st) => st.year === 755), 'Untagged stops across tracks after inline year must inherit 755 when year arg is omitted');
        const partialTwo = ctrl.inspect({ year: 755, place: '长安,不存在的地点xyz' });
        assert(partialTwo.coord && partialTwo.resolvedName === '长安', 'Partially resolved 2-stop inspect must fall back to the valid stop');

        assert.strictEqual(sandbox.window.ZH_HANT_CONV.toHant('苎'), '苧');
        assert.strictEqual(sandbox.window.ZH_HANT_CONV.toHant('苧'), '苧', 'zh_hant toHant must be idempotent on 苧');

        // 3-track convergence clustering & color consistency when track 0 is missing
        const convNodes = [];
        const convCtrl = Object.create(ControllerClass.prototype);
        Object.assign(convCtrl, {
          locale: 'zh',
          projector: ctrl.projector,
          customRouteStopIdx: -1,
          grpJourney: { innerHTML: '' },
          _svgNode(tag, attrs, parent) {
            const node = { tag, attrs, style: {}, children: [], textContent: '' };
            if (parent === convCtrl.grpJourney) convNodes.push(node);
            else if (parent && parent.children) parent.children.push(node);
            return node;
          },
          _buildJourneySegmentInfo: ctrl._buildJourneySegmentInfo,
          _renderCartographicTrajectory() {},
          _rescaleSvgTypography() {},
        });
        const chibi = ctrl.resolvePlace('赤壁', 208);
        const xuchang = ctrl.resolvePlace('许昌', 208);
        const chaisang = ctrl.resolvePlace('柴桑', 208);
        const jiangling = ctrl.resolvePlace('江陵', 208);
        convCtrl._drawCustomRouteOverlay([
          { query: '许昌', name: '许昌', year: 208, trackIdx: 1, trackStepNum: 1, lng: xuchang.lng, lat: xuchang.lat, coord: [xuchang.lng, xuchang.lat] },
          { query: '赤壁', name: '赤壁', year: 208, trackIdx: 1, trackStepNum: 2, lng: chibi.lng, lat: chibi.lat, coord: [chibi.lng, chibi.lat] },
          { query: '柴桑', name: '柴桑', year: 208, trackIdx: 2, trackStepNum: 1, lng: chaisang.lng, lat: chaisang.lat, coord: [chaisang.lng, chaisang.lat] },
          { query: '赤壁', name: '赤壁', year: 208, trackIdx: 2, trackStepNum: 2, lng: chibi.lng, lat: chibi.lat, coord: [chibi.lng, chibi.lat] },
          { query: '江陵', name: '江陵', year: 208, trackIdx: 3, trackStepNum: 1, lng: jiangling.lng, lat: jiangling.lat, coord: [jiangling.lng, jiangling.lat] },
          { query: '赤壁', name: '赤壁', year: 208, trackIdx: 3, trackStepNum: 2, lng: chibi.lng, lat: chibi.lat, coord: [chibi.lng, chibi.lat] },
        ]);
        const meetNodes = convNodes.filter((n) => n.attrs.class.includes('is-intersect'));
        assert.strictEqual(meetNodes.length, 1, '3 converging tracks at one point must render exactly 1 convergence pill');
        const meetDots = meetNodes[0].children.filter((c) => c.attrs.class === 'jn-meet-dot');
        assert.strictEqual(meetDots.length, 3, '3-track convergence pill must contain 3 colored dots');
        assert.strictEqual(meetDots[0].attrs.fill, ControllerClass.PERSON_TRACK_PALETTE[0], 'Non-zero-based track IDs must still map to palette[0..N-1]');

        // Non-transitive screen-distance convergence: d(0,1)=12, d(1,2)=12, d(0,2)=24 must render all 3 stops (never drop stop 2)
        convNodes.length = 0;
        convCtrl.projector = {
          toScreen: (lng) => (lng === 100 ? [500, 300] : lng === 100.1 ? [512, 300] : [524, 300]),
          greatCircleKm: () => 20,
        };
        convCtrl._drawCustomRouteOverlay([
          { query: 'A', name: 'A', year: 208, trackIdx: 0, trackStepNum: 1, lng: 100, lat: 30, coord: [100, 30] },
          { query: 'B', name: 'B', year: 208, trackIdx: 1, trackStepNum: 1, lng: 100.1, lat: 30, coord: [100.1, 30] },
          { query: 'C', name: 'C', year: 208, trackIdx: 2, trackStepNum: 1, lng: 100.2, lat: 30, coord: [100.2, 30] },
        ]);
        const chainDots = convNodes.reduce(
          (sum, n) => sum + n.children.filter((c) => c.attrs.class === 'jn-meet-dot' || c.attrs.class === 'jn-disc').length,
          0
        );
        assert.strictEqual(chainDots, 3, 'Non-transitive convergence chain must render all 3 stops without dropping stop 2');
      }

      // Silk Road & Maritime Silk Road quick search + corridor focus mode (Discussion #779)
      {
        const landHits = ctrl._queryQuickSearch('丝绸之路');
        assert(
          landHits.some((h) => h.kind === 'corridor' && h.corridorGroup === 'silk_land'),
          'Quick search for "丝绸之路" must return kind="corridor" hit for silk_land'
        );
        assert.strictEqual(
          ctrl._resolvePersonProfile('丝绸之路'),
          null,
          '"丝绸之路" must continue returning null from _resolvePersonProfile'
        );
        assert(
          !landHits.some((h) => h.kind === 'person'),
          'Quick search for "丝绸之路" must still avoid fabricated person hits'
        );

        const seaHits = ctrl._queryQuickSearch('海上丝绸之路');
        assert(
          seaHits.some((h) => h.kind === 'corridor' && h.corridorGroup === 'silk_sea'),
          'Quick search for "海上丝绸之路" must return kind="corridor" hit for silk_sea'
        );

        const makeClassList = () => {
          const set = new Set();
          return {
            add: (...cls) => cls.forEach((c) => set.add(c)),
            remove: (...cls) => cls.forEach((c) => set.delete(c)),
            toggle: (c, force) => {
              const on = force === undefined ? !set.has(c) : Boolean(force);
              if (on) set.add(c);
              else set.delete(c);
              return on;
            },
            contains: (c) => set.has(c),
          };
        };
        const makeEl = (tag, attrs = {}) => {
          const el = {
            tag,
            attrs: { ...attrs },
            dataset: {},
            children: [],
            textContent: '',
            classList: makeClassList(),
            get firstChild() {
              return this.children[0] || null;
            },
            set innerHTML(v) {
              if (v === '') this.children = [];
            },
            getAttribute(k) {
              return this.attrs[k] !== undefined ? String(this.attrs[k]) : null;
            },
            setAttribute(k, v) {
              this.attrs[k] = String(v);
              if (k === 'class') {
                String(v)
                  .split(/\s+/)
                  .filter(Boolean)
                  .forEach((c) => this.classList.add(c));
              } else if (k.startsWith('data-')) {
                const dk = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
                this.dataset[dk] = String(v);
              }
            },
            querySelectorAll(sel) {
              const classes = sel.split(',').map((s) => s.trim().replace(/^\./, ''));
              const out = [];
              const walk = (n) => {
                for (const ch of n.children || []) {
                  if (classes.some((c) => ch.classList.contains(c))) out.push(ch);
                  walk(ch);
                }
              };
              walk(this);
              return out;
            },
          };
          for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
          return el;
        };

        const chkCorridors = { checked: true };
        const corrCtrl = Object.assign(Object.create(ctrl), {
          year: 742,
          locale: 'zh',
          corridors: ctrl.corridors,
          projector: ctrl.projector,
          activeCorridorFocus: null,
          _hoverCorridorFocus: null,
          activeTrace: null,
          activePerson: null,
          activePolity: null,
          eraFocus: null,
          activeMilestone: null,
          activeCustomRoute: null,
          challenge: null,
          playing: false,
          personTimer: null,
          mobileChronicleOpen: false,
          svg: makeEl('svg'),
          grpCorridors: makeEl('g'),
          grpCorridorNodes: makeEl('g'),
          _id: (id) => (id === 'chk-corridors' ? chkCorridors : null),
          _svgNode(tag, attrs, parent) {
            const node = makeEl(tag, attrs);
            if (parent && parent.children) parent.children.push(node);
            return node;
          },
          _rescaleSvgTypography() {},
          _renderLegendBox() {},
          closeMilestoneBalloon() {},
        });
        corrCtrl._renderCorridors();
        assert(corrCtrl.focusCorridorGroup('silk_land'), 'focusCorridorGroup("silk_land") must succeed in 742 CE');
        assert.strictEqual(
          corrCtrl.activeCorridorFocus && corrCtrl.activeCorridorFocus.group,
          'silk_land',
          'activeCorridorFocus.group must be set to silk_land'
        );
        assert(
          corrCtrl.svg.classList.contains('has-corridor-focus'),
          'svg must carry has-corridor-focus while locked'
        );
        const focusedNodes = corrCtrl.grpCorridorNodes.querySelectorAll('.corridor-node');
        const nodeNames = focusedNodes.map((n) => n.dataset.rawName);
        for (const expectedStop of ['长安', '敦煌', '高昌', '龟兹', '疏勒', '于阗']) {
          assert(nodeNames.includes(expectedStop), `Focused Land Silk Road nodes must include ${expectedStop}`);
        }
        assert.strictEqual(
          nodeNames.filter((n) => n === '疏勒').length,
          1,
          'Overlapping Kashgar (疏勒) endpoint between silk_north and silk_south must be deduplicated'
        );
        assert.strictEqual(corrCtrl._dismissTopOverlay(), true, '_dismissTopOverlay() must clear activeCorridorFocus');
        assert.strictEqual(corrCtrl.activeCorridorFocus, null, 'activeCorridorFocus must be null after dismiss');
        assert.strictEqual(
          corrCtrl.grpCorridorNodes.querySelectorAll('.corridor-node').length,
          0,
          '#grp-corridor-nodes must be cleared when corridor focus exits'
        );

        // Unchecking #chk-corridors while focused must clear focus cleanly
        assert(corrCtrl.focusCorridorGroup('silk_sea'), 'focusCorridorGroup("silk_sea") must succeed in 742 CE');
        const tangSeaNames = corrCtrl.grpCorridorNodes.querySelectorAll('.corridor-node').map((n) => n.dataset.rawName);
        assert(
          tangSeaNames.includes('马六甲海峡') && !tangSeaNames.includes('满剌加'),
          '742 CE Maritime Silk Road must show 马六甲海峡 rather than anachronistic Ming 满剌加'
        );

        // Auto milestone balloon must stay suppressed during corridor focus
        let autoBalloonOpened = false;
        const origOpenBalloon = corrCtrl.openMilestoneBalloon;
        corrCtrl.openMilestoneBalloon = () => { autoBalloonOpened = true; };
        corrCtrl._syncAutoMilestoneBalloon(dynasties.find((d) => d.key === 'tang'));
        assert.strictEqual(autoBalloonOpened, false, '_syncAutoMilestoneBalloon must stay suppressed during corridor focus');
        corrCtrl.openMilestoneBalloon = origOpenBalloon;

        chkCorridors.checked = false;
        corrCtrl.grpCorridors.classList.toggle('is-hidden', true);
        corrCtrl.svg.classList.toggle('is-corridors-hidden', true);
        corrCtrl.clearCorridorFocus({ renderLegend: false });
        assert.strictEqual(corrCtrl.activeCorridorFocus, null);
        assert.strictEqual(corrCtrl.grpCorridorNodes.children.length, 0);

        // In 1411 CE (Zheng He window), narrower zhenghe span must override sea_silk endpoint with 满剌加
        chkCorridors.checked = true;
        corrCtrl.grpCorridors.classList.toggle('is-hidden', false);
        corrCtrl.svg.classList.toggle('is-corridors-hidden', false);
        corrCtrl.year = 1411;
        corrCtrl.activeCorridorMask = null;
        corrCtrl._renderCorridors();
        assert(corrCtrl.focusCorridorGroup('silk_sea'), 'focusCorridorGroup("silk_sea") must succeed in 1411 CE');
        const mingSeaNames = corrCtrl.grpCorridorNodes.querySelectorAll('.corridor-node').map((n) => n.dataset.rawName);
        assert(
          mingSeaNames.includes('满剌加') && mingSeaNames.includes('泉州') && !mingSeaNames.includes('马六甲海峡'),
          '1411 CE Maritime Silk Road must merge sea_silk + zhenghe and display 满剌加'
        );

        // All corridor nodes with English labels must stay free of CJK characters
        for (const corr of ctrl.corridors) {
          for (const node of corr.nodes || []) {
            assert(!/[\u4e00-\u9fff]/.test(node.en || ''), `Corridor node ${node.name} en must be English-only`);
            if (node.modernEn) {
              assert(!/[\u4e00-\u9fff]/.test(node.modernEn), `Corridor node ${node.name} modernEn must be English-only`);
            }
          }
        }
      }
    } finally {
      ctrl.locale = prevLoc;
      ctrl.year = prevYear;
      ctrl.activePerson = prevActivePerson;
      ctrl.activePersonEventIdx = prevActivePersonIdx;
      ctrl.activeTrace = prevActiveTrace;
      ctrl.activeTraceLabel = prevActiveTraceLabel;
    }
  }

  // Guqin music pause affordance, localized tooltips & audio state-desync guard
  {
    assert(
      indexHtml.includes('id="act-music" class="action-btn subtle music-btn" type="button" aria-pressed="false"') &&
        indexHtml.includes('music-ico-note') &&
        indexHtml.includes('music-ico-pause') &&
        indexHtml.includes('id="act-music-next" class="action-btn subtle music-next-btn is-hidden" type="button"'),
      'index.html must include note/pause dual icons, type="button", and aria-pressed="false" on #act-music'
    );
    assert(
      cssSrc.includes('.music-pill-group .music-btn.is-active .music-ico-pause') &&
        cssSrc.includes('.music-pill-group .music-btn.is-active:hover'),
      'css/style.css must swap to .music-ico-pause and keep hover feedback when .music-btn.is-active'
    );

    const makeMockEl = () => {
      const classes = new Set();
      const attrs = {};
      return {
        textContent: '',
        title: '',
        classList: {
          toggle: (cls, force) => {
            const on = force === undefined ? !classes.has(cls) : Boolean(force);
            if (on) classes.add(cls);
            else classes.delete(cls);
            return on;
          },
          contains: (cls) => classes.has(cls),
        },
        setAttribute: (k, v) => {
          attrs[k] = String(v);
        },
        getAttribute: (k) => (k in attrs ? attrs[k] : null),
      };
    };

    const mockBtn = makeMockEl();
    const mockLbl = makeMockEl();
    const mockNext = makeMockEl();
    mockNext.classList.toggle('is-hidden', true);

    const musicCtrl = Object.assign(Object.create(Object.getPrototypeOf(ctrl)), {
      locale: 'zh',
      musicPlaying: false,
      musicTrackIdx: 0,
      musicAudio: null,
      _id: (id) =>
        id === 'act-music' ? mockBtn : id === 'lbl-music' ? mockLbl : id === 'act-music-next' ? mockNext : null,
    });

    // Idle states (zh / zh-tw / en)
    musicCtrl._updateMusicUi();
    assert.strictEqual(mockBtn.classList.contains('is-active'), false);
    assert.strictEqual(mockBtn.getAttribute('aria-pressed'), 'false');
    assert(mockBtn.title.includes('播放') && mockBtn.title.includes('流水'), `Unexpected zh idle title: ${mockBtn.title}`);
    assert.strictEqual(mockBtn.getAttribute('aria-label'), mockBtn.title);
    assert.strictEqual(mockNext.classList.contains('is-hidden'), true);

    // Playing states (zh / zh-tw / en)
    musicCtrl.musicPlaying = true;
    musicCtrl._updateMusicUi();
    assert.strictEqual(mockBtn.classList.contains('is-active'), true);
    assert.strictEqual(mockBtn.getAttribute('aria-pressed'), 'true');
    assert(mockBtn.title.includes('暂停') && mockBtn.title.includes('流水'), `Unexpected zh playing title: ${mockBtn.title}`);
    assert.strictEqual(mockBtn.getAttribute('aria-label'), mockBtn.title);
    assert.strictEqual(mockNext.classList.contains('is-hidden'), false);
    assert(mockNext.getAttribute('aria-label').includes('切换下一首'));

    musicCtrl.locale = 'zh-tw';
    musicCtrl._updateMusicUi();
    assert(mockBtn.title.includes('暫停') && mockBtn.title.includes('流水'), `Unexpected zh-tw playing title: ${mockBtn.title}`);
    assert.strictEqual(mockBtn.getAttribute('aria-label'), mockBtn.title);

    musicCtrl.locale = 'en';
    musicCtrl._updateMusicUi();
    assert(mockBtn.title.includes('Click to pause') && mockBtn.title.includes('Flowing Water'), `Unexpected en playing title: ${mockBtn.title}`);
    assert.strictEqual(mockBtn.getAttribute('aria-label'), mockBtn.title);
    assert.strictEqual(mockNext.getAttribute('aria-label'), 'Switch Guqin track');

    musicCtrl.musicPlaying = false;
    musicCtrl._updateMusicUi();
    assert(mockBtn.title.includes('Play') && mockBtn.title.includes('Flowing Water'), `Unexpected en idle title: ${mockBtn.title}`);

    // Desync guard: if audio is still unpaused when musicPlaying is false, toggleMusic() must pause it
    let pausedCalled = false;
    musicCtrl.musicPlaying = false;
    musicCtrl.musicAudio = {
      paused: false,
      pause() {
        pausedCalled = true;
        this.paused = true;
      },
    };
    musicCtrl.toggleMusic();
    assert.strictEqual(pausedCalled, true, 'toggleMusic() must pause an unpaused audio element even if musicPlaying drifted false');
    assert.strictEqual(musicCtrl.musicPlaying, false);
  }
}

module.exports = { runSearchRuntimeSuite };
