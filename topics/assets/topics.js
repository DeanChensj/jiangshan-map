(function () {
  'use strict';

  var STORAGE_KEY = 'jiangshan_topic_hant';
  var LOCALE_KEY = 'jiangshan_locale';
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

  // 1. Instant Table Filter (supports single tableId or comma-separated tableIds)
  function initTableFilters() {
    var inputs = document.querySelectorAll('[data-filter-table]');
    for (var i = 0; i < inputs.length; i++) {
      (function (input) {
        var rawIds = input.getAttribute('data-filter-table') || '';
        var tableIds = rawIds
          .split(',')
          .map(function (s) {
            return s.trim();
          })
          .filter(Boolean);
        var entries = [];
        var totalRows = 0;

        for (var t = 0; t < tableIds.length; t++) {
          var tbl = document.getElementById(tableIds[t]);
          var tbody = tbl && tbl.tBodies && tbl.tBodies[0];
          if (!tbody) continue;
          var rows = Array.prototype.slice.call(
            tbody.querySelectorAll('tr:not(.filter-empty-row):not(.monarch-group-row)')
          );
          var groupRows = Array.prototype.slice.call(tbody.querySelectorAll('tr.monarch-group-row'));
          var colCount = (tbl.tHead && tbl.tHead.rows[0] && tbl.tHead.rows[0].cells.length) || 5;
          var emptyRow = null;
          if (tableIds.length === 1) {
            emptyRow = document.createElement('tr');
            emptyRow.className = 'filter-empty-row is-hidden';
            var emptyTd = document.createElement('td');
            emptyTd.colSpan = colCount;
            emptyTd.textContent = '未检索到匹配条目';
            emptyRow.appendChild(emptyTd);
            tbody.appendChild(emptyRow);
          }
          var rowSearchText = rows.map(function (tr) {
            var extra = tr.getAttribute('data-search') || '';
            return (extra + ' ' + (tr.textContent || '')).replace(/\s+/g, ' ').trim().toLowerCase();
          });
          totalRows += rows.length;
          entries.push({
            section: tbl.closest ? tbl.closest('section.section-card') : null,
            rows: rows,
            groupRows: groupRows,
            rowSearchText: rowSearchText,
            emptyRow: emptyRow,
          });
        }
        if (!entries.length) return;

        var isMulti = entries.length > 1;
        var countEl = document.querySelector('[data-filter-count="' + rawIds + '"]');
        var clearBtn = document.querySelector('[data-filter-clear="' + rawIds + '"]');
        var emptyBox = isMulti ? document.querySelector('[data-filter-empty="' + rawIds + '"]') : null;

        function applyFilter() {
          var rawQ = (input.value || '').trim().toLowerCase();
          var hansQ = rawQ ? toHansQuery(rawQ).toLowerCase() : '';
          var isFiltered = !!rawQ;
          var totalMatched = 0;

          for (var e = 0; e < entries.length; e++) {
            var entry = entries[e];
            var tableMatched = 0;
            for (var j = 0; j < entry.rows.length; j++) {
              var haystack = entry.rowSearchText[j];
              var show = !rawQ || haystack.indexOf(rawQ) !== -1 || (hansQ && toHansQuery(haystack).indexOf(hansQ) !== -1);
              entry.rows[j].classList.toggle('is-filtered-out', !show);
              if (show) tableMatched++;
            }
            if (entry.groupRows.length) {
              for (var g = 0; g < entry.groupRows.length; g++) {
                var gId = entry.groupRows[g].getAttribute('data-group');
                var hasVisible = entry.rows.some(function (tr) {
                  return tr.getAttribute('data-group') === gId && !tr.classList.contains('is-filtered-out');
                });
                entry.groupRows[g].classList.toggle('is-filtered-out', !hasVisible);
              }
            }
            if (entry.emptyRow) {
              entry.emptyRow.classList.toggle('is-hidden', tableMatched > 0 || !isFiltered);
            }
            if (isMulti && entry.section) {
              entry.section.classList.toggle('is-filtered-empty', isFiltered && tableMatched === 0);
            }
            totalMatched += tableMatched;
          }

          if (emptyBox) {
            emptyBox.classList.toggle('is-hidden', totalMatched > 0 || !isFiltered);
          }
          if (countEl) {
            var countZh = isFiltered ? '匹配 ' + totalMatched + ' / ' + totalRows + ' 项' : '共 ' + totalRows + ' 项';
            var conv = window.ZH_HANT_CONV;
            countEl.textContent = isHantActive && conv ? conv.toHant(countZh) : countZh;
            if (countEl.firstChild) {
              origTextMap.set(countEl.firstChild, countZh);
            }
          }
          if (clearBtn) {
            clearBtn.classList.toggle('is-hidden', !rawQ);
          }
        }

        input.addEventListener('input', applyFilter);
        if (clearBtn) {
          clearBtn.addEventListener('click', function () {
            input.value = '';
            applyFilter();
            input.focus();
          });
        }
      })(inputs[i]);
    }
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

    syncLocaleMenuSelection(enableHant ? 'zh-tw' : 'zh');
  }

  function syncLocaleMenuSelection(activeLocale) {
    var pop = document.getElementById('topic-locale-popover');
    if (!pop) return;
    var items = pop.querySelectorAll('.locale-pop-item');
    for (var i = 0; i < items.length; i++) {
      var active = items[i].getAttribute('data-locale') === activeLocale;
      items[i].classList.toggle('is-selected', active);
      items[i].setAttribute('aria-checked', active ? 'true' : 'false');
    }
  }

  function readSavedHantPref() {
    try {
      var params = new URLSearchParams(window.location.search || '');
      var langParam = (params.get('lang') || '').toLowerCase();
      if (langParam === 'zh-tw' || langParam === 'zh-hant') {
        writeSavedHantPref(true);
        return true;
      }
      if (langParam === 'zh' || langParam === 'zh-cn' || langParam === 'zh-hans') {
        writeSavedHantPref(false);
        return false;
      }
      if (window.localStorage) {
        var locPref = (window.localStorage.getItem(LOCALE_KEY) || '').toLowerCase();
        if (locPref === 'zh-tw') return true;
        if (locPref === 'zh') return false;
        return window.localStorage.getItem(STORAGE_KEY) === '1';
      }
      return false;
    } catch (_) {
      return false;
    }
  }

  function writeSavedHantPref(val) {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, val ? '1' : '0');
        window.localStorage.setItem(LOCALE_KEY, val ? 'zh-tw' : 'zh');
      }
    } catch (_) {}
  }

  function writeSavedLocale(locale) {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(LOCALE_KEY, locale);
        if (locale === 'zh-tw') window.localStorage.setItem(STORAGE_KEY, '1');
        else if (locale === 'zh') window.localStorage.setItem(STORAGE_KEY, '0');
      }
    } catch (_) {}
  }

  function initLocaleMenu() {
    var isEnPage = (document.documentElement.lang || '').toLowerCase().indexOf('en') === 0;
    var btn = document.getElementById('act-topic-locale');
    var pop = document.getElementById('topic-locale-popover');

    function closeMenu() {
      if (!pop || !btn) return;
      pop.classList.add('is-hidden');
      btn.classList.remove('is-active');
      btn.setAttribute('aria-expanded', 'false');
    }

    function openMenu() {
      if (!pop || !btn) return;
      pop.classList.remove('is-hidden');
      btn.classList.add('is-active');
      btn.setAttribute('aria-expanded', 'true');
    }

    if (btn && pop) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        if (pop.classList.contains('is-hidden')) openMenu();
        else closeMenu();
      });

      document.addEventListener('click', function (e) {
        if (pop.classList.contains('is-hidden')) return;
        if (pop.contains(e.target) || btn.contains(e.target)) return;
        closeMenu();
      });

      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !pop.classList.contains('is-hidden')) {
          closeMenu();
          btn.focus();
        }
      });

      var items = pop.querySelectorAll('.locale-pop-item');
      for (var i = 0; i < items.length; i++) {
        (function (item) {
          item.addEventListener('click', function () {
            var loc = item.getAttribute('data-locale') || '';
            if (item.tagName === 'A') {
              if (loc === 'en') writeSavedLocale('en');
              else if (loc === 'zh-tw' || loc === 'zh') writeSavedHantPref(loc === 'zh-tw');
              return;
            }
            closeMenu();
            if (isEnPage || (loc !== 'zh' && loc !== 'zh-tw')) return;
            var wantHant = loc === 'zh-tw';
            if (wantHant) {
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
        })(items[i]);
      }
    }

    if (!isEnPage) {
      if (readSavedHantPref()) {
        loadZhHantLib()
          .then(function () {
            applyHantState(true);
          })
          .catch(function () {});
      } else {
        syncLocaleMenuSelection('zh');
      }
    } else {
      syncLocaleMenuSelection('en');
    }
  }

  function initTopicTracking() {
    try {
      var loc = window.location;
      if (!loc || (loc.hostname !== 'deanchen.me' && loc.hostname !== 'www.deanchen.me')) return;
      var nav = window.navigator;
      if (!nav || nav.webdriver || nav.doNotTrack === '1' || window.doNotTrack === '1' || nav.globalPrivacyControl === true) return;
      var ENDPOINT = 'https://stats.deanchen.me/e';
      var docLang = (document.documentElement.lang || '').toLowerCase();
      var lang = docLang.indexOf('en') === 0 ? 'en' : (isHantActive || readSavedHantPref()) ? 'zh-tw' : 'zh';
      var vw = window.innerWidth || 0;
      var width = vw >= 1024 ? 'd' : vw >= 768 ? 't' : 'm';
      var rawSeg = (loc.pathname || '').split('/').pop() || 'index.html';
      var slug = rawSeg.replace(/\.html?$/i, '').toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'index';
      var sendEv = function (kind, name) {
        var payload = JSON.stringify({ v: 1, l: lang, w: width, ev: [[kind, name, 1]] });
        if (nav.sendBeacon) {
          nav.sendBeacon(ENDPOINT, new Blob([payload], { type: 'text/plain' }));
        } else if (typeof fetch === 'function') {
          fetch(ENDPOINT, { method: 'POST', mode: 'no-cors', keepalive: true, body: payload }).catch(function () {});
        }
      };
      sendEv('feat', ('topic:' + slug).slice(0, 48));
      document.addEventListener('click', function (e) {
        var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
        if (!a) return;
        var trackName = a.getAttribute('data-track') || '';
        if (/^[a-z0-9_.:-]{1,48}$/i.test(trackName)) {
          sendEv('btn', trackName);
          return;
        }
        var href = a.getAttribute('href') || '';
        var isMapLink =
          (href.indexOf('../') === 0 && !/\.(xml|svg)(?:$|[?#])/i.test(href)) ||
          /^https?:\/\/(?:www\.)?deanchen\.me\/jiangshan-map\/(?:\?|$)/i.test(href);
        if (isMapLink) sendEv('btn', 'topic-open-map');
      });
    } catch (_) {}
  }

  var OFFICIAL_TOPIC_ORIGIN = 'https://deanchen.me/jiangshan-map/topics/';
  var OFFICIAL_HOSTS = {
    'deanchen.me': 1,
    'www.deanchen.me': 1,
    localhost: 1,
    '127.0.0.1': 1,
    '[::1]': 1,
    '::1': 1,
    '': 1,
  };

  function isOfficialHost(hostname, protocol) {
    if (String(protocol || '').toLowerCase() === 'file:') return true;
    var host = String(hostname || '').toLowerCase().replace(/\.$/, '');
    return Boolean(OFFICIAL_HOSTS[host]);
  }

  function buildOfficialTopicUrl(pathname) {
    var seg = String(pathname || '').split('/').pop() || '';
    var file = /^[a-z0-9_-]+\.html$/i.test(seg) ? seg : 'index.html';
    return OFFICIAL_TOPIC_ORIGIN + file;
  }

  function getTopicMirrorLocale() {
    var docLang = (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang || '').toLowerCase();
    if (docLang.indexOf('en') === 0) return 'en';
    if (docLang === 'zh-tw' || docLang === 'zh-hant' || isHantActive || readSavedHantPref()) return 'zh-tw';
    return 'zh';
  }

  function enforceTopicMirrorSeo(officialUrl) {
    try {
      if (typeof document === 'undefined') return;
      var robotsEls = typeof document.querySelectorAll === 'function'
        ? document.querySelectorAll('meta[name="robots"], meta[name="ROBOTS"]')
        : null;
      if (robotsEls && robotsEls.length > 0) {
        robotsEls[0].setAttribute('content', 'noindex, nofollow');
        for (var i = 1; i < robotsEls.length; i++) {
          if (robotsEls[i] && robotsEls[i].parentNode) {
            robotsEls[i].parentNode.removeChild(robotsEls[i]);
          }
        }
      } else if (document.head && typeof document.createElement === 'function') {
        var meta = document.createElement('meta');
        meta.setAttribute('name', 'robots');
        meta.setAttribute('content', 'noindex, nofollow');
        document.head.appendChild(meta);
      }
      var canonEl = typeof document.querySelector === 'function' && document.querySelector('link[rel="canonical"]');
      if (canonEl && typeof canonEl.setAttribute === 'function') {
        canonEl.setAttribute('href', officialUrl);
      }
      var ogUrlEl = typeof document.querySelector === 'function' && document.querySelector('meta[property="og:url"]');
      if (ogUrlEl && typeof ogUrlEl.setAttribute === 'function') {
        ogUrlEl.setAttribute('content', officialUrl);
      }
      var mobileAgentEl = typeof document.querySelector === 'function' && document.querySelector('meta[name="mobile-agent"]');
      if (mobileAgentEl && typeof mobileAgentEl.setAttribute === 'function') {
        mobileAgentEl.setAttribute('content', 'format=html5;url=' + officialUrl);
      }
    } catch (_) {}
  }

  function mountTopicMirrorBanner(officialUrl) {
    if (typeof document === 'undefined' || !document.body) return;
    if (typeof document.getElementById === 'function' && document.getElementById('official-source-banner')) return;
    var loc = getTopicMirrorLocale();
    var copy = {
      zh: {
        seal: '江山时序',
        msg: '第三方部署或镜像站点 · 《江山时序》唯一免费官方站：deanchen.me/jiangshan-map（切勿向第三方付费）',
        open: '访问官网',
      },
      'zh-tw': {
        seal: '江山時序',
        msg: '第三方部署或鏡像站點 · 《江山時序》唯一免費官方站：deanchen.me/jiangshan-map（切勿向第三方付費）',
        open: '造訪官網',
      },
      en: {
        seal: 'Jiangshan Atlas',
        msg: 'Third-party mirror · Official free site: deanchen.me/jiangshan-map (never pay third parties)',
        open: 'Official Site',
      },
    }[loc];
    var bar = document.createElement('div');
    bar.id = 'official-source-banner';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', copy.seal);

    var msg = document.createElement('span');
    msg.className = 'mirror-banner-text';
    msg.textContent = copy.msg;
    bar.appendChild(msg);

    var go = document.createElement('a');
    go.className = 'mirror-banner-btn mirror-banner-primary';
    go.href = officialUrl;
    go.target = '_blank';
    go.rel = 'noopener';
    go.textContent = copy.open;
    bar.appendChild(go);

    document.body.insertBefore(bar, document.body.firstChild);
  }

  function applyTopicMirrorGuard() {
    var loc = typeof location !== 'undefined' ? location : null;
    if (!loc || isOfficialHost(loc.hostname, loc.protocol)) return false;
    var officialUrl = buildOfficialTopicUrl(loc.pathname);
    enforceTopicMirrorSeo(officialUrl);
    mountTopicMirrorBanner(officialUrl);
    return true;
  }

  if (typeof window !== 'undefined') {
    window.__TOPIC_MIRROR_GUARD = {
      isOfficialHost: isOfficialHost,
      buildOfficialTopicUrl: buildOfficialTopicUrl,
      applyTopicMirrorGuard: applyTopicMirrorGuard,
    };
  }

  applyTopicMirrorGuard();

  document.addEventListener('DOMContentLoaded', function () {
    applyTopicMirrorGuard();
    initTableFilters();
    initTocScrollSpy();
    initLocaleMenu();
    initTopicTracking();
  });
})();
