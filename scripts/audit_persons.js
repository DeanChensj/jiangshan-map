#!/usr/bin/env node
/**
 * Person coverage audit for Jiangshan Atlas (report-only, dev tool).
 *
 * Scans DYNASTY_DATA[].milestones and ATLAS_LORE_DATA.PLACE_LANDMARK_EVENTS
 * for historical person names and ruler titles that appear frequently enough
 * to warrant a PERSON_PROFILES entry, evaluates how many actual events and
 * distinct geographic sites `_collectPersonEvents` would match, and reports
 * candidates meeting `--min` events and `--min-sites` distinct locations.
 *
 * This script always exits 0 and is intentionally NOT wired into CI or
 * validate_atlas.js.
 *
 * Usage:
 *   node scripts/audit_persons.js
 *   node scripts/audit_persons.js --min 2 --min-sites 2
 *   node scripts/audit_persons.js --names 朱温,慈禧,蒙哥
 *   node scripts/audit_persons.js --all
 *   node scripts/audit_persons.js --json
 */
'use strict';

const { createValidationContext } = require('./tests/harness');

const args = process.argv.slice(2);
const hasFlag = (f) => args.includes(f);
const getArg = (name, fallback) => {
  const idx = args.indexOf(name);
  if (idx === -1 || idx + 1 >= args.length) return fallback;
  return args[idx + 1];
};

const minEvents = Math.max(1, Number.parseInt(getArg('--min', '2'), 10) || 2);
const minSites = Math.max(1, Number.parseInt(getArg('--min-sites', '2'), 10) || 2);
const namesArg = getArg('--names', '');
const showAll = hasFlag('--all');
const jsonOut = hasFlag('--json');

const HAN_RE = /^[\u4e00-\u9fff]$/;

const COMPOUND_SURNAMES = [
  '司马',
  '诸葛',
  '欧阳',
  '上官',
  '长孙',
  '宇文',
  '慕容',
  '拓跋',
  '独孤',
  '尉迟',
  '耶律',
  '完颜',
  '夏侯',
  '皇甫',
  '公孙',
  '令狐',
  '赫连',
  '呼延',
  '爱新觉罗',
  '孛儿只斤',
];

// High-noise single-character prepositions/place-words (于 余 万 宗 文 武 江 关 龙 金 史)
// are omitted to keep discovery signal clean; they can still be audited via --names.
// ('安' is retained so figures like 安庆绪 are still discovered.)
const SINGLE_SURNAMES = new Set(
  '李王张刘陈杨赵黄周吴徐孙胡朱高林何郭马罗梁宋郑谢韩唐冯董萧程曹袁邓许傅沈曾彭吕苏卢蒋蔡贾丁魏薛叶阎潘杜戴夏钟汪田任姜范方石姚谭廖邹熊陆郝孔白崔康毛邱秦顾侯邵孟段雷钱汤尹黎易常乔贺赖龚庞樊兰殷施陶洪翟安颜倪严牛温芦季俞章鲁葛伍韦申尤毕聂丛焦向柳邢路岳齐梅莫庄辛管祝左涂谷祁时舒耿牟卜詹苗凌费纪靳席卫戚霍窦狄项桓蔺冉晏晁屈廉商蒙甘柴符蒲嵇钮娄荀墨仲伯叔班桑桂雍蒯荆乐缪褚寇房岑'.split(
    ''
  )
);

const NON_NAME_CHARS = new Set(
  '于之与及和而以为在自至向从被将等年月日万千百余州府郡县城山河江湖海关军廷朝国都道路省镇区南北东西中上下大小人民兵师众王帝宗祖侯公灭攻伐破降败入出迁立称封遣命任令据定平克取战退筑置设改乱'.split(
    ''
  )
);

// Unambiguous non-person geographical terms and frequent corpus phrases.
const NON_PERSON_TERMS = new Set([
  '江南',
  '江东',
  '江北',
  '江淮',
  '江宁',
  '黄河',
  '关中',
  '关陇',
  '荆襄',
  '安南',
  '安东',
  '安西',
  '安庆',
  '桂林',
  '武昌',
  '白马',
  '石窟',
  '文化',
  '文学',
  '史称',
  '管辖',
  '席卷',
  '高句丽',
  '吐谷浑',
  '谷浑',
  '龙门',
  '金沙江',
  '黑龙江',
  '龙江',
  '唐朝',
  '唐廷',
  '秦军',
  '宋军',
  '金军',
  '万众',
  '万里',
  '王位',
]);

const DYNASTY_TITLE_RE =
  /(?:后唐|后周|后晋|后梁|后汉|北魏|东魏|西魏|北齐|北周|南唐|前秦|后秦|西夏|西汉|东汉|东晋|西晋|南宋|北宋|汉|魏|晋|宋|齐|梁|陈|隋|唐|周|辽|金|元|明|清|秦)[\u4e00-\u9fff]{1,3}(?:帝|宗|祖)/g;
const PREQIN_TITLE_RE =
  /(?:秦|楚|齐|燕|赵|魏|韩|周|鲁|宋|卫|郑|吴|越|晋|中山)[\u4e00-\u9fff]{1,2}(?:王|侯|公)/g;
const KHAN_TITLE_RE = /[\u4e00-\u9fff]{1,4}(?:可汗|大汗|汗)/g;

const ERA_DYNASTY_PREFIX_RE =
  /^(?:西汉|东汉|新莽|前秦|后秦|前燕|后燕|南燕|北燕|北魏|东魏|西魏|北齐|北周|南唐|后梁|后唐|后晋|后汉|后周|东晋|西晋|南宋|北宋|西夏|蜀汉|曹魏|孙吴|汉|魏|晋|宋|齐|梁|陈|隋|唐|周|辽|金|元|明|清|秦)/;

function isHan(ch) {
  return Boolean(ch && HAN_RE.test(ch));
}

function buildExclusions(loreData, dynasties) {
  const coveredTokens = new Set();
  for (const p of loreData.PERSON_PROFILES || []) {
    if (!p || p.isStory || p.isRelic) continue;
    for (const tok of [p.zh, ...(p.aliases || []), ...(p.tokens || [])]) {
      if (typeof tok === 'string' && /[\u4e00-\u9fff]/.test(tok)) {
        coveredTokens.add(tok.trim());
      }
    }
  }

  const placePolityTokens = new Set();
  for (const pl of loreData.PLACE_GAZETTEER || []) {
    if (!pl) continue;
    if (pl.name) placePolityTokens.add(pl.name);
    for (const a of pl.aliases || []) {
      if (typeof a === 'string' && /[\u4e00-\u9fff]/.test(a)) placePolityTokens.add(a);
    }
  }
  for (const pol of loreData.POLITY_PROFILES || []) {
    if (!pol) continue;
    if (pol.zh) placePolityTokens.add(pol.zh);
    for (const a of pol.aliases || []) {
      if (typeof a === 'string' && /[\u4e00-\u9fff]/.test(a)) placePolityTokens.add(a);
    }
  }
  for (const d of dynasties || []) {
    if (d.title) placePolityTokens.add(d.title);
    if (d.badge) placePolityTokens.add(d.badge);
  }

  const eraNames = new Set();
  for (const row of loreData.CHINESE_ERA_SPANS || []) {
    if (!Array.isArray(row) || typeof row[1] !== 'string') continue;
    const rawEra = row[1].trim();
    const rulerZh = typeof row[3] === 'string' ? row[3].trim() : '';
    if (!rawEra || rawEra === rulerZh) continue;
    eraNames.add(rawEra);
    const stripped = rawEra.replace(ERA_DYNASTY_PREFIX_RE, '');
    if (stripped.length >= 2) eraNames.add(stripped);
  }

  const siteSeatStrings = new Set();
  for (const d of dynasties || []) {
    if (d.seat) siteSeatStrings.add(d.seat);
    for (const m of d.milestones || []) {
      if (m && m.site) siteSeatStrings.add(m.site);
    }
  }
  for (const lm of loreData.PLACE_LANDMARK_EVENTS || []) {
    if (lm && lm.site) siteSeatStrings.add(lm.site);
  }

  return { coveredTokens, placePolityTokens, eraNames, siteSeatStrings };
}

function collectCorpus(loreData, dynasties) {
  const texts = [];
  for (const d of dynasties || []) {
    for (const m of d.milestones || []) {
      if (!m || !m.coord || !m.headline) continue;
      texts.push({
        source: 'milestone',
        dynastyKey: d.key,
        year: m.year,
        site: m.site || d.seat || '',
        headline: m.headline,
      });
    }
  }
  for (const lm of loreData.PLACE_LANDMARK_EVENTS || []) {
    if (!lm || !lm.coord || !lm.zh) continue;
    texts.push({
      source: 'landmark',
      dynastyKey: lm.dynastyKey || '',
      year: lm.year,
      site: lm.site || '',
      headline: lm.zh,
    });
  }
  return texts;
}

function isValidGivenPart(str) {
  for (const ch of str) {
    if (!isHan(ch) || NON_NAME_CHARS.has(ch)) return false;
  }
  return true;
}

function extractCandidatesFromText(text) {
  const found = new Set();
  const compoundCoveredIdx = new Set();

  for (let i = 0; i < text.length; i++) {
    let matchedCompound = '';
    for (const cs of COMPOUND_SURNAMES) {
      if (text.startsWith(cs, i)) {
        matchedCompound = cs;
        break;
      }
    }
    if (matchedCompound) {
      for (let k = 0; k < matchedCompound.length; k++) compoundCoveredIdx.add(i + k);
      const base = i + matchedCompound.length;
      const c1 = text[base];
      const c2 = text[base + 1];
      const c3 = text[base + 2];
      if (isValidGivenPart(c1 || '')) {
        found.add(matchedCompound + c1);
        if (isValidGivenPart(c2 || '')) {
          found.add(matchedCompound + c1 + c2);
          if (isValidGivenPart(c3 || '')) {
            found.add(matchedCompound + c1 + c2 + c3);
          }
        }
      }
      continue;
    }

    if (!compoundCoveredIdx.has(i) && SINGLE_SURNAMES.has(text[i])) {
      const c1 = text[i + 1];
      const c2 = text[i + 2];
      if (isValidGivenPart(c1 || '')) {
        found.add(text[i] + c1);
        if (isValidGivenPart(c2 || '')) {
          found.add(text[i] + c1 + c2);
        }
      }
    }
  }

  for (const re of [DYNASTY_TITLE_RE, PREQIN_TITLE_RE, KHAN_TITLE_RE]) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text)) !== null) {
      found.add(m[0]);
    }
  }

  return found;
}

function isExcludedCandidate(name, exclusions) {
  if (NON_PERSON_TERMS.has(name)) return true;
  if (exclusions.placePolityTokens.has(name)) return true;
  for (const s of exclusions.siteSeatStrings) {
    if (s.includes(name)) return true;
  }
  for (const cov of exclusions.coveredTokens) {
    if (name === cov || name.includes(cov) || cov.includes(name)) return true;
  }
  return false;
}

function discoverCandidates(texts, exclusions, minRawHits) {
  const hitMap = new Map(); // name -> { years: [], count: number }

  for (const item of texts) {
    const names = extractCandidatesFromText(item.headline);
    for (const name of names) {
      if (isExcludedCandidate(name, exclusions)) continue;
      let entry = hitMap.get(name);
      if (!entry) {
        entry = { count: 0, years: [] };
        hitMap.set(name, entry);
      }
      entry.count += 1;
      entry.years.push(item.year);
    }
  }

  // Dedupe: drop shorter prefix if a longer extension has the exact same hit count
  const surviving = new Map();
  const allNames = Array.from(hitMap.keys());
  for (const name of allNames) {
    const entry = hitMap.get(name);
    if (entry.count < minRawHits) continue;
    let shadowedByLonger = false;
    for (const other of allNames) {
      if (other.length > name.length && other.startsWith(name)) {
        const otherEntry = hitMap.get(other);
        if (otherEntry && otherEntry.count === entry.count) {
          shadowedByLonger = true;
          break;
        }
      }
    }
    if (!shadowedByLonger) {
      surviving.set(name, entry);
    }
  }

  return surviving;
}

function auditExplicitNames(names, texts) {
  const map = new Map();
  for (const raw of names) {
    const name = raw.trim();
    if (!name) continue;
    const years = [];
    for (const item of texts) {
      if (item.headline.includes(name)) years.push(item.year);
    }
    map.set(name, { count: years.length, years });
  }
  return map;
}

function evaluateCandidate(ctrl, name, rawEntry, idx, exclusions) {
  const minHitYear = rawEntry.years.length ? Math.min(...rawEntry.years) : -403;
  const maxHitYear = rawEntry.years.length ? Math.max(...rawEntry.years) : 2026;
  const events = ctrl._collectPersonEvents({
    key: `__audit_${idx}`,
    zh: name,
    tokens: [name],
    span: [minHitYear - 1, maxHitYear + 1],
    aliases: [],
  });

  const siteBuckets = new Set();
  const dynastyKeys = new Set();
  const sampleHeadlines = [];
  let minEvYear = Infinity;
  let maxEvYear = -Infinity;

  for (const ev of events) {
    if (Array.isArray(ev.coord) && ev.coord.length >= 2) {
      const bx = Math.round(ev.coord[0] / 0.3);
      const by = Math.round(ev.coord[1] / 0.3);
      siteBuckets.add(`${bx}:${by}`);
    }
    if (ev.dynasty && ev.dynasty.key) dynastyKeys.add(ev.dynasty.key);
    if (typeof ev.year === 'number') {
      if (ev.year < minEvYear) minEvYear = ev.year;
      if (ev.year > maxEvYear) maxEvYear = ev.year;
    }
    if (sampleHeadlines.length < 3 && ev.textZh) {
      const clean = ev.textZh.replace(/\s+/g, ' ').trim();
      sampleHeadlines.push(clean.length > 40 ? `${clean.slice(0, 39)}…` : clean);
    }
  }

  const eventCount = events.length;
  const distinctSites = siteBuckets.size;
  const eligible = eventCount >= minEvents && distinctSites >= minSites;

  return {
    name,
    rawHits: rawEntry.count,
    events: eventCount,
    distinctSites,
    yearRange: eventCount ? [minEvYear, maxEvYear] : null,
    dynastyKeys: Array.from(dynastyKeys),
    eraNameCollision: exclusions.eraNames.has(name),
    eligible,
    samples: sampleHeadlines,
  };
}

function formatYearRange(range) {
  if (!range) return '-';
  const fmt = (y) => (y < 0 ? `${-y}BCE` : `${y}`);
  return range[0] === range[1] ? fmt(range[0]) : `${fmt(range[0])}..${fmt(range[1])}`;
}

function main() {
  const ctx = createValidationContext({ fastMode: false });
  const { ctrl, loreData, dynasties } = ctx;
  const exclusions = buildExclusions(loreData, dynasties);
  const texts = collectCorpus(loreData, dynasties);

  const explicitNames = namesArg
    ? namesArg
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : null;

  const candidateMap = explicitNames
    ? auditExplicitNames(explicitNames, texts)
    : discoverCandidates(texts, exclusions, minEvents);

  const results = [];
  let idx = 0;
  for (const [name, rawEntry] of candidateMap.entries()) {
    results.push(evaluateCandidate(ctrl, name, rawEntry, idx++, exclusions));
  }

  results.sort(
    (a, b) =>
      b.events - a.events ||
      b.distinctSites - a.distinctSites ||
      b.rawHits - a.rawHits ||
      a.name.localeCompare(b.name, 'zh')
  );

  const output = showAll || explicitNames ? results : results.filter((r) => r.eligible);

  if (jsonOut) {
    process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
    return;
  }

  const eligibleCount = results.filter((r) => r.eligible).length;
  console.log(
    `Person coverage audit (minEvents=${minEvents}, minSites=${minSites}, corpus=${texts.length} texts, candidates=${results.length}, eligible=${eligibleCount})`
  );
  console.log(
    ['Name', 'Ev', 'Sites', 'Years', 'Dynasties', 'Flags', 'Samples'].join(' | ')
  );
  console.log('---');
  for (const r of output) {
    const flags = [
      r.eligible ? 'ELIGIBLE' : 'skip',
      r.eraNameCollision ? 'ERA_COLLISION' : '',
    ]
      .filter(Boolean)
      .join(',');
    console.log(
      [
        r.name,
        r.events,
        r.distinctSites,
        formatYearRange(r.yearRange),
        r.dynastyKeys.join(',') || '-',
        flags,
        r.samples.join(' / '),
      ].join(' | ')
    );
  }
}

main();
