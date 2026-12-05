'use strict';
const assert = require('assert');
const { personLifespanAttributes, buildPersonsIndexPage } = require('../topics/pages/persons_index');

function runPersonYearTests() {
  runYearInteractionTests();
  const known = { key: 'known', zh: '已知人物', en: 'Known', dynastyKey: 'tang', span: [701, 762] };
  assert(personLifespanAttributes(known).includes('data-person-birth="701"'));
  assert(personLifespanAttributes({ ...known, span: [-551, -479] }).includes('data-person-death="-479"'));
  for (const spanUnknown of ['birth', 'death', 'both', 'present']) {
    assert.strictEqual(personLifespanAttributes({ ...known, spanUnknown }), '',
      'Unknown dates must not turn routing placeholders into known lifespans');
  }
  for (const extra of [{ isRelic: true }, { isStory: true }, { span: [20, 10] },
    { span: [0, 10] }, { span: [1, NaN] }, { span: [1.5, 10] }, { span: null }]) {
    assert.strictEqual(personLifespanAttributes({ ...known, ...extra }), '');
  }
  const unknown = { ...known, key: 'unknown', zh: '生卒不详人物', spanUnknown: 'both' };
  const relic = { ...known, key: 'relic', zh: '国器', isRelic: true };
  const html = buildPersonsIndexPage({
    journeys: [{ key: known.key, titleZh: known.zh, titleEn: known.en, spanZh: '701—762', stops: [] }],
    personProfileByKey: new Map([[known.key, known]]),
    personMonographItems: [{ profile: relic, meta: { slug: 'person-relic', dynastyTitle: '唐', spanZh: '701—762' } }],
    directoryOnlyPersons: [{ profile: unknown }, { profile: { ...known, key: 'directory' } }],
    allDynasties: [{ key: 'tang', title: '唐' }], assetHashes: {},
  }).html;
  const rows = [...html.matchAll(/<tr([^>]*)>([\s\S]*?)<\/tr>/g)];
  assert(rows.find((r) => r[2].includes('journey-known.html'))[1].includes('data-person-birth="701"'));
  assert(rows.find((r) => r[2].includes('?person=directory'))[1].includes('data-person-death="762"'));
  assert(!rows.find((r) => r[2].includes('生卒不详人物'))[1].includes('data-person-birth'));
  assert(!rows.find((r) => r[2].includes('person-relic.html'))[1].includes('data-person-birth'));
  assert(html.includes('无公元 0 年') && html.includes('同代不代表相识'));
  assert(!html.includes('undefined'));
}
function runYearInteractionTests() {
  const { element, runTopicsDocument } = require('./topic_browser_stub');
  const input = element({ 'data-filter-table': 'tbl-persons' });
  const year = element(); year.value = '744'; const error = element(); const clear = element(); const count = element();
  const known = (name, birth, death, tags) => {
    const row = element({ 'data-person-birth': String(birth), 'data-person-death': String(death), 'data-tags': tags });
    row.textContent = name; return row;
  };
  const rows = [known('李白', 701, 762, 'tang'), known('杜甫', 712, 770, 'tang'),
    known('秦始皇', -259, -210, 'qin'), element(), element()];
  rows[3].textContent = '生卒不详'; rows[4].textContent = '国器';
  const tbody = element({}, { 'tr:not(.filter-empty-row)': rows });
  const table = element(); table.tBodies = [tbody]; table.tHead = { rows: [{ cells: [{}, {}] }] };
  const tools = element({}, { input: year, '[role="status"]': error, '[data-year-clear]': clear });
  const tang = element({ 'data-filter-preset-val': 'tang' });
  runTopicsDocument({ ids: { 'tbl-persons': table }, selectors: {
    '[data-filter-table]': [input], '[data-filter-count="tbl-persons"]': count,
    '[data-year-filter="tbl-persons"]': tools,
    '.filter-preset-btn[data-filter-preset-table="tbl-persons"]': [tang],
  } });
  const visible = () => rows.filter((r) => !r.classList.contains('is-filtered-out')).map((r) => r.textContent);
  assert.deepStrictEqual(visible(), ['李白', '杜甫'], 'A browser-restored year must apply on initialization');
  year.value = '762'; year.dispatch('input'); assert.deepStrictEqual(visible(), ['李白', '杜甫']);
  year.value = '763'; year.dispatch('input'); assert.deepStrictEqual(visible(), ['杜甫']);
  year.value = '-221'; year.dispatch('input'); assert.deepStrictEqual(visible(), ['秦始皇']);
  for (const bad of ['0', '744.5', '唐', '1e3']) {
    year.value = bad; year.dispatch('input'); assert.strictEqual(year.getAttribute('aria-invalid'), 'true');
    assert(error.textContent.includes('当前未应用年份条件')); assert.strictEqual(visible().length, 5);
  }
  year.value = '744'; year.dispatch('input'); input.value = '李白'; input.dispatch('input');
  assert.deepStrictEqual(visible(), ['李白']);
  input.value = ''; input.dispatch('input'); year.value = '-221'; year.dispatch('input');
  tang.dispatch('click'); assert.deepStrictEqual(visible(), []);
  clear.dispatch('click'); assert.deepStrictEqual(visible(), ['李白', '杜甫']);
}

module.exports = { runPersonYearTests };
if (require.main === module) { runPersonYearTests(); console.log('✓ Person-directory known lifespan regressions passed'); }
