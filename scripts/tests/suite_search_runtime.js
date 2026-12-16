'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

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
        [[-145, '夏阳龙门（韩城）'], [-126, '会稽（绍兴）'], [-110, '河洛之间'], [-104, '长安'], [-99, '长安'], [-91, '长安']],
        'Sima Qian must keep six ordered events, with the third stop in Heluo, not on Mount Tai'
      );
      assert.strictEqual(simaEvents[2].journeySourceKey, 'journey:simaqian:-110');
      assert(simaEvents[2].textZh.includes('具体会面地点未详') && simaEvents[2].textEn.includes('exact meeting site is unknown'));
      const taishan = wuEvents.find((ev) => ev.year === -110 && ev.siteZh === '泰山');
      assert.strictEqual(wuEvents.length, 23);
      assert(taishan && taishan.month === 4 && !taishan.textZh.includes('司马'), 'Emperor Wu retains the distinct Mount Tai rites');
      assert(!Object.hasOwn(simaqian.stops[0], 'month'), 'The Heluo meeting has no independently established month');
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
          const savedJourneys = sandbox.window.ATLAS_LORE_DATA.HISTORICAL_JOURNEYS;
          const savedLoreLoaded = ctrl._loreDetailLoaded;
          const savedLorePromise = ctrl._loreDetailPromise;
          const savedLoadScriptOnce = ctrl._loadScriptOnce;
          let requestedSrc = null;
          try {
            sandbox.window.ATLAS_LORE_DETAIL_LOADED = false;
            delete sandbox.window.ATLAS_LORE_DATA.PLACE_LANDMARK_EVENTS;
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
            ctrl._loadScriptOnce = (src) => {
              requestedSrc = src;
              sandbox.window.ATLAS_LORE_DATA.PLACE_LANDMARK_EVENTS = savedLandmarks;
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
          } finally {
            sandbox.window.ATLAS_LORE_DETAIL_LOADED = savedLoreSentinel;
            sandbox.window.ATLAS_LORE_DATA.PLACE_LANDMARK_EVENTS = savedLandmarks;
            sandbox.window.ATLAS_LORE_DATA.HISTORICAL_JOURNEYS = savedJourneys;
            ctrl._loreDetailLoaded = savedLoreLoaded;
            ctrl._loreDetailPromise = savedLorePromise;
            ctrl._loadScriptOnce = savedLoadScriptOnce;
            ctrl.searchIndex = null;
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
        const cjkIdxLeaks = enIdx.filter(
          (e) => /[\u4e00-\u9fff]/.test(e.titleEn || '') || /[\u4e00-\u9fff]/.test(e.subEn || '')
        );
        assert.strictEqual(
          cjkIdxLeaks.length,
          0,
          `English searchIndex must have 0 CJK leaks in titleEn/subEn, found ${cjkIdxLeaks.length}: ${JSON.stringify(cjkIdxLeaks[0])}`
        );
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
        {
          const makeQuizEl = (tag = 'div') => {
            const attrs = new Map();
            const classes = new Set();
            const children = [];
            let html = '';
            return {
              tagName: tag.toUpperCase(),
              textContent: '',
              disabled: false,
              checked: true,
              onclick: null,
              style: {},
              dataset: {},
              children,
              childNodes: [],
              get innerHTML() { return html; },
              set innerHTML(v) { html = String(v); if (v === '') children.length = 0; },
              classList: {
                add: (...cs) => cs.forEach((c) => classes.add(c)),
                remove: (...cs) => cs.forEach((c) => classes.delete(c)),
                toggle: (c, force) => {
                  const on = force === undefined ? !classes.has(c) : Boolean(force);
                  if (on) classes.add(c); else classes.delete(c);
                  return on;
                },
                contains: (c) => classes.has(c),
              },
              setAttribute: (k, v) => {
                attrs.set(k, String(v));
                if (k === 'class') {
                  classes.clear();
                  String(v).split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
                }
              },
              getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
              appendChild: (ch) => { children.push(ch); return ch; },
              getBoundingClientRect: () => ({ left: 10, top: 10, right: 90, bottom: 30, width: 800, height: 600 }),
              getComputedTextLength: () => 44,
              querySelector: function (sel) {
                for (const ch of children) {
                  const match = sel.startsWith('text.')
                    ? ch.tagName === 'TEXT' && ch.classList.contains(sel.slice(5))
                    : sel.startsWith('.')
                      ? ch.classList.contains(sel.slice(1))
                      : ch.tagName === sel.toUpperCase();
                  if (match) return ch;
                  const sub = ch.querySelector && ch.querySelector(sel);
                  if (sub) return sub;
                }
                return null;
              },
            };
          };
          const quizEls = new Map();
          const getQuizEl = (id) => {
            if (!quizEls.has(id)) quizEls.set(id, makeQuizEl('div'));
            return quizEls.get(id);
          };
          const qCtrl = Object.create(ControllerClass.prototype);
          Object.assign(qCtrl, {
            projector: new sandbox.window.MercatorProjector(1000, 700, {
              west: 66,
              east: 142,
              south: 14,
              north: 55,
            }),
            dynasties,
            snapshots,
            enLocale,
            minYear: ctrl.minYear,
            maxYear: ctrl.maxYear,
            locale: 'zh',
            year: -221,
            dynastyIdx: 1,
            camera: { x: 0, y: 0, w: 1000, h: 700, zoom: 1 },
            svg: makeQuizEl('svg'),
            grpChallenge: makeQuizEl('g'),
            grpSettlements: makeQuizEl('g'),
            grpMilestones: makeQuizEl('g'),
            hoverTip: makeQuizEl('div'),
            _id: getQuizEl,
            _svgNode: (tag, attrs = {}, parent = null) => {
              const n = makeQuizEl(tag);
              for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
              if (parent) parent.appendChild(n);
              return n;
            },
            _applyZhHantDom: () => {},
            _recordGestureClick: () => {},
            stopAutoplay: () => {},
            clearCustomRoute: () => {},
            closeMilestoneBalloon: () => {},
            closeGenealogyCard: () => {},
            _syncImmersivePaneState: () => {},
            _scheduleUrlSync: () => {},
            _syncDocumentSeoMeta: () => {},
            _animateCameraTo: (cam) => { qCtrl.camera = { ...cam }; },
            _getDefaultCamera: () => ({ x: 0, y: 0, w: 1000, h: 700, zoom: 1 }),
            resetCamera: () => {},
            jumpToYear: (y) => { qCtrl.year = y; },
            _ensureDynastySnapshots: () => Promise.resolve(),
            _invalidateTypographyLayout: () => {},
            _syncMobileOverlayState: () => {},
            _rescaleSvgTypography: () => { qCtrl._rescaleQuizChip(1000, 1); },
          });
          qCtrl._initTimelineBands();
          if (!sandbox.window.JiangshanQuizPoster) {
            vm.runInContext(
              fs.readFileSync(path.join(JS_DIR, 'quiz_poster.js'), 'utf8'),
              sandbox
            );
          }
          for (const loc of ['zh', 'zh-tw', 'en']) {
            qCtrl.locale = loc;
            qCtrl.startChallenge({ preferCurrentDynasty: true });
            assert(qCtrl.challenge && qCtrl.challenge.deck.length === 5, `Quiz deck failed for ${loc}`);
            assert.strictEqual(
              getQuizEl('challenge-mobile-dock').classList.contains('is-hidden'),
              false,
              `Mobile dock must show on startChallenge (${loc})`
            );
            assert.strictEqual(
              getQuizEl('act-quiz-mobile-cta').classList.contains('is-hidden'),
              true,
              `Mobile CTA must stay hidden before dropping a pin (${loc})`
            );
            qCtrl._previewLocatePin(500, 350);
            assert(Array.isArray(qCtrl.challenge.pendingGuess), `pendingGuess not set for ${loc}`);
            assert.strictEqual(
              getQuizEl('act-quiz-mobile-cta').classList.contains('is-hidden'),
              false,
              `Mobile CTA must show after dropping a pin (${loc})`
            );
            assert.strictEqual(qCtrl._quizChipAt(50, 20), true, `_quizChipAt hit failed for ${loc}`);
            assert.strictEqual(qCtrl._quizChipAt(500, 500), false, `_quizChipAt miss failed for ${loc}`);
            const [tx, ty] = qCtrl.projector.toScreen(...qCtrl.challenge.deck[0].settlement.coord);
            qCtrl._evaluateLocateClick(tx, ty);
            assert.strictEqual(qCtrl.challenge.answered, true);
            assert.strictEqual(qCtrl.challenge.lastPts, 20);
            assert.strictEqual(qCtrl.challenge.history.length, 1, `Expected quiz history for ${loc}`);
            assert.strictEqual(
              getQuizEl('act-quiz-mobile-cta').classList.contains('is-hidden'),
              false,
              `Mobile CTA must show Next Question after reveal (${loc})`
            );
            qCtrl._finishChallenge();
            assert.strictEqual(qCtrl.challenge.finished, true);
            assert.strictEqual(
              getQuizEl('challenge-mobile-dock').classList.contains('is-hidden'),
              false,
              `Mobile dock must remain visible on quiz finish for bottom finish actions (${loc})`
            );
            assert.strictEqual(
              getQuizEl('act-quiz-mobile-cta').classList.contains('is-hidden'),
              true,
              `Round CTA must hide on quiz finish (${loc})`
            );
            assert.strictEqual(
              getQuizEl('challenge-mobile-finish-actions').classList.contains('is-hidden'),
              false,
              `Mobile finish action row must show on quiz finish (${loc})`
            );
            assert.strictEqual(
              getQuizEl('act-share-quiz').classList.contains('is-hidden'),
              false,
              `#act-share-quiz must be visible after finishing quiz (${loc})`
            );
            const pData = sandbox.window.JiangshanQuizPoster.buildPosterData(qCtrl);
            assert.strictEqual(pData.total, 20);
            assert.strictEqual(pData.maxTotal, 100);
            assert.strictEqual(pData.items.length, 1);
            assert(pData.best && pData.rankTitle && pData.sealText, `Poster metadata missing for ${loc}`);
            assert.strictEqual(pData.worst, null, `Single-round worst should be null for ${loc}`);
            const finishSummary = qCtrl._formatChallengeFinishSummary();
            assert(
              loc === 'en'
                ? finishSummary.includes('Pinpoint') && finishSummary.includes('Scorecard poster ready.')
                : finishSummary.includes('0 km'),
              `Finish summary missing best pin hook for ${loc}: ${finishSummary}`
            );
            assert(
              loc === 'en'
                ? pData.items[0].dynEn && !/[\u4e00-\u9fff]/.test(pData.items[0].dynEn + pData.items[0].ancEn)
                : Boolean(pData.items[0].dynZh && pData.items[0].ancZh),
              `Poster dynasty/place label invalid for ${loc}: ${JSON.stringify(pData.items[0])}`
            );
            qCtrl.stopChallenge();
            assert.strictEqual(qCtrl.challenge, null);
            assert.strictEqual(
              getQuizEl('challenge-mobile-dock').classList.contains('is-hidden'),
              true,
              `Mobile dock must hide on stopChallenge (${loc})`
            );
            assert.strictEqual(
              getQuizEl('challenge-mobile-finish-actions').classList.contains('is-hidden'),
              true,
              `Mobile finish action row must hide on stopChallenge (${loc})`
            );
            assert.strictEqual(
              getQuizEl('act-share-quiz').classList.contains('is-hidden'),
              true,
              `#act-share-quiz must hide on stopChallenge (${loc})`
            );
          }

          // Era Guess Quiz (看图断代) scoring, deck, clue sanitization, lifecycle, and poster tests
          {
            const exact = qCtrl._scoreEraGuess(1145, 1141, 1161, false);
            assert.strictEqual(exact.errYears, 0);
            assert.strictEqual(exact.pts, 20);
            const exactHint = qCtrl._scoreEraGuess(1145, 1141, 1161, true);
            assert.strictEqual(exactHint.pts, 15, 'Paid clue must deduct 5 pts from round score');
            const zeroClamped = qCtrl._scoreEraGuess(1800, -221, -210, true);
            assert.strictEqual(zeroClamped.pts, 0, 'Hint penalty must clamp at >= 0');
            const near = qCtrl._scoreEraGuess(1171, 1141, 1161, false);
            assert(near.errYears === 10 && near.pts >= 17 && near.pts <= 19, `Unexpected near score: ${JSON.stringify(near)}`);

            const segs = qCtrl._getEraScaleSegments();
            assert.strictEqual(segs.length, 17, 'Era ruler must expose 17 pre-PRC dynasty bands');
            assert(!segs.some((s) => s.dynasty.key === 'prc'), 'Era ruler must exclude prc');
            for (const testY of [-403, -221, 100, 618, 1141, 1644, 1949]) {
              const pct = qCtrl._eraYearToPct(testY);
              const rt = qCtrl._eraPctToYear(pct);
              assert(Math.abs(rt - testY) <= 1, `Piecewise scale roundtrip drifted at ${testY}: got ${rt}`);
            }
            assert.strictEqual(
              qCtrl._eraDynastyAtYear(316) && qCtrl._eraDynastyAtYear(316).key,
              'xijin',
              '_eraDynastyAtYear(316) must resolve to Western Jin (xijin), not Warring States'
            );
            assert.strictEqual(
              qCtrl._eraDynastyAtYear(317) && qCtrl._eraDynastyAtYear(317).key,
              'dongjin',
              '_eraDynastyAtYear(317) must resolve to Eastern Jin (dongjin)'
            );
            assert.strictEqual(
              qCtrl._eraDynastyAtYear(1949) && qCtrl._eraDynastyAtYear(1949).key,
              'roc',
              '_eraDynastyAtYear(1949) must resolve to Republic of China (roc)'
            );
            for (let testY = -403; testY <= 1948; testY++) {
              if (testY === 0) continue;
              const eraDyn = qCtrl._eraDynastyAtYear(testY);
              const expectedDyn = dynasties[qCtrl._findDynastyIndex(testY)];
              assert.strictEqual(
                eraDyn && eraDyn.key,
                expectedDyn && expectedDyn.key,
                `_eraDynastyAtYear(${testY}) drifted from _findDynastyIndex`
              );
            }

            for (const loc of ['zh', 'zh-tw', 'en']) {
              qCtrl.locale = loc;
              qCtrl.year = 755;
              qCtrl.dynastyIdx = dynasties.findIndex((d) => d.key === 'tang');
              qCtrl.startChallenge({ variant: 'locate' });
              const savedPreView = qCtrl._preChallengeView;
              assert(savedPreView && savedPreView.year === 755, `Locate start must record _preChallengeView (${loc})`);

              qCtrl.startChallenge({ variant: 'era', preferCurrentDynasty: true });
              assert(
                qCtrl.challenge &&
                  qCtrl.challenge.variant === 'era' &&
                  qCtrl.challenge.deck.length === 5,
                `Era deck failed for ${loc}`
              );
              assert.strictEqual(
                qCtrl._preChallengeView,
                savedPreView,
                `Switching from locate to era tab must preserve original _preChallengeView (${loc})`
              );
              assert.strictEqual(
                qCtrl.challenge.deck[0].dynasty.key,
                'tang',
                `preferCurrentDynasty must put Tang first (${loc})`
              );
              const dynKeys = new Set(qCtrl.challenge.deck.map((r) => r.dynasty.key));
              assert.strictEqual(dynKeys.size, 5, `Era deck must span 5 distinct dynasties (${loc})`);
              assert(!dynKeys.has('prc'), `Era deck must exclude prc (${loc})`);

              for (const rd of qCtrl.challenge.deck) {
                const clue = qCtrl._buildEraClueText(rd);
                assert(clue && clue.length >= 6, `Clue empty for ${rd.dynasty.key} (${loc})`);
                assert(
                  !/(?:公元前?\d+|\b\d{3,4}\s*(?:BCE|CE)\b|\d{2,4}年|前\d{2,4})/i.test(clue),
                  `Era clue leaked explicit year in ${loc}: ${clue}`
                );
              }

              // All 228 pre-PRC phases must sanitize cleanly in zh & en
              for (const d of qCtrl.dynasties) {
                if (!d || d.key === 'prc') continue;
                const phases = d.phases || [];
                for (let pi = 0; pi < phases.length; pi++) {
                  const sy = pi === 0 ? d.fromYear : phases[pi - 1].until;
                  const ey = Math.min(d.toYear, phases[pi].until - 1);
                  const ms = qCtrl._pickEraMilestone(d, sy, ey);
                  const clue = qCtrl._buildEraClueText({
                    dynasty: d,
                    phase: phases[pi],
                    phaseIdx: pi,
                    startYear: sy,
                    endYear: ey,
                    milestone: ms,
                  });
                  assert(clue && clue.length >= 6, `Empty clue ${d.key}[${pi}] (${loc})`);
                  assert(
                    !/前\d{2,4}|\b\d{3,4}\s*(?:BCE|CE)\b|当朝朝|Seven the realm|(?<!\d),\s*000/i.test(
                      clue
                    ),
                    `Corrupt or leaky clue ${d.key}[${pi}] (${loc}): ${clue}`
                  );
                }
              }

              // Shifting year must update needle cleanly without rebuilding the whole dock DOM
              let fullDockRenders = 0;
              const origRenderEraDock = qCtrl._renderEraDock.bind(qCtrl);
              let needleUpdates = 0;
              const origNeedleOnly = qCtrl._updateEraDockNeedleOnly.bind(qCtrl);
              qCtrl._renderEraDock = () => {
                fullDockRenders++;
                return origRenderEraDock();
              };
              qCtrl._updateEraDockNeedleOnly = () => {
                needleUpdates++;
                return origNeedleOnly();
              };
              qCtrl._shiftEraGuessYear(10);
              assert.strictEqual(
                fullDockRenders,
                0,
                `_shiftEraGuessYear must not trigger full _renderEraDock rebuild (${loc})`
              );
              assert.strictEqual(
                needleUpdates,
                1,
                `_shiftEraGuessYear must update needle incrementally (${loc})`
              );
              qCtrl._renderEraDock = origRenderEraDock;
              qCtrl._updateEraDockNeedleOnly = origNeedleOnly;

              if (loc === 'zh') {
                assert(
                  indexHtml.includes('id="quiz-popover"') &&
                    indexHtml.includes('id="act-quiz-locate"') &&
                    indexHtml.includes('id="act-quiz-era"') &&
                    indexHtml.includes('id="challenge-mode-title"') &&
                    !indexHtml.includes('id="challenge-mode-tabs"') &&
                    !indexHtml.includes('id="tab-quiz-locate"') &&
                    !indexHtml.includes('id="tab-quiz-era"'),
                  'index.html must expose #quiz-popover and static #challenge-mode-title without dual card tabs'
                );
                const styleCss = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
                assert(
                  styleCss.includes('.quiz-popover {') &&
                    styleCss.includes('.is-era-challenge:not(.is-challenge-answered) .polity-shape:not(.neighbor):nth-of-type(6n+1)') &&
                    styleCss.includes('#viewport-frame.is-era-challenge[data-era-shift="1"]') &&
                    styleCss.includes('.era-ruler-viewport') &&
                    styleCss.includes('.era-year-stepper') &&
                    styleCss.includes('touch-action: none;'),
                  'css/style.css must style .quiz-popover, rotated blind-map palette, unified ruler viewport, stepper, and touch-action: none'
                );
                assert(
                  /^[0-5]$/.test(String(getQuizEl('viewport-frame').dataset.eraShift || '')),
                  'presentEraRound must assign viewport-frame.dataset.eraShift in 0..5'
                );
                assert.strictEqual(
                  getQuizEl('challenge-mode-title').textContent,
                  '看图断代',
                  'Era challenge must update #challenge-mode-title'
                );

                // Verify unified ruler (wheel zoom, dblclick reset, touch hold zoom), direct year input
                // (desktop #inp-era-year + mobile #era-mobile-year-editor), and keyboard arrow nudge
                const dockEl = getQuizEl('era-quiz-dock');
                const bindStub = (el) => {
                  const listeners = new Map();
                  el._listeners = listeners;
                  el.addEventListener = (type, fn) => {
                    if (!listeners.has(type)) listeners.set(type, []);
                    listeners.get(type).push(fn);
                  };
                  el.dispatch = (type, ev = {}) => {
                    for (const fn of listeners.get(type) || []) fn(ev);
                  };
                  return el;
                };
                const scrubberBoxStub = bindStub(makeQuizEl('div'));
                const viewportStub = bindStub(makeQuizEl('div'));
                viewportStub.clientWidth = 400;
                viewportStub.scrollLeft = 0;
                viewportStub.getBoundingClientRect = () => ({ left: 100, top: 700, width: 400, height: 34 });
                const contentStub = makeQuizEl('div');
                contentStub.clientWidth = 400;
                const trackStub = bindStub(makeQuizEl('div'));
                trackStub.getBoundingClientRect = () => ({ left: 100, top: 700, width: 400, height: 34 });
                const ticksStub = makeQuizEl('div');
                const mobBubbleStub = makeQuizEl('button');
                const mobMainStub = makeQuizEl('span');
                mobBubbleStub.querySelector = (s) => (s === '.era-mob-main' ? mobMainStub : null);
                const floatBubbleStub = makeQuizEl('div');
                floatBubbleStub.offsetWidth = 140;
                const needleStub = makeQuizEl('div');
                const yearInputStub = bindStub(makeQuizEl('input'));
                const mobFormStub = bindStub(makeQuizEl('form'));
                mobFormStub.classList.add('is-hidden');
                const mobEraBtnStub = makeQuizEl('button');
                const mobUnitStub = makeQuizEl('span');
                const mobGoBtnStub = makeQuizEl('button');
                const mobCloseBtnStub = makeQuizEl('button');
                const mobInpStub = bindStub(makeQuizEl('input'));
                mobInpStub.focus = () => { mobInpStub._focused = true; };
                mobInpStub.select = () => { mobInpStub._selected = true; };
                mobInpStub.blur = () => { mobInpStub._focused = false; };
                yearInputStub.blur = () => { yearInputStub._focused = false; };

                const origDockQS = dockEl.querySelector;
                const origDockQSA = dockEl.querySelectorAll;
                const submitBtnStub = makeQuizEl('button');
                submitBtnStub.click = () => {
                  if (typeof submitBtnStub.onclick === 'function') submitBtnStub.onclick();
                };
                dockEl.querySelector = (sel) => {
                  if (sel === '.era-dock-scrubber') return scrubberBoxStub;
                  if (sel === '#era-ruler-viewport') return viewportStub;
                  if (sel === '#era-ruler-content') return contentStub;
                  if (sel === '#era-ruler-track') return trackStub;
                  if (sel === '.era-ruler-ticks') return ticksStub;
                  if (sel === '.era-mobile-bubble') return mobBubbleStub;
                  if (sel === '.era-float-bubble') return floatBubbleStub;
                  if (sel === '.era-guess-needle') return needleStub;
                  if (sel === '#inp-era-year') return yearInputStub;
                  if (sel === '#act-era-year-edit') return mobBubbleStub;
                  if (sel === '#era-mobile-year-editor') return mobFormStub;
                  if (sel === '#act-era-mobile-era') return mobEraBtnStub;
                  if (sel === '#txt-era-mobile-year-suffix') return mobUnitStub;
                  if (sel === '#act-era-mobile-year-go') return mobGoBtnStub;
                  if (sel === '#act-era-mobile-year-close') return mobCloseBtnStub;
                  if (sel === '#inp-era-mobile-year') return mobInpStub;
                  if (sel === '#act-era-dock-submit') return submitBtnStub;
                  return null;
                };
                dockEl.querySelectorAll = () => [];
                const savedEraWidth = sandbox.window.innerWidth;
                const savedTimers = {
                  setTimeout: sandbox.setTimeout,
                  clearTimeout: sandbox.clearTimeout,
                };
                let fakeTimerSeq = 1;
                const fakeTimeouts = new Map();
                sandbox.setTimeout = (fn) => {
                  const id = fakeTimerSeq++;
                  fakeTimeouts.set(id, fn);
                  return id;
                };
                sandbox.clearTimeout = (id) => fakeTimeouts.delete(id);
                try {
                  // 1) Desktop layout verification: renders .era-year-stepper with #inp-era-year and zero .era-nudge-btn
                  sandbox.window.innerWidth = 1280;
                  qCtrl._renderEraDock();
                  const desktopHtml = dockEl.innerHTML;
                  assert(
                    desktopHtml.includes('class="era-year-stepper"') &&
                      desktopHtml.includes('id="inp-era-year"') &&
                      !desktopHtml.includes('era-nudge-btn') &&
                      !desktopHtml.includes('data-delta="-10"') &&
                      !desktopHtml.includes('data-delta="10"') &&
                      !desktopHtml.includes('era-pull-hint'),
                    'Desktop Era dock must render .era-year-stepper with #inp-era-year and zero .era-nudge-btn or pull hint'
                  );

                  // 2) Desktop #inp-era-year direct entry, zero-skip, clamping, Enter/Escape & keydown guard
                  yearInputStub.value = '755';
                  yearInputStub.dispatch('input');
                  assert.strictEqual(qCtrl.challenge.guessYear, 755, 'Typing 755 in #inp-era-year must update guessYear live');

                  yearInputStub.value = '-221';
                  yearInputStub.dispatch('input');
                  assert.strictEqual(qCtrl.challenge.guessYear, -221, 'Typing -221 in #inp-era-year must set BCE year');

                  yearInputStub.value = '0';
                  yearInputStub.dispatch('change');
                  assert.notStrictEqual(qCtrl.challenge.guessYear, 0, 'Year 0 must be skipped in #inp-era-year');

                  yearInputStub.value = '-999';
                  yearInputStub.dispatch('change');
                  assert.strictEqual(qCtrl.challenge.guessYear, -403, 'Out-of-range BCE must clamp to -403');

                  yearInputStub.value = '2050';
                  yearInputStub.dispatch('change');
                  assert.strictEqual(qCtrl.challenge.guessYear, 1949, 'Out-of-range CE must clamp to 1949');

                  let enterPrevented = false;
                  let enterStopped = false;
                  yearInputStub.value = '1127';
                  yearInputStub.dispatch('keydown', {
                    key: 'Enter',
                    preventDefault: () => { enterPrevented = true; },
                    stopPropagation: () => { enterStopped = true; },
                  });
                  assert(enterPrevented && enterStopped, 'Enter in #inp-era-year must prevent default and stop propagation');
                  assert.strictEqual(qCtrl.challenge.guessYear, 1127, 'Enter in #inp-era-year must commit typed year');
                  assert.strictEqual(qCtrl.challenge.answered, false, 'Enter in #inp-era-year must not submit round');

                  yearInputStub.value = '999';
                  yearInputStub.dispatch('keydown', {
                    key: 'Escape',
                    preventDefault: () => {},
                    stopPropagation: () => {},
                  });
                  assert.strictEqual(qCtrl.challenge.guessYear, 1127, 'Escape in #inp-era-year must keep prior guessYear');
                  assert.strictEqual(yearInputStub.value, '1127', 'Escape must revert input display value');

                  assert.strictEqual(
                    qCtrl._handleEraQuizKeydown({ key: 'Enter', target: { tagName: 'INPUT' }, preventDefault: () => {} }),
                    false,
                    '_handleEraQuizKeydown must ignore Enter coming from INPUT'
                  );

                  // 3) Desktop wheel zoom + dblclick reset (blocks map zoom)
                  let prevented = false;
                  let stopped = false;
                  scrubberBoxStub.dispatch('wheel', {
                    deltaY: -180,
                    deltaX: 0,
                    deltaMode: 0,
                    clientX: 300,
                    shiftKey: false,
                    preventDefault: () => { prevented = true; },
                    stopPropagation: () => { stopped = true; },
                  });
                  assert(prevented && stopped, 'Era ruler wheel handler must block map zoom');
                  assert(
                    qCtrl.challenge._rulerView.end - qCtrl.challenge._rulerView.start < 1,
                    'Wheel up on Era ruler must zoom _rulerView span below 1'
                  );
                  assert(
                    viewportStub.classList.contains('is-zoomed'),
                    'Wheel zoom must add .is-zoomed on #era-ruler-viewport'
                  );
                  scrubberBoxStub.dispatch('dblclick');
                  assert.strictEqual(
                    qCtrl.challenge._rulerView.start,
                    0,
                    'Double-click on Era ruler must reset _rulerView.start to 0'
                  );
                  assert.strictEqual(
                    qCtrl.challenge._rulerView.end,
                    1,
                    'Double-click on Era ruler must reset _rulerView.end to 1'
                  );
                  assert.strictEqual(
                    viewportStub.classList.contains('is-zoomed'),
                    false,
                    'Double-click reset must remove .is-zoomed'
                  );

                  // 4) Mobile touch hold-to-zoom (350ms) + release reset + no nudge buttons
                  sandbox.window.innerWidth = 375;
                  qCtrl._renderEraDock();
                  assert(
                    dockEl.innerHTML.includes('id="act-era-year-edit"') &&
                      dockEl.innerHTML.includes('id="era-mobile-year-editor"') &&
                      !dockEl.innerHTML.includes('era-nudge-btn'),
                    'Mobile Era dock must render #act-era-year-edit + #era-mobile-year-editor without .era-nudge-btn'
                  );
                  fakeTimeouts.clear();
                  trackStub.dispatch('pointerdown', {
                    pointerType: 'touch',
                    clientX: 300,
                    clientY: 715,
                    cancelable: true,
                    pointerId: 5,
                    preventDefault: () => {},
                  });
                  assert.strictEqual(fakeTimeouts.size, 1, 'Touch pointerdown must schedule 350ms hold-zoom timer');
                  const holdZoomFn = Array.from(fakeTimeouts.values())[0];
                  fakeTimeouts.clear();
                  holdZoomFn();
                  assert(
                    qCtrl.challenge._rulerView.end - qCtrl.challenge._rulerView.start < 0.2,
                    'Touch hold 350ms must zoom Era ruler ~8x'
                  );
                  assert(
                    viewportStub.classList.contains('is-hold-zoom') && mobBubbleStub.classList.contains('is-hold-zoom'),
                    'Touch hold zoom must mark viewport & mobile bubble with .is-hold-zoom'
                  );
                  trackStub.dispatch('pointerup', { pointerType: 'touch', pointerId: 5 });
                  assert.strictEqual(
                    qCtrl.challenge._rulerView.start,
                    0,
                    'Touch pointerup after hold-zoom must restore _rulerView.start to 0'
                  );
                  assert.strictEqual(
                    qCtrl.challenge._rulerView.end,
                    1,
                    'Touch pointerup after hold-zoom must restore _rulerView.end to 1'
                  );
                  assert.strictEqual(
                    viewportStub.classList.contains('is-hold-zoom'),
                    false,
                    'Touch pointerup must clear .is-hold-zoom'
                  );

                  // 5) Mobile inline year editor (#act-era-year-edit -> BCE toggle + submit + Escape dismiss)
                  qCtrl._setEraGuessYear(618);
                  mobBubbleStub.onclick();
                  assert.strictEqual(
                    dockEl.classList.contains('is-era-mobile-year-editing'),
                    true,
                    'Clicking #act-era-year-edit must open mobile year editor'
                  );
                  assert.strictEqual(
                    qCtrl._dismissTopOverlay(),
                    true,
                    '_dismissTopOverlay must consume Escape when mobile year editor is open'
                  );
                  assert.strictEqual(
                    dockEl.classList.contains('is-era-mobile-year-editing'),
                    false,
                    '_dismissTopOverlay must close #era-mobile-year-editor'
                  );
                  assert(qCtrl.challenge, '_dismissTopOverlay must keep Era challenge open after closing mobile year editor');
                  mobBubbleStub.onclick();
                  assert.strictEqual(mobInpStub.value, '618');
                  assert.strictEqual(mobEraBtnStub.textContent, '公元');
                  mobEraBtnStub.onclick();
                  assert.strictEqual(mobEraBtnStub.textContent, '公元前', 'Clicking era toggle must switch to BCE');
                  mobInpStub.value = '202';
                  mobFormStub.dispatch('submit', { preventDefault: () => {} });
                  assert.strictEqual(qCtrl.challenge.guessYear, -202, 'Submitting mobile editor with BCE+202 must set -202');
                  assert.strictEqual(
                    dockEl.classList.contains('is-era-mobile-year-editing'),
                    false,
                    'Submitting mobile year editor must close editor'
                  );

                  // 5b) Tablet layout (vw = 768) renders #act-era-year-edit + full band labels
                  sandbox.window.innerWidth = 768;
                  qCtrl._renderEraDock();
                  const tabletHtml = dockEl.innerHTML;
                  assert(
                    tabletHtml.includes('id="act-era-year-edit"') &&
                      tabletHtml.includes('id="era-mobile-year-editor"') &&
                      !tabletHtml.includes('class="era-year-stepper"') &&
                      tabletHtml.includes('>战国<'),
                    'Tablet Era dock (768px) must render #act-era-year-edit + #era-mobile-year-editor with non-narrow band labels'
                  );

                  // 6) Keyboard ArrowLeft/ArrowRight ±1 / Shift ±10 & post-answer Enter shortcut
                  qCtrl.challenge.guessYear = 800;
                  assert.strictEqual(
                    qCtrl._handleEraQuizKeydown({ key: 'ArrowRight', shiftKey: false, preventDefault: () => {} }),
                    true
                  );
                  assert.strictEqual(qCtrl.challenge.guessYear, 801, 'ArrowRight must shift +1 year');
                  assert.strictEqual(
                    qCtrl._handleEraQuizKeydown({ key: 'ArrowLeft', shiftKey: true, preventDefault: () => {} }),
                    true
                  );
                  assert.strictEqual(qCtrl.challenge.guessYear, 791, 'Shift+ArrowLeft must shift -10 years');

                  let submitClicked = false;
                  submitBtnStub.onclick = () => { submitClicked = true; };
                  qCtrl.challenge.answered = true;
                  assert.strictEqual(
                    qCtrl._handleEraQuizKeydown({ key: 'Enter', preventDefault: () => {} }),
                    true,
                    '_handleEraQuizKeydown Enter after answering must advance via #act-era-dock-submit'
                  );
                  assert.strictEqual(submitClicked, true, 'Post-answer Enter must click #act-era-dock-submit');
                  qCtrl.challenge.answered = false;
                } finally {
                  Object.assign(sandbox, savedTimers);
                  sandbox.window.innerWidth = savedEraWidth;
                  dockEl.querySelector = origDockQS;
                  dockEl.querySelectorAll = origDockQSA;
                }
              }

              assert.strictEqual(
                getQuizEl('viewport-frame').classList.contains('is-era-challenge'),
                true,
                `#viewport-frame must carry is-era-challenge (${loc})`
              );
              assert.strictEqual(
                getQuizEl('scrubber-dock').classList.contains('is-era-hidden'),
                true,
                `#scrubber-dock must hide during Era Quiz (${loc})`
              );
              assert.strictEqual(
                getQuizEl('era-quiz-dock').classList.contains('is-hidden'),
                false,
                `#era-quiz-dock must show during Era Quiz (${loc})`
              );

              qCtrl._revealEraHint();
              assert.strictEqual(qCtrl.challenge.hintUsed, true, `Hint flag not set (${loc})`);
              assert.strictEqual(
                getQuizEl('challenge-era-hint-box').classList.contains('is-hidden'),
                false,
                `Hint box must show after clicking hint (${loc})`
              );

              qCtrl._setEraRulerView(0.2, 0.45);
              qCtrl.challenge.guessYear = qCtrl.challenge.deck[0].focusYear;
              qCtrl._evaluateEraGuess();
              assert.strictEqual(qCtrl.challenge.answered, true);
              assert.strictEqual(qCtrl.challenge._rulerView.start, 0, `_evaluateEraGuess must reset _rulerView.start (${loc})`);
              assert.strictEqual(qCtrl.challenge._rulerView.end, 1, `_evaluateEraGuess must reset _rulerView.end (${loc})`);
              assert.strictEqual(qCtrl.challenge.lastPts, 15, `Exact hit with hint must score 15 (${loc})`);
              assert.strictEqual(
                getQuizEl('viewport-frame').classList.contains('is-challenge-answered'),
                true,
                `Reveal must add is-challenge-answered (${loc})`
              );

              qCtrl._finishEraChallenge();
              assert.strictEqual(qCtrl.challenge.finished, true);
              assert.strictEqual(
                getQuizEl('era-quiz-dock').classList.contains('is-hidden'),
                true,
                `#era-quiz-dock must hide on finish (${loc})`
              );
              assert.strictEqual(
                getQuizEl('challenge-era-recap').classList.contains('is-hidden'),
                false,
                `#challenge-era-recap must show on finish (${loc})`
              );

              const eraPosterData = sandbox.window.JiangshanQuizPoster.buildPosterData(qCtrl);
              assert.strictEqual(eraPosterData.variant, 'era');
              assert.strictEqual(eraPosterData.total, 15);
              assert.strictEqual(eraPosterData.items.length, 1);
              assert.strictEqual(
                eraPosterData.sealText,
                qCtrl._zh('国子监生'),
                `Era poster must use Ming Hanlin seal system (${loc})`
              );
              if (loc === 'zh') {
                const posterCode = fs.readFileSync(path.join(JS_DIR, 'quiz_poster.js'), 'utf8');
                assert(
                  posterCode.includes("deanchen.me/jiangshan-map/?quiz=era"),
                  'Era poster must advertise ?quiz=era share URL'
                );
                const eraMatch = posterCode.match(/const QR_MATRIX_ERA = \[([\s\S]*?)\];/);
                assert(eraMatch, 'QR_MATRIX_ERA must be defined in js/quiz_poster.js');
                const qrRows = (eraMatch[1].match(/'([01]{29})'/g) || []).map((s) => s.slice(1, -1));
                assert.strictEqual(qrRows.length, 29, 'QR_MATRIX_ERA must be 29x29');
                const gfMul = (a, b) => {
                  let r = 0;
                  for (let i = 7; i >= 0; i--) {
                    r = (r << 1) ^ ((r >> 7) * 0x11d);
                    if ((b >> i) & 1) r ^= a;
                  }
                  return r;
                };
                const gfPow = (e) => {
                  let r = 1;
                  for (let i = 0; i < e; i++) r = gfMul(r, 2);
                  return r;
                };
                const g = qrRows.map((r) => Array.from(r, Number));
                const f1Coords = [[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]];
                let fb = 0;
                for (const [r, c] of f1Coords) fb = (fb << 1) | g[r][c];
                const fUn = fb ^ 0x5412;
                let rem = fUn;
                for (let i = 14; i >= 10; i--) if ((rem >> i) & 1) rem ^= 0x537 << (i - 10);
                assert.strictEqual(rem, 0, 'QR_MATRIX_ERA BCH format must verify');
                const maskIdx = (fUn >> 10) & 7;
                const maskFn = [
                  (r, c) => (r + c) % 2 === 0,
                  (r, c) => r % 2 === 0,
                  (r, c) => c % 3 === 0,
                  (r, c) => (r + c) % 3 === 0,
                  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
                  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
                  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
                  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
                ][maskIdx];
                const isFunc = Array.from({ length: 29 }, () => new Array(29).fill(false));
                for (const [r0, c0] of [[0,0],[0,22],[22,0]]) {
                  for (let dr = -1; dr <= 7; dr++) for (let dc = -1; dc <= 7; dc++) {
                    if (r0 + dr >= 0 && r0 + dr < 29 && c0 + dc >= 0 && c0 + dc < 29) isFunc[r0 + dr][c0 + dc] = true;
                  }
                }
                for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) isFunc[22 + dr][22 + dc] = true;
                for (let i = 0; i < 29; i++) { isFunc[6][i] = true; isFunc[i][6] = true; }
                for (const [r, c] of f1Coords) isFunc[r][c] = true;
                for (const [r, c] of [[28,8],[27,8],[26,8],[25,8],[24,8],[23,8],[22,8],[8,21],[8,22],[8,23],[8,24],[8,25],[8,26],[8,27],[8,28]]) isFunc[r][c] = true;
                isFunc[21][8] = true;
                const bits = [];
                for (let right = 28; right >= 1; right -= 2) {
                  if (right === 6) right = 5;
                  const up = ((right + 1) & 2) === 0;
                  for (let v = 0; v < 29; v++) {
                    const r = up ? 28 - v : v;
                    for (let j = 0; j < 2; j++) {
                      const c = right - j;
                      if (!isFunc[r][c]) bits.push(g[r][c] ^ (maskFn(r, c) ? 1 : 0));
                    }
                  }
                }
                const cws = [];
                for (let i = 0; i < 560; i += 8) {
                  let val = 0;
                  for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
                  cws.push(val);
                }
                for (let sIdx = 0; sIdx < 15; sIdx++) {
                  const a = gfPow(sIdx);
                  let syn = 0;
                  for (const b of cws) syn = gfMul(syn, a) ^ b;
                  assert.strictEqual(syn, 0, `QR_MATRIX_ERA RS syndrome ${sIdx} must be zero`);
                }
                const msgLen = ((cws[0] & 0xf) << 4) | ((cws[1] >> 4) & 0xf);
                const msgBytes = [];
                for (let i = 0; i < msgLen; i++) msgBytes.push(((cws[1 + i] & 0xf) << 4) | ((cws[2 + i] >> 4) & 0xf));
                assert.strictEqual(
                  Buffer.from(msgBytes).toString('utf8'),
                  'https://deanchen.me/jiangshan-map/?quiz=era',
                  'QR_MATRIX_ERA must decode to ?quiz=era URL'
                );
              }

              // Verify recap pill click clears _preChallengeView and calls stopChallenge(false) before jumpToYear
              {
                const lateWudai = qCtrl.dynasties.find((d) => d.key === 'wudai');
                const latePhase = lateWudai.phases.length - 1;
                const bounds = qCtrl._getEraPhaseBounds(lateWudai, latePhase);
                const focusYear = Math.round((bounds.startYear + bounds.endYear) / 2);
                assert.strictEqual(focusYear, 960, `Fixture must straddle the 960 boundary (${loc})`);
                qCtrl.challenge.history = [{
                  dynasty: lateWudai, focusYear, ...bounds, errYears: 0, pts: 20,
                }];
                const pillStub = { dataset: {}, onclick: null };
                const recapEl = getQuizEl('challenge-era-recap');
                recapEl.querySelectorAll = () => {
                  pillStub.dataset.year = recapEl.innerHTML.match(/class="era-recap-pill" data-year="(-?\d+)"/)?.[1];
                  return [pillStub];
                };
                qCtrl._finishEraChallenge();
                assert.strictEqual(pillStub.dataset.year, '959', `Recap must target the Five Dynasties map shown in the round (${loc})`);
                const yearLabel = loc === 'en' ? '959 CE' : '959年';
                assert.ok(recapEl.innerHTML.includes(yearLabel), `Recap label must match its map link (${loc})`);
                assert.ok(qCtrl._formatEraChallengeFinishSummary().includes(yearLabel), `Finish summary must use the displayed map year (${loc})`);
                const boundaryPoster = sandbox.window.JiangshanQuizPoster.buildPosterData(qCtrl);
                assert.strictEqual(boundaryPoster.best.focusYear, 959, `Poster must use the displayed map year (${loc})`);
                assert.strictEqual(qCtrl.challenge.history[0].focusYear, 960, `Scoring input must stay unchanged (${loc})`);
                assert.strictEqual(typeof pillStub.onclick, 'function', `Recap pill must bind onclick (${loc})`);
                let stopArg = 'unset';
                let jumpedYr = null;
                const origStop = qCtrl.stopChallenge.bind(qCtrl);
                const origJump = qCtrl.jumpToYear.bind(qCtrl);
                qCtrl.stopChallenge = (keep) => {
                  stopArg = keep;
                  return origStop(keep);
                };
                qCtrl.jumpToYear = (y) => {
                  jumpedYr = y;
                  return origJump(y);
                };
                qCtrl._preChallengeView = { year: -221, camera: { x: 0, y: 0, w: 1000, h: 700, zoom: 1 } };
                pillStub.onclick();
                assert.strictEqual(qCtrl._preChallengeView, null, `Recap pill must clear _preChallengeView (${loc})`);
                assert.strictEqual(stopArg, false, `Recap pill must call stopChallenge(false) (${loc})`);
                assert.strictEqual(
                  jumpedYr,
                  959,
                  `Recap pill jumpToYear must land on the round's displayed map year (${loc})`
                );
                qCtrl.stopChallenge = origStop;
                qCtrl.jumpToYear = origJump;
                delete recapEl.querySelectorAll;
              }

              qCtrl.stopChallenge();
              assert.strictEqual(qCtrl.challenge, null);
              assert.strictEqual(
                getQuizEl('viewport-frame').dataset.eraShift,
                undefined,
                `stopChallenge must clear dataset.eraShift (${loc})`
              );
              assert.strictEqual(
                getQuizEl('viewport-frame').classList.contains('is-era-challenge'),
                false,
                `stopChallenge must clear is-era-challenge (${loc})`
              );
              assert.strictEqual(
                getQuizEl('scrubber-dock').classList.contains('is-era-hidden'),
                false,
                `stopChallenge must restore #scrubber-dock (${loc})`
              );
              assert.strictEqual(
                getQuizEl('era-quiz-dock').classList.contains('is-hidden'),
                true,
                `stopChallenge must hide #era-quiz-dock (${loc})`
              );
            }
          }
          // Verify smooth intermediate distance scoring (~140 km -> 17..19 pts; >750 km -> 0 pts)
          qCtrl.locale = 'zh';
          qCtrl.startChallenge();
          const c0 = qCtrl.challenge.deck[0].settlement.coord;
          const [midX, midY] = qCtrl.projector.toScreen(c0[0], c0[1] + 1.26);
          qCtrl._evaluateLocateClick(midX, midY);
          assert(
            qCtrl.challenge.lastKm >= 120 &&
              qCtrl.challenge.lastKm <= 160 &&
              qCtrl.challenge.lastPts >= 17 &&
              qCtrl.challenge.lastPts <= 19,
            `Expected smooth intermediate score 17..19 near 140 km, got ${qCtrl.challenge.lastKm} km / ${qCtrl.challenge.lastPts} pts`
          );
          qCtrl.challenge.answered = false;
          qCtrl.challenge.index = 1;
          const c1 = qCtrl.challenge.deck[1].settlement.coord;
          const [farX, farY] = qCtrl.projector.toScreen(c1[0] + 10, c1[1] + 6);
          qCtrl._evaluateLocateClick(farX, farY);
          assert.strictEqual(
            qCtrl.challenge.lastPts,
            0,
            `Expected distant miss (>750 km) to score 0, got ${qCtrl.challenge.lastKm} km / ${qCtrl.challenge.lastPts} pts`
          );
          const multiData = sandbox.window.JiangshanQuizPoster.buildPosterData(qCtrl);
          assert(
            multiData.best &&
              multiData.worst &&
              multiData.worst.km > multiData.best.km &&
              multiData.sealText === '江湖行客',
            `Expected multi-round poster data to track best/worst/sealText, got ${JSON.stringify(multiData)}`
          );
          // A round must open on a year in which its place is still on the map
          // (the map hides a settlement once year >= vanish).
          qCtrl.locale = 'zh';
          qCtrl.startChallenge();
          for (const pick of qCtrl._challengeBaseTiers.flat()) {
            const s = pick.settlement;
            if (s.vanish === undefined) continue;
            qCtrl.challenge.deck = [pick];
            qCtrl.challenge.index = 0;
            qCtrl.presentChallengeRound();
            assert(
              qCtrl.year < s.vanish && (s.appear === undefined || qCtrl.year >= s.appear),
              `Quiz round for "${s.ancient}" (${pick.dynasty.key}) vanishes in ${s.vanish} but opens on ${qCtrl.year}`
            );
          }

          // Pinpoint Quiz reverse-lookup ("你的落点") across settlement, polity/region, sea, and bullseye
          qCtrl.provinces = provinces;
          const tangChangan = tangDyn.settlements.find((s) => s.ancient === '长安');
          assert(tangChangan, 'Expected Tang Chang\'an settlement for quiz reverse-lookup test');
          qCtrl.locale = 'zh';
          qCtrl.startChallenge();
          qCtrl.challenge.deck = [{ dynasty: tangDyn, settlement: tangChangan, tier: 0 }];
          qCtrl.challenge.index = 0;
          qCtrl.presentChallengeRound();

          // 1. Clicking Luoyang on a Chang'an question -> shows Luoyang in zh, en, zh-tw
          const [lyX, lyY] = qCtrl.projector.toScreen(112.45, 34.62);
          qCtrl._evaluateLocateClick(lyX, lyY);
          const verdictHtmlZh = getQuizEl('challenge-verdict').innerHTML;
          assert(
            verdictHtmlZh.includes('你的落点：') && verdictHtmlZh.includes('洛阳'),
            `Expected ZH guess place to mention 洛阳, got: ${verdictHtmlZh}`
          );
          qCtrl.locale = 'en';
          qCtrl._renderChallengeAnsweredVerdict();
          const verdictHtmlEn = getQuizEl('challenge-verdict').innerHTML;
          assert(
            verdictHtmlEn.includes('Your pin:') && verdictHtmlEn.includes('Luoyang'),
            `Expected EN guess place to mention Luoyang, got: ${verdictHtmlEn}`
          );
          qCtrl.locale = 'zh-tw';
          qCtrl._renderChallengeAnsweredVerdict();
          const verdictHtmlTw = getQuizEl('challenge-verdict').innerHTML;
          assert(
            verdictHtmlTw.includes('你的落點：') && verdictHtmlTw.includes('洛陽'),
            `Expected ZH-TW guess place to mention 洛陽, got: ${verdictHtmlTw}`
          );

          // 2. Clicking deep inside Tibetan Plateau far from settlements -> polity + compass sub-region
          qCtrl.locale = 'zh';
          qCtrl.challenge.answered = false;
          const [tibetX, tibetY] = qCtrl.projector.toScreen(85.0, 32.0);
          qCtrl._evaluateLocateClick(tibetX, tibetY);
          const tibetVerdictZh = getQuizEl('challenge-verdict').innerHTML;
          assert(
            tibetVerdictZh.includes('吐蕃境内（今西藏西部）'),
            `Expected Western Tibet click to resolve 吐蕃境内（今西藏西部）, got: ${tibetVerdictZh}`
          );
          qCtrl.locale = 'en';
          qCtrl._renderChallengeAnsweredVerdict();
          const tibetVerdictEn = getQuizEl('challenge-verdict').innerHTML;
          assert(
            tibetVerdictEn.includes('Tibetan Empire territory (western Tibet)'),
            `Expected Western Tibet EN click to resolve western Tibet, got: ${tibetVerdictEn}`
          );

          // 2b. Clicking Nagqu in northern Tibet -> polity + modern prefecture-level city
          qCtrl.locale = 'zh';
          qCtrl.challenge.answered = false;
          const [nagquX, nagquY] = qCtrl.projector.toScreen(92.1, 31.5);
          qCtrl._evaluateLocateClick(nagquX, nagquY);
          assert(
            getQuizEl('challenge-verdict').innerHTML.includes('吐蕃境内（今西藏那曲）'),
            `Expected Nagqu click to resolve 吐蕃境内（今西藏那曲）, got: ${getQuizEl('challenge-verdict').innerHTML}`
          );
          qCtrl.locale = 'en';
          qCtrl._renderChallengeAnsweredVerdict();
          assert(
            getQuizEl('challenge-verdict').innerHTML.includes('Tibetan Empire territory (Nagqu, Tibet)'),
            `Expected Nagqu EN click to resolve Nagqu, Tibet, got: ${getQuizEl('challenge-verdict').innerHTML}`
          );

          // 2c. Mainland circuit·prefecture + modern city (Hubei Enshi in Tang)
          qCtrl.locale = 'zh';
          qCtrl.challenge.answered = false;
          const [enshiX, enshiY] = qCtrl.projector.toScreen(109.5, 30.3);
          qCtrl._evaluateLocateClick(enshiX, enshiY);
          const enshiVerdict = getQuizEl('challenge-verdict').innerHTML;
          assert(
            enshiVerdict.includes('黔中道') && enshiVerdict.includes('恩施'),
            `Expected Enshi click to resolve 黔中道 and 恩施, got: ${enshiVerdict}`
          );

          // 2d. Neighbor country deduplication & zero nested parens (Kyoto & Pyongyang in Tang)
          qCtrl.locale = 'zh';
          qCtrl.challenge.answered = false;
          const [kyotoX, kyotoY] = qCtrl.projector.toScreen(135.7, 35.0);
          qCtrl._evaluateLocateClick(kyotoX, kyotoY);
          const kyotoVerdict = getQuizEl('challenge-verdict').innerHTML;
          assert(
            kyotoVerdict.includes('日本') && !kyotoVerdict.includes('（今日本）'),
            `Expected Kyoto click not to duplicate （今日本）, got: ${kyotoVerdict}`
          );
          qCtrl.locale = 'en';
          qCtrl.challenge.answered = false;
          const [pyX, pyY] = qCtrl.projector.toScreen(125.7, 39.0);
          qCtrl._evaluateLocateClick(pyX, pyY);
          const pyGuessText = qCtrl._describeLocateGuess(
            [125.7, 39.0],
            qCtrl.challenge.deck[0],
            1500
          );
          assert(
            pyGuessText.includes('Silla territory (Korea)') && !pyGuessText.includes('(('),
            `Expected Pyongyang EN guess without nested parens, got: ${pyGuessText}`
          );

          // 2e. Clicking right on Weinan [109.54, 34.26] (56 km E of Chang'an) -> 渭南, not across-mountain 商州
          qCtrl.locale = 'zh';
          qCtrl.challenge.answered = false;
          const [wnX, wnY] = qCtrl.projector.toScreen(109.54, 34.26);
          qCtrl._evaluateLocateClick(wnX, wnY);
          const wnVerdict = getQuizEl('challenge-verdict').innerHTML;
          assert(
            wnVerdict.includes('渭南') && !wnVerdict.includes('商州'),
            `Expected Weinan click to resolve 渭南 instead of across-mountain 商州, got: ${wnVerdict}`
          );

          // 2f. Western Han Lelang [125.7, 39.0] -> flat parens without nesting, EN without double spaces
          const xihanDynTest = dynasties.find((d) => d.key === 'xihan');
          const lelangPick = { dynasty: xihanDynTest, settlement: xihanDynTest.settlements[0], tier: 0 };
          qCtrl.year = xihanDynTest.focusYear;
          qCtrl.locale = 'zh';
          const lelangZh = qCtrl._describeLocateGuess([125.3, 39.0], lelangPick, 900);
          qCtrl.locale = 'en';
          const lelangEn = qCtrl._describeLocateGuess([125.3, 39.0], lelangPick, 900);
          assert(
            lelangZh.includes('平壤·朝鲜') && !/（[^）]*（/.test(lelangZh),
            `Expected flattened ZH paren for Lelang, got: ${lelangZh}`
          );
          assert(
            lelangEn.includes('Pyongyang, Korea') && !lelangEn.includes('  ') && !/\([^)]*\(/.test(lelangEn),
            `Expected flattened EN paren for Lelang, got: ${lelangEn}`
          );

          // 3. Clicking open sea -> 海域 / Offshore; inland outside realms -> 境外 / Outside realms
          qCtrl.year = 741;
          qCtrl.locale = 'zh';
          qCtrl.challenge.answered = false;
          const [seaX, seaY] = qCtrl.projector.toScreen(132.0, 24.0);
          qCtrl._evaluateLocateClick(seaX, seaY);
          assert(
            getQuizEl('challenge-verdict').innerHTML.includes('你的落点：海域<'),
            `Expected offshore ZH fallback 海域, got: ${getQuizEl('challenge-verdict').innerHTML}`
          );
          qCtrl.locale = 'en';
          qCtrl._renderChallengeAnsweredVerdict();
          assert(
            getQuizEl('challenge-verdict').innerHTML.includes('Your pin: Offshore<'),
            `Expected offshore EN fallback Offshore, got: ${getQuizEl('challenge-verdict').innerHTML}`
          );
          const suiDynTest = dynasties.find((d) => d.key === 'sui');
          const suiPick = { dynasty: suiDynTest, settlement: suiDynTest.settlements[0], tier: 0 };
          qCtrl.year = suiDynTest.focusYear;
          qCtrl.locale = 'zh';
          const inlandZh = qCtrl._describeLocateGuess([98.0, 51.0], suiPick, 1800);
          qCtrl.locale = 'en';
          const inlandEn = qCtrl._describeLocateGuess([98.0, 51.0], suiPick, 1800);
          assert.strictEqual(inlandZh, '境外', `Expected inland outside-realms ZH fallback 境外, got: ${inlandZh}`);
          assert.strictEqual(inlandEn, 'Outside realms', `Expected inland outside-realms EN fallback, got: ${inlandEn}`);

          // 4. Bullseye click (<= 30 km) -> omit redundant guess place line
          qCtrl.year = 741;
          qCtrl.locale = 'zh';
          qCtrl.challenge.answered = false;
          const [caX, caY] = qCtrl.projector.toScreen(...tangChangan.coord);
          qCtrl._evaluateLocateClick(caX, caY);
          assert.strictEqual(
            getQuizEl('challenge-verdict').innerHTML.includes('challenge-guess-place'),
            false,
            `Expected bullseye click not to render .challenge-guess-place, got: ${getQuizEl('challenge-verdict').innerHTML}`
          );

          // 5. Daily Shared Round (今日同卷): deterministic across locales, resume, score lock & free play
          {
            const savedLs = sandbox.localStorage;
            const lsStore = new Map();
            sandbox.localStorage = {
              getItem: (k) => (lsStore.has(k) ? lsStore.get(k) : null),
              setItem: (k, v) => lsStore.set(k, String(v)),
              removeItem: (k) => lsStore.delete(k),
            };
            try {
              qCtrl._dailyDateOverride = '2026-12-13';
              const locateSnapshots = {};
              for (const loc of ['zh', 'zh-tw', 'en']) {
                qCtrl.locale = loc;
                locateSnapshots[loc] = qCtrl
                  ._buildDailyLocateDeck('2026-12-13')
                  .map((p) => p.stableUid);
              }
              assert.deepStrictEqual(
                locateSnapshots.zh,
                locateSnapshots['zh-tw'],
                'Daily Locate deck must match between zh and zh-tw'
              );
              assert.deepStrictEqual(
                locateSnapshots.zh,
                locateSnapshots.en,
                'Daily Locate deck must match between zh and en'
              );
              assert.strictEqual(locateSnapshots.zh.length, 5, 'Daily Locate deck must have 5 rounds');

              const nextLocate = qCtrl
                ._buildDailyLocateDeck('2026-12-14')
                .map((p) => p.stableUid);
              const overlapLocate = nextLocate.filter((u) => locateSnapshots.zh.includes(u));
              assert.strictEqual(
                overlapLocate.length,
                0,
                `Consecutive daily Locate decks must not overlap, got: ${JSON.stringify(overlapLocate)}`
              );

              // Lifecycle: fresh popover -> start Daily Locate -> answer 2 -> exit -> resume at Q3 -> Q5 pending -> direct Free Play
              qCtrl.locale = 'zh';
              qCtrl._syncQuizPopoverDailySubtitles();
              assert.strictEqual(
                getQuizEl('badge-quiz-locate').textContent,
                '今日同卷',
                `Expected fresh Locate badge, got: ${getQuizEl('badge-quiz-locate').textContent}`
              );
              assert(
                getQuizEl('badge-quiz-locate').className.includes('is-open'),
                'Expected fresh Locate badge class is-open'
              );
              assert.strictEqual(
                getQuizEl('sub-quiz-locate').textContent,
                '点图辨古地名',
                `Expected fresh Locate subtitle, got: ${getQuizEl('sub-quiz-locate').textContent}`
              );
              assert.strictEqual(
                getQuizEl('txt-quiz-daily-meta').textContent,
                '全网同 5 题',
                `Expected fresh daily meta, got: ${getQuizEl('txt-quiz-daily-meta').textContent}`
              );
              assert.strictEqual(
                getQuizEl('txt-quiz-daily-head').classList.contains('is-all-done'),
                false,
                'Fresh daily header must not have is-all-done'
              );

              // Explicit freePractice before finishing Daily must not touch Daily progress or lock score
              qCtrl.startChallenge({ freePractice: true });
              assert.strictEqual(qCtrl.challenge.isDaily, false, 'Explicit freePractice before Daily must run as Free Play');
              assert.strictEqual(
                getQuizEl('challenge-mode-tag').textContent,
                '自由练习',
                `Expected Free Play mode tag, got: ${getQuizEl('challenge-mode-tag').textContent}`
              );
              assert(
                getQuizEl('challenge-card').classList.contains('is-free-challenge') &&
                  !getQuizEl('challenge-card').classList.contains('is-daily-challenge'),
                'Expected #challenge-card.is-free-challenge for Free Play'
              );
              qCtrl.stopChallenge();
              assert.strictEqual(qCtrl._readDailyProgress('locate', '2026-12-13'), null);

              qCtrl.startChallenge();
              assert.strictEqual(qCtrl.challenge.isDaily, true, 'First Locate round of day must be Daily');
              assert.strictEqual(
                getQuizEl('challenge-mode-tag').textContent,
                '今日同卷 · 12.13',
                `Expected Daily mode tag on Q1, got: ${getQuizEl('challenge-mode-tag').textContent}`
              );
              assert(
                getQuizEl('challenge-card').classList.contains('is-daily-challenge') &&
                  !getQuizEl('challenge-card').classList.contains('is-free-challenge'),
                'Expected #challenge-card.is-daily-challenge for Daily'
              );
              assert.strictEqual(
                getQuizEl('challenge-step').textContent,
                '第 1 / 5 题',
                `Expected step pill 第 1 / 5 题 on Q1, got: ${getQuizEl('challenge-step').textContent}`
              );
              for (let r = 0; r < 2; r++) {
                const [rx, ry] = qCtrl.projector.toScreen(...qCtrl.challenge.deck[r].settlement.coord);
                qCtrl._evaluateLocateClick(rx, ry);
                qCtrl.challenge.index++;
                if (qCtrl.challenge.index < qCtrl.challenge.deck.length) {
                  qCtrl.presentChallengeRound();
                }
              }
              qCtrl.stopChallenge();
              qCtrl._syncQuizPopoverDailySubtitles();
              assert.strictEqual(
                getQuizEl('badge-quiz-locate').textContent,
                '续答 3/5',
                `Expected mid-game resume badge after Q2 exit, got: ${getQuizEl('badge-quiz-locate').textContent}`
              );
              assert(
                getQuizEl('badge-quiz-locate').className.includes('is-resume'),
                'Expected mid-game badge class is-resume'
              );
              assert.strictEqual(
                getQuizEl('sub-quiz-locate').textContent,
                '已答 2/5',
                `Expected mid-game resume subtitle after Q2 exit, got: ${getQuizEl('sub-quiz-locate').textContent}`
              );
              qCtrl.locale = 'en';
              qCtrl._syncQuizPopoverDailySubtitles();
              assert.strictEqual(
                getQuizEl('badge-quiz-locate').textContent,
                'Q3/5',
                `Expected EN mid-game resume badge, got: ${getQuizEl('badge-quiz-locate').textContent}`
              );
              assert.strictEqual(
                getQuizEl('sub-quiz-locate').textContent,
                '2/5 done',
                `Expected EN mid-game resume subtitle, got: ${getQuizEl('sub-quiz-locate').textContent}`
              );
              qCtrl.locale = 'zh';

              qCtrl.startChallenge();
              assert.strictEqual(qCtrl.challenge.isDaily, true);
              assert.strictEqual(qCtrl.challenge.index, 2, 'Re-entering unfinished Daily must resume at index 2');
              assert.strictEqual(qCtrl.challenge.score, 40, 'Resumed Daily must preserve score 40');
              for (let r = 2; r < 5; r++) {
                const [rx, ry] = qCtrl.projector.toScreen(...qCtrl.challenge.deck[r].settlement.coord);
                qCtrl._evaluateLocateClick(rx, ry);
                if (r === 4) {
                  const progOnQ5 = qCtrl._readDailyProgress('locate', '2026-12-13');
                  assert.strictEqual(
                    progOnQ5 && progOnQ5.index,
                    5,
                    'Answering Q5 of Daily Locate must persist index=5 progress immediately'
                  );
                  assert.strictEqual(
                    progOnQ5 && progOnQ5.score,
                    100,
                    'Answering Q5 of Daily Locate must persist Q5 score=100 immediately'
                  );
                  assert.strictEqual(
                    qCtrl._readDailyRecord('locate', '2026-12-13'),
                    null,
                    'Daily Locate done record must lock when entering finish card rather than before Q5 reveal closes'
                  );
                }
                qCtrl.challenge.index++;
                if (r < 4) qCtrl.presentChallengeRound();
              }
              // Simulate accidental close on Q5 reveal before clicking View Score -> popover shows Result, re-entry opens finish card
              qCtrl.stopChallenge();
              qCtrl._syncQuizPopoverDailySubtitles();
              assert.strictEqual(
                getQuizEl('badge-quiz-locate').textContent,
                '看成绩',
                `Expected Q5 pending-finish badge, got: ${getQuizEl('badge-quiz-locate').textContent}`
              );
              assert.strictEqual(
                getQuizEl('sub-quiz-locate').textContent,
                '5 题已答完',
                `Expected Q5 pending-finish subtitle, got: ${getQuizEl('sub-quiz-locate').textContent}`
              );
              qCtrl.startChallenge();
              assert.strictEqual(qCtrl.challenge.isDaily, true, 'Re-entering Q5 pending-finish must land on Daily finish card');
              assert.strictEqual(qCtrl.challenge.finished, true, 'Re-entering Q5 pending-finish must open finished state directly');
              assert.strictEqual(qCtrl.challenge.score, 100, 'Re-entering Q5 pending-finish must preserve score 100');
              assert.strictEqual(
                getQuizEl('challenge-result').classList.contains('is-hidden'),
                false,
                'Direct re-entry onto Locate finish card must unhide #challenge-result'
              );
              assert.strictEqual(
                getQuizEl('act-quiz-mobile-copy').textContent,
                '复制战绩',
                `Expected mobile dock copy button label in ZH, got: ${getQuizEl('act-quiz-mobile-copy').textContent}`
              );
              assert.strictEqual(
                getQuizEl('act-quiz-mobile-again').textContent,
                '自由练习',
                `Expected mobile dock next action on finished Daily to say 自由练习, got: ${getQuizEl('act-quiz-mobile-again').textContent}`
              );
              qCtrl.locale = 'en';
              qCtrl._syncChallengeMobileDock();
              assert.strictEqual(
                getQuizEl('act-quiz-mobile-copy').textContent,
                'Copy Score',
                `Expected mobile dock copy button label in EN, got: ${getQuizEl('act-quiz-mobile-copy').textContent}`
              );
              assert.strictEqual(
                getQuizEl('act-quiz-mobile-again').textContent,
                'Free Play',
                `Expected EN mobile dock next action on finished Daily to say Free Play, got: ${getQuizEl('act-quiz-mobile-again').textContent}`
              );
              qCtrl.locale = 'zh';
              const lockedAfterReentry = qCtrl._readDailyRecord('locate', '2026-12-13');
              assert.strictEqual(
                lockedAfterReentry && lockedAfterReentry.score,
                100,
                'Landing on Locate finish card must lock Daily done record'
              );
              assert.strictEqual(
                qCtrl._readDailyProgress('locate', '2026-12-13'),
                null,
                'Locking Daily Locate done record must clear progress'
              );
              assert.strictEqual(
                getQuizEl('challenge-step').textContent,
                '已完赛',
                `Expected finished Daily step label, got: ${getQuizEl('challenge-step').textContent}`
              );
              assert.strictEqual(
                getQuizEl('challenge-mode-tag').textContent,
                '今日同卷 · 12.13',
                `Expected finished Daily mode tag, got: ${getQuizEl('challenge-mode-tag').textContent}`
              );
              qCtrl._syncQuizPopoverDailySubtitles();
              assert.strictEqual(
                getQuizEl('badge-quiz-locate').textContent,
                '今日 100分',
                `Expected completed Locate badge, got: ${getQuizEl('badge-quiz-locate').textContent}`
              );
              assert(
                getQuizEl('badge-quiz-locate').className.includes('is-done'),
                'Expected completed badge class is-done'
              );
              assert.strictEqual(
                getQuizEl('sub-quiz-locate').textContent,
                '自由练习 · 随机 5 题',
                `Expected completed Locate subtitle, got: ${getQuizEl('sub-quiz-locate').textContent}`
              );
              qCtrl.locale = 'en';
              qCtrl._syncQuizPopoverDailySubtitles();
              assert.strictEqual(
                getQuizEl('badge-quiz-locate').textContent,
                'Today 100',
                `Expected EN completed Locate badge, got: ${getQuizEl('badge-quiz-locate').textContent}`
              );
              assert.strictEqual(
                getQuizEl('sub-quiz-locate').textContent,
                'Free play · Random 5',
                `Expected EN completed Locate subtitle, got: ${getQuizEl('sub-quiz-locate').textContent}`
              );
              qCtrl.locale = 'zh';

              // Re-rendering finished Daily Locate card on locale toggle (en / zh-tw) must NOT self-demote to Free Play
              assert.strictEqual(
                qCtrl.challenge._dailyRecorded,
                true,
                'Finished Daily Locate session must mark _dailyRecorded'
              );
              for (const locCheck of ['en', 'zh-tw']) {
                qCtrl.locale = locCheck;
                qCtrl._finishChallenge();
                assert.strictEqual(
                  qCtrl.challenge.isDaily,
                  true,
                  `Re-rendering finished Daily Locate under locale=${locCheck} must preserve isDaily=true`
                );
                assert.strictEqual(
                  qCtrl.challenge.dailyDate,
                  '2026-12-13',
                  `Re-rendering finished Daily Locate under locale=${locCheck} must preserve dailyDate`
                );
                if (locCheck === 'en') {
                  assert(
                    getQuizEl('challenge-question').innerHTML.includes('Daily complete!'),
                    `Expected EN Daily complete copy after locale switch, got: ${getQuizEl('challenge-question').innerHTML}`
                  );
                }
                assert.strictEqual(
                  sandbox.window.JiangshanQuizPoster.buildPosterData(qCtrl).isDaily,
                  true,
                  `Poster built after locale=${locCheck} switch on finished Daily Locate must stay Daily`
                );
              }
              qCtrl.locale = 'zh';
              qCtrl._finishChallenge();

              // Verify Daily Locate share text & poster render while on the finished Daily card
              const shareTextZh = qCtrl._formatQuizShareText();
              assert(
                shareTextZh.includes('今日同卷（2026.12.13）') &&
                  shareTextZh.includes('100 / 100') &&
                  shareTextZh.includes('● ● ● ● ●') &&
                  shareTextZh.includes('?quiz=locate'),
                `Unexpected Daily Locate share text: ${shareTextZh}`
              );
              const firstAnc = qCtrl.challenge.deck[0].settlement.ancient;
              assert.strictEqual(
                shareTextZh.includes(firstAnc),
                false,
                `Share text must stay spoiler-free (leaked ${firstAnc})`
              );
              const dailyPoster = sandbox.window.JiangshanQuizPoster.buildPosterData(qCtrl);
              assert.strictEqual(dailyPoster.isDaily, true);
              assert.strictEqual(dailyPoster.dailyDate, '2026-12-13');
              {
                const hasDoc = Object.prototype.hasOwnProperty.call(sandbox, 'document');
                const savedDoc = sandbox.document;
                const fakeCtx = new Proxy({}, {
                  get(_, prop) {
                    if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
                    if (prop === 'measureText') return () => ({ width: 24 });
                    return () => {};
                  },
                });
                sandbox.document = {
                  createElement: () => ({
                    width: 0,
                    height: 0,
                    getContext: () => fakeCtx,
                    toDataURL: () => 'data:image/png;base64,',
                  }),
                };
                try {
                  const zhRender = sandbox.window.JiangshanQuizPoster.render(qCtrl, { includeTerrain: false });
                  assert.strictEqual(zhRender.data.isDaily, true);
                  qCtrl.locale = 'zh-tw';
                  const twRender = sandbox.window.JiangshanQuizPoster.render(qCtrl, { includeTerrain: false });
                  assert.strictEqual(twRender.data.isDaily, true);
                  qCtrl.locale = 'en';
                  const enRender = sandbox.window.JiangshanQuizPoster.render(qCtrl, { includeTerrain: false });
                  assert.strictEqual(enRender.data.isDaily, true);

                  // Clustered vs wide-spread Locate Free Play framing smoke checks
                  const savedChallenge = qCtrl.challenge;
                  const mkLocateStub = (coords) => ({
                    variant: 'locate',
                    finished: true,
                    score: 96,
                    isDaily: false,
                    dailyDate: '',
                    deck: coords.map((coord, i) => ({
                      dynasty: savedChallenge.deck[0].dynasty,
                      settlement: { ancient: `城${i + 1}`, ancientEn: `City ${i + 1}`, coord },
                    })),
                    history: coords.map((coord, i) => ({
                      dynasty: savedChallenge.deck[0].dynasty,
                      settlement: { ancient: `城${i + 1}`, ancientEn: `City ${i + 1}`, coord },
                      guess: [coord[0] + 0.12, coord[1] + 0.08],
                      km: 14,
                      pts: i === 0 ? 20 : 19,
                    })),
                  });
                  qCtrl.locale = 'zh';
                  qCtrl.challenge = mkLocateStub([
                    [114.3, 34.8],
                    [118.8, 32.1],
                    [116.4, 39.9],
                    [120.2, 30.3],
                    [113.6, 34.7],
                  ]);
                  const clusteredRender = sandbox.window.JiangshanQuizPoster.render(qCtrl, { includeTerrain: false });
                  assert.strictEqual(clusteredRender.data.items.length, 5);
                  qCtrl.challenge = mkLocateStub([
                    [75.9, 39.5],
                    [126.6, 45.8],
                    [113.3, 23.1],
                    [104.1, 30.7],
                    [118.8, 32.1],
                  ]);
                  const wideRender = sandbox.window.JiangshanQuizPoster.render(qCtrl, { includeTerrain: false });
                  assert.strictEqual(wideRender.data.items.length, 5);
                  qCtrl.challenge = savedChallenge;
                } finally {
                  qCtrl.locale = 'zh';
                  if (hasDoc) sandbox.document = savedDoc;
                  else delete sandbox.document;
                }
              }

              // Subsequent play via startChallenge() without dailyReview switches to Free Play & does not overwrite locked score
              // Dual-tab anti-cheat: a stale second tab that opened Daily earlier must demote to Free Play on finish
              qCtrl.challenge = {
                variant: 'locate',
                deck: qCtrl._buildDailyLocateDeck('2026-12-13'),
                history: qCtrl._buildDailyLocateDeck('2026-12-13').map((p) => ({
                  dynasty: p.dynasty,
                  settlement: p.settlement,
                  guess: p.settlement.coord,
                  km: 0,
                  pts: 20,
                })),
                index: 5,
                score: 100,
                answered: true,
                isDaily: true,
                dailyDate: '2026-12-13',
              };
              qCtrl._finishChallenge();
              assert.strictEqual(
                qCtrl.challenge.isDaily,
                false,
                'Dual-tab Locate finish after done record exists must demote to Free Play'
              );
              const [wx, wy] = qCtrl.projector.toScreen(132.0, 24.0);
              qCtrl.startChallenge();
              assert.strictEqual(qCtrl.challenge.isDaily, false, 'Second Locate round on same day must be free play');
              assert.strictEqual(getQuizEl('challenge-mode-tag').textContent, '自由练习');
              qCtrl._evaluateLocateClick(wx, wy);
              qCtrl._finishChallenge();
              const lockedDone = qCtrl._readDailyRecord('locate', '2026-12-13');
              assert.strictEqual(lockedDone && lockedDone.score, 100, 'Free play must not overwrite locked daily score');

              // Era Daily parity & finish
              const eraSnapshots = {};
              for (const loc of ['zh', 'zh-tw', 'en']) {
                qCtrl.locale = loc;
                eraSnapshots[loc] = qCtrl
                  ._buildDailyEraDeck('2026-12-13')
                  .map((r) => `${r.dynasty.key}:${r.phaseIdx}`);
              }
              assert.deepStrictEqual(eraSnapshots.zh, eraSnapshots['zh-tw'], 'Daily Era deck must match zh/zh-tw');
              assert.deepStrictEqual(eraSnapshots.zh, eraSnapshots.en, 'Daily Era deck must match zh/en');
              assert.strictEqual(eraSnapshots.zh.length, 5);

              qCtrl.locale = 'zh';
              qCtrl.startChallenge({ variant: 'era' });
              assert.strictEqual(qCtrl.challenge.isDaily, true, 'First Era round of day must be Daily');
              assert.strictEqual(
                getQuizEl('challenge-mode-tag').textContent,
                '今日同卷 · 12.13',
                `Expected Era Daily mode tag on Q1, got: ${getQuizEl('challenge-mode-tag').textContent}`
              );
              assert.strictEqual(
                getQuizEl('challenge-step').textContent,
                '第 1 / 5 题',
                `Expected Era step pill on Q1, got: ${getQuizEl('challenge-step').textContent}`
              );
              // Anti-cheat: reveal hint on Era Q1, exit, re-enter -> hintUsed must stay true & deduct -5
              qCtrl._revealEraHint();
              assert.strictEqual(qCtrl.challenge.hintUsed, true, 'Era Q1 hintUsed must be true');
              qCtrl.stopChallenge();
              qCtrl._syncQuizPopoverDailySubtitles();
              assert.strictEqual(
                getQuizEl('badge-quiz-era').textContent,
                '今日同卷',
                'Q1 hint alone before answering Q1 must keep fresh 今日同卷 menu badge'
              );
              qCtrl.startChallenge({ variant: 'era' });
              assert.strictEqual(qCtrl.challenge.index, 0, 'Q1 hint exit must still resume at Q1');
              assert.strictEqual(
                qCtrl.challenge.hintUsed,
                true,
                'Anti-cheat: Era Q1 hintUsed must persist across exit/re-entry'
              );
              // Answer Q1 & Q2: verify Q1 keeps -5 penalty (score=15) & does NOT prematurely lock, then exit & resume at Q3
              qCtrl.challenge.guessYear = qCtrl.challenge.deck[0].focusYear;
              qCtrl._evaluateEraGuess();
              assert.strictEqual(
                qCtrl.challenge.score,
                15,
                `Era Q1 exact guess after persisted hint must score 15, got: ${qCtrl.challenge.score}`
              );
              assert.strictEqual(
                getQuizEl('challenge-step').textContent,
                '第 1 / 5 题',
                `Era Q1 answer must keep step label at 第 1 / 5 题, got: ${getQuizEl('challenge-step').textContent}`
              );
              assert.strictEqual(
                qCtrl._readDailyRecord('era', '2026-12-13'),
                null,
                'Era Q1 answer must not prematurely lock daily record'
              );
              qCtrl.challenge.index++;
              qCtrl.presentEraRound();
              assert.strictEqual(qCtrl.challenge.hintUsed, false, 'Q2 must start fresh without Q1 hintUsed');
              qCtrl.challenge.guessYear = qCtrl.challenge.deck[1].focusYear;
              qCtrl._evaluateEraGuess();
              qCtrl.stopChallenge();
              qCtrl._syncQuizPopoverDailySubtitles();
              assert.strictEqual(
                getQuizEl('badge-quiz-era').textContent,
                '续答 3/5',
                `Expected Era mid-game resume badge, got: ${getQuizEl('badge-quiz-era').textContent}`
              );
              assert.strictEqual(
                getQuizEl('sub-quiz-era').textContent,
                '已答 2/5',
                `Expected Era mid-game resume subtitle, got: ${getQuizEl('sub-quiz-era').textContent}`
              );

              qCtrl.startChallenge({ variant: 'era' });
              assert.strictEqual(qCtrl.challenge.isDaily, true);
              assert.strictEqual(qCtrl.challenge.index, 2, 'Re-entering unfinished Era Daily must resume at index 2');
              assert.strictEqual(qCtrl.challenge.score, 35, 'Resumed Era Daily must preserve score 35');
              for (let r = 2; r < 5; r++) {
                qCtrl.challenge.guessYear = qCtrl.challenge.deck[r].focusYear;
                qCtrl._evaluateEraGuess();
                if (r === 4) {
                  const progEraQ5 = qCtrl._readDailyProgress('era', '2026-12-13');
                  assert.strictEqual(
                    progEraQ5 && progEraQ5.index,
                    5,
                    'Answering Q5 of Daily Era must persist index=5 progress immediately'
                  );
                  assert.strictEqual(
                    progEraQ5 && progEraQ5.score,
                    95,
                    'Answering Q5 of Daily Era must persist score=95 immediately'
                  );
                  assert.strictEqual(
                    qCtrl._readDailyRecord('era', '2026-12-13'),
                    null,
                    'Daily Era done record must lock when entering finish card rather than before Q5 reveal closes'
                  );
                }
                qCtrl.challenge.index++;
                if (r < 4) qCtrl.presentEraRound();
              }
              qCtrl.stopChallenge();
              qCtrl.locale = 'en';
              qCtrl._syncQuizPopoverDailySubtitles();
              assert.strictEqual(
                getQuizEl('badge-quiz-era').textContent,
                'Result',
                `Expected EN Era Q5 pending-finish badge, got: ${getQuizEl('badge-quiz-era').textContent}`
              );
              assert.strictEqual(
                getQuizEl('sub-quiz-era').textContent,
                'All 5 done',
                `Expected EN Era Q5 pending-finish subtitle, got: ${getQuizEl('sub-quiz-era').textContent}`
              );
              qCtrl.locale = 'zh';
              qCtrl.startChallenge({ variant: 'era' });
              assert.strictEqual(qCtrl.challenge.isDaily, true, 'Re-entering Era Q5 pending-finish must land on Daily finish card');
              assert.strictEqual(qCtrl.challenge.finished, true, 'Re-entering Era Q5 pending-finish must open finished state directly');
              assert.strictEqual(qCtrl.challenge.score, 95, 'Re-entering Era Q5 pending-finish must preserve score 95');
              assert.strictEqual(
                getQuizEl('challenge-result').classList.contains('is-hidden'),
                false,
                'Direct re-entry onto Era finish card must unhide #challenge-result'
              );
              assert.strictEqual(
                qCtrl._readDailyRecord('era', '2026-12-13') && qCtrl._readDailyRecord('era', '2026-12-13').score,
                95,
                'Landing on Era finish card must lock Daily done record'
              );
              assert.strictEqual(
                qCtrl._readDailyProgress('era', '2026-12-13'),
                null,
                'Locking Daily Era done record must clear progress'
              );
              const eraShareEn = (() => {
                qCtrl.locale = 'en';
                return qCtrl._formatQuizShareText();
              })();
              assert(
                eraShareEn.includes('Daily (2026.12.13)') &&
                  eraShareEn.includes('Era Guess 95 / 100') &&
                  eraShareEn.includes('?quiz=era'),
                `Unexpected EN Daily Era share text: ${eraShareEn}`
              );
              qCtrl.locale = 'zh';
              qCtrl._syncQuizPopoverDailySubtitles();
              assert.strictEqual(
                getQuizEl('txt-quiz-daily-head').classList.contains('is-all-done'),
                true,
                'Completing both Daily quizzes must set is-all-done on popover header'
              );
              assert.strictEqual(
                getQuizEl('txt-quiz-daily-meta').textContent,
                '全网同 5 题',
                `Expected clean daily meta text even after both done, got: ${getQuizEl('txt-quiz-daily-meta').textContent}`
              );
              qCtrl.locale = 'en';
              qCtrl._syncQuizPopoverDailySubtitles();
              assert.strictEqual(
                getQuizEl('txt-quiz-daily-meta').textContent,
                'Same 5 Qs',
                `Expected clean EN daily meta text, got: ${getQuizEl('txt-quiz-daily-meta').textContent}`
              );
              // Re-rendering finished Daily Era card on locale toggle (en / zh-tw) must NOT self-demote to Free Play
              assert.strictEqual(
                qCtrl.challenge._dailyRecorded,
                true,
                'Finished Daily Era session must mark _dailyRecorded'
              );
              for (const locCheck of ['en', 'zh-tw']) {
                qCtrl.locale = locCheck;
                qCtrl._finishEraChallenge();
                assert.strictEqual(
                  qCtrl.challenge.isDaily,
                  true,
                  `Re-rendering finished Daily Era under locale=${locCheck} must preserve isDaily=true`
                );
                assert.strictEqual(
                  qCtrl.challenge.dailyDate,
                  '2026-12-13',
                  `Re-rendering finished Daily Era under locale=${locCheck} must preserve dailyDate`
                );
                assert.strictEqual(
                  sandbox.window.JiangshanQuizPoster.buildPosterData(qCtrl).isDaily,
                  true,
                  `Poster built after locale=${locCheck} switch on finished Daily Era must stay Daily`
                );
              }
              qCtrl.locale = 'zh';
              qCtrl._finishEraChallenge();
              const eraPoster = sandbox.window.JiangshanQuizPoster.buildPosterData(qCtrl);
              assert.strictEqual(
                eraPoster.best && eraPoster.best.idx,
                2,
                `Era best must prefer full-point Q2 (+20) over hint-penalized Q1 (+15), got idx=${eraPoster.best && eraPoster.best.idx}`
              );
              assert.strictEqual(
                eraPoster.best && eraPoster.best.pts,
                20,
                `Era best must have pts=20, got ${eraPoster.best && eraPoster.best.pts}`
              );

              // Dual-tab anti-cheat for Era: an unrecorded stale second tab must demote to Free Play on finish
              delete qCtrl.challenge._dailyRecorded;
              qCtrl.challenge.isDaily = true;
              qCtrl.challenge.dailyDate = '2026-12-13';
              qCtrl._finishEraChallenge();
              assert.strictEqual(
                qCtrl.challenge.isDaily,
                false,
                'Dual-tab Era finish after done record exists must demote to Free Play'
              );
              qCtrl.locale = 'en';
              qCtrl.startChallenge({ variant: 'era' });
              assert.strictEqual(qCtrl.challenge.isDaily, false, 'Second Era round on same day must launch Free Play directly');
              assert.strictEqual(getQuizEl('challenge-mode-tag').textContent, 'Free Play');
            } finally {
              qCtrl._dailyDateOverride = null;
              sandbox.localStorage = savedLs;
            }
          }

          qCtrl.stopChallenge();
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
        const polKeySet = new Set();
        for (const p of polProfiles) {
          assert(!polKeySet.has(p.key), `Duplicate polity key ${p.key}`);
          polKeySet.add(p.key);
          assert(
            p.zh && p.en && p.seatZh && p.seatEn && p.summaryZh && p.summaryEn && p.from <= p.to,
            `Polity ${p.key} must define bilingual name, seat, summary and a valid span`
          );
          assert(
            !/[\u4e00-\u9fff]/.test(`${p.en}${p.seatEn}${p.summaryEn}${p.rulersEn || ''}`),
            `Polity ${p.key} English fields must be CJK-free`
          );
          const pDesc = { ...p, curated: true };
          assert(
            Boolean(ctrl._polityRulers(pDesc)),
            `Polity ${p.key} must expose non-empty ruler lineage via rulersZh/rulersEn or monarchPrefix`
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
            addEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [],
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
          assert(polEls.get('polity-extra').innerHTML.includes('烈祖李昪'), 'Pane must list Southern Tang rulers');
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
          assert(polEls.get('polity-extra').innerHTML.includes('>帝系<') || (ctrl.openPolityByKey('nantang') && polEls.get('polity-extra').innerHTML.includes('>帝系<')), 'Imperial dynasty must use 帝系 label');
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
          ctrl.openPolity('西藏（驻藏大臣）');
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
        for (const [yr, kucha, xizhou] of [[669, '安西都护府', '西州'], [673, '龟兹', '西州（安西都护府）'], [681, '安西都护府', '西州'], [688, '龟兹', '西州'], [692, '安西都护府', '西州']]) {
          assert.strictEqual(ctrl._settlementAncient(anxiSeat, yr), kucha);
          assert.strictEqual(ctrl._settlementAncient(xizhouItem, yr), xizhou);
        }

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
        const trackPos = indexHtml.indexOf('js/atlas_track.js?v=');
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
            new RegExp(`<script\\b([^>]*?)\\bsrc="${relPath.replace('.', '\\.')}\\?v=[0-9a-f]+"([^>]*)><\\/script>`)
          );
          assert(
            m && /\bdefer\b/i.test(`${m[1]} ${m[2]}`) && m.index > 0 && m.index < ldJsonPos && m.index < trackPos,
            `Boot script ${relPath} must be discovered in <head> via <script defer> before JSON-LD and atlas_track.js`
          );
        }
        assert(
          !/<script\b[^>]*\bsrc="js\/atlas_api\.js\?v=[^"]*"[^>]*><\/script>/.test(indexHtml) &&
            indexHtml.includes('data-v-api="') &&
            /\[?&\]\(\?:place\|lng\|hover\|route\)=/.test(indexHtml) &&
            indexHtml.includes("'js/atlas_api.js?v="),
          'index.html must lazy-load js/atlas_api.js via data-v-api and preload it only for place/lng/hover/route deep links'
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
        const rocPost45Set = new Set(['s_roc_c', 's_roc_d']);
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
      ['s_yuan_b', '天完 · 陈友谅', 1],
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
        snapshots.s_qin_d.polities.some((p) => p.title === '南越'),
      's_qin_d (-207 BCE) must show Qin, Chu (King Huai & Xiang Yu), and Zhao Tuo Nanyue in Lingnan'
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
      /<script defer src="js\/atlas_track\.js\?v=/.test(indexHtml),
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
    t.click({ tagName: 'DIV', classList: ['is-active', 'key-entry'] });
    // Ignored close/clear/duplicate buttons and clicks outside app containers must be dropped.
    for (const ignoredId of ['act-close-genealogy', 'act-challenge', 'act-annotate', 'act-annot-close', 'act-clear-search']) {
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
        'btn/c.key-entry': 1,
        'btn/li.milestone-list': 1,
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
        const styleSrc = fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
        assert(!styleSrc.includes('#annotate-marker-menu'), 'css/style.css must remove #annotate-marker-menu styles');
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
