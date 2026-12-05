// Minimal DOM adapters for event-driven topic-script regressions. Real layout is
// covered separately by audit_layout and browser checks; this is not a browser.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
function element(attrs = {}, selectors = {}) {
  const classes = new Set();
  const listeners = {};
  const children = [];
  let text = '';
  let textNode = null;
  return {
    value: '', checked: false, disabled: false, selectors,
    classList: {
      add: (...names) => names.forEach((n) => classes.add(n)),
      remove: (...names) => names.forEach((n) => classes.delete(n)),
      contains: (n) => classes.has(n),
      toggle: (n, force) => { const yes = force === undefined ? !classes.has(n) : !!force;
        if (yes) classes.add(n); else classes.delete(n); return yes; },
    },
    getAttribute: (n) => Object.prototype.hasOwnProperty.call(attrs, n) ? attrs[n] : null,
    setAttribute: (n, v) => { attrs[n] = String(v); },
    removeAttribute: (n) => { delete attrs[n]; },
    addEventListener: (n, fn) => { (listeners[n] || (listeners[n] = [])).push(fn); },
    dispatch(n) { for (const fn of listeners[n] || []) fn.call(this); },
    querySelector: (s) => selectors[s] || null,
    querySelectorAll: (s) => selectors[s] || [],
    appendChild: (c) => { children.push(c); },
    removeChild: (c) => { children.splice(children.indexOf(c), 1); },
    get firstChild() { return children[0] || textNode; },
    get textContent() { return text; },
    set textContent(v) { text = String(v); textNode = text ? { nodeValue: text } : null; },
    focus() { this.focused = true; },
    children,
  };
}
function runTopicsDocument({ selectors = {}, ids = {} } = {}) {
  const doc = element({}, selectors);
  doc.title = 'Topic test';
  doc.documentElement = { lang: 'zh' };
  doc.getElementById = (id) => ids[id] || null;
  doc.createElement = () => element();
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../../topics/assets/topics.js'), 'utf8'),
    { document: doc, window: {} }, { filename: 'topics.js' });
  doc.dispatch('DOMContentLoaded');
  return doc;
}
module.exports = { element, runTopicsDocument };
