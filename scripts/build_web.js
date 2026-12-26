#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { buildSnapshotBundles, excludePrefectureGeometry, loadSources } = require('./build_atlas');
const { generateAllOutputs } = require('./build_seo_topics');
const { syncIndexHtmlAssetHashes, verifyIndexHtmlAssetHashes } = require('./sync_version');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'public');
const sources = loadSources(root);
excludePrefectureGeometry(sources.doc);
const bundles = buildSnapshotBundles(sources);

fs.rmSync(output, { recursive: true, force: true });
for (const entry of [
  'index.html', 'css', 'topics/assets', 'geojson/jiangshan-locate.js',
  'manifest.webmanifest', 'robots.txt', 'sitemap.xml', 'llms.txt', 'LICENSE',
  'assets/audio', 'assets/terrain', 'assets/icons', 'assets/favicon.svg',
  'assets/terrain_relief.webp', 'assets/terrain_relief_mobile.webp',
]) {
  fs.cpSync(path.join(root, entry), path.join(output, entry), { recursive: true });
}

const jsDirectory = path.join(output, 'js');
fs.cpSync(path.join(root, 'js'), jsDirectory, {
  recursive: true,
  filter(source) {
    const relative = path.relative(root, source);
    return relative !== 'js/snapshots' && !Object.hasOwn(bundles, relative);
  },
});
for (const [file, contents] of Object.entries(bundles)) {
  const target = path.join(output, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, contents);
}
syncIndexHtmlAssetHashes(output);
verifyIndexHtmlAssetHashes(output);

const { allTopicPages } = generateAllOutputs({ jsDirectory });
for (const { filename, html } of allTopicPages) {
  fs.writeFileSync(path.join(output, 'topics', filename), html);
}
console.log(`Static web build ready in public/ with ${allTopicPages.length} topic pages`);
