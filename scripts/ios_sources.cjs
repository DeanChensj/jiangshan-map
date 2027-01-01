'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { encodeBundle, loadSources, excludePrefectureGeometry } = require('./build_atlas');

const sources = [
  'china_geo_data.js', 'atlas_snapshots.js', 'map_data.js',
  'lore_core.js', 'lore_detail.js', 'event_pinyin.js', 'i18n_dict.js', 'zh_hant.js',
  'app.js', 'atlas_person.js', 'atlas_genealogy.js', 'atlas_search.js', 'atlas_api.js', 'atlas_quiz.js',
];

function readNativeSources(root) {
  const { doc } = loadSources(root);
  excludePrefectureGeometry(doc);
  const scripts = new Map(sources.map((name) => [
    name,
    name === 'atlas_snapshots.js' ? encodeBundle(doc) : fs.readFileSync(path.join(root, 'js', name), 'utf8'),
  ]));
  scripts.set('native.js', fs.readFileSync(path.join(root, 'scripts/ios_engine.js'), 'utf8'));
  return scripts;
}

module.exports = { readNativeSources };
