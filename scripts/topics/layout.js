'use strict';

const { BASE_URL } = require('./config');
const { escHtml, fmtDynSpanZh, buildMapHref } = require('./runtime');

const META_DESCRIPTION_MAX = 200;

// Search and social cards cut long descriptions wherever they like; cut at a clause instead.
function clampDescription(text) {
  const str = String(text || '');
  if (str.length <= META_DESCRIPTION_MAX) return str;
  const head = str.slice(0, META_DESCRIPTION_MAX - 1);
  const cut = Math.max(...['。', '；', '，', '、', '：'].map((p) => head.lastIndexOf(p)));
  return `${head.slice(0, cut > META_DESCRIPTION_MAX - 60 ? cut : head.length)}…`;
}

function renderSharedHead({
  title,
  description,
  keywords,
  canonicalUrl,
  jsonLdObj,
  assetHashes,
  lang = 'zh',
  alternateLinks = [],
}) {
  const htmlLang = lang === 'en' ? 'en' : 'zh-CN';
  const ogLocale = lang === 'en' ? 'en_US' : 'zh_CN';
  const ogLocaleAlt = lang === 'en' ? 'zh_CN' : 'en_US';
  const altLinksHtml = Array.isArray(alternateLinks) && alternateLinks.length
    ? '\n' +
      alternateLinks
        .map((a) => `  <link rel="alternate" hreflang="${escHtml(a.hreflang)}" href="${escHtml(a.href)}" />`)
        .join('\n')
    : '';
  description = clampDescription(description);
  return `<!DOCTYPE html>
<html lang="${htmlLang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escHtml(title)}</title>
  <meta name="description" content="${escHtml(description)}" />
  <meta name="keywords" content="${escHtml(keywords.join(', '))}" />
  <meta name="author" content="Jiangshan Atlas (江山时序)" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
  <meta name="applicable-device" content="pc,mobile" />
  <meta name="mobile-agent" content="format=html5;url=${escHtml(canonicalUrl)}" />
  <meta http-equiv="Cache-Control" content="no-transform" />
  <meta http-equiv="Cache-Control" content="no-siteapp" />
  <meta name="theme-color" content="#f3eee4" />
  <link rel="canonical" href="${escHtml(canonicalUrl)}" />${altLinksHtml}
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="江山时序 · Jiangshan Historical Atlas" />
  <meta property="og:locale" content="${ogLocale}" />
  <meta property="og:locale:alternate" content="${ogLocaleAlt}" />
  <meta property="og:title" content="${escHtml(title)}" />
  <meta property="og:description" content="${escHtml(description)}" />
  <meta property="og:url" content="${escHtml(canonicalUrl)}" />
  <meta property="og:image" content="${BASE_URL}/assets/og_preview.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escHtml(title)}" />
  <meta name="twitter:description" content="${escHtml(description)}" />
  <meta name="twitter:image" content="${BASE_URL}/assets/og_preview.png" />
  <link rel="icon" type="image/svg+xml" href="../assets/favicon.svg" />
  <link rel="stylesheet" href="assets/topics.css?v=${escHtml(assetHashes.cssHash)}" />
  <script type="application/ld+json">
${JSON.stringify(jsonLdObj, null, 2)}
  </script>
  <script defer src="assets/topics.js?v=${escHtml(assetHashes.jsHash)}" data-v-hant="${escHtml(assetHashes.hantHash)}"></script>
  <script async src="https://events.vercount.one/js"></script>
  <script async src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "dc645937f75341b2a7416bd1fb81b635"}'></script>
</head>`;
}

const LOCALE_BTN_SVG =
  '<svg class="btn-svg" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="currentColor"><path d="M18.5 10l4.4 11h-2.155l-1.201-3h-4.09l-1.199 3h-2.154L16.5 10h2zM10 2v2h6v2h-1.968a18.222 18.222 0 0 1-3.62 6.301 14.864 14.864 0 0 0 2.336 1.707l-.751 1.878A17.015 17.015 0 0 1 9 13.725a16.676 16.676 0 0 1-6.201 3.548l-.536-1.929a14.7 14.7 0 0 0 5.327-3.042A18.078 18.078 0 0 1 4.767 8h2.24A16.032 16.032 0 0 0 9 10.877a16.165 16.165 0 0 0 2.91-4.876L2 6V4h6V2h2zm7.5 10.885L16.253 16h2.492L17.5 12.885z"/></svg>';

const GITHUB_MARK_SVG =
  '<svg class="btn-svg" viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>';

function renderLocaleOptionItem(locale, label, { selected = false, href = '', htmlLang = '' } = {}) {
  const cls = `locale-pop-item${selected ? ' is-selected' : ''}`;
  const inner = `<span class="locale-pop-name">${escHtml(label)}</span><span class="locale-pop-check" aria-hidden="true">✓</span>`;
  if (href) {
    const langAttr = htmlLang ? ` lang="${escHtml(htmlLang)}"` : '';
    return `        <a class="${cls}" role="menuitemradio" data-locale="${escHtml(locale)}" aria-checked="${selected ? 'true' : 'false'}" href="${escHtml(href)}"${langAttr}>${inner}</a>`;
  }
  return `        <button class="${cls}" type="button" role="menuitemradio" data-locale="${escHtml(locale)}" aria-checked="${selected ? 'true' : 'false'}">${inner}</button>`;
}

function renderTopHeader({ activeNav = '', lang = 'zh', mapBase = '../', langSwitchHref = '' } = {}) {
  const mapHref = escHtml(buildMapHref('', { lang, base: mapBase }));
  const isEn = lang === 'en';
  const localeTitle = isEn ? 'Switch language' : '切换语言 / Switch language';
  const ghTitle = isEn ? 'Star DeanChensj/jiangshan-map on GitHub' : '在 GitHub 上为「江山时序」点亮 Star';
  const brandHtml = isEn
    ? `      <a class="brand-link" href="${mapHref}">
        <span class="seal-badge">江山时序</span>
        <span>Jiangshan Atlas</span>
      </a>`
    : `      <a class="brand-link" href="${mapHref}">
        <span class="seal-badge">江山时序</span>
        <span>历史舆图图志</span>
      </a>`;
  const navHtml = isEn
    ? `      <nav class="top-nav" aria-label="Site navigation">
        <a href="${mapHref}">Interactive Map</a>
        <a href="index.html">Monographs</a>
        <a href="about-en.html"${activeNav === 'about' ? ' class="is-current"' : ''}>About</a>
      </nav>`
    : `      <nav class="top-nav" aria-label="专题图志导航">
        <a href="${mapHref}">交互舆图</a>
        <a href="index.html"${activeNav === 'index' ? ' class="is-current"' : ''}>图志总览</a>
        <a href="persons.html"${activeNav === 'persons' ? ' class="is-current"' : ''}>人物志</a>
        <a href="places.html"${activeNav === 'places' ? ' class="is-current"' : ''}>地区志</a>
        <a href="about.html"${activeNav === 'about' ? ' class="is-current"' : ''}>关于</a>
      </nav>`;

  const popoverItems = [];
  if (isEn) {
    const zhBase = langSwitchHref || 'about.html';
    const sep = zhBase.includes('?') ? '&' : '?';
    popoverItems.push(
      renderLocaleOptionItem('zh', '简体中文', { href: `${zhBase}${sep}lang=zh`, htmlLang: 'zh-CN' }),
      renderLocaleOptionItem('zh-tw', '繁體中文', { href: `${zhBase}${sep}lang=zh-tw`, htmlLang: 'zh-Hant' }),
      renderLocaleOptionItem('en', 'English', { selected: true })
    );
  } else {
    popoverItems.push(
      renderLocaleOptionItem('zh', '简体中文', { selected: true }),
      renderLocaleOptionItem('zh-tw', '繁體中文')
    );
    if (langSwitchHref) {
      popoverItems.push(renderLocaleOptionItem('en', 'English', { href: langSwitchHref, htmlLang: 'en' }));
    }
  }

  return `  <header class="top-bar">
    <div class="top-bar-inner">
${brandHtml}
${navHtml}
      <div class="top-actions no-hant">
        <button id="act-topic-locale" class="top-action-btn locale-menu-btn" type="button" aria-expanded="false" aria-controls="topic-locale-popover" aria-haspopup="menu" title="${escHtml(localeTitle)}" aria-label="${escHtml(localeTitle)}">
          ${LOCALE_BTN_SVG}
        </button>
        <a class="top-action-btn github-star-btn" href="https://github.com/DeanChensj/jiangshan-map" target="_blank" rel="noopener noreferrer" title="${escHtml(ghTitle)}" aria-label="Star on GitHub">
          ${GITHUB_MARK_SVG}
          <span class="star-mark" aria-hidden="true">★</span>
          <span>Star</span>
        </a>
      </div>
      <div id="topic-locale-popover" class="locale-popover is-hidden no-hant" role="menu" aria-label="${escHtml(localeTitle)}">
${popoverItems.join('\n')}
      </div>
    </div>
  </header>`;
}

function hasTocSidebar(tocItems) {
  return Array.isArray(tocItems) && tocItems.length >= 3;
}

function renderTocSidebar(tocItems, navFooterHtml = '', { heading = '本页目录', ariaLabel = '' } = {}) {
  if (!hasTocSidebar(tocItems)) return '';
  const itemsHtml = tocItems
    .map(
      (item, idx) =>
        `        <li><a class="toc-link${idx === 0 ? ' is-active' : ''}" href="#${escHtml(item.id)}">${escHtml(item.label)}</a></li>`
    )
    .join('\n');
  return `    <aside class="topic-toc" aria-label="${escHtml(ariaLabel || heading)}">
      <div class="toc-heading">${escHtml(heading)}</div>
      <ul class="toc-list">
${itemsHtml}
      </ul>${navFooterHtml ? `\n      <div class="toc-prevnext">${navFooterHtml}</div>` : ''}
    </aside>`;
}

function renderEmbedMapSection({
  id = 'sec-map',
  iframeSrc,
  fullHref = '',
  titleZh,
  labelZh = '交互舆图',
  openLabelZh = '全屏打开',
}) {
  return `      <section id="${escHtml(id)}" class="embed-card" aria-label="交互式历史地图预览">
        <div class="embed-header">
          <span class="embed-label">${escHtml(labelZh)}</span>
          ${fullHref ? `<a class="embed-open-link" href="${escHtml(fullHref)}">${escHtml(openLabelZh)}</a>` : ''}
        </div>
        <div class="embed-frame-wrap">
          <iframe class="embed-iframe" src="${escHtml(iframeSrc)}" title="${escHtml(titleZh)}" loading="lazy" allowfullscreen></iframe>
        </div>
      </section>`;
}

function renderTableFilterBar(tableId, placeholderZh, totalCount, { force = false } = {}) {
  if (!force && totalCount < 30) return '';
  return `        <div class="table-filter-bar">
          <input class="table-filter-input" type="search" data-filter-table="${escHtml(tableId)}" placeholder="${escHtml(placeholderZh)}" aria-label="${escHtml(placeholderZh)}" />
          <button class="table-filter-clear is-hidden" type="button" data-filter-clear="${escHtml(tableId)}">清除</button>
          <span class="table-filter-count" data-filter-count="${escHtml(tableId)}">共 ${totalCount} 项</span>
        </div>`;
}

function renderPersonBioCard({ badgeLabel = '人物小传', metaText = '', descZh = '' } = {}) {
  if (!descZh) return '';
  return (
    `        <div class="person-bio-card">\n` +
    `          <div class="person-bio-head">\n` +
    `            <span class="person-bio-badge">${escHtml(badgeLabel)}</span>${
      metaText ? `<span class="person-bio-meta">${escHtml(metaText)}</span>` : ''
    }\n` +
    `          </div>\n` +
    `          <p class="person-bio-text">${escHtml(descZh)}</p>\n` +
    `        </div>`
  );
}

function renderGroupedSourcesSection(
  entries,
  sourcesBundle,
  { summaryPrefix = '史料出处与逐站考据', unitZh = '站', allLabel = null } = {}
) {
  if (!sourcesBundle || !sourcesBundle.refs || !Array.isArray(entries) || entries.length === 0) {
    return '';
  }
  const byWork = new Map();
  let citedCount = 0;
  for (const entry of entries) {
    if (!entry || !entry.recordKey) continue;
    const list = sourcesBundle.refs.get(entry.recordKey);
    if (!Array.isArray(list) || list.length === 0) continue;
    citedCount += 1;
    const label = entry.label || '';
    for (const r of list) {
      const w = sourcesBundle.works && sourcesBundle.works[r.w];
      const wTitle = w ? w.zh : r.w;
      const loc = (r.loc || '').trim();
      if (!byWork.has(wTitle)) byWork.set(wTitle, new Map());
      const byLoc = byWork.get(wTitle);
      if (!byLoc.has(loc)) byLoc.set(loc, []);
      const labels = byLoc.get(loc);
      if (label && !labels.includes(label)) labels.push(label);
    }
  }
  if (byWork.size === 0) return '';

  const groupsHtml = [];
  for (const [wTitle, byLoc] of byWork.entries()) {
    const itemsHtml = [];
    for (const [loc, labels] of byLoc.entries()) {
      const stopsText =
        allLabel && labels.length === entries.length && entries.length >= 2
          ? allLabel
          : labels.join('、');
      if (!loc) {
        itemsHtml.push(`            <li><span class="journey-source-stops">${escHtml(stopsText)}</span></li>`);
      } else if (labels.length === 1) {
        itemsHtml.push(
          `            <li><span class="journey-source-stops">${escHtml(labels[0])}</span>：${escHtml(loc)}</li>`
        );
      } else {
        itemsHtml.push(
          `            <li>${escHtml(loc)} <span class="journey-source-stops">（${escHtml(stopsText)}）</span></li>`
        );
      }
    }
    groupsHtml.push(`        <div class="journey-source-group">
          <div class="journey-source-work">${escHtml(wTitle)}</div>
          <ul class="journey-source-list">
${itemsHtml.join('\n')}
          </ul>
        </div>`);
  }

  return `
      <section id="sec-sources" class="section-card carto-notes-card">
        <details class="carto-details">
          <summary>${escHtml(summaryPrefix)}（${byWork.size} 部典籍 · ${citedCount} ${escHtml(unitZh)}）</summary>
          <div class="journey-sources-body">
${groupsHtml.join('\n')}
          </div>
        </details>
      </section>`;
}

function renderRelatedStrip(links) {
  if (!Array.isArray(links) || !links.length) return '';
  const chipsHtml = links
    .map(
      (lnk) =>
        `<a class="related-chip" href="${escHtml(lnk.href)}">${escHtml(lnk.label)}</a>`
    )
    .join('\n          ');
  return `        <div class="related-strip">
          <span>关联图志：</span>
          ${chipsHtml}
        </div>`;
}

function renderFooter(allDynasties, { showDynastyChips = false, lang = 'zh', mapBase = '../' } = {}) {
  const homeHref = escHtml(buildMapHref('', { lang, base: mapBase }));
  if (lang === 'en') {
    return `      <div class="footer-oss-bar">
        <div class="footer-oss-text"><strong>Jiangshan Atlas (open source · code GPL-3.0)</strong> · View source or report an error</div>
        <a class="footer-star-pill" href="https://github.com/DeanChensj/jiangshan-map" target="_blank" rel="noopener noreferrer">
          <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>
          <span class="star-mark" aria-hidden="true">★</span>
          <span>Star on GitHub</span>
        </a>
      </div>
      <footer class="page-footer">
        <div>© Jiangshan Atlas · <a href="${homeHref}">deanchen.me/jiangshan-map</a> · Historical boundaries are schematic approximations</div>
        <div><a href="index.html">Monographs</a> · <a href="about-en.html#sec-disclaimer">About &amp; Notices</a> · <a href="mailto:deancsj@gmail.com">Feedback</a></div>
      </footer>`;
  }
  const dynNavHtml = showDynastyChips
    ? `      <section class="section-card footer-nav-card">
        <h2>中国十八历史时期疆域图志速查（前403年—今）</h2>
        <div class="chip-grid">
          ${allDynasties
            .map(
              (d) =>
                `<a class="chip-link" href="${escHtml(d.key)}.html">${escHtml(d.title)}（${fmtDynSpanZh(d)}）</a>`
            )
            .join('\n          ')}
        </div>
      </section>\n`
    : '';
  return `${dynNavHtml}      <div class="footer-oss-bar">
        <div class="footer-oss-text"><strong>江山时序开源项目（代码 GPL-3.0）</strong> · 欢迎查看源码或参与勘误</div>
        <a class="footer-star-pill" href="https://github.com/DeanChensj/jiangshan-map" target="_blank" rel="noopener noreferrer">
          <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>
          <span class="star-mark" aria-hidden="true">★</span>
          <span>在 GitHub 上点 Star →</span>
        </a>
      </div>
      <footer class="page-footer">
        <div>© 江山时序 · <a href="${homeHref}">deanchen.me/jiangshan-map</a> · 历史疆域与政区为示意性近似</div>
        <div><a href="index.html">图志总览</a> · <a href="about.html">关于与声明</a> · <a href="mailto:deancsj@gmail.com">勘误反馈</a></div>
      </footer>`;
}

module.exports = {
  renderSharedHead,
  renderTopHeader,
  hasTocSidebar,
  renderTocSidebar,
  renderEmbedMapSection,
  renderTableFilterBar,
  renderPersonBioCard,
  renderGroupedSourcesSection,
  renderRelatedStrip,
  renderFooter,
};
