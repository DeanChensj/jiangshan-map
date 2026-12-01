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
      title: '1. 拉轴看疆域与政区演进',
      bodyHtml:
        '同屏对比战国七雄、汉末三国、南北朝与宋辽夏金元等政权分合；切换重大开疆或失地节点时浮现上一阶段朱砂虚线残影。悬停地图左下角图例可单独高亮政权，点击可打开政权档案并聚焦疆域；放大地图悬停州郡即可查政区归属与今省对照。',
      links: [
        { href: mHref('year=1415&zoom=1.75&center=115.8,33.2&hover=%E5%BA%94%E5%A4%A9%E5%BA%9C'), label: '明永乐 · 应天府' },
        { href: mHref('year=1100'), label: '北宋 · 宋辽夏并立' },
      ],
    },
    {
      title: '2. 点地溯源：一城两千四百年',
      bodyHtml:
        `在地图上单击任意古城、${passCount} 座天下名关（函谷、潼关、剑门、玉门、山海等）或双击地图任意位置，即可展开「点地溯源」卡片，纵览该地从战国郡县到现代省市的政区沿革、建都徽章与定点史事；点卡片内事件可直接跳转回当年。`,
      links: [
        { href: mHref('year=741&place=%E9%95%BF%E5%AE%89'), label: '盛唐 · 长安沿革' },
        { href: mHref('year=208&place=%E8%B5%A4%E5%A3%81'), label: '三国 · 赤壁考据' },
      ],
    },
    {
      title: '3. 点人溯事与多人同看',
      bodyHtml:
        `在左上角搜索框输入任意帝王将相或文豪名僧（如张骞、诸葛亮、刘裕、玄奘、李白、苏轼、王阳明），重走带山川途经点与编号图钉的生平行迹；空格分隔输入多位人物（如 <code class="about-prose-code">李白 杜甫 高适</code>）可同屏对照时间轴并点「同途」筛出交集站点。`,
      links: [
        { href: mHref('person=sushi'), label: '苏轼宦海行迹' },
        { href: mHref('person=libai,dufu'), label: '李白 · 杜甫同看' },
      ],
    },
    {
      title: '4. 点事溯局：双阵营始末沙盘',
      bodyHtml:
        `收录秦灭六国、楚汉之争、安史之乱、靖康之变、靖难之役、太平天国、红军长征等 ${storyCount} 场重大历史事件始末沙盘，以朱、黛双色区分对阵双方攻守路线，每推进一站即同步切换对应朝代疆域。`,
      links: [
        { href: mHref('event=anshi'), label: '安史之乱沙盘' },
        { href: mHref('event=chuhan'), label: '楚汉之争沙盘' },
      ],
    },
    {
      title: '5. 舆图小试：古地名定位挑战',
      bodyHtml:
        '点击顶栏「舆图小试」或在搜索框输入「小试」开启盲图寻址挑战。地图隐去所有城名标注，依据当朝掌故线索凭山河水系直觉扎针作答，十题答完依同心圆误差总分授予太史令、职方郎中等传统官阶。',
      links: [{ href: mHref('year=-121&quiz=locate'), label: '开启西汉小试' }],
    },
    {
      title: '6. 雅乐讲解与静态图志阅读',
      bodyHtml:
        `顶栏可开启公有领域古琴雅乐与浏览器语音讲解（随自动播放或人物巡礼朗读纪年大事）；「图层」面板支持叠加现代省界/省名或关闭「重大事件」专看版图变迁。偏好静态阅读可直接查阅 <a href="index.html">专题图志</a>。`,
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
        <h1>关于「江山时序」· 玩法指南与数据声明</h1>
        <p>「江山时序」（Jiangshan Historical Atlas）是一幅开源免费的中国历史交互地图时间轴，起于公元前 403 年《资治通鉴》开篇「三家分晋」，迄于现代，共收录 <strong>${dynastyCount}</strong> 个历史时期、<strong>${histSnapCount}</strong> 幅多阶段疆域与州郡政区快照、<strong>${totalMilestones}</strong> 条编年大事、<strong>${totalLandmarks}</strong> 处城池地标、<strong>${passCount}</strong> 座天下名关、<strong>${journeyCount}</strong> 条精修行迹、<strong>${storyCount}</strong> 场事件沙盘与 <strong>${personCount}</strong> 位历史人物档案。</p>
      </article>

      <section id="sec-features" class="section-card">
        <h2>一、核心玩法一览</h2>
        <div class="about-feature-grid">
${buildFeatureCardsHtml(cards)}
        </div>
      </section>

      <section id="sec-controls" class="section-card">
        <h2>二、快捷操作与交互手势</h2>
        <div class="table-wrap">
          <table id="tbl-controls" class="data-table">
            <thead>
              <tr>
                <th>操作 / 快捷键</th>
                <th>对应功能说明</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>${kbd('/')} 或 ${kbd('Cmd / Ctrl + K')}</td>
                <td>唤醒左上角万能搜索框：支持检索古今城池（如长安、建康、江州）、在位帝王与年号（如汉武帝、贞观）、名关古战场（如函谷关、赤壁）、历史大事、人物行迹（支持空格分隔多人同框）及「小试」。</td>
              </tr>
              <tr>
                <td>${kbd('←')} / ${kbd('→')} 或底部 <strong>‹ / ›</strong></td>
                <td>跳至上 / 下一历史阶段、编年大事或人物行迹站点；按住 ${kbd('Shift + ← / →')} 可按 10 年为步长快速进退。</td>
              </tr>
              <tr>
                <td>${kbd('Space')}（空格键）</td>
                <td>自动播放或暂停历史演进（人物行迹与沙盘模式下自动逐站巡礼），可配合顶栏倍速（0.5×–4×）与语音讲解使用。</td>
              </tr>
              <tr>
                <td>${kbd('Esc')}</td>
                <td>一键关闭当前展开的「点地溯源」卡片、搜索结果列表、人物面板或自定义多站路线。</td>
              </tr>
              <tr>
                <td><strong>单击城池 / 双击地图</strong></td>
                <td>打开该坐标对应的「点地溯源」卡片，查阅两千四百年政区沿革与定点史事；点击卡片右下「展开」可平铺全部朝代。</td>
              </tr>
              <tr>
                <td><strong>悬停 / 点击左下角图例</strong></td>
                <td>悬停政权色块高亮对应疆域；点击打开政权档案（存续年代、都城与简介）并将镜头聚焦至该政权。</td>
              </tr>
              <tr>
                <td><strong>时间轴滚轮 / 拖拽手柄</strong></td>
                <td>桌面端在时间轴上滚动滚轮，或向内拖拽时间轴两端缩放手柄，可放大察看秦、三国、五代等短朝代细节；双击时间轴恢复全览。</td>
              </tr>
              <tr>
                <td><strong>图层面板 · 关闭「重大事件」</strong></td>
                <td>在右上角「图层」菜单取消勾选「重大事件」后，步进与自动播放将仅停靠疆域版图发生变化的年份。</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section id="sec-sharing" class="section-card">
        <h2>三、分享深链、网页嵌入与开发者接入</h2>
        <p>地址栏会随你的当前年份、政权、地点与人物视图实时同步，复制网址即可把特定历史瞬间发给朋友。常用 URL 参数如下：</p>
        <div class="table-wrap">
          <table id="tbl-deeplinks" class="data-table">
            <thead>
              <tr>
                <th>参数格式</th>
                <th>作用与可点击示例</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code class="about-prose-code">?year=</code></td>
                <td>跳转至指定年份（负数为公元前，无公元 0 年）：<a href="${escHtml(mHref('year=-403'))}">前 403 年三家分晋</a> · <a href="${escHtml(mHref('year=648'))}">648 年盛唐安西四镇</a></td>
              </tr>
              <tr>
                <td><code class="about-prose-code">?year=&amp;place=</code></td>
                <td>单点落针或自动绘制多站诗词/行军路线（支持同一年或逗号分隔跨年一一对应）：<a href="${escHtml(mHref('year=819&place=%E8%93%9D%E5%85%B3'))}">韩愈蓝关</a> · <a href="${escHtml(mHref('year=763&place=%E5%89%91%E5%A4%96,%E5%B7%B4%E5%B3%A1,%E5%B7%AB%E5%B3%A1,%E8%A5%84%E9%98%B3,%E6%B4%9B%E9%98%B3'))}">杜甫 763 归乡路</a> · <a href="${escHtml(mHref('year=1079,1080,1094,1097&place=%E6%B9%96%E5%B7%9E,%E9%BB%84%E5%B7%9E,%E6%83%A0%E5%B7%9E,%E5%84%8B%E5%B7%9E'))}">苏轼贬谪跨年路</a></td>
              </tr>
              <tr>
                <td><code class="about-prose-code">?person=</code> / <code class="about-prose-code">?event=</code></td>
                <td>展阅人物行迹、多人同框或双阵营事件沙盘：<a href="${escHtml(mHref('person=zhangqian'))}">张骞出使西域</a> · <a href="${escHtml(mHref('event=qintongyi'))}">秦灭六国沙盘</a></td>
              </tr>
              <tr>
                <td><code class="about-prose-code">?lang=</code></td>
                <td>切换简繁中文与英文界面：<a href="${escHtml(buildMapHref('lang=zh-tw', { lang: 'zh', base: mapBase }))}">繁体中文版</a> · <a href="${escHtml(buildMapHref('', { lang: 'en', base: mapBase }))}">English Edition</a></td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3 class="about-subhead">嵌入到博客、课程网站或 Notion</h3>
        <p>在任意分享网址后追加 <code class="about-prose-code">&amp;embed=1</code> 即可嵌入 <code class="about-prose-code">&lt;iframe&gt;</code>（自动隐藏导航与侧栏，并防止页面滚动被地图拦截）；还可叠加 <code class="about-prose-code">from=</code>、<code class="about-prose-code">to=</code> 限定时间轴区间、<code class="about-prose-code">lock=1</code> 锁定单年或 <code class="about-prose-code">autoplay=1</code> 自动播放：</p>
        <pre class="about-code-block"><code>${escHtml(embedSnippet)}</code></pre>

        <h3 class="about-subhead">AI Agent、MCP 与 GeoJSON 导出</h3>
        <p>面向大模型与开发者，项目提供 <a href="${BASE_URL}/llms.txt" target="_blank" rel="noopener">llms.txt</a>、零依赖本地 MCP Server（<a href="https://github.com/DeanChensj/jiangshan-map/blob/main/scripts/mcp_server.js" target="_blank" rel="noopener noreferrer">scripts/mcp_server.js</a>）、浏览器端 <code class="about-prose-code">window.atlasAPI</code> 与 WebMCP（<code class="about-prose-code">navigator.modelContext</code>）支持，以及不含 CHGIS 郡府层的 RFC 7946 GeoJSON 本地导出脚本（<a href="https://github.com/DeanChensj/jiangshan-map/blob/main/scripts/export_geojson.js" target="_blank" rel="noopener noreferrer">scripts/export_geojson.js</a>）。</p>
      </section>

      <section id="sec-disclaimer" class="section-card">
        <h2>四、数据来源、授权与声明</h2>
        <div class="about-notice-box">
          <p><strong>近似边界声明：</strong>本图中的历史疆域与政区边界为示意性近似，用于直观呈现各时期大致的管辖范围与自然山川分界，并非精确测绘边界，请勿作为精确或权威的边界依据引用。</p>
          <p><strong>学术参考说明：</strong>历代疆域与政区边界依据史籍整理并参照谭其骧主编《中国历史地图集》核对；本仓库不包含该图集的任何图像或原始数据。</p>
        </div>

        <div class="table-wrap">
          <table id="tbl-licenses" class="data-table is-wide-table">
            <thead>
              <tr>
                <th>图层 / 内容</th>
                <th>来源说明</th>
                <th>授权协议与使用边界</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>程序代码与工具脚本</td>
                <td>本项目（前端页面、构建脚本、CLI、MCP 服务）</td>
                <td>GPL-3.0</td>
              </tr>
              <tr>
                <td>政权疆域轮廓（<code class="about-prose-code">polity</code>）</td>
                <td>以 <a href="https://github.com/aourednik/historical-basemaps" target="_blank" rel="noopener noreferrer">aourednik/historical-basemaps</a>（GPL-3.0）为起点，依据史籍手工重绘</td>
                <td>GPL-3.0</td>
              </tr>
              <tr>
                <td>一级政区（<code class="about-prose-code">region</code>：刺史部 / 道 / 路 / 省等）</td>
                <td>依据史籍手工绘制（早期版本的原始来源未记录）</td>
                <td>GPL-3.0</td>
              </tr>
              <tr>
                <td><strong>郡 / 州 / 府级边界（<code class="about-prose-code">prefecture</code>）</strong></td>
                <td>源自 <strong>CHGIS V6</strong> 与 <strong>Robert M. Hartwell China Historical GIS</strong>，简化至 0.01° 并经手工调整（含战国与秦的郡）</td>
                <td><strong>不适用 GPL-3.0。</strong>仅限学术、非商业用途在本站科普展示，禁止从本仓库转载或再分发</td>
              </tr>
              <tr>
                <td>古地名、重大事件、行迹、人物年谱与沿革</td>
                <td>本项目依据《资治通鉴》及历代正史整理</td>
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
                <td>基于 AWS Terrain Tiles（公有领域的 SRTM、GMTED2010、ETOPO1）渲染，仓库仅发布最细约 1 km/像素的晕渲图片</td>
                <td>GPL-3.0（图片）</td>
              </tr>
              <tr>
                <td>古琴雅乐录音</td>
                <td>Wikimedia Commons（《流水》《平沙落雁》《阳关三叠》《醉渔唱晚》《酒狂》）</td>
                <td>公有领域</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3 class="about-subhead">郡 / 州 / 府级边界（CHGIS）专项说明</h3>
        <p>本图层不适用 GPL-3.0，仅用于本站非商业的历史地理科普展示，请勿从本仓库截取或再分发。如需郡州府边界数据，请前往 CHGIS 官方渠道（Harvard Dataverse）按其条款获取。本地 GeoJSON 导出脚本默认不包含该图层（仅在本地学术用途加 <code class="about-prose-code">--with-prefectures</code> 时导出）。引用格式：<em>CHGIS, Version: 6. © Fairbank Center for Chinese Studies of Harvard University and the Center for Historical Geographical Studies at Fudan University, 2016.</em> 溯源详情见 <a href="https://github.com/DeanChensj/jiangshan-map/blob/main/data/atlas/README.md" target="_blank" rel="noopener noreferrer">data/atlas/README.md</a>。</p>

        <h3 class="about-subhead">转载、Fork 与第三方镜像规范</h3>
        <ul class="about-prose-list">
          <li><strong>转载与复用：</strong>复用 GPL-3.0 图层或数据时，请注明「江山时序 Jiangshan Atlas」并附 <a href="https://github.com/DeanChensj/jiangshan-map" target="_blank" rel="noopener noreferrer">GitHub 仓库链接</a>，同时注明上文所列原始来源；含郡州府边界图层的截图同样受 CHGIS 条款约束。</li>
          <li><strong>Fork 与衍生部署：</strong>欢迎基于开源代码二次开发或自行部署。请使用 GitHub 的 <strong>Fork</strong> 功能保留上游关联，保留页面中的 GitHub 开源链接，并在网站及说明中注明属于第三方部署或衍生项目（如「基于江山时序」或「江山时序非官方镜像」），勿以官方网站身份出现（官方唯一站点为 <a href="${BASE_URL}/">${BASE_URL}/</a>）。</li>
        </ul>
      </section>

      <section id="sec-contact" class="section-card">
        <h2>五、史料勘误、参与贡献与权利人联系</h2>
        <ul class="about-prose-list">
          <li><strong>访客留言与史料勘误：</strong>发现年份、地名沿革、疆域轮廓或史料出处有误，可在 <a href="${escHtml(mHref(''))}">交互舆图</a> 右上角「⋯」菜单点击「留言与勘误」直接留言，或前往 GitHub <a href="https://github.com/DeanChensj/jiangshan-map/issues/new?template=data-error.yml" target="_blank" rel="noopener noreferrer">提交纠错 Issue</a>（最好附上正史或《资治通鉴》卷次），亦可发送邮件至 <a href="mailto:deancsj@gmail.com">deancsj@gmail.com</a>。</li>
          <li><strong>参与项目共建：</strong>查阅 <a href="https://github.com/DeanChensj/jiangshan-map/blob/main/CONTRIBUTING_ZH.md" target="_blank" rel="noopener noreferrer">中文贡献指南（CONTRIBUTING_ZH.md）</a> 了解数据格式、自然山川画界规范与自动化校验流程。</li>
          <li><strong>权利人联系：</strong>如果您是本仓库中某项内容的权利人，认为使用不当，请提交 <a href="https://github.com/DeanChensj/jiangshan-map/issues" target="_blank" rel="noopener noreferrer">GitHub Issue</a> 或致信 <a href="mailto:deancsj@gmail.com">deancsj@gmail.com</a>，我们会及时回复并在核实后处理或移除。</li>
          <li><strong>创作手记：</strong>欢迎阅读作者自述 <a href="https://deanchen.me/history/atlas/2026/10/25/jiangshan-map-story.html" target="_blank" rel="noopener noreferrer">《从历史课本里的插图，到 GitHub 1k star：「江山时序」背后的故事》</a> 与 <a href="https://deanchen.me/about/" target="_blank" rel="noopener noreferrer">作者主页</a>。</li>
        </ul>
      </section>`;

  return {
    filename: 'about.html',
    canonicalUrl: `${BASE_URL}/topics/about.html`,
    pageTitle: '关于江山时序 · 交互玩法指南、快捷操作、数据来源与授权声明',
    pageDesc:
      '江山时序（Jiangshan Historical Atlas）关于页：完整介绍拉轴看疆域、点地溯源、点人溯事与多人同看、双阵营事件沙盘、舆图小试玩法，提供快捷操作、深链嵌入及 CHGIS / GPL-3.0 数据来源与授权声明。',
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
    { id: 'sec-contact', label: '5. Feedback' },
  ];

  const cards = [
    {
      title: '1. Scrub Dynasties, Polities & Borders',
      bodyHtml:
        'Compare rival polities side by side—from the Warring States and Three Kingdoms to Song, Liao, Xia, Jin, and Mongol realms. Switching territorial phases overlays a dashed vermilion ghost outline of the prior border. Hover or click any legend swatch to highlight its domain and open a polity dossier; zoom in and hover prefectures to inspect historical divisions against modern provinces.',
      links: [
        { href: mHref('year=1415&zoom=1.75&center=115.8,33.2'), label: '1415 Ming Provinces' },
        { href: mHref('year=1100'), label: '1100 Northern Song & Liao' },
      ],
    },
    {
      title: '2. Click Any City or Strategic Pass',
      bodyHtml:
        `Click any ancient city, one of ${passCount} strategic mountain and river passes (Hangu, Tongguan, Jianmen, Yumen, Shanhai, and more), or double-click anywhere on the map to open its 2,400-year Place Genealogy card—tracking commanderies, circuits, provinces, dynasty capital badges, and site-linked events.`,
      links: [
        { href: mHref('year=741&place=%E9%95%BF%E5%AE%89'), label: "741 Chang'an Genealogy" },
        { href: mHref('year=208&place=%E8%B5%A4%E5%A3%81'), label: '208 Red Cliffs' },
      ],
    },
    {
      title: '3. Person Chronicles & Side-by-Side Timelines',
      bodyHtml:
        'Search emperors, statesmen, poets, and travelers—such as Zhang Qian, Zhuge Liang, Liu Yu, Xuanzang, Li Bai, Su Shi, and Wang Yangming—to trace numbered stops along geographic waypoints. Enter multiple names separated by spaces (e.g. <code class="about-prose-code">Li Bai Du Fu</code>) to merge timelines and filter shared places.',
      links: [
        { href: mHref('person=sushi'), label: "Su Shi's Exile" },
        { href: mHref('person=libai,dufu'), label: 'Li Bai & Du Fu' },
      ],
    },
    {
      title: '4. Two-Camp Event Sandtables',
      bodyHtml:
        `Step through ${storyCount} major historical turning points—Qin's Unification, Chu-Han Contention, the An Lushan Rebellion, the Jingkang Catastrophe, the Jingnan Campaign, Taiping, and the Long March—with opposing-camp routes and synchronized territorial shifts.`,
      links: [
        { href: mHref('event=anshi'), label: 'An Lushan Rebellion' },
        { href: mHref('event=chuhan'), label: 'Chu-Han Contention' },
      ],
    },
    {
      title: '5. Ancient Place-Name Quiz',
      bodyHtml:
        'Click Quiz in the top toolbar to hide all city labels and locate historical places from era clues, rivers, and terrain alone. Complete ten rounds to earn a classical official title based on concentric distance accuracy.',
      links: [{ href: mHref('year=-121&quiz=locate'), label: 'Start Western Han Quiz' }],
    },
    {
      title: '6. Voice Narration, Guqin Audio & Layers',
      bodyHtml:
        'Toggle public-domain guqin recordings or browser speech narration during autoplay and figure tours. Open the Layers popover to overlay modern provincial borders and names, or toggle off Key Events to step strictly across border changes.',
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
        <h1>About Jiangshan Atlas · User Guide &amp; Data Notices</h1>
        <p><strong>Jiangshan Atlas</strong> (Chronicles of the Realm / 江山时序) is a free, open-source interactive historical atlas of China from 403 BCE to the present. It brings together <strong>${dynastyCount}</strong> historical periods, <strong>${histSnapCount}</strong> territorial and administrative snapshots, <strong>${totalMilestones}</strong> dated milestones, <strong>${totalLandmarks}</strong> landmark city events, <strong>${passCount}</strong> strategic passes, <strong>${journeyCount}</strong> curated journeys, <strong>${storyCount}</strong> two-camp event sandtables, and <strong>${personCount}</strong> historical figure profiles.</p>
      </article>

      <section id="sec-features" class="section-card">
        <h2>1. What You Can Explore</h2>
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
                <td>Open the global search box for ancient and modern cities, emperors, reign titles, strategic passes, battles, historical figures (space-separated for multi-person view), and the place quiz.</td>
              </tr>
              <tr>
                <td>${kbd('←')} / ${kbd('→')} or bottom <strong>‹ / ›</strong></td>
                <td>Jump to the previous or next historical phase, milestone, or journey stop; hold ${kbd('Shift + ← / →')} to step by 10 years.</td>
              </tr>
              <tr>
                <td>${kbd('Space')}</td>
                <td>Play or pause timeline autoplay (or step through stops in person/event mode), optionally paired with playback speed (0.5×–4×) and voice narration.</td>
              </tr>
              <tr>
                <td>${kbd('Esc')}</td>
                <td>Close open genealogy dialogs, search suggestions, figure panels, or custom route overlays.</td>
              </tr>
              <tr>
                <td><strong>Click city / Double-click map</strong></td>
                <td>Open the 18-era Place Genealogy card for that coordinate; use the expand button in the card header for a full multi-era table view.</td>
              </tr>
              <tr>
                <td><strong>Hover / Click legend swatch</strong></td>
                <td>Hover to highlight a polity on the map; click to open its polity dossier and zoom the camera to its territory.</td>
              </tr>
              <tr>
                <td><strong>Scroll timeline / Drag handles</strong></td>
                <td>Scroll the mouse wheel on the timeline (desktop) or drag the end handles inward to zoom into short eras such as Qin, Three Kingdoms, or Five Dynasties; double-click the timeline to reset.</td>
              </tr>
              <tr>
                <td><strong>Layers Menu · Uncheck Events</strong></td>
                <td>Hides milestone markers so stepping and autoplay stop only at years where territorial borders change.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section id="sec-sharing" class="section-card">
        <h2>3. Deep Links, Embeds &amp; Developer Access</h2>
        <p>The URL bar updates continuously as you browse, so copying it shares the exact year, polity, place card, or figure stop. Common query parameters:</p>
        <div class="table-wrap">
          <table id="tbl-deeplinks" class="data-table">
            <thead>
              <tr>
                <th>Parameter</th>
                <th>Usage &amp; Live Examples</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code class="about-prose-code">?year=</code></td>
                <td>Jump to any year (negative for BCE, no year 0): <a href="${escHtml(mHref('year=-403'))}">403 BCE Partition of Jin</a> · <a href="${escHtml(mHref('year=648'))}">648 CE Tang Western Regions</a></td>
              </tr>
              <tr>
                <td><code class="about-prose-code">?year=&amp;place=</code></td>
                <td>Pin a single location or auto-draw multi-stop poetry and campaign routes: <a href="${escHtml(mHref('year=819&place=%E8%93%9D%E5%85%B3'))}">Han Yu at Languan</a> · <a href="${escHtml(mHref('year=763&place=%E5%89%91%E5%A4%96,%E5%B7%B4%E5%B3%A1,%E5%B7%AB%E5%B3%A1,%E8%A5%84%E9%98%B3,%E6%B4%9B%E9%98%B3'))}">Du Fu 763 Return Route</a> · <a href="${escHtml(mHref('year=1079,1080,1094,1097&place=%E6%B9%96%E5%B7%9E,%E9%BB%84%E5%B7%9E,%E6%83%A0%E5%B7%9E,%E5%84%8B%E5%B7%9E'))}">Su Shi Multi-Year Exile</a></td>
              </tr>
              <tr>
                <td><code class="about-prose-code">?person=</code> / <code class="about-prose-code">?event=</code></td>
                <td>Open historical figure timelines, multi-person comparisons, or two-camp event sandtables: <a href="${escHtml(mHref('person=zhangqian'))}">Zhang Qian</a> · <a href="${escHtml(mHref('event=qintongyi'))}">Qin Unification</a></td>
              </tr>
              <tr>
                <td><code class="about-prose-code">?lang=</code></td>
                <td>Switch UI language: <a href="${escHtml(buildMapHref('', { lang: 'zh', base: mapBase }))}">Simplified Chinese</a> · <a href="${escHtml(buildMapHref('lang=zh-tw', { lang: 'zh', base: mapBase }))}">Traditional Chinese</a></td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3 class="about-subhead">Embed in Articles, Syllabi, or Notion</h3>
        <p>Append <code class="about-prose-code">&amp;embed=1</code> to any deep link for a clean <code class="about-prose-code">&lt;iframe&gt;</code> embed with click-to-zoom protection. Optional flags: <code class="about-prose-code">from=</code> / <code class="about-prose-code">to=</code> to scope the timeline, <code class="about-prose-code">lock=1</code> to freeze on a single year, and <code class="about-prose-code">autoplay=1</code>.</p>
        <pre class="about-code-block"><code>${escHtml(embedSnippet)}</code></pre>

        <h3 class="about-subhead">AI Agents, MCP &amp; GeoJSON Export</h3>
        <p>For developers and AI agents, the repository ships <a href="${BASE_URL}/llms.txt" target="_blank" rel="noopener">llms.txt</a>, a zero-dependency stdio MCP server (<a href="https://github.com/DeanChensj/jiangshan-map/blob/main/scripts/mcp_server.js" target="_blank" rel="noopener noreferrer">scripts/mcp_server.js</a>), browser <code class="about-prose-code">window.atlasAPI</code> &amp; WebMCP (<code class="about-prose-code">navigator.modelContext</code>) integration, and a local RFC 7946 GeoJSON exporter (<a href="https://github.com/DeanChensj/jiangshan-map/blob/main/scripts/export_geojson.js" target="_blank" rel="noopener noreferrer">scripts/export_geojson.js</a>) that omits CHGIS prefecture boundaries by default.</p>
      </section>

      <section id="sec-disclaimer" class="section-card">
        <h2>4. Data Sources, License &amp; Notices</h2>
        <div class="about-notice-box">
          <p><strong>Approximate boundaries:</strong> Historical territories and administrative boundaries are schematic approximations of broad jurisdictions, not surveyed borders. Do not cite them as precise or authoritative.</p>
          <p><strong>Scholarly references (not data sources):</strong> Boundaries are checked against historical texts and Tan Qixiang's <em>The Historical Atlas of China</em> (谭其骧主编《中国历史地图集》). No map images or data from that atlas are included in this repository.</p>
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
                <td>Code (app, scripts, CLI, MCP server)</td>
                <td>This project</td>
                <td>GPL-3.0</td>
              </tr>
              <tr>
                <td>Polity outlines (<code class="about-prose-code">polity</code>)</td>
                <td>Started from <a href="https://github.com/aourednik/historical-basemaps" target="_blank" rel="noopener noreferrer">aourednik/historical-basemaps</a> (GPL-3.0), then redrawn by hand against historical texts</td>
                <td>GPL-3.0</td>
              </tr>
              <tr>
                <td>First-level divisions (<code class="about-prose-code">region</code>)</td>
                <td>Drawn by hand from historical texts (source of early versions was not recorded)</td>
                <td>GPL-3.0</td>
              </tr>
              <tr>
                <td><strong>Prefecture-level boundaries (<code class="about-prose-code">prefecture</code>)</strong></td>
                <td>Derived from <strong>CHGIS V6</strong> and the <strong>Robert M. Hartwell China Historical GIS</strong>, simplified to 0.01° and edited by hand</td>
                <td><strong>Not GPL-3.0.</strong> Academic, non-commercial display on this site only; do not redistribute</td>
              </tr>
              <tr>
                <td>Settlements, milestones, journeys, chronicles, place lore</td>
                <td>Compiled by this project from historical texts</td>
                <td>GPL-3.0</td>
              </tr>
              <tr>
                <td>Modern provinces</td>
                <td>DataV GeoAtlas (Alibaba Cloud)</td>
                <td>Subject to DataV GeoAtlas terms</td>
              </tr>
              <tr>
                <td>Rivers, lakes, neighbouring countries</td>
                <td>Public-domain datasets</td>
                <td>Public domain</td>
              </tr>
              <tr>
                <td>Terrain hillshade</td>
                <td>Rendered from AWS Terrain Tiles (public-domain SRTM, GMTED2010, ETOPO1); published images are no finer than ~1 km/pixel</td>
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

        <h3 class="about-subhead">Prefecture-Level Boundaries (CHGIS)</h3>
        <p>This layer is not covered by GPL-3.0 and is shown here solely for non-commercial, educational use. Do not republish it from this repository; if you need prefecture boundaries, download CHGIS from its official distribution (Harvard Dataverse) under its own terms. Citation: <em>CHGIS, Version: 6. © Fairbank Center for Chinese Studies of Harvard University and the Center for Historical Geographical Studies at Fudan University, 2016.</em> Provenance details: <a href="https://github.com/DeanChensj/jiangshan-map/blob/main/data/atlas/README.md" target="_blank" rel="noopener noreferrer">data/atlas/README.md</a>.</p>

        <h3 class="about-subhead">Reusing, Forking &amp; Naming</h3>
        <ul class="about-prose-list">
          <li><strong>Attribution:</strong> When reusing GPL-3.0 layers, credit <strong>江山时序 Jiangshan Atlas</strong> with a link to <a href="https://github.com/DeanChensj/jiangshan-map" target="_blank" rel="noopener noreferrer">https://github.com/DeanChensj/jiangshan-map</a> and cite the upstream sources above. Screenshots showing the prefecture layer carry the CHGIS terms as well.</li>
          <li><strong>Forks &amp; mirrors:</strong> Please use GitHub's <strong>Fork</strong> button rather than copying files into an unrelated repo, keep a visible link back to the upstream GitHub repository, and state clearly that third-party deployments are derivatives or unofficial mirrors rather than the official site (<a href="${BASE_URL}/">${BASE_URL}/</a>).</li>
        </ul>
      </section>

      <section id="sec-contact" class="section-card">
        <h2>5. Feedback, Contributing &amp; Rights Holders</h2>
        <ul class="about-prose-list">
          <li><strong>Guestbook &amp; data errata:</strong> Report a wrong year, place, border, or source citation via the in-app "Guestbook &amp; Feedback" item in the top-right <code class="about-prose-code">...</code> menu on the <a href="${escHtml(mHref(''))}">Interactive Map</a>, open a <a href="https://github.com/DeanChensj/jiangshan-map/issues/new?template=data-error.yml" target="_blank" rel="noopener noreferrer">GitHub data correction issue</a>, or email <a href="mailto:deancsj@gmail.com">deancsj@gmail.com</a>.</li>
          <li><strong>Contributing:</strong> Read <a href="https://github.com/DeanChensj/jiangshan-map/blob/main/CONTRIBUTING.md" target="_blank" rel="noopener noreferrer">CONTRIBUTING.md</a> for repository conventions, historical geography guidelines, and CI validation checks.</li>
          <li><strong>Rights holders:</strong> If you hold rights in any material here and believe it is used improperly, please <a href="https://github.com/DeanChensj/jiangshan-map/issues" target="_blank" rel="noopener noreferrer">open an issue</a> or email <a href="mailto:deancsj@gmail.com">deancsj@gmail.com</a>; we will respond promptly and remove it if needed.</li>
          <li><strong>Making-of &amp; author:</strong> Read the <a href="https://deanchen.me/history/atlas/2026/10/25/jiangshan-map-story.html" target="_blank" rel="noopener noreferrer">making-of essay (ZH)</a> or visit <a href="https://deanchen.me/about/" target="_blank" rel="noopener noreferrer">deanchen.me/about</a>.</li>
        </ul>
      </section>`;

  return {
    filename: 'about-en.html',
    canonicalUrl: `${BASE_URL}/topics/about-en.html`,
    pageTitle: 'About Jiangshan Atlas · Interactive Guide, Controls & Data Notices',
    pageDesc:
      'User guide, keyboard and map controls, deep-link and iframe embedding reference, and CHGIS / GPL-3.0 data source notices for Jiangshan Historical Atlas.',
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
