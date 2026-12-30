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

function buildZhContent({ mapBase }) {
  const mHref = (q) => buildMapHref(q, { lang: 'zh', base: mapBase });
  const tocItems = [
    { id: 'sec-features', label: '一、玩法一览' },
    { id: 'sec-controls', label: '二、快捷操作' },
    { id: 'sec-sharing', label: '三、分享与嵌入' },
    { id: 'sec-disclaimer', label: '四、数据与声明' },
    { id: 'sec-contact', label: '五、勘误与联系' },
    { id: 'sec-support', label: '六、支持维护' },
  ];

  const cards = [
    {
      title: '1. 拉轴看疆域与政区演进',
      bodyHtml:
        '同屏对比战国、三国、南北朝与宋辽夏金元等政权分合，阶段变化时浮现上一期朱砂虚线残影。悬停或点击左下角图例可高亮政权并打开档案聚焦镜头，放大悬停可查州郡归属与今省对照。',
      links: [
        { href: mHref('year=1415&zoom=1.75&center=115.8,33.2&hover=%E5%BA%94%E5%A4%A9%E5%BA%9C'), label: '明永乐 · 应天府' },
        { href: mHref('year=1100'), label: '北宋 · 宋辽夏并立' },
      ],
    },
    {
      title: '2. 点地溯源：古今沿革与名关',
      bodyHtml:
        '单击任意古城、天下名关（函谷、潼关、剑门、玉门、山海等）或双击地图任意处，即可打开「点地溯源」卡片，纵览该地从郡县到现代省市的政区沿革、王朝建都徽章与定点史事；点卡片内事件可直接跳转回当年。',
      links: [
        { href: mHref('year=741&place=%E9%95%BF%E5%AE%89'), label: '盛唐 · 长安沿革' },
        { href: mHref('year=208&place=%E8%B5%A4%E5%A3%81'), label: '三国 · 赤壁考据' },
      ],
    },
    {
      title: '3. 点人溯事与多人同看',
      bodyHtml:
        '在搜索框输入帝王将相或文豪名僧（如张骞、诸葛亮、刘裕、玄奘、李白、苏轼、王阳明），跟随编号图钉与当朝版图重走生平行迹。空格分隔输入多位人物（如 <code class="about-prose-code">李白 杜甫 高适</code>）可合并时间轴，并点「同途」筛出交集站点。',
      links: [
        { href: mHref('person=sushi'), label: '苏轼宦海行迹' },
        { href: mHref('person=libai,dufu'), label: '李白 · 杜甫同看' },
      ],
    },
    {
      title: '4. 点事溯局：双阵营沙盘',
      bodyHtml:
        '收录秦灭六国、楚汉之争、安史之乱、靖康之变、靖难之役、太平天国、红军长征等重大历史事件始末沙盘。以朱、黛双色标示双方攻守路线，每推进一站即同步切换对应朝代疆域。',
      links: [
        { href: mHref('event=anshi'), label: '安史之乱沙盘' },
        { href: mHref('event=chuhan'), label: '楚汉之争沙盘' },
      ],
    },
    {
      title: '5. 舆图小试：古地名盲猜',
      bodyHtml:
        '从顶栏点击「舆图小试」（或搜「小试」）进入寻址挑战。地图会隐去所有城名标注，依据当朝掌故线索与山川水系直觉扎针定位，完成一局后依距离误差总分授予传统官阶。',
      links: [{ href: mHref('year=-121&quiz=locate'), label: '开启西汉小试' }],
    },
    {
      title: '6. 雅乐、讲解与静态图志',
      bodyHtml:
        '顶栏可开启公有领域古琴雅乐，底部播放栏支持倍速切换与浏览器语音讲解；「图层」菜单可叠加现代省界省名，或取消「重大事件」专看疆域变迁。偏好长文阅读可翻阅 <a href="index.html">专题图志</a>。',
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
        <p>「江山时序」（Jiangshan Historical Atlas）是一幅开源免费的中国历史交互地图时间轴，自公元前 403 年《资治通鉴》开篇「三家分晋」延展至现代。地图随年份同步呈现历代政权疆域、州郡政区、黄河改道与古海岸线，并汇集古城名关沿革、编年大事、历史人物行迹与双阵营事件沙盘。</p>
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
                <th>功能说明</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>${kbd('/')} 或 ${kbd('Cmd / Ctrl + K')}</td>
                <td>唤醒左上角搜索框，可检索古今城池、在位帝王与年号、天下名关、古战场大事、人物行迹（支持空格分隔多人同框）及「小试」。</td>
              </tr>
              <tr>
                <td>${kbd('←')} / ${kbd('→')} 或底部 <strong>‹ / ›</strong></td>
                <td>跳至上 / 下一历史阶段、编年大事或人物站点；按住 ${kbd('Shift + ← / →')} 可按 10 年步长进退。</td>
              </tr>
              <tr>
                <td>${kbd('Space')}（空格键）</td>
                <td>播放或暂停时间轴演进（行迹与沙盘模式下自动逐站巡礼），可配合底部播放栏倍速（0.5×–4×）与语音讲解。</td>
              </tr>
              <tr>
                <td>${kbd('F')} / ${kbd('T')}</td>
                <td>${kbd('F')} 一键收起或展开右侧史志、底部时间轴与左下角图例，进入纯净全图视野；${kbd('T')} 单独切换底部时间轴。</td>
              </tr>
              <tr>
                <td>${kbd('Esc')}</td>
                <td>一键关闭当前展开的「点地溯源」卡片、搜索列表、人物面板或自定义路线。</td>
              </tr>
              <tr>
                <td><strong>单击城池 / 双击地图</strong></td>
                <td>打开该坐标的「点地溯源」沿革卡片；点击卡片右上角展开按钮可平铺全部朝代沿革。</td>
              </tr>
              <tr>
                <td><strong>悬停 / 点击左下角图例</strong></td>
                <td>悬停政权色块高亮对应疆域；点击打开政权档案（存续年代、都城与简介）并将镜头聚焦至该政权。</td>
              </tr>
              <tr>
                <td><strong>时间轴缩放与复原</strong></td>
                <td>桌面端在时间轴上滚动滚轮缩放（按住 ${kbd('Shift')} 滚动可平移），触屏长按时间轴可放大精调；双击时间轴恢复全览。</td>
              </tr>
              <tr>
                <td><strong>图层 · 取消「重大事件」</strong></td>
                <td>在右上角「图层」菜单取消勾选后，步进与自动播放将仅停靠疆域版图发生变化的年份。</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section id="sec-sharing" class="section-card">
        <h2>三、分享深链、网页嵌入与开发者接入</h2>
        <p>地址栏会随你浏览的年份、政权、地点与人物实时更新，复制当前网址即可把指定历史瞬间分享给朋友。常用参数如下：</p>
        <div class="table-wrap">
          <table id="tbl-deeplinks" class="data-table">
            <thead>
              <tr>
                <th>参数</th>
                <th>用法与可点击示例</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code class="about-prose-code">?year=</code></td>
                <td>跳转至指定年份（负数为公元前，无公元 0 年）：<a href="${escHtml(mHref('year=-403'))}">前 403 年三家分晋</a> · <a href="${escHtml(mHref('year=648'))}">648 年盛唐安西四镇</a></td>
              </tr>
              <tr>
                <td><code class="about-prose-code">?year=&amp;place=</code></td>
                <td>单点落针或自动绘制诗词/行军路线（支持跨年逗号一一对应）：<a href="${escHtml(mHref('year=819&place=%E8%93%9D%E5%85%B3'))}">韩愈蓝关</a> · <a href="${escHtml(mHref('year=763&place=%E5%89%91%E5%A4%96,%E5%B7%B4%E5%B3%A1,%E5%B7%AB%E5%B3%A1,%E8%A5%84%E9%98%B3,%E6%B4%9B%E9%98%B3'))}">杜甫 763 归乡路</a> · <a href="${escHtml(mHref('year=1079,1080,1094,1097&place=%E6%B9%96%E5%B7%9E,%E9%BB%84%E5%B7%9E,%E6%83%A0%E5%B7%9E,%E5%84%8B%E5%B7%9E'))}">苏轼贬谪路</a></td>
              </tr>
              <tr>
                <td><code class="about-prose-code">?person=</code> / <code class="about-prose-code">?event=</code></td>
                <td>展阅人物行迹、多人同看或双阵营沙盘：<a href="${escHtml(mHref('person=zhangqian'))}">张骞出使西域</a> · <a href="${escHtml(mHref('event=qintongyi'))}">秦灭六国</a></td>
              </tr>
              <tr>
                <td><code class="about-prose-code">?lang=</code></td>
                <td>切换简繁中文与英文界面：<a href="${escHtml(buildMapHref('lang=zh-tw', { lang: 'zh', base: mapBase }))}">繁体中文版</a> · <a href="${escHtml(buildMapHref('', { lang: 'en', base: mapBase }))}">English Edition</a></td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3 class="about-subhead">网页嵌入（iframe）</h3>
        <p>在任意分享链接后追加 <code class="about-prose-code">&amp;embed=1</code> 即可嵌入博客、课程网站或 Notion：嵌入视图会自动隐藏导航与侧栏，并需先点一下地图才可缩放平移，以免卡住页面滚动。另可搭配 <code class="about-prose-code">from=</code> / <code class="about-prose-code">to=</code> 限定时间范围、<code class="about-prose-code">lock=1</code> 锁定单年或 <code class="about-prose-code">autoplay=1</code> 自动播放：</p>
        <pre class="about-code-block"><code>${escHtml(embedSnippet)}</code></pre>

        <h3 class="about-subhead">AI Agent、MCP 与 GeoJSON 导出</h3>
        <p>面向大模型与开发者，项目提供 <a href="${BASE_URL}/llms.txt" target="_blank" rel="noopener">llms.txt</a>、零依赖本地 MCP Server（<a href="https://github.com/DeanChensj/jiangshan-map/blob/main/scripts/mcp_server.js" target="_blank" rel="noopener noreferrer">scripts/mcp_server.js</a>）以及浏览器端 <code class="about-prose-code">window.atlasAPI</code> 与 WebMCP（<code class="about-prose-code">navigator.modelContext</code>）接口，无需模型手算经纬度即可按年份与地名调用地图。</p>
        <p>如需在其他地图引擎中使用矢量图层，可通过 <a href="https://github.com/DeanChensj/jiangshan-map/blob/main/scripts/export_geojson.js" target="_blank" rel="noopener noreferrer">scripts/export_geojson.js</a> 在本地导出标准 RFC 7946 GeoJSON（默认不包含受 CHGIS 条款限制的郡州府边界图层）。</p>
      </section>

      <section id="sec-disclaimer" class="section-card">
        <h2>四、数据来源、授权与声明</h2>
        <div class="about-notice-box">
          <p><strong>近似边界声明：</strong>地图中的历史疆域与政区边界为示意性近似，用于直观呈现各时期大致的管辖范围与自然山川分界，并非精确测绘成果，请勿作为权威边界依据引用。</p>
          <p><strong>学术参考说明：</strong>历代疆域与政区边界依据史籍整理并参照谭其骧主编《中国历史地图集》核对；本仓库不包含该图集的任何图像或原始数据。</p>
        </div>

        <div class="table-wrap">
          <table id="tbl-licenses" class="data-table is-wide-table">
            <thead>
              <tr>
                <th>图层 / 内容</th>
                <th>来源说明</th>
                <th>授权与限制</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>代码与工具脚本</td>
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
                <td>依据史籍手工绘制</td>
                <td>GPL-3.0</td>
              </tr>
              <tr>
                <td><strong>郡 / 州 / 府级边界（<code class="about-prose-code">prefecture</code>）</strong></td>
                <td>源自 <strong>CHGIS V6</strong> 与 <strong>Robert M. Hartwell China Historical GIS</strong>，简化至 0.01° 并经手工调整（含战国与秦的郡）</td>
                <td><strong>不适用 GPL-3.0。</strong>仅限本站非商业学术科普展示，禁止转载或再分发</td>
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

        <h3 class="about-subhead">郡 / 州 / 府级边界（CHGIS）说明</h3>
        <p>依据 CHGIS 条款，非商业用途默认已获授权；该图层不适用 GPL-3.0，仅保留于本站作非商业历史地理科普展示。本层边界的处理方式为：按朝代阶段自 <strong>CHGIS V6</strong> 与 <strong>Robert M. Hartwell China Historical GIS</strong> 提取几何并剥离原始属性，将坐标简化至 0.01° 精度，再对照史籍与地形手工修绘。请勿从本仓库截取或再分发；如需郡州府边界数据，请至 CHGIS 官方渠道（Harvard Dataverse）按其条款获取（本地导出脚本默认不含该图层，仅在本地学术用途加 <code class="about-prose-code">--with-prefectures</code> 时导出）。引用格式：<em>CHGIS, Version: 6. © Fairbank Center for Chinese Studies of Harvard University and the Center for Historical Geographical Studies at Fudan University, 2016.</em> CHGIS 不保证覆盖所有朝代或地区的完整性；本衍生数据的质量控制以及任何错漏均由江山时序项目自行负责，不代表 CHGIS。数据溯源细节见 <a href="https://github.com/DeanChensj/jiangshan-map/blob/main/data/atlas/README.md" target="_blank" rel="noopener noreferrer">data/atlas/README.md</a>。</p>

        <h3 class="about-subhead">转载、Fork 与镜像规范</h3>
        <ul class="about-prose-list">
          <li><strong>转载与署名：</strong>复用 GPL-3.0 图层或数据时，请注明「江山时序 Jiangshan Atlas」并附 <a href="https://github.com/DeanChensj/jiangshan-map" target="_blank" rel="noopener noreferrer">GitHub 仓库链接</a> 及上文所列原始来源；含郡州府边界图层的截图同样受 CHGIS 条款约束。</li>
          <li><strong>Fork 与衍生部署：</strong>欢迎基于开源代码二次开发或自行部署。请使用 GitHub <strong>Fork</strong> 创建仓库以便访客追溯上游，保留页面中的 GitHub 开源链接，并在网站及说明中注明为第三方部署或衍生项目。</li>
          <li><strong>官方站点：</strong>官方网站唯一地址为 <a href="${BASE_URL}/">${BASE_URL}/</a>，第三方部署请勿以官方站点身份出现（可标注「基于江山时序」或「江山时序非官方镜像」）。</li>
        </ul>
      </section>

      <section id="sec-contact" class="section-card">
        <h2>五、勘误、贡献与权利人联系</h2>
        <ul class="about-prose-list">
          <li><strong>留言与史料勘误：</strong>发现年份、地名沿革或史料出处有误，可在 <a href="${escHtml(mHref(''))}">交互舆图</a> 右上角「⋯」菜单点击「留言勘误」直接反馈，提交 <a href="https://github.com/DeanChensj/jiangshan-map/issues/new?template=data-error.yml" target="_blank" rel="noopener noreferrer">GitHub 纠错 Issue</a>（欢迎附上出处），或发邮件至 <a href="mailto:deancsj@gmail.com">deancsj@gmail.com</a>。</li>
          <li><strong>参与项目共建：</strong>查阅 <a href="https://github.com/DeanChensj/jiangshan-map/blob/main/CONTRIBUTING_ZH.md" target="_blank" rel="noopener noreferrer">中文贡献指南（CONTRIBUTING_ZH.md）</a> 了解数据规范与校验流程。</li>
          <li><strong>权利人联系：</strong>如果您是本仓库中某项内容的权利人且认为使用不当，请提 <a href="https://github.com/DeanChensj/jiangshan-map/issues" target="_blank" rel="noopener noreferrer">GitHub Issue</a> 或致信 <a href="mailto:deancsj@gmail.com">deancsj@gmail.com</a>，我们将及时回复并按需处理或移除。</li>
          <li><strong>创作手记：</strong>欢迎阅读 <a href="https://deanchen.me/history/atlas/2026/10/25/jiangshan-map-story.html" target="_blank" rel="noopener noreferrer">《从历史课本里的插图，到 GitHub 1k star：「江山时序」背后的故事》</a> 与 <a href="https://deanchen.me/about/" target="_blank" rel="noopener noreferrer">作者主页</a>。</li>
        </ul>
      </section>

      <section id="sec-support" class="section-card">
        <h2>六、支持与维护</h2>
        <p>「江山时序」永久免费、无广告、非商业开源，由作者利用业余时间持续维护与校勘。如果这幅历史地图对你的学习、教学或阅读有所帮助，欢迎随缘请喝杯茶，用于分担域名与服务器开销及支持长期更新（纯属自愿，无任何付费权益、会员墙或数据回报）。</p>
        <div class="about-feature-links about-support-links">
          <a href="https://deanchen.me/support/" target="_blank" rel="noopener" data-track="topic-support-page">前往作者支持页</a>
          <a href="https://ko-fi.com/deanchensj" target="_blank" rel="noopener noreferrer" data-track="topic-support-kofi">通过 Ko-fi 支持</a>
        </div>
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

function buildEnContent({ mapBase }) {
  const mHref = (q) => buildMapHref(q, { lang: 'en', base: mapBase });
  const tocItems = [
    { id: 'sec-features', label: '1. Features' },
    { id: 'sec-controls', label: '2. Controls' },
    { id: 'sec-sharing', label: '3. Share & Embed' },
    { id: 'sec-disclaimer', label: '4. Data & Notices' },
    { id: 'sec-contact', label: '5. Contact' },
    { id: 'sec-support', label: '6. Support' },
  ];

  const cards = [
    {
      title: '1. Territories & Borders',
      bodyHtml:
        'Compare rival polities side by side—from the Warring States and Three Kingdoms to Song, Liao, Xia, Jin, and Mongol realms—with dashed vermilion overlays showing the prior phase. Hover or click any legend swatch to inspect a polity dossier, and zoom in to compare historical prefectures against modern provinces.',
      links: [
        { href: mHref('year=1415&zoom=1.75&center=115.8,33.2'), label: '1415 Ming Provinces' },
        { href: mHref('year=1100'), label: '1100 Northern Song & Liao' },
      ],
    },
    {
      title: '2. Place Genealogy & Passes',
      bodyHtml:
        'Click any ancient city, strategic mountain or river pass (Hangu, Tongguan, Jianmen, Yumen, Shanhai, and more), or double-click anywhere on the map to trace historical divisions, capital badges, and dated site events. Click any event in the card to jump directly to that year.',
      links: [
        { href: mHref('year=741&place=%E9%95%BF%E5%AE%89'), label: "741 Chang'an Genealogy" },
        { href: mHref('year=208&place=%E8%B5%A4%E5%A3%81'), label: '208 Red Cliffs' },
      ],
    },
    {
      title: '3. Person Chronicles & Comparisons',
      bodyHtml:
        'Search rulers, generals, poets, and travelers—such as Zhang Qian, Zhuge Liang, Liu Yu, Xuanzang, Li Bai, Su Shi, and Wang Yangming—to trace numbered stops synced with changing borders. Enter space-separated names (e.g. <code class="about-prose-code">Li Bai Du Fu</code>) to merge timelines and filter shared sites.',
      links: [
        { href: mHref('person=sushi'), label: "Su Shi's Exile" },
        { href: mHref('person=libai,dufu'), label: 'Li Bai & Du Fu' },
      ],
    },
    {
      title: '4. Two-Camp Event Sandtables',
      bodyHtml:
        "Follow major turning points—including Qin's Unification, the Chu-Han Contention, the An Lushan Rebellion, the Jingkang Catastrophe, the Jingnan Campaign, Taiping, and the Long March—with two-color opposing routes and synchronized border shifts.",
      links: [
        { href: mHref('event=anshi'), label: 'An Lushan Rebellion' },
        { href: mHref('event=chuhan'), label: 'Chu-Han Contention' },
      ],
    },
    {
      title: '5. Ancient Place-Name Quiz',
      bodyHtml:
        'Click Quiz in the top toolbar to hide all city labels and locate historical places using era clues, rivers, and terrain alone. At the end of a round, receive a classical official rank based on concentric distance accuracy.',
      links: [{ href: mHref('year=-121&quiz=locate'), label: 'Start Western Han Quiz' }],
    },
    {
      title: '6. Audio, Layers & Monographs',
      bodyHtml:
        'Toggle public-domain guqin music in the top bar or browser speech narration and speed controls in the bottom playback bar. Use the Layers menu to overlay modern provinces or hide events so stepping stops only at border changes, or read the static monographs.',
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
        <p><strong>Jiangshan Atlas</strong> (Chronicles of the Realm / 江山时序) is a free, open-source interactive historical atlas of China spanning 403 BCE to the present. As you scrub through time, historical territories, administrative divisions, Yellow River courses, and paleo-coastlines shift alongside ancient cities, strategic passes, dated milestones, and figure journeys.</p>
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
                <td>Open global search for ancient and modern cities, emperors, reign titles, passes, events, figure journeys (space-separated for multi-person view), and the quiz.</td>
              </tr>
              <tr>
                <td>${kbd('←')} / ${kbd('→')} or bottom <strong>‹ / ›</strong></td>
                <td>Step to the previous or next phase, milestone, or journey stop; hold ${kbd('Shift + ← / →')} to jump 10 years at a time.</td>
              </tr>
              <tr>
                <td>${kbd('Space')}</td>
                <td>Play or pause timeline evolution (or auto-step figure/event tours), paired with playback speed (0.5×–4×) and speech narration in the bottom bar.</td>
              </tr>
              <tr>
                <td>${kbd('F')} / ${kbd('T')}</td>
                <td>Press ${kbd('F')} to collapse or restore the chronicle sidebar, bottom timeline, and legend together for a clean full-map view; press ${kbd('T')} to toggle the bottom timeline alone.</td>
              </tr>
              <tr>
                <td>${kbd('Esc')}</td>
                <td>Close open genealogy cards, search lists, figure panels, or custom route overlays.</td>
              </tr>
              <tr>
                <td><strong>Click city / Double-click map</strong></td>
                <td>Open the Place Genealogy card for that coordinate; use the expand button in the card's top-right header for a full multi-era table.</td>
              </tr>
              <tr>
                <td><strong>Hover / Click legend swatch</strong></td>
                <td>Hover to highlight a polity on the map; click to open its polity dossier and zoom the camera to its domain.</td>
              </tr>
              <tr>
                <td><strong>Timeline zoom &amp; reset</strong></td>
                <td>Scroll the mouse wheel on the timeline to zoom (hold ${kbd('Shift')} while scrolling to pan), or long-press on touchscreens to zoom in; double-click the timeline to reset.</td>
              </tr>
              <tr>
                <td><strong>Layers · Uncheck Events</strong></td>
                <td>Hides milestone markers so stepping and autoplay pause only at years where territorial borders change.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section id="sec-sharing" class="section-card">
        <h2>3. Share &amp; Embed</h2>
        <p>The URL bar updates continuously as you explore, so copying it shares the exact year, polity, place card, or figure stop. Common query parameters:</p>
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
                <td>Jump to any year (negative for BCE, no year 0): <a href="${escHtml(mHref('year=-403'))}">403 BCE Partition of Jin</a> · <a href="${escHtml(mHref('year=648'))}">648 CE Tang Western Regions</a></td>
              </tr>
              <tr>
                <td><code class="about-prose-code">?year=&amp;place=</code></td>
                <td>Pin a site or auto-draw a multi-stop route (comma-separated years pair 1-to-1): <a href="${escHtml(mHref('year=819&place=%E8%93%9D%E5%85%B3'))}">Han Yu at Languan</a> · <a href="${escHtml(mHref('year=763&place=%E5%89%91%E5%A4%96,%E5%B7%B4%E5%B3%A1,%E5%B7%AB%E5%B3%A1,%E8%A5%84%E9%98%B3,%E6%B4%9B%E9%98%B3'))}">Du Fu 763 Route</a> · <a href="${escHtml(mHref('year=1079,1080,1094,1097&place=%E6%B9%96%E5%B7%9E,%E9%BB%84%E5%B7%9E,%E6%83%A0%E5%B7%9E,%E5%84%8B%E5%B7%9E'))}">Su Shi Exile</a></td>
              </tr>
              <tr>
                <td><code class="about-prose-code">?person=</code> / <code class="about-prose-code">?event=</code></td>
                <td>Open figure timelines, comparisons, or two-camp sandtables: <a href="${escHtml(mHref('person=zhangqian'))}">Zhang Qian</a> · <a href="${escHtml(mHref('event=qintongyi'))}">Qin Unification</a></td>
              </tr>
              <tr>
                <td><code class="about-prose-code">?lang=</code></td>
                <td>Switch UI language: <a href="${escHtml(buildMapHref('', { lang: 'zh', base: mapBase }))}">Simplified Chinese</a> · <a href="${escHtml(buildMapHref('lang=zh-tw', { lang: 'zh', base: mapBase }))}">Traditional Chinese</a></td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3 class="about-subhead">Iframe Embeds</h3>
        <p>Append <code class="about-prose-code">&amp;embed=1</code> to any deep link to embed the map cleanly in blogs, syllabi, or Notion: navigation and sidebars are hidden, and readers click once before panning or zooming so page scrolling is never hijacked. Optional flags: <code class="about-prose-code">from=</code> / <code class="about-prose-code">to=</code> to scope the timeline, <code class="about-prose-code">lock=1</code> to freeze on one year, and <code class="about-prose-code">autoplay=1</code>.</p>
        <pre class="about-code-block"><code>${escHtml(embedSnippet)}</code></pre>

        <h3 class="about-subhead">AI Agents, MCP &amp; GeoJSON Export</h3>
        <p>For developers and AI tools, the repository includes <a href="${BASE_URL}/llms.txt" target="_blank" rel="noopener">llms.txt</a>, a zero-dependency stdio MCP server (<a href="https://github.com/DeanChensj/jiangshan-map/blob/main/scripts/mcp_server.js" target="_blank" rel="noopener noreferrer">scripts/mcp_server.js</a>), and browser <code class="about-prose-code">window.atlasAPI</code> / WebMCP (<code class="about-prose-code">navigator.modelContext</code>) endpoints so agents can resolve historical places by year and name without guessing coordinates.</p>
        <p>To use the vector layers in Leaflet, MapLibre, or QGIS, export standard RFC 7946 GeoJSON locally with <a href="https://github.com/DeanChensj/jiangshan-map/blob/main/scripts/export_geojson.js" target="_blank" rel="noopener noreferrer">scripts/export_geojson.js</a> (CHGIS prefecture boundaries are excluded by default).</p>
      </section>

      <section id="sec-disclaimer" class="section-card">
        <h2>4. Data Sources &amp; Notices</h2>
        <div class="about-notice-box">
          <p><strong>Approximate boundaries:</strong> Historical territories and administrative divisions are schematic approximations of broad jurisdictions, not surveyed borders. Do not cite them as precise or authoritative.</p>
          <p><strong>Scholarly reference:</strong> Borders are compiled from historical texts and checked against Tan Qixiang's <em>The Historical Atlas of China</em> (《中国历史地图集》); no images or data from that atlas are included.</p>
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
                <td>This project (app, build scripts, CLI, MCP server)</td>
                <td>GPL-3.0</td>
              </tr>
              <tr>
                <td>Polity outlines (<code class="about-prose-code">polity</code>)</td>
                <td>Started from <a href="https://github.com/aourednik/historical-basemaps" target="_blank" rel="noopener noreferrer">aourednik/historical-basemaps</a> (GPL-3.0), redrawn from historical texts</td>
                <td>GPL-3.0</td>
              </tr>
              <tr>
                <td>First-level divisions (<code class="about-prose-code">region</code>)</td>
                <td>Hand-drawn from historical texts</td>
                <td>GPL-3.0</td>
              </tr>
              <tr>
                <td><strong>Prefectures (<code class="about-prose-code">prefecture</code>)</strong></td>
                <td>Derived from <strong>CHGIS V6</strong> &amp; <strong>Robert M. Hartwell China Historical GIS</strong> (0.01° simplified, edited)</td>
                <td><strong>Not GPL-3.0.</strong> Non-commercial academic display on this site only; do not redistribute</td>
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
                <td>AWS Terrain Tiles (SRTM, GMTED2010, ETOPO1); published images are &le; ~1 km/pixel</td>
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
        <p>Non-commercial use of CHGIS data is authorized by default under CHGIS terms; this layer is excluded from GPL-3.0 and retained here strictly for non-commercial educational display. These boundaries were derived from <strong>CHGIS V6</strong> and the <strong>Robert M. Hartwell China Historical GIS</strong> by extracting period geometries with original attributes removed, simplifying coordinates to 0.01° precision, and hand-adjusting borders against historical texts and terrain. Please do not republish this layer from this repository; obtain CHGIS directly from Harvard Dataverse under its terms (local GeoJSON exports omit it unless <code class="about-prose-code">--with-prefectures</code> is passed for private academic use). Citation: <em>CHGIS, Version: 6. © Fairbank Center for Chinese Studies of Harvard University and the Center for Historical Geographical Studies at Fudan University, 2016.</em> CHGIS does not guarantee completeness for every period or region; quality control and any errors or omissions in these derived boundaries are the responsibility of Jiangshan Atlas, not CHGIS. Provenance: <a href="https://github.com/DeanChensj/jiangshan-map/blob/main/data/atlas/README.md" target="_blank" rel="noopener noreferrer">data/atlas/README.md</a>.</p>

        <h3 class="about-subhead">Reuse, Forks &amp; Naming</h3>
        <ul class="about-prose-list">
          <li><strong>Attribution:</strong> When reusing GPL-3.0 layers, credit <strong>江山时序 Jiangshan Atlas</strong> with a link to <a href="https://github.com/DeanChensj/jiangshan-map" target="_blank" rel="noopener noreferrer">GitHub</a> and cite the upstream sources above. Screenshots showing the prefecture layer remain subject to CHGIS terms.</li>
          <li><strong>Forks &amp; mirrors:</strong> Please use GitHub's <strong>Fork</strong> button rather than copying files into a separate repository, and keep a visible link back to the upstream project.</li>
          <li><strong>Official site:</strong> The official site is <a href="${BASE_URL}/">${BASE_URL}/</a>. Third-party deployments should label themselves as derivatives or unofficial mirrors.</li>
        </ul>
      </section>

      <section id="sec-contact" class="section-card">
        <h2>5. Feedback &amp; Contact</h2>
        <ul class="about-prose-list">
          <li><strong>Errata &amp; notes:</strong> Report a wrong year, place, or citation via "Guestbook &amp; Errata" in the <a href="${escHtml(mHref(''))}">Interactive Map</a> <code class="about-prose-code">...</code> menu, open a <a href="https://github.com/DeanChensj/jiangshan-map/issues/new?template=data-error.yml" target="_blank" rel="noopener noreferrer">GitHub data correction issue</a>, or email <a href="mailto:deancsj@gmail.com">deancsj@gmail.com</a>.</li>
          <li><strong>Contributing:</strong> See <a href="https://github.com/DeanChensj/jiangshan-map/blob/main/CONTRIBUTING.md" target="_blank" rel="noopener noreferrer">CONTRIBUTING.md</a> for data conventions and CI checks.</li>
          <li><strong>Rights holders:</strong> If you hold rights in any material here and believe it is used improperly, please <a href="https://github.com/DeanChensj/jiangshan-map/issues" target="_blank" rel="noopener noreferrer">open an issue</a> or email <a href="mailto:deancsj@gmail.com">deancsj@gmail.com</a> for prompt review or removal.</li>
          <li><strong>Story &amp; author:</strong> <a href="https://deanchen.me/history/atlas/2026/10/25/jiangshan-map-story.html" target="_blank" rel="noopener noreferrer">Making-of essay (ZH)</a> · <a href="https://deanchen.me/about/" target="_blank" rel="noopener noreferrer">deanchen.me/about</a>.</li>
        </ul>
      </section>

      <section id="sec-support" class="section-card">
        <h2>6. Support &amp; Maintenance</h2>
        <p>Jiangshan Atlas is free, ad-free, open-source, and non-commercial, maintained in the author's spare time. If this atlas helps with your reading, teaching, or research, you can voluntarily buy the author a cup of tea to help cover domain, hosting, and ongoing maintenance costs (entirely optional; no perks, paywalls, or paid data).</p>
        <div class="about-feature-links about-support-links">
          <a href="https://ko-fi.com/deanchensj" target="_blank" rel="noopener noreferrer" data-track="topic-support-kofi">Support on Ko-fi</a>
          <a href="https://deanchen.me/support/" target="_blank" rel="noopener" data-track="topic-support-page">Author's Support Page</a>
        </div>
      </section>`;

  return {
    filename: 'about-en.html',
    canonicalUrl: `${BASE_URL}/topics/about-en.html`,
    pageTitle: 'About Jiangshan Atlas · Guide, Controls & Data Notices',
    pageDesc:
      'User guide, keyboard and timeline controls, deep-link and iframe reference, and CHGIS / GPL-3.0 data notices for Jiangshan Historical Atlas.',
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
  assetHashes,
  lang = 'zh',
  mapBase = '../',
}) {
  const content = lang === 'en' ? buildEnContent({ mapBase }) : buildZhContent({ mapBase });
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
