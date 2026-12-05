'use strict';
const assert = require('assert');
const { renderCompareChoice } = require('../topics/pages/persons_index');
function runPersonCompareTests(generatedTopicMap) {
  runCompareInteractionTests();
  assert.strictEqual(renderCompareChoice({ isRelic: true }), '');
  assert.strictEqual(renderCompareChoice({ isStory: true }), '');
  const escaped = renderCompareChoice({ key: 'a"b', zh: '<姓名>' });
  assert(escaped.includes('value="a&quot;b"') && escaped.includes('&lt;姓名&gt;'));
  const html = generatedTopicMap.get('persons.html');
  assert(html.includes('data-person-comparison') && html.includes('任选 2—4 位人物'));
  for (const key of ['libai', 'dufu', 'sushi', 'xinqiji']) {
    assert(html.includes(`data-person-compare value="${key}"`), `${key} must be selectable`);
  }
  for (const key of ['yuxi', 'qingming']) {
    assert(!html.includes(`data-person-compare value="${key}"`), 'Relics are outside the person workflow');
  }
  assert(html.includes('data-map-base="../"'));
  assert(!html.includes('data-person-compare value="undefined"'));
}
function runCompareInteractionTests() {
  const { element, runTopicsDocument } = require('./topic_browser_stub');
  const choices = ['libai', 'dufu', 'gaoshi', 'wangwei', 'sushi'].map((key) => {
    const el = element({ 'data-person-name': key }); el.value = key; el.parentElement = element(); return el;
  });
  const selected = element(); const open = element({ 'data-map-base': '../?lang=en' });
  const clear = element(); const status = element();
  const tools = element({}, { '[data-person-compare-selected]': selected, '[data-person-compare-open]': open,
    '[data-person-compare-clear]': clear, '[data-person-compare-status]': status });
  runTopicsDocument({ selectors: { '[data-person-comparison]': tools, '[data-person-compare]': choices } });
  assert.strictEqual(open.getAttribute('href'), null);
  choices[0].checked = true; choices[0].dispatch('change'); assert.strictEqual(open.getAttribute('href'), null);
  choices[1].checked = true; choices[1].dispatch('change');
  assert.strictEqual(open.getAttribute('href'), '../?lang=en&person=libai,dufu');
  for (const choice of choices.slice(2, 4)) { choice.checked = true; choice.dispatch('change'); }
  assert.strictEqual(choices[4].disabled, true);
  choices[4].checked = true; choices[4].dispatch('change');
  assert.strictEqual(choices[4].checked, false); assert.strictEqual(selected.children.length, 4);
  selected.children[0].dispatch('click'); assert.strictEqual(choices[0].checked, false);
  assert.strictEqual(choices[4].disabled, false);
  assert.strictEqual(open.getAttribute('href'), '../?lang=en&person=dufu,gaoshi,wangwei');
  clear.dispatch('click'); assert.strictEqual(open.getAttribute('href'), null);
  assert(choices.every((c) => !c.checked && !c.disabled));
  choices[0].checked = true; choices[0].dispatch('change'); selected.children[0].dispatch('click');
  assert.strictEqual(status.focused, true, 'Removing the last chip must leave keyboard focus on a live element');
}

module.exports = { runPersonCompareTests };
