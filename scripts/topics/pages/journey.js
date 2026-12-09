'use strict';

const { BASE_URL, LASTMOD } = require('../config');
const {
  escHtml,
  fmtYearShortZh,
  fmtPersonSpanZh,
  dedupeConsecutive,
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
  renderPersonBioCard,
  renderRelatedStrip,
  renderFooter,
} = require('../layout');

function renderJourneySourcesSection(j, stops, sourcesBundle) {
  if (!sourcesBundle || !sourcesBundle.refs) return '';
  const byWork = new Map();
  const yearSeen = new Map();
  let citedStopCount = 0;
  for (const s of stops) {
    const cnt = (yearSeen.get(s.year) || 0) + 1;
    yearSeen.set(s.year, cnt);
    const stopKeySuffix = cnt > 1 ? `${s.year}-${cnt}` : `${s.year}`;
    const list = sourcesBundle.refs.get(`journey:${j.key}:${stopKeySuffix}`);
    if (!Array.isArray(list) || list.length === 0) continue;
    citedStopCount += 1;
    const stopLabel = `${fmtYearShortZh(s.year)}年 ${s.ancientZh}`;
    for (const r of list) {
      const w = sourcesBundle.works && sourcesBundle.works[r.w];
      const wTitle = w ? w.zh : r.w;
      const loc = (r.loc || '').trim();
      if (!byWork.has(wTitle)) byWork.set(wTitle, new Map());
      const byLoc = byWork.get(wTitle);
      if (!byLoc.has(loc)) byLoc.set(loc, []);
      const labels = byLoc.get(loc);
      if (!labels.includes(stopLabel)) labels.push(stopLabel);
    }
  }
  if (byWork.size === 0) return '';

  const groupsHtml = [];
  for (const [wTitle, byLoc] of byWork.entries()) {
    const itemsHtml = [];
    for (const [loc, labels] of byLoc.entries()) {
      const stopsText =
        labels.length === stops.length ? `全线 ${stops.length} 站` : labels.join('、');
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
          <summary>史料出处与逐站考据（${byWork.size} 部典籍 · ${citedStopCount} 站）</summary>
          <div class="journey-sources-body">
${groupsHtml.join('\n')}
          </div>
        </details>
      </section>`;
}

function buildJourneyPage({
  j,
  profile = null,
  allDynasties,
  sourcesBundle,
  relatedLinks,
  assetHashes,
  lang = 'zh',
  mapBase = '../',
}) {
  const slug = `journey-${j.key}`;
  const canonicalUrl = `${BASE_URL}/topics/${slug}.html`;
  const mapQuery = `?person=${encodeURIComponent(j.key)}`;
  const stops = j.stops || [];
  const stopsChainZh = stops.map((s) => `${s.ancientZh}（今${s.modernZh}）`).join(' → ');

  const cleanSpanZh = j.spanZh.replace(/[（）()]/g, ' · ').replace(/\s*·\s*$/, '');
  const cleanSpanEn = j.spanEn.replace(/[（）()]/g, ' · ').replace(/\s*·\s*$/, '');

  const pageTitle = `${j.titleZh}路线图（${cleanSpanZh}）· ${stops.length}站古今地名对照与诗词纪事 | 江山时序`;
  const pageDesc = `${j.titleZh}（${j.titleEn}，${cleanSpanZh}）历史地图时空轨迹，全线共 ${stops.length} 站：${stopsChainZh}。提供逐站帝王年号、古今政区对照、经典史料诗词与交互式路线回放。`;

  const personSourceHtml = formatSourceCitationsHtml(`person:${j.key}`, sourcesBundle);
  const journeySourcesSectionHtml = renderJourneySourcesSection(j, stops, sourcesBundle);

  const stopCardsHtml = stops
    .map((s, sIdx) => {
      const stopMapHref = buildMapHref(`?person=${encodeURIComponent(j.key)}&stop=${sIdx}`, {
        lang,
        base: mapBase,
      });
      return `        <div class="stop-card">
          <div class="stop-header">
            <div>
              <strong>${escHtml(s.ancientZh)}（今${escHtml(s.modernZh)}）· ${escHtml(s.titleZh)}</strong>
            </div>
            <div>
              <a class="stop-map-link" href="${escHtml(stopMapHref)}" title="在交互地图中定位此站">${fmtYearShortZh(s.year)}年（${escHtml(s.eraZh)}） ↗</a>
            </div>
          </div>
          <p class="stop-desc-zh">${escHtml(s.descZh)}</p>
          ${
            s.quoteZh
              ? `<blockquote class="poem-box">${escHtml(s.quoteZh)}</blockquote>`
              : ''
          }
        </div>`;
    })
    .join('\n');

  const tocItems = [
    { id: 'sec-map', label: '行迹路线预览' },
    { id: 'sec-stops', label: '逐站详解' },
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
          { '@type': 'ListItem', position: 3, name: j.titleZh, item: canonicalUrl },
        ],
      },
    ],
  };

  const keywords = [
    `${j.titleZh}`,
    `${j.shortZh}路线图`,
    `${j.shortZh}古今地名对照`,
    `${j.titleEn} map`,
    ...stops.map((s) => s.ancientZh),
    '点人溯事',
    '江山时序',
  ];

  const primaryDyn =
    allDynasties.find((d) => d.key === ((profile && profile.dynastyKey) || j.dynastyKey)) ||
    allDynasties[0];
  const bioMetaParts = [];
  if (profile) {
    bioMetaParts.push(`${profile.zh}（${fmtPersonSpanZh(profile)}）`);
    if (primaryDyn) bioMetaParts.push(primaryDyn.title);
    if (profile.courtesyZh) bioMetaParts.push(profile.courtesyZh);
  }
  const bioCardHtml =
    profile && profile.descZh
      ? renderPersonBioCard({
          badgeLabel: '人物小传',
          metaText: bioMetaParts.join(' · '),
          descZh: profile.descZh,
        })
      : '';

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
        <span>${escHtml(j.titleZh)}</span>
      </nav>

      <article class="hero-card">
        <h1>${escHtml(j.titleZh)}（${escHtml(cleanSpanZh)}）</h1>${bioCardHtml ? `\n${bioCardHtml}` : ''}
        <div class="meta-pills">
          <span class="meta-pill"><strong>起讫：</strong>${escHtml(stops[0].ancientZh)} → ${escHtml(stops[stops.length - 1].ancientZh)}</span>
        </div>
        ${personSourceHtml}
${renderRelatedStrip(relatedLinks)}
      </article>

${renderEmbedMapSection({
  id: 'sec-map',
  iframeSrc: buildEmbedHref(`person=${encodeURIComponent(j.key)}`, { lang, base: mapBase }),
  fullHref: buildMapHref(mapQuery, { lang, base: mapBase }),
  titleZh: `${j.titleZh}交互式路线预览（${cleanSpanZh}）`,
  labelZh: '行迹舆图',
})}

      <section id="sec-stops" class="section-card">
        <h2>逐站史事与古今地名录</h2>
${stopCardsHtml}
      </section>${journeySourcesSectionHtml}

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
      url: canonicalUrl,
      titleZh: `${j.titleZh}（${cleanSpanZh}）`,
      titleEn: `${j.titleEn} (${cleanSpanEn})`,
      descZh: dedupeConsecutive(stops.map((s) => s.ancientZh)).join(' → '),
      descEn: `${stops.length} stops: ${stops.map((s) => s.ancientEn).join(' → ')}`,
    },
  };
}

module.exports = { buildJourneyPage };
