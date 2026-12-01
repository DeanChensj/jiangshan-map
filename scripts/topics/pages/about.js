'use strict';

const { BASE_URL } = require('../config');
const { escHtml, buildMapHref } = require('../runtime');
const {
  renderSharedHead,
  renderTopHeader,
  hasTocSidebar,
  renderTocSidebar,
  renderFooter,
} = require('../layout');

function kbd(text) {
  return `<kbd class="about-kbd">${escHtml(text)}</kbd>`;
}

function buildFeatureCardsHtml(cards) {
  return cards
    .map(
      (c) => `          <article class="about-feature-card">
            <h3>${escHtml(c.title)}</h3>
            <p>${c.bodyHtml}</p>
            <div class="about-feature-links">
              ${c.links.map((l) => `<a href="${escHtml(l.href)}">${escHtml(l.label)}</a>`).join('\n              ')}
            </div>
          </article>`
    )
    .join('\n');
}

function buildZhContent({
  dynastyCount,
  histSnapCount,
  totalMilestones,
  totalLandmarks,
  passCount,
  storyCount,
  journeyCount,
  personCount,
  mapBase,
}) {
  const mHref = (q) => buildMapHref(q, { lang: 'zh', base: mapBase });
  const tocItems = [
    { id: 'sec-features', label: '一、玩法一览' },
    { id: 'sec-controls', label: '二、快捷操作' },
    { id: 'sec-sharing', label: '三、分享与嵌入' },
    { id: 'sec-disclaimer', label: '四、数据与声明' },
    { id: 'sec-contact', label: '五、勘误与联系' },
  ];

  const cards = [
    {
      title: '1. 拉轴看疆域',
      bodyHtml:
        '同屏对比历代政权分合，阶段变化浮现上期虚线残影；点左下角图例看政权档案，放大悬停可查州郡归属与今省对照。',
      links: [
        { href: mHref('year=1415&zoom=1.75&center=115.8,33.2&hover=%E5%BA%94%E5%A4%A9%E5%BA%9C'), label: '明永乐 · 应天府' },
        { href: mHref('year=1100'), label: '北宋 · 宋辽夏并立' },
      ],
    },
    {
      title: '2. 点地溯源',
      bodyHtml:
        `单击古城、${passCount} 座名关或双击地图任意处，查两千四百年政区沿革、建都徽章与定点史事，点事件可直跳当年。`,
      links: [
        { href: mHref('year=741&place=%E9%95%BF%E5%AE%89'), label: '盛唐 · 长安沿革' },
        { href: mHref('year=208&place=%E8%B5%A4%E5%A3%81'), label: '三国 · 赤壁考据' },
      ],
    },
    {
      title: '3. 点人溯事与多人同看',
      bodyHtml:
        '搜人物重走带山川途经点的生平行迹；空格分隔多人（如 <code class="about-prose-code">李白 杜甫 高适</code>）可同屏对照并筛出「同途」交集。',
      links: [
        { href: mHref('person=sushi'), label: '苏轼宦海行迹' },
        { href: mHref('person=libai,dufu'), label: '李白 · 杜甫同看' },
      ],
    },
    {
      title: '4. 双阵营事件沙盘',
      bodyHtml:
        `收录秦灭六国、楚汉、安史、靖康、靖难、太平天国、长征等 ${storyCount} 场始末沙盘，双色标示攻守并同步切换版图。`,
      links: [
        { href: mHref('event=anshi'), label: '安史之乱沙盘' },
        { href: mHref('event=chuhan'), label: '楚汉之争沙盘' },
      ],
    },
    {
      title: '5. 舆图小试',
      bodyHtml:
        '隐去城名标注，凭当朝掌故与山川水系盲猜扎针；每局 5 题，依距离误差总分授予传统官阶。',
      links: [{ href: mHref('year=-121&quiz=locate'), label: '开启西汉小试' }],
    },
    {
      title: '6. 雅乐、讲解与图志',
      bodyHtml:
        '顶栏可开古琴雅乐，底部播放栏支持语音讲解；「图层」可叠现代省界或隐藏事件专看版图，静态阅读可翻 <a href="index.html">专题图志</a>。',
      links: [
        { href: 'index.html', label: '图志总览' },
        { href: 'persons.html', label: '历代人物志' },
        { href: 'places.html', label: '核心地区志' },
      ],
    },
  ];

  const embedSnippet = `<iframe
  src="${BASE_URL}/?embed=1&amp;year=1104&amp;trace=101.778,36.617&amp;from=1072&amp;to=1126"
  width="100%" height="480" loading="lazy" style="border:0"
  title="江山时序 · 公元1104年 北宋"></iframe>`;

  const mainHtml = `      <article class="hero-card">
        <h1>关于「江山时序」</h1>
        <p>开源免费的中国历史交互地图（公元前 403 年三家分晋至今），收录 <strong>${dynastyCount}</strong> 个时期、<strong>${histSnapCount}</strong> 幅疆域快照、<strong>${totalMilestones}</strong> 条大事、<strong>${totalLandmarks}</strong> 处地标、<strong>${passCount}</strong> 座名关、<strong>${journeyCount}</strong> 条精修行迹、<strong>${storyCount}</strong> 场事件沙盘与 <strong>${personCount}</strong> 位人物档案。</p>
      </article>

      <section id="sec-features" class="section-card">
        <h2>一、核心玩法</h2>
        <div class="about-feature-grid">
${buildFeatureCardsHtml(cards)}
        </div>
      </section>

      <section id="sec-controls" class="section-card">
        <h2>二、快捷操作</h2>
        <div class="table-wrap">
          <table id="tbl-controls" class="data-table">
            <thead>
              <tr>
                <th>操作 / 快捷键</th>
                <th>说明</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>${kbd('/')} 或 ${kbd('Cmd / Ctrl + K')}</td>
                <td>唤醒搜索框（查城池、帝王年号、名关、大事、人物及多人同看）。</td>
              </tr>
              <tr>
                <td>${kbd('←')} / ${kbd('→')} 或底部 <strong>‹ / ›</strong></td>
                <td>切换上/下一事件或行迹站点；${kbd('Shift + ← / →')} 进退 10 年。</td>
              </tr>
              <tr>
                <td>${kbd('Space')}</td>
                <td>播放/暂停，可配合底部播放栏倍速（0.5×–4×）与语音讲解。</td>
              </tr>
              <tr>
                <td>${kbd('Esc')}</td>
                <td>关闭当前卡片、搜索列表、人物面板或自定义路线。</td>
              </tr>
              <tr>
                <td><strong>单击城池 / 双击地图</strong></td>
                <td>打开「点地溯源」沿革卡片；点卡片右上展开按钮可全表平铺。</td>
              </tr>
              <tr>
                <td><strong>悬停 / 点击左下角图例</strong></td>
                <td>悬停高亮疆域；点击查看政权档案并聚焦镜头。</td>
              </tr>
              <tr>
                <td><strong>时间轴缩放</strong></td>
                <td>桌面端在时间轴滚轮缩放（${kbd('Shift')} + 滚轮平移），触屏长按放大精调；双击复原全览。</td>
              </tr>
              <tr>
                <td><strong>图层 · 取消「重大事件」</strong></td>
                <td>步进与播放仅停靠疆域版图发生变化的年份。</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section id="sec-sharing" class="section-card">
        <h2>三、分享与嵌入</h2>
        <p>地址栏随当前年份、政权、地点与人物实时更新，复制网址即可分享特定历史瞬间：</p>
        <div class="table-wrap">
          <table id="tbl-deeplinks" class="data-table">
            <thead>
              <tr>
                <th>参数</th>
                <th>用法与示例</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code class="about-prose-code">?year=</code></td>
                <td>跳转年份（负数为公元前，无公元 0 年）：<a href="${escHtml(mHref('year=-403'))}">前 403 年三家分晋</a> · <a href="${escHtml(mHref('year=648'))}">648 年盛唐安西四镇</a></td>
              </tr>
              <tr>
                <td><code class="about-prose-code">?year=&amp;place=</code></td>
                <td>单点落针或绘制诗词/行军路线（支持跨年逗号对应）：<a href="${escHtml(mHref('year=819&place=%E8%93%9D%E5%85%B3'))}">韩愈蓝关</a> · <a href="${escHtml(mHref('year=763&place=%E5%89%91%E5%A4%96,%E5%B7%B4%E5%B3%A1,%E5%B7%AB%E5%B3%A1,%E8%A5%84%E9%98%B3,%E6%B4%9B%E9%98%B3'))}">杜甫 763 归乡路</a> · <a href="${escHtml(mHref('year=1079,1080,1094,1097&place=%E6%B9%96%E5%B7%9E,%E9%BB%84%E5%B7%9E,%E6%83%A0%E5%B7%9E,%E5%84%8B%E5%B7%9E'))}">苏轼贬谪路</a></td>
              </tr>
              <tr>
                <td><code class="about-prose-code">?person=</code> / <code class="about-prose-code">?event=</code></td>
                <td>展阅人物行迹、多人同看或双阵营沙盘：<a href="${escHtml(mHref('person=zhangqian'))}">张骞出使西域</a> · <a href="${escHtml(mHref('event=qintongyi'))}">秦灭六国</a></td>
              </tr>
              <tr>
                <td><code class="about-prose-code">?lang=</code></td>
                <td>切换界面语言：<a href="${escHtml(buildMapHref('lang=zh-tw', { lang: 'zh', base: mapBase }))}">繁体中文版</a> · <a href="${escHtml(buildMapHref('', { lang: 'en', base: mapBase }))}">English Edition</a></td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3 class="about-subhead">网页嵌入（iframe）</h3>
        <p>在链接后加 <code class="about-prose-code">&amp;embed=1</code> 即可嵌入网页（支持 <code class="about-prose-code">from=</code>/<code class="about-prose-code">to=</code> 限定时间范围、<code class="about-prose-code">lock=1</code> 锁年、<code class="about-prose-code">autoplay=1</code> 自动播放）：</p>
        <pre class="about-code-block"><code>${escHtml(embedSnippet)}</code></pre>

        <h3 class="about-subhead">AI 与开发者接入</h3>
        <p>项目提供 <a href="${BASE_URL}/llms.txt" target="_blank" rel="noopener">llms.txt</a>、本地 MCP Server（<a href="https://github.com/DeanChensj/jiangshan-map/blob/main/scripts/mcp_server.js" target="_blank" rel="noopener noreferrer">scripts/mcp_server.js</a>）、<code class="about-prose-code">window.atlasAPI</code> / WebMCP（<code class="about-prose-code">navigator.modelContext</code>）以及 RFC 7946 GeoJSON 导出脚本（<a href="https://github.com/DeanChensj/jiangshan-map/blob/main/scripts/export_geojson.js" target="_blank" rel="noopener noreferrer">scripts/export_geojson.js</a>，默认不含 CHGIS 郡府层）。</p>
      </section>

      <section id="sec-disclaimer" class="section-card">
        <h2>四、数据来源与声明</h2>
        <div class="about-notice-box">
          <p><strong>近似边界声明：</strong>历史疆域与政区为示意性近似，非精确测绘边界，请勿作权威边界引用。</p>
          <p><strong>学术参考说明：</strong>边界依史籍并参照谭其骧主编《中国历史地图集》核对；本仓库不含该图集任何图像或数据。</p>
        </div>

        <div class="table-wrap">
          <table id="tbl-licenses" class="data-table is-wide-table">
            <thead>
              <tr>
                <th>图层 / 内容</th>
                <th>来源</th>
                <th>授权与限制</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>代码与脚本</td>
                <td>本项目（前端、构建、CLI、MCP）</td>
                <td>GPL-3.0</td>
              </tr>
              <tr>
                <td>政权疆域（<code class="about-prose-code">polity</code>）</td>
                <td>源自 <a href="https://github.com/aourednik/historical-basemaps" target="_blank" rel="noopener noreferrer">aourednik/historical-basemaps</a>（GPL-3.0），依史籍手工重绘</td>
                <td>GPL-3.0</td>
              </tr>
              <tr>
                <td>一级政区（<code class="about-prose-code">region</code>）</td>
                <td>依史籍手工绘制（早期版本原始来源未记录）</td>
                <td>GPL-3.0</td>
              </tr>
              <tr>
                <td><strong>郡 / 州 / 府（<code class="about-prose-code">prefecture</code>）</strong></td>
                <td><strong>CHGIS V6</strong> 与 <strong>Robert M. Hartwell China Historical GIS</strong>（简化至 0.01° 并手工调整）</td>
                <td><strong>不适用 GPL-3.0。</strong>仅限本站非商业科普展示，禁止转载或再分发</td>
              </tr>
              <tr>
                <td>古地名、大事、行迹与沿革</td>
                <td>本项目依《资治通鉴》及正史整理</td>
                <td>GPL-3.0</td>
              </tr>
              <tr>
                <td>现代省界</td>
                <td>DataV GeoAtlas（阿里云）</td>
                <td>以 DataV GeoAtlas 条款为准</td>
              </tr>
              <tr>
                <td>河流、湖泊、周边国家</td>
                <td>公有领域地理数据</td>
                <td>公有领域</td>
              </tr>
              <tr>
                <td>地形晕渲</td>
                <td>AWS Terrain Tiles（SRTM、GMTED2010、ETOPO1），仅发布约 1 km/像素以下图片</td>
                <td>GPL-3.0（图片）</td>
              </tr>
              <tr>
                <td>古琴录音</td>
                <td>Wikimedia Commons（《流水》《平沙落雁》《阳关三叠》《醉渔唱晚》《酒狂》）</td>
                <td>公有领域</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3 class="about-subhead">CHGIS 引用与溯源</h3>
        <p>如需郡州府边界数据，请至 CHGIS 官方渠道（Harvard Dataverse）按其条款获取。引用格式：<em>CHGIS, Version: 6. © Fairbank Center for Chinese Studies of Harvard University and the Center for Historical Geographical Studies at Fudan University, 2016.</em> 详情见 <a href="https://github.com/DeanChensj/jiangshan-map/blob/main/data/atlas/README.md" target="_blank" rel="noopener noreferrer">data/atlas/README.md</a>。</p>

        <h3 class="about-subhead">转载、Fork 与镜像规范</h3>
        <ul class="about-prose-list">
          <li><strong>转载署名：</strong>复用 GPL-3.0 内容请注明「江山时序 Jiangshan Atlas」及 <a href="https://github.com/DeanChensj/jiangshan-map" target="_blank" rel="noopener noreferrer">GitHub 仓库</a> 与上游来源；含郡州府图层的截图同样受 CHGIS 条款约束。</li>
          <li><strong>Fork 与镜像：</strong>请用 GitHub <strong>Fork</strong> 创建仓库并保留上游链接，在页面注明为第三方部署或非官方镜像（官方唯一站点为 <a href="${BASE_URL}/">${BASE_URL}/</a>）。</li>
        </ul>
      </section>

      <section id="sec-contact" class="section-card">
        <h2>五、勘误与联系</h2>
        <ul class="about-prose-list">
          <li><strong>留言与勘误：</strong>在 <a href="${escHtml(mHref(''))}">交互舆图</a> 右上角「⋯」菜单点「留言与勘误」，提交 <a href="https://github.com/DeanChensj/jiangshan-map/issues/new?template=data-error.yml" target="_blank" rel="noopener noreferrer">GitHub 纠错 Issue</a>，或邮件至 <a href="mailto:deancsj@gmail.com">deancsj@gmail.com</a>。</li>
          <li><strong>参与贡献：</strong>见 <a href="https://github.com/DeanChensj/jiangshan-map/blob/main/CONTRIBUTING_ZH.md" target="_blank" rel="noopener noreferrer">CONTRIBUTING_ZH.md</a>。</li>
          <li><strong>权利人联系：</strong>如有权属异议，请提 <a href="https://github.com/DeanChensj/jiangshan-map/issues" target="_blank" rel="noopener noreferrer">GitHub Issue</a> 或致信 <a href="mailto:deancsj@gmail.com">deancsj@gmail.com</a>，我们将及时核实处理。</li>
          <li><strong>创作手记：</strong><a href="https://deanchen.me/history/atlas/2026/10/25/jiangshan-map-story.html" target="_blank" rel="noopener noreferrer">《从历史课本里的插图，到 GitHub 1k star》</a> · <a href="https://deanchen.me/about/" target="_blank" rel="noopener noreferrer">作者主页</a>。</li>
        </ul>
      </section>`;

  return {
    filename: 'about.html',
    canonicalUrl: `${BASE_URL}/topics/about.html`,
    pageTitle: '关于江山时序 · 玩法指南、快捷操作与数据声明',
    pageDesc:
      '江山时序（Jiangshan Historical Atlas）关于页：介绍核心玩法、快捷操作、URL 深链与 iframe 嵌入，以及 CHGIS / GPL-3.0 数据来源与授权声明。',
    keywords: [
      '关于江山时序',
      '江山时序玩法指南',
      '中国历史地图操作说明',
      'CHGIS授权声明',
      '历史疆域数据源',
      '江山时序',
    ],
    tocHeading: '本页目录',
    tocAriaLabel: '本页目录',
    tocItems,
    mainHtml,
  };
}

function buildEnContent({
  dynastyCount,
  histSnapCount,
  totalMilestones,
  totalLandmarks,
  passCount,
  storyCount,
  journeyCount,
  personCount,
  mapBase,
}) {
  const mHref = (q) => buildMapHref(q, { lang: 'en', base: mapBase });
  const tocItems = [
    { id: 'sec-features', label: '1. Features' },
    { id: 'sec-controls', label: '2. Controls' },
    { id: 'sec-sharing', label: '3. Share & Embed' },
    { id: 'sec-disclaimer', label: '4. Data & Notices' },
    { id: 'sec-contact', label: '5. Contact' },
  ];

  const cards = [
    {
      title: '1. Territories & Borders',
      bodyHtml:
        'Compare rival polities side by side with dashed prior-border overlays. Click any legend swatch for a polity dossier; zoom in to inspect prefectures against modern provinces.',
      links: [
        { href: mHref('year=1415&zoom=1.75&center=115.8,33.2'), label: '1415 Ming Provinces' },
        { href: mHref('year=1100'), label: '1100 Northern Song & Liao' },
      ],
    },
    {
      title: '2. Place Genealogy',
      bodyHtml:
        `Click any city or one of ${passCount} passes, or double-click the map, to trace 2,400 years of divisions, capital status, and dated site events.`,
      links: [
        { href: mHref('year=741&place=%E9%95%BF%E5%AE%89'), label: "741 Chang'an Genealogy" },
        { href: mHref('year=208&place=%E8%B5%A4%E5%A3%81'), label: '208 Red Cliffs' },
      ],
    },
    {
      title: '3. Figures & Comparisons',
      bodyHtml:
        'Search figures to follow numbered stops along historical routes; enter space-separated names (e.g. <code class="about-prose-code">Li Bai Du Fu</code>) to compare timelines and shared sites.',
      links: [
        { href: mHref('person=sushi'), label: "Su Shi's Exile" },
        { href: mHref('person=libai,dufu'), label: 'Li Bai & Du Fu' },
      ],
    },
    {
      title: '4. Event Sandtables',
      bodyHtml:
        `Step through ${storyCount} turning points (Qin's Unification, Chu-Han, An Lushan, Jingkang, Jingnan, Taiping, Long March) with opposing routes and synced borders.`,
      links: [
        { href: mHref('event=anshi'), label: 'An Lushan Rebellion' },
        { href: mHref('event=chuhan'), label: 'Chu-Han Contention' },
      ],
    },
    {
      title: '5. Place-Name Quiz',
      bodyHtml:
        'Labels disappear; pinpoint 5 historical places from era clues and terrain alone to earn a classical official rank by accuracy.',
      links: [{ href: mHref('year=-121&quiz=locate'), label: 'Start Western Han Quiz' }],
    },
    {
      title: '6. Audio, Layers & Monographs',
      bodyHtml:
        'Toggle guqin audio (top bar) or speech narration (playback bar). Use Layers for modern provinces or border-only stepping, or browse the static monographs.',
      links: [
        { href: mHref(''), label: 'Open Interactive Map' },
        { href: 'index.html', label: 'Monograph Directory (ZH)' },
      ],
    },
  ];

  const embedSnippet = `<iframe
  src="${BASE_URL}/?embed=1&amp;lang=en&amp;year=1104&amp;trace=101.778,36.617&amp;from=1072&amp;to=1126"
  width="100%" height="480" loading="lazy" style="border:0"
  title="Jiangshan Atlas · 1104 CE Northern Song"></iframe>`;

  const mainHtml = `      <article class="hero-card">
        <h1>About Jiangshan Atlas</h1>
        <p>A free, open-source interactive historical atlas of China (403 BCE – present) with <strong>${dynastyCount}</strong> periods, <strong>${histSnapCount}</strong> border snapshots, <strong>${totalMilestones}</strong> milestones, <strong>${totalLandmarks}</strong> site events, <strong>${passCount}</strong> passes, <strong>${journeyCount}</strong> curated journeys, <strong>${storyCount}</strong> event sandtables, and <strong>${personCount}</strong> figure profiles.</p>
      </article>

      <section id="sec-features" class="section-card">
        <h2>1. Features</h2>
        <div class="about-feature-grid">
${buildFeatureCardsHtml(cards)}
        </div>
      </section>

      <section id="sec-controls" class="section-card">
        <h2>2. Controls &amp; Shortcuts</h2>
        <div class="table-wrap">
          <table id="tbl-controls" class="data-table">
            <thead>
              <tr>
                <th>Action / Shortcut</th>
                <th>Behavior</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>${kbd('/')} or ${kbd('Cmd / Ctrl + K')}</td>
                <td>Open search (cities, rulers, reigns, passes, events, single or multi-person).</td>
              </tr>
              <tr>
                <td>${kbd('←')} / ${kbd('→')} or bottom <strong>‹ / ›</strong></td>
                <td>Step prev/next event or stop; ${kbd('Shift + ← / →')} steps 10 years.</td>
              </tr>
              <tr>
                <td>${kbd('Space')}</td>
                <td>Play or pause; pair with speed (0.5×–4×) and narration in the bottom bar.</td>
              </tr>
              <tr>
                <td>${kbd('Esc')}</td>
                <td>Close open cards, search, person panels, or custom routes.</td>
              </tr>
              <tr>
                <td><strong>Click city / Double-click map</strong></td>
                <td>Open Place Genealogy; use the top-right expand icon for a full-era view.</td>
              </tr>
              <tr>
                <td><strong>Hover / Click legend swatch</strong></td>
                <td>Hover to highlight a polity; click to open its dossier and focus.</td>
              </tr>
              <tr>
                <td><strong>Timeline zoom</strong></td>
                <td>Scroll on the timeline to zoom (${kbd('Shift')} + scroll to pan), long-press on touch, or double-click to reset.</td>
              </tr>
              <tr>
                <td><strong>Layers · Uncheck Events</strong></td>
                <td>Step and autoplay stop only at years where borders change.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section id="sec-sharing" class="section-card">
        <h2>3. Share &amp; Embed</h2>
        <p>The URL updates as you browse, so copying it shares the exact view. Common parameters:</p>
        <div class="table-wrap">
          <table id="tbl-deeplinks" class="data-table">
            <thead>
              <tr>
                <th>Parameter</th>
                <th>Usage &amp; Examples</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code class="about-prose-code">?year=</code></td>
                <td>Jump to a year (negative for BCE, no year 0): <a href="${escHtml(mHref('year=-403'))}">403 BCE Partition of Jin</a> · <a href="${escHtml(mHref('year=648'))}">648 CE Tang Western Regions</a></td>
              </tr>
              <tr>
                <td><code class="about-prose-code">?year=&amp;place=</code></td>
                <td>Pin a site or draw a multi-stop route: <a href="${escHtml(mHref('year=819&place=%E8%93%9D%E5%85%B3'))}">Han Yu at Languan</a> · <a href="${escHtml(mHref('year=763&place=%E5%89%91%E5%A4%96,%E5%B7%B4%E5%B3%A1,%E5%B7%AB%E5%B3%A1,%E8%A5%84%E9%98%B3,%E6%B4%9B%E9%98%B3'))}">Du Fu 763 Route</a> · <a href="${escHtml(mHref('year=1079,1080,1094,1097&place=%E6%B9%96%E5%B7%9E,%E9%BB%84%E5%B7%9E,%E6%83%A0%E5%B7%9E,%E5%84%8B%E5%B7%9E'))}">Su Shi Exile</a></td>
              </tr>
              <tr>
                <td><code class="about-prose-code">?person=</code> / <code class="about-prose-code">?event=</code></td>
                <td>Open figure timelines, comparisons, or sandtables: <a href="${escHtml(mHref('person=zhangqian'))}">Zhang Qian</a> · <a href="${escHtml(mHref('event=qintongyi'))}">Qin Unification</a></td>
              </tr>
              <tr>
                <td><code class="about-prose-code">?lang=</code></td>
                <td>Switch UI language: <a href="${escHtml(buildMapHref('', { lang: 'zh', base: mapBase }))}">Simplified Chinese</a> · <a href="${escHtml(buildMapHref('lang=zh-tw', { lang: 'zh', base: mapBase }))}">Traditional Chinese</a></td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3 class="about-subhead">Iframe Embeds</h3>
        <p>Append <code class="about-prose-code">&amp;embed=1</code> (plus optional <code class="about-prose-code">from=</code>/<code class="about-prose-code">to=</code>, <code class="about-prose-code">lock=1</code>, or <code class="about-prose-code">autoplay=1</code>):</p>
        <pre class="about-code-block"><code>${escHtml(embedSnippet)}</code></pre>

        <h3 class="about-subhead">AI &amp; Developer Access</h3>
        <p>Includes <a href="${BASE_URL}/llms.txt" target="_blank" rel="noopener">llms.txt</a>, a zero-dependency stdio MCP server (<a href="https://github.com/DeanChensj/jiangshan-map/blob/main/scripts/mcp_server.js" target="_blank" rel="noopener noreferrer">scripts/mcp_server.js</a>), <code class="about-prose-code">window.atlasAPI</code> / WebMCP (<code class="about-prose-code">navigator.modelContext</code>), and an RFC 7946 GeoJSON exporter (<a href="https://github.com/DeanChensj/jiangshan-map/blob/main/scripts/export_geojson.js" target="_blank" rel="noopener noreferrer">scripts/export_geojson.js</a>, omitting CHGIS prefectures by default).</p>
      </section>

      <section id="sec-disclaimer" class="section-card">
        <h2>4. Data Sources &amp; Notices</h2>
        <div class="about-notice-box">
          <p><strong>Approximate boundaries:</strong> Historical borders are schematic approximations, not surveyed boundaries; do not cite them as authoritative.</p>
          <p><strong>Scholarly reference:</strong> Checked against historical texts and Tan Qixiang's <em>The Historical Atlas of China</em> (《中国历史地图集》); no images or data from that atlas are included.</p>
        </div>

        <div class="table-wrap">
          <table id="tbl-licenses" class="data-table is-wide-table">
            <thead>
              <tr>
                <th>Layer / Asset</th>
                <th>Source</th>
                <th>License &amp; Terms</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Code &amp; scripts</td>
                <td>This project (app, build scripts, CLI, MCP)</td>
                <td>GPL-3.0</td>
              </tr>
              <tr>
                <td>Polity outlines (<code class="about-prose-code">polity</code>)</td>
                <td>Started from <a href="https://github.com/aourednik/historical-basemaps" target="_blank" rel="noopener noreferrer">aourednik/historical-basemaps</a> (GPL-3.0), redrawn from texts</td>
                <td>GPL-3.0</td>
              </tr>
              <tr>
                <td>First-level divisions (<code class="about-prose-code">region</code>)</td>
                <td>Hand-drawn from historical texts (early source unrecorded)</td>
                <td>GPL-3.0</td>
              </tr>
              <tr>
                <td><strong>Prefectures (<code class="about-prose-code">prefecture</code>)</strong></td>
                <td><strong>CHGIS V6</strong> &amp; <strong>Robert M. Hartwell China Historical GIS</strong> (0.01° simplified, edited)</td>
                <td><strong>Not GPL-3.0.</strong> Non-commercial display on this site only; do not redistribute</td>
              </tr>
              <tr>
                <td>Cities, events, journeys &amp; lore</td>
                <td>Compiled by this project from historical texts</td>
                <td>GPL-3.0</td>
              </tr>
              <tr>
                <td>Modern provinces</td>
                <td>DataV GeoAtlas (Alibaba Cloud)</td>
                <td>Subject to DataV GeoAtlas terms</td>
              </tr>
              <tr>
                <td>Rivers, lakes, neighbours</td>
                <td>Public-domain datasets</td>
                <td>Public domain</td>
              </tr>
              <tr>
                <td>Terrain hillshade</td>
                <td>AWS Terrain Tiles (SRTM, GMTED2010, ETOPO1); published at &le; ~1 km/pixel</td>
                <td>GPL-3.0 (images)</td>
              </tr>
              <tr>
                <td>Guqin recordings</td>
                <td>Wikimedia Commons (<em>Liu Shui</em>, <em>Pingsha Luoyan</em>, <em>Yangguan Sandie</em>, <em>Zuiyu Changwan</em>, <em>Jiu Kuang</em>)</td>
                <td>Public domain</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3 class="about-subhead">CHGIS Citation &amp; Provenance</h3>
        <p>For prefecture boundaries, download CHGIS directly from Harvard Dataverse under its terms. Cite as: <em>CHGIS, Version: 6. © Fairbank Center for Chinese Studies of Harvard University and the Center for Historical Geographical Studies at Fudan University, 2016.</em> Details: <a href="https://github.com/DeanChensj/jiangshan-map/blob/main/data/atlas/README.md" target="_blank" rel="noopener noreferrer">data/atlas/README.md</a>.</p>

        <h3 class="about-subhead">Reuse, Forks &amp; Naming</h3>
        <ul class="about-prose-list">
          <li><strong>Attribution:</strong> Credit <strong>江山时序 Jiangshan Atlas</strong> with a link to <a href="https://github.com/DeanChensj/jiangshan-map" target="_blank" rel="noopener noreferrer">GitHub</a> and upstream sources above; prefecture-layer screenshots remain bound by CHGIS terms.</li>
          <li><strong>Forks &amp; mirrors:</strong> Use GitHub's <strong>Fork</strong> button, keep a visible link to the upstream repository, and label third-party sites as derivatives or unofficial mirrors of <a href="${BASE_URL}/">${BASE_URL}/</a>.</li>
        </ul>
      </section>

      <section id="sec-contact" class="section-card">
        <h2>5. Feedback &amp; Contact</h2>
        <ul class="about-prose-list">
          <li><strong>Errata &amp; notes:</strong> Use "Guestbook &amp; Feedback" in the <a href="${escHtml(mHref(''))}">Interactive Map</a> <code class="about-prose-code">...</code> menu, open a <a href="https://github.com/DeanChensj/jiangshan-map/issues/new?template=data-error.yml" target="_blank" rel="noopener noreferrer">data correction issue</a>, or email <a href="mailto:deancsj@gmail.com">deancsj@gmail.com</a>.</li>
          <li><strong>Contributing:</strong> See <a href="https://github.com/DeanChensj/jiangshan-map/blob/main/CONTRIBUTING.md" target="_blank" rel="noopener noreferrer">CONTRIBUTING.md</a>.</li>
          <li><strong>Rights holders:</strong> <a href="https://github.com/DeanChensj/jiangshan-map/issues" target="_blank" rel="noopener noreferrer">Open an issue</a> or email <a href="mailto:deancsj@gmail.com">deancsj@gmail.com</a> for prompt review or removal.</li>
          <li><strong>Story &amp; author:</strong> <a href="https://deanchen.me/history/atlas/2026/10/25/jiangshan-map-story.html" target="_blank" rel="noopener noreferrer">Making-of essay (ZH)</a> · <a href="https://deanchen.me/about/" target="_blank" rel="noopener noreferrer">deanchen.me/about</a>.</li>
        </ul>
      </section>`;

  return {
    filename: 'about-en.html',
    canonicalUrl: `${BASE_URL}/topics/about-en.html`,
    pageTitle: 'About Jiangshan Atlas · Guide, Controls & Data Notices',
    pageDesc:
      'Concise guide, keyboard and timeline controls, deep-link and iframe reference, and CHGIS / GPL-3.0 data notices for Jiangshan Historical Atlas.',
    keywords: [
      'Jiangshan Atlas',
      'Chinese Historical Atlas',
      'Interactive Map Guide',
      'CHGIS License',
      'Historical Geography China',
    ],
    tocHeading: 'Contents',
    tocAriaLabel: 'Page contents',
    tocItems,
    mainHtml,
  };
}

function buildAboutPage({
  dynasties,
  snapshots,
  loreData,
  storyCount,
  journeyCount,
  personCount,
  assetHashes,
  lang = 'zh',
  mapBase = '../',
}) {
  const counts = {
    dynastyCount: (dynasties || []).length,
    histSnapCount: Object.keys(snapshots || {}).filter((k) => k !== 'neighbors').length,
    totalMilestones: (dynasties || []).reduce((sum, d) => sum + (d.milestones || []).length, 0),
    totalLandmarks: ((loreData && loreData.PLACE_LANDMARK_EVENTS) || []).length,
    passCount: ((loreData && loreData.STRATEGIC_PASSES) || []).length,
    storyCount: storyCount || 0,
    journeyCount: journeyCount || 0,
    personCount: personCount || 0,
    mapBase,
  };

  const content = lang === 'en' ? buildEnContent(counts) : buildZhContent(counts);
  const alternateLinks = [
    { hreflang: 'zh-CN', href: `${BASE_URL}/topics/about.html` },
    { hreflang: 'en', href: `${BASE_URL}/topics/about-en.html` },
    { hreflang: 'x-default', href: `${BASE_URL}/topics/about.html` },
  ];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    name: content.pageTitle,
    description: content.pageDesc,
    url: content.canonicalUrl,
    inLanguage: lang === 'en' ? 'en' : 'zh-CN',
    isPartOf: {
      '@type': 'WebSite',
      name: '江山时序 · Jiangshan Historical Atlas',
      url: `${BASE_URL}/`,
    },
  };

  const shellClass = hasTocSidebar(content.tocItems) ? 'page-shell has-toc' : 'page-shell';
  const langSwitchHref = lang === 'en' ? 'about.html' : 'about-en.html';

  const html = `${renderSharedHead({
    title: content.pageTitle,
    description: content.pageDesc,
    keywords: content.keywords,
    canonicalUrl: content.canonicalUrl,
    jsonLdObj: jsonLd,
    assetHashes,
    lang,
    alternateLinks,
  })}
<body>
${renderTopHeader({ activeNav: 'about', lang, mapBase, langSwitchHref })}
  <div class="${shellClass}">
${renderTocSidebar(content.tocItems, '', { heading: content.tocHeading, ariaLabel: content.tocAriaLabel })}
    <main class="main-col">
${content.mainHtml}
${renderFooter(dynasties, { showDynastyChips: false, lang, mapBase })}
    </main>
  </div>
</body>
</html>
`;

  return {
    filename: content.filename,
    html,
  };
}

module.exports = { buildAboutPage };
