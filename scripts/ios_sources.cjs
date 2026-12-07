'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { encodeBundle, loadSources } = require('./build_atlas');

const sources = [
  'china_geo_data.js', 'atlas_snapshots.js', 'map_data.js',
  'lore_core.js', 'lore_detail.js', 'event_pinyin.js', 'i18n_dict.js', 'zh_hant.js',
  'app.js', 'atlas_person.js', 'atlas_genealogy.js', 'atlas_search.js', 'atlas_api.js', 'atlas_quiz.js',
];

function polygonsOf(shape) {
  if (!shape) return [];
  return shape.type === 'Polygon' ? [shape.coordinates] : shape.coordinates;
}

// Match shared closed rings regardless of their starting vertex or winding.
function ringKey(ring) {
  const edges = [];
  let previous = ring[0].join(',');
  for (const point of ring.slice(1)) {
    const next = point.join(',');
    edges.push(previous < next ? previous + '>' + next : next + '>' + previous);
    previous = next;
  }
  return edges.sort().join(';');
}

function readNativeSources(root) {
  const { doc } = loadSources(root);
  // The web sources mix CHGIS and Hartwell features without per-feature provenance.
  // Some Warring States and Qin commanderies also appear as regions.
  const prefectures = new Set(Object.values(doc.snapshots).flatMap((snapshot) => snapshot.prefectures ?? []));
  const restrictedRings = new Set([...prefectures].flatMap((id) =>
    polygonsOf(doc.features[id].shape).flat().map(ringKey)
  ));
  doc.features = doc.features.map((feature, id) => {
    if (prefectures.has(id)) return null;
    const polygons = polygonsOf(feature.shape);
    const retained = polygons.filter((polygon) =>
      polygon.every((ring) => !restrictedRings.has(ringKey(ring)))
    );
    if (retained.length === polygons.length) return feature;
    if (!retained.length) return null;
    return { ...feature, shape: { type: 'MultiPolygon', coordinates: retained } };
  });
  const includeFeature = (id) => doc.features[id] !== null;

  // Filter before encoding so unused rings and anchors never enter the bundle.
  for (const [key, snapshot] of Object.entries(doc.snapshots)) {
    if (Array.isArray(snapshot)) {
      doc.snapshots[key] = snapshot.filter(includeFeature);
      continue;
    }
    delete snapshot.prefectures;
    delete snapshot.prefRef;
    for (const layer of ['regions', 'polities']) {
      if (snapshot[layer]) snapshot[layer] = snapshot[layer].filter(includeFeature);
    }
  }
  const scripts = new Map(sources.map((name) => [
    name,
    name === 'atlas_snapshots.js' ? encodeBundle(doc) : fs.readFileSync(path.join(root, 'js', name), 'utf8'),
  ]));
  scripts.set('native.js', fs.readFileSync(path.join(root, 'scripts/ios_engine.js'), 'utf8'));
  return scripts;
}

module.exports = { readNativeSources };
