'use strict';

const fs = require('node:fs');
const path = require('node:path');

// Node-only lookup for opt-in inspect exports; no citation data in the browser bundle.
function loadJourneySources() {
  const dir = path.join(__dirname, '..', 'data', 'sources');
  const read = (file) => JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
  const works = read('works.json');
  return new Map(
    Object.entries(read('journeys.json')).filter(([key]) => key.startsWith('journey:')).map(
      ([sourceKey, refs]) => [sourceKey, refs.map((ref) => {
        const work = works[ref.w];
        return {
          sourceKey,
          workId: ref.w,
          titleZh: work.zh,
          titleEn: work.en,
          locator: ref.loc,
          ...(ref.note ? { note: ref.note } : {}),
          ...(ref.url ? { url: ref.url } : {}),
        };
      })]
    )
  );
}

module.exports = { loadJourneySources };
