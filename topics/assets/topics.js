(function () {
  'use strict';

  var STORAGE_KEY = 'jiangshan_topic_hant';
  var origTextMap = new WeakMap();
  var origTitle = document.title;
  var origAttrMap = new WeakMap();
  var hantLoadingPromise = null;
  var isHantActive = false;

  function toHansQuery(str) {
    if (window.ZH_HANT_CONV && typeof window.ZH_HANT_CONV.toHans === 'function') {
      return window.ZH_HANT_CONV.toHans(str);
    }
    return str;
  }

  // 1. Instant Table Filter
  function initTableFilters() {
    var inputs = document.querySelectorAll('[data-filter-table]');
    for (var i = 0; i < inputs.length; i++) {
      (function (input) {
        var tableId = input.getAttribute('data-filter-table');
        var table = document.getElementById(tableId);
        if (!table) return;
        var tbody = table.tBodies && table.tBodies[0];
        if (!tbody) return;
        var countEl = document.querySelector('[data-filter-count="' + tableId + '"]');
        var clearBtn = document.querySelector('[data-filter-clear="' + tableId + '"]');
        var rows = Array.prototype.slice.call(
          tbody.querySelectorAll('tr:not(.filter-empty-row):not(.monarch-group-row)')
        );
        var groupRows = Array.prototype.slice.call(tbody.querySelectorAll('tr.monarch-group-row'));
        var colCount = (table.tHead && table.tHead.rows[0] && table.tHead.rows[0].cells.length) || 5;

        var emptyRow = document.createElement('tr');
        emptyRow.className = 'filter-empty-row is-hidden';
        var emptyTd = document.createElement('td');
        emptyTd.colSpan = colCount;
        emptyTd.textContent = '未检索到匹配条目';
        emptyRow.appendChild(emptyTd);
        tbody.appendChild(emptyRow);

        var rowSearchText = rows.map(function (tr) {
          var extra = tr.getAttribute('data-search') || '';
          var txt = (extra + ' ' + (tr.textContent || '')).replace(/\s+/g, ' ').trim().toLowerCase();
          return txt;
        });
        var rowTags = rows.map(function (tr) {
          var raw = (tr.getAttribute('data-tags') || '').trim().toLowerCase();
          return raw ? raw.split(/\s+/) : [];
        });

        var presetBtns = Array.prototype.slice.call(
          document.querySelectorAll('.filter-preset-btn[data-filter-preset-table="' + tableId + '"]')
        );
        var activePreset = '';

        function syncPresetButtons() {
          for (var p = 0; p < presetBtns.length; p++) {
            var pVal = (presetBtns[p].getAttribute('data-filter-preset-val') || '').trim().toLowerCase();
            presetBtns[p].classList.toggle('is-active', pVal === activePreset);
          }
        }

        function matchesPreset(idx) {
          if (!activePreset) return true;
          var want = activePreset.split(',');
          var tags = rowTags[idx];
          for (var w = 0; w < want.length; w++) {
            if (tags.indexOf(want[w]) !== -1) return true;
          }
          return false;
        }

        function applyFilter() {
          var rawQ = (input.value || '').trim().toLowerCase();
          var hansQ = rawQ ? toHansQuery(rawQ).toLowerCase() : '';
          var isFiltered = !!(rawQ || activePreset);
          var matched = 0;
          for (var j = 0; j < rows.length; j++) {
            var haystack = rowSearchText[j];
            var textOk = !rawQ || haystack.indexOf(rawQ) !== -1 || (hansQ && toHansQuery(haystack).indexOf(hansQ) !== -1);
            var show = textOk && matchesPreset(j);
            rows[j].classList.toggle('is-filtered-out', !show);
            if (show) matched++;
          }
          if (groupRows.length) {
            for (var g = 0; g < groupRows.length; g++) {
              var gId = groupRows[g].getAttribute('data-group');
              var hasVisible = rows.some(function (tr) {
                return tr.getAttribute('data-group') === gId && !tr.classList.contains('is-filtered-out');
              });
              groupRows[g].classList.toggle('is-filtered-out', !hasVisible);
            }
          }
          emptyRow.classList.toggle('is-hidden', matched > 0 || !isFiltered);
          if (countEl) {
            var countZh = isFiltered ? '匹配 ' + matched + ' / ' + rows.length + ' 项' : '共 ' + rows.length + ' 项';
            var conv = window.ZH_HANT_CONV;
            countEl.textContent = isHantActive && conv ? conv.toHant(countZh) : countZh;
            if (countEl.firstChild) {
              origTextMap.set(countEl.firstChild, countZh);
            }
          }
          if (clearBtn) {
            clearBtn.classList.toggle('is-hidden', !rawQ);
          }
          syncPresetButtons();
        }

        input.addEventListener('input', applyFilter);
        if (clearBtn) {
          clearBtn.addEventListener('click', function () {
            input.value = '';
            applyFilter();
            input.focus();
          });
        }
        for (var k = 0; k < presetBtns.length; k++) {
          (function (btn) {
            btn.addEventListener('click', function () {
              activePreset = (btn.getAttribute('data-filter-preset-val') || '').trim().toLowerCase();
              applyFilter();
            });
          })(presetBtns[k]);
        }
      })(inputs[i]);
    }
  }

  // Directory-only entry into the map's existing 2–4 person comparison.
  function initPersonComparison() {
    var tools = document.querySelector('[data-person-comparison]');
    if (!tools) return;
    var choices = Array.prototype.slice.call(document.querySelectorAll('[data-person-compare]'));
    var selected = [];
    var selectedBox = tools.querySelector('[data-person-compare-selected]');
    var openLink = tools.querySelector('[data-person-compare-open]');
    var clear = tools.querySelector('[data-person-compare-clear]');
    var status = tools.querySelector('[data-person-compare-status]');
    if (!selectedBox || !openLink || !clear || !status) return;
    var mapBase = openLink.getAttribute('data-map-base');
    if (!mapBase) return;

    function syncSelection() {
      for (var i = 0; i < choices.length; i++) {
        choices[i].disabled = selected.length >= 4 && selected.indexOf(choices[i]) === -1;
      }
      while (selectedBox.firstChild) selectedBox.removeChild(selectedBox.firstChild);
      selected.forEach(function (choice) {
        var remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'chip-link';
        var removeText = choice.getAttribute('data-person-name') + ' · 移除';
        remove.textContent = isHantActive && window.ZH_HANT_CONV ? window.ZH_HANT_CONV.toHant(removeText) : removeText;
        if (remove.firstChild) origTextMap.set(remove.firstChild, removeText);
        remove.addEventListener('click', function () {
          choice.checked = false;
          selected.splice(selected.indexOf(choice), 1);
          syncSelection();
          if (selected.length) clear.focus();
          else status.focus();
        });
        selectedBox.appendChild(remove);
      });
      var ready = selected.length >= 2;
      if (ready) {
        openLink.setAttribute('href', mapBase + (mapBase.indexOf('?') < 0 ? '?' : '&') +
          'person=' + selected.map(function (c) { return encodeURIComponent(c.value); }).join(','));
      } else {
        openLink.removeAttribute('href');
      }
      openLink.setAttribute('aria-disabled', ready ? 'false' : 'true');
      clear.disabled = selected.length === 0;
      var message = '已选 ' + selected.length + ' / 4 位' +
        (selected.length < 2 ? '，请至少选择 2 位。' : selected.length === 4 ? '，已达地图并观上限；可先移除再添加。' : '，可打开地图或继续添加。');
      status.textContent = isHantActive && window.ZH_HANT_CONV ? window.ZH_HANT_CONV.toHant(message) : message;
      if (status.firstChild) origTextMap.set(status.firstChild, message);
    }
    choices.forEach(function (choice) {
      choice.checked = false;
      choice.parentElement.classList.remove('is-hidden');
      choice.addEventListener('change', function () {
        var idx = selected.indexOf(choice);
        if (choice.checked && idx === -1) {
          if (selected.length < 4) selected.push(choice);
          else choice.checked = false;
        } else if (!choice.checked && idx !== -1) selected.splice(idx, 1);
        syncSelection();
      });
    });
    clear.addEventListener('click', function () {
      selected.forEach(function (choice) { choice.checked = false; });
      selected = [];
      syncSelection();
    });
    tools.classList.remove('is-hidden');
    syncSelection();
  }

  // 2. TOC Scroll-Spy
  function initTocScrollSpy() {
    var links = Array.prototype.slice.call(document.querySelectorAll('.topic-toc .toc-link[href^="#"]'));
    if (!links.length) return;
    var linkById = Object.create(null);
    var targets = [];
    for (var i = 0; i < links.length; i++) {
      var id = (links[i].getAttribute('href') || '').slice(1);
      var target = id && document.getElementById(id);
      if (target) {
        linkById[id] = links[i];
        targets.push(target);
      }
    }
    if (!targets.length) return;

    function setActive(activeId) {
      for (var j = 0; j < links.length; j++) {
        links[j].classList.toggle('is-active', links[j] === linkById[activeId]);
      }
      var activeLink = linkById[activeId];
      var tocBox = activeLink && activeLink.closest ? activeLink.closest('.topic-toc') : null;
      if (tocBox && window.innerWidth < 1080 && tocBox.scrollWidth > tocBox.clientWidth) {
        var targetLeft = activeLink.offsetLeft - (tocBox.clientWidth - activeLink.offsetWidth) / 2;
        tocBox.scrollLeft = Math.max(0, targetLeft);
      }
    }

    setActive(targets[0].id);

    if (typeof IntersectionObserver !== 'function') return;
    var obs = new IntersectionObserver(
      function (entries) {
        for (var k = 0; k < entries.length; k++) {
          if (entries[k].isIntersecting) {
            setActive(entries[k].target.id);
            break;
          }
        }
      },
      { rootMargin: '-18% 0px -68% 0px', threshold: 0 }
    );
    for (var m = 0; m < targets.length; m++) {
      obs.observe(targets[m]);
    }
  }

  // 3. Lossless Simplified <-> Traditional Chinese Toggle (lazy-loads ../js/zh_hant.js)
  function getHantHash() {
    var scripts = document.querySelectorAll('script[data-v-hant]');
    if (scripts.length) return scripts[0].getAttribute('data-v-hant') || '';
    return '';
  }

  function loadZhHantLib() {
    if (window.ZH_HANT_CONV && typeof window.ZH_HANT_CONV.toHant === 'function') {
      return Promise.resolve(window.ZH_HANT_CONV);
    }
    if (hantLoadingPromise) return hantLoadingPromise;
    hantLoadingPromise = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      var hash = getHantHash();
      s.src = '../js/zh_hant.js' + (hash ? '?v=' + encodeURIComponent(hash) : '');
      s.onload = function () {
        if (window.ZH_HANT_CONV) resolve(window.ZH_HANT_CONV);
        else reject(new Error('ZH_HANT_CONV not initialized'));
      };
      s.onerror = function () {
        hantLoadingPromise = null;
        reject(new Error('Failed to load ../js/zh_hant.js'));
      };
      document.head.appendChild(s);
    });
    return hantLoadingPromise;
  }

  function walkTextNodes(rootEl, fn) {
    if (!rootEl || typeof document.createTreeWalker !== 'function') return;
    var walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        var p = node.parentElement;
        while (p) {
          var tag = p.tagName;
          if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'CODE') {
            return NodeFilter.FILTER_REJECT;
          }
          if (
            p.classList &&
            (p.classList.contains('en-sub') ||
              p.classList.contains('stop-sub-en') ||
              p.classList.contains('no-hant'))
          ) {
            return NodeFilter.FILTER_REJECT;
          }
          if (p === rootEl) break;
          p = p.parentElement;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    var nodes = [];
    var cur;
    while ((cur = walker.nextNode())) nodes.push(cur);
    for (var i = 0; i < nodes.length; i++) fn(nodes[i]);
  }

  function applyHantState(enableHant) {
    var conv = window.ZH_HANT_CONV;
    if (enableHant && !conv) return;
    var roots = document.querySelectorAll('header, .page-shell');
    for (var r = 0; r < roots.length; r++) {
      walkTextNodes(roots[r], function (textNode) {
        if (!origTextMap.has(textNode)) {
          origTextMap.set(textNode, textNode.nodeValue);
        }
        var baseVal = origTextMap.get(textNode);
        textNode.nodeValue = enableHant ? conv.toHant(baseVal) : baseVal;
      });
      var attrEls = roots[r].querySelectorAll('[placeholder], [title]');
      for (var a = 0; a < attrEls.length; a++) {
        var el = attrEls[a];
        if ((el.classList && el.classList.contains('no-hant')) || (el.closest && el.closest('.no-hant'))) {
          continue;
        }
        if (!origAttrMap.has(el)) {
          origAttrMap.set(el, {
            placeholder: el.getAttribute('placeholder'),
            title: el.getAttribute('title'),
          });
        }
        var saved = origAttrMap.get(el);
        if (saved.placeholder !== null) {
          el.setAttribute('placeholder', enableHant ? conv.toHant(saved.placeholder) : saved.placeholder);
        }
        if (saved.title !== null) {
          el.setAttribute('title', enableHant ? conv.toHant(saved.title) : saved.title);
        }
      }
    }
    document.title = enableHant ? conv.toHant(origTitle) : origTitle;
    document.documentElement.lang = enableHant ? 'zh-Hant' : 'zh-CN';
    isHantActive = enableHant;

    var btn = document.getElementById('act-topic-hant');
    if (btn) {
      btn.setAttribute('aria-pressed', enableHant ? 'true' : 'false');
      btn.textContent = enableHant ? '简' : '繁';
      btn.setAttribute('title', enableHant ? '切换回简体中文' : '切換為繁體中文');
    }
  }

  function readSavedHantPref() {
    try {
      var params = new URLSearchParams(window.location.search || '');
      var langParam = (params.get('lang') || '').toLowerCase();
      if (langParam === 'zh-tw' || langParam === 'zh-hant') return true;
      return window.localStorage && window.localStorage.getItem(STORAGE_KEY) === '1';
    } catch (_) {
      return false;
    }
  }

  function writeSavedHantPref(val) {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, val ? '1' : '0');
      }
    } catch (_) {}
  }

  function initHantToggle() {
    if ((document.documentElement.lang || '').toLowerCase().indexOf('en') === 0) return;
    var btn = document.getElementById('act-topic-hant');
    if (btn) {
      btn.addEventListener('click', function () {
        var nextState = !isHantActive;
        if (nextState) {
          loadZhHantLib()
            .then(function () {
              applyHantState(true);
              writeSavedHantPref(true);
            })
            .catch(function () {});
        } else {
          applyHantState(false);
          writeSavedHantPref(false);
        }
      });
    }
    if (readSavedHantPref()) {
      loadZhHantLib()
        .then(function () {
          applyHantState(true);
        })
        .catch(function () {});
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    initTableFilters();
    initPersonComparison();
    initTocScrollSpy();
    initHantToggle();
  });
})();
