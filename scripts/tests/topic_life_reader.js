'use strict';
const assert = require('assert');
const { renderLifeEventFilter } = require('../topics/layout');
function runLifeReaderTests(generatedTopicMap) {
  runLifeInteractionTests();
  assert.strictEqual(renderLifeEventFilter('x', []), '');
  assert.strictEqual(renderLifeEventFilter('x', [{}]), '');
  const noQuotes = renderLifeEventFilter('events', [{}, {}]);
  assert(noQuotes.includes('共 2 条纪事') && !noQuotes.includes('data-life-quotes'));
  const withQuotes = renderLifeEventFilter('events', [{ quoteZh: '引文' }, {}]);
  assert(withQuotes.includes('data-life-quotes') && withQuotes.includes('1 条含引文'));
  assert(withQuotes.includes('诗文或史料摘录'));
  assert(renderLifeEventFilter('a"b', [{}, {}]).includes('data-life-filter="a&quot;b"'));
  for (const name of ['journey-libai.html', 'journey-dufu.html', 'person-xinqiji.html']) {
    const html = generatedTopicMap.get(name);
    assert(html && html.includes('data-life-filter='), `${name} needs reading controls`);
    assert(html.includes('class="stop-card"') && html.includes('class="source-cite"'),
      'Original chronology and source context must remain server-rendered');
  }
}
function runLifeInteractionTests() {
  const { element, runTopicsDocument } = require('./topic_browser_stub');
  const input = element(); const quotes = element(); const count = element();
  const reset = element(); const empty = element();
  const cards = [element({}, { '.poem-box': element() }), element()];
  cards[0].textContent = '纪事甲 摘录甲 来源甲'; cards[1].textContent = '纪事乙 地名乙 来源乙';
  const section = element({}, { '.stop-card': cards });
  const tools = element({ 'data-life-filter': 'events' }, {
    'input[type="search"]': input, '[data-life-quotes]': quotes, '[data-life-count]': count,
    '[data-life-empty]': empty, '[data-life-reset]': reset,
  });
  runTopicsDocument({ ids: { events: section }, selectors: { '[data-life-filter]': [tools] } });
  input.value = '摘录甲'; input.dispatch('input');
  assert(!cards[0].classList.contains('is-life-filtered-out') && cards[1].classList.contains('is-life-filtered-out'));
  input.value = ''; quotes.checked = true; quotes.dispatch('change');
  assert.strictEqual(count.textContent, '显示 1 / 2 条纪事');
  input.value = '地名乙'; input.dispatch('input');
  assert.strictEqual(count.textContent, '显示 0 / 2 条纪事'); assert(!empty.classList.contains('is-hidden'));
  reset.dispatch('click'); assert.strictEqual(quotes.checked, false);
  assert.strictEqual(count.textContent, '显示 2 / 2 条纪事'); assert(input.focused);
  assert.deepStrictEqual(cards.map((c) => c.textContent), ['纪事甲 摘录甲 来源甲', '纪事乙 地名乙 来源乙'],
    'Filtering must preserve every original event and its source text, in order');
}

module.exports = { runLifeReaderTests };
