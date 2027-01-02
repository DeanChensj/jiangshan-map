'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

async function runTraceGenealogySuite(ctx) {
  ctx.ensureHydrated();
  const {
    ROOT,
    FAST_MODE,
    sandbox,
    ctrl,
    provinces,
    snapshots,
    bootSnaps,
    dynasties,
    loreData,
    enLocale,
    hydro,
    indexHtml,
    styleCss,
    appCode,
    readmeSrc,
    readmeZhSrc,
    mingPol,
    pointInShape,
  } = ctx;

  // ── 23. CUJ 23: Regional Milestone, Landmark & Settlement Coverage ──
  const requiredMilestones = [
    ['xihan', -110],
    ['xihan', -61],
    ['donghan', 215],
    ['dongjin', 397],
    ['tang', 670],
    ['tang', 698],
    ['ming', 1413],
    ['qing', 1885],
    ['donghan', 89],
    ['donghan', 91],
    ['donghan', 107],
    ['donghan', 177],
    ['nanbei', 552],
    ['nanbei', 580],
    ['yuan', 1313],
    ['yuan', 1354],
    ['yuan', 1358],
    ['qing', 1645],
    ['qing', 1729],
    ['qing', 1757],
    ['qing', 1842],
    ['qing', 1865],
    ['qing', 1887],
    ['qing', 1905],
  ];
  for (const [dk, yr] of requiredMilestones) {
    const dynObj = dynasties.find((x) => x.key === dk);
    assert(dynObj && dynObj.milestones.some((m) => m.year === yr), `Missing required milestone ${dk}:${yr}`);
  }
  const donghanMs = dynasties.find((x) => x.key === 'donghan').milestones;
  assert(
    donghanMs.find((m) => m.year === 89).headline.includes('燕然') &&
      donghanMs.find((m) => m.year === 91).headline.includes('金微山'),
    'donghan: 燕然勒石 must be dated 89 CE and 91 CE must be the Battle of Mt. Jinwei'
  );
  const jintianEv = dynasties.find((x) => x.key === 'qing').milestones.find((m) => m.year === 1851);
  assert(jintianEv && Math.abs(jintianEv.coord[0] - 110.08) < 0.5 && Math.abs(jintianEv.coord[1] - 23.53) < 0.5, 'qing:1851 Jintian Uprising must be located at Guiping, Guangxi');
  const requiredLandmarks = [
    ['zhanguo', -375],
    ['zhanguo', -249],
    ['qin', -219],
    ['qin', -210],
    ['xihan', -195],
    ['xihan', -106],
    ['xihan', 4],
    ['xihan', 18],
    ['sanguo', 260],
    ['xijin', 307],
    ['nanbei', 540],
    ['wudai', 927],
    ['wudai', 952],
    ['beisong', 1004],
    ['beisong', 1008],
    ['beisong', 1032],
    ['beisong', 1053],
    ['nansong', 1276],
    ['ming', 1402],
    ['ming', 1600],
    ['qing', 1658],
    ['qing', 1662],
    ['qing', 1678],
    ['qing', 1684],
    ['donghan', 166],
    ['donghan', 207],
    ['nanbei', 460],
    ['nanbei', 523],
    ['nanbei', 546],
    ['yuan', 1281],
    ['yuan', 1346],
    ['yuan', 1352],
    ['qing', 1776],
    ['qing', 1793],
    ['qing', 1826],
    ['qing', 1842],
    ['qing', 1884],
    ['qing', 1895],
  ];
  for (const [dk, yr] of requiredLandmarks) {
    assert(
      loreData.PLACE_LANDMARK_EVENTS.some((ev) => ev.dynastyKey === dk && ev.year === yr),
      `Missing required PLACE_LANDMARK_EVENTS entry ${dk}:${yr}`
    );
  }
  const imEvent = loreData.PLACE_LANDMARK_EVENTS.find((ev) => ev.id === 'roc:1947b');
  assert(
    imEvent &&
      imEvent.dynastyKey === 'roc' &&
      imEvent.year === 1947 &&
      imEvent.month === 5 &&
      imEvent.site.includes('王爷庙') &&
      imEvent.site.includes('乌兰浩特') &&
      imEvent.siteEn.includes('Wangyemiao') &&
      imEvent.siteEn.includes('Ulanhot'),
    'Missing or malformed roc:1947b Inner Mongolia Autonomous Government landmark event'
  );
  const imPrcDyn = sandbox.window.DYNASTY_DATA.find((d) => d.key === 'prc');
  const hinggan = imPrcDyn && (imPrcDyn.settlements || []).find((s) => s.modern === '兴安盟');
  assert(
    hinggan &&
      hinggan.remark &&
      hinggan.remark.includes('王爷庙') &&
      hinggan.remark.includes('1947年5月') &&
      sandbox.window.EN_LOCALE &&
      sandbox.window.EN_LOCALE.dict &&
      sandbox.window.EN_LOCALE.dict[hinggan.remark],
    'PRC settlement 兴安盟 must include 1947 Wangyemiao remark and its English translation'
  );
  for (const sk of ['s_ming_b']) {
    const mingPol = snapshots[sk].polities.find((p) => p.title === '明');
    assert(
      mingPol &&
        mingPol.shape.type === 'MultiPolygon' &&
        mingPol.shape.coordinates.length === 4 &&
        mingPol.shape.coordinates.filter((p) => p[0].length > 200).length === 1,
      `${sk} Ming polity must have 4 disjoint sub-polygons (Mainland, Hainan, Yuzhou & Chongming islands; no duplicate overlapping mainland polygon)`
    );
    const jurchenPol = snapshots[sk].polities.find((p) => p.title === '女真诸部');
    assert(jurchenPol && jurchenPol.role === 'neighbor', `${sk} must include 女真诸部 neighbor polity in the Northeast`);
  }

  // Verify Western Regions Great Lakes (Lop Nur vanish 1972, labels, and gazetteer resolution)
  const lopNurLake = (sandbox.window.HYDRO_DATA.lakes || []).find((l) => l.name === 'Lop Nur');
  assert(
    lopNurLake && lopNurLake.rank === 2 && lopNurLake.vanish === 1972,
    `Lop Nur lake must have rank 2 and vanish 1972, got ${JSON.stringify(lopNurLake)}`
  );
  const lopNurLabel = (sandbox.window.HYDRO_DATA.labels || []).find((lb) => lb.zh === '蒲昌海·罗布泊');
  assert(
    lopNurLabel && lopNurLabel.vanish === 1972,
    `蒲昌海·罗布泊 hydro label must have vanish 1972, got ${JSON.stringify(lopNurLabel)}`
  );
  for (const westernLake of ['蒲昌海', '博斯腾湖', '热海', '夷播海', '居延海']) {
    const hit = ctrl.resolvePlace(westernLake, 741);
    assert(
      hit && hit.kind === 'gazetteer',
      `Expected Western Regions lake "${westernLake}" to resolve via PLACE_GAZETTEER, got ${JSON.stringify(hit)}`
    );
  }
  const culturalPlacesList = [
    '曲阜', '孔庙', '琅琊', '琅琊台', '景德镇', '昌南镇', '宁古塔',
    '潍坊', '密州', '广元', '利州', '忻州', '代州', '吴忠', '灵州', '阿克苏', '龟兹', '和田', '于阗',
    '牡丹江', '上京龙泉府', '通化', '国内城', '崇左', '太平府', '锡林郭勒', '元上都', '阿拉善', '黑水城',
    '眉山', '眉州', '上饶', '信州', '陇南', '武都',
    '淮安', '楚州', '温州', '永嘉', '嘉兴', '秀州', '金华', '婺州', '衢州', '丽水', '处州',
    '亳州', '谯郡', '黄山', '徽州', '阜阳', '颍州', '连云港', '海州', '南通', '盐城', '无锡',
    '南充', '阆中', '宜宾', '叙州', '乐山', '嘉州', '泸州', '达州', '凉山', '西昌',
    '抚州', '临川', '宜春', '袁州', '莆田', '兴化军', '荆门', '当阳', '随州', '十堰', '武当山',
    '邵阳', '宝庆府', '郴州', '怀化', '芷江', '韶关', '韶州', '肇庆', '端州', '湛江', '雷州',
    '茂名', '高州', '梧州', '北海', '合浦', '三亚', '崖州', '平凉', '庆阳', '保山', '永昌',
    '红河', '建水', '山南', '桑耶寺', '阿里', '古格', '烟台', '登州', '芝罘', '龙岩', '汀州', '三明', '宁化', '武川镇', '怀朔镇',
  ];
  for (let cIdx = 0; cIdx < culturalPlacesList.length; cIdx++) {
    if (FAST_MODE && cIdx % 5 !== 0) continue;
    const culturalPlace = culturalPlacesList[cIdx];
    const hit = ctrl.resolvePlace(culturalPlace, 1076);
    assert(
      hit && Array.isArray(hit.coord) && hit.coord.length === 2,
      `Expected cultural/historical place "${culturalPlace}" to resolve with valid coordinates, got ${JSON.stringify(hit)}`
    );
  }
  const controlStripMatch = indexHtml.match(/<div class="control-strip"[\s\S]*?<\/div>\s*<div id="layers-popover"/);
  assert(
    controlStripMatch &&
      controlStripMatch[0].includes('id="act-challenge"') &&
      controlStripMatch[0].indexOf('id="act-challenge"') <
        controlStripMatch[0].indexOf('id="act-layers-menu"') &&
      !controlStripMatch[0].includes('id="act-journey-menu"') &&
      !indexHtml.includes('id="journey-popover"') &&
      !appCode.includes('sr-quiz-link'),
    '.control-strip must include #act-challenge before #act-layers-menu without #act-journey-menu, and blank search dropdown must not duplicate .sr-quiz-link'
  );
  assert(
    indexHtml.includes('id="scale-label-text">500 km</div>') &&
      !appCode.includes('_formatChineseLi'),
    'Expected #scale-label-text to use clean metric km format without _formatChineseLi'
  );

  // ── 24. CUJ 24: Place Genealogy (点地溯源) Full 18-Era Coverage to Present (PRC) & ROC/PRC City Resolution ──
  const yueyang2026 = ctrl.inspect({ year: 2026, place: '岳阳' });
  assert.strictEqual(yueyang2026.polity, '中华人民共和国', 'inspect(2026, 岳阳) must return polity 中华人民共和国');
  assert(
    Array.isArray(yueyang2026.regions) &&
      yueyang2026.regions.length === 1 &&
      yueyang2026.regions[0] === '湖南省' &&
      Array.isArray(yueyang2026.prefectures) &&
      yueyang2026.prefectures.includes('岳阳') &&
      yueyang2026.nearestCity &&
      yueyang2026.nearestCity.ancient === '岳阳' &&
      yueyang2026.nearestCity.distanceKm <= 10,
    `inspect(2026, 岳阳) must resolve 湖南省 · 岳阳 within <=10 km, got ${JSON.stringify(yueyang2026)}`
  );
  const yueyang1936 = ctrl.inspect({ year: 1936, place: '岳阳' });
  assert(
    yueyang1936.nearestCity &&
      yueyang1936.nearestCity.ancient === '岳阳' &&
      yueyang1936.nearestCity.distanceKm <= 10,
    `inspect(1936, 岳阳) in ROC must resolve local city 岳阳 (<=10 km) rather than Changsha (127 km), got ${JSON.stringify(yueyang1936.nearestCity)}`
  );
  assert(
    !String(ctrl.openGenealogyAt).includes("if (d.key === 'prc') continue;"),
    'openGenealogyAt must not skip d.key === "prc" so Place Genealogy covers all 18 eras up to the present day'
  );
  const mockTimelineItems = [];
  const mockHeadingEl = { textContent: '' };
  const mockSubEl = { innerHTML: '', textContent: '', querySelector: () => null };
  const mockLoreEl = {
    innerHTML: '',
    isHidden: true,
    classList: {
      remove(c) {
        if (c === 'is-hidden') mockLoreEl.isHidden = false;
      },
      add(c) {
        if (c === 'is-hidden') mockLoreEl.isHidden = true;
      },
      contains(c) {
        return c === 'is-hidden' ? mockLoreEl.isHidden : false;
      },
    },
  };
  const mockCardEl = { classList: { remove() {}, add() {}, contains: () => false } };
  const mockListEl = {
    scrollTop: 0,
    scrollHeight: 0,
    clientHeight: 500,
    offsetTop: 0,
    get children() {
      return mockTimelineItems;
    },
    set innerHTML(_v) {
      mockTimelineItems.length = 0;
    },
    appendChild(li) {
      mockTimelineItems.push(li);
    },
    querySelector: () => null,
  };
  const prevDoc = sandbox.document;
  sandbox.document = {
    createElement(tag) {
      return {
        tag,
        className: '',
        innerHTML: '',
        offsetTop: 0,
        offsetHeight: 28,
        classList: { add() {}, remove() {}, contains: () => false },
        querySelectorAll: () => [],
        addEventListener() {},
      };
    },
  };
  const prevIdForGen = ctrl._id;
  ctrl._id = (id) => {
    if (id === 'genealogy-heading') return mockHeadingEl;
    if (id === 'genealogy-sub') return mockSubEl;
    if (id === 'genealogy-lore') return mockLoreEl;
    if (id === 'genealogy-card') return mockCardEl;
    if (id === 'genealogy-timeline') return mockListEl;
    return null;
  };
  ctrl.grpGenealogy = { innerHTML: '' };
  ctrl._dismissTraceOnboarding = () => {};
  ctrl._rescaleSvgTypography = () => {};
  ctrl._syncTracedPrefecture = () => {};
  ctrl._fullSnapshotsLoaded = true;
  ctrl.year = 2026;
  ctrl.dynastyIdx = 17;
  ctrl.openGenealogyAt(113.13, 29.36, null, { fromYearSync: true });
  assert.strictEqual(
    mockTimelineItems.length,
    18,
    `Expected openGenealogyAt to render all 18 dynasty rows including PRC, got ${mockTimelineItems.length}`
  );
  assert(
    !mockLoreEl.isHidden &&
      mockLoreEl.innerHTML.includes('名城形胜') &&
      mockLoreEl.innerHTML.includes('洞庭湖口 · 江湖锁钥'),
    `Expected #genealogy-lore at Yueyang to render curated city lore banner, got ${mockLoreEl.innerHTML}`
  );
  assert(
    !mockSubEl.innerHTML.includes('°E') && !mockSubEl.innerHTML.includes('°N'),
    `Expected named city #genealogy-sub to omit raw coordinates, got ${mockSubEl.innerHTML}`
  );
  const tangRowHtml = mockTimelineItems[9].innerHTML;
  const rocRowHtml = mockTimelineItems[16].innerHTML;
  const prcRowHtml = mockTimelineItems[17].innerHTML;
  assert(
    tangRowHtml.includes('古城：岳州') &&
      !tangRowHtml.includes('（即此地）') &&
      tangRowHtml.includes('开元四年张说谪守岳州，始建岳阳楼'),
    `Expected Tang row at Yueyang to surface 古城：岳州 and settlement remark 开元四年张说谪守岳州，始建岳阳楼, got ${tangRowHtml}`
  );
  assert(
    rocRowHtml.includes('中华民国') && rocRowHtml.includes('古城：岳阳'),
    `Expected ROC row at Yueyang to resolve 古城：岳阳, got ${rocRowHtml}`
  );
  assert(
    prcRowHtml.includes('中华人民共和国') &&
      prcRowHtml.includes('湖南省 · 岳阳') &&
      prcRowHtml.includes('现代城市：岳阳') &&
      !prcRowHtml.includes('（即此地）'),
    `Expected PRC row at Yueyang to display 湖南省 · 岳阳 and 现代城市：岳阳, got ${prcRowHtml}`
  );
  ctrl.openGenealogyAt(112.24, 30.33, null, { fromYearSync: true });
  assert.strictEqual(mockTimelineItems.length, 18, 'Expected 18 rows at Jingzhou (江陵)');
  assert(
    !mockLoreEl.isHidden &&
      mockLoreEl.innerHTML.includes('名城形胜') &&
      mockLoreEl.innerHTML.includes('荆楚雄都 · 江汉锁钥'),
    `Expected #genealogy-lore at Jingzhou to render curated city lore banner, got ${mockLoreEl.innerHTML}`
  );
  const jzQingHtml = mockTimelineItems[15].innerHTML;
  const jzRocHtml = mockTimelineItems[16].innerHTML;
  const jzPrcHtml = mockTimelineItems[17].innerHTML;
  assert(
    jzQingHtml.includes('荆州府') && !jzQingHtml.includes('宜昌府'),
    `Expected Qing row at Jingzhou not to show misleading 100 km neighbor 宜昌府, got ${jzQingHtml}`
  );
  assert(
    jzRocHtml.includes('古城：荆州') &&
      jzPrcHtml.includes('湖北省 · 荆州') &&
      jzPrcHtml.includes('现代城市：荆州'),
    `Expected ROC and PRC rows at Jingzhou to resolve 荆州, got ROC=${jzRocHtml} PRC=${jzPrcHtml}`
  );
  ctrl.openGenealogyAt(113.38, 31.69, null, { fromYearSync: true });
  assert(
    !mockLoreEl.isHidden &&
      mockLoreEl.innerHTML.includes('城池形胜') &&
      mockLoreEl.innerHTML.includes('曾侯乙墓'),
    `Expected #genealogy-lore at non-curated city Suizhou to render synthesized City Profile banner, got ${mockLoreEl.innerHTML}`
  );
  ctrl.openGenealogyAt(110.9, 34.64, null, { fromYearSync: true });
  assert(
    !mockLoreEl.isHidden &&
      mockLoreEl.innerHTML.includes('雄关形胜'),
    `Expected #genealogy-lore at Hangu Pass to render Strategic Pass banner, got ${mockLoreEl.innerHTML}`
  );
  // Unnamed open-sea point still includes raw coordinates in #genealogy-sub
  mockSubEl.innerHTML = '';
  mockSubEl.textContent = '';
  ctrl.openGenealogyAt(126.5, 29.5, null, { fromYearSync: true });
  const unnamedSubText = mockSubEl.innerHTML || mockSubEl.textContent || '';
  assert(
    unnamedSubText.includes('126.50°E') && unnamedSubText.includes('29.50°N'),
    `Expected unnamed open-sea point to retain raw coordinates in #genealogy-sub, got ${unnamedSubText}`
  );
  // A site with one entry per name (江宁 → 天京 → 江宁, 承天府 → 台湾府) shows the entry on the map that year.
  const prevYearGen = ctrl.year;
  const prevDynastyIdxGen = ctrl.dynastyIdx;
  for (const [yr, lng, lat, shown, hidden] of [
    [1860, 118.801, 32.061, '古城：天京', '古城：江宁'],
    [1870, 118.801, 32.061, '1864 年湘军攻克天京复置', '1853 年太平军攻占改称天京'],
    [1670, 120.211, 23.001, '古城：承天府', '古城：台湾府'],
  ]) {
    ctrl.year = yr;
    ctrl.dynastyIdx = ctrl._findDynastyIndex(yr);
    ctrl.openGenealogyAt(lng, lat, null, { fromYearSync: true });
    const yearRowHtml = mockTimelineItems[ctrl.dynastyIdx].innerHTML;
    assert(
      yearRowHtml.includes(shown) && !yearRowHtml.includes(hidden),
      `Expected the ${yr} row at ${lng},${lat} to show ${shown} and not ${hidden}, got ${yearRowHtml}`
    );
  }
  ctrl.year = prevYearGen;
  ctrl.dynastyIdx = prevDynastyIdxGen;
  // 23a-2b. Verify multi-polity / non-eponymous polity attribution includes sampled year without cluttering unified eras
  {
    const savedYear = ctrl.year;
    const savedDynIdx = ctrl.dynastyIdx;
    const savedLoc = ctrl.locale;

    ctrl.locale = 'zh';
    ctrl.year = 2026;
    ctrl.dynastyIdx = 17;
    ctrl.openGenealogyAt(112.451, 34.621, '洛阳', { fromYearSync: true });
    const lyWudai950 = mockTimelineItems[10].innerHTML;
    const lyTang = mockTimelineItems[9].innerHTML;
    const lyXihan = mockTimelineItems[2].innerHTML;
    const lyNansong = mockTimelineItems[12].innerHTML;
    assert(
      lyWudai950.includes('属 后汉（950年）') &&
        lyWudai950.includes('后唐都城') &&
        lyWudai950.includes('兴教门之变'),
      `Expected Luoyang Five Dynasties row at 2026 CE to show 属 后汉（950年） with capital badge and Xingjiao Gate event, got ${lyWudai950}`
    );
    assert(
      lyTang.includes('属 唐') && !lyTang.includes('属 唐（741年）'),
      `Expected unified Tang row at Luoyang to stay clean as 属 唐, got ${lyTang}`
    );
    assert(
      lyXihan.includes('属 汉') && !lyXihan.includes('属 汉（前100年）'),
      `Expected unified Western Han row at Luoyang to stay clean as 属 汉, got ${lyXihan}`
    );
    assert(
      lyNansong.includes('属 金（1200年）'),
      `Expected Southern Song row at Luoyang to show 属 金（1200年）, got ${lyNansong}`
    );

    ctrl.year = 926;
    ctrl.dynastyIdx = 10;
    ctrl.openGenealogyAt(112.451, 34.621, '洛阳', { fromYearSync: true });
    const lyWudai926 = mockTimelineItems[10].innerHTML;
    assert(
      lyWudai926.includes('属 后唐（926年）'),
      `Expected Luoyang Five Dynasties row at 926 CE to dynamically switch to 属 后唐（926年）, got ${lyWudai926}`
    );

    ctrl.locale = 'en';
    ctrl.year = 950;
    ctrl.dynastyIdx = 10;
    ctrl.openGenealogyAt(112.451, 34.621, 'Luoyang', { fromYearSync: true });
    const lyWudai950En = mockTimelineItems[10].innerHTML;
    assert(
      lyWudai950En.includes('Realm: Later Han (950 CE)'),
      `Expected English Luoyang Five Dynasties row at 950 CE to show Realm: Later Han (950 CE), got ${lyWudai950En}`
    );
    ctrl.year = 926;
    ctrl.openGenealogyAt(112.451, 34.621, 'Luoyang', { fromYearSync: true });
    const lyWudai926En = mockTimelineItems[10].innerHTML;
    assert(
      lyWudai926En.includes('Realm: Later Tang (926 CE)'),
      `Expected English Luoyang Five Dynasties row at 926 CE to show Realm: Later Tang (926 CE), got ${lyWudai926En}`
    );

    // Trailing parenthesis merge check: Taipei in 1900 CE belongs to 台湾（日占）
    ctrl.locale = 'zh';
    ctrl.year = 1900;
    ctrl.dynastyIdx = 15;
    ctrl.openGenealogyAt(121.565, 25.033, '台北', { fromYearSync: true });
    const tpQing1900 = mockTimelineItems[15].innerHTML;
    assert(
      tpQing1900.includes('台湾（日占 · 1900年）') && !tpQing1900.includes('）（'),
      `Expected Taipei Qing row at 1900 CE to merge trailing parenthesis cleanly, got ${tpQing1900}`
    );
    ctrl.locale = 'en';
    ctrl.openGenealogyAt(121.565, 25.033, 'Taipei', { fromYearSync: true });
    const tpQing1900En = mockTimelineItems[15].innerHTML;
    assert(
      tpQing1900En.includes('Taiwan (Japanese-occupied, 1900 CE)') && !tpQing1900En.includes(') ('),
      `Expected English Taipei Qing row at 1900 CE to merge trailing parenthesis cleanly, got ${tpQing1900En}`
    );

    ctrl.year = savedYear;
    ctrl.dynastyIdx = savedDynIdx;
    ctrl.locale = savedLoc;
  }
  const prevLocaleGen = ctrl.locale;
  ctrl.locale = 'en';
  const genSampleSettlements = FAST_MODE
    ? [dynasties[0].settlements[0], dynasties[9].settlements[0]]
    : dynasties[0].settlements.concat(dynasties[9].settlements, dynasties[17].settlements);
  for (const s of genSampleSettlements) {
    ctrl.openGenealogyAt(s.coord[0], s.coord[1], s.ancient, { fromYearSync: true });
    assert(
      mockHeadingEl.textContent && !/[\u4e00-\u9fa5]/.test(mockHeadingEl.textContent),
      `English genealogy-heading for ${s.ancient} contains CJK: "${mockHeadingEl.textContent}"`
    );
    assert(
      mockLoreEl.innerHTML && !/[\u4e00-\u9fa5]/.test(mockLoreEl.innerHTML),
      `English genealogy-lore for ${s.ancient} contains CJK: "${mockLoreEl.innerHTML}"`
    );
  }
  // 23a-3. Verify ancient shoreline / coastal fallback
  const getTimelineHtml = (lng, lat, label, locale) => {
    ctrl.locale = locale;
    ctrl.openGenealogyAt(lng, lat, label, { fromYearSync: true });
    return mockTimelineItems.map((el) => el.innerHTML);
  };
  const shZh = getTimelineHtml(121.47, 31.23, '上海', 'zh');
  assert(
    shZh.some((t) => t.includes('秦') && t.includes('古海岸线外 / 滨海') && t.includes('近岸政区：') && t.includes('会稽郡')),
    `Expected Shanghai in Qin (zh) to show coastal_unaccreted + nearest shore 会稽郡, got ${JSON.stringify(shZh.slice(0, 4))}`
  );
  assert(
    shZh.some((t) => t.includes('西汉') && t.includes('古海岸线外 / 滨海') && t.includes('扬州') && t.includes('会稽郡')),
    `Expected Shanghai in Western Han (zh) to show coastal_unaccreted + nearest shore 扬州·会稽郡, got ${JSON.stringify(shZh.slice(0, 4))}`
  );
  const shEn = getTimelineHtml(121.47, 31.23, '上海', 'en');
  assert(
    shEn.some((t) => t.includes('(Beyond ancient shoreline / Coastal)') && t.includes('Nearest shore:')),
    `Expected Shanghai in Qin/Han (en) to show coastal_unaccreted + Nearest shore, got ${JSON.stringify(shEn.slice(0, 4))}`
  );
  const dyZh = getTimelineHtml(118.67, 37.43, '东营', 'zh');
  assert(
    dyZh.some((t) => t.includes('西汉') && t.includes('古海岸线外 / 滨海')),
    `Expected Dongying in Western Han to show coastal_unaccreted, got ${JSON.stringify(dyZh.slice(0, 4))}`
  );
  const hhZh = getTimelineHtml(127.49, 50.25, '黑河', 'zh');
  assert(
    hhZh.some((t) => t.includes('西汉') && t.includes('域外 / 未设郡县') && !t.includes('古海岸线外')),
    `Expected inland Heihe in Western Han NOT to trigger coastal_unaccreted, got ${JSON.stringify(hhZh.slice(0, 4))}`
  );
  const fsZh = getTimelineHtml(124.85, 41.72, '抚顺', 'zh');
  assert(
    fsZh.some((t) => t.includes('唐') && t.includes('域外 / 未设郡县') && !t.includes('古海岸线外')),
    `Expected inland Fushun in Tang NOT to trigger coastal_unaccreted, got ${JSON.stringify(fsZh.slice(0, 4))}`
  );
  const twZh = getTimelineHtml(121.56, 25.03, '台北', 'zh');
  assert(
    !twZh.some((t) => t.includes('古海岸线外')),
    `Expected Taiwan NOT to trigger coastal_unaccreted, got ${JSON.stringify(twZh.slice(0, 4))}`
  );
  ctrl.locale = prevLocaleGen;
  ctrl._id = prevIdForGen;
  sandbox.document = prevDoc;

  // 23b. Verify ROC & PRC modern settlement coverage, zero compound/duplicate city names, and traced Tier-2 city visibility
  const rocDyn = dynasties.find((d) => d.key === 'roc');
  const prcDyn = dynasties.find((d) => d.key === 'prc');
  assert(
    rocDyn && rocDyn.settlements.length >= 180 && prcDyn && prcDyn.settlements.length >= 185,
    `Expected ROC (>=180) and PRC (>=185) to include deduplicated modern cities, got ROC=${rocDyn && rocDyn.settlements.length}, PRC=${prcDyn && prcDyn.settlements.length}`
  );
  // 23b-roc. Guard against post-1949 anachronisms, missing Taiwan retrocession appear=1945, and lost historical ROC names
  {
    const cc = rocDyn.settlements.find((s) => s.ancient === '长春');
    assert(
      cc && Array.isArray(cc.eraNames) && cc.eraNames.some((en) => en.from === 1932 && en.until === 1945 && en.zh === '新京'),
      `ROC must include 长春 with eraNames mapping 1932–1945 to 新京, got ${JSON.stringify(cc)}`
    );
    for (const [anc, mod] of [
      ['归绥', '呼和浩特'],
      ['安东', '丹东'],
      ['康定', '甘孜'],
    ]) {
      const hit = rocDyn.settlements.find((s) => s.ancient === anc && s.modern === mod);
      assert(hit, `ROC must use historical name ${anc} (modern=${mod})`);
    }
    for (const twCity of ['台北', '台南', '高雄', '台中', '新竹', '基隆', '嘉义', '花莲', '台东']) {
      const hit = rocDyn.settlements.find((s) => s.ancient === twCity);
      assert(hit && hit.appear === 1945, `ROC Taiwan city ${twCity} must set appear=1945, got ${JSON.stringify(hit)}`);
    }
    for (const prcOnly of ['三沙', '大庆', '攀枝花', '克拉玛依', '鄂尔多斯', '张家界', '东营', '西双版纳']) {
      assert(
        !rocDyn.settlements.some((s) => s.ancient === prcOnly),
        `ROC must not contain post-1949 city name "${prcOnly}"`
      );
    }
  }
  for (const modCity of ['淮安', '温州', '嘉兴', '金华', '衢州', '丽水', '亳州', '阜阳', '连云港', '南通', '盐城', '无锡', '宜宾', '乐山', '泸州', '达州', '抚州', '宜春', '莆田', '随州', '邵阳', '郴州', '韶关', '肇庆', '梧州', '崇左', '三亚', '平凉', '庆阳', '保山', '山南', '阿里', '潍坊', '黄山', '南充', '西昌', '马鞍山', '运城', '绵阳', '酒泉', '抚顺', '牡丹江', '济宁', '怀化', '北海', '锡林郭勒', '忻州', '吴忠', '通化', '湛江', '茂名', '红河', '张家口', '葫芦岛', '日喀则', '江门', '赤峰', '定西', '海东', '淮南', '驻马店', '南平', '宝鸡', '周口', '烟台', '龙岩', '三明']) {
    assert(
      prcDyn.settlements.some((s) => s.modern === modCity && s.ancient === modCity) &&
        rocDyn.settlements.some((s) => s.modern === modCity),
      `Expected clean city "${modCity}" to be present on both ROC and PRC maps`
    );
  }
  const bannedUnseparated = new Set([
    '南平建瓯', '南阳邓州', '周口淮阳', '呼和浩特托克托', '宝鸡凤翔', '张家口蔚县',
    '抚顺新宾', '济宁曲阜', '牡丹江海林', '石家庄平山', '绵阳三台', '葫芦岛兴城',
    '运城夏县', '运城永济', '邢台平乡', '邯郸临漳', '郑州荥阳', '酒泉瓜州',
    '青岛平度东南', '青岛黄岛', '马鞍山当涂',
  ]);
  for (const d of dynasties) {
    for (const s of d.settlements || []) {
      assert(
        !bannedUnseparated.has(s.modern) && !bannedUnseparated.has(s.ancient),
        `Dynasty ${d.key} settlement "${s.ancient}" (modern="${s.modern}") must not use unseparated city+county compound name`
      );
    }
  }
  for (const modDyn of [rocDyn, prcDyn]) {
    const seenAnc = new Set();
    const seenMod = new Set();
    for (const s of modDyn.settlements) {
      assert(
        !s.ancient.includes('·') && !s.modern.includes('·'),
        `${modDyn.key} settlement "${s.ancient}" (modern="${s.modern}") must use a clean single city name without "·" compound`
      );
      assert(
        !seenAnc.has(s.ancient) && !seenMod.has(s.modern),
        `${modDyn.key} must not contain duplicate city "${s.ancient}" / "${s.modern}"`
      );
      seenAnc.add(s.ancient);
      seenMod.add(s.modern);
    }
  }
  assert(
    styleCss.includes('.settlement-node.is-tier2.is-trace-city') &&
      appCode.includes("node.classList.toggle('is-trace-city', isTraced)"),
    'style.css and app.js must keep traced Tier-2 cities visible (.is-trace-city)'
  );
  ctrl.dynastyIdx = 17;
  ctrl.year = 2026;
  const wfHits = ctrl._queryQuickSearch('潍坊');
  assert(
    wfHits.length > 0 && wfHits[0].kind === 'city' && wfHits[0].dynasty.key === 'prc',
    `Expected searching "潍坊" in PRC era to rank PRC city entry first, got ${JSON.stringify(wfHits[0] && { kind: wfHits[0].kind, dyn: wfHits[0].dynasty && wfHits[0].dynasty.key, title: wfHits[0].titleZh })}`
  );

  // 23c. Verify deduplicated modern province boundary paths & PRC boundary styling
  if (!FAST_MODE) {
    const provBounds = ctrl._buildProvinceBoundaryPaths();
    assert(
      provBounds &&
        typeof provBounds.interior === 'string' &&
        provBounds.interior.length > 6000 &&
        provBounds.interior.length < 75000 &&
        typeof provBounds.outer === 'string' &&
        provBounds.outer.length > 6000 &&
        provBounds.outer.length < 75000 &&
        provBounds.combined === `${provBounds.interior}${provBounds.outer}` &&
        Array.isArray(provBounds.tiles) &&
        provBounds.tiles.length >= 4 &&
        provBounds.tiles.length <= 12,
      `Expected _buildProvinceBoundaryPaths to return topology-simplified tiled interior/outer SVG paths, got interior=${provBounds && provBounds.interior && provBounds.interior.length} outer=${provBounds && provBounds.outer && provBounds.outer.length} tiles=${provBounds && provBounds.tiles && provBounds.tiles.length}`
    );
    assert.strictEqual(
      ctrl._buildProvinceBoundaryPaths(),
      provBounds,
      '_buildProvinceBoundaryPaths must return cached boundary object on subsequent calls'
    );
  }
  assert(
    styleCss.includes('.province-boundary-casing') &&
      styleCss.includes('.province-boundary-interior') &&
      styleCss.includes('.province-boundary-outer') &&
      styleCss.includes('#atlas-svg[data-dynasty="prc"] .province-boundary-interior') &&
      styleCss.includes('#atlas-svg[data-dynasty="prc"] .province-boundary-outer') &&
      styleCss.includes('#grp-provinces.is-hidden .province-boundary-interior') &&
      appCode.includes('this.svg.dataset.dynasty = dynasty.key'),
    'style.css and app.js must style cased modern province boundaries across historical and PRC eras and hide them when #grp-provinces.is-hidden is active'
  );

  // 23d. Verify hovering in regions without secondary prefectures (e.g. Western Sichuan / 剑南道 in Tang) does not highlight the entire polity, non-PRC eras do not hover-highlight modern provinces, and canonical place registry unifies openGenealogyAt & _inspectCoord
  assert(
    !/\.polity-shape:hover\b/.test(styleCss) &&
      !/^\.province-shape:not\(\.maritime-dash\):hover\b/m.test(styleCss) &&
      styleCss.includes('#atlas-svg[data-dynasty="prc"] .province-shape:not(.maritime-dash):hover') &&
      styleCss.includes('#grp-polities.has-polity-focus .polity-shape.is-focused') &&
      appCode.includes('this.lastRenderedSnap.regions.find') &&
      appCode.includes('_getCanonicalPlaces()') &&
      appCode.includes('_resolveEraPlaceAt('),
    'style.css and app.js must scope province hover to PRC only, prevent whole-polity hover highlight, resolve macro-regions in inspectPointTooltip, and unify spatial resolution via _getCanonicalPlaces and _resolveEraPlaceAt'
  );
  const canonPlaces = ctrl._getCanonicalPlaces();
  assert(
    Array.isArray(canonPlaces) && canonPlaces.length >= 220 && ctrl._getCanonicalPlaces() === canonPlaces,
    `Expected cached _getCanonicalPlaces() to return >=220 canonical places, got ${canonPlaces && canonPlaces.length}`
  );

  // 23e. Verify autoplay aria-pressed state, timeline band button accessibility, SEO directory locale sync, and quick search cleanup
  assert(
    indexHtml.includes('aria-pressed="false"') &&
      indexHtml.includes('id="seo-atlas-directory" class="sr-only-seo" aria-hidden="true"') &&
      styleCss.includes('pointer-events: none !important;') &&
      appCode.includes('_updateAutoplayUi()') &&
      appCode.includes('_syncSeoDirectoryLocale()') &&
      appCode.includes('_clearQuickSearchInput()') &&
      appCode.includes("cell.setAttribute('role', 'button')"),
    'index.html, style.css, and app.js must include autoplay aria-pressed state, accessible timeline band buttons, SEO directory locale sync, and quick search cleanup'
  );
  const mockSeoNav = {
    innerHTML: '<h2>江山时序</h2>',
    dataset: {},
    setAttribute(k, v) {
      this[k] = v;
    },
  };
  const mockSearchInp = {
    value: "Chang'an",
    blurred: false,
    blur() {
      this.blurred = true;
    },
  };
  const origId23e = ctrl._id;
  ctrl._id = (id) => {
    if (id === 'seo-atlas-directory') return mockSeoNav;
    if (id === 'inp-map-search') return mockSearchInp;
    return origId23e ? origId23e.call(ctrl, id) : null;
  };
  ctrl.locale = 'en';
  ctrl._syncSeoDirectoryLocale();
  assert(
    mockSeoNav.dataset.locale === 'en' &&
      mockSeoNav.innerHTML.includes('Warring States Historical Map') &&
      mockSeoNav.innerHTML.includes("People's Republic of China Historical Map") &&
      !/[\u4e00-\u9fff]/.test(mockSeoNav.innerHTML) &&
      !mockSeoNav.innerHTML.includes('undefined'),
    'In English mode, _syncSeoDirectoryLocale() must translate all 18 dynasty entries with zero remaining CJK characters or undefined strings'
  );
  ctrl.locale = 'zh';
  ctrl._syncSeoDirectoryLocale();
  assert.strictEqual(mockSeoNav.innerHTML, '<h2>江山时序</h2>', '_syncSeoDirectoryLocale() must restore Chinese HTML when switching back to zh');

  // Cold-boot regression (#410): _syncSeoDirectoryLocale before lore_detail.js loads must not emit "undefined",
  // and _ensureLoreDetail() must automatically re-hydrate all 20 pass descriptions once loaded.
  {
    const passes = ctrl.constructor.STRATEGIC_PASSES;
    const savedSentinel = sandbox.window.ATLAS_LORE_DETAIL_LOADED;
    const savedLandmarks = sandbox.window.ATLAS_LORE_DATA.PLACE_LANDMARK_EVENTS;
    const savedLoaded = ctrl._loreDetailLoaded;
    const savedPromise = ctrl._loreDetailPromise;
    const savedLoadOnce = ctrl._loadScriptOnce;
    const savedChokes = passes.map((p) => p.chokepointEn);
    try {
      sandbox.window.ATLAS_LORE_DETAIL_LOADED = false;
      delete sandbox.window.ATLAS_LORE_DATA.PLACE_LANDMARK_EVENTS;
      ctrl._loreDetailLoaded = false;
      ctrl._loreDetailPromise = null;
      passes.forEach((p) => {
        delete p.chokepointEn;
      });
      ctrl.locale = 'en';
      ctrl._syncSeoDirectoryLocale();
      assert(
        mockSeoNav.dataset.locale === 'en' &&
          mockSeoNav.dataset.enDetail === '0' &&
          !mockSeoNav.innerHTML.includes('undefined'),
        'Before lore_detail.js loads, English SEO directory must render without literal "undefined" and mark enDetail=0'
      );
      ctrl._loadScriptOnce = () => ({
        then(cb) {
          sandbox.window.ATLAS_LORE_DATA.PLACE_LANDMARK_EVENTS = savedLandmarks;
          passes.forEach((p, idx) => {
            p.chokepointEn = savedChokes[idx];
          });
          sandbox.window.ATLAS_LORE_DETAIL_LOADED = true;
          return Promise.resolve(cb());
        },
      });
      ctrl._ensureLoreDetail();
      assert(
        mockSeoNav.dataset.enDetail === '1' &&
          !mockSeoNav.innerHTML.includes('undefined') &&
          mockSeoNav.innerHTML.includes(savedChokes[0]) &&
          mockSeoNav.innerHTML.includes(savedChokes[savedChokes.length - 1]),
        'Resolving _ensureLoreDetail() in English mode must re-sync #seo-atlas-directory with all 20 chokepointEn descriptions'
      );
    } finally {
      passes.forEach((p, idx) => {
        p.chokepointEn = savedChokes[idx];
      });
      sandbox.window.ATLAS_LORE_DETAIL_LOADED = savedSentinel;
      sandbox.window.ATLAS_LORE_DATA.PLACE_LANDMARK_EVENTS = savedLandmarks;
      ctrl._loreDetailLoaded = savedLoaded;
      ctrl._loreDetailPromise = savedPromise;
      ctrl._loadScriptOnce = savedLoadOnce;
      ctrl.locale = 'zh';
      ctrl._syncSeoDirectoryLocale();
    }
  }
  ctrl._clearQuickSearchInput();
  assert.strictEqual(mockSearchInp.value, '', '_clearQuickSearchInput() must clear #inp-map-search value');
  ctrl._id = origId23e;

  // 23f. Verify Dali (大理, 937–1253 CE), Nanzhao (南诏, 649–936 CE), and unified Tubo (吐蕃, 618–847 CE) vs fragmented Tibetan polities (吐蕃诸部, 848–1246 CE)
  if (!FAST_MODE) {
  const daliSnapKeys = [
    's_wudai_c0',
    's_wudai_c',
    's_wudai_c2',
    's_wudai_d',
    's_wudai_e',
    's_wudai_e1',
    's_wudai_e2',
    's_beisong_a0',
    's_beisong_a',
    's_beisong_a2',
    's_beisong_a3',
    's_beisong_a4',
    's_beisong_a5',
    's_beisong_b0',
    's_beisong_b',
    's_beisong_b1',
    's_beisong_b2',
    's_beisong_c',
    's_beisong_d',
    's_nansong_1127',
    's_nansong_1130',
    's_nansong_1134',
    's_nansong_a0',
    's_nansong_a',
    's_nansong_b0',
    's_nansong_c',
    's_nansong_d',
    's_nansong_e0',
    's_nansong_e',
  ];
  for (const sk of daliSnapKeys) {
    const daliPol = (snapshots[sk].polities || []).find((p) => p.title === '大理');
    assert(
      daliPol && daliPol.role === 'rival' && daliPol.tint === '#7a5c91',
      `${sk} must model 大理 as role="rival" with tint="#7a5c91"`
    );
    assert(
      pointInShape(100.271, 25.611, daliPol.shape),
      `${sk}: 大理 polygon must contain Dali capital ([100.271, 25.611])`
    );
  }
  for (const dk of ['wudai', 'beisong', 'nansong']) {
    const dynObj = dynasties.find((d) => d.key === dk);
    const daliSet = (dynObj.settlements || []).find((s) => s.ancient === '大理');
    assert(
      daliSet && (!daliSet.tier || daliSet.tier === 1),
      `${dk} must define 大理 capital as a Tier-1 settlement visible at default zoom`
    );
  }
  const tangSnapKeys = Object.keys(snapshots).filter((k) => k.startsWith('s_tang'));
  assert(tangSnapKeys.length === 32, `Expected 32 s_tang* snapshots, found ${tangSnapKeys.length}`);
  // Issue #267. Tang northeast: 平壤 is 安东's seat until 676, never 新罗's before 702;
  // 震国 (698–713) is renamed 渤海 only from 713; 安西 / 北庭 hold oases, not the desert, in 764–790;
  // the Four Garrisons fall to 吐蕃 in 670–679 and 686–692, when 安西 falls back to 西州.
  {
    const pol = (sk, title) => (snapshots[sk].polities || []).find((p) => p.title === title);
    const pyongyang = [125.75, 39.02];
    const dunhua = [128.2, 43.37];
    assert(pointInShape(...pyongyang, pol('s_tang_a4', '安东都护府').shape), 's_tang_a4: 平壤 must be inside 安东都护府');
    assert(pointInShape(...pyongyang, pol('s_tang_a4b', '安东都护府').shape), 's_tang_a4b: 平壤 must be inside 安东都护府');
    for (const sk of ['s_tang_a4', 's_tang_a4b', 's_tang_a6', 's_tang_a', 's_tang_a7', 's_tang_wz0', 's_tang_wz1', 's_tang_wz1b']) {
      assert(!pointInShape(...pyongyang, pol(sk, '新罗').shape), `${sk}: 平壤 must not be inside 新罗`);
    }
    for (const sk of ['s_tang_a6', 's_tang_a', 's_tang_a7', 's_tang_wz0', 's_tang_wz1', 's_tang_wz1b']) {
      assert(!pointInShape(...pyongyang, pol(sk, '安东都护府').shape), `${sk}: 安东都护府 must have left 平壤 (676)`);
    }
    for (const sk of ['s_tang_wz1b', 's_tang_wz2', 's_tang_a5z']) {
      const zhen = pol(sk, '震国');
      assert(zhen && !pol(sk, '渤海') && pointInShape(...dunhua, zhen.shape), `${sk}: 敦化 must be inside 震国, not 渤海`);
    }
    assert(!pointInShape(...dunhua, pol('s_tang_wz1b', '安东都护府').shape), 's_tang_wz1b: 敦化 must not be inside 安东都护府');
    assert(pol('s_tang_a5', '渤海') && !pol('s_tang_a5', '震国'), 's_tang_a5 (713–755) must show 渤海');
    const kucha = [82.96, 41.72];
    const xizhou = [89.18, 42.95];
    for (const sk of ['s_tang_a4', 's_tang_a', 's_tang_wz1']) {
      assert(pointInShape(...kucha, pol(sk, '安西都护府').shape), `${sk}: 龟兹 must be inside 安西都护府`);
    }
    for (const [sk, title] of [['s_tang_a4b', '安西都护府'], ['s_tang_a6', '安西都护府'], ['s_tang_a7', '安西都护府'], ['s_tang_wz0', '安西都护府']]) {
      const lostAnxi = pol(sk, title);
      assert(lostAnxi && pointInShape(...xizhou, lostAnxi.shape), `${sk}: 西州 must be inside ${title}`);
      assert(pointInShape(88.17, 39.02, lostAnxi.shape), `${sk}: 石城镇 (under 沙州 from 675) must stay inside ${title}`);
      assert(!pointInShape(...kucha, lostAnxi.shape), `${sk}: 龟兹 must not be inside 安西都护府 (lost to 吐蕃)`);
      for (const pt of [kucha, [79.93, 37.11], [75.99, 39.47], [86.57, 42.06]]) {
        assert(pointInShape(...pt, pol(sk, '吐蕃').shape), `${sk}: ${pt} (a Four Garrisons town) must be inside 吐蕃`);
      }
    }
    const anxi = pol('s_tang_b1', '安西都护府').shape;
    const beiting = pol('s_tang_b1', '北庭都护府').shape;
    for (const [name, pt] of [['龟兹', [82.96, 41.72]], ['于阗', [79.93, 37.11]], ['疏勒', [75.99, 39.47]], ['西州', [89.18, 42.95]]]) {
      assert(pointInShape(...pt, anxi), `s_tang_b1: ${name} must be inside 安西都护府`);
    }
    assert(pointInShape(89.18, 44.0, beiting), 's_tang_b1: 北庭 must be inside 北庭都护府');
    assert(!pointInShape(81.3, 43.9, beiting), 's_tang_b1: 伊犁 (lost to the Karluks in 766) must not be inside 北庭都护府');
    assert(pointInShape(79.4, 35.6, pol('s_tang_b1', '吐蕃').shape), 's_tang_b1: the Kunlun strip must belong to 吐蕃');
  }
  // Southwest frontier 25–1644: 蜀 / 宋 stop at the 岷山–大渡河 line (雅州 inside, 康定 outside),
  // 建昌 (西昌) belongs to 大长和 / 大理, and 腾冲 is inside 大理, 元 and 明.
  {
    const ownerAt = (sk, pt) => {
      const p = (snapshots[sk].polities || []).find((q) => q.role && pointInShape(...pt, q.shape));
      return p ? p.title : null;
    };
    const YAAN = [103.0, 29.98], KANGDING = [101.96, 30.05], XICHANG = [102.26, 27.9], TENGCHONG = [98.49, 25.02];
    for (const [sk, shu, dali] of [['s_wudai_c', '后蜀', '大理'], ['s_beisong_a0', '后蜀', '大理'], ['s_beisong_b0', '宋', '大理'], ['s_nansong_a', '南宋', '大理']]) {
      assert.strictEqual(ownerAt(sk, YAAN), shu, `${sk}: 雅州 (雅安) must belong to ${shu}`);
      const k = ownerAt(sk, KANGDING);
      assert(k && k !== shu, `${sk}: 康定 (west of the 大渡河) must belong to the Tibetan side, got ${k}`);
      assert.strictEqual(ownerAt(sk, XICHANG), dali, `${sk}: 建昌 (西昌) must belong to ${dali}`);
      assert.strictEqual(ownerAt(sk, TENGCHONG), dali, `${sk}: 腾冲 must belong to ${dali}`);
    }
    // 唐 621–738: no 南诏 yet (六诏 + 唐 羁縻 in 滇东); 南诏 from 738.
    for (const sk of ['s_tang_a0', 's_tang_a', 's_tang_wz1', 's_tang_a5y', 's_tang_726']) {
      assert(!(snapshots[sk].polities || []).some((p) => p.title === '南诏'), `${sk}: 南诏 must not exist before 738`);
      assert.strictEqual(ownerAt(sk, [100.23, 25.6]), '六诏', `${sk}: 洱海 must belong to 六诏 before 738`);
      assert(['唐', '武周'].includes(ownerAt(sk, [102.71, 25.04])), `${sk}: 昆州 (昆明) must belong to 唐 / 武周 before 738`);
    }
    assert.strictEqual(ownerAt('s_tang_a5', [100.23, 25.6]), '南诏', 's_tang_a5 (738–755): 大理 must belong to 南诏');
    // 唐 764–907: 南诏 stops at the 南盘江 (贵阳 / 安顺 are 唐); 雅州 stays 唐 / 西川; 嶲州 follows
    // 吐蕃 (764–790) → 唐 (790–880) → 南诏 (880–907).
    for (const sk of ['s_tang_b1', 's_tang_b2', 's_tang_b', 's_tang_c', 's_tang_d1']) {
      for (const pt of [[106.71, 26.58], [105.95, 26.25]]) assert.strictEqual(ownerAt(sk, pt), '唐', `${sk}: ${pt} (黔中) must belong to 唐, not 南诏`);
      assert.strictEqual(ownerAt(sk, [103.0, 29.98]), '唐', `${sk}: 雅州 (雅安) must belong to 唐`);
    }
    assert.strictEqual(ownerAt('s_tang_d2', [103.0, 29.98]), '西川（王建）', 's_tang_d2: 雅州 must belong to 西川（王建）');
    for (const [sk, who] of [['s_tang_b1', '吐蕃'], ['s_tang_b2', '唐'], ['s_tang_b', '唐'], ['s_tang_c', '唐'], ['s_tang_d1', '南诏'], ['s_tang_d2', '南诏']]) {
      assert.strictEqual(ownerAt(sk, [102.26, 27.9]), who, `${sk}: 嶲州 (西昌) must belong to ${who}`);
    }
    // 1351–1388: northern 越南 is 大越 / 安南, not blank.
    for (const sk of ['s_yuan_1351', 's_yuan_b', 's_yuan_c', 's_ming_0a', 's_ming_0c', 's_ming_0d']) {
      assert(ownerAt(sk, [104.5, 22.1]) || (snapshots[sk].polities || []).some((q) => q.role === 'neighbor' && pointInShape(104.5, 22.1, q.shape)), `${sk}: 104.5,22.1 must not be blank`);
    }
    // 东汉–隋: 叶榆 (大理) and 不韦 (保山) are Han counties; 永昌郡 (69 CE) adds 腾冲 for 73–347;
    // 隋 keeps 昆明 (南宁州) in 589–614.
    const DALI = [100.23, 25.6], BAOSHAN = [99.16, 25.11], KUNMING = [102.71, 25.04];
    for (const [sk, main] of [['s_donghan_b2', '东汉'], ['s_donghan', '东汉'], ['s_sanguo', '蜀汉'], ['s_dongjin_a', '成汉'], ['s_dongjin_b', '东晋'], ['s_nanbei_c', '梁'], ['s_sui_a', '隋'], ['s_sui', '隋']]) {
      assert.strictEqual(ownerAt(sk, DALI), main, `${sk}: 叶榆 (大理) must belong to ${main}`);
      assert.strictEqual(ownerAt(sk, BAOSHAN), main, `${sk}: 不韦 (保山) must belong to ${main}`);
    }
    for (const [sk, main] of [['s_donghan', '东汉'], ['s_sanguo', '蜀汉'], ['s_dongjin_a', '成汉']]) {
      assert.strictEqual(ownerAt(sk, TENGCHONG), main, `${sk}: 腾冲 (永昌郡) must belong to ${main}`);
    }
    for (const sk of ['s_sui', 's_sui_c']) assert.strictEqual(ownerAt(sk, KUNMING), '隋', `${sk}: 昆明 must belong to 隋, not 泰人诸邦`);
    // No hole between 益州 / 蜀 and 交州 south of 蒙自 and 文山 (兴古郡), 189–413.
    for (const sk of ['s_donghan_d2', 's_sanguo', 's_sanguo_c', 's_dongjin_a', 's_dongjin_b', 's_dongjin_d']) {
      for (const pt of [[104.3, 22.75], [103.3, 22.3], [104.62, 24.5]]) assert(ownerAt(sk, pt), `${sk}: ${pt} must not be a hole between 益州 and 交州`);
    }
    for (const [sk, main] of [['s_yuan', '元'], ['s_ming_a0', '明'], ['s_ming_b', '明']]) {
      assert.strictEqual(ownerAt(sk, TENGCHONG), main, `${sk}: 腾冲 must belong to ${main}`);
    }
  }
  const unifiedTuboSnapKeys = tangSnapKeys.filter((k) => k !== 's_tang_c' && k !== 's_tang_d1' && k !== 's_tang_d2');
  for (const sk of unifiedTuboSnapKeys) {
    const tuboPol = (snapshots[sk].polities || []).find((p) => p.title === '吐蕃');
    assert(
      tuboPol && tuboPol.role === 'rival' && tuboPol.tint === '#a8583b',
      `${sk} must model unified 吐蕃 (618–847 CE) as role="rival" with tint="#a8583b"`
    );
    assert(
      pointInShape(91.111, 29.651, tuboPol.shape),
      `${sk}: 吐蕃 polygon must contain Luoxie/Lhasa capital ([91.111, 29.651])`
    );
  }
  const fragmentedTuboSnapKeys = [
    's_tang_c',
    's_tang_d1',
    's_tang_d2',
    's_wudai_a',
    's_wudai_b1',
    's_wudai_b',
    's_wudai_b2',
    ...daliSnapKeys.filter((k) => k !== 's_nansong_e'),
  ];
  for (const sk of fragmentedTuboSnapKeys) {
    const fragPol = (snapshots[sk].polities || []).find((p) => p.title === '吐蕃诸部');
    assert(
      fragPol && fragPol.role === 'neighbor' && !fragPol.tint,
      `${sk} must model post-847 fragmented Tibet as uncolored 吐蕃诸部 (role="neighbor", tint=null)`
    );
  }
  // 南诏 exists from 738 (before that: 六诏 plus 唐 羁縻 in 滇东; 618–621 爨 · 六诏).
  const preNanzhao = new Set(['s_tang_0', 's_tang_0b', 's_tang_a0', 's_tang_a1', 's_tang_a1b', 's_tang_a2', 's_tang_a2b', 's_tang_a3', 's_tang_a3b', 's_tang_a4', 's_tang_a4b',
    's_tang_a6', 's_tang_a', 's_tang_a7', 's_tang_wz0', 's_tang_wz1', 's_tang_wz1b', 's_tang_wz2', 's_tang_a5z', 's_tang_a5y', 's_tang_726']);
  const nzSnapKeys = tangSnapKeys.filter((k) => !preNanzhao.has(k));
  assert.strictEqual(nzSnapKeys.length, tangSnapKeys.length - preNanzhao.size, 'every pre-738 Tang snapshot key must exist');
  for (const sk of nzSnapKeys) {
    const nzPol = (snapshots[sk].polities || []).find((p) => p.title === '南诏');
    assert(
      nzPol && nzPol.role === 'rival' && nzPol.tint === '#7a5c91',
      `${sk} must model 南诏 as role="rival" with tint="#7a5c91"`
    );
    assert(
      pointInShape(100.161, 25.691, nzPol.shape),
      `${sk}: 南诏 polygon must contain Taihecheng/Dali capital ([100.161, 25.691])`
    );
    assert(
      pointInShape(102.68, 24.82, nzPol.shape),
      `${sk}: 南诏 polygon must contain Dianchi/Kunming ([102.68, 24.82])`
    );
  }
  const dchSnapKeys = ['s_wudai_a', 's_wudai_b1', 's_wudai_b', 's_wudai_b2'];
  for (const sk of dchSnapKeys) {
    const dchPol = (snapshots[sk].polities || []).find((p) => p.title === '大长和');
    assert(
      dchPol && dchPol.role === 'rival' && dchPol.tint === '#7a5c91',
      `${sk} must model post-902 Yunnan regime as 大长和 (role="rival", tint="#7a5c91")`
    );
    assert(
      pointInShape(100.161, 25.691, dchPol.shape),
      `${sk}: 大长和 polygon must contain Taihecheng/Dali capital ([100.161, 25.691])`
    );
    assert(
      pointInShape(102.68, 24.82, dchPol.shape),
      `${sk}: 大长和 polygon must contain Dianchi/Kunming ([102.68, 24.82])`
    );
  }
  // Verify Wudai (907-960 CE) territorial invariants against Old History of the Five Dynasties (《旧五代史》):
  // 1) Yang Wu (吴) holds Yangzhou ([119.42, 32.39]) and Shouzhou ([116.78, 32.58]) north to the Huai River in 907-936
  for (const sk of ['s_wudai_a', 's_wudai_b1', 's_wudai_b', 's_wudai_b2', 's_wudai_c0']) {
    const wuPol = (snapshots[sk].polities || []).find((p) => p.title === '吴');
    assert(
      wuPol && pointInShape(119.42, 32.39, wuPol.shape) && pointInShape(116.78, 32.58, wuPol.shape),
      `${sk}: 吴 polygon must contain Yangzhou ([119.42, 32.39]) and Shouzhou ([116.78, 32.58]) up to the Huai River`
    );
  }
  // 2) Sixteen Prefectures of Yanyun (Yingzhou [116.09, 38.44], Mozhou [116.10, 38.71], Shuozhou [112.43, 39.32]) in Khitan/Liao (936-958),
  //    then Yingzhou, Mozhou, Yizhou ([115.49, 39.35]), and Waqiao Pass ([116.08, 39.00]) recovered by Later Zhou in 959 (s_wudai_e2)
  for (const sk of ['s_wudai_c0', 's_wudai_c', 's_wudai_c2', 's_wudai_d', 's_wudai_e', 's_wudai_e1']) {
    const liaoPol = (snapshots[sk].polities || []).find((p) => p.title === '契丹' || p.title === '辽');
    assert(
      liaoPol &&
        pointInShape(116.09, 38.44, liaoPol.shape) &&
        pointInShape(116.1, 38.71, liaoPol.shape) &&
        pointInShape(112.43, 39.32, liaoPol.shape),
      `${sk}: ${liaoPol ? liaoPol.title : '契丹/辽'} must contain Yanyun prefectures Yingzhou, Mozhou, and Shuozhou`
    );
  }
  {
    const zhouE2 = (snapshots.s_wudai_e2.polities || []).find((p) => p.title === '后周');
    const liaoE2 = (snapshots.s_wudai_e2.polities || []).find((p) => p.title === '辽');
    assert(
      zhouE2 &&
        pointInShape(116.09, 38.44, zhouE2.shape) &&
        pointInShape(116.1, 38.71, zhouE2.shape) &&
        pointInShape(115.49, 39.35, zhouE2.shape) &&
        pointInShape(116.08, 39.0, zhouE2.shape) &&
        liaoE2 &&
        pointInShape(116.4, 39.9, liaoE2.shape),
      's_wudai_e2 (959 CE): 后周 must contain recovered Yingzhou, Mozhou, Yizhou, and Waqiao Pass while Youzhou remains in 辽'
    );
  }
  // 3) Datong Basin (Yunzhou [113.30, 40.08], Yingzhou [113.19, 39.55], Huanzhou [112.43, 39.57], Shuozhou [112.43, 39.32]) in Liao,
  //    while Daizhou ([112.95, 39.06]) and Taiyuan ([112.55, 37.87]) belong to Northern Han (北汉) in 951-960
  for (const sk of ['s_wudai_e', 's_wudai_e1', 's_wudai_e2']) {
    const liaoPol = (snapshots[sk].polities || []).find((p) => p.title === '辽');
    const bhPol = (snapshots[sk].polities || []).find((p) => p.title === '北汉');
    assert(
      liaoPol &&
        pointInShape(113.3, 40.08, liaoPol.shape) &&
        pointInShape(113.19, 39.55, liaoPol.shape) &&
        pointInShape(112.43, 39.57, liaoPol.shape) &&
        pointInShape(112.43, 39.32, liaoPol.shape) &&
        bhPol &&
        pointInShape(112.95, 39.06, bhPol.shape) &&
        pointInShape(112.55, 37.87, bhPol.shape),
      `${sk}: 辽 must hold Yun, Ying, Huan, Shuo north of Yanmen Pass while 北汉 holds Daizhou and Taiyuan`
    );
  }
  // 4) Fuzhou ([119.30, 26.08]) in Wuyue (吴越) vs Jianzhou ([118.32, 27.02]) in Southern Tang (南唐) after Fall of Min (945-960)
  for (const sk of ['s_wudai_c2', 's_wudai_d', 's_wudai_e', 's_wudai_e1', 's_wudai_e2']) {
    const wyPol = (snapshots[sk].polities || []).find((p) => p.title === '吴越');
    const ntPol = (snapshots[sk].polities || []).find((p) => p.title === '南唐');
    assert(
      wyPol &&
        pointInShape(119.3, 26.08, wyPol.shape) &&
        ntPol &&
        pointInShape(118.32, 27.02, ntPol.shape),
      `${sk}: 吴越 must contain Fuzhou ([119.30, 26.08]) while 南唐 contains Jianzhou ([118.32, 27.02])`
    );
  }
  const tangDynObj = dynasties.find((d) => d.key === 'tang');
  for (const capName of ['逻些', '太和城']) {
    const capSet = (tangDynObj.settlements || []).find((s) => s.ancient === capName);
    assert(
      capSet && (!capSet.tier || capSet.tier === 1),
      `tang must define ${capName} capital as a Tier-1 settlement visible at default zoom`
    );
  }
  function collectVertices(shape) {
    const s = new Set();
    const polys = shape.type === 'Polygon' ? [shape.coordinates] : shape.coordinates;
    for (const poly of polys) {
      for (const ring of poly) {
        for (const [x, y] of ring) s.add(`${x.toFixed(2)},${y.toFixed(2)}`);
      }
    }
    return s;
  }
  for (const sk of [...nzSnapKeys, ...dchSnapKeys, ...daliSnapKeys]) {
    const pols = snapshots[sk].polities || [];
    const swPol = pols.find((p) => p.title === '南诏' || p.title === '大长和' || p.title === '大理');
    assert(swPol && swPol.shape, `${sk} must contain 南诏, 大长和, or 大理`);
    const swVerts = collectVertices(swPol.shape);
    const otherVerts = new Set();
    for (const p of pols) {
      if (p === swPol || !p.shape) continue;
      for (const v of collectVertices(p.shape)) otherVerts.add(v);
    }
    let sharedCount = 0;
    for (const v of swVerts) {
      if (otherVerts.has(v)) sharedCount++;
    }
    assert(
      sharedCount >= 5,
      `${sk}: ${swPol.title} must share contiguous boundary vertices with adjacent polities (found ${sharedCount})`
    );
  }

  // 23g. National Map Compliance Guard (Zangnan, Aksai Chin, Taiwan, Ten-Dash Line & ROC Tibet Unification)
  assert(
    !snapshots.neighbors.some((n) => n.title === '台湾地区') &&
      !bootSnaps.neighbors.some((n) => n.title === '台湾地区'),
    'snapshots.neighbors and bootSnaps.neighbors must not list 台湾地区 as a foreign neighbor'
  );
  assert(
    /\.province-shape\.maritime-dash\s*\{[\s\S]*?stroke:\s*rgba\(/m.test(styleCss) &&
      /\.province-shape\.maritime-dash\s*\{[\s\S]*?vector-effect:\s*non-scaling-stroke;/m.test(styleCss),
    'css/style.css .province-shape.maritime-dash must reinforce Ten-Dash Line (100000_JD) with explicit non-scaling stroke'
  );
  const complianceCheckPts = [
    ['达旺', 91.86, 27.58],
    ['山南南端', 92.5, 27.15],
    ['下苏班西里', 93.8, 27.6],
    ['墨脱南端', 95.33, 28.2],
    ['下察隅', 96.5, 28.1],
    ['阿克赛钦中', 79.8, 35.1],
    ['阿克赛钦西', 78.9, 34.7],
    ['阿克赛钦北', 79.4, 35.6],
  ];
  for (const [label, cx, cy] of [...complianceCheckPts, ['台湾', 120.99, 23.98]]) {
    for (const nb of snapshots.neighbors) {
      assert(
        !pointInShape(cx, cy, nb.shape),
        `Modern neighbor "${nb.title}" must not encroach on ${label} ([${cx}, ${cy}])`
      );
    }
  }
  const foreignSouthWest = new Set([
    '英属印度',
    '印度',
    '不丹',
    '尼泊尔',
    '克什米尔、拉达克',
    '莫卧儿帝国',
    '锡克（拉合尔）',
    '阿富汗',
    '浩罕汗国',
    '德里苏丹国',
    '缅甸',
  ]);
  for (const [sk, snap] of Object.entries(snapshots)) {
    if (!snap || Array.isArray(snap) || sk === 's_prc') continue;
    assert(
      !(snap.polities || []).some((p) => p.title === '西藏（噶厦）'),
      `${sk} must unify Tibet into 中华民国(main) rather than splitting 西藏（噶厦）`
    );
    for (const [label, cx, cy] of complianceCheckPts) {
      const polHits = (snap.polities || []).filter((p) => pointInShape(cx, cy, p.shape));
      const badForeign = polHits.filter((p) => foreignSouthWest.has(p.title));
      assert(
        polHits.length > 0 && badForeign.length === 0,
        `${sk}: ${label} ([${cx}, ${cy}]) must belong to a historical Chinese/Tibetan/Western Regions polity and zero foreign neighbors, got [${polHits.map((p) => `${p.title}(${p.role})`).join(', ')}]`
      );
    }
  }

  // 23h. Verify Western Liang (西梁, 554–587 CE) at Jiangling ([112.241, 30.331])
  const xiliangSnapKeys = ['s_nanbei_d3', 's_nanbei_e', 's_nanbei_e2', 's_nanbei_f', 's_sui_a'];
  for (const sk of xiliangSnapKeys) {
    const xlPol = (snapshots[sk].polities || []).find((p) => p.title === '西梁');
    assert(
      xlPol && xlPol.role === 'rival' && pointInShape(112.241, 30.331, xlPol.shape),
      `${sk} must model 西梁 (554–587 CE) as role="rival" containing Jiangling ([112.241, 30.331])`
    );
  }
  const liang553 = (snapshots.s_nanbei_d2.polities || []).find((p) => p.title === '梁');
  assert(
    liang553 && pointInShape(112.241, 30.331, liang553.shape),
    's_nanbei_d2 (553 CE) must keep Jiangling ([112.241, 30.331]) inside 梁 (Emperor Yuan of Liang) prior to 554 CE'
  );
  const sui587 = (snapshots.s_sui_a2.polities || []).find((p) => p.title === '隋');
  assert(
    sui587 &&
      pointInShape(112.241, 30.331, sui587.shape) &&
      !(snapshots.s_sui_a2.polities || []).some((p) => p.title === '西梁'),
    's_sui_a2 (587–589 CE) must merge Jiangling ([112.241, 30.331]) into 隋 after Emperor Wen abolishes Western Liang'
  );

  // 23i. Verify Ming Hexi Corridor (Jiayuguan & Xining) and contiguous Seven Guards West of Jiayuguan (哈密卫)
  for (const sk of ['s_ming_a0', 's_ming_a', 's_ming_a2', 's_ming_b', 's_ming_c']) {
    const mingPol = (snapshots[sk].polities || []).find((p) => p.title === '明');
    assert(
      mingPol && pointInShape(98.291, 39.771, mingPol.shape) && pointInShape(101.78, 36.62, mingPol.shape),
      `${sk}: 明 polygon must contain Jiayuguan ([98.291, 39.771]) and Xining ([101.78, 36.62])`
    );
    const shanxiReg = (snapshots[sk].regions || []).find((r) => r.title === '陕西');
    assert(
      shanxiReg &&
        shanxiReg.shape.type === 'Polygon' &&
        pointInShape(98.291, 39.771, shanxiReg.shape) &&
        pointInShape(101.78, 36.62, shanxiReg.shape),
      `${sk}: 陕西 macro-region must be a single contiguous Polygon containing Jiayuguan ([98.291, 39.771]) and Xining ([101.78, 36.62])`
    );
  }
  for (const sk of ['s_ming_a', 's_ming_a2']) {
    const mingPol = (snapshots[sk].polities || []).find((p) => p.title === '明');
    const hamiPol = (snapshots[sk].polities || []).find((p) => p.title === '哈密卫');
    const mongolPol = (snapshots[sk].polities || []).find((p) => p.title === '蒙古诸部、东察合台');
    assert(
      hamiPol &&
        hamiPol.role === 'protectorate' &&
        pointInShape(93.511, 42.821, hamiPol.shape) &&
        pointInShape(93.86, 40.35, hamiPol.shape) &&
        pointInShape(94.06, 39.93, hamiPol.shape) &&
        pointInShape(95.45, 40.0, hamiPol.shape),
      `${sk}: 哈密卫 must contain Hami ([93.511, 42.821]), Yumen Pass ([93.86, 40.35]), Yangguan ([94.06, 39.93]), and Handong ([95.45, 40.0])`
    );
    const mingVertSet = new Set(
      mingPol.shape.coordinates[0][0].map((pt) => `${pt[0].toFixed(2)},${pt[1].toFixed(2)}`)
    );
    const sharedWithMing = hamiPol.shape.coordinates[0].filter((pt) =>
      mingVertSet.has(`${pt[0].toFixed(2)},${pt[1].toFixed(2)}`)
    );
    assert(
      sharedWithMing.length >= 8,
      `${sk}: 哈密卫 must share at least 8 contiguous boundary vertices with 明 at Jiayuguan, found ${sharedWithMing.length}`
    );
    assert(
      mongolPol && !pointInShape(93.511, 42.821, mongolPol.shape),
      `${sk}: 蒙古诸部、东察合台 must not overlap Hami ([93.511, 42.821])`
    );
  }

  // 23j. Verify Warring States (zhanguo) phase transitions align with -323, -316, -306, -300, -296, -286, -278 milestones
  const zgDynRef = dynasties.find((d) => d.key === 'zhanguo');
  assert.strictEqual(ctrl._resolveSnapKey(zgDynRef, -323), 's_zhanguo_a2', 'zhanguo at -323 BCE must resolve to s_zhanguo_a2');
  assert(
    snapshots.s_zhanguo_a.polities.some((p) => p.title === '蜀') &&
      snapshots.s_zhanguo_a.polities.some((p) => p.title === '巴') &&
      snapshots.s_zhanguo_a.polities.some((p) => p.title === '宋') &&
      snapshots.s_zhanguo_a2.polities.some((p) => p.title === '蜀') &&
      snapshots.s_zhanguo_a2.polities.some((p) => p.title === '巴') &&
      snapshots.s_zhanguo_a2.polities.some((p) => p.title === '宋') &&
      snapshots.s_zhanguo_a2.polities.some((p) => p.title === '越') &&
      snapshots.s_zhanguo_a2.polities.some((p) => p.title === '中山') &&
      snapshots.s_zhanguo_a2.polities.some((p) => p.title === '义渠'),
    's_zhanguo_a & s_zhanguo_a2 (-403..-317 BCE, including -323 Five-State Accord) must keep 蜀, 巴, 宋, 越, 中山, and 义渠 independent'
  );
  assert.strictEqual(ctrl._resolveSnapKey(zgDynRef, -316), 's_zhanguo_b0', 'zhanguo at -316 BCE must resolve to s_zhanguo_b0');
  assert(
    !snapshots.s_zhanguo_b0.polities.some((p) => p.title === '蜀') &&
      !snapshots.s_zhanguo_b0.polities.some((p) => p.title === '巴') &&
      snapshots.s_zhanguo_b0.polities.some((p) => p.title === '宋') &&
      snapshots.s_zhanguo_b0.polities.some((p) => p.title === '越') &&
      snapshots.s_zhanguo_b0.polities.some((p) => p.title === '中山'),
    's_zhanguo_b0 (-316..-307 BCE) must annex 巴 & 蜀 into 秦 while keeping 宋, 越, and 中山 independent'
  );
  assert.strictEqual(ctrl._resolveSnapKey(zgDynRef, -306), 's_zhanguo_b1', 'zhanguo at -306 BCE must resolve to s_zhanguo_b1');
  assert(
    !snapshots.s_zhanguo_b1.polities.some((p) => p.title === '越') &&
      snapshots.s_zhanguo_b1.polities.some((p) => p.title === '宋') &&
      snapshots.s_zhanguo_b1.polities.some((p) => p.title === '中山'),
    's_zhanguo_b1 (-306..-301 BCE) must annex 越 into 楚 while keeping 宋 and 中山 independent'
  );
  assert.strictEqual(ctrl._resolveSnapKey(zgDynRef, -296), 's_zhanguo_b2a', 'zhanguo at -296 BCE must resolve to s_zhanguo_b2a');
  assert.strictEqual(ctrl._resolveSnapKey(zgDynRef, -287), 's_zhanguo_b2a', 'zhanguo at -287 BCE must resolve to s_zhanguo_b2a');
  assert(
    !snapshots.s_zhanguo_b2a.polities.some((p) => p.title === '中山') &&
      snapshots.s_zhanguo_b2a.polities.some((p) => p.title === '宋') &&
      pointInShape(115.65, 34.42, snapshots.s_zhanguo_b2a.polities.find((p) => p.title === '宋').shape) &&
      pointInShape(112.201, 30.351, snapshots.s_zhanguo_b2a.polities.find((p) => p.title === '楚').shape),
    's_zhanguo_b2a (-296..-287 BCE) must annex 中山 into 赵 while keeping 宋 (with Shangqiu) independent and Yingdu inside 楚'
  );
  assert.strictEqual(ctrl._resolveSnapKey(zgDynRef, -286), 's_zhanguo_b2', 'zhanguo at -286 BCE must resolve to s_zhanguo_b2');
  assert(
    !snapshots.s_zhanguo_b2.polities.some((p) => p.title === '中山') &&
      !snapshots.s_zhanguo_b2.polities.some((p) => p.title === '宋') &&
      pointInShape(112.201, 30.351, snapshots.s_zhanguo_b2.polities.find((p) => p.title === '楚').shape),
    's_zhanguo_b2 (-286..-279 BCE) must annex 中山 into 赵 and partition 宋 while keeping Yingdu ([112.201, 30.351]) inside 楚 prior to -278 BCE'
  );
  }

  // 23k. Verify 100% pre-modern settlement remark coverage and curated CITY_LORE bilingual integrity
  for (const [k, v] of Object.entries(enLocale.dict || {})) {
    assert(
      !/[\u4e00-\u9fa5]/.test(String(v)),
      `English dictionary value for "${k}" contains untranslated CJK characters: "${v}"`
    );
  }
  for (const d of dynasties) {
    if (d.key === 'roc' || d.key === 'prc') continue;
    for (const s of d.settlements || []) {
      assert(
        typeof s.remark === 'string' && s.remark.trim().length > 0,
        `Pre-modern settlement ${d.key}:${s.ancient} (${s.modern}) must have a non-empty historical remark`
      );
    }
  }
  assert(
    Array.isArray(loreData.CITY_LORE) && loreData.CITY_LORE.length >= 87,
    `Expected >= 87 curated CITY_LORE entries in lore_data.js, got ${loreData.CITY_LORE && loreData.CITY_LORE.length}`
  );
  for (const cl of loreData.CITY_LORE) {
    assert(
      cl.modern &&
        Array.isArray(cl.coord) &&
        cl.coord.length === 2 &&
        typeof cl.tagZh === 'string' &&
        cl.tagZh.length >= 4 &&
        typeof cl.tagEn === 'string' &&
        cl.tagEn.length >= 6 &&
        !/[\u4e00-\u9fa5]/.test(cl.tagEn) &&
        typeof cl.descZh === 'string' &&
        cl.descZh.length >= 25 &&
        typeof cl.descEn === 'string' &&
        cl.descEn.length >= 40 &&
        !/[\u4e00-\u9fa5]/.test(cl.descEn),
      `Invalid or incomplete bilingual CITY_LORE entry for ${cl && cl.modern}`
    );
  }

  // 23l. Verify Sui & Tang frontier borders (Anxi/Beiting Tianshan, Anxi/Tubo Kunlun-Altun, Tang/Tubo Qilian-Hengduan, Tang/Nanzhao) are naturally curved & vertex-locked
  if (!FAST_MODE) {
    for (const sk of ['s_tang_a5', 's_tang_b0a', 's_tang_b0']) {
      const pols = snapshots[sk].polities;
      const findPol = (t) => pols.find((p) => p.title === t);
      const anxi = findPol('安西都护府');
      const beiting = findPol('北庭都护府');
      const tubo = findPol('吐蕃');
      const nanzhao = findPol('南诏');
      const tang = findPol('唐');
      assert(
        anxi && beiting && tubo && nanzhao && tang,
        `${sk} must contain 安西都护府, 北庭都护府, 吐蕃, 南诏, and 唐`
      );
      const ringOf = (p) =>
        p.shape.type === 'Polygon'
          ? p.shape.coordinates[0]
          : p.shape.coordinates.reduce((best, cur) => (cur[0].length > best.length ? cur[0] : best), []);
      const keySetOf = (p) => new Set(ringOf(p).map((pt) => `${pt[0].toFixed(2)},${pt[1].toFixed(2)}`));
      const anxiKeys = keySetOf(anxi);
      const beitingKeys = keySetOf(beiting);
      const tuboKeys = keySetOf(tubo);
      const nanzhaoKeys = keySetOf(nanzhao);
      const tangKeys = keySetOf(tang);

      const countShared = (setA, setB) => {
        let c = 0;
        for (const k of setA) if (setB.has(k)) c++;
        return c;
      };
      assert(
        countShared(anxiKeys, beitingKeys) >= 40,
        `${sk}: 安西都护府 and 北庭都护府 must share >= 40 curved Tianshan frontier vertices`
      );
      assert(
        countShared(anxiKeys, tuboKeys) >= 50,
        `${sk}: 安西都护府 and 吐蕃 must share >= 50 curved Kunlun-Altun frontier vertices`
      );
      assert(
        countShared(tangKeys, tuboKeys) >= 50,
        `${sk}: 唐 and 吐蕃 must share >= 50 curved Qilian-Minshan-Hengduan frontier vertices`
      );
      assert(
        countShared(tangKeys, nanzhaoKeys) >= 40,
        `${sk}: 唐 and 南诏 must share >= 40 curved Yunnan-Guangxi-Annan frontier vertices`
      );
      for (const p of [anxi, beiting, tubo, nanzhao, tang]) {
        const r = ringOf(p);
        assert(
          r.length >= 120,
          `${sk}: ${p.title} ring must have >= 120 curved vertices (got ${r.length})`
        );
      }
    }
  }

  // 23m. Verify bilingual (ZH / EN / Pinyin) resolvePlace and inspect() city lore
  const changanRes = ctrl.resolvePlace("Chang'an", 741);
  assert(
    changanRes && changanRes.name.includes('长安'),
    `Expected resolvePlace("Chang'an", 741) to match 长安, got ${changanRes && changanRes.name}`
  );
  const changanUnspaced = ctrl.resolvePlace('Changan', 741);
  assert(
    changanUnspaced && changanUnspaced.name.includes('长安'),
    `Expected resolvePlace("Changan", 741) to match 长安, got ${changanUnspaced && changanUnspaced.name}`
  );
  const jinanFujian = ctrl.resolvePlace("Jin'an", 589);
  const jinanShandong = ctrl.resolvePlace('Jinan', 589);
  assert(
    jinanFujian && jinanFujian.name.includes('晋安') && jinanShandong && !jinanShandong.name.includes('晋安'),
    `Expected apostrophe-aware disambiguation between Jin'an (${jinanFujian && jinanFujian.name}) and Jinan (${jinanShandong && jinanShandong.name})`
  );
  const lantianRes = ctrl.resolvePlace('Lantian Pass', 819);
  assert(
    lantianRes && lantianRes.name === '蓝田关',
    `Expected resolvePlace("Lantian Pass", 819) to match 蓝田关, got ${lantianRes && lantianRes.name}`
  );
  const inspectChangan = ctrl.inspect({ year: 741, place: "Chang'an" });
  assert(
    inspectChangan &&
      inspectChangan.resolvedName === '长安' &&
      inspectChangan.lore &&
      inspectChangan.lore.tagEn &&
      inspectChangan.nearestCity &&
      inspectChangan.nearestCity.remark,
    'Expected inspect({ year: 741, place: "Chang\'an" }) to include resolvedName, lore, and nearestCity.remark'
  );

  // 23n. Verify Tang Fujian 5 prefectures (福、建、泉、漳、汀) and Song/Yuan/Ming/Qing clean prefecture names without stitched county labels
  const tangSettlementNames = new Set(
    (dynasties.find((d) => d.key === 'tang').settlements || []).map((s) => s.ancient)
  );
  for (const fjPref of ['福州', '建州', '泉州', '漳州', '汀州']) {
    assert(
      tangSettlementNames.has(fjPref),
      `Tang settlements must include Fujian prefecture "${fjPref}"`
    );
  }
  assert(
    !tangSettlementNames.has('沙县（宁化）') && !tangSettlementNames.has('龙岩（汀州）'),
    'Tang settlements must not contain stitched county labels "沙县（宁化）" or "龙岩（汀州）"'
  );
  for (const [dKey, expectedPrefs, bannedLabels] of [
    ['beisong', ['汀州', '南剑州'], ['汀州（龙岩）', '南剑州（尤溪）']],
    ['nansong', ['汀州', '南剑州'], ['汀州（龙岩）', '南剑州（尤溪）']],
    ['yuan', ['汀州路', '延平路'], ['汀州路（龙岩）']],
    ['ming', ['汀州府', '延平府'], ['汀州府（龙岩）', '沙县（永安）']],
    ['qing', ['延平府', '龙岩州', '汀州府'], ['永安（沙县）']],
  ]) {
    const names = new Set((dynasties.find((d) => d.key === dKey).settlements || []).map((s) => s.ancient));
    for (const ep of expectedPrefs) {
      assert(names.has(ep), `${dKey} settlements must include prefecture "${ep}"`);
    }
    for (const bl of bannedLabels) {
      assert(!names.has(bl), `${dKey} settlements must not include stitched/redundant label "${bl}"`);
    }
  }

  // 23o. Verify Ming Dynasty (s_ming*) natural curved polity borders & bilingual README preview asset parity
  if (!FAST_MODE) {
    for (const mingKey of ['s_ming_a0', 's_ming_a', 's_ming_a2', 's_ming_b', 's_ming_c']) {
      const mingSnap = snapshots[mingKey];
      assert(mingSnap, `Missing Ming snapshot ${mingKey}`);
      for (const pol of mingSnap.polities || []) {
        const polys = pol.shape.type === 'Polygon' ? [pol.shape.coordinates] : pol.shape.coordinates;
        for (const poly of polys) {
          const ring = poly[0] || [];
          for (let i = 0; i < ring.length - 1; i++) {
            const [x1, y1] = ring[i];
            const [x2, y2] = ring[i + 1];
            // Check all segments inside the Ming China frontier box [95.5°E..122°E, 26°N..46.5°N]
            if (x1 >= 95.5 && x1 <= 122 && x2 >= 95.5 && x2 <= 122 && y1 >= 26 && y1 <= 46.5 && y2 >= 26 && y2 <= 46.5) {
              const segDeg = Math.hypot(x2 - x1, y2 - y1);
              assert(
                segDeg <= 1.5,
                `${mingKey} polity "${pol.title}" contains artificial ruler-straight interior border segment [${x1},${y1}] -> [${x2},${y2}] (${segDeg.toFixed(2)}°)`
              );
            }
          }
        }
      }
    }
  }
  for (const [enAsset, zhAsset] of [
    ['assets/preview_741_tang_trace_en.webp', 'assets/preview_741_tang_trace.webp'],
    ['assets/preview_1415_ming_yingtian_en.webp', 'assets/preview_1415_ming_yingtian.webp'],
    ['assets/preview_journey_sushi_en.webp', 'assets/preview_journey_sushi.webp'],
    ['assets/preview_quiz_challenge_en.webp', 'assets/preview_quiz_challenge.webp'],
  ]) {
    assert(readmeSrc.includes(enAsset), `README.md must reference English preview ${enAsset}`);
    assert(readmeZhSrc.includes(zhAsset), `README_ZH.md must reference Chinese preview ${zhAsset}`);
    assert(fs.existsSync(path.join(ROOT, enAsset)), `Missing preview asset file ${enAsset}`);
    assert(fs.existsSync(path.join(ROOT, zhAsset)), `Missing preview asset file ${zhAsset}`);
  }

  // 23p. Verify Republic of China Warlord Era (1916–1928) & post-WWII snapshots (s_roc_a0, s_roc_w1..w4, s_roc_c, s_roc_d)
  for (const [rk, expectedTitles] of [
    ['s_roc_a0', ['中华民国', '外蒙古（自治）']],
    ['s_roc_w1', ['北洋政府 · 皖系（段祺瑞）', '直系（冯国璋 · 曹锟）', '奉系（张作霖）', '护法军政府 · 西南各系', '晋系（阎锡山）', '西北诸马', '新疆（杨增新）', '西藏地方', '外蒙古（自治）']],
    ['s_roc_w2', ['北洋政府 · 直系（曹锟、吴佩孚）', '奉系（张作霖）', '皖系（卢永祥）', '广州政府（孙中山）', '西南川滇黔桂各系', '晋系（阎锡山）', '西北诸马', '新疆（杨增新）', '西藏地方', '外蒙古（自治）']],
    ['s_roc_w3', ['北洋政府 · 奉系（张作霖）', '五省联军（孙传芳）', '直系（吴佩孚）', '西北国民军（冯玉祥）', '广州国民政府', '川滇黔军阀（刘湘、唐继尧）', '晋系（阎锡山）', '新疆（杨增新）', '西藏地方', '外蒙古（自治 · 苏控）']],
    ['s_roc_w3b', ['北洋政府 · 奉系（张作霖）', '国民政府', '五省联军（孙传芳）', '直系（吴佩孚）', '西北国民军（冯玉祥）', '川滇黔军阀（刘湘、唐继尧）', '晋系（阎锡山）', '新疆（杨增新）', '西藏地方', '外蒙古（自治 · 苏控）']],
    ['s_roc_w4', ['国民政府', '安国军政府 · 奉系（张作霖）', '新疆（杨增新）']],
    ['s_roc_c', ['中华民国', '日本', '朝鲜半岛']],
    ['s_roc_d', ['中华民国', '解放区', '日本', '朝鲜半岛']],
    ['s_roc_1948', ['中华民国', '解放区', '日本', '朝鲜半岛']],
  ]) {
    const rs = snapshots[rk];
    assert(rs, `Missing ROC warlord snapshot ${rk}`);
    const titles = new Set((rs.polities || []).map((p) => p.title));
    for (const et of expectedTitles) {
      assert(titles.has(et), `${rk} must include warlord polity "${et}"`);
    }
  }
  for (const preSovietKey of ['s_roc_a0', 's_roc_w1', 's_roc_w2']) {
    const titles = new Set((snapshots[preSovietKey].polities || []).map((p) => p.title));
    assert(!titles.has('外蒙古（自治 · 苏控）'), `${preSovietKey} (pre-1924) must not label Outer Mongolia as 苏控`);
  }

  // 23q. Mobile viewport UX & geometry guards (iPhone 13 Pro 390x664 portrait Person Chronicle + Cartographic Hairlines + Custom Route)
  assert(
    indexHtml.includes('id="genealogy-body" class="genealogy-body"') &&
      indexHtml.includes('id="act-expand-genealogy"') &&
      styleCss.includes('.genealogy-body {') &&
      styleCss.includes('.genealogy-body .genealogy-list {') &&
      styleCss.includes('.journey-track-thread {') &&
      styleCss.includes('.journey-track-focus {') &&
      styleCss.includes('.journey-chevron {') &&
      styleCss.includes('.person-ev-quote {') &&
      !styleCss.includes('journeyDashFlow') &&
      !styleCss.includes('max-height: 4.1em;') &&
      styleCss.includes('#workspace-body.is-pane-collapsed:not(.is-mobile-chronicle-open)'),
    'index.html and style.css must unify #genealogy-body scrolling, use non-invasive cartographic hairlines + chevrons without animated dashes, and preserve .person-ev-quote'
  );
  {
    const prevWinW = sandbox.window.innerWidth;
    const prevWinH = sandbox.window.innerHeight;
    const prevAnimCam = ctrl._animateCameraTo;
    const prevSvg = ctrl.svg;
    let capturedCam = null;
    sandbox.window.innerWidth = 390;
    sandbox.window.innerHeight = 664;
    ctrl.svg = {
      getBoundingClientRect: () => ({ top: 45, bottom: 584, left: 0, right: 390, width: 390, height: 539 }),
      querySelectorAll: () => [],
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      dataset: {},
    };
    const mockVfMobile = {
      getBoundingClientRect: () => ({ top: 45, bottom: 584, left: 0, right: 390, width: 390, height: 539 }),
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    };
    let sheetExpandedMock = false;
    const mockGenCardMobile = {
      getBoundingClientRect: () =>
        sheetExpandedMock
          ? { top: 260, bottom: 578, left: 8, right: 382, width: 374, height: 318 }
          : { top: 356, bottom: 578, left: 8, right: 382, width: 374, height: 222 },
      classList: {
        add() {},
        remove() {},
        toggle(cls, force) {
          if (cls === 'is-sheet-expanded') sheetExpandedMock = Boolean(force);
        },
        contains: (cls) => (cls === 'is-sheet-expanded' ? sheetExpandedMock : false),
      },
    };
    const origIdMobile = ctrl._id;
    ctrl._id = (id) => {
      if (id === 'viewport-frame') return mockVfMobile;
      if (id === 'genealogy-card') return mockGenCardMobile;
      return origIdMobile ? origIdMobile.call(ctrl, id) : null;
    };
    ctrl._animateCameraTo = (target) => {
      capturedCam = target;
      ctrl.camera = { ...target, zoom: 1000 / target.w };
    };
    for (const j of loreData.HISTORICAL_JOURNEYS) {
      assert(
        ctrl.openJourneyAsPerson(j.key, -1) && ctrl.activePerson && ctrl.activePerson.profile.key === j.key,
        `Expected openJourneyAsPerson("${j.key}", -1) to open unified Person Chronicle`
      );
      assert(
        ctrl.activePerson.events.some((ev) => Boolean(ev.quoteZh && ev.quoteEn)),
        `Expected Person Chronicle "${j.key}" to preserve bilingual quotes from HISTORICAL_JOURNEYS`
      );
      const missingStops = j.stops
        .map((st, sIdx) => (ctrl.activePerson.events.some((ev) => ev.journeyStopIdx === sIdx) ? null : `${st.year} ${st.ancientZh}`))
        .filter(Boolean);
      assert(
        !missingStops.length,
        `Expected Person Chronicle "${j.key}" to keep every curated journey stop, missing: ${missingStops.join('; ')}`
      );
      const visFrac = ctrl._getPersonVisibleTopFrac();
      assert(
        visFrac >= 0.5 && visFrac <= 0.65,
        `Expected mobile _getPersonVisibleTopFrac() in [0.5, 0.65], got ${visFrac}`
      );
      ctrl._framePersonOverview();
      assert(capturedCam, `Expected _framePersonOverview(${j.key}) to set camera`);
      const overviewCam = { ...capturedCam };
      for (const ev of ctrl.activePerson.events) {
        const [, sy] = ctrl.projector.toScreen(ev.coord[0], ev.coord[1]);
        const screenY = 45 + ((sy - overviewCam.y) / overviewCam.h) * 539;
        assert(
          screenY >= 52 && screenY <= 364,
          `Mobile overview of person "${j.key}" site "${ev.siteZh}" landed outside unobscured map window [52..364]: screenY=${screenY.toFixed(1)}`
        );
        ctrl._flyToPersonEvent(ev);
        const flyScreenY = 45 + ((sy - capturedCam.y) / capturedCam.h) * 539;
        assert(
          flyScreenY >= 140 && flyScreenY <= 260,
          `Mobile _flyToPersonEvent for "${j.key}" site "${ev.siteZh}" occluded or off-center: screenY=${flyScreenY.toFixed(1)}`
        );
      }
      assert(
        ctrl.openJourneyAsPerson(j.key, 2) &&
          ctrl.activePersonEventIdx >= 0 &&
          ctrl.activePerson.events[ctrl.activePersonEventIdx].journeyStopIdx === 2,
        `Expected openJourneyAsPerson("${j.key}", 2) to select curated stop #2 accurately`
      );
    }
    ctrl.closeGenealogyCard();
    ctrl._id = origIdMobile;
    ctrl._animateCameraTo = prevAnimCam;
    ctrl.svg = prevSvg;
    sandbox.window.innerWidth = prevWinW;
    sandbox.window.innerHeight = prevWinH;
    assert.strictEqual(
      typeof ctrl._journeyKeyForMilestone,
      'undefined',
      'Legacy _journeyKeyForMilestone helper must remain removed'
    );
    assert(
      !/展阅行迹|View Route/.test(appCode),
      'Legacy 展阅行迹 / View Route buttons must not exist in js/app.js'
    );
  }

  // 23q2. Sandtable P0 UX: animated draw-in, solid advance vs dashed retreat, labelPos + arrow avoidance, mobile slim dots (no Prev button)
  {
    assert(
      styleCss.includes('@keyframes journeyDrawIn') &&
        styleCss.includes('stroke-dasharray: none;') &&
        styleCss.includes('.journey-track-focus.is-retreat {') &&
        styleCss.includes('.journey-dir-mark.is-retreat .journey-chevron {') &&
        styleCss.includes('prefers-reduced-motion: reduce') &&
        styleCss.includes('#genealogy-card.is-person-step:not(.is-sheet-expanded)') &&
        styleCss.includes('.person-step-dots'),
      'style.css must define draw-in animation settling to stroke-dasharray: none, dashed retreat styling, reduced-motion guard, and mobile step-dot slimming'
    );
    const prevSvgNode = ctrl._svgNode;
    const prevGrpJourney = ctrl.grpJourney;
    const prevTypo = ctrl._rescaleSvgTypography;
    const prevId = ctrl._id;
    const prevSvg = ctrl.svg;
    const prevRect = ctrl._cameraViewportRect;
    const recordedSvg = [];
    const makeMockEl = () => ({
      attrs: {},
      classList: {
        _set: new Set(),
        add(c) { this._set.add(c); },
        remove(c) { this._set.delete(c); },
        toggle(c, f) { if (f === undefined ? !this._set.has(c) : f) this._set.add(c); else this._set.delete(c); },
        contains(c) { return this._set.has(c); },
      },
      style: {
        setProperty(k, v) { this[k] = v; },
      },
      dataset: {},
      innerHTML: '',
      children: [],
      textContent: '',
      appendChild(ch) { this.children.push(ch); },
      querySelector(sel) {
        const cls = sel.startsWith('.') ? sel.slice(1) : sel;
        for (const c of this.children) {
          if (c.attrs && String(c.attrs.class || '').split(/\s+/).includes(cls)) return c;
          const hit = c.querySelector(sel);
          if (hit) return hit;
        }
        return null;
      },
      querySelectorAll(sel) {
        const cls = sel.startsWith('.') ? sel.slice(1) : sel;
        const out = [];
        for (const c of this.children) {
          if (c.attrs && String(c.attrs.class || '').split(/\s+/).includes(cls)) out.push(c);
          out.push(...c.querySelectorAll(sel));
        }
        return out;
      },
      setAttribute(k, v) { this.attrs[k] = v; },
      getAttribute(k) { return this.attrs[k]; },
      addEventListener() {},
    });
    const mockFoot = makeMockEl();
    try {
      ctrl.grpJourney = makeMockEl();
      ctrl._rescaleSvgTypography = () => {};
      ctrl._svgNode = (tag, attrs = {}, parent = null) => {
        const node = makeMockEl();
        node.tag = tag;
        node.attrs = { ...attrs };
        for (const [k, v] of Object.entries(attrs)) {
          if (k === 'class') {
            String(v).split(/\s+/).filter(Boolean).forEach((c) => node.classList.add(c));
          } else if (k.startsWith('data-')) {
            const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
            node.dataset[camel] = String(v);
          }
        }
        if (parent && typeof parent.appendChild === 'function') parent.appendChild(node);
        recordedSvg.push(node);
        return node;
      };
      ctrl._id = (id) => (id === 'genealogy-foot' ? mockFoot : prevId ? prevId.call(ctrl, id) : null);

      assert(ctrl.openPersonChronicle('chibi', 5), 'Must open chibi Stop 5 (Huarong)');
      const retreatPaths = recordedSvg.filter(
        (n) => n.tag === 'path' && String(n.attrs.class || '').includes('journey-track-focus') && String(n.attrs.class || '').includes('is-retreat')
      );
      const advancePaths = recordedSvg.filter(
        (n) => n.tag === 'path' && String(n.attrs.class || '').includes('journey-track-focus') && !String(n.attrs.class || '').includes('is-retreat')
      );
      const retreatMarks = recordedSvg.filter(
        (n) => n.tag === 'g' && String(n.attrs.class || '').includes('journey-dir-mark') && String(n.attrs.class || '').includes('is-retreat')
      );
      assert(
        retreatPaths.length === 1 && !retreatPaths[0].attrs.pathLength,
        'Chibi Stop 5 Cao Cao retreat vector must render as .journey-track-focus.is-retreat without normalized pathLength'
      );
      assert(
        advancePaths.length === 1 &&
          !advancePaths[0].attrs.pathLength &&
          Number(advancePaths[0].style['--draw-len']) >= 120,
        'Chibi Stop 5 Sun-Liu pursuit prong must render as solid .journey-track-focus with pixel --draw-len >= 120 and no pathLength'
      );
      assert(retreatMarks.length === 1, 'Chibi Stop 5 retreat vector must attach .is-retreat to its direction mark');

      assert(
        mockFoot.innerHTML.includes('id="act-person-play"') &&
          mockFoot.innerHTML.includes('id="act-person-next"') &&
          !mockFoot.innerHTML.includes('上一站') &&
          !mockFoot.innerHTML.includes('Previous'),
        'Person footer must keep only Autoplay and Next without adding a Previous button'
      );

      recordedSvg.length = 0;
      ctrl.selectPersonEvent(7, false);
      const changshaPin = recordedSvg.find(
        (n) => n.tag === 'g' && n.attrs['data-stop-idx'] === '7' && String(n.attrs.class || '').includes('is-current')
      );
      assert(
        changshaPin &&
          changshaPin.dataset.labelPos === 'bottom' &&
          changshaPin.dataset.inDx !== undefined &&
          changshaPin.dataset.inDy !== undefined,
        'Chibi Stop 7 (Changsha) pin must carry data-label-pos="bottom" and incoming vector delta attributes'
      );
      ctrl._rescaleSvgTypography = prevTypo;
      ctrl.svg = { getBoundingClientRect: () => ({ width: 1440, height: 900 }) };
      ctrl._cameraViewportRect = null;
      ctrl._rescaleActivePersonPins(1440, 0.7);
      const changshaLbl = changshaPin.querySelector('.jn-label');
      assert.strictEqual(
        changshaLbl && changshaLbl.dataset && changshaLbl.dataset.slotIdx,
        '1',
        'Chibi Stop 7 (Changsha) label must resolve to bottom slot (slotIdx="1") away from incoming arrow'
      );

      recordedSvg.length = 0;
      ctrl._rescaleSvgTypography = () => {};
      ctrl.selectPersonEvent(3, false);
      const xiakouPin = recordedSvg.find(
        (n) => n.tag === 'g' && n.attrs['data-stop-idx'] === '3' && String(n.attrs.class || '').includes('is-current')
      );
      assert(
        xiakouPin && Number(xiakouPin.dataset.inDy) < 0,
        'Chibi Stop 3 (Xiakou) converging vector sum must point north (inDy < 0) away from both incoming arrows'
      );
      ctrl._rescaleSvgTypography = prevTypo;
      ctrl._rescaleActivePersonPins(1440, 0.7);
      const xiakouLbl = xiakouPin.querySelector('.jn-label');
      assert.strictEqual(
        xiakouLbl && xiakouLbl.dataset && xiakouLbl.dataset.slotIdx,
        '0',
        'Chibi Stop 3 (Xiakou) label must resolve to top slot (slotIdx="0") clear of both prongs'
      );

      const mockDotsEl = makeMockEl();
      ctrl._id = (id) => (id === 'person-step-dots' ? mockDotsEl : prevId ? prevId.call(ctrl, id) : null);
      ctrl._renderPersonStepDots(new Array(18).fill({ siteZh: '许昌', campColor: '#2b5b84' }), 3, false);
      assert(
        mockDotsEl.innerHTML.includes('class="psd-track"') && mockDotsEl.innerHTML.includes('4 / 18'),
        '>15-stop figures must render a slim .psd-track progress bar with step counter on mobile'
      );

      // 23q3. Xuan-paper camp separator (no ⚔) and multi-storyline retreat vectors
      const atlasPersonSrc = fs.readFileSync(path.join(ROOT, 'js', 'atlas_person.js'), 'utf8');
      assert(!atlasPersonSrc.includes('⚔'), 'atlas_person.js must not contain crossed-swords emoji ⚔');
      const mockLoreEl = makeMockEl();
      ctrl._id = (id) =>
        id === 'genealogy-foot'
          ? mockFoot
          : id === 'genealogy-lore'
            ? mockLoreEl
            : prevId
              ? prevId.call(ctrl, id)
              : null;
      ctrl._rescaleSvgTypography = () => {};
      assert(ctrl.openPersonChronicle('chibi', 4), 'Must open chibi Stop 4 (Red Cliffs)');
      assert(
        !mockLoreEl.innerHTML.includes('⚔') && mockLoreEl.innerHTML.includes('<span class="story-camp-vs">对</span>'),
        'Camp legend separator must render restrained "对" instead of ⚔ in Chinese'
      );
      recordedSvg.length = 0;
      assert(ctrl.openPersonChronicle('jingkang', 5), 'Must open jingkang Stop 5 (Huangtiandang)');
      const jingkangRetreatPaths = recordedSvg.filter(
        (n) => n.tag === 'path' && String(n.attrs.class || '').includes('journey-track-focus') && String(n.attrs.class || '').includes('is-retreat')
      );
      const jingkangAdvancePaths = recordedSvg.filter(
        (n) => n.tag === 'path' && String(n.attrs.class || '').includes('journey-track-focus') && !String(n.attrs.class || '').includes('is-retreat')
      );
      assert(
        jingkangRetreatPaths.length === 1 && jingkangAdvancePaths.length === 1,
        'Jingkang Stop 5 (Huangtiandang) must render 1 dashed Jin retreat prong and 1 solid Song advance arc'
      );
      recordedSvg.length = 0;
      assert(ctrl.openPersonChronicle('anshi', 5), 'Must open anshi Stop 5 (Lingwu)');
      assert(
        recordedSvg.some(
          (n) => n.tag === 'path' && String(n.attrs.class || '').includes('journey-track-focus') && String(n.attrs.class || '').includes('is-retreat')
        ),
        'Anshi Stop 5 (Lingwu) must render a dashed retreat vector'
      );
      recordedSvg.length = 0;
      assert(ctrl.openPersonChronicle('chuhan', 2), 'Must open chuhan Stop 2 (Nanzheng)');
      assert(
        recordedSvg.some(
          (n) => n.tag === 'path' && String(n.attrs.class || '').includes('journey-track-focus') && String(n.attrs.class || '').includes('is-retreat')
        ),
        'Chuhan Stop 2 (Nanzheng) must render a dashed retreat vector'
      );
      ctrl.closeGenealogyCard();
    } finally {
      ctrl._svgNode = prevSvgNode;
      ctrl.grpJourney = prevGrpJourney;
      ctrl._rescaleSvgTypography = prevTypo;
      ctrl._id = prevId;
      ctrl.svg = prevSvg;
      ctrl._cameraViewportRect = prevRect;
    }
  }

  // 23r. Person Chronicle Search (点人溯事) Dataset, Bilingual Parity, Dedup & Round-Trip Guard
  const personEventsCache = new Map();
  const getCachedPersonEvents = (p) => {
    if (!personEventsCache.has(p.key)) {
      personEventsCache.set(p.key, ctrl._collectPersonEvents(p));
    }
    return personEventsCache.get(p.key);
  };
  {
    assert(
      Array.isArray(loreData.PERSON_PROFILES) && loreData.PERSON_PROFILES.length >= 100,
      `Expected >=100 PERSON_PROFILES in lore_data.js, got ${loreData.PERSON_PROFILES && loreData.PERSON_PROFILES.length}`
    );
    const sparseProfiles = [];
    for (const p of loreData.PERSON_PROFILES) {
      const evs = getCachedPersonEvents(p);
      if (evs.length < 3) {
        sparseProfiles.push(`${p.key} (${p.zh}): ${evs.length} -> ${evs.map((e) => e.year + '@' + e.siteZh).join(' | ')}`);
      }
    }
    assert(
      sparseProfiles.length === 0,
      `Person profiles with <3 geo-dated events:\n${sparseProfiles.join('\n')}`
    );
    for (const p of loreData.PERSON_PROFILES) {
      const evs = getCachedPersonEvents(p);
      assert(
        p.en && !/[\u4e00-\u9fff]/.test(p.en) && p.courtesyEn && !/[\u4e00-\u9fff]/.test(p.courtesyEn),
        `Person profile "${p.zh}" (${p.key}) must have clean English name & courtesyEn without CJK characters`
      );
      ctrl.locale = 'en';
      const spanEn = ctrl._formatPersonSpan(p.span, false);
      assert(
        !/BCE CE/.test(spanEn) && !/[\u4e00-\u9fff（—）]/.test(spanEn),
        `Broken English lifespan formatting for "${p.zh}": "${spanEn}"`
      );
      ctrl.locale = 'zh';
      for (let i = 0; i < evs.length; i++) {
        if (i > 0) {
          assert(
            evs[i].year >= evs[i - 1].year,
            `Events for "${p.zh}" must be sorted chronologically (${evs[i - 1].year} -> ${evs[i].year})`
          );
        }
        assert(
          evs[i].siteEn && !/[\u4e00-\u9fff]/.test(evs[i].siteEn),
          `Person "${p.zh}" event [${i}] (${evs[i].year}) has untranslated siteEn: "${evs[i].siteEn}" (zh="${evs[i].siteZh}")`
        );
        assert(
          evs[i].textEn && !/[\u4e00-\u9fff]/.test(evs[i].textEn) && !/^[a-z]/.test(evs[i].textEn.trim()),
          `Person "${p.zh}" event [${i}] (${evs[i].year}) has untranslated or lowercase-leading textEn: "${evs[i].textEn}"`
        );
      }
    }
    const aliasChecks = [
      ['刘彻', 'hanwudi'],
      ['汉武帝', 'hanwudi'],
      ['曹操', 'caocao'],
      ['Cao Cao', 'caocao'],
      ['孟德', 'caocao'],
      ['孔明', 'zhugeliang'],
      ['Kongming', 'zhugeliang'],
      ['杜甫', 'dufu'],
      ['子美', 'dufu'],
      ['东坡', 'sushi'],
      ['Su Shi', 'sushi'],
      ['Su Dongpo', 'sushi'],
      ['Mencius', 'mengzi'],
      ['Meng Ke', 'mengzi'],
      ['Zhao Kuangyin', 'zhaokuangyin'],
      ['Li Longji', 'tangxuanzong'],
      ['Koxinga', 'zhengchenggong'],
      ['Sun Yat-sen', 'sunzhongshan'],
      ['稼轩', 'xinqiji'],
      ['王守仁', 'wangyangming'],
    ];
    for (const [query, expectedKey] of aliasChecks) {
      const hits = ctrl._queryQuickSearch(query);
      assert(
        hits.length > 0 && hits[0].kind === 'person' && hits[0].personKey === expectedKey,
        `Expected top quick-search hit for "${query}" to be person "${expectedKey}", got ${JSON.stringify(hits[0])}`
      );
    }
    // Verify Deng Ai keeps both Yinping & Chengdu in 263 CE in causal order, and Zhao Kuangyin keeps both 960 & 961 without duplicate 960
    const dengEvs = ctrl._collectPersonEvents(loreData.PERSON_PROFILES.find((p) => p.key === 'dengai'));
    const deng263 = dengEvs.filter((e) => e.year === 263);
    assert(
      deng263.length === 2 && deng263[0].siteZh.includes('阴平') && deng263[1].siteZh.includes('成都'),
      `Expected Deng Ai to have 2 distinct 263 CE campaign events ordered (Yinping -> Chengdu), got ${JSON.stringify(deng263.map((e) => e.siteZh))}`
    );
    const guan219 = ctrl
      ._collectPersonEvents(loreData.PERSON_PROFILES.find((p) => p.key === 'guanyu'))
      .filter((e) => e.year === 219);
    assert(
      guan219.length === 3 &&
        guan219[0].siteZh.includes('襄阳') &&
        guan219[1].siteZh.includes('陆口') &&
        guan219[2].siteZh.includes('麦城'),
      `Expected Guan Yu 219 CE events ordered (Xiangyang -> Lukou -> Maicheng), got ${JSON.stringify(guan219.map((e) => e.siteZh))}`
    );
    const sun200 = ctrl
      ._collectPersonEvents(loreData.PERSON_PROFILES.find((p) => p.key === 'sunquan'))
      .filter((e) => e.year === 200);
    assert(
      sun200.length === 1 && sun200[0].siteZh.includes('京口'),
      `Expected Sun Quan 200 CE succession at Jingkou without Guandu duplicate, got ${JSON.stringify(sun200.map((e) => e.siteZh))}`
    );
    const sima91 = ctrl
      ._collectPersonEvents(loreData.PERSON_PROFILES.find((p) => p.key === 'simaqian'))
      .filter((e) => e.year === -91);
    assert(
      sima91.length === 1 && sima91[0].siteZh.includes('长安'),
      `Expected Sima Qian -91 BCE Shiji completion at Chang'an without Huxian duplicate, got ${JSON.stringify(sima91.map((e) => e.siteZh))}`
    );
    const liu208 = ctrl
      ._collectPersonEvents(loreData.PERSON_PROFILES.find((p) => p.key === 'liubei'))
      .filter((e) => e.year === 208);
    assert(
      liu208.length === 2 && liu208[0].siteZh.includes('长坂') && liu208[1].siteZh.includes('赤壁'),
      `Expected Liu Bei 208 CE events ordered (Changban -> Red Cliffs), got ${JSON.stringify(liu208.map((e) => e.siteZh))}`
    );
    const zhaoEvs = ctrl._collectPersonEvents(
      loreData.PERSON_PROFILES.find((p) => p.key === 'zhaokuangyin')
    );
    assert(
      zhaoEvs.filter((e) => e.year === 960).length === 1 &&
        zhaoEvs.filter((e) => e.year === 961).length === 1,
      `Expected Zhao Kuangyin to have 1 event in 960 (Chenqiao) and 1 in 961 (Cup of Wine), got ${JSON.stringify(zhaoEvs.map((e) => e.year))}`
    );
    const gaoProfile = loreData.PERSON_PROFILES.find((p) => p.key === 'gaohuan');
    const ywtProfile = loreData.PERSON_PROFILES.find((p) => p.key === 'yuwentai');
    const gaoEvs = ctrl._collectPersonEvents(gaoProfile);
    const gao534 = gaoEvs.find((e) => e.year === 534);
    assert(
      gaoEvs.length === 6 &&
        gao534 &&
        gao534.siteZh === '邺' &&
        Math.hypot(gao534.coord[0] - 114.351, gao534.coord[1] - 36.321) < 0.05,
      `Expected Gao Huan to collect 6 events with 534 CE split to Ye (邺), got ${JSON.stringify(gao534 && { siteZh: gao534.siteZh, coord: gao534.coord })}`
    );
    const ywtEvs = ctrl._collectPersonEvents(ywtProfile);
    const ywtGaoState = ctrl._buildPersonTracksAndEvents([ywtProfile, gaoProfile]);
    assert(
      ywtEvs.length === 5 && ywtGaoState && ywtGaoState.sameTimeCount >= 2,
      `Expected Yuwen Tai (5 stops) x Gao Huan to merge >= 2 contemporaneous encounters, got ${ywtEvs.length} stops / ${ywtGaoState && ywtGaoState.sameTimeCount} encounters`
    );
    const sunCeEvs = ctrl._collectPersonEvents(
      loreData.PERSON_PROFILES.find((p) => p.key === 'sunce')
    );
    assert(
      sunCeEvs.length === 4 &&
        sunCeEvs[0].year === 195 &&
        sunCeEvs[0].siteZh.includes('历阳') &&
        sunCeEvs[1].year === 195 &&
        sunCeEvs[1].siteZh.includes('曲阿'),
      `Expected Sun Ce 195 CE events ordered (Liyang -> Qu'a), got ${JSON.stringify(sunCeEvs.map((e) => `${e.year}:${e.siteZh}`))}`
    );
  }

  // CUJ 24: Eastern Jin & Southern-Northern Dynasties Phased Zhou / Qiaozhou & Commandery Evolution
  {
    assert(
      snapshots.s_dongjin_c.regions.length >= 30 &&
        snapshots.s_dongjin_c.regions.length < snapshots.s_nanbei_b.regions.length &&
        snapshots.s_nanbei_b.regions.length >= 55 &&
        snapshots.s_nanbei_b.regions.length < snapshots.s_nanbei_c.regions.length &&
        snapshots.s_nanbei_c.regions.length < snapshots.s_nanbei_d.regions.length &&
        snapshots.s_nanbei_d.regions.length < snapshots.s_nanbei_e.regions.length,
      `Expected strictly increasing 5-stage Zhou subdivision across Eastern Jin -> Nanbeichao`
    );
    assert(
      snapshots.s_dongjin_c.prefectures.length >= 100 &&
        snapshots.s_dongjin_c.prefectures.length <= 115 &&
        snapshots.s_nanbei_b.prefectures.length >= 130 &&
        snapshots.s_nanbei_b.prefectures.length <= 150 &&
        !snapshots.s_dongjin_c.prefectures.some((p) => p.title === '毗陵典农校尉'),
      'Expected deduplicated North+South commanderies without Three Kingdoms anachronisms'
    );

    const spotCases = [
      [{ lng: 119.451, lat: 32.18, year: 383 }, '南徐州(侨州)', '南东海郡(侨郡)'],
      [{ lng: 119.451, lat: 32.18, year: 494 }, '南徐州(侨州)', '南东海郡(侨郡)'],
      [{ lng: 119.43, lat: 32.42, year: 494 }, '南兖州(侨州)', '广陵郡'],
      [{ lng: 119.43, lat: 32.42, year: 560 }, '吴州', '广陵郡'],
      [{ lng: 119.02, lat: 34.55, year: 494 }, '青冀二州(侨州)', '东海郡'],
      [{ lng: 119.02, lat: 34.55, year: 560 }, '海州', '东海郡'],
      [{ lng: 114.07, lat: 32.12, year: 494 }, '司州(侨州)', '义阳郡'],
      [{ lng: 114.07, lat: 32.12, year: 560 }, '申州', '义阳郡'],
      [{ lng: 112.121, lat: 32.011, year: 383 }, '雍州(侨州)', '襄阳郡'],
      [{ lng: 112.121, lat: 32.011, year: 494 }, '雍州(侨州)', '襄阳郡'],
      [{ lng: 112.121, lat: 32.011, year: 560 }, '襄州', '襄阳郡'],
      [{ lng: 114.311, lat: 30.591, year: 494 }, '郢州', '江夏郡'],
      [{ lng: 112.451, lat: 34.621, year: 494 }, '司州', '河南尹(郡)'],
      [{ lng: 112.451, lat: 34.621, year: 560 }, '洛州', '河南郡'],
      [{ lng: 114.391, lat: 36.101, year: 494 }, '相州', '魏郡'],
      [{ lng: 114.391, lat: 36.101, year: 560 }, '司州', '魏郡'],
      [{ lng: 113.301, lat: 40.081, year: 494 }, '恒州', '代郡'],
      [{ lng: 117.001, lat: 36.651, year: 494 }, '齐州', '济南郡'],
      [{ lng: 108.871, lat: 37.991, year: 383 }, '夏州', '朔方郡'],
      [{ lng: 108.871, lat: 37.991, year: 494 }, '夏州', '化政郡'],
      [{ lng: 110.29, lat: 25.27, year: 520 }, '桂州', '始安郡'],
      [{ lng: 109.5, lat: 31.02, year: 520 }, '信州', '巴东郡'],
      [{ lng: 119.3, lat: 26.08, year: 560 }, '闽州', '晋安郡'],
    ];
    for (const [opts, expReg, expPref] of spotCases) {
      const info = ctrl.inspect(opts);
      assert(
        info && info.regions.includes(expReg),
        `inspect(${JSON.stringify(opts)}) expected region "${expReg}", got ${JSON.stringify(info && info.regions)}`
      );
      assert(
        info && info.prefectures.includes(expPref),
        `inspect(${JSON.stringify(opts)}) expected commandery "${expPref}", got ${JSON.stringify(info && info.prefectures)}`
      );
    }

    const capturedNodes = [];
    ctrl._svgNode = (tag, attrs) => {
      const n = {
        tag,
        attrs,
        dataset: {},
        textContent: '',
        classList: { add() {}, remove() {}, contains: () => false },
        setAttribute() {},
        getAttribute: () => null,
        appendChild() {},
      };
      capturedNodes.push({ tag, attrs, n });
      return n;
    };
    const makeMockDomEl = () => {
      let htmlVal = '';
      const el = {
        textContent: '',
        dataset: {},
        style: {
        setProperty(k, v) { this[k] = v; },
      },
        scrollTop: 0,
        scrollHeight: 0,
        clientHeight: 400,
        offsetTop: 0,
        offsetHeight: 40,
        children: [],
        get innerHTML() {
          return htmlVal;
        },
        set innerHTML(v) {
          htmlVal = String(v);
          if (v === '') el.children.length = 0;
        },
        appendChild(c) {
          el.children.push(c);
          return c;
        },
        addEventListener() {},
        setAttribute() {},
        getAttribute: () => null,
        querySelector: () => null,
        querySelectorAll: () => [],
        classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      };
      return el;
    };
    const mockIds = new Map();
    const origId = ctrl._id.bind(ctrl);
    ctrl._id = (id) => {
      if (!mockIds.has(id)) mockIds.set(id, origId(id) || makeMockDomEl());
      return mockIds.get(id);
    };
    const origDoc = sandbox.document;
    sandbox.document = { createElement: () => makeMockDomEl() };
    ctrl.grpPolities = makeMockDomEl();
    ctrl.grpPrefectures = makeMockDomEl();
    ctrl.grpProvNames = makeMockDomEl();
    ctrl.mapKey = makeMockDomEl();
    ctrl.svg = makeMockDomEl();
    ctrl._renderLegendBox = () => {};
    ctrl._rescaleSvgTypography = () => {};
    ctrl.projector.shapeToSvgPath = (sh) => (sh ? 'M0 0' : '');
    if (FAST_MODE) ctrl._buildRegionBoundaryPath = () => '';

    const nbDynObj = dynasties.find((d) => d.key === 'nanbei');
    ctrl.locale = 'zh';
    capturedNodes.length = 0;
    ctrl.jumpToYear(494);
    ctrl._renderPolitiesAndPrefectures(nbDynObj, snapshots.s_nanbei_b);
    const zhQiaoCaps = capturedNodes
      .filter((x) => x.attrs && String(x.attrs.class || '').includes('is-qiaozhou'))
      .map((x) => x.n.textContent);
    assert(
      zhQiaoCaps.includes('南徐州·侨') && zhQiaoCaps.includes('雍州·侨') && zhQiaoCaps.includes('青冀二州·侨'),
      `Expected on-map ·侨 badges in ZH at 494 CE, got ${JSON.stringify(zhQiaoCaps)}`
    );
    ctrl.openGenealogyAt(112.121, 32.011, '襄阳');
    const zhGenHtml = ctrl._id('genealogy-timeline').children.map((c) => c.innerHTML).join('\n');
    assert(
      zhGenHtml.includes('雍州（侨州）'),
      `Expected 雍州（侨州） in ZH place genealogy at Xiangyang, got ${zhGenHtml.slice(0, 200)}`
    );

    ctrl.locale = 'en';
    capturedNodes.length = 0;
    ctrl.jumpToYear(494);
    ctrl._renderPolitiesAndPrefectures(nbDynObj, snapshots.s_nanbei_b);
    const enQiaoCaps = capturedNodes
      .filter((x) => x.attrs && String(x.attrs.class || '').includes('is-qiaozhou'))
      .map((x) => x.n.textContent);
    assert(
      enQiaoCaps.includes('Nanxu Zhou (Emigre)') && enQiaoCaps.includes('Yong Zhou (Emigre)'),
      `Expected on-map (Emigre) badges in EN at 494 CE, got ${JSON.stringify(enQiaoCaps)}`
    );
    ctrl.openGenealogyAt(112.121, 32.011, 'Xiangyang');
    const enGenHtml = ctrl._id('genealogy-timeline').children.map((c) => c.innerHTML).join('\n');
    assert(
      enGenHtml.includes('Yong Zhou (Emigre)'),
      `Expected Yong Zhou (Emigre) in EN place genealogy at Xiangyang, got ${enGenHtml.slice(0, 200)}`
    );
    delete ctrl.projector.shapeToSvgPath;
    delete ctrl._buildRegionBoundaryPath;
    sandbox.document = origDoc;
    ctrl._id = origId;
    ctrl.locale = 'zh';
  }

  // CUJ 25: Curated Popular Historical Milestones, City Cultural/Battle Landmarks & Strengthened Hero Trajectories (Ancient/Imperial Eras)
  {
    const expectedPopularMilestones = [
      ['zhanguo', -279, '火牛阵'],
      ['zhanguo', -257, '窃符救赵'],
      ['zhanguo', -246, '郑国渠'],
      ['qin', -214, '灵渠'],
      ['qin', -213, '焚书令'],
      ['qin', -203, '鸿沟'],
      ['xihan', -202, '垓下'],
      ['xihan', -134, '独尊儒术'],
      ['xihan', -127, '推恩令'],
      ['xihan', -91, '史记'],
      ['donghan', 207, '三顾茅庐'],
      ['donghan', 211, '潼关之战'],
      ['donghan', 215, '逍遥津'],
      ['sanguo', 223, '白帝城'],
      ['sanguo', 234, '司马懿'],
      ['dongjin', 353, '兰亭集序'],
      ['nanbei', 529, '陈庆之'],
      ['nanbei', 546, '玉壁之战'],
      ['nanbei', 548, '梁武帝'],
      ['sui', 605, '科举制'],
      ['tang', 645, '玄奘'],
      ['tang', 663, '白江口'],
      ['beisong', 1041, '好水川'],
      ['beisong', 1121, '方腊'],
      ['nansong', 1207, '开禧北伐'],
      ['nansong', 1247, '凉州会盟'],
      ['ming', 1368, '大都'],
      ['ming', 1393, '蓝玉案'],
      ['ming', 1402, '靖难'],
      ['ming', 1637, '天工开物'],
      ['qing', 1669, '鳌拜'],
      ['qing', 1793, '马戛尔尼'],
      ['qing', 1799, '和珅'],
      ['qing', 1856, '天京事变'],
      ['qing', 1860, '圆明园'],
      ['qing', 1894, '邓世昌'],
    ];
    for (const [dynKey, yr, kw] of expectedPopularMilestones) {
      const d = dynasties.find((x) => x.key === dynKey);
      const m = d && d.milestones.find((x) => x.year === yr);
      assert(m && m.headline.includes(kw), `Missing expected milestone ${dynKey}:${yr} containing "${kw}"`);
      const enEntry = enLocale.milestones[`${dynKey}:${yr}`];
      assert(
        Array.isArray(enEntry) && enEntry[0].length >= 24 && !/[\u4e00-\u9fa5]/.test(enEntry[0]),
        `Missing or invalid English milestone translation for ${dynKey}:${yr}`
      );
      const qHits = ctrl._queryQuickSearch(kw);
      assert(
        qHits.some((h) => h.year === yr || (h.dynasty && h.dynasty.key === dynKey)),
        `Expected Quick Search "${kw}" to match ${dynKey}:${yr}`
      );
    }

    const expectedCityGems = [
      ['邯郸', 'zhanguo', [114.48, 36.61], '负荆请罪', 'Lian Po'],
      ['易水', 'zhanguo', [115.50, 39.35], '易水寒', 'Jing Ke'],
      ['北海', 'xihan', [107.30, 53.30], '苏武', 'Su Wu'],
      ['洛阳(汉书)', 'donghan', [112.46, 34.63], '汉书', 'Ban Gu'],
      ['汝南(说文)', 'donghan', [114.12, 33.57], '说文解字', 'Xu Shen'],
      ['南阳(伤寒)', 'donghan', [112.53, 33.00], '伤寒杂病论', 'Zhang Zhongjing'],
      ['合肥', 'donghan', [117.28, 31.86], '逍遥津', 'Xiaoyao Ford'],
      ['洛阳(金谷)', 'xijin', [112.42, 34.66], '石崇', 'Golden Valley'],
      ['上海(华亭)', 'xijin', [121.23, 31.03], '华亭鹤唳', 'Lu Ji'],
      ['建康(祖冲之)', 'nanbei', [118.80, 32.05], '祖冲之', 'Zu Chongzhi'],
      ['建康(梁武帝)', 'nanbei', [118.80, 32.06], '梁武帝', 'Emperor Wu'],
      ['青州', 'nanbei', [118.48, 36.69], '齐民要术', 'Qimin Yaoshu'],
      ['洛阳(邙山)', 'nanbei', [112.60, 34.72], '兰陵王', 'Prince of Lanling'],
      ['荥阳', 'sui', [113.38, 34.80], '瓦岗军', 'Wagang'],
      ['天山', 'tang', [88.13, 47.85], '三箭定天山', 'Xue Rengui'],
      ['南昌', 'tang', [115.88, 28.68], '滕王阁序', 'Pavilion of Prince Teng'],
      ['金陵(夜宴)', 'wudai', [118.79, 32.04], '韩熙载夜宴图', 'Gu Hongzhong'],
      ['成都(花蕊)', 'beisong', [104.07, 30.67], '花蕊夫人', 'Consort Huarui'],
      ['开封(活字)', 'beisong', [114.35, 34.79], '毕昇', 'Bi Sheng'],
      ['开封(包拯)', 'beisong', [114.35, 34.79], '包拯', 'Bao Zheng'],
      ['镇江', 'beisong', [119.46, 32.20], '梦溪笔谈', 'Shen Kuo'],
      ['梁山', 'beisong', [116.12, 35.76], '宋江', 'Song Jiang'],
      ['庐山(白鹿洞)', 'nansong', [116.04, 29.52], '白鹿洞书院', 'White Deer Grotto'],
      ['潭州(飞虎军)', 'nansong', [112.98, 28.20], '飞虎军', 'Flying Tiger'],
      ['潭州(洗冤录)', 'nansong', [112.97, 28.20], '洗冤集录', 'Song Ci'],
      ['元大都(窦娥)', 'yuan', [116.39, 39.92], '窦娥冤', 'Guan Hanqing'],
      ['松江(黄道婆)', 'yuan', [121.44, 31.12], '黄道婆', 'Huang Daopo'],
      ['富阳(富春)', 'yuan', [119.95, 30.05], '富春山居图', 'Huang Gongwang'],
      ['蕲州', 'ming', [115.43, 30.22], '本草纲目', 'Li Shizhen'],
      ['北京(1629)', 'ming', [116.37, 39.90], '广渠门', 'Yuan Chonghuan'],
      ['北京(1630)', 'ming', [116.37, 39.90], '西市', 'Yuan Chonghuan'],
      ['北京(1763)', 'qing', [116.20, 39.99], '红楼梦', 'Cao Xueqin'],
      ['大渡河', 'qing', [102.35, 29.26], '石达开', 'Shi Dakai'],
      ['喀什', 'qing', [75.99, 39.47], '喀什噶尔', 'Kashgar'],
      ['敦煌', 'qing', [94.81, 40.04], '藏经洞', 'Mogao'],
      ['八达岭', 'qing', [116.02, 40.35], '詹天佑', 'Zhan Tianyou'],
      ['福州(1884)', 'qing', [119.30, 26.08], '马江海战', 'Mawei'],
      ['福州(1885)', 'qing', [119.30, 26.08], '左宗棠', 'Zuo Zongtang'],
      ['广州', 'qing', [113.30, 23.14], '黄花岗', 'Huanghuagang'],
    ];
    for (const [label, dynKey, coord, zhKw, enKw] of expectedCityGems) {
      const d = dynasties.find((x) => x.key === dynKey);
      ctrl.locale = 'zh';
      const zhEvs = ctrl._collectPlaceEventsForDynasty(d, coord[0], coord[1], null);
      assert(
        zhEvs.some((e) => e.text.includes(zhKw)),
        `Expected ZH city event "${zhKw}" at ${label} (${dynKey}), got ${JSON.stringify(zhEvs.map((e) => e.text))}`
      );
      ctrl.locale = 'en';
      const enEvs = ctrl._collectPlaceEventsForDynasty(d, coord[0], coord[1], null);
      assert(
        enEvs.some((e) => e.text.includes(enKw) && !/[\u4e00-\u9fa5]/.test(e.text)),
        `Expected EN city event "${enKw}" at ${label} (${dynKey}), got ${JSON.stringify(enEvs.map((e) => e.text))}`
      );
    }
    ctrl.locale = 'zh';

    const heroSpecs = [
      ['huoqubing', [-123, -123, -121, -121, -121, -121, -119, -117], 'Huo Qubing'],
      ['simayi', [208, 228, 234, 238, 241, 249], 'Sima Yi'],
      ['yuefei', [1122, 1130, 1133, 1134, 1134, 1136, 1140, 1142], 'Yue'],
      ['xinqiji', [1161, 1162, 1180, 1188, 1196, 1205], 'Xin Qiji'],
      ['wentianxiang', [1256, 1275, 1276, 1276, 1278, 1279, 1283], 'Wen Tianxiang'],
      ['zuozongtang', [1852, 1864, 1866, 1872, 1873, 1876, 1878, 1880, 1885], 'Zuo Zongtang'],
    ];
    for (const [pKey, expYears, enName] of heroSpecs) {
      const prof = loreData.PERSON_PROFILES.find((p) => p.key === pKey);
      const stops = ctrl._collectPersonEvents(prof);
      assert.strictEqual(
        JSON.stringify(stops.map((s) => s.year)),
        JSON.stringify(expYears),
        `Unexpected stop years for ${pKey}: got ${JSON.stringify(stops.map((s) => s.year))}`
      );
      for (const st of stops) {
        assert(
          st.textEn.includes(enName) && !/[\u4e00-\u9fa5]/.test(st.textEn) && !/[\u4e00-\u9fa5]/.test(st.siteEn),
          `Expected clean English text & site mentioning "${enName}" on ${pKey}:${st.year}, got "${st.siteEn} -> ${st.textEn}"`
        );
      }
    }

    // 36. Historical homonym guard: Northern/Southern Song 南京应天府 (Shangqiu) must not match Jiangsu Nanjing
    for (const dynKey of ['beisong', 'nansong']) {
      const d = dynasties.find((item) => item.key === dynKey);
      const njNear = ctrl._findNearestSettlement(d.settlements, 118.801, 32.061, 32);
      const njEvs = ctrl._collectPlaceEventsForDynasty(d, 118.801, 32.061, njNear);
      assert(
        !njEvs.some((e) => (e.milestone && e.milestone.site || '').includes('南京应天府')),
        `Jiangsu Nanjing (${dynKey}) must not include Shangqiu 南京应天府 events, got ${JSON.stringify(njEvs.map((e) => e.text))}`
      );
      const sqNear = ctrl._findNearestSettlement(d.settlements, 115.651, 34.411, 32);
      const sqEvs = ctrl._collectPlaceEventsForDynasty(d, 115.651, 34.411, sqNear);
      assert(
        sqEvs.some((e) => (e.milestone && e.milestone.site || '').includes('南京应天府')),
        `Shangqiu (${dynKey}) must retain its 南京应天府 event`
      );
    }

    // 37. Jiangnan / Shanghai historical prefecture & region chronology
    const jnCases = [
      [{ lng: 121.23, lat: 31.03, year: 100 }, '扬州(刺史部)', '会稽郡'],
      [{ lng: 121.23, lat: 31.03, year: 150 }, '扬州(刺史部)', '吴郡'],
      [{ lng: 121.23, lat: 31.03, year: 214 }, null, '吴郡'],
      [{ lng: 121.47, lat: 31.23, year: 383 }, '扬州', '吴郡'],
      [{ lng: 120.62, lat: 31.30, year: 383 }, '扬州', '吴郡'],
      [{ lng: 121.47, lat: 31.23, year: 500 }, '扬州', '吴郡'],
      [{ lng: 120.62, lat: 31.30, year: 500 }, '扬州', '吴郡'],
      [{ lng: 120.75, lat: 30.75, year: 560 }, '扬州', '吴郡'],
      [{ lng: 119.451, lat: 32.18, year: 383 }, '南徐州(侨州)', '南东海郡(侨郡)'],
      [{ lng: 121.47, lat: 31.23, year: 920 }, '两浙(政区)', '苏州'],
      [{ lng: 121.47, lat: 31.23, year: 950 }, '两浙(政区)', '秀州'],
      [{ lng: 121.47, lat: 31.23, year: 1135 }, '两浙路', '秀州'],
      [{ lng: 121.47, lat: 31.23, year: 1200 }, '两浙路', '嘉兴府'],
    ];
    for (const [opts, expReg, expPref] of jnCases) {
      const info = ctrl.inspect(opts);
      assert(
        info && (!expReg || info.regions.includes(expReg)) && info.prefectures.includes(expPref),
        `Expected (${opts.lng}, ${opts.lat}, ${opts.year}) to resolve to ${expReg} / ${expPref}, got regs=${JSON.stringify(info && info.regions)} prefs=${JSON.stringify(info && info.prefectures)}`
      );
    }
    const shLore = (loreData.CITY_LORE || []).find((c) => c.modern === '上海');
    assert(
      shLore && shLore.descZh.includes('会稽郡') && shLore.descZh.includes('华亭县') && shLore.descZh.includes('嘉兴府'),
      'Expected Shanghai CITY_LORE to document Kuaiji Commandery, Huating County, and Jiaxing Fu'
    );

    // 38. Same-prefecture subordinate county retention & P0/P1 prefecture-level city event coverage
    const tangD = dynasties.find((d) => d.key === 'tang');
    const rocD = dynasties.find((d) => d.key === 'roc');
    const hhCoord = [110.0, 27.55];
    const hhTangEvs = ctrl._collectPlaceEventsForDynasty(
      tangD,
      hhCoord[0],
      hhCoord[1],
      ctrl._findNearestSettlement(tangD.settlements, hhCoord[0], hhCoord[1], 170)
    );
    const hhRocEvs = ctrl._collectPlaceEventsForDynasty(
      rocD,
      hhCoord[0],
      hhCoord[1],
      ctrl._findNearestSettlement(rocD.settlements, hhCoord[0], hhCoord[1], 170)
    );
    assert(
      hhTangEvs.some((e) => e.year === 748) && hhRocEvs.some((e) => e.year === 1945),
      `Expected Huaihua to retain same-prefecture subordinate-county events (748 Longbiao & 1945 Zhijiang), got tang=${JSON.stringify(hhTangEvs.map((e) => e.year))} roc=${JSON.stringify(hhRocEvs.map((e) => e.year))}`
    );
    const beisongD = dynasties.find((d) => d.key === 'beisong');
    const yzBeisongEvs = ctrl._collectPlaceEventsForDynasty(
      beisongD,
      119.411,
      32.391,
      ctrl._findNearestSettlement(beisongD.settlements, 119.411, 32.391, 170)
    );
    assert(
      !yzBeisongEvs.some((e) => (e.text || '').includes('梦溪笔谈')),
      'Yangzhou must still exclude neighboring Zhenjiang events after same-prefecture fix'
    );
    const prcDyn = dynasties.find((d) => d.key === 'prc');
    const requiredPrefectures = [
      '兰州', '临汾', '保定', '合肥', '南宁', '济南', '哈尔滨', '呼和浩特', '岳阳', '南阳',
      '张家口', '沧州', '唐山', '吉林', '齐齐哈尔', '丹东', '营口', '铁岭', '呼伦贝尔', '鄂尔多斯',
      '泰州', '宣城', '三明', '萍乡', '鹰潭', '东营',
      '信阳', '恩施', '湘西', '梅州', '汕尾', '百色',
      '自贡', '雅安', '甘孜', '巴中', '安顺', '毕节', '黔东南',
      '丽江', '昭通', '西双版纳', '德宏', '昌都', '海西', '安康',
      '阿克苏', '巴音郭楞', '塔城', '克拉玛依', '台中',
    ];
    for (const cityName of requiredPrefectures) {
      const s = (prcDyn.settlements || []).find((x) => x.modern === cityName || x.ancient === cityName);
      assert(s, `Missing PRC settlement for ${cityName}`);
      let total = 0;
      for (const d of dynasties) {
        const near = ctrl._findNearestSettlement(d.settlements, s.coord[0], s.coord[1], 170);
        total += ctrl._collectPlaceEventsForDynasty(d, s.coord[0], s.coord[1], near).length;
      }
      assert(total >= 1, `Expected ${cityName} to match >= 1 historical event, got ${total}`);
    }
    for (const loreCity of ['兰州', '临汾', '保定']) {
      const cl = (loreData.CITY_LORE || []).find((c) => c.modern === loreCity);
      assert(
        cl && cl.tagZh && cl.tagEn && cl.descZh && cl.descEn,
        `Expected complete bilingual CITY_LORE entry for ${loreCity}`
      );
    }
  }

  // Mobile Place Genealogy suspend/restore when opening an event balloon from a genealogy card
  {
    const prevInnerWidth = sandbox.window.innerWidth;
    const prevIdFn = ctrl._id;
    const prevOpenGenealogy = ctrl._openGenealogy;
    const hadOwnCloseBalloon = Object.prototype.hasOwnProperty.call(ctrl, 'closeMilestoneBalloon');
    const prevCloseBalloon = ctrl.closeMilestoneBalloon;
    const tangD = dynasties.find((d) => d.key === 'tang');
    const tangMs = tangD && tangD.milestones && tangD.milestones.find((m) => m.year === 755);
    assert(tangD && tangMs, 'Expected tang:755 milestone for mobile genealogy restore test');

    let cardHidden = false;
    const mockGenCard = {
      classList: {
        add(c) {
          if (c === 'is-hidden') cardHidden = true;
        },
        remove(c) {
          if (c === 'is-hidden') cardHidden = false;
        },
        contains(c) {
          return c === 'is-hidden' ? cardHidden : false;
        },
        toggle() {},
      },
    };
    const mockGenBody = { scrollTop: 0 };
    const restoredCalls = [];
    try {
      delete ctrl.closeMilestoneBalloon;
      sandbox.window.innerWidth = 375;
      ctrl._id = (id) => {
        if (id === 'genealogy-card') return mockGenCard;
        if (id === 'genealogy-body') return mockGenBody;
        return prevIdFn.call(ctrl, id);
      };
      ctrl.jumpToYear(741);
      const stubReturnPerson = { labelZh: '杜甫', labelEn: 'Du Fu', profile: { zh: '杜甫', en: 'Du Fu' }, eventIdx: 2 };
      ctrl.activeTrace = [108.94, 34.27];
      ctrl.activeTraceLabel = '长安';
      ctrl.genealogyEventsOnly = true;
      ctrl.activeReturnPerson = stubReturnPerson;
      cardHidden = false;

      ctrl._openGenealogy = (lng, lat, label, opts) => {
        restoredCalls.push({ lng, lat, label, opts });
        ctrl.activeTrace = [lng, lat];
        ctrl.activeTraceLabel = label || '';
        ctrl.genealogyEventsOnly = Boolean(opts && opts.eventsOnly);
        ctrl.activeReturnPerson = (opts && opts.returnPerson) || null;
        cardHidden = false;
        if (opts && typeof opts.restoreScrollTop === 'number') {
          mockGenBody.scrollTop = opts.restoreScrollTop;
        }
      };

      const suspended = {
        lng: 108.94,
        lat: 34.27,
        label: '长安',
        returnPerson: stubReturnPerson,
        eventsOnly: true,
        scrollTop: 215,
      };
      ctrl.openMilestoneBalloon(tangD, tangMs, { suspendedGenealogy: suspended });
      assert.strictEqual(ctrl.activeTrace, null, 'Mobile openMilestoneBalloon should close genealogy card');
      assert.strictEqual(cardHidden, true, 'Mobile openMilestoneBalloon should hide genealogy card');
      assert(
        ctrl._suspendedGenealogy && ctrl._suspendedGenealogy.scrollTop === 215,
        'Mobile openMilestoneBalloon should preserve suspendedGenealogy state'
      );

      ctrl.closeMilestoneBalloon({ userDismiss: true });
      assert.strictEqual(restoredCalls.length, 1, 'User dismissing balloon must restore suspended genealogy card');
      assert.strictEqual(restoredCalls[0].label, '长安');
      assert.strictEqual(restoredCalls[0].opts.eventsOnly, true);
      assert.strictEqual(restoredCalls[0].opts.restoreScrollTop, 215);
      assert.strictEqual(restoredCalls[0].opts.returnPerson, stubReturnPerson);
      assert.strictEqual(mockGenBody.scrollTop, 215);
      assert.strictEqual(ctrl._suspendedGenealogy, null, '_suspendedGenealogy must clear after restore');

      // Non-user close (e.g., timeline scrub or opening another view) must NOT resurrect the card
      cardHidden = false;
      ctrl.openMilestoneBalloon(tangD, tangMs, { suspendedGenealogy: suspended });
      ctrl.closeMilestoneBalloon();
      assert.strictEqual(restoredCalls.length, 1, 'Non-user closeMilestoneBalloon must not restore genealogy card');
      assert.strictEqual(ctrl._suspendedGenealogy, null, 'Non-user closeMilestoneBalloon must clear suspended state');
    } finally {
      ctrl._id = prevIdFn;
      ctrl._openGenealogy = prevOpenGenealogy;
      sandbox.window.innerWidth = prevInnerWidth;
      ctrl.closeMilestoneBalloon();
      ctrl.closeGenealogyCard();
      if (hadOwnCloseBalloon) ctrl.closeMilestoneBalloon = prevCloseBalloon;
      else delete ctrl.closeMilestoneBalloon;
    }
  }

  // Regression tests for Place Genealogy & Person Chronicles fixes (8 bug fixes)
  {
    const prevIdFn = ctrl._id;
    const prevSvg = ctrl.svg;
    const prevDoc = sandbox.document;
    const prevSetInterval = sandbox.setInterval;
    const prevClearInterval = sandbox.clearInterval;
    const prevOpenGenealogy = ctrl._openGenealogy;
    const prevOpenPerson = ctrl._openPerson;
    const prevEnsureFullSnaps = ctrl._ensureFullSnapshots;
    const prevEnsureLoreDetail = ctrl._ensureLoreDetail;
    const prevIsLoreDetailLoaded = ctrl._isLoreDetailLoaded;
    const prevJumpToYear = ctrl.jumpToYear;
    const prevStopAutoplay = ctrl.stopAutoplay;
    const prevUpdateAutoplayUi = ctrl._updateAutoplayUi;
    const prevRenderPins = ctrl._renderPersonPinsOverlay;
    const prevRenderCard = ctrl._renderPersonChronicleCard;
    const prevStepPersonEvent = ctrl.stepPersonEvent;
    const prevGrpJourney = ctrl.grpJourney;
    const prevGrpGenealogy = ctrl.grpGenealogy;

    try {
      // 1. Bug 1: dblclick & touch double-tap on .journey-node must not exit Person Chronicle to Place Genealogy
      {
        const svgHandlers = {};
        const stubCache = new Map();
        const mkStubEl = (id) => {
          if (stubCache.has(id)) return stubCache.get(id);
          const el = {
            id,
            dataset: {},
            style: { setProperty() {}, removeProperty() {} },
            classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
            addEventListener() {},
            contains: () => false,
            querySelector: () => null,
            querySelectorAll: () => [],
            getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 700, right: 1000, bottom: 700 }),
            setAttribute() {},
            removeAttribute() {},
          };
          stubCache.set(id, el);
          return el;
        };
        const svgStub = {
          classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
          addEventListener(type, fn) {
            svgHandlers[type] = fn;
          },
          getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 700 }),
          setPointerCapture() {},
          releasePointerCapture() {},
        };
        const traceCalls = [];
        const selectedEvents = [];
        const journeyPinTarget = {
          dataset: { stopIdx: '2', peerIdxs: ',0,2,4,' },
          closest(sel) {
            return sel === '.journey-node' ? this : null;
          },
        };
        const mapBgTarget = {
          dataset: {},
          closest: () => null,
        };
        let activeDocTarget = journeyPinTarget;
        sandbox.document = {
          elementFromPoint: () => activeDocTarget,
          elementsFromPoint: () => [activeDocTarget],
          createElement: () => mkStubEl('dyn'),
          addEventListener() {},
          body: mkStubEl('body'),
        };
        const bindSandboxCtrl = Object.assign(Object.create(Object.getPrototypeOf(ctrl)), {
          ...ctrl,
          svg: svgStub,
          milestoneBalloon: mkStubEl('milestone-balloon'),
          hoverTip: mkStubEl('hover-tip'),
          camera: { x: 0, y: 0, w: 1000, h: 700, zoom: 1 },
          activePointers: new Map(),
          activePerson: { profile: { key: 'libai', zh: '李白', en: 'Li Bai' }, events: [{}, {}, {}, {}, {}] },
          activePersonEventIdx: 0,
          _id: (id) => mkStubEl(id),
          _attachQuickSearchListeners: () => {},
          _bindScrubberDrag: () => {},
          _bindScrubberNavigator: () => {},
          _recordGestureClick: () => {},
          _clearQuickSearchInput: () => {},
          _syncScrubberUi: () => {},
          _applyCamera: () => {},
          _scheduleCameraUpdate: () => {},
          _cancelCameraAnimation: () => {},
          _clientToSvgPoint: (x, y) => [x, y],
          _findNearestTouchNode: () => ({ settlementEl: null, milestoneEl: null }),
          _findNearestPersonPin: () => (activeDocTarget === journeyPinTarget ? journeyPinTarget : null),
          selectPersonEvent: (idx) => {
            bindSandboxCtrl.activePersonEventIdx = idx;
            selectedEvents.push(idx);
          },
          _openGenealogy: (lng, lat) => traceCalls.push([lng, lat]),
        });
        bindSandboxCtrl._attachListeners();
        assert(typeof svgHandlers.dblclick === 'function' && typeof svgHandlers.pointerup === 'function');

        // Desktop dblclick on .journey-node must be ignored (even if grpJourney rebuild detaches target onto mapBgTarget)
        svgHandlers.dblclick({ clientX: 500, clientY: 350, target: journeyPinTarget });
        assert.strictEqual(traceCalls.length, 0, 'Desktop dblclick on .journey-node must not open genealogy');

        // Touch double-tap on .journey-node must cycle peer stops instead of opening genealogy
        svgHandlers.pointerup({ pointerType: 'touch', pointerId: 1, clientX: 500, clientY: 350, target: journeyPinTarget });
        svgHandlers.pointerup({ pointerType: 'touch', pointerId: 1, clientX: 500, clientY: 350, target: journeyPinTarget });
        assert.strictEqual(traceCalls.length, 0, 'Touch double-tap on .journey-node must not open genealogy');
        assert.deepStrictEqual(selectedEvents, [2, 4], 'Touch double-tap on .journey-node must cycle co-city stops');

        // Immediate dblclick after journey pin pointerup with target fallen through to mapBgTarget must also be ignored
        svgHandlers.dblclick({ clientX: 500, clientY: 350, target: mapBgTarget });
        assert.strictEqual(traceCalls.length, 0, 'dblclick immediately following journey-pin pointerup must not open genealogy');
        bindSandboxCtrl._lastJourneyPinClickTime = 0;

        // Touch double-tap on empty map space still opens genealogy
        activeDocTarget = mapBgTarget;
        svgHandlers.pointerup({ pointerType: 'touch', pointerId: 2, clientX: 400, clientY: 300, target: mapBgTarget });
        svgHandlers.pointerup({ pointerType: 'touch', pointerId: 2, clientX: 400, clientY: 300, target: mapBgTarget });
        assert.strictEqual(traceCalls.length, 1, 'Touch double-tap on empty map must still open genealogy');
      }

      // 2. Bug 2: _collectPlaceEventsForDynasty must not drop unrelated same-year journey stops
      {
        const tangD = dynasties.find((d) => d.key === 'tang');
        const caCoord = [108.94, 34.26];
        const caNear = ctrl._findNearestSettlement(tangD.settlements, caCoord[0], caCoord[1], 170);
        const caEvs = ctrl._collectPlaceEventsForDynasty(tangD, caCoord[0], caCoord[1], caNear);
        assert(
          caEvs.some((e) => e.year === 627 && String(e.text || '').includes('玄奘')),
          'Chang’an 627 CE must retain 玄奘 departure alongside 贞观 milestone'
        );
        assert(
          caEvs.some((e) => e.year === 742 && String(e.text || '').includes('李白')),
          'Chang’an 742 CE must retain 李白 arrival alongside 天宝 milestone'
        );
        assert.strictEqual(
          caEvs.filter((e) => e.year === 645 && String((e.milestone && e.milestone.headline) || e.text || '').includes('玄奘')).length,
          1,
          'Chang’an 645 CE 玄奘 translation return must remain deduplicated'
        );

        const bsD = dynasties.find((d) => d.key === 'beisong');
        const kfCoord = [114.31, 34.8];
        const kfNear = ctrl._findNearestSettlement(bsD.settlements, kfCoord[0], kfCoord[1], 170);
        const kfEvs = ctrl._collectPlaceEventsForDynasty(bsD, kfCoord[0], kfCoord[1], kfNear);
        assert.strictEqual(
          kfEvs.filter((e) => e.year === 1057 && String((e.milestone && e.milestone.headline) || e.text || '').includes('苏轼')).length,
          1,
          'Kaifeng 1057 CE 苏轼 jinshi exam must remain deduplicated'
        );
      }

      // 3. Bug 3 & Bug 7: _returnStoryState leak/round-trip + 沿革 › labelEn & no duplicate 南京
      {
        const mockElems = {};
        const mkDom = (id) => {
          const listeners = {};
          const cls = new Set();
          return (mockElems[id] = {
            id,
            innerHTML: '',
            textContent: '',
            scrollTop: 0,
            scrollHeight: 0,
            clientHeight: 100,
            children: [],
            dataset: {},
            style: { setProperty() {} },
            classList: {
              add: (...xs) => xs.forEach((x) => cls.add(x)),
              remove: (...xs) => xs.forEach((x) => cls.delete(x)),
              toggle: (x, f) => (typeof f === 'boolean' ? (f ? cls.add(x) : cls.delete(x)) : cls.has(x) ? cls.delete(x) : cls.add(x)),
              contains: (x) => cls.has(x),
            },
            addEventListener(type, fn) {
              (listeners[type] = listeners[type] || []).push(fn);
            },
            click() {
              (listeners.click || []).forEach((fn) => fn({ stopPropagation() {} }));
            },
            appendChild(ch) {
              this.children.push(ch);
            },
            querySelector(sel) {
              if (sel === '.gen-ev-toggle' || sel === '.person-place-btn') return null;
              return null;
            },
            querySelectorAll: () => [],
          });
        };
        [
          'genealogy-card',
          'genealogy-heading',
          'genealogy-sub',
          'genealogy-lore',
          'genealogy-timeline',
          'genealogy-body',
          'genealogy-foot',
          'txt-genealogy-kicker',
          'viewport-frame',
          'act-person-overview',
        ].forEach(mkDom);
        let nextClickFn = null;
        let retPersonClickFn = null;
        let dotClickFn = null;
        const createdRows = [];
        sandbox.document = {
          createElement: () => {
            const rowListeners = {};
            let placeBtnProxy = null;
            const row = {
              className: '',
              dataset: {},
              style: { setProperty() {} },
              _innerHTML: '',
              get innerHTML() {
                return this._innerHTML;
              },
              set innerHTML(v) {
                this._innerHTML = v;
              },
              classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
              addEventListener(type, fn) {
                rowListeners[type] = fn;
              },
              click() {
                if (rowListeners.click) rowListeners.click({ stopPropagation() {} });
              },
              querySelector(sel) {
                if (sel === '.person-place-btn' && row._innerHTML.includes('person-place-btn')) {
                  if (!placeBtnProxy) {
                    let placeBtnClick = null;
                    placeBtnProxy = {
                      addEventListener(type, fn) {
                        if (type === 'click') placeBtnClick = fn;
                      },
                      click() {
                        if (placeBtnClick) placeBtnClick({ stopPropagation() {} });
                      },
                    };
                  }
                  return placeBtnProxy;
                }
                return null;
              },
              querySelectorAll(sel) {
                const actor = sel === '.story-inline-person' && this.innerHTML.match(/data-actor-key="([^"]+)"/);
                if (!actor) return [];
                const link = mkDom(`story-actor-${this.dataset.evIdx}`);
                link.dataset.actorKey = actor[1];
                return [link];
              },
              scrollIntoView() {},
            };
            createdRows.push(row);
            return row;
          },
        };
        ctrl._id = (id) => {
          if (id === 'act-return-person') {
            return {
              addEventListener(type, fn) {
                if (type === 'click') retPersonClickFn = fn;
              },
            };
          }
          if (id === 'person-step-dots') {
            return {
              classList: { add() {}, remove() {} },
              innerHTML: '',
              querySelectorAll() {
                return [
                  {
                    dataset: { stepIdx: '1' },
                    addEventListener(type, fn) {
                      if (type === 'click') dotClickFn = fn;
                    },
                  },
                ];
              },
            };
          }
          return mockElems[id] || null;
        };
        mockElems['genealogy-foot'].querySelector = (sel) => {
          if (sel === '#act-person-next') {
            return {
              addEventListener(type, fn) {
                if (type === 'click') nextClickFn = fn;
              },
            };
          }
          if (sel === '#act-person-play') return { addEventListener() {} };
          return null;
        };
        ctrl.grpJourney = { innerHTML: '' };
        ctrl.grpGenealogy = { innerHTML: '' };
        ctrl._renderPersonPinsOverlay = () => {};

        // A story opened at a specific stop reuses its actor links after stepping.
        const backToStory = mkDom('act-return-story');
        assert(ctrl.openPersonChronicle('anshi', 1));
        nextClickFn();
        assert.strictEqual(ctrl.activePersonEventIdx, 2);
        mockElems['story-actor-2'].click();
        assert(!ctrl.activePerson.profile.isStory);
        backToStory.click();
        assert.strictEqual(ctrl.activePerson.profile.key, 'anshi');
        assert.strictEqual(ctrl.activePersonEventIdx, 2, 'Returning from an actor must restore the selected stop');

        // Story -> actor -> closeGenealogyCard -> open unrelated person must NOT leak _returnStoryState
        ctrl._returnStoryState = { key: 'chibi', zh: '赤壁之战', en: 'Battle of Red Cliffs', stopIdx: 2 };
        ctrl.openPersonChronicle('caocao', {
          returnStory: { key: 'chibi', zh: '赤壁之战', en: 'Battle of Red Cliffs', stopIdx: 2 },
        });
        assert(
          mockElems['genealogy-sub'].innerHTML.includes('act-return-story'),
          'Actor opened with returnStory must render #act-return-story'
        );
        ctrl.closeGenealogyCard();
        assert.strictEqual(ctrl._returnStoryState, null, 'closeGenealogyCard must clear _returnStoryState');
        assert(ctrl.openPersonChronicle('sushi', -1));
        assert(
          !mockElems['genealogy-sub'].innerHTML.includes('act-return-story'),
          'Opening unrelated person after closing story actor must not show stale #act-return-story'
        );

        // Round-trip: person with returnMilestone -> 沿革 › -> ‹ 返回人物 must preserve returnMilestone
        createdRows.length = 0;
        ctrl.openPersonChronicle('zhuyuanzhang', {
          returnMilestone: { dynastyKey: 'ming', year: 1368, mIdx: 0 },
        });
        const yingtianRow = createdRows.find((r) => r.innerHTML.includes('应天府'));
        assert(yingtianRow, 'Expected Zhu Yuanzhang chronicle to include 应天府');
        const placeBtn = yingtianRow.querySelector('.person-place-btn');
        assert(placeBtn);
        placeBtn.click();
        assert(
          typeof retPersonClickFn === 'function',
          'Expected #act-return-person click listener on genealogy card opened from person'
        );
        retPersonClickFn({ stopPropagation() {} });
        assert(
          ctrl.activePerson &&
            ctrl.activePersonEventIdx >= 0 &&
            ctrl._returnMilestoneState &&
            ctrl._returnMilestoneState.year === 1368 &&
            mockElems['genealogy-sub'].innerHTML.includes('act-return-milestone'),
          'Returning from Place Genealogy must restore both eventIdx and _returnMilestoneState pill'
        );

        // Bug 7: Parenthetical siteZh ("应天府（南京）") must not produce "应天府（南京） · 江苏省 · 今南京" and must use labelEn in English
        ctrl.locale = 'zh';
        ctrl.openGenealogyAt(118.8, 32.06, '应天府（南京）');
        assert(
          !mockElems['genealogy-heading'].textContent.includes('今南京'),
          `Parenthetical site label must not duplicate 今南京, got: ${mockElems['genealogy-heading'].textContent}`
        );
        ctrl.locale = 'en';
        ctrl.openGenealogyAt(118.8, 32.06, '应天府', { labelEn: 'Yingtian' });
        assert(
          mockElems['genealogy-heading'].textContent.startsWith('Yingtian'),
          `English genealogy heading from person place link must use labelEn, got: ${mockElems['genealogy-heading'].textContent}`
        );
        ctrl.locale = 'zh';

        // Bug 6: Manual navigation stops personTimer and syncs _updateAutoplayUi
        sandbox.setInterval = () => 999;
        sandbox.clearInterval = () => {};
        let uiSyncCount = 0;
        ctrl._updateAutoplayUi = () => {
          uiSyncCount++;
        };
        ctrl.openPersonChronicle('sushi', 0);
        ctrl.personTimer = 999;
        uiSyncCount = 0;
        createdRows[createdRows.length - 1].click();
        assert.strictEqual(ctrl.personTimer, null, 'Clicking chronicle row must stop personTimer');
        assert(uiSyncCount >= 1, 'Stopping personTimer on row click must call _updateAutoplayUi');

        ctrl.personTimer = 999;
        uiSyncCount = 0;
        nextClickFn();
        assert.strictEqual(ctrl.personTimer, null, 'Clicking #act-person-next must stop personTimer');
        assert(uiSyncCount >= 1);

        if (dotClickFn) {
          ctrl.personTimer = 999;
          uiSyncCount = 0;
          dotClickFn();
          assert.strictEqual(ctrl.personTimer, null, 'Clicking .psd-dot must stop personTimer');
          assert(uiSyncCount >= 1);
        }

        ctrl.personTimer = 999;
        uiSyncCount = 0;
        ctrl.stopAutoplay = () => {};
        ctrl.stepPersonEvent = () => {};
        ctrl.stepTimelineNode(1);
        assert.strictEqual(ctrl.personTimer, null, 'stepTimelineNode must clear personTimer');
        assert(uiSyncCount >= 1, 'stepTimelineNode clearing personTimer must call _updateAutoplayUi');
      }

      // 4. Bug 4: jumpToYear must skip _openGenealogy during isScrubbing
      {
        const genCalls = [];
        const mockGenCard = { classList: { contains: () => false } };
        const scrubCtrl = Object.assign(Object.create(Object.getPrototypeOf(ctrl)), {
          ...ctrl,
          snapshotCache: {},
          dynastyIdx: ctrl._findDynastyIndex(750),
          year: 750,
          grpSettlements: { firstChild: true },
          grpGhostDiff: { innerHTML: '' },
          milestoneBalloon: { innerHTML: '', classList: { add() {}, remove() {}, contains: () => true } },
          _id: (id) => (id === 'genealogy-card' ? mockGenCard : null),
          _openGenealogy: (...args) => genCalls.push(args),
          _runWithDeferredTypography: (fn) => fn(),
          _renderDynasty: () => {},
          _renderChroniclePane: () => {},
          _renderPolitiesAndPrefectures: () => {},
          _renderLegendBox: () => {},
          _renderSettlements: () => {},
          _renderCorridors: () => {},
          _buildTerrainRivers: () => {},
          _updateMilestoneStates: () => {},
          _highlightCurrentMilestone: () => {},
          _syncAutoMilestoneBalloon: () => {},
          _revealScrubberYear: () => {},
          _syncScrubberUi: () => {},
          _clearQuickSearchInput: () => {},
          _scheduleUrlSync: () => {},
          activeTrace: [108.94, 34.26],
          isScrubbing: true,
        });
        Object.getPrototypeOf(ctrl).jumpToYear.call(scrubCtrl, 755);
        assert.strictEqual(genCalls.length, 0, 'jumpToYear must skip _openGenealogy while isScrubbing is true');
        scrubCtrl.isScrubbing = false;
        Object.getPrototypeOf(ctrl).jumpToYear.call(scrubCtrl, 756);
        assert.strictEqual(genCalls.length, 1, 'jumpToYear must sync _openGenealogy when not scrubbing');
      }

      // 5. Bug 5: Lazy-load reload preserves scroll/fromYearSync (genealogy) & active stop (person)
      {
        const mkStubNode = () => ({
          innerHTML: '',
          textContent: '',
          scrollTop: 0,
          scrollHeight: 0,
          clientHeight: 100,
          children: [],
          classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
          addEventListener() {},
          appendChild(ch) { this.children.push(ch); },
          querySelector: () => null,
          querySelectorAll: () => [],
        });
        const lazyElems = {};
        for (const id of [
          'genealogy-card',
          'genealogy-heading',
          'genealogy-sub',
          'genealogy-lore',
          'genealogy-timeline',
          'genealogy-body',
          'genealogy-foot',
          'txt-genealogy-kicker',
          'viewport-frame',
        ]) {
          lazyElems[id] = mkStubNode();
        }
        sandbox.document = { createElement: () => mkStubNode() };
        ctrl._id = (id) => lazyElems[id] || null;
        ctrl.grpGenealogy = { innerHTML: '' };
        ctrl.grpJourney = { innerHTML: '' };

        const reloadCalls = [];
        let resolveSnap = null;
        let resolveLore = null;
        ctrl._fullSnapshotsLoaded = false;
        ctrl._isLoreDetailLoaded = () => false;
        ctrl._ensureFullSnapshots = () => new Promise((r) => { resolveSnap = r; });
        ctrl._ensureLoreDetail = () => new Promise((r) => { resolveLore = r; });
        ctrl.activeTrace = [118.8, 32.06];
        ctrl.activeTraceLabel = '应天府';
        ctrl.activeTraceLabelEn = 'Yingtian';
        const origOpenGen = Object.getPrototypeOf(ctrl).openGenealogyAt;
        let callCount = 0;
        ctrl.openGenealogyAt = function (...args) {
          callCount++;
          if (callCount === 1) return origOpenGen.apply(this, args);
          reloadCalls.push(args);
        };
        ctrl.openGenealogyAt(118.8, 32.06, '应天府', { eventsOnly: true, labelEn: 'Yingtian' });
        resolveSnap();
        resolveLore();
        await Promise.resolve();
        await Promise.resolve();
        assert.strictEqual(reloadCalls.length, 2, 'Expected both lazy promises to trigger genealogy reload');
        for (const call of reloadCalls) {
          assert.strictEqual(call[3].fromYearSync, true, 'Lazy genealogy reload must set fromYearSync: true');
          assert.strictEqual(call[3].preserveScroll, true, 'Lazy genealogy reload must set preserveScroll: true');
          assert.strictEqual(call[3].eventsOnly, undefined, 'Lazy genealogy reload must not force stale eventsOnly');
          assert.strictEqual(call[3].labelEn, 'Yingtian', 'Lazy genealogy reload must preserve labelEn');
        }
        delete ctrl.openGenealogyAt;

        // Person lazy-reload preserves active stop when user navigated, but resolves initialIdx on cold deep-link
        let resolvePersonLore = null;
        ctrl._fullSnapshotsLoaded = true;
        ctrl._ensureLoreDetail = () => new Promise((r) => { resolvePersonLore = r; });
        ctrl._isLoreDetailLoaded = () => false;
        ctrl._renderPersonPinsOverlay = () => {};
        ctrl._renderPersonChronicleCard = () => {};
        ctrl.openPersonChronicle('sushi', 0);
        const pickedEv = ctrl.activePerson.events[2];
        ctrl.activePersonEventIdx = 2;
        ctrl._isLoreDetailLoaded = () => true;
        resolvePersonLore();
        await Promise.resolve();
        assert(
          ctrl.activePersonEventIdx >= 0 &&
            ctrl.activePerson.events[ctrl.activePersonEventIdx].year === pickedEv.year &&
            ctrl.activePerson.events[ctrl.activePersonEventIdx].siteZh === pickedEv.siteZh,
          'Person lazy-reload must preserve user-selected stop instead of resetting to initialIdx'
        );

        // Cold deep-link (?person=libai&stop=0) without user navigation must re-resolve stop 0 after hydration
        let resolveColdLore = null;
        const preEv = { year: 742, siteZh: '长安', personKey: 'libai', dynasty: ctrl.dynasties[0] };
        const hydratedStop0 = { year: 725, siteZh: '蜀中', personKey: 'libai', dynasty: ctrl.dynasties[0] };
        const libaiProf = ctrl._resolvePersonProfile('libai');
        let hydratedFlag = false;
        const prevBuildTracks = ctrl._buildPersonTracksAndEvents;
        ctrl._isLoreDetailLoaded = () => hydratedFlag;
        ctrl._ensureLoreDetail = () => new Promise((r) => { resolveColdLore = r; });
        ctrl._buildPersonTracksAndEvents = () => ({
          profile: libaiProf,
          profiles: [libaiProf],
          isMulti: false,
          tracks: [],
          events: hydratedFlag ? [hydratedStop0, preEv] : [preEv],
        });
        ctrl.openPersonChronicle('libai', 0);
        assert.strictEqual(ctrl.activePersonEventIdx, 0);
        hydratedFlag = true;
        resolveColdLore();
        await Promise.resolve();
        assert.strictEqual(ctrl.activePersonEventIdx, 0, 'Cold deep-link must resolve to hydrated stop 0');
        assert.strictEqual(
          ctrl.activePerson.events[0].year,
          725,
          'Cold deep-link must land on hydrated journey stop 0 (725 CE) rather than staying on pre-lore milestone'
        );
        ctrl._buildPersonTracksAndEvents = prevBuildTracks;
      }

      // 6. Bug 8: South China Sea fallback text must not leak onto Lingdingyang (零丁洋)
      {
        const lingdingBanner = ctrl._resolvePlaceLoreBanner(113.8, 22.42, null, '珠江口伶仃洋', []);
        assert(
          !lingdingBanner || !String(lingdingBanner.desc || '').includes('南海诸岛海域重镇'),
          `Non-South-China-Sea place must not emit 南海诸岛海域重镇 fallback, got: ${JSON.stringify(lingdingBanner)}`
        );
        const sanshaBanner = ctrl._resolvePlaceLoreBanner(112.331, 16.831, null, '三沙', []);
        assert(
          sanshaBanner && String(sanshaBanner.desc || '').includes('南海诸岛海域重镇'),
          'Sansha must still retain 南海诸岛海域重镇 fallback'
        );
      }
    } finally {
      ctrl._id = prevIdFn;
      ctrl.svg = prevSvg;
      sandbox.document = prevDoc;
      sandbox.setInterval = prevSetInterval;
      sandbox.clearInterval = prevClearInterval;
      ctrl._openGenealogy = prevOpenGenealogy;
      ctrl._openPerson = prevOpenPerson;
      ctrl._ensureFullSnapshots = prevEnsureFullSnaps;
      ctrl._ensureLoreDetail = prevEnsureLoreDetail;
      ctrl._isLoreDetailLoaded = prevIsLoreDetailLoaded;
      ctrl.jumpToYear = prevJumpToYear;
      ctrl.stopAutoplay = prevStopAutoplay;
      ctrl._updateAutoplayUi = prevUpdateAutoplayUi;
      ctrl._renderPersonPinsOverlay = prevRenderPins;
      ctrl._renderPersonChronicleCard = prevRenderCard;
      ctrl.stepPersonEvent = prevStepPersonEvent;
      ctrl.grpJourney = prevGrpJourney;
      ctrl.grpGenealogy = prevGrpGenealogy;
      ctrl._fullSnapshotsLoaded = true;
      ctrl.isScrubbing = false;
      ctrl.locale = 'zh';
      ctrl.closeGenealogyCard();
    }
  }

  // CUJ 42: Place Genealogy nearest-region fallback must not leak across polities, Warring States, or distant frontiers
  {
    const getDyn = (k) => dynasties.find((d) => d.key === k);

    // 1. Warring States -365 (s_zhanguo_a1): Chu/Shu territories outside sparse commandery polygons stay clean
    for (const [name, lng, lat, expPolity] of [
      ['合肥', 117.27, 31.86, '楚'],
      ['南昌', 115.86, 28.68, '楚'],
      ['长沙', 112.94, 28.23, '楚'],
      ['成都', 104.07, 30.67, '蜀'],
    ]) {
      const hit = ctrl._resolveEraPlaceAt(lng, lat, getDyn('zhanguo'), snapshots.s_zhanguo_a1, null, undefined, -365);
      assert.strictEqual(hit.polity, expPolity, `-365 ${name} must resolve polity ${expPolity}`);
      assert.strictEqual(
        hit.regionObjs.length,
        0,
        `-365 ${name} must not snap to distant commandery (got ${hit.regionObjs.map((r) => r.title).join(',')})`
      );
    }
    // Positive controls in Warring States (direct polygon hits)
    const xa365 = ctrl._resolveEraPlaceAt(108.94, 34.26, getDyn('zhanguo'), snapshots.s_zhanguo_a1, null, undefined, -365);
    assert(xa365.polity === '秦' && xa365.regionObjs.some((r) => r.title === '关中（内史）'), '-365 西安 must retain 关中（内史）');
    const cz365 = ctrl._resolveEraPlaceAt(113.12, 36.19, getDyn('zhanguo'), snapshots.s_zhanguo_a1, null, undefined, -365);
    assert(cz365.polity === '韩' && cz365.regionObjs.some((r) => r.title === '上党郡'), '-365 长治 must retain 上党郡');
    const cd310 = ctrl._resolveEraPlaceAt(104.07, 30.67, getDyn('zhanguo'), snapshots.s_zhanguo_b0, null, undefined, -310);
    assert(cd310.polity === '秦' && cd310.regionObjs.some((r) => r.title === '蜀郡'), '-310 成都 must retain 蜀郡');

    // 2. Early Northern Song Ten Kingdoms must not snap to Song circuits
    const sy962 = ctrl._resolveEraPlaceAt(109.51, 18.25, getDyn('beisong'), snapshots.s_beisong_a0, null, undefined, 962);
    assert(sy962.polity === '南汉' && sy962.regionObjs.length === 0, 's_beisong_a0 三亚 (南汉) must not snap to Song circuit');
    const fz965 = ctrl._resolveEraPlaceAt(119.3, 26.08, getDyn('beisong'), snapshots.s_beisong_a, null, undefined, 965);
    assert(fz965.polity === '吴越' && fz965.regionObjs.length === 0, 's_beisong_a 福州 (吴越) must not snap to Song circuit');

    // 3. Distant frontier points (> 0.55°) must not snap to faraway regions
    for (const [dk, sk, yr, name, lng, lat] of [
      ['qing', 's_qing_1755', 1755, '托克马克', 75.3, 42.8],
      ['qing', 's_qing_e', 1800, '包头', 109.84, 40.66],
      ['ming', 's_ming_0c', 1403, '抚顺', 123.96, 41.88],
      ['tang', 's_tang_c', 760, '辽源', 125.1, 42.9],
    ]) {
      const hit = ctrl._resolveEraPlaceAt(lng, lat, getDyn(dk), snapshots[sk], null, undefined, yr);
      assert.strictEqual(
        hit.regionObjs.length,
        0,
        `${sk} ${name} must not snap to distant region (got ${hit.regionObjs.map((r) => r.title).join(',')})`
      );
    }

    // 4. Same-polity guard & valid coastal/border slivers & Han/Jin Hainan -> 交州
    const hc950 = ctrl._resolveEraPlaceAt(108.091, 24.691, getDyn('wudai'), snapshots.s_wudai_d, null, undefined, 950);
    assert(hc950.polity === '马楚' && hc950.regionObjs.length === 0, 's_wudai_d 河池 (马楚) must not cross-snap to South Han 岭南');

    const zh250 = ctrl._resolveEraPlaceAt(113.57, 22.27, getDyn('sanguo'), snapshots.s_sanguo, null, undefined, 250);
    assert(zh250.polity === '吴' && zh250.regionObjs.some((r) => r.title === '交州'), 's_sanguo 珠海 must still bridge coastal sliver to 交州');
    const gy250 = ctrl._resolveEraPlaceAt(106.24, 36.01, getDyn('sanguo'), snapshots.s_sanguo, null, undefined, 250);
    assert(gy250.polity === '魏' && gy250.regionObjs.some((r) => r.title === '雍州'), 's_sanguo 固原 must still bridge border sliver to 雍州');

    for (const [dk, sk, yr, expectedReg] of [
      ['xihan', 's_xihan_b', -100, '交趾刺史部'],
      ['donghan', 's_donghan', 100, '交趾刺史部'],
      ['dongjin', 's_dongjin_c', 383, '交州'],
    ]) {
      for (const [city, lng, lat] of [
        ['三亚', 109.51, 18.25],
        ['海口', 110.33, 20.03],
      ]) {
        const hit = ctrl._resolveEraPlaceAt(lng, lat, getDyn(dk), snapshots[sk], null, undefined, yr);
        assert(
          hit.regionObjs.some((r) => r.title === expectedReg),
          `${sk} ${city} must map to ${expectedReg} (got ${hit.regionObjs.map((r) => r.title).join(',')})`
        );
      }
    }
  }

  // 23aa. Regression guard: Weifang vs Linzi/Qingzhou, neighboring-city override, and Changting (汀州) vs Longyan (新罗/龙岩州)
  {
    const rocWf = rocDyn.settlements.find((s) => s.ancient === '潍坊');
    const prcWf = prcDyn.settlements.find((s) => s.ancient === '潍坊');
    assert(
      rocWf &&
        prcWf &&
        ctrl.projector.greatCircleKm(rocWf.coord, [119.16, 36.71]) < 5 &&
        ctrl.projector.greatCircleKm(prcWf.coord, [119.16, 36.71]) < 5 &&
        ctrl.projector.greatCircleKm(prcWf.coord, [118.48, 36.68]) > 50,
      'ROC and PRC Weifang must be located at Weifang downtown (~[119.16, 36.71]), >50 km east of Qingzhou'
    );

    for (const [label, lng, lat, expectMod] of [
      ['临淄', 118.351, 36.821, '淄博'],
      ['邺城', 114.351, 36.321, '邯郸·临漳'],
      ['钟离', 117.56, 32.87, '滁州·凤阳'],
    ]) {
      const prcHit = ctrl._resolveEraPlaceAt(lng, lat, prcDyn, null, null, undefined, 2026);
      assert(
        prcHit.near && prcHit.near.s && prcHit.near.s.ancient === expectMod,
        `PRC trace for ${label} must resolve modern city to "${expectMod}", got ${prcHit.near && prcHit.near.s && prcHit.near.s.ancient}`
      );
    }

    const tingHit = ctrl.resolvePlace('汀州', 1927);
    const longyanHit = ctrl.resolvePlace('龙岩', 1927);
    assert(
      tingHit &&
        longyanHit &&
        ctrl.projector.greatCircleKm(tingHit.coord, [116.36, 25.84]) < 5 &&
        ctrl.projector.greatCircleKm(longyanHit.coord, [117.02, 25.08]) < 5 &&
        ctrl.projector.greatCircleKm(tingHit.coord, longyanHit.coord) > 90,
      'Searching 汀州 (Changting) and 龙岩 (Xinluo) must resolve to separate sites >90 km apart'
    );

    for (const [dk, ancName] of [
      ['tang', '汀州'],
      ['beisong', '汀州'],
      ['nansong', '汀州'],
      ['yuan', '汀州路'],
      ['ming', '汀州府'],
      ['qing', '汀州府'],
    ]) {
      const st = (dynasties.find((d) => d.key === dk).settlements || []).find((s) => s.ancient === ancName);
      assert(
        st &&
          ctrl.projector.greatCircleKm(st.coord, [116.36, 25.84]) < 5 &&
          st.modern === '龙岩·长汀',
        `${dk} ${ancName} must be placed at Changting [116.36, 25.84] with modern="龙岩·长汀"`
      );
    }

    if (!FAST_MODE) {
      for (const [dk, sk, yr, changtingPref, longyanPref] of [
        ['beisong', 's_beisong_b0', 1076, '汀州', '漳州'],
        ['nansong', 's_nansong_b', 1165, '汀州', '漳州'],
        ['yuan', 's_yuan_a', 1300, '汀州路', '漳州路'],
        ['ming', 's_ming_a', 1500, '汀州府', '漳州府'],
        ['qing', 's_qing_a', 1750, '汀州府', '龙岩州'],
      ]) {
        const dyn = dynasties.find((d) => d.key === dk);
        const ctHit = ctrl._resolveEraPlaceAt(116.36, 25.84, dyn, snapshots[sk], null, undefined, yr);
        const lyHit = ctrl._resolveEraPlaceAt(117.02, 25.08, dyn, snapshots[sk], null, undefined, yr);
        assert(
          ctHit.prefObjs.some((p) => p.title === changtingPref) &&
            lyHit.prefObjs.some((p) => p.title === longyanPref),
          `${sk}: Changting must fall in ${changtingPref} and Longyan in ${longyanPref}`
        );
      }

      const qzBanner = ctrl._resolvePlaceLoreBanner(118.48, 36.68, null, '潍坊·青州', null);
      assert(
        qzBanner &&
          qzBanner.badge === '城池形胜' &&
          !qzBanner.tag.includes('临淄') &&
          !qzBanner.desc.includes('稷下学宫'),
        `Qingzhou lore banner must not be hijacked by Zibo/Linzi CITY_LORE, got ${JSON.stringify(qzBanner)}`
      );
      const wfBanner = ctrl._resolvePlaceLoreBanner(119.16, 36.71, null, '潍坊', null);
      assert(
        wfBanner && !wfBanner.desc.includes('齐郡·齐郡'),
        `Weifang lore banner must deduplicate identical region/prefecture titles, got ${JSON.stringify(wfBanner)}`
      );
    }

    const qingLongyan = (dynasties.find((d) => d.key === 'qing').settlements || []).find(
      (s) => s.ancient === '龙岩州'
    );
    assert(
      qingLongyan && qingLongyan.appear === 1734,
      'Qing 龙岩州 must carry appear: 1734 (Yongzheng 12)'
    );
  }

  // 23ab. Regression guard: 30 PRC municipal downtowns sit inside expected provinces, separated from subordinate county seats, with zero pre-modern PRC mismatches
  {
    const expectedPrcProvs = [
      ['赤峰', '内蒙古'], ['锡林郭勒', '内蒙古'], ['阿里', '西藏'], ['日喀则', '西藏'],
      ['抚顺', '辽宁'], ['忻州', '山西'], ['定西', '甘肃'], ['烟台', '山东'],
      ['通化', '吉林'], ['牡丹江', '黑龙江'], ['绵阳', '四川'], ['湛江', '广东'],
      ['南平', '福建'], ['济宁', '山东'], ['驻马店', '河南'], ['伊犁', '新疆'],
      ['茂名', '广东'], ['张家口', '河北'], ['周口', '河南'], ['运城', '山西'],
      ['北海', '广西'], ['淮南', '安徽'], ['宝鸡', '陕西'], ['江门', '广东'],
      ['吴忠', '宁夏'], ['马鞍山', '安徽'], ['三亚', '海南'], ['红河', '云南'],
      ['黄山', '安徽'], ['葫芦岛', '辽宁'],
    ];
    for (const [city, provPrefix] of expectedPrcProvs) {
      const st = prcDyn.settlements.find((s) => s.ancient === city);
      assert(st, `Missing PRC settlement ${city}`);
      const loc = ctrl._resolveModernLocationAt(st.coord[0], st.coord[1]);
      assert(
        loc.inModernChina && loc.modernTitle.includes(provPrefix),
        `PRC ${city} at ${JSON.stringify(st.coord)} must lie inside ${provPrefix}, got ${JSON.stringify(loc)}`
      );
    }

    const sepChecks = [
      ['赤峰', 'wudai', '上京临潢府', 150],
      ['锡林郭勒', 'yuan', '上都', 150],
      ['阿里', 'tang', '象雄', 120],
      ['日喀则', 'yuan', '萨迦', 80],
      ['烟台', 'tang', '登州', 60],
      ['济宁', 'zhanguo', '曲阜', 35],
      ['三亚', 'qing', '崖州', 30],
      ['抚顺', 'ming', '赫图阿拉', 60],
    ];
    for (const [prcCity, dk, ancCity, minKm] of sepChecks) {
      const pSt = prcDyn.settlements.find((s) => s.ancient === prcCity);
      const aSt = (dynasties.find((d) => d.key === dk).settlements || []).find((s) => s.ancient === ancCity);
      assert(pSt && aSt, `Missing pair ${prcCity} / ${dk}:${ancCity}`);
      const dKm = ctrl.projector.greatCircleKm(pSt.coord, aSt.coord);
      assert(
        dKm > minKm,
        `Expected PRC ${prcCity} and ${dk}:${ancCity} to be >${minKm} km apart, got ${dKm.toFixed(1)} km`
      );
    }

    for (const d of dynasties) {
      if (d.key === 'roc' || d.key === 'prc') continue;
      for (const s of d.settlements || []) {
        if (!s.modern || !s.coord) continue;
        const prcHit = ctrl._resolveEraPlaceAt(s.coord[0], s.coord[1], prcDyn, null, null, undefined, 2026);
        const modRoot = s.modern.split(/[·/、]/)[0].trim();
        const gotAnc = prcHit.near && prcHit.near.s && prcHit.near.s.ancient;
        assert(
          !gotAnc || s.modern.includes(gotAnc) || gotAnc.includes(modRoot),
          `${d.key}:${s.ancient} (modern="${s.modern}") mismatched PRC city "${gotAnc}"`
        );
      }
    }

    const lingzhouHit = ctrl.resolvePlace('灵州', 2026);
    assert(
      lingzhouHit && lingzhouHit.modern === '宁夏银川灵武',
      `灵州 must resolve to 宁夏银川灵武, got ${JSON.stringify(lingzhouHit)}`
    );
    const dengzhouHit = ctrl.resolvePlace('登州', 2026);
    assert(
      dengzhouHit && dengzhouHit.modern === '山东烟台蓬莱',
      `登州 must resolve to 山东烟台蓬莱, got ${JSON.stringify(dengzhouHit)}`
    );
  }

  // 23ac. Regression guard (errata #53): Borneo/Palawan/Malay states must not be mislabeled 海南省; SCS islands/reefs still resolve to 海南省
  {
    const sabahLoc = ctrl._resolveModernLocationAt(116.971, 4.603);
    assert(
      sabahLoc.modernTitle === '马来西亚' && sabahLoc.inModernChina === false,
      `Sabah [116.971, 4.603] must resolve to 马来西亚, got ${JSON.stringify(sabahLoc)}`
    );
    const sabahPrc = ctrl._resolveEraPlaceAt(116.971, 4.603, prcDyn, null, null, undefined, 2026);
    assert.strictEqual(
      sabahPrc.polity,
      '马来西亚',
      `PRC polity at Sabah [116.971, 4.603] must be 马来西亚, got ${sabahPrc.polity}`
    );

    for (const [label, lng, lat, expectedTitle] of [
      ['Brunei', 114.94, 4.9, '文莱'],
      ['North Kalimantan', 116.5, 3.8, '印度尼西亚'],
      ['Palawan', 117.86, 9.16, '菲律宾'],
    ]) {
      const loc = ctrl._resolveModernLocationAt(lng, lat);
      assert(
        loc.modernTitle === expectedTitle && loc.inModernChina === false,
        `${label} [${lng}, ${lat}] must resolve to ${expectedTitle}, got ${JSON.stringify(loc)}`
      );
    }

    for (const [label, lng, lat] of [
      ['Kota Kinabalu coastal gap', 116.07, 5.98],
      ['Miri coastal gap', 114.0, 4.4],
      ['Palawan coastal gap', 118.4, 9.8],
      ['Open South China Sea', 114.0, 14.0],
    ]) {
      const loc = ctrl._resolveModernLocationAt(lng, lat);
      assert(
        loc.modernTitle === '' && loc.inModernChina === false,
        `${label} [${lng}, ${lat}] must not resolve to 海南省, got ${JSON.stringify(loc)}`
      );
    }

    for (const [label, lng, lat] of [
      ['三亚', 109.51, 18.25],
      ['三沙', 112.331, 16.831],
      ['永暑礁', 112.89, 9.55],
      ['黄岩岛', 117.76, 15.18],
      ['曾母暗沙', 112.27, 3.97],
      ['中建岛', 111.2, 15.78],
    ]) {
      const loc = ctrl._resolveModernLocationAt(lng, lat);
      assert(
        loc.modernTitle === '海南省' && loc.inModernChina === true,
        `${label} [${lng}, ${lat}] must resolve to 海南省, got ${JSON.stringify(loc)}`
      );
    }

    const sabahBanner = ctrl._resolvePlaceLoreBanner(116.971, 4.603, null, '马来西亚', []);
    assert(
      !sabahBanner || !String(sabahBanner.desc || '').includes('南海诸岛海域重镇'),
      `Non-China low-latitude location must not emit 南海诸岛海域重镇 fallback, got ${JSON.stringify(sabahBanner)}`
    );
  }

  // 23ad. Regression guard: Mongolia neighbor coverage, Yaksa/Langya/Liugongdao coords, and cross-border identity guard
  {
    assert(
      snapshots.neighbors.some((n) => n.title === '蒙古国'),
      'snapshots.neighbors must include 蒙古国'
    );
    for (const [label, lng, lat] of [
      ['乌兰巴托', 106.91, 47.92],
      ['哈拉和林', 102.851, 47.201],
      ['科布多', 91.64, 48.01],
      ['燕然山', 101.5, 47.5],
      ['狼居胥山', 109, 48],
    ]) {
      const loc = ctrl._resolveModernLocationAt(lng, lat);
      assert(
        loc.modernTitle === '蒙古国' && loc.inModernChina === false,
        `${label} [${lng}, ${lat}] must resolve to 蒙古国, got ${JSON.stringify(loc)}`
      );
      const prcHit = ctrl._resolveEraPlaceAt(lng, lat, prcDyn, null, loc, undefined, 2026);
      assert.strictEqual(
        prcHit.polity,
        '蒙古国',
        `PRC polity at ${label} [${lng}, ${lat}] must be 蒙古国, got ${prcHit.polity}`
      );
    }
    const erenhotLoc = ctrl._resolveModernLocationAt(111.98, 43.65);
    assert(
      erenhotLoc.modernTitle === '内蒙古自治区' && erenhotLoc.inModernChina === true,
      `二连浩特 must remain 内蒙古自治区, got ${JSON.stringify(erenhotLoc)}`
    );
    const kyzylLoc = ctrl._resolveModernLocationAt(94.45, 51.72);
    assert(
      kyzylLoc.modernTitle === '俄罗斯' && kyzylLoc.inModernChina === false,
      `克孜勒 must remain 俄罗斯, got ${JSON.stringify(kyzylLoc)}`
    );

    const qingDyn = dynasties.find((d) => d.key === 'qing');
    const yaksaSt = qingDyn && (qingDyn.settlements || []).find((s) => s.ancient === '雅克萨');
    assert(yaksaSt, 'Missing qing settlement 雅克萨');
    const yaksaLoc = ctrl._resolveModernLocationAt(yaksaSt.coord[0], yaksaSt.coord[1]);
    assert(
      yaksaLoc.modernTitle === '俄罗斯' && yaksaLoc.inModernChina === false,
      `雅克萨 ${JSON.stringify(yaksaSt.coord)} must resolve to 俄罗斯, got ${JSON.stringify(yaksaLoc)}`
    );

    const langyaGaz = loreData.PLACE_GAZETTEER.find((g) => g.name === '琅琊');
    assert(langyaGaz, 'Missing gazetteer entry 琅琊');
    const langyaLoc = ctrl._resolveModernLocationAt(langyaGaz.coord[0], langyaGaz.coord[1]);
    assert(
      langyaLoc.modernTitle === '山东省' && langyaLoc.inModernChina === true,
      `琅琊 ${JSON.stringify(langyaGaz.coord)} must resolve to 山东省, got ${JSON.stringify(langyaLoc)}`
    );
    const lgdEv = (loreData.PLACE_LANDMARK_EVENTS || []).find((e) => e.id === 'qing:1895');
    assert(lgdEv, 'Missing landmark event qing:1895');
    const lgdLoc = ctrl._resolveModernLocationAt(lgdEv.coord[0], lgdEv.coord[1]);
    assert(
      lgdLoc.modernTitle === '山东省' && lgdLoc.inModernChina === true,
      `刘公岛 qing:1895 ${JSON.stringify(lgdEv.coord)} must resolve to 山东省, got ${JSON.stringify(lgdLoc)}`
    );

    const canon = ctrl._getCanonicalPlaces();
    const blagoNear = ctrl._findNearestSettlement(canon, 127.53, 50.28, 160);
    assert.strictEqual(
      ctrl._resolveModernIdentity(127.53, 50.28, '', '俄罗斯', blagoNear),
      '',
      'Blagoveshchensk (Russia) must not inherit cross-border identity 黑河'
    );
    const sinuijuNear = ctrl._findNearestSettlement(canon, 124.4, 40.1, 160);
    assert.strictEqual(
      ctrl._resolveModernIdentity(124.4, 40.1, '', '', sinuijuNear),
      '',
      'Sinuiju (DPRK) must not inherit cross-border identity 丹东'
    );
    const pyongyangNear = ctrl._findNearestSettlement(canon, 125.75, 39.04, 160);
    assert(
      ctrl._resolveModernIdentity(125.75, 39.04, '', '朝鲜', pyongyangNear).length > 0,
      'Pyongyang must keep its own same-country modern identity'
    );
    const khNear = ctrl._findNearestSettlement(canon, 102.851, 47.201, 160);
    assert.strictEqual(
      ctrl._resolveModernIdentity(102.851, 47.201, '', '蒙古国', khNear),
      '哈拉和林',
      'Karakorum under 蒙古国 must strip duplicate trailing （蒙古国）'
    );
    const ubNear = ctrl._findNearestSettlement(canon, 106.91, 47.92, 160);
    assert.strictEqual(
      ctrl._resolveModernIdentity(106.91, 47.92, '', '蒙古国', ubNear),
      '乌兰巴托',
      'Ulaanbaatar under 蒙古国 must strip trailing （外蒙古）'
    );
    const yaksaNear = ctrl._findNearestSettlement(canon, yaksaSt.coord[0], yaksaSt.coord[1], 160);
    assert.strictEqual(
      ctrl._resolveModernIdentity(yaksaSt.coord[0], yaksaSt.coord[1], '', '俄罗斯', yaksaNear),
      '阿尔巴津',
      'Yaksa under 俄罗斯 must strip duplicate trailing （俄罗斯）'
    );
    const lgdNear = ctrl._findNearestSettlement(canon, 122.12, 37.5, 160);
    assert.strictEqual(
      ctrl._resolveModernIdentity(122.12, 37.5, '', '山东省', lgdNear),
      '威海',
      'Liugongdao / Weihaiwei modern identity must be clean 威海 without lease note'
    );
  }

  // Liao/Jin homonymous prefectures (泰州/苏州/通州/etc.) must not be overridden with Song circuits.
  {
    const beisong = dynasties.find((d) => d.key === 'beisong');
    const nansong = dynasties.find((d) => d.key === 'nansong');
    const bsSnap = snapshots.s_beisong_b0;
    const nsSnap = snapshots.s_nansong_a0;
    const resolveRegions = (lng, lat, dyn, snap, year) => {
      const r = ctrl._resolveEraPlaceAt(lng, lat, dyn, snap, ctrl._resolveModernLocationAt(lng, lat), undefined, year);
      return {
        polity: r.polity,
        regions: (r.regionObjs || []).map((o) => o.title),
        prefs: (r.prefObjs || []).map((o) => o.title),
        raw: r,
      };
    };
    const hingganBs = resolveRegions(122.041, 46.081, beisong, bsSnap, 1100);
    assert(
      !hingganBs.regions.includes('淮南路'),
      `Hinggan League in Northern Song (Liao 泰州) must not resolve to 淮南路, got ${JSON.stringify(hingganBs.regions)}`
    );
    const hingganNs = resolveRegions(122.041, 46.081, nansong, nsSnap, 1200);
    assert(
      hingganNs.regions.includes('北京路') && !hingganNs.regions.includes('淮南路'),
      `Hinggan League in Southern Song (Jin) must keep 北京路, got ${JSON.stringify(hingganNs.regions)}`
    );
    const jinzhouBs = resolveRegions(122.01, 39.33, beisong, bsSnap, 1100);
    assert(
      !jinzhouBs.regions.includes('两浙路'),
      `Dalian Jinzhou in Northern Song (Liao 苏州) must not resolve to 两浙路, got ${JSON.stringify(jinzhouBs.regions)}`
    );
    const tongzhouNs = resolveRegions(116.87, 39.98, nansong, nsSnap, 1200);
    assert(
      tongzhouNs.regions.includes('燕京路') && !tongzhouNs.regions.includes('淮南路'),
      `Beijing Tongzhou in Southern Song (Jin 通州) must keep 燕京路, got ${JSON.stringify(tongzhouNs.regions)}`
    );
    const jsTaizhouBs = resolveRegions(119.92, 32.46, beisong, bsSnap, 1100);
    assert(
      jsTaizhouBs.regions.includes('淮南路'),
      `Jiangsu Taizhou in Northern Song must keep 淮南路, got ${JSON.stringify(jsTaizhouBs.regions)}`
    );
    const jsSuzhouBs = resolveRegions(120.62, 31.30, beisong, bsSnap, 1100);
    assert(
      jsSuzhouBs.regions.includes('两浙路'),
      `Jiangsu Suzhou in Northern Song must keep 两浙路, got ${JSON.stringify(jsSuzhouBs.regions)}`
    );
  }

}

module.exports = { runTraceGenealogySuite };
