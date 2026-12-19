#!/usr/bin/env node
/**
 * Traditional Chinese (zh-Hant) Consistency & Polysemy Audit for Jiangshan Atlas.
 * Zero external dependencies.
 *
 * Usage:
 *   node scripts/audit_hant.js --check          # Verify zh_hant.js table parity, idempotency & zero redundant keys
 *   node scripts/audit_hant.js --diff [ref]     # Audit added lines in git diff (working tree or <ref>...HEAD)
 *   node scripts/audit_hant.js --text "<str>"   # Preview toHant() and flag uncovered high-risk chars in a string
 *   node scripts/audit_hant.js [--char <c>] [--limit <n>]
 *                                               # Scan core Chinese data bundles for uncovered polysemy chars
 */
'use strict';

const assert = require('assert');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const ZH_HANT_PATH = path.join(ROOT, 'js', 'zh_hant.js');

// High-risk Simplified -> Traditional one-to-many characters in historical prose.
const AMBIGUOUS = {
  后: '後 / 后（皇后·太后）',
  发: '發 / 髮（毛髮）',
  历: '歷 / 曆（曆法·年號）',
  干: '乾 / 幹 / 干（干戈）',
  占: '佔（佔領） / 占（占卜）',
  采: '採 / 采（文采·采邑）',
  辟: '闢（開闢） / 辟（復辟）',
  复: '復 / 複（複雜） / 覆（覆蓋）',
  游: '遊（漫遊） / 游（上游·陸游）',
  御: '禦（防禦） / 御（御駕）',
  准: '準 / 准（准許·淮陰誤別）',
  征: '征（征伐） / 徵（徵召·魏徵）',
  钟: '鐘 / 鍾（姓氏·鍾山）',
  并: '並 / 併（兼併） / 并（并州）',
  里: '裡（裡面） / 里（里程·鄉里）',
  制: '制（制度） / 製（製作）',
  冲: '衝 / 沖（謙沖·祖沖之）',
  谷: '谷（山谷） / 穀（五穀）',
  范: '范（姓氏） / 範（範圍）',
  岳: '岳（姓氏·山岳） / 嶽（五嶽）',
  杰: '傑 / 杰（人名）',
  斗: '斗（北斗·升斗） / 鬥（戰鬥）',
  系: '系（世系） / 係 / 繫',
  云: '雲 / 云（詩云·云云）',
  余: '余（姓氏·大余） / 餘（其餘）',
  于: '於 / 于（姓氏·單于·于闐）',
  舍: '舍（館舍） / 捨（捨棄）',
  赞: '讚 / 贊（贊皇·贊普）',
  签: '簽（簽約） / 籤（竹籤）',
  周: '周（朝代·周全） / 週（週期）',
  沈: '沈（姓氏·沉沒） / 瀋（瀋陽）',
  台: '台（天台·台州） / 臺 / 檯 / 颱',
  曲: '曲（曲折·曲江） / 麴（麴氏）',
  宁: '寧 / 甯（姓氏·甯越）',
  借: '借 / 藉（藉口）',
  托: '托 / 託（託付）',
  汇: '匯 / 彙（彙總）',
  升: '升 / 昇（昇平）',
  回: '回 / 迴（巡迴·迴鑾）',
  著: '著 / 着（沉著 vs 看著）',
  松: '松（松柏） / 鬆（寬鬆）',
  须: '須（必須） / 鬚（鬍鬚）',
};

const DATA_FILES = [
  'js/map_data.js',
  'js/lore_core.js',
  'js/lore_detail.js',
  'js/milestone_sources.js',
];

const DIFF_FILE_RE =
  /^(?:index\.html|js\/(?:map_data|lore_core|lore_detail|app|atlas_[a-z_]+)\.js|data\/sources\/[^/]+\.json|data\/atlas\/(?:.*\/)?[^/]+\.geojson)$/;

function loadZhHant() {
  const src = fs.readFileSync(ZH_HANT_PATH, 'utf8');
  const ctx = { window: {} };
  vm.runInNewContext(src, ctx, { filename: 'zh_hant.js' });
  const conv = ctx.window.ZH_HANT_CONV;
  assert(conv && typeof conv.toHant === 'function' && typeof conv.toHans === 'function', 'Invalid ZH_HANT_CONV');
  return { src, conv };
}

function extractLiteralPhraseEntries(src) {
  const m = src.match(/const PHRASES_S2T = \{([\s\S]*?)\n  \};/);
  assert(m, 'Could not locate `const PHRASES_S2T = { ... };` in js/zh_hant.js');
  const pairs = [];
  const dupes = [];
  const seen = new Set();
  const entryRe = /"((?:\\.|[^"\\])*)"\s*:\s*"((?:\\.|[^"\\])*)"/g;
  let em;
  while ((em = entryRe.exec(m[1])) !== null) {
    const k = JSON.parse(`"${em[1]}"`);
    const v = JSON.parse(`"${em[2]}"`);
    if (seen.has(k)) dupes.push(k);
    seen.add(k);
    pairs.push([k, v]);
  }
  return { pairs, dupes };
}

function runCheck() {
  const { src, conv } = loadZhHant();
  const sMatch = src.match(/const S_CHARS = "([^"]+)";/);
  const tMatch = src.match(/const T_CHARS = "([^"]+)";/);
  const exTMatch = src.match(/const EXTRA_T = "([^"]+)";/);
  const exSMatch = src.match(/const EXTRA_S = "([^"]+)";/);
  assert(sMatch && tMatch && exTMatch && exSMatch, 'Missing S_CHARS/T_CHARS/EXTRA_T/EXTRA_S constants');
  assert.strictEqual(
    sMatch[1].length,
    tMatch[1].length,
    `S_CHARS (${sMatch[1].length}) and T_CHARS (${tMatch[1].length}) lengths differ`
  );
  assert.strictEqual(
    exTMatch[1].length,
    exSMatch[1].length,
    `EXTRA_T (${exTMatch[1].length}) and EXTRA_S (${exSMatch[1].length}) lengths differ`
  );

  const { pairs, dupes } = extractLiteralPhraseEntries(src);
  assert.strictEqual(dupes.length, 0, `Duplicate PHRASES_S2T literal keys: ${dupes.join(', ')}`);

  const targetsFromNonId = new Set(pairs.filter(([k, v]) => k !== v).map(([, v]) => v));
  const redundant = pairs.filter(([k, v]) => k === v && targetsFromNonId.has(k)).map(([k]) => k);
  assert.strictEqual(
    redundant.length,
    0,
    `Redundant target self-maps in PHRASES_S2T (auto-hydrated at runtime): ${redundant.slice(0, 10).join(', ')}`
  );

  const nonIdempotent = [];
  for (const [k, v] of Object.entries(conv.PHRASES_S2T)) {
    if (conv.toHant(v) !== v) nonIdempotent.push(`toHant(${v}) -> ${conv.toHant(v)}`);
    const once = conv.toHant(k);
    const twice = conv.toHant(once);
    if (twice !== once) nonIdempotent.push(`toHant^2(${k}): ${once} -> ${twice}`);
  }
  assert.strictEqual(
    nonIdempotent.length,
    0,
    `Non-idempotent PHRASES_S2T entries: ${nonIdempotent.slice(0, 5).join('; ')}`
  );

  console.log(
    `✓ js/zh_hant.js OK (${sMatch[1].length} char pairs, ${pairs.length} source phrases -> ${
      Object.keys(conv.PHRASES_S2T).length
    } runtime phrases, 100% idempotent)`
  );
}

function buildPhraseRegex(conv) {
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const keys = Object.keys(conv.PHRASES_S2T).sort((a, b) => b.length - a.length);
  return new RegExp(keys.map(esc).join('|'), 'g');
}

function findUncoveredHits(text, conv, phraseRe) {
  if (!text || !/[\u3400-\u9fff]/.test(text)) return [];
  const covered = new Uint8Array(text.length);
  phraseRe.lastIndex = 0;
  let m;
  while ((m = phraseRe.exec(text)) !== null) {
    for (let i = m.index; i < m.index + m[0].length; i++) covered[i] = 1;
  }
  const hits = [];
  for (let i = 0; i < text.length; i++) {
    if (covered[i]) continue;
    const ch = text[i];
    if (!AMBIGUOUS[ch]) continue;
    const start = Math.max(0, i - 6);
    const end = Math.min(text.length, i + 7);
    const slice = text.slice(start, end);
    hits.push({
      char: ch,
      index: i,
      snippetHans: slice,
      snippetHant: conv.toHant(slice),
      renderedChar: conv.toHant(ch),
    });
  }
  return hits;
}

// Strip non-Chinese metadata (URLs, pure ASCII keys, line comments) from a line before scanning.
function extractChineseSegments(line) {
  const trimmed = line.trim();
  if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) return [];
  const cleaned = line.replace(/https?:\/\/[^\s"'`]+/g, ' ');
  return cleaned.match(/[\u3400-\u9fff，。、；：！？「」『』（）《》·—…0-9a-zA-Z]+/g) || [];
}

function runText(text) {
  const { conv } = loadZhHant();
  const phraseRe = buildPhraseRegex(conv);
  const hant = conv.toHant(text);
  const hits = findUncoveredHits(text, conv, phraseRe);
  console.log(`原文: ${text}`);
  console.log(`繁體: ${hant}`);
  if (!hits.length) {
    console.log('✓ 未发现未被词表覆盖的一简对多繁高危字。');
    return;
  }
  console.log(`发现 ${hits.length} 处未覆盖高危字：`);
  for (const h of hits) {
    console.log(`  [${h.char} → ${h.renderedChar}] (${AMBIGUOUS[h.char]}): ${h.snippetHans} → ${h.snippetHant}`);
  }
}

function parseGitDiffAddedLines(ref) {
  const chunks = [];
  const runGit = (gitArgs) => {
    try {
      return execFileSync('git', gitArgs, { cwd: ROOT, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
    } catch (err) {
      console.error(`✗ git ${gitArgs.join(' ')} failed: ${err.message}`);
      process.exit(1);
    }
  };
  if (ref) {
    chunks.push(runGit(['diff', '--unified=0', `${ref}...HEAD`]));
  } else {
    chunks.push(runGit(['diff', '--unified=0', '--cached']));
    chunks.push(runGit(['diff', '--unified=0']));
  }

  const out = [];
  let curFile = '';
  let curLine = 0;
  for (const raw of chunks.join('\n').split('\n')) {
    if (raw.startsWith('+++ b/')) {
      curFile = raw.slice(6).trim();
      continue;
    }
    if (raw.startsWith('@@ ')) {
      const m = /\+(\d+)/.exec(raw);
      curLine = m ? Number(m[1]) : 0;
      continue;
    }
    if (raw.startsWith('+') && !raw.startsWith('+++')) {
      if (DIFF_FILE_RE.test(curFile)) {
        out.push({ file: curFile, line: curLine, text: raw.slice(1) });
      }
      curLine++;
    }
  }
  return out;
}

function runDiff(ref) {
  const { conv } = loadZhHant();
  const phraseRe = buildPhraseRegex(conv);
  const added = parseGitDiffAddedLines(ref);
  if (!added.length) {
    console.log('✓ No added lines in tracked Chinese data/UI files.');
    return;
  }
  let totalHits = 0;
  for (const entry of added) {
    for (const seg of extractChineseSegments(entry.text)) {
      const hits = findUncoveredHits(seg, conv, phraseRe);
      for (const h of hits) {
        totalHits++;
        console.log(
          `${entry.file}:${entry.line} [${h.char}→${h.renderedChar}] ${h.snippetHans} → ${h.snippetHant}`
        );
      }
    }
  }
  if (!totalHits) {
    console.log(`✓ Audited ${added.length} added line(s): 0 uncovered polysemy hits.`);
  } else {
    console.log(`\nTotal: ${totalHits} uncovered polysemy hit(s) across ${added.length} added line(s).`);
  }
}

function runCorpusAudit(filterChar, limit) {
  const { conv } = loadZhHant();
  const phraseRe = buildPhraseRegex(conv);
  const counts = new Map();
  const samples = new Map();

  for (const rel of DATA_FILES) {
    const lines = fs.readFileSync(path.join(ROOT, rel), 'utf8').split('\n');
    for (let idx = 0; idx < lines.length; idx++) {
      for (const seg of extractChineseSegments(lines[idx])) {
        if (!/[\u3400-\u9fff]/.test(seg)) continue;
        const hits = findUncoveredHits(seg, conv, phraseRe);
        for (const h of hits) {
          if (filterChar && h.char !== filterChar) continue;
          counts.set(h.char, (counts.get(h.char) || 0) + 1);
          if (!samples.has(h.char)) samples.set(h.char, []);
          const arr = samples.get(h.char);
          if (arr.length < limit) {
            arr.push(`${rel}:${idx + 1} ${h.snippetHans} → ${h.snippetHant}`);
          }
        }
      }
    }
  }

  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  if (filterChar) {
    const list = samples.get(filterChar) || [];
    console.log(
      `Uncovered "${filterChar}" (${AMBIGUOUS[filterChar] || 'unknown'}): ${counts.get(filterChar) || 0} hit(s)`
    );
    for (const s of list) console.log(`  ${s}`);
    return;
  }

  console.log(`Uncovered polysemy audit across ${DATA_FILES.join(', ')}:`);
  for (const [ch, n] of ranked) {
    const preview = (samples.get(ch) || []).slice(0, limit).join(' | ');
    console.log(`  ${ch} (${String(n).padStart(4)}): ${AMBIGUOUS[ch]}`);
    if (limit > 0 && preview) console.log(`         ${preview}`);
  }
}

function main(argv) {
  const args = argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log(
      fs
        .readFileSync(__filename, 'utf8')
        .match(/Usage:\n([\s\S]*?)\n \*\//)[1]
        .replace(/^ \* ?/gm, '')
    );
    return 0;
  }
  if (args.includes('--check')) {
    runCheck();
    return 0;
  }
  const textIdx = args.indexOf('--text');
  if (textIdx !== -1) {
    runText(args[textIdx + 1] || '');
    return 0;
  }
  const diffIdx = args.indexOf('--diff');
  if (diffIdx !== -1) {
    const ref = args[diffIdx + 1] && !args[diffIdx + 1].startsWith('--') ? args[diffIdx + 1] : '';
    runDiff(ref);
    return 0;
  }
  const charIdx = args.indexOf('--char');
  const limitIdx = args.indexOf('--limit');
  const filterChar = charIdx !== -1 ? args[charIdx + 1] || '' : '';
  const limit = limitIdx !== -1 ? Math.max(0, Number(args[limitIdx + 1]) || 0) : filterChar ? 20 : 2;
  runCorpusAudit(filterChar, limit);
  return 0;
}

if (require.main === module) {
  try {
    process.exitCode = main(process.argv);
  } catch (err) {
    console.error(`✗ ${err.message}`);
    process.exitCode = 1;
  }
}
