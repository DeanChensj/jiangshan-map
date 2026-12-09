'use strict';

const { BASE_URL, LASTMOD } = require('../config');
const {
  escHtml,
  fmtYearShortZh,
  fmtYearEn,
  buildMapHref,
  buildEmbedHref,
  formatSourceCitationsHtml,
} = require('../runtime');
const {
  renderSharedHead,
  renderTopHeader,
  hasTocSidebar,
  renderTocSidebar,
  renderEmbedMapSection,
  renderRelatedStrip,
  renderFooter,
} = require('../layout');

function buildStorylinePage({
  s,
  allDynasties,
  sourcesBundle,
  relatedLinks,
  assetHashes,
  lang = 'zh',
  mapBase = '../',
}) {
  const slug = `story-${s.key}`;
  const canonicalUrl = `${BASE_URL}/topics/${slug}.html`;
  const mapQuery = `?event=${encodeURIComponent(s.key)}`;
  const stops = s.stops || [];
  const camps = s.camps || [];
  const spanZh =
    Array.isArray(s.span) && s.span.length === 2
      ? `${fmtYearShortZh(s.span[0])}—${fmtYearShortZh(s.span[1])}年`
      : '';
  const spanEn =
    Array.isArray(s.span) && s.span.length === 2
      ? `${fmtYearEn(s.span[0])} – ${fmtYearEn(s.span[1])}`
      : '';

  const stopsChainZh = stops.map((st) => `${st.ancientZh}（今${st.modernZh}）`).join(' → ');

  const pageTitle = `${s.zh}历史地图（${spanZh}）· 双阵营沙盘 | 江山时序`;
  const pageDesc = `${s.zh}（${s.en}，${s.courtesyZh}）：${s.descZh} 全程共 ${stops.length} 个关键时空节点（${stopsChainZh}），提供双阵营对抗沙盘、古今地名对照与一手史籍出处。`;

  const campMap = new Map(camps.map((c) => [c.key, c]));
  const campPillsHtml = camps
    .map(
      (c) =>
        `<span class="camp-badge" style="background:${escHtml(c.color || '#9e2a22')};">${escHtml(
          c.zh
        )}</span>`
    )
    .join('\n          ');

  const personSourceHtml = formatSourceCitationsHtml(`person:${s.key}`, sourcesBundle);

  let lastActZh = '';
  const actTocItems = [];
  const actGroups = [];
  stops.forEach((st, sIdx) => {
    const actName = st.actZh || '';
    if (actGroups.length === 0 || (actName && actName !== lastActZh)) {
      let actId = '';
      if (actName && actName !== lastActZh) {
        lastActZh = actName;
        actId = `sec-act-${actTocItems.length + 1}`;
        actTocItems.push({ id: actId, label: actName });
      }
      actGroups.push({ actId, actZh: actName, items: [] });
    }
    actGroups[actGroups.length - 1].items.push({ st, sIdx });
  });

  const stopCardsHtml = actGroups
    .map((grp) => {
      const actHeaderHtml = grp.actZh
        ? `        <div id="${grp.actId}" class="act-heading">${escHtml(grp.actZh)}</div>\n`
        : '';
      const groupCardsHtml = grp.items
        .map(({ st, sIdx }) => {
          const campObj = campMap.get(st.camp);
          const campColor = (campObj && campObj.color) || '#9e2a22';
          const campBadgeHtml = campObj
            ? `<span class="camp-badge" style="background:${escHtml(campColor)};">${escHtml(campObj.zh)}</span>`
            : '';
          const stopMapHref = buildMapHref(`?event=${encodeURIComponent(s.key)}&stop=${sIdx}`, {
            lang,
            base: mapBase,
          });
          // The Long March storyline only links the two 20th-century profiles in the atlas, so
          // labelling them "key figures" on every stop (e.g. Xiang River, Huining) misleads.
          const metaChips = [];
          if (s.key !== 'changzheng' && Array.isArray(st.actors) && st.actors.length) {
            metaChips.push(
              `<span class="stop-meta-chip"><strong>核心人物</strong>${st.actors
                .map((a) => escHtml(a.zh))
                .join('、')}</span>`
            );
          }
          const vectorParts = [];
          if (st.fromLabelZh) vectorParts.push(st.fromLabelZh);
          if (Array.isArray(st.prongs)) {
            for (const pr of st.prongs) {
              if (pr.fromLabelZh) vectorParts.push(pr.fromLabelZh);
            }
          }
          if (vectorParts.length) {
            metaChips.push(
              `<span class="stop-meta-chip"><strong>进军</strong>自 ${escHtml(
                vectorParts.join(' / ')
              )} 推进至 ${escHtml(st.ancientZh)}</span>`
            );
          }
          const metaChipsHtml = metaChips.length
            ? `\n            <div class="stop-meta-chips">\n              ${metaChips.join('\n              ')}\n            </div>`
            : '';

          const yrPrefix = `${fmtYearShortZh(st.year)}年`;
          const eraPart =
            st.subEraZh && st.subEraZh.startsWith(yrPrefix)
              ? st.subEraZh.slice(yrPrefix.length).replace(/^[\s·•\-—]+/, '')
              : st.subEraZh || '';

          return `          <div class="stop-card">
            <span class="stop-index" aria-hidden="true" style="background:${escHtml(campColor)};border-color:${escHtml(campColor)};color:#fffaf2;">${sIdx + 1}</span>
            <div class="stop-body">
              <div class="stop-header">
                <div class="stop-meta-group">
                  <span class="stop-year">${escHtml(yrPrefix)}</span>${
                    eraPart ? `\n                  <span class="stop-era">${escHtml(eraPart)}</span>` : ''
                  }
                  ${campBadgeHtml}
                  <strong class="stop-place">${escHtml(st.ancientZh)}</strong>${
                    st.modernZh ? `\n                  <span class="stop-modern">今${escHtml(st.modernZh)}</span>` : ''
                  }${
                    st.titleZh ? `\n                  <span class="stop-title">${escHtml(st.titleZh)}</span>` : ''
                  }
                </div>
                <a class="stop-map-link" href="${escHtml(stopMapHref)}" title="在交互沙盘中定位此节点">定位</a>
              </div>${metaChipsHtml}
              <p class="stop-desc-zh">${escHtml(st.descZh)}</p>${
                st.quoteZh
                  ? `\n              <blockquote class="poem-box">${escHtml(st.quoteZh)}</blockquote>`
                  : ''
              }
            </div>
          </div>`;
        })
        .join('\n');

      return `${actHeaderHtml}        <div class="stop-timeline is-story-timeline">\n${groupCardsHtml}\n        </div>`;
    })
    .join('\n');

  const tocItems = [
    { id: 'sec-map', label: '沙盘地图预览' },
    { id: 'sec-stops', label: '全程节点' },
    ...actTocItems,
  ];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: pageTitle,
        description: pageDesc,
        url: canonicalUrl,
        datePublished: LASTMOD,
        dateModified: LASTMOD,
        inLanguage: ['zh-CN', 'en'],
        author: {
          '@type': 'Organization',
          name: '江山时序 (Jiangshan Historical Atlas)',
          url: `${BASE_URL}/`,
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '江山时序首页', item: `${BASE_URL}/` },
          { '@type': 'ListItem', position: 2, name: '专题图志总览', item: `${BASE_URL}/topics/index.html` },
          { '@type': 'ListItem', position: 3, name: `${s.zh}历史地图`, item: canonicalUrl },
        ],
      },
    ],
  };

  const keywords = [
    `${s.zh}历史地图`,
    `${s.zh}路线图`,
    `${s.zh}全过程地图`,
    ...(s.aliases || []),
    ...stops.map((st) => st.ancientZh),
    '事件始末沙盘',
    '江山时序',
  ];

  const html = `${renderSharedHead({
    title: pageTitle,
    description: pageDesc,
    keywords,
    canonicalUrl,
    jsonLdObj: jsonLd,
    assetHashes,
    lang,
  })}
<body>
${renderTopHeader({ lang, mapBase })}
  <div class="page-shell${hasTocSidebar(tocItems) ? ' has-toc' : ''}">
${renderTocSidebar(tocItems)}
    <main class="main-col">
      <nav class="breadcrumb" aria-label="面包屑导航">
        <a href="${escHtml(buildMapHref('', { lang, base: mapBase }))}">江山时序首页</a> &rsaquo;
        <a href="index.html">专题图志总览</a> &rsaquo;
        <span>${escHtml(s.zh)}（${escHtml(spanZh)}）</span>
      </nav>

      <article class="hero-card">
        <h1>${escHtml(s.zh)}（${escHtml(spanZh)}）</h1>
        <div class="meta-pills">
          ${campPillsHtml}
        </div>
        <p>${escHtml(s.descZh)}</p>
        ${personSourceHtml}
${renderRelatedStrip(relatedLinks)}
      </article>

${renderEmbedMapSection({
  id: 'sec-map',
  iframeSrc: buildEmbedHref(`event=${encodeURIComponent(s.key)}`, { lang, base: mapBase }),
  fullHref: buildMapHref(mapQuery, { lang, base: mapBase }),
  titleZh: `${s.zh}沙盘实时预览（${spanZh}）`,
  labelZh: '对抗沙盘',
})}

      <section id="sec-stops" class="section-card">
        <h2>${escHtml(s.zh)} · 始末节点详解</h2>
${stopCardsHtml}
      </section>

${renderFooter(allDynasties, { showDynastyChips: false, lang, mapBase })}
    </main>
  </div>
</body>
</html>
`;

  return {
    filename: `${slug}.html`,
    html,
    meta: {
      slug,
      key: s.key,
      url: canonicalUrl,
      titleZh: `${s.zh}历史地图（${spanZh}）`,
      titleEn: `${s.en} (${spanEn})`,
      descZh: `${s.courtesyZh} · ${stops.map((st) => st.ancientZh).join(' → ')}`,
      descEn: `${s.courtesyEn} · ${stops.length}-stop sandtable: ${stops.map((st) => st.ancientEn).join(' → ')}`,
    },
  };
}

module.exports = { buildStorylinePage };
