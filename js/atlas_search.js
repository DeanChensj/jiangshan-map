/**
 * Global Quick Search, Chinese Era Parsing & Pinyin Matching Module (全局快搜与纪年/拼音检索引擎)
 * Attaches search index construction, imperial era & monarch resolution, event pinyin matching,
 * multi-person query parsing, result ranking, and selection dispatch onto HistoricalAtlasController.
 */
(function () {
  'use strict';

  // Bound at install time so this file may load before or after js/app.js.
  let HistoricalAtlasController = null;
  let ERA_DYNASTY_PREFIXES = null;

  const CORE_REGIME_CHARS = new Set(
    '齐宋梁陈魏吴楚燕赵韩秦晋鲁巴蜀越周代夏凉唐汉郑顺'.split('')
  );

  class AtlasSearchMixin {
    // ---------------- Global Quick Search ----------------
    _searchPlaceholder(expanded = false) {
      if (this._personCompare) {
        if (this._personCompare.count === 1 && this._personCompare.anchorZh) {
          return this.locale === 'en'
            ? `Compare with ${this._personCompare.anchorEn} — type a name`
            : this._zh(`与${this._personCompare.anchorZh}对比 · 输入人物名`);
        }
        return this.locale === 'en'
          ? 'Add another person to compare'
          : this._zh('再添一人对比 · 输入人物名');
      }
      const isNarrow =
        typeof window !== 'undefined' && window.innerWidth > 0 && window.innerWidth <= 640;
      if (this.locale === 'en') {
        if (expanded) {
          return isNarrow
            ? 'People (Li Bai, Du Fu), places, events'
            : 'Search people (Li Bai, Du Fu), places, events';
        }
        return isNarrow ? 'Search people, places' : 'People, places, events, eras';
      }
      if (expanded) {
        return this._zh(
          isNarrow
            ? '搜人物（李白 杜甫）/ 地名 / 史事'
            : '搜人物（双人如：李白 杜甫）/ 地名 / 史事 / 年号'
        );
      }
      return this._zh(isNarrow ? '搜人物 · 地名 · 史事' : '搜人物 / 地名 / 史事 / 年号');
    }

    _getSearchSampleQueries() {
      return this.locale === 'en'
        ? ["Chang'an", 'Hangu Pass', 'Zhenguan', 'Jiankang']
        : ['长安', '函谷关', '贞观', '建康'].map((s) => this._zh(s));
    }

    _personSearchAliases(p) {
      const out = [p.key, ...(p.aliases || [])].filter(Boolean);
      if (p.courtesyEn) {
        const roleRe =
          /\b(emperor|general|marshal|minister|chancellor|historian|statesman|poet|master|author|founder|leader|commander|protector|adviser|strategist|admiral|commissioner|architect|governor|reformer|king|prince|lord|marquis|duke|instigator|recoverer|conqueror|empress\s+regnant)\b/i;
        for (const seg of p.courtesyEn.split(/[,·/()]+/)) {
          const clean = seg.trim();
          if (clean.length >= 4 && !roleRe.test(clean)) out.push(clean);
        }
      }
      return out.map((a) => String(a).toLowerCase());
    }

    _resolvePersonProfile(personOrQuery, { allowPartial = true } = {}) {
      if (!personOrQuery) return null;
      if (typeof personOrQuery === 'object' && personOrQuery.zh) return personOrQuery;
      const rawInput = String(personOrQuery).trim();
      if (!rawInput) return null;
      const rawHans = /[\u4e00-\u9fff]/.test(rawInput) ? this._toHans(rawInput) : rawInput;
      const raw = rawHans === '海南藏族自治州' ? '海南州' : rawHans;
      const qLow = raw.toLowerCase();
      const fold = (s) =>
        String(s || '')
          .toLowerCase()
          .replace(/['’‘`\-_.\s]+/g, '');
      const qFold = fold(qLow);
      const profiles = HistoricalAtlasController.PERSON_PROFILES;
      const exact = profiles.find((p) => {
        const aliases = this._personSearchAliases(p);
        return (
          p.key === qLow ||
          p.zh.toLowerCase() === qLow ||
          (p.en && (p.en.toLowerCase() === qLow || (qFold.length >= 3 && fold(p.en) === qFold))) ||
          aliases.some((a) => a === qLow || (qFold.length >= 3 && fold(a) === qFold))
        );
      });
      if (exact) return exact;
      const hasCjk = /[\u4e00-\u9fff]/.test(raw);
      if (allowPartial && ((hasCjk && raw.length >= 2) || (!hasCjk && qLow.length >= 4))) {
        const partial = profiles.find((p) => {
          if (p.isStory) return false;
          const aliases = this._personSearchAliases(p);
          return (
            (hasCjk && p.zh.includes(raw)) ||
            (!hasCjk && p.en && p.en.toLowerCase().includes(qLow)) ||
            aliases.some((a) => a.includes(qLow))
          );
        });
        if (partial) return partial;
      }
      // Dynamic fallback strictly for historical monarchs in CHINESE_ERA_SPANS / REGIONAL_ERA_TRACKS
      const personalNames =
        (typeof window !== 'undefined' &&
          window.ATLAS_LORE_DATA &&
          window.ATLAS_LORE_DATA.MONARCH_PERSONAL_NAMES) ||
        {};
      const allSpans = [
        ...HistoricalAtlasController.CHINESE_ERA_SPANS,
        ...HistoricalAtlasController.REGIONAL_ERA_TRACKS.flatMap((t) => t.spans || []),
      ];
      const matchingSpans = allSpans.filter((sp) => {
        const mZh = sp[3] || sp[1];
        if (!mZh) return false;
        const shortM = mZh
          .replace(/^(?:南朝|武周|西|东|北|南)/, '')
          .replace(/^汉高帝$/, '汉高祖');
        const pname = personalNames[mZh] || '';
        const mEn = (sp[4] || '').toLowerCase();
        return (
          mZh === raw ||
          shortM === raw ||
          (pname && pname === raw) ||
          (qLow.length >= 4 && mEn && (mEn === qLow || fold(mEn) === qFold))
        );
      });
      if (!matchingSpans.length) return null;
      const spanMin = matchingSpans[0][0] - 40;
      const lastSpan = matchingSpans[matchingSpans.length - 1];
      const mainIdx = HistoricalAtlasController.CHINESE_ERA_SPANS.indexOf(lastSpan);
      const spanMax =
        mainIdx >= 0 && mainIdx + 1 < HistoricalAtlasController.CHINESE_ERA_SPANS.length
          ? HistoricalAtlasController.CHINESE_ERA_SPANS[mainIdx + 1][0] + 2
          : lastSpan[0] + 45;
      const courtesyZh = matchingSpans[0][3] || matchingSpans[0][1];
      const courtesyEn = matchingSpans[0][4] || '';
      const adhoc = {
        key: `adhoc_${raw}`,
        zh: raw,
        en: courtesyEn || this.trTerm(raw),
        courtesyZh: courtesyZh && courtesyZh !== raw ? courtesyZh : '历代帝王纪事',
        courtesyEn: courtesyEn || 'Historical Monarch',
        dynastyKey: null,
        span: [spanMin, spanMax],
        aliases: [],
        tokens: Array.from(new Set([raw, courtesyZh].filter(Boolean))),
        isMonarch: true,
      };
      if (typeof this._collectPersonEvents !== 'function') return adhoc;
      return this._collectPersonEvents(adhoc).length ? adhoc : null;
    }

    _resolvePersonProfiles(personOrQuery) {
      if (!personOrQuery) return [];
      if (Array.isArray(personOrQuery)) {
        const seen = new Set();
        const out = [];
        for (const item of personOrQuery) {
          const p = this._resolvePersonProfile(item);
          if (p && !seen.has(p.key)) {
            seen.add(p.key);
            out.push(p);
          }
        }
        return out.slice(0, 4);
      }
      if (typeof personOrQuery === 'object' && personOrQuery.zh) {
        return [personOrQuery];
      }
      const raw = String(personOrQuery || '').trim();
      if (!raw) return [];
      const isSpaceCjkPair = /^[\u4e00-\u9fff·]{2,6}(?:\s+[\u4e00-\u9fff·]{2,6})+$/.test(raw);
      const hasExplicitDelim = /[,，;；×+、&]|\s+(?:vs\.?|and|with)\s+/i.test(raw);
      if (isSpaceCjkPair || hasExplicitDelim) {
        const parts = (
          hasExplicitDelim
            ? raw.split(/\s*(?:[,，;；×+、&]|\s+(?:vs\.?|and|with)\s+)\s*/i)
            : raw.split(/\s+/)
        )
          .map((s) => s.trim())
          .filter(Boolean);
        if (parts.length >= 2) {
          const seen = new Set();
          const out = [];
          for (const part of parts) {
            const p = this._resolvePersonProfile(part, { allowPartial: false });
            if (p && !seen.has(p.key)) {
              seen.add(p.key);
              out.push(p);
            }
          }
          if (out.length >= 2) return out.slice(0, 4);
        }
      }
      const single = this._resolvePersonProfile(raw);
      return single ? [single] : [];
    }

    _personSummaryFields(p, dynastyByKey) {
      const d =
        dynastyByKey.get(p.dynastyKey) ||
        this.dynasties[this._findDynastyIndex(p.span ? p.span[0] : 0)] ||
        this.dynasties[0];
      const evCount =
        typeof p.evCount === 'number'
          ? p.evCount
          : typeof this._collectPersonEvents === 'function'
            ? this._collectPersonEvents(p).length
            : 0;
      const briefCourtesyZh = (p.courtesyZh || d.title).split(/\s+·\s+/)[0];
      const rawFirstEn = (p.courtesyEn || d.title).split(/\s*(?:·|,)\s*/)[0];
      const briefCourtesyEn = rawFirstEn.length <= 14 ? rawFirstEn : '';
      const subZh = p.isRelic
        ? p.key === 'yuxi'
          ? `${briefCourtesyZh} · 历 10 朝 ${evCount} 站流转`
          : `${briefCourtesyZh} · ${evCount} 站流转`
        : `${briefCourtesyZh} · 共 ${evCount} 处史事`;
      const subEn = p.isRelic
        ? p.key === 'yuxi'
          ? `${briefCourtesyEn || 'Heshi Bi Jade'} · ${evCount} stops across 10 eras`
          : `${briefCourtesyEn || 'Imperial Relic'} · ${evCount} stops`
        : briefCourtesyEn
          ? `${briefCourtesyEn} · ${evCount} events`
          : `${evCount} chronicle events`;
      return { d, evCount, subZh, subEn };
    }

    _storySummaryFields(p, dynastyByKey) {
      const { d, evCount } = this._personSummaryFields(p, dynastyByKey);
      let spanZh = '';
      let spanEn = '';
      if (Array.isArray(p.span) && p.span.length >= 2) {
        const [a, b] = p.span;
        const fmtZh = (y) => (y < 0 ? `前${Math.abs(y)}` : String(y));
        spanZh = `${fmtZh(a)}—${fmtZh(b)}`;
        spanEn =
          a < 0 && b < 0
            ? `${Math.abs(a)}–${Math.abs(b)} BCE`
            : a < 0
              ? `${Math.abs(a)} BCE–${b} CE`
              : `${a}–${b}`;
      }
      return {
        d,
        evCount,
        subZh: `${spanZh ? spanZh + ' · ' : ''}共 ${evCount} 处关键节点`,
        subEn: `${spanEn ? spanEn + ' · ' : ''}${evCount} key scenes`,
      };
    }

    _getSearchShowcasePool() {
      const loreReady = this._isLoreDetailLoaded();
      const personReady = typeof this._buildPersonTracksAndEvents === 'function';
      if (
        this._showcasePoolCache &&
        this._showcasePoolCache.loreReady === loreReady &&
        this._showcasePoolCache.personReady === personReady
      ) {
        return this._showcasePoolCache.pool;
      }
      const dynastyByKey = new Map(this.dynasties.map((item) => [item.key, item]));
      const profileByKey = new Map(
        HistoricalAtlasController.PERSON_PROFILES.map((p) => [p.key, p])
      );
      const showcaseSpecs = [
        'sushi',
        ['libai', 'dufu'],
        'anshi',
        'liuyu',
        'zhugeliang',
        ['libai', 'dufu', 'gaoshi'],
        'changzheng',
        'lishimin',
        'huoqubing',
        'qingming',
        ['caocao', 'liubei', 'sunquan'],
        'qintongyi',
        'qinshihuang',
        'libai',
        ['yanghu', 'duyu'],
        'jingkang',
        'yuxi',
        'yuefei',
        'caocao',
        ['zhugeliang', 'simayi'],
        'chuhan',
        'liubang',
        'xinqiji',
        ['zuti', 'liukun'],
        'genghiskhan',
        'xuanzang',
        'zhuyuanzhang',
        'wangyangming',
        'zhangjuzheng',
        'kangxi',
        'taiping',
        'jingnan',
        'chibi',
        'maozedong',
        'zhangqian',
        'dufu',
        'xuxiake',
      ];
      const listedKeys = new Set(showcaseSpecs.filter((s) => typeof s === 'string'));
      for (const p of HistoricalAtlasController.PERSON_PROFILES) {
        if (p.isStory && !listedKeys.has(p.key)) {
          showcaseSpecs.push(p.key);
          listedKeys.add(p.key);
        }
      }
      const multiShowcaseFallback = {
        'libai,dufu': { events: 22, sameTime: 3, dynastyKey: 'tang' },
        'libai,dufu,gaoshi': { events: 25, sameTime: 5, dynastyKey: 'tang' },
        'caocao,liubei,sunquan': { events: 38, sameTime: 8, dynastyKey: 'donghan' },
        'yanghu,duyu': { events: 10, sameTime: 2, dynastyKey: 'sanguo' },
        'zhugeliang,simayi': { events: 16, sameTime: 3, dynastyKey: 'donghan' },
        'zuti,liukun': { events: 9, sameTime: 1, dynastyKey: 'xijin' },
      };
      const pool = [];
      for (const spec of showcaseSpecs) {
        if (Array.isArray(spec)) {
          const profiles = this._resolvePersonProfiles(spec);
          if (profiles.length >= 2) {
            const fb = !loreReady || !personReady ? multiShowcaseFallback[spec.join(',')] : null;
            const st = fb || !personReady ? null : this._buildPersonTracksAndEvents(profiles);
            if (fb || (st && st.isMulti)) {
              const evLen = fb ? fb.events : st.events.length;
              const sameTimeCount = fb ? fb.sameTime : st.sameTimeCount;
              const d = fb
                ? dynastyByKey.get(fb.dynastyKey) || this.dynasties[0]
                : st.events[0]
                  ? st.events[0].dynasty
                  : this.dynasties[0];
              pool.push({
                kind: 'multi_person',
                personKeys: profiles.map((p) => p.key),
                personProfiles: profiles,
                dynasty: d,
                year: null,
                titleZh: profiles.map((p) => p.zh).join(' × '),
                subZh:
                  sameTimeCount > 0
                    ? `共 ${evLen} 处行迹 · ${sameTimeCount} 处相逢`
                    : `并行行迹对照 · 共 ${evLen} 处行迹`,
                titleEn: profiles.map((p) => p.en).join(' × '),
                subEn:
                  sameTimeCount > 0
                    ? `${evLen} stops · ${sameTimeCount} encounters`
                    : `${evLen} stops`,
              });
            }
          }
        } else {
          const p = profileByKey.get(spec);
          if (!p) continue;
          if (p.isStory) {
            const { d, subZh, subEn } = this._storySummaryFields(p, dynastyByKey);
            pool.push({
              kind: 'story',
              storyKey: p.key,
              personProfile: p,
              dynasty: d,
              year: Array.isArray(p.span) ? p.span[0] : d.focusYear,
              aliases: this._personSearchAliases(p),
              titleZh: p.zh,
              subZh,
              titleEn: p.en,
              subEn,
            });
          } else {
            const { d, subZh, subEn } = this._personSummaryFields(p, dynastyByKey);
            pool.push({
              kind: 'person',
              personKey: p.key,
              personProfile: p,
              dynasty: d,
              year: null,
              aliases: this._personSearchAliases(p),
              titleZh: p.zh,
              subZh,
              titleEn: p.en,
              subEn,
            });
          }
        }
      }
      this._showcasePoolCache = { loreReady, personReady, pool };
      return pool;
    }

    _ensureSearchIndex() {
      if (!this._fullSnapshotsLoaded && typeof window !== 'undefined') {
        this._ensureFullSnapshots();
      }
      if (!this._isLoreDetailLoaded() && typeof window !== 'undefined') {
        this._ensureLoreDetail();
      }
      if (this.searchIndex) return this.searchIndex;
      const entries = [];
      const compiledEraSpans = this._getCompiledEraSpans();
      const DYN_ALIASES_MAP = {
        zhanguo: ['战国七雄', '春秋战国'],
        qin: ['秦朝', '大秦', '秦'],
        xihan: ['汉', '汉朝', '前汉', '两汉'],
        donghan: ['汉', '汉朝', '两汉'],
        sanguo: ['魏蜀吴'],
        xijin: ['晋', '晋朝', '两晋'],
        dongjin: ['东晋', '晋', '晋朝', '两晋', '十六国', '五胡十六国'],
        nanbei: ['南朝', '北朝', '六朝'],
        sui: ['隋朝', '大隋', '隋'],
        tang: ['唐朝', '大唐', '李唐', '唐'],
        wudai: ['五代', '十国'],
        beisong: ['宋', '宋朝', '两宋', '大宋', '赵宋'],
        nansong: ['宋', '宋朝', '两宋', '大宋', '赵宋'],
        yuan: ['元朝', '大元', '蒙元', '元'],
        ming: ['明朝', '大明', '朱明', '明'],
        qing: ['清朝', '大清', '满清', '清'],
        roc: ['民国', '国民政府', '北洋政府'],
        prc: ['中国', '现代', '当代', '新中国'],
      };
      const extractCoreRegimes = (zhTitle, titles = []) => {
        const out = new Set();
        const addFrom = (s) => {
          const bare = String(s || '').replace(/[（(][^）)]*[）)]/g, '').trim();
          if (!bare) return;
          if (bare.length === 1 && CORE_REGIME_CHARS.has(bare)) out.add(bare);
          if (bare.endsWith('国') && bare.length === 2 && CORE_REGIME_CHARS.has(bare[0])) {
            out.add(bare[0]);
          }
          const stripped = bare.replace(
            /^(?:东|西|南|北|前|后|大|成|蜀|季|刘|曹|孙|杨|马|冉|谯|胡|桓|武|明|古|韩)/,
            ''
          );
          if (stripped.length === 1 && CORE_REGIME_CHARS.has(stripped)) {
            out.add(stripped);
          }
        };
        addFrom(zhTitle);
        for (const t of titles) addFrom(t);
        return [...out];
      };

      // 0a. Historical Figures Chronicle & Event Storyline Index (点人溯事 · 点事溯局)
      const dynastyByKey = new Map(this.dynasties.map((item) => [item.key, item]));
      for (const p of HistoricalAtlasController.PERSON_PROFILES) {
        const aliases = this._personSearchAliases(p);
        if (p.isStory) {
          const { d, subZh, subEn } = this._storySummaryFields(p, dynastyByKey);
          entries.push({
            kind: 'story',
            storyKey: p.key,
            personProfile: p,
            dynasty: d,
            year: Array.isArray(p.span) ? p.span[0] : d.focusYear,
            aliases,
            titleZh: p.zh,
            subZh,
            titleEn: p.en,
            subEn,
            keywords: `${p.zh} ${p.en} ${p.courtesyZh || ''} ${p.courtesyEn || ''} ${aliases.join(' ')} 史事 始末 本末 全脉络 storyline`.toLowerCase(),
          });
          continue;
        }
        const { d, evCount, subZh, subEn } = this._personSummaryFields(p, dynastyByKey);
        const eraNames = [];
        if (!p.isRelic) {
          const pText = `${p.zh} ${p.courtesyZh || ''} ${aliases.join(' ')}`;
          for (const c of compiledEraSpans) {
            if (
              c.monarchZh &&
              c.monarchZh.length >= 2 &&
              (pText.includes(c.monarchZh) ||
                (c.shortMonarch && c.shortMonarch.length >= 3 && pText.includes(c.shortMonarch)))
            ) {
              if (c.eraOnly && c.eraOnly.length >= 2) eraNames.push(c.eraOnly);
            }
          }
        }
        entries.push({
          kind: 'person',
          personKey: p.key,
          personProfile: p,
          dynasty: d,
          year: null,
          aliases,
          titleZh: p.zh,
          subZh,
          titleEn: p.en,
          subEn,
          keywords: `${p.zh} ${p.en} ${p.courtesyZh || ''} ${p.courtesyEn || ''} ${aliases.join(' ')} ${eraNames.join(' ')} ${p.isRelic ? '国器 文物 宝物 relic treasure' : '人物 生平 事迹 行迹'}`.toLowerCase(),
        });
      }

      // 0b. Map Pinpoint & Era Guess Quiz Modes (舆图寻址 · 看图断代)
      entries.push({
        kind: 'quiz',
        quizVariant: 'locate',
        dynasty: this.dynasties[2] || this.dynasties[0],
        year: null,
        titleZh: '舆图寻址 · 古地名小试',
        subZh: '盲图标点历代名城与雄关 · 5题计分',
        titleEn: 'Map Pinpoint · Ancient Place Quiz',
        subEn: 'Pinpoint 5 ancient cities & strategic passes on the map',
        keywords: '舆图寻址 古地名小试 挑战 猜地名 雅集 quiz pinpoint challenge game'.toLowerCase(),
      });
      entries.push({
        kind: 'quiz',
        quizVariant: 'era',
        dynasty: this.dynasties[9] || this.dynasties[0],
        year: null,
        titleZh: '看图断代 · 舆图断年小试',
        subZh: '观疆域分合与无字城点定年份 · 5题计分',
        titleEn: 'Era Guess · Historical Map Timeline Quiz',
        subEn: 'Inspect a blind historical map and pinpoint its year across 5 rounds',
        keywords: '看图断代 舆图断年 猜年份 猜朝代 断代 挑战 雅集 era year quiz timeline game'.toLowerCase(),
      });

      // 0. Dynasties / Historical Periods
      for (const d of this.dynasties) {
        const enDyn = (this.enLocale.dynasties && this.enLocale.dynasties[d.key]) || {};
        const nameEn = enDyn.name || d.title;
        const shortEn = enDyn.short || d.badge || d.title;
        const dAliases = (DYN_ALIASES_MAP[d.key] || []).map((a) => a.toLowerCase());
        const coreRegimes = extractCoreRegimes(d.title, dAliases);
        const spanZh =
          d.key === 'prc'
            ? `${d.fromYear}—`
            : `${d.fromYear <= 0 ? '前' + -d.fromYear : d.fromYear}—${d.toYear <= 0 ? '前' + -d.toYear : d.toYear}`;
        const spanEn =
          d.key === 'prc'
            ? `${d.fromYear} CE –`
            : `${d.fromYear <= 0 ? -d.fromYear + ' BCE' : d.fromYear + ' CE'} – ${d.toYear <= 0 ? -d.toYear + ' BCE' : d.toYear + ' CE'}`;
        entries.push({
          kind: 'dynasty',
          dynasty: d,
          year: d.focusYear,
          titleZh: d.title,
          subZh: `${spanZh} · 都城：${d.seat}`,
          titleEn: nameEn,
          subEn: `${spanEn} · ${enDyn.capital || d.seat}`,
          aliases: dAliases,
          coreRegimes,
          keywords: `${d.title} ${d.badge || ''} ${d.seat || ''} ${nameEn} ${shortEn} ${dAliases.join(' ')}`.toLowerCase(),
        });
      }

      // 0b. Regional & rival regimes (割据 / 并立政权)
      const yrZh = (y) => (y <= 0 ? `前${-y}` : `${y}`);
      const yrEn = (y) => (y <= 0 ? `${-y} BCE` : `${y} CE`);
      for (const p of HistoricalAtlasController.POLITY_PROFILES) {
        const bareZhPol = p.zh.replace(/[（(][^）)]*[）)]/g, '').trim().toLowerCase();
        const bareTitles = p.titles
          .map((t) => t.replace(/[（(][^）)]*[）)]/g, '').trim().toLowerCase())
          .filter(Boolean);
        const exactPolityTitles = [
          ...new Set([bareZhPol, ...p.titles.map((t) => t.toLowerCase()), ...bareTitles]),
        ].filter(Boolean);
        const aliases = [
          ...new Set([...(p.aliases || []).map((a) => a.toLowerCase()), ...exactPolityTitles]),
        ];
        const coreRegimes = extractCoreRegimes(p.zh, p.titles);
        const rulersText = this._polityRulers({ ...p, curated: true }) || '';
        const founderExtra =
          p.key === 'caowei'
            ? '曹操 魏武帝'
            : p.key === 'shuhan'
              ? '刘备 诸葛亮'
              : p.key === 'sunwu'
                ? '孙权 孙策'
                : '';
        entries.push({
          kind: 'polity',
          polityKey: p.key,
          dynasty: this.dynasties[this._findDynastyIndex(Math.max(this.minYear, p.from))],
          year: null,
          titleZh: p.zh,
          subZh: `${yrZh(p.from)}—${yrZh(p.to)} · 都城：${p.seatZh}`,
          titleEn: p.en,
          subEn: `${yrEn(p.from)} – ${yrEn(p.to)} · ${p.seatEn}`,
          exactPolityTitles,
          coreRegimes,
          politySpan: Math.max(1, (p.to || 0) - (p.from || 0)),
          polityFrom: p.from || 0,
          aliases,
          keywords: `${p.zh} ${p.en} ${aliases.join(' ')} ${p.seatZh || ''} ${p.seatEn || ''} ${rulersText} ${p.rulersEn || ''} ${founderExtra}`.toLowerCase(),
        });
      }

      // 1. Historical Settlements (Ancient & Modern Cities)
      for (const d of this.dynasties) {
        const isModernDyn = d.key === 'roc' || d.key === 'prc';
        const enDyn = (this.enLocale.dynasties && this.enLocale.dynasties[d.key]) || {};
        const dynNameEn = enDyn.name || d.title;
        for (const s of d.settlements || []) {
          let yr = s.appear !== undefined ? Math.max(d.fromYear, s.appear) : d.focusYear;
          if (s.vanish !== undefined && yr >= s.vanish) yr = Math.max(d.fromYear, s.vanish - 1);
          const rawAncEn = this._enDict(s.ancient);
          const ancEn = isModernDyn ? this._enModernCity(s.ancient) : rawAncEn;
          const modEn = this._enModernCity(s.modern || '');
          const remEn = this._enDict(s.remark || '');
          const sAliases = (s.aliases || [])
            .flatMap((a) => [String(a || '').toLowerCase(), this._enDict(a).toLowerCase()])
            .filter(Boolean);
          entries.push({
            kind: 'city',
            dynasty: d,
            year: yr,
            coord: s.coord,
            tier: s.tier || 1,
            isCapital: Boolean(s.isCapital),
            titleZh: s.ancient,
            modernZh: s.modern || '',
            remarkZh: s.remark || '',
            subZh: s.modern && s.modern !== s.ancient ? `今${s.modern}` : s.remark || '',
            titleEn: ancEn,
            modernEn: modEn,
            remarkEn: remEn || '',
            subEn: s.modern && s.modern !== s.ancient ? `Now ${modEn}` : remEn,
            aliases: sAliases,
            keywords: `${s.ancient} ${(s.aliases || []).join(' ')} ${s.modern || ''} ${s.remark || ''} ${d.title} ${dynNameEn} ${rawAncEn} ${ancEn} ${modEn} ${remEn} ${sAliases.join(' ')}`.toLowerCase(),
          });
        }
      }

      // 1b. Strategic Historical Passes (名关雄隘 · 天下锁钥)
      for (const p of HistoricalAtlasController.STRATEGIC_PASSES) {
        const dIdx = this._findDynastyIndex(p.focusYear || -200);
        const d = this.dynasties[dIdx] || this.dynasties[0];
        const aliases = (p.aliases || []).map((a) => a.toLowerCase());
        const aliasStr = aliases.join(' ');
        entries.push({
          kind: 'pass',
          passKey: p.key,
          dynasty: d,
          year: p.focusYear || d.focusYear,
          coord: p.coord,
          aliases,
          titleZh: p.ancientZh,
          subZh: `今${p.modernZh} · ${p.rangeZh}`,
          titleEn: p.ancientEn,
          subEn: `${p.modernEn} · ${p.rangeEn}`,
          keywords: `${p.ancientZh} ${aliasStr} ${p.modernZh} ${p.rangeZh} ${p.ancientEn} ${p.modernEn} ${p.rangeEn} 名关 雄关 关隘 险关 pass`.toLowerCase(),
        });
      }

      // 1c. Poetic & Historical Gazetteer (诗词名胜 · 古战场 · 关隘渡口)
      for (const g of HistoricalAtlasController.PLACE_GAZETTEER) {
        const aliases = (g.aliases || []).map((a) => a.toLowerCase());
        const aliasSub = (g.aliases || []).slice(0, 3).join(' · ');
        const asciiKeys = (g.asciiAliases || []).join(' ');
        const nameEn = this._enDict(g.name);
        const modEn = this._enModernCity(g.modern || '');
        entries.push({
          kind: 'gazetteer',
          dynasty: null,
          year: null,
          coord: g.coord,
          zoom: g.zoom || 2.5,
          aliases,
          titleZh: g.name,
          subZh: `今${g.modern}${aliasSub ? ' · ' + aliasSub : ''}`,
          titleEn: nameEn,
          subEn: modEn ? `Now ${modEn}` : '',
          keywords: `${g.name} ${aliases.join(' ')} ${asciiKeys} ${g.modern || ''} ${nameEn} ${modEn} 名胜 古迹 古战场`.toLowerCase(),
        });
      }

      // 1d. Curated Transcontinental & Maritime Corridors (Silk Road / Maritime Silk Road)
      const findCorrDyn = (k) =>
        (this.dynasties || []).find((d) => d.key === k) || (this.dynasties || [])[0];
      const silkCorridorItems = [
        {
          corridorGroup: 'silk_land',
          span: [-121, 1400],
          year: 742,
          dynasty: findCorrDyn('tang'),
          spanTagZh: '汉—明',
          spanTagEn: 'Han–Ming',
          titleZh: '陆上丝绸之路',
          titleEn: 'Land Silk Road',
          subZh: '长安 · 河西走廊 · 西域南北道（高亮路线与沿线节点）',
          subEn: "Chang'an · Hexi Corridor · Tarim Routes",
          aliases: [
            '丝绸之路',
            '陆上丝路',
            '丝路',
            '西域丝路',
            'silk road',
            'land silk road',
            'hexi corridor',
          ],
        },
        {
          corridorGroup: 'silk_sea',
          span: [618, 1433],
          year: 1411,
          dynasty: findCorrDyn('ming'),
          spanTagZh: '唐—明',
          spanTagEn: 'Tang–Ming',
          titleZh: '海上丝绸之路',
          titleEn: 'Maritime Silk Road',
          subZh: '泉州 · 广州 · 占城 · 马六甲（高亮路线与港口节点）',
          subEn: 'Quanzhou · Guangzhou · Champa · Malacca',
          aliases: [
            '海上丝路',
            '海丝',
            '海上丝绸之路',
            '郑和航线',
            '郑和下西洋航线',
            'maritime silk road',
            'sea silk road',
          ],
        },
      ];
      for (const sc of silkCorridorItems) {
        entries.push({
          kind: 'corridor',
          ...sc,
          keywords: `${sc.titleZh} ${sc.titleEn} ${sc.subZh} ${sc.subEn} ${sc.aliases.join(' ')} 古道 商路 航线 route`.toLowerCase(),
        });
      }

      // 2. Prefectures & Macro Regions across snapshots
      const seenAdmin = new Set();
      for (const d of this.dynasties) {
        const seenLists = new Set();
        const phaseList = d.phases && d.phases.length ? d.phases : [{ until: d.toYear, snap: `s_${d.key}` }];
        phaseList.forEach((ph, idx) => {
          const snap = this.snapshots[ph.snap];
          if (!snap) return;
          const sy = idx === 0 ? d.fromYear : phaseList[idx - 1].until;
          const midY = Math.round((sy + ph.until - 1) * 0.5);
          for (const [list, isPref] of [
            [snap.regions, false],
            [snap.prefectures, true],
          ]) {
            if (!list || !list.length || seenLists.has(list)) continue;
            seenLists.add(list);
            for (const item of list) {
              if (!item.title || !item.anchor) continue;
              const uid = `${d.key}:${item.title}`;
              if (seenAdmin.has(uid)) continue;
              seenAdmin.add(uid);
              const itemEn = this._enDict(item.title);
              entries.push({
                kind: isPref ? 'prefecture' : 'region',
                dynasty: d,
                year: midY,
                coord: item.anchor,
                prefTitle: isPref ? item.title : null,
                titleZh: item.title,
                subZh: item.category && !item.title.endsWith(item.category) ? item.category : '',
                titleEn: itemEn,
                subEn: '',
                keywords: `${item.title} ${itemEn} ${d.title}`.toLowerCase(),
              });
            }
          }
        });
      }

      // 3. Historical Milestones / Events
      const eventEntries = [];
      const eventsByYear = new Map();
      const pushEventEntry = (evEntry) => {
        entries.push(evEntry);
        eventEntries.push(evEntry);
        let bucket = eventsByYear.get(evEntry.rawYear);
        if (!bucket) {
          bucket = [];
          eventsByYear.set(evEntry.rawYear, bucket);
        }
        bucket.push(evEntry);
      };
      const eventPinyin = window.ATLAS_EVENT_PINYIN || {};
      for (const d of this.dynasties) {
        for (const [eventIdx, m] of (d.milestones || []).entries()) {
          const enHead = this._enMilestoneHeadline(d, m);
          const siteEn = m.site ? this._enMilestoneSite(d, m) : '';
          const yrEn = m.year <= 0 ? `${-m.year || 1} BCE` : `${m.year} CE`;
          const evEntry = {
            kind: 'event',
            dynasty: d,
            year: this._clampYearToDynasty(d, m.year),
            rawYear: m.year,
            milestone: m,
            coord: m.coord,
            titleZh: m.headline,
            subZh: `${m.year <= 0 ? '前' + -m.year : m.year}年${m.site ? ' · ' + m.site : ''}`,
            titleEn: enHead,
            subEn: `${yrEn}${siteEn ? ' · ' + siteEn : ''}`,
            pinyinKeys: [...(eventPinyin.milestones?.[d.key]?.[eventIdx] || [])],
            keywords: `${m.headline} ${m.site || ''} ${enHead} ${siteEn} ${m.year}`.toLowerCase(),
          };
          pushEventEntry(evEntry);
        }
      }

      // 3b. Curated Place Landmark Events (名胜史事 · 战役古迹)
      const seenLm = new Set();
      for (const [eventIdx, lm] of HistoricalAtlasController.PLACE_LANDMARK_EVENTS.entries()) {
        if (!lm.zh) continue;
        const uid = `${lm.year}:${lm.zh.slice(0, 16)}`;
        if (seenLm.has(uid)) continue;
        seenLm.add(uid);
        const lmKeywords = `${lm.zh} ${lm.site || ''} ${lm.en || ''} ${lm.siteEn || ''} ${lm.year}`.toLowerCase();
        const yrEn = lm.year <= 0 ? `${-lm.year || 1} BCE` : `${lm.year} CE`;
        const landmark = {
          milestone: {
            year: lm.year,
            headline: lm.zh,
            headlineEn: lm.en,
            site: lm.site,
            siteEn: lm.siteEn,
            coord: lm.coord,
          },
          titleZh: lm.zh,
          subZh: `${lm.year <= 0 ? '前' + -lm.year : lm.year}年${lm.site ? ' · ' + lm.site : ''}`,
          titleEn: lm.en || lm.zh,
          subEn: `${yrEn}${lm.siteEn ? ' · ' + lm.siteEn : ''}`,
          pinyinKeys: eventPinyin.landmarks?.[eventIdx] || [],
        };
        const yearBucket = lm.coord ? eventsByYear.get(lm.year) : null;
        const existingEv = yearBucket
          ? yearBucket.find(
              (ev) => ev.coord && this.projector.greatCircleKm(ev.coord, lm.coord) <= 65
            )
          : null;
        if (existingEv) {
          existingEv.keywords += ` ${lmKeywords}`;
          if (landmark.pinyinKeys.length) {
            (existingEv.altPinyin ||= []).push(landmark);
          }
          if (!existingEv.altEvents) existingEv.altEvents = [];
          existingEv.altEvents.push(landmark);
          if (!existingEv.altTitlesZh) existingEv.altTitlesZh = [];
          existingEv.altTitlesZh.push(lm.zh);
          if (lm.en) {
            if (!existingEv.altTitlesEn) existingEv.altTitlesEn = [];
            existingEv.altTitlesEn.push(lm.en);
          }
          continue;
        }
        const d =
          dynastyByKey.get(lm.dynastyKey) ||
          this.dynasties[this._findDynastyIndex(lm.year)] ||
          this.dynasties[0];
        const lmEntry = {
          ...landmark,
          kind: 'event',
          dynasty: d,
          year: this._clampYearToDynasty(d, lm.year),
          rawYear: lm.year,
          coord: lm.coord,
          keywords: `${lmKeywords} 史事 事件 战役 名胜`,
        };
        pushEventEntry(lmEntry);
      }

      this.searchIndex = entries;
      return entries;
    }

    _parseChineseNumber(str) {
      if (!str) return null;
      if (/^\d+$/.test(str)) return Number(str);
      if (str === '元') return 1;
      const digits = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
      if (str === '十') return 10;
      if (/^[一二三四五六七八九]$/.test(str)) return digits[str];
      if (/^十[一二三四五六七八九]$/.test(str)) return 10 + digits[str[1]];
      if (/^[一二三四五六七八九]十$/.test(str)) return digits[str[0]] * 10;
      if (/^[一二三四五六七八九]十[一二三四五六七八九]$/.test(str)) {
        return digits[str[0]] * 10 + digits[str[2]];
      }
      return null;
    }

    _getCompiledEraSpans() {
      const enDynMap = (this.enLocale && this.enLocale.dynasties) || null;
      if (
        this._compiledEraSpans &&
        this._compiledEraSpansDynRef === this.dynasties &&
        this._compiledEraSpansEnRef === enDynMap
      ) {
        return this._compiledEraSpans;
      }
      const spans = HistoricalAtlasController.CHINESE_ERA_SPANS;
      const personalNames =
        (typeof window !== 'undefined' &&
          window.ATLAS_LORE_DATA &&
          window.ATLAS_LORE_DATA.MONARCH_PERSONAL_NAMES) ||
        {};
      // [span, lastYear] for the reference track and every regional track, so regimes
      // like Northern Wei (太和十八年) are searchable alongside the reference eras.
      const spanEndYear = (startY, nextStart) =>
        startY < 0 && nextStart === 1 ? -1 : nextStart - 1;
      const rawEraSpans = [
        ...spans.map((sp, idx) => [sp, idx + 1 < spans.length ? spanEndYear(sp[0], spans[idx + 1][0]) : 1948]),
        ...HistoricalAtlasController.REGIONAL_ERA_TRACKS.flatMap((t) =>
          t.spans.map((sp, idx) => [
            sp,
            idx + 1 < t.spans.length ? spanEndYear(sp[0], t.spans[idx + 1][0]) : t.until,
          ])
        ),
      ];
      const compiled = rawEraSpans.map(([sp, endY]) => {
        const [startY, prefix, baseNum = 1, monarchZh = '', monarchEn = ''] = sp;
        const shortMonarch = monarchZh
          .replace(/^(?:南朝|武周|西|东|北|南)/, '')
          .replace(/^汉高帝$/, '汉高祖');
        const dynPfx = ERA_DYNASTY_PREFIXES.find((dp) => prefix.startsWith(dp)) || '';
        const eraOnly = dynPfx ? prefix.slice(dynPfx.length) : prefix;
        const fullCombo = monarchZh ? `${monarchZh}${eraOnly}` : prefix;
        const shortCombo = shortMonarch ? `${shortMonarch}${eraOnly}` : prefix;
        const monarchEnLower = (monarchEn || '').toLowerCase();
        const monarchEnExpanded = monarchEnLower.replace(/\bemp\./g, 'emperor');
        const monarchBare = monarchEnExpanded.replace(/^emperor\s+/, '');
        const dForSpan = this.dynasties[this._findDynastyIndex(startY)] || this.dynasties[0];
        const enDynObj = (enDynMap && enDynMap[dForSpan.key]) || {};
        const enDynShort = (enDynObj.short || enDynObj.name || dForSpan.key || '').toLowerCase();
        const enDynBase = enDynShort.replace(/^[wens]\.\s*/, '');
        const enSearchTarget = `${monarchEnLower} ${monarchEnExpanded} ${monarchEnExpanded} of ${enDynShort} ${monarchEnExpanded} of ${enDynBase} ${monarchBare} of ${enDynBase}`;
        const monarchPfx =
          ERA_DYNASTY_PREFIXES.find((dp) => monarchZh.startsWith(dp)) || dynPfx;
        const monarchTitleLen =
          monarchPfx && monarchZh.startsWith(monarchPfx)
            ? monarchZh.length - monarchPfx.length
            : monarchZh.length;
        const [enName, enOwnRegime = ''] = monarchEnExpanded.split(' of ');
        const enRegimePool = `${enOwnRegime} | ${enDynShort} | ${enDynBase}`;
        const eraPinyinLower =
          startY >= -140 && eraOnly ? this._eraNamePinyin(eraOnly).toLowerCase() : '';
        const eraPinyinFold = eraPinyinLower.replace(/'/g, '');
        const monarchRaw = monarchZh || prefix;
        const personalName = personalNames[monarchRaw] || '';
        return {
          sp,
          endY,
          startY,
          prefix,
          baseNum,
          monarchZh,
          monarchRaw,
          personalName,
          shortMonarch,
          eraOnly,
          fullCombo,
          shortCombo,
          monarchEnLower,
          monarchEnExpanded,
          enSearchTarget,
          monarchTitleLen,
          enName,
          enRegimePool,
          eraPinyinLower,
          eraPinyinFold,
        };
      });
      this._compiledEraSpans = compiled;
      this._compiledEraSpansDynRef = this.dynasties;
      this._compiledEraSpansEnRef = enDynMap;
      return compiled;
    }

    _matchEraResults(rawQuery) {
      const rawTrim = rawQuery.trim();
      if (!rawTrim) return [];
      const trimmed = /[\u4e00-\u9fff]/.test(rawTrim) ? this._toHans(rawTrim) : rawTrim;
      const hits = [];

      // Direct Gregorian year match (e.g. "1083", "公元1083年", "前214年", "-214", "221 BCE", "741 CE")
      const directYrMatch = trimmed.match(/^(?:公元)?(前|-)?\s*(\d{1,4})\s*(?:年|bce|bc|ce|ad)?$/i);
      if (directYrMatch) {
        const isBce = Boolean(directYrMatch[1]) || /bce|bc/i.test(trimmed);
        let yr = Number(directYrMatch[2]) * (isBce ? -1 : 1);
        if (yr === 0) yr = 1;
        if (yr >= this.minYear && yr <= this.maxYear) {
          const dIdx = this._findDynastyIndex(yr);
          const d = this.dynasties[dIdx];
          const prevLoc = this.locale;
          this.locale = 'zh';
          const eraZh = this.formatEraLabel(yr, d);
          const yrZh = this.formatYear(yr);
          this.locale = 'en';
          const yrEn = this.formatYear(yr);
          const eraEn = this.formatEraLabel(yr, d);
          this.locale = prevLoc;
          hits.push({
            kind: 'era',
            dynasty: d,
            year: yr,
            titleZh: `${yrZh} · ${eraZh}`,
            subZh: d.title,
            titleEn: `${yrEn} (${eraEn})`,
            subEn: (this.enLocale.dynasties[d.key] && this.enLocale.dynasties[d.key].name) || d.title,
            score: 135,
          });
        }
        return hits;
      }

      const q = trimmed.replace(/[年载]$/, '');
      if (!q) return hits;
      const compiledSpans = this._getCompiledEraSpans();
      const qCompact = q.replace(/[·\s]/g, '');
      const isEraEndingYuan =
        /[元][年载]$/.test(trimmed) &&
        compiledSpans.some(
          (c) =>
            c.eraOnly.endsWith('元') &&
            (c.eraOnly === qCompact ||
              c.prefix === qCompact ||
              c.fullCombo === qCompact ||
              c.shortCombo === qCompact)
        );
      const isYuanNian = /[元][年载]$/.test(trimmed) && !isEraEndingYuan;
      const numMatch = isYuanNian
        ? [q, q.slice(0, -1), '元']
        : q.match(/^(.*?)([一二三四五六七八九十]+|\d+)$/);
      const prefixQ = (numMatch ? numMatch[1] : q).replace(/[·\s]/g, '');
      if (!prefixQ) return hits;
      const yearNum = numMatch ? this._parseChineseNumber(numMatch[2]) : null;
      const qLower = (yearNum !== null ? prefixQ : trimmed).toLowerCase();
      const isLatinQuery = qLower.length >= 3 && /[a-z]/i.test(qLower);
      const qFoldEra = isLatinQuery ? qLower.replace(/['’‘`\-_.\s]+/g, '') : '';
      if (
        !directYrMatch &&
        yearNum === null &&
        !isYuanNian &&
        !/[年载]$/.test(trimmed) &&
        prefixQ.length < 2
      ) {
        return hits;
      }
      const seenMonarchOnly = new Set();
      const seenEraHit = new Set();
      // A hit must reach past the regime name into the era or monarch title, so a bare
      // regime ('北魏', '金', 'liao') does not list every era or emperor of that regime.
      const reachesTail = (s, tailLen) => {
        const at = s.lastIndexOf(prefixQ);
        return at >= 0 && at + prefixQ.length > s.length - tailLen;
      };

      for (const c of compiledSpans) {
        const {
          sp,
          endY,
          startY,
          prefix,
          baseNum,
          monarchZh,
          monarchRaw,
          personalName,
          shortMonarch,
          eraOnly,
          fullCombo,
          shortCombo,
          monarchEnLower,
          monarchEnExpanded,
          enSearchTarget,
          monarchTitleLen,
          enName,
          enRegimePool,
          eraPinyinLower,
          eraPinyinFold,
        } = c;
        const enRegimeOnly =
          isLatinQuery && !enName.includes(qLower) && enRegimePool.includes(qLower);
        const matchEraPinyin =
          isLatinQuery &&
          eraPinyinFold.length >= 4 &&
          (qLower === eraPinyinLower || qFoldEra === eraPinyinFold);
        const matchEra =
          reachesTail(prefix, eraOnly.length) ||
          reachesTail(fullCombo, eraOnly.length) ||
          reachesTail(shortCombo, eraOnly.length) ||
          matchEraPinyin;
        const matchPersonalName =
          !matchEra &&
          yearNum === null &&
          Boolean(personalName) &&
          (personalName === prefixQ || (prefixQ.length >= 3 && personalName.includes(prefixQ)));
        const matchMonarchOnly =
          !matchEra &&
          yearNum === null &&
          ((monarchZh &&
            (reachesTail(monarchZh, monarchTitleLen) ||
              reachesTail(shortMonarch, monarchTitleLen) ||
              (prefixQ === '汉高祖' && prefix === '汉高帝'))) ||
            matchPersonalName ||
            (isLatinQuery && !enRegimeOnly && enSearchTarget.includes(qLower)));

        if (matchEra || matchMonarchOnly) {
          const monarchDedupKey = monarchRaw || monarchEnLower;
          if (matchMonarchOnly) {
            if (seenMonarchOnly.has(monarchDedupKey)) continue;
            seenMonarchOnly.add(monarchDedupKey);
          } else if (
            yearNum === null &&
            monarchZh &&
            (prefixQ === monarchZh || prefixQ === shortMonarch)
          ) {
            if (seenMonarchOnly.has(monarchDedupKey)) continue;
            seenMonarchOnly.add(monarchDedupKey);
          }
          const targetNum = yearNum !== null ? yearNum : baseNum;
          let targetY = startY + (targetNum - baseNum);
          if (startY < 0 && targetY >= 0) targetY += 1;
          const maxTargetY = endY < 0 && endY + 5 >= 0 ? endY + 6 : endY + 5;
          if (targetY >= startY && targetY <= maxTargetY) {
            const dIdx = this._findDynastyIndex(targetY);
            const d = this.dynasties[dIdx];
            const label = this._formatSpanEraZh(sp, targetNum);
            // Regional tracks repeat some reference spans (e.g. Chen); list each era-year once.
            if (seenEraHit.has(`${targetY}|${label}`)) continue;
            seenEraHit.add(`${targetY}|${label}`);
            const isPersonalHit =
              matchPersonalName &&
              !((monarchZh && (reachesTail(monarchZh, monarchTitleLen) || reachesTail(shortMonarch, monarchTitleLen))));
            const titleZh = isPersonalHit
              ? `${monarchRaw} · ${personalName}`
              : startY >= 1368 && startY < 1912 && monarchZh
                ? `${label} · ${monarchZh}`
                : label;
            const yrZh = targetY <= 0 ? `公元前${-targetY || 1}年` : `公元 ${targetY} 年`;
            const yrEn = targetY <= 0 ? `${-targetY || 1} BCE` : `${targetY} CE`;
            const labelEn = this._formatSpanEraEn(sp, targetNum);
            const isExplicitEraOrMonarch =
              yearNum !== null ||
              isYuanNian ||
              /[年载]$/.test(trimmed) ||
              prefix === prefixQ ||
              fullCombo === prefixQ ||
              shortCombo === prefixQ ||
              monarchZh === prefixQ ||
              shortMonarch === prefixQ ||
              (prefixQ === '汉高祖' && prefix === '汉高帝') ||
              (isLatinQuery &&
                (monarchEnLower.startsWith(qLower) || monarchEnExpanded.startsWith(qLower)));
            const isBareEraExact =
              !isExplicitEraOrMonarch &&
              (eraOnly === prefixQ ||
                matchEraPinyin ||
                prefix.endsWith(prefixQ) ||
                fullCombo.endsWith(prefixQ) ||
                shortCombo.endsWith(prefixQ));
            hits.push({
              kind: 'era',
              dynasty: d,
              year: targetY,
              titleZh,
              subZh: isPersonalHit ? `${label}（${yrZh}）` : yrZh,
              titleEn: `${labelEn} (${yrEn})`,
              subEn: (this.enLocale.dynasties[d.key] && this.enLocale.dynasties[d.key].name) || d.title,
              score: isPersonalHit
                ? personalName === prefixQ
                  ? 118
                  : 96
                : isExplicitEraOrMonarch
                  ? 122
                  : isBareEraExact
                    ? 94
                    : 88,
            });
          }
        }
      }
      return hits;
    }

    _searchBucket(item) {
      if (item.kind === 'dynasty' || item.kind === 'polity') return 'regime';
      if (item.kind === 'multi_person' || item.kind === 'person' || item.kind === 'era') {
        return 'person_era';
      }
      if (
        item.kind === 'city' ||
        item.kind === 'pass' ||
        item.kind === 'gazetteer' ||
        item.kind === 'corridor' ||
        item.kind === 'prefecture' ||
        item.kind === 'region'
      ) {
        return 'geo';
      }
      return 'event';
    }

    _eventPinyinQuery(query) {
      return query.toLowerCase().normalize('NFD')
        .replace(/u\u0308/g, 'v')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[\p{Punctuation}\s`]/gu, '');
    }

    _canMatchEventPinyin(query, resultCount = 0) {
      return resultCount < 12 && /^[a-z]{4,}$/.test(query);
    }

    _queryQuickSearch(rawQuery, excludedPeople = null) {
      const rawTrim = rawQuery.trim();
      if (!rawTrim) return [];
      const normQ = /[\u4e00-\u9fff]/.test(rawTrim) ? this._toHans(rawTrim) : rawTrim;
      const q = normQ.toLowerCase();
      if (!q) return [];
      const fold = (s) =>
        String(s || '')
          .toLowerCase()
          .replace(/['’‘`\-_.\s]+/g, '');
      const isAscii = /[a-z]/i.test(q) && !/[\u4e00-\u9fa5]/.test(q);
      const qFold = isAscii ? fold(q) : '';
      // Additional event fallback only; existing query normalization and scores stay intact.
      const pinyinQuery = this._eventPinyinQuery(q);
      const index = this._ensureSearchIndex();
      if (!this._searchQueryMeta) this._searchQueryMeta = new WeakMap();
      const metaMap = this._searchQueryMeta;
      const eraResults = excludedPeople ? [] : this._matchEraResults(normQ);
      const hasEraMatch = eraResults.length > 0;
      const results = [...eraResults];
      const eligible = (item) =>
        item.kind === 'person' && item.personProfile?.key &&
        !item.personProfile.isStory && !item.personProfile.isRelic &&
        !excludedPeople.has(item.personProfile.key);

      for (const item of index) {
        if (excludedPeople && !eligible(item)) continue;
        let score = 0;
        let matchedAltZh = null;
        let matchedAltEn = null;
        let matchedByKeywordOnly = false;
        let iq = metaMap.get(item);
        if (!iq) {
          const mZhRaw = (item.modernZh || '').toLowerCase();
          iq = {
            tZh: item.titleZh.toLowerCase(),
            tEn: item.titleEn.toLowerCase(),
            bareZh: this._stripPromptParenthetical(item.titleZh).toLowerCase(),
            bareEn: this._stripPromptParenthetical(item.titleEn).toLowerCase(),
            mZh: mZhRaw,
            mZhParts: mZhRaw ? mZhRaw.split(/[·/、]/) : null,
            mEn: (item.modernEn || '').toLowerCase(),
            altZhPairs: item.altTitlesZh
              ? item.altTitlesZh.map((raw) => [raw, raw.toLowerCase()])
              : null,
            asciiReady: false,
            tEnFold: '',
            mEnFold: '',
            aliasesFold: null,
            altEnPairs: null,
            keywordsFold: '',
          };
          metaMap.set(item, iq);
        }
        if (isAscii && !iq.asciiReady) {
          iq.tEnFold = fold(iq.tEn);
          iq.mEnFold = iq.mEn ? fold(iq.mEn) : '';
          iq.aliasesFold = item.aliases ? item.aliases.map(fold) : null;
          iq.altEnPairs = item.altTitlesEn
            ? item.altTitlesEn.map((raw) => [raw, fold(raw)])
            : null;
          iq.keywordsFold = fold(item.keywords);
          iq.asciiReady = true;
        }
        const { tZh, tEn, bareZh, bareEn, mZh, mEn } = iq;
        const tEnFold = isAscii ? iq.tEnFold : '';
        const mEnFold = isAscii ? iq.mEnFold : '';
        if (tZh === q || tEn === q) {
          score = item.kind === 'dynasty' ? 108 : item.kind === 'polity' ? 104 : 100;
        } else if (bareZh && (bareZh === q || bareEn === q)) {
          score = item.kind === 'dynasty' ? 106 : item.kind === 'polity' ? 101 : 99;
        } else if (isAscii && qFold.length >= 3 && tEnFold === qFold) {
          score = 98;
        } else if (
          mZh &&
          (mZh === q ||
            (iq ? iq.mZhParts && iq.mZhParts.includes(q) : mZh.split(/[·/、]/).includes(q)) ||
            mEn === q)
        ) {
          score = 96;
        } else if (isAscii && qFold.length >= 3 && mEnFold === qFold) {
          score = 94;
        } else if (item.exactPolityTitles && item.exactPolityTitles.includes(q)) {
          score = 100;
        } else if (item.coreRegimes && item.coreRegimes.includes(q)) {
          score = item.kind === 'dynasty' ? 105 : 97;
        } else if (
          item.aliases &&
          item.aliases.some(
            (a, idx) =>
              a === q ||
              (isAscii &&
                qFold.length >= 3 &&
                (iq && iq.aliasesFold ? iq.aliasesFold[idx] : fold(a)) === qFold)
          )
        ) {
          score = item.kind === 'dynasty' ? 103 : item.kind === 'polity' ? 95 : 92;
        } else if (
          tZh.startsWith(q) ||
          tEn.startsWith(q) ||
          (isAscii && qFold.length >= 3 && tEnFold.startsWith(qFold))
        ) {
          if (item.kind === 'event') {
            score = q.length === 1 ? 66 : hasEraMatch ? 78 : 88;
          } else if (item.kind === 'dynasty' || item.kind === 'polity') {
            score = 88;
          } else if (
            (item.kind === 'prefecture' || item.kind === 'region') &&
            tZh.length === q.length + 1 &&
            /[州郡国府路道省县]$/.test(tZh)
          ) {
            score = 84;
          } else {
            score = 80;
          }
        } else if (
          item.kind === 'event' &&
          q.length >= 2 &&
          (tZh.includes(q) || (isAscii && qFold.length >= 4 && tEnFold.includes(qFold)))
        ) {
          score = 78;
        } else if (
          item.kind === 'event' &&
          q.length >= 2 &&
          ((item.altTitlesZh &&
            (matchedAltZh = iq && iq.altZhPairs
              ? (iq.altZhPairs.find((pair) => pair[1].includes(q)) || [])[0] || null
              : item.altTitlesZh.find((at) => at.toLowerCase().includes(q)))) ||
            (isAscii &&
              qFold.length >= 4 &&
              item.altTitlesEn &&
              (matchedAltEn = iq && iq.altEnPairs
                ? (iq.altEnPairs.find((pair) => pair[1].includes(qFold)) || [])[0] || null
                : item.altTitlesEn.find((at) => fold(at).includes(qFold)))))
        ) {
          score = 74;
        } else if (
          mZh &&
          (mZh.startsWith(q) ||
            mEn.startsWith(q) ||
            (isAscii && qFold.length >= 3 && mEnFold.startsWith(qFold)))
        ) {
          score = 78;
        } else if (
          item.keywords.includes(q) ||
          (isAscii &&
            qFold.length >= 4 &&
            (iq ? iq.keywordsFold : fold(item.keywords)).includes(qFold))
        ) {
          if (
            (hasEraMatch && (item.kind === 'city' || item.kind === 'event')) ||
            (q.length === 1 && item.kind !== 'person')
          ) {
            score = 0;
          } else {
            score = item.kind === 'dynasty' ? 58 : 55;
            matchedByKeywordOnly = true;
          }
        }

        if (score > 0) {
          let resItem = item;
          if (item.kind === 'event' && (matchedAltZh || matchedAltEn)) {
            const matchedAltEv =
              Array.isArray(item.altEvents) &&
              item.altEvents.find(
                (ae) =>
                  (matchedAltZh && ae.titleZh === matchedAltZh) ||
                  (matchedAltEn && ae.titleEn === matchedAltEn)
              );
            resItem = {
              ...item,
              milestone: matchedAltEv ? matchedAltEv.milestone : item.milestone,
              titleZh: matchedAltEv ? matchedAltEv.titleZh : matchedAltZh || item.titleZh,
              titleEn: matchedAltEv ? matchedAltEv.titleEn : matchedAltEn || item.titleEn,
              subZh: matchedAltEv ? matchedAltEv.subZh : item.subZh,
              subEn: matchedAltEv ? matchedAltEv.subEn : item.subEn,
            };
          } else if (
            item.kind === 'city' &&
            matchedByKeywordOnly &&
            item.remarkZh &&
            !item.subZh.includes(item.remarkZh)
          ) {
            resItem = {
              ...item,
              subZh: item.subZh ? `${item.subZh} · ${item.remarkZh}` : item.remarkZh,
              subEn:
                item.subEn && item.remarkEn
                  ? `${item.subEn} · ${item.remarkEn}`
                  : item.subEn || item.remarkEn,
            };
          }
          if (resItem.kind === 'story') {
            if (score >= 92) score = 152;
            else if (score >= 80) score = 118;
            else score = 74;
          } else if (resItem.kind === 'person') {
            if (score >= 92) score = 148;
            else if (score >= 80) score = q.length === 1 || CORE_REGIME_CHARS.has(q) ? 86 : 114;
            else score = 72;
          } else if (resItem.kind === 'dynasty' || resItem.kind === 'polity') {
            if (resItem.dynasty === this.dynasties[this.dynastyIdx]) score += 4;
            if (resItem.politySpan >= 18) score += 1;
          } else if (resItem.kind === 'event') {
            if (resItem.dynasty === this.dynasties[this.dynastyIdx]) score += 4;
          } else {
            if (resItem.dynasty === this.dynasties[this.dynastyIdx]) score += 10;
            if (resItem.isCapital) score += 2;
          }
          results.push({ ...resItem, score });
        }
      }

      // Dynamic zero-config fallback if query matches a known monarch with >=2 historical events
      if (
        !results.some((r) => r.kind === 'person') &&
        !results.some(
          (r) =>
            (r.kind === 'city' ||
              r.kind === 'pass' ||
              r.kind === 'gazetteer' ||
              r.kind === 'dynasty' ||
              r.kind === 'polity') &&
            r.score >= 92
        ) &&
        /^[\u4e00-\u9fa5]{2,5}$/.test(normQ)
      ) {
        const adhoc = this._resolvePersonProfile(normQ);
        if (adhoc && adhoc.isMonarch) {
          if (typeof this._collectPersonEvents === 'function') {
            const evs = this._collectPersonEvents(adhoc);
            if (evs.length >= 2) {
              const d = evs[0].dynasty || this.dynasties[0];
              results.push({
                kind: 'person',
                personProfile: adhoc,
                dynasty: d,
                year: null,
                titleZh: adhoc.zh,
                subZh: `${adhoc.courtesyZh} · 共 ${evs.length} 处史事`,
                titleEn: adhoc.en,
                subEn: `${evs.length} events`,
                score: 126,
              });
            }
          } else if (typeof this._ensurePerson === 'function') {
            this._ensurePerson();
          }
        }
      }

      const canBeMultiPerson =
        /^[\u4e00-\u9fff·]{2,6}(?:\s+[\u4e00-\u9fff·]{2,6})+$/.test(normQ) ||
        /[,，;；×+、&]|\s+(?:vs\.?|and|with)\s+/i.test(normQ);
      const multiProfiles = !excludedPeople && canBeMultiPerson ? this._resolvePersonProfiles(normQ) : [];
      if (multiProfiles.length >= 2) {
        if (typeof this._buildPersonTracksAndEvents === 'function') {
          const st = this._buildPersonTracksAndEvents(multiProfiles);
          if (st && st.isMulti) {
            const d = st.events[0] ? st.events[0].dynasty : this.dynasties[0];
            results.push({
              kind: 'multi_person',
              personProfiles: multiProfiles,
              dynasty: d,
              year: null,
              titleZh: multiProfiles.map((p) => p.zh).join(' × '),
              subZh:
                st.sameTimeCount > 0
                  ? `共 ${st.events.length} 处行迹 · ${st.sameTimeCount} 处相逢`
                  : `并行行迹对照 · 共 ${st.events.length} 处行迹`,
              titleEn: multiProfiles.map((p) => p.en).join(' × '),
              subEn:
                st.sameTimeCount > 0
                  ? `${st.events.length} stops · ${st.sameTimeCount} encounters`
                  : `${st.events.length} stops`,
              score: 165,
            });
          }
        } else if (typeof this._ensurePerson === 'function') {
          this._ensurePerson();
        }
      }

      // Finish legacy ranking before pinyin candidates can affect bucket quotas or deduplication.
      const ranked = this._rankQuickSearchResults(excludedPeople ? results.filter(eligible) : results);
      if (excludedPeople || !window.ATLAS_EVENT_PINYIN || !this._canMatchEventPinyin(pinyinQuery, ranked.length)) return ranked;
      return this._appendEventPinyinResults(ranked, index, pinyinQuery, hasEraMatch);
    }

    _isDuplicateSearchEvent(item, previous) {
      const year = item.rawYear !== undefined ? item.rawYear : item.year;
      const previousYear = previous.rawYear !== undefined ? previous.rawYear : previous.year;
      return previous.kind === 'event' && previousYear === year && previous.coord && item.coord &&
        this.projector.greatCircleKm(previous.coord, item.coord) <= 65;
    }

    _appendEventPinyinResults(ranked, index, query, hasEraMatch) {
      const matches = [];
      for (const item of index) {
        if (item.kind !== 'event') continue;
        const sources = [item, ...(item.altPinyin || [])];
        let source = sources.find(entry => entry.pinyinKeys?.includes(query));
        let score = 50;
        if (!source && !hasEraMatch) {
          source = sources.find(entry => entry.pinyinKeys?.some(key => key.includes(query)));
          score = 45;
        }
        if (!source) continue;
        matches.push({
          ...item,
          milestone: source.milestone,
          titleZh: source.titleZh,
          titleEn: source.titleEn,
          subZh: source.subZh,
          subEn: source.subEn,
          score: score + (item.dynasty === this.dynasties[this.dynastyIdx] ? 4 : 0),
          bucket: 'event',
        });
      }
      matches.sort((a, b) => b.score - a.score);
      for (const item of matches) {
        if (ranked.length >= 12) break;
        if (!ranked.some(previous => this._isDuplicateSearchEvent(item, previous))) ranked.push(item);
      }
      return ranked;
    }

    _rankQuickSearchResults(results) {
      results.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (a.polityFrom !== undefined && b.polityFrom !== undefined) {
          return a.polityFrom - b.polityFrom;
        }
        return 0;
      });

      const deduped = [];
      const seenAdminTitle = new Map();
      for (const item of results) {
        if (item.kind === 'prefecture' || item.kind === 'region') {
          const ak = item.titleZh;
          const bucket = seenAdminTitle.get(ak) || [];
          const prev = bucket.find(
            (cand) =>
              !cand.coord ||
              !item.coord ||
              this.projector.greatCircleKm(cand.coord, item.coord) <=
                (item.kind === 'region' || cand.kind === 'region' ? 450 : 300)
          );
          if (prev) {
            if (item.dynasty && prev.dynasty && item.dynasty.title !== prev.dynasty.title) {
              const dLabel = item.dynasty.badge || item.dynasty.title;
              if (!prev._mergedDynasties.includes(dLabel)) prev._mergedDynasties.push(dLabel);
            }
            continue;
          }
          const copy = {
            ...item,
            _mergedDynasties: item.dynasty ? [item.dynasty.badge || item.dynasty.title] : [],
          };
          bucket.push(copy);
          seenAdminTitle.set(ak, bucket);
          deduped.push(copy);
          continue;
        }
        if (item.kind === 'city' && item.coord) {
          const dupCity = deduped.some(
            (prev) =>
              prev.kind === 'city' &&
              prev.titleZh === item.titleZh &&
              prev.coord &&
              this.projector.greatCircleKm(prev.coord, item.coord) <= 120
          );
          if (dupCity) continue;
        } else if (item.kind === 'event') {
          const dupEv = deduped.some(previous => this._isDuplicateSearchEvent(item, previous));
          if (dupEv) continue;
        }
        deduped.push(item);
      }

      for (const item of deduped) {
        if (item._mergedDynasties && item._mergedDynasties.length > 1 && !item.subZh) {
          const dyns = item._mergedDynasties.slice(0, 4).join('、');
          item.subZh = `历${dyns}`;
        }
        item.bucket = this._searchBucket(item);
      }

      if (!deduped.length) return [];

      const buckets = {
        regime: [],
        person_era: [],
        geo: [],
        event: [],
      };
      for (const item of deduped) {
        buckets[item.bucket].push(item);
      }
      const hasOtherBuckets =
        buckets.regime.length + buckets.person_era.length + buckets.event.length > 0;
      if (hasOtherBuckets && buckets.geo.length > 3) {
        let adminCount = 0;
        buckets.geo = buckets.geo.filter((g) => {
          if (g.kind === 'prefecture' || g.kind === 'region') {
            adminCount++;
            return adminCount <= 2;
          }
          return true;
        });
      }

      const topBucket = deduped[0].bucket;
      const defaultOrder = ['regime', 'person_era', 'geo', 'event'];
      const bucketOrder = [topBucket, ...defaultOrder.filter((b) => b !== topBucket)];

      const baseQuotas = {
        regime: buckets.regime[0] && buckets.regime[0].score < 70 ? 2 : 5,
        person_era: 3,
        geo: buckets.geo[0] && buckets.geo[0].score < 70 ? 2 : 3,
        event: 2,
      };
      if (topBucket !== 'regime') {
        baseQuotas[topBucket] = Math.max(baseQuotas[topBucket], 4);
      }

      const pickedByBucket = { regime: [], person_era: [], geo: [], event: [] };
      const overflowByBucket = { regime: [], person_era: [], geo: [], event: [] };
      let totalPicked = 0;

      for (const b of bucketOrder) {
        const list = buckets[b];
        const qLimit = baseQuotas[b];
        for (let i = 0; i < list.length; i++) {
          if (i < qLimit && totalPicked < 12) {
            pickedByBucket[b].push(list[i]);
            totalPicked++;
          } else {
            overflowByBucket[b].push(list[i]);
          }
        }
      }

      if (totalPicked < 12) {
        for (const minScore of [70, 0]) {
          for (const b of bucketOrder) {
            for (const item of overflowByBucket[b]) {
              if (totalPicked >= 12) break;
              if (item._picked || item.score < minScore) continue;
              item._picked = true;
              pickedByBucket[b].push(item);
              totalPicked++;
            }
          }
        }
      }

      const finalResults = [];
      for (const b of bucketOrder) {
        finalResults.push(...pickedByBucket[b]);
      }
      return finalResults.slice(0, 12);
    }

    _selectSearchResult(item) {
      this.stopAutoplay();
      if (typeof this.clearCustomRoute === 'function') this.clearCustomRoute();
      this._clearQuickSearchInput();

      if (item.kind === 'quiz') {
        const wantVar = item.quizVariant || 'locate';
        if (this.challenge && this.challenge.variant === wantVar) this.stopChallenge();
        else this._openChallenge({ variant: wantVar });
        return;
      }

      if (item.kind === 'multi_person') {
        this._openPerson(item.personProfiles, -1);
        return;
      }

      if (item.kind === 'person' || item.kind === 'story') {
        this._openPerson(
          item.personProfile || item.storyKey || item.personKey || item.titleZh,
          -1
        );
        return;
      }

      if (item.kind === 'polity') {
        this.openPolityByKey(item.polityKey);
        return;
      }

      if (item.kind === 'corridor') {
        if (
          Array.isArray(item.span) &&
          (this.year < item.span[0] || this.year > item.span[1]) &&
          item.year !== null &&
          item.year !== undefined
        ) {
          this.jumpToYear(item.year);
        }
        if (typeof this.focusCorridorGroup === 'function') {
          this.focusCorridorGroup(item.corridorGroup, { fitView: true });
        }
        return;
      }

      if (item.year !== null && item.year !== undefined) {
        this.jumpToYear(item.year);
      }

      if ((item.kind === 'city' || item.kind === 'pass' || item.kind === 'gazetteer') && item.coord) {
        if (!this._id('chk-settlements').checked) {
          this._id('chk-settlements').checked = true;
          this.grpSettlements.classList.remove('is-hidden');
        }
        // Embeds keep the place/person card at the top right like desktop, not as a bottom sheet.
        const isDesktop = typeof window === 'undefined' || window.innerWidth > 900 || Boolean(this.embed);
        const minCityZoom = isDesktop ? 2.4 : 3.25;
        const rawZoom = item.zoom || (item.kind === 'pass' ? 2.35 : item.tier === 2 ? 2.4 : 1.85);
        const targetZoom =
          item.kind === 'gazetteer' || item.tier === 2 ? Math.max(rawZoom, minCityZoom) : rawZoom;
        const [tx, ty] = this.projector.toScreen(item.coord[0], item.coord[1]);
        const w = Math.min(this.camera.w, 1000 / targetZoom);
        const h = w * this._getViewportAspect();
        const xFrac = isDesktop ? 0.38 : 0.5;
        const yFrac = isDesktop ? 0.45 : 0.32;
        this._animateCameraTo({ x: tx - w * xFrac, y: ty - h * yFrac, w, h });
        this._openGenealogy(
          item.coord[0],
          item.coord[1],
          item.kind === 'gazetteer' ? item.titleZh : undefined
        );
      } else if ((item.kind === 'prefecture' || item.kind === 'region') && item.coord) {
        if (!this._id('chk-prefectures').checked) {
          this._id('chk-prefectures').checked = true;
          this.grpPrefectures.classList.remove('is-hidden');
          if (this.grpRegionLabels && this.grpRegionLabels.classList) {
            this.grpRegionLabels.classList.remove('is-hidden');
          }
        }
        if (this._materializeDeferredPrefectures()) {
          this._rescaleSvgTypography();
        }
        const isDesktop = typeof window === 'undefined' || window.innerWidth > 900 || Boolean(this.embed);
        const [tx, ty] = this.projector.toScreen(item.coord[0], item.coord[1]);
        const w = Math.min(this.camera.w, 1000 / 1.95);
        const h = w * this._getViewportAspect();
        const xFrac = isDesktop ? 0.38 : 0.5;
        const yFrac = isDesktop ? 0.45 : 0.24;
        this._animateCameraTo({ x: tx - w * xFrac, y: ty - h * yFrac, w, h });
        this._openGenealogy(item.coord[0], item.coord[1], item.titleZh);
        if (item.prefTitle) {
          setTimeout(() => {
            const el = this.grpPrefectures.querySelector(
              `.prefecture-shape[data-pref-title="${CSS.escape(item.prefTitle)}"]`
            );
            this._setHoveredPrefecture(el);
          }, 80);
        }
      } else if (item.kind === 'event' && item.milestone) {
        const storyHit = this._findStoryForMilestone(item.dynasty, item.milestone);
        if (storyHit) {
          this._openPerson(storyHit.key, -1);
          return;
        }
        this.openMilestoneBalloon(item.dynasty, item.milestone);
        if (item.coord) this._panToward(item.coord[0], item.coord[1]);
      }
    }
  }

  function install(Ctrl) {
    HistoricalAtlasController = Ctrl;
    ERA_DYNASTY_PREFIXES = Ctrl._eraDynastyPrefixes || [];
    Ctrl._extendPrototype(AtlasSearchMixin);
  }

  if (typeof window === 'undefined') return;
  const readyCtrl = window.HistoricalAtlasController;
  if (readyCtrl && typeof readyCtrl._extendPrototype === 'function') {
    install(readyCtrl);
  } else {
    (window.__ATLAS_MIXINS = window.__ATLAS_MIXINS || []).push(install);
  }
})();
