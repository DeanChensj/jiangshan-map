#!/usr/bin/env node
/**
 * Deterministic Per-Asset Content Hash Stamper for Jiangshan Atlas (江山时序)
 * Zero external dependencies — computes 8-char SHA-256 digests for all CSS/JS bundles
 * and stamps index.html at deploy/build time, keeping the checked-in index.html free
 * of generated ?v= / data-v-* hashes.
 *
 * Usage:
 *   node scripts/sync_version.js --out <path>          # Stamp index.html hashes to <path> & verify
 *   node scripts/sync_version.js --check               # Verify repo index.html stays unhashed & stampable
 *   node scripts/sync_version.js --check-built <path>  # Verify a deploy-stamped index.html matches bundles
 */
'use strict';

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

const CONTROLLER_SCRIPTS = [
  'js/app.js',
  'js/atlas_person.js',
  'js/atlas_genealogy.js',
  'js/atlas_search.js',
  'js/atlas_api.js',
  'js/atlas_quiz.js',
  'js/atlas_quiz_era.js',
  'js/atlas_narrator.js',
  'js/atlas_feedback.js',
  'js/atlas_annotate.js',
];

const SYNC_CONTROLLER_SCRIPTS = [
  'js/app.js',
  'js/atlas_search.js',
];

const STATIC_TAG_ASSETS = [
  'css/style.css',
  'js/china_geo_data.js',
  'js/atlas_boot.js',
  'js/map_data.js',
  'js/lore_core.js',
  'js/atlas_track.js',
  ...SYNC_CONTROLLER_SCRIPTS,
];

const LAZY_ATTR_ASSETS = [
  { attr: 'data-v-hant', datasetKey: 'vHant', relPath: 'js/zh_hant.js' },
  { attr: 'data-v-snapshots', datasetKey: 'vSnapshots', relPath: 'js/atlas_snapshots.js' },
  { attr: 'data-v-quiz-poster', datasetKey: 'vQuizPoster', relPath: 'js/quiz_poster.js' },
  { attr: 'data-v-lore', datasetKey: 'vLore', relPath: 'js/lore_detail.js' },
  { attr: 'data-v-genealogy', datasetKey: 'vGenealogy', relPath: 'js/atlas_genealogy.js' },
  { attr: 'data-v-sources', datasetKey: 'vSources', relPath: 'js/milestone_sources.js' },
  { attr: 'data-v-annotate', datasetKey: 'vAnnotate', relPath: 'js/atlas_annotate.js' },
  { attr: 'data-v-i18n', datasetKey: 'vI18n', relPath: 'js/i18n_dict.js' },
  { attr: 'data-v-narrator', datasetKey: 'vNarrator', relPath: 'js/atlas_narrator.js' },
  { attr: 'data-v-person', datasetKey: 'vPerson', relPath: 'js/atlas_person.js' },
  { attr: 'data-v-feedback', datasetKey: 'vFeedback', relPath: 'js/atlas_feedback.js' },
  { attr: 'data-v-pinyin', datasetKey: 'vPinyin', relPath: 'js/event_pinyin.js' },
  { attr: 'data-v-quiz', datasetKey: 'vQuiz', relPath: 'js/atlas_quiz.js' },
  { attr: 'data-v-quiz-era', datasetKey: 'vQuizEra', relPath: 'js/atlas_quiz_era.js' },
  { attr: 'data-v-api', datasetKey: 'vApi', relPath: 'js/atlas_api.js' },
];

// Lazy bundles that index.html also preloads from an inline script (single-quoted URL).
const PRELOADED_LAZY_ASSETS = [
  'js/i18n_dict.js',
  'js/atlas_person.js',
  'js/atlas_genealogy.js',
  'js/atlas_api.js',
];
const preloadRe = (relPath) =>
  new RegExp(`('${escapeRegExp(relPath)})(?:\\?v=[0-9a-zA-Z_.-]+)?(')`, 'g');

function shortSha256(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 8);
}

function computeAssetHashes(rootDir = ROOT) {
  const hashes = {};
  for (const relPath of STATIC_TAG_ASSETS) {
    const full = path.join(rootDir, relPath);
    assert(fs.existsSync(full), `Missing asset for version hashing: ${relPath}`);
    hashes[relPath] = shortSha256(full);
  }
  for (const { relPath } of LAZY_ATTR_ASSETS) {
    const full = path.join(rootDir, relPath);
    assert(fs.existsSync(full), `Missing lazy asset for version hashing: ${relPath}`);
    hashes[relPath] = shortSha256(full);
  }
  return hashes;
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function applyHashesToIndexHtml(indexHtml, hashes) {
  let out = indexHtml;
  for (const relPath of STATIC_TAG_ASSETS) {
    const attrName = relPath.endsWith('.css') ? 'href' : 'src';
    const re = new RegExp(`(${attrName}="${escapeRegExp(relPath)})(?:\\?v=[0-9a-zA-Z_.-]+)?(")`, 'g');
    const matches = out.match(re);
    assert(
      matches && matches.length === 1,
      `Expected exactly 1 ${attrName}="${relPath}" reference in index.html, found ${matches ? matches.length : 0}`
    );
    out = out.replace(re, `$1?v=${hashes[relPath]}$2`);
  }

  const appTagRe = /<script\b[^>]*\bsrc="js\/app\.js(?:\?v=[0-9a-zA-Z_.-]+)?"[^>]*><\/script>/;
  const appTagMatch = out.match(appTagRe);
  assert(appTagMatch, 'Expected <script ... src="js/app.js"> tag in index.html');
  const expectedAppTag =
    `<script defer id="atlas-app-script"\n` +
    `    src="js/app.js?v=${hashes['js/app.js']}"\n` +
    LAZY_ATTR_ASSETS.map(({ attr, relPath }) => `    ${attr}="${hashes[relPath]}"`).join('\n') +
    '\n  ></script>';
  out = out.replace(appTagRe, expectedAppTag);
  for (const relPath of PRELOADED_LAZY_ASSETS) {
    const re = preloadRe(relPath);
    const matches = out.match(re);
    assert(
      matches && matches.length === 1,
      `Expected exactly 1 preload '${relPath}' in index.html, found ${matches ? matches.length : 0}`
    );
    out = out.replace(re, `$1?v=${hashes[relPath]}$2`);
  }
  return out;
}

function verifyStampedIndexHtml(rootDir = ROOT, indexHtmlInput, expectedHashes = null) {
  const hashes = expectedHashes || computeAssetHashes(rootDir);
  const mismatches = [];

  for (const relPath of STATIC_TAG_ASSETS) {
    const isCss = relPath.endsWith('.css');
    const attrName = isCss ? 'href' : 'src';
    const re = isCss
      ? new RegExp(`${attrName}="${escapeRegExp(relPath)}\\?v=([0-9a-zA-Z_.-]+)"`)
      : new RegExp(`<script\\b([^>]*?)\\bsrc="${escapeRegExp(relPath)}\\?v=([0-9a-zA-Z_.-]+)"([^>]*)><\\/script>`);
    const m = indexHtmlInput.match(re);
    if (!m) {
      mismatches.push(`missing ${attrName}="${relPath}?v=..." in stamped index.html`);
    } else if (isCss) {
      if (m[1] !== hashes[relPath]) {
        mismatches.push(`${relPath}: stamped index.html has ?v=${m[1]}, expected ?v=${hashes[relPath]}`);
      }
    } else {
      if (m[2] !== hashes[relPath]) {
        mismatches.push(`${relPath}: stamped index.html has ?v=${m[2]}, expected ?v=${hashes[relPath]}`);
      }
      if (!/\bdefer\b/i.test(`${m[1]} ${m[3]}`)) {
        mismatches.push(`${relPath}: <script> tag in stamped index.html must include defer`);
      }
    }
  }

  const appTagMatch = indexHtmlInput.match(/<script\b[^>]*\bid="atlas-app-script"[^>]*><\/script>/);
  if (!appTagMatch) {
    mismatches.push('missing id="atlas-app-script" on js/app.js <script> tag in stamped index.html');
  } else {
    const appTag = appTagMatch[0];
    for (const { attr, relPath } of LAZY_ATTR_ASSETS) {
      const m = appTag.match(new RegExp(`\\b${escapeRegExp(attr)}="([0-9a-zA-Z_.-]+)"`));
      if (!m) {
        mismatches.push(`missing ${attr}="..." on #atlas-app-script in stamped index.html`);
      } else if (m[1] !== hashes[relPath]) {
        mismatches.push(`${relPath} (${attr}): stamped index.html has "${m[1]}", expected "${hashes[relPath]}"`);
      }
    }
  }

  for (const relPath of PRELOADED_LAZY_ASSETS) {
    const re = new RegExp(`'${escapeRegExp(relPath)}\\?v=([0-9a-zA-Z_.-]+)'`);
    const m = indexHtmlInput.match(re);
    if (!m) mismatches.push(`missing preload '${relPath}?v=...' in stamped index.html`);
    else if (m[1] !== hashes[relPath]) {
      mismatches.push(`${relPath} (preload): stamped index.html has ?v=${m[1]}, expected ?v=${hashes[relPath]}`);
    }
  }

  assert.strictEqual(
    mismatches.length,
    0,
    `Stale or missing asset content hashes in stamped index.html:\n  - ${mismatches.join('\n  - ')}`
  );

  return hashes;
}

function verifyIndexHtmlAssetHashes(rootDir = ROOT, indexHtmlInput = null, appCodeInput = null) {
  const indexHtml =
    indexHtmlInput !== null ? indexHtmlInput : fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const controllerSrc =
    appCodeInput !== null
      ? appCodeInput
      : CONTROLLER_SCRIPTS.map((rel) => fs.readFileSync(path.join(rootDir, rel), 'utf8')).join('\n');

  const hardcodedAppVersions = controllerSrc.match(/\?v=[0-9a-zA-Z_.-]+/g) || [];
  assert.strictEqual(
    hardcodedAppVersions.length,
    0,
    `Controller scripts (${CONTROLLER_SCRIPTS.join(', ')}) must not hardcode ?v= query strings (${hardcodedAppVersions.join(', ')}); read hashes from #atlas-app-script data-v-* attributes instead`
  );

  const issues = [];

  for (const relPath of STATIC_TAG_ASSETS) {
    const isCss = relPath.endsWith('.css');
    const attrName = isCss ? 'href' : 'src';
    const hashedRe = new RegExp(`${attrName}="${escapeRegExp(relPath)}\\?v=[0-9a-zA-Z_.-]+"`);
    if (hashedRe.test(indexHtml)) {
      issues.push(`${relPath}: index.html must not commit ?v= hash (hashes are injected at deploy time)`);
      continue;
    }
    const bareRe = isCss
      ? new RegExp(`${attrName}="${escapeRegExp(relPath)}"`)
      : new RegExp(`<script\\b([^>]*?)\\bsrc="${escapeRegExp(relPath)}"([^>]*)><\\/script>`);
    const m = indexHtml.match(bareRe);
    if (!m) {
      issues.push(`missing bare ${attrName}="${relPath}" in index.html`);
    } else if (!isCss && !/\bdefer\b/i.test(`${m[1]} ${m[2]}`)) {
      issues.push(`${relPath}: <script> tag in index.html must include defer`);
    }
  }

  const appTagMatch = indexHtml.match(/<script\b[^>]*\bid="atlas-app-script"[^>]*><\/script>/);
  if (!appTagMatch) {
    issues.push('missing id="atlas-app-script" on js/app.js <script> tag in index.html');
  } else {
    const appTag = appTagMatch[0];
    if (!/\bsrc="js\/app\.js"/.test(appTag)) {
      issues.push('js/app.js: #atlas-app-script must reference bare src="js/app.js" without ?v=');
    }
    const committedDataV = appTag.match(/\bdata-v-[a-z-]+="[^"]*"/gi) || [];
    if (committedDataV.length > 0) {
      issues.push(
        `#atlas-app-script must not commit data-v-* attributes (${committedDataV.join(', ')}); hashes are injected at deploy time`
      );
    }
  }

  for (const relPath of PRELOADED_LAZY_ASSETS) {
    const hashedPreloadRe = new RegExp(`'${escapeRegExp(relPath)}\\?v=[0-9a-zA-Z_.-]+'`);
    if (hashedPreloadRe.test(indexHtml)) {
      issues.push(`${relPath} (preload): index.html must not commit ?v= hash (hashes are injected at deploy time)`);
      continue;
    }
    const barePreloadRe = new RegExp(`'${escapeRegExp(relPath)}'`);
    if (!barePreloadRe.test(indexHtml)) {
      issues.push(`missing bare preload '${relPath}' in index.html`);
    }
  }

  assert.strictEqual(
    issues.length,
    0,
    `Invalid asset references in checked-in index.html:\n  - ${issues.join('\n  - ')}\nAsset hashes are injected at deploy time via "node scripts/sync_version.js --out <path>".`
  );

  const hashes = computeAssetHashes(rootDir);
  const stamped = applyHashesToIndexHtml(indexHtml, hashes);
  verifyStampedIndexHtml(rootDir, stamped, hashes);
  return hashes;
}

function stampIndexHtmlToFile(outPath, rootDir = ROOT) {
  const indexPath = path.join(rootDir, 'index.html');
  const raw = fs.readFileSync(indexPath, 'utf8');
  const hashes = computeAssetHashes(rootDir);
  const stamped = applyHashesToIndexHtml(raw, hashes);
  verifyStampedIndexHtml(rootDir, stamped, hashes);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, stamped, 'utf8');
  return { outPath, hashes };
}

if (require.main === module) {
  const rawArgs = process.argv.slice(2);
  const args = new Set(rawArgs);
  if (args.has('--help') || args.has('-h')) {
    console.log(
      'Usage: node scripts/sync_version.js [--out <path> | --check | --check-built <path>]\n' +
        '  --out <path>          Compute SHA-256 short hashes and write stamped index.html to <path>\n' +
        '  --check               Verify checked-in index.html stays unhashed & dry-run deploy stamping\n' +
        '  --check-built <path>  Verify a deploy-stamped index.html matches current CSS/JS bundles'
    );
    process.exit(0);
  }
  const outIdx = rawArgs.indexOf('--out');
  if (outIdx !== -1) {
    const outArg = rawArgs[outIdx + 1];
    assert(outArg, 'Expected output file path after --out');
    const outPath = path.resolve(outArg);
    const { hashes } = stampIndexHtmlToFile(outPath, ROOT);
    console.log(`✓ Stamped per-asset content hashes to ${outArg}:`);
    for (const [relPath, h] of Object.entries(hashes)) {
      console.log(`  - ${relPath.padEnd(24)} ?v=${h}`);
    }
  } else if (args.has('--check-built')) {
    const cbIdx = rawArgs.indexOf('--check-built');
    const builtArg = rawArgs[cbIdx + 1];
    assert(builtArg, 'Expected built index.html path after --check-built');
    const builtHtml = fs.readFileSync(path.resolve(builtArg), 'utf8');
    const hashes = verifyStampedIndexHtml(ROOT, builtHtml);
    console.log(
      `✓ Verified stamped asset hashes across ${Object.keys(hashes).length} bundles in ${builtArg}`
    );
  } else if (args.has('--check')) {
    const hashes = verifyIndexHtmlAssetHashes(ROOT);
    console.log(
      `✓ Repo index.html stays unhashed and deploy-time stamping verified across ${Object.keys(hashes).length} bundles`
    );
  } else {
    console.log(
      'Note: index.html asset hashes are now injected at deploy time via "node scripts/sync_version.js --out <path>".'
    );
    const hashes = verifyIndexHtmlAssetHashes(ROOT);
    console.log(
      `✓ Repo index.html stays unhashed and deploy-time stamping verified across ${Object.keys(hashes).length} bundles`
    );
  }
}

module.exports = {
  CONTROLLER_SCRIPTS,
  STATIC_TAG_ASSETS,
  LAZY_ATTR_ASSETS,
  PRELOADED_LAZY_ASSETS,
  computeAssetHashes,
  applyHashesToIndexHtml,
  verifyStampedIndexHtml,
  verifyIndexHtmlAssetHashes,
  stampIndexHtmlToFile,
};
