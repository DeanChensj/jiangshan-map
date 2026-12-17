<div align="center">

# 江山时序 · Chronicles of the Realm

<p>
  <a href="README.md">English</a> · <strong>简体中文</strong> · <a href="README_ZH_HANT.md">繁體中文</a> · <a href="README_JA.md">日本語</a>
</p>

<p><strong>一幅可以拖动时间、点城读史、追随古人足迹的中国历史交互舆图（公元前 403 年三家分晋 — 今）</strong></p>

<p><a href="https://deanchen.me/jiangshan-map/"><strong>立即在线把玩 → deanchen.me/jiangshan-map</strong></a></p>

<p>
  <a href="https://www.star-history.com/DeanChensj/jiangshan-map">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/badge?repo=DeanChensj/jiangshan-map&type=trending&theme=dark" />
      <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/badge?repo=DeanChensj/jiangshan-map&type=trending" />
      <img alt="GitHub Trending 每日项目第 1 名" src="https://api.star-history.com/badge?repo=DeanChensj/jiangshan-map&type=trending" height="44" />
    </picture>
  </a>
</p>

<p>
  <a href="https://deanchen.me/jiangshan-map/">
    <img src="assets/hero_demo_zh.webp" alt="江山时序 15 秒实机演示：秦扫六合、两千年疆域流转、长安十八朝沿革与苏东坡贬谪行迹" width="100%" />
  </a>
</p>

</div>

---

## 这幅地图好玩在哪里？

读史书、背古诗词时，你是否也常有这样的困惑：
- *「六朝古都建康、苏东坡被贬的黄州、韩愈勒马的秦岭蓝关、岳飞北伐的朱仙镇，放在今天的地图上到底在哪儿？」*
- *「长安在两千年里换过多少个名字？这片土地上先后发生过多少场改写国运的大事？」*
- *「从《资治通鉴》开篇的三家分晋（前 403 年）、秦扫六合、汉通河西、盛唐安西四镇与元代宣政院辖藏，到晚清收复伊犁，再到近现代版图从『秋海棠』变为『雄鸡』，疆域是怎么一步步演变的？」*

**「江山时序」** 把公元前 403 年至今 **两千四百余年**、**18 个历史时期**、**200+ 幅多阶段疆域与州郡政区快照**、**历代古城**、**天下名关**、**诗词名胜与古战场**、**编年大事**及**帝王年号纪年**装进了一张宣纸设色古舆图里。不必翻检厚重图册，只需拖动滑块、点点城池，就能在时空之间自由穿梭。

*作者自述：[从历史课本里的插图，到 GitHub 1k star：「江山时序」背后的故事](https://deanchen.me/history/atlas/2026/10/25/jiangshan-map-story.html)*

---

## 核心玩法

### 1. 拉动时间轴：天下分合、在位帝王与虚线残影

- **同屏多政权对峙**：战国七雄与周越巴蜀、汉末三国群雄、南北朝、五代十国、宋辽夏金蒙皆以高对比宣纸设色同屏呈现。鼠标悬停左下角图例高亮疆域，点击即可打开政权档案（存续年代、都城变迁与简介）并聚焦镜头。
- **「虚线残影」对比历代盈亏**：点击任意编年事件或阶段圆点切换版图时，上一阶段的朱砂虚线残影即刻浮现，开疆失地一目了然——从前 316 年秦灭巴蜀、648 年唐置安西四镇与王玄策破中天竺、1288 年元设宣政院直辖西藏，到明清鼎革、1881 年收复伊犁，以及 1945 年台湾光复与 1946 年版图由 **『秋海棠』变为『雄鸡』**。
- **当朝帝王年号与大事出处**：时间轴上方气泡实时显示在位君主与年号（如 `西汉武帝·天汉元年`、`唐太宗·贞观四年`、`清康熙三十九年`）；选中编年大事时，下方同步注明所据史籍卷次（如 `据《后汉书》卷 88`，仅中文界面）。
- **历代州府悬停 & 古今省界对照**：一级政区采用拓扑去重与宣纸衬底双重描边（Parchment Casing）；放大地图悬停任意州郡（如明代「应天府」、三国「荆州」）即可查政区归属与今省对照。右上角 **「图层」** 菜单默认开启「现代省界」，还可叠加「现代省名」。
- **水系古泽、千年工程与古海岸线**：黄河改道、云梦泽与罗布泊（蒲昌海）消长、历代长城、大运河、丝绸之路、郑和航线，以及渤海湾、苏北、长江口、珠三角古海岸线均随年代同步演进。
- **时间轴缩放、只看版图与语音讲解**：拖动时间轴两端手柄可放大特定短朝代（双击恢复全览）；在「图层」里关掉「重大事件」，步进与播放只停在疆域变化年份。打开播放旁讲解开关，可用浏览器语音朗读纪年、年号与人物站点。

> [点击直达：大明永乐十三年（1415 年）· 两京十三布政使司与「应天府」府境探查 →](https://deanchen.me/jiangshan-map/?year=1415&zoom=1.75&center=115.8,33.2&hover=%E5%BA%94%E5%A4%A9%E5%BA%9C)

![明永乐十三年（1415 年）· 应天府政区悬停预览](assets/preview_1415_ming_yingtian.webp)

### 2. 点地溯源：读一座城或名关的两千四百年

在地图上**单击任意古城、名关**（或双击地图任意位置），即可展开 **「点地溯源」** 卡片：
- **名城题记与十八时期沿革**：顶部展示该城专属名城判词与千年小传，下方沿革表贯通战国秦郡、汉刺史部、唐道、宋路、元明清行省府州直至现代省市，标注 `王朝都城` 徽章与治所掌故。
- **定点地标大事**：每个朝代行下方内嵌当年此地发生的重大事件（如咸阳「商鞅变法」、樊城「关羽水淹七军」、长安「玄武门之变」、临安「风波亭岳飞蒙难」）。点击右上角 **「史事纪要」** 胶囊可筛出有大事的朝代，点击任意事件直达当年版图。
- **天下名关与诗词名胜**：以专属汉阙图标标出函谷关、潼关、剑门关、雁门关、玉门关、阳关、山海关等雄关（附扼守形势），并收录赤壁、垓下、五丈原、兰亭、岳阳楼、滕王阁、蓝关、楼兰、蒲昌海、热海等地标，支持直接检索落针。

> [点击直达：盛唐开元二十九年（741 年）· 点开长安看千年风云 →](https://deanchen.me/jiangshan-map/?year=741&place=长安)

![盛唐 741 年 · 长安点地溯源与史事纪要](assets/preview_741_tang_trace.webp)

### 3. 点人溯事、多人同看与事件始末沙盘

点开左上角 **万能搜索框**（内置「事件始末 + 人物」双条可轮换示例与 `长安 / 函谷关 / 贞观 / 建康` 快捷检索词），即可用三种方式追随时空轨迹：
- **点人溯事 · 精修行迹与国器流转**：涵盖**张骞**、**霍去病**、**诸葛亮**、**刘裕**、**玄奘**、**李白**、**杜甫**、**苏轼**、**王阳明**、**徐霞客**共 **10 条精修行迹**，以及**传国玉玺**、**《清明上河图》** **2 条国器流转**，亦可直接搜 `曹操`、`司马迁`、`岳飞`、`郑和` 等历代人物。
- **多人同看**：在搜索框一次输入两三个人物（如 `李白 杜甫 高适`、`曹操 刘备 孙权`），不同颜色轨迹合并到同一时间轴，「同世交集」标尺标出并世年份，同年同地相逢自动连线，点击 `同途 N` 仅看交集站点。
- **点事溯局（双阵营事件沙盘）**：**8 场重大战役与历史转折**可逐站推演——包括*秦灭六国*、*楚汉之争*、*赤壁之战*、*安史之乱*、*靖康之变*、*靖难之役*、*太平天国*与*红军长征*。朱黛两色区分对阵双方，各路攻守箭头与王朝版图随站推进。

切换上一站 / 下一站（`‹ / ›`、方向键或空格键自动播放）时，**年份、君主年号与疆域版图同步流转**，单段朱砂飞白弧线高亮当前行程，并附原典史料与诗文原句。

> [点击直达：展阅苏东坡宦海贬谪生平与行迹（1037 — 1101 年）→](https://deanchen.me/jiangshan-map/?person=sushi)

![点人溯事 · 苏轼生平与宦海行迹](assets/preview_journey_sushi.webp)

### 4. 舆图小试：古地名寻址 & 看图断代

点击顶部工具栏 **「舆图小试」** 下拉菜单（或在搜索框搜 `小试` / `寻址` 开启 **「舆图寻址 · 古地名小试」**），体验两套 5 题制历史地理挑战：
- **舆图寻址（`?quiz=locate`）**：地图隐去全部城池标注，5 道题梯度递进。依据**当朝掌故与史事线索**在盲图上落针，点 **`确认 ↵`** 揭晓同心圆距离得分，获授 **「太史令 · 舆图大家」「职方郎中」「州郡从事」** 等封号并生成分享战绩海报。
- **看图断代（`?quiz=era`）**：盲图隐去所有政权名称，仅凭疆域轮廓、水系与都城推断当前所处朝代与年份。拖动精度年份尺锁定答案（可选 `-5` 分史事锦囊），5 题结束后获授 **「翰林学士」「翰林编修」** 等封号并导出战绩海报。

> 点击直达：[舆图寻址挑战（西汉前 100 年）→](https://deanchen.me/jiangshan-map/?year=-100&quiz=locate) · [看图断代挑战 →](https://deanchen.me/jiangshan-map/?quiz=era)

![西汉前 100 年 · 舆图寻址挑战模式预览](assets/preview_quiz_challenge.webp)

### 5. 延伸阅读：历史专题图志

想安静读史而不是拖地图？[**历史专题图志**](https://deanchen.me/jiangshan-map/topics/) 将地图内容整理为可阅读、检索与分享的静态专题页，涵盖重大事件始末、诗词路线与著名战役、十八时期疆域政区变迁、人物生平与名城关隘沿革——页面内的年份、地点与人物均可一键跳回舆图对应画面。

---

## 快捷键、直达链接与网页嵌入

### 快捷键一览

| 操作 / 按键 | 作用 |
| :--- | :--- |
| **`/`** 或 **`Cmd/Ctrl + K`** | 唤醒左上角**万能搜索框**：支持搜**历史人物**（`秦始皇`/`张骞`/`苏轼`）、**古今城池**（`咸阳`/`长安`/`洛邑`/`东京汴梁`）、**在位帝王**（`汉武帝`/`刘彻`/`李世民`/`朱元璋`）、**帝王年号**（`元狩二年`/`贞观`/`永乐`）、**诗词名胜与古战场**（`赤壁`/`五丈原`/`蓝关`/`兰亭`）、**天下名关**（`函谷关`/`剑门关`/`玉门关`）、**历史大事**（`长平之战`/`水淹七军`/`玄武门之变`）或**舆图小试** |
| **`←` / `→`** 或 **`‹ / ›`** | 跳往上 / 下一关键历史阶段、事件节点或行迹站点（按住 `Shift + ← / →` 进退 `10` 年） |
| **`Space`（空格键）** | 自动播放 / 暂停历史演进（行迹模式下自动巡礼） |
| **`Esc`** | 关闭弹窗卡片、清除搜索高亮或退出自定义多站路线 |
| **`单击古城` / `双击地图`** | 打开该地 18 时期「点地溯源 + 史事纪要」卡片 |
| **`悬停 / 点击图例色块`** | 悬停单独高亮该政权疆域；点击打开政权档案并缩放聚焦 |

### 一键直达链接（适合分享给朋友）

在网址后追加参数，即可把任意历史瞬间、战役、古城沿革或行迹分享给朋友：
- **看某一年或疆域变迁**：[`?year=-403`](https://deanchen.me/jiangshan-map/?year=-403)（三家分晋） / [`?year=-121`](https://deanchen.me/jiangshan-map/?year=-121)（霍去病开河西） / [`?year=648`](https://deanchen.me/jiangshan-map/?year=648)（安西四镇） / [`?year=1288`](https://deanchen.me/jiangshan-map/?year=1288)（元宣政院辖藏） / [`?year=1881`](https://deanchen.me/jiangshan-map/?year=1881)（收复伊犁） / [`?year=1945`](https://deanchen.me/jiangshan-map/?year=1945)（台湾光复）
- **看某场大战**：[`?year=-260&place=长平`](https://deanchen.me/jiangshan-map/?year=-260&place=长平)（长平之战） / [`?year=208&place=赤壁`](https://deanchen.me/jiangshan-map/?year=208&place=赤壁)（赤壁之战） / [`?year=383&place=淝水`](https://deanchen.me/jiangshan-map/?year=383&place=淝水)（淝水之战）
- **查古城或名胜沿革**：[`?year=741&place=长安`](https://deanchen.me/jiangshan-map/?year=741&place=长安)（长安/西安） / [`?year=1415&place=应天府`](https://deanchen.me/jiangshan-map/?year=1415&place=应天府)（建康/应天/南京） / [`?year=819&place=蓝关`](https://deanchen.me/jiangshan-map/?year=819&place=蓝关)（韩愈蓝关）
- **画自定义诗词 / 行军路线**：[`?year=763&place=剑外,巴峡,巫峡,襄阳,洛阳`](https://deanchen.me/jiangshan-map/?year=763&place=剑外,巴峡,巫峡,襄阳,洛阳)（杜甫归乡路） / [`?year=1079,1080,1094,1097&place=湖州,黄州,惠州,儋州`](https://deanchen.me/jiangshan-map/?year=1079,1080,1094,1097&place=湖州,黄州,惠州,儋州)（苏轼贬谪路）
- **展阅人物生平行迹**：[`?person=zhangqian`](https://deanchen.me/jiangshan-map/?person=zhangqian)（张骞） / [`?person=zhugeliang`](https://deanchen.me/jiangshan-map/?person=zhugeliang)（诸葛亮） / [`?person=liuyu`](https://deanchen.me/jiangshan-map/?person=liuyu)（刘裕） / [`?person=xuanzang`](https://deanchen.me/jiangshan-map/?person=xuanzang)（玄奘） / [`?person=libai`](https://deanchen.me/jiangshan-map/?person=libai)（李白） / [`?person=sushi`](https://deanchen.me/jiangshan-map/?person=sushi)（苏轼） / [`?person=wangyangming`](https://deanchen.me/jiangshan-map/?person=wangyangming)（王阳明）
- **多人同看与事件沙盘**：[`?person=libai,dufu`](https://deanchen.me/jiangshan-map/?person=libai,dufu) / [`?person=caocao,liubei,sunquan`](https://deanchen.me/jiangshan-map/?person=caocao,liubei,sunquan) / [`?event=qintongyi`](https://deanchen.me/jiangshan-map/?event=qintongyi)（秦灭六国） / [`?event=chuhan`](https://deanchen.me/jiangshan-map/?event=chuhan)（楚汉之争） / [`?event=chibi`](https://deanchen.me/jiangshan-map/?event=chibi)（赤壁之战） / [`?event=anshi`](https://deanchen.me/jiangshan-map/?event=anshi)（安史之乱） / [`?event=jingkang`](https://deanchen.me/jiangshan-map/?event=jingkang)（靖康之变） / [`?event=changzheng`](https://deanchen.me/jiangshan-map/?event=changzheng)（红军长征）
- **开启小试与切换语言**：[`?year=-100&quiz=locate`](https://deanchen.me/jiangshan-map/?year=-100&quiz=locate)（舆图寻址） · [`?quiz=era`](https://deanchen.me/jiangshan-map/?quiz=era)（看图断代） · [`?lang=zh-tw`](https://deanchen.me/jiangshan-map/?lang=zh-tw)（繁体） · [`?lang=en`](https://deanchen.me/jiangshan-map/?lang=en)（英文）

### 嵌入到你的网页

将任意地图画面加上 `&embed=1` 放进 `<iframe>`，即可嵌入博客、Notion 或课程页面：

```html
<iframe
  src="https://deanchen.me/jiangshan-map/?embed=1&year=1104&trace=101.778,36.617&from=1072&to=1126"
  width="100%" height="480" loading="lazy" style="border:0"
  title="江山时序 · 公元 1104 年 北宋"></iframe>
```

嵌入模式会隐藏站点导航与侧栏，只保留地图、精简时间轴、标题牌、「在江山时序中打开 ↗」及「历史疆域为示意性近似」提示；读者点击后才会激活平移缩放，避免文章滚动被地图卡住。

| 参数 | 作用 |
| :--- | :--- |
| `embed=1` | 开启嵌入模式（必填） |
| `year`、`polity`、`place`、`person`、`event`、`stop`、`trace`、`lang` | 与上方分享链接相同 |
| `from=1072&to=1126` | 限定时间轴起止年份并放大至该区间 |
| `lock=1` | 固定在 `year` 指定年份并隐藏时间轴 |
| `autoplay=1` | 自动逐站播放 `person` 轨迹或时间轴 |

*（微信公众号、知乎、小红书不支持 iframe 嵌入，请直接分享链接。）*

---

## AI Agent、MCP 与 LLM 接入

「江山时序」原生支持作为大语言模型（LLM）、MCP 客户端与 AI Agent 的**历史地理可视化引擎**。模型**无需猜测经纬度坐标**，只需从诗词或史料中提取 **`year`** 与 **`place`** 两个语义参数，地图即可自动解析古今地名、聚焦镜头、渲染疆域轨迹并展开「点地溯源」卡片：

- **机器可读说明**：[`llms.txt`](llms.txt)
- **零依赖本地 MCP Server (`stdio`)**：[`scripts/mcp_server.js`](scripts/mcp_server.js)（0 第三方依赖，`<5ms` 离线响应），提供 `inspect_place({ year, place, lang? })`、`inspect_person({ person, stop?, lang? })` 与 `search_atlas({ query, limit?, lang? })`：
  ```json
  {
    "mcpServers": {
      "jiangshan-atlas": {
        "command": "node",
        "args": ["/absolute/path/to/jiangshan-map/scripts/mcp_server.js"]
      }
    }
  }
  ```
- **开箱即用 Agent Skill**：[`skills/jiangshan-atlas/SKILL.md`](skills/jiangshan-atlas/SKILL.md)（含零依赖 CLI 渲染脚本 [`skills/jiangshan-atlas/scripts/jiangshan.py`](skills/jiangshan-atlas/scripts/jiangshan.py)）：
  ```bash
  # 安装至 Claude Code / Gemini CLI 全局技能目录：
  mkdir -p ~/.claude/skills ~/.gemini/config/skills && cp -r skills/jiangshan-atlas ~/.claude/skills/ && cp -r skills/jiangshan-atlas ~/.gemini/config/skills/
  ```

### 1. 零坐标双参数 URL 协议（0D / 1D / 4D）

| 模式 | URL 格式示例 | 自动渲染效果 |
| :--- | :--- | :--- |
| **单点寻址 (0D)** | [`?year=819&place=蓝关`](https://deanchen.me/jiangshan-map/?year=819&place=蓝关)<br>*(韩愈「雪拥蓝关马不前」)* | 跳转至唐元和十四年（819 年），落针秦岭蓝田关并展开两千四百年沿革卡片 |
| **同年多站路线 (1D)** | [`?year=763&place=剑外,巴峡,巫峡,襄阳,洛阳`](https://deanchen.me/jiangshan-map/?year=763&place=剑外,巴峡,巫峡,襄阳,洛阳)<br>*(杜甫《闻官军收河南河北》)* | 在 763 年唐代版图上绘制 `1` → `5` 朱砂弧线轨迹并自适应缩放视野 |
| **跨年多站路线 (4D)** | [`?year=1079,1080,1094,1097&place=湖州,黄州,惠州,儋州`](https://deanchen.me/jiangshan-map/?year=1079,1080,1094,1097&place=湖州,黄州,惠州,儋州)<br>*(苏轼「黄州惠州儋州」)* | `year[i]` 与 `place[i]` 一一对应，点击任意站点同步切换对应年份版图 |

### 2. CLI 一键出图（供 Agent 工具调用）

```bash
# 单点诗境落针截图
python3 skills/jiangshan-atlas/scripts/jiangshan.py --year 819 --place 蓝关 --out /tmp/languan_819.png

# 同年多站轨迹截图
python3 skills/jiangshan-atlas/scripts/jiangshan.py --year 763 --place 剑外,巴峡,巫峡,襄阳,洛阳 --out /tmp/dufu_763.png

# 跨年多站轨迹截图
python3 skills/jiangshan-atlas/scripts/jiangshan.py --year 1079,1080,1094,1097 --place 湖州,黄州,惠州,儋州 --out /tmp/sushi_exile.png
```

### 3. 浏览器端 JavaScript API（`window.atlasAPI`）与 WebMCP（`navigator.modelContext`）

在浏览器自动化环境（Playwright）或支持 WebMCP 的 AI 浏览器（`navigator.modelContext`）中，页面会自动注册 `jiangshan_locate`、`jiangshan_inspect`、`jiangshan_open_person` 并挂载 `window.atlasAPI`：
- `window.atlasAPI.locate({ year, place, zoom? })`：跳转并渲染单点落针或跨年轨迹，返回结构化历史地理信息。
- `window.atlasAPI.inspect({ year, place, person?, stop? })`：只读查询所属政权、州郡政区、现代省市、里程与标准分享链接。
- `window.atlasAPI.resolvePlace(place, year?)`：解析历代城池、名关、诗词名胜与古战场古今地名。
- `window.atlasAPI.openPerson(person, stop?)` & `window.atlasAPI.search(query)`：展开人物生平纪事或执行全局检索。

---

## 本地运行与 Docker 部署

### 静态服务器运行

项目为纯静态网页，无需安装依赖或构建，克隆后用任意静态服务器即可，随后访问 `http://localhost:8000`：

```bash
git clone https://github.com/DeanChensj/jiangshan-map.git
cd jiangshan-map
python3 -m http.server 8000
```

*（`topics/` 静态专题图志在部署时自动生成；如需本地浏览 `/topics/`，先运行 `node scripts/build_seo_topics.js --html-only`。）*

### Docker

无需本地依赖，使用 Docker Compose 在本地构建并启动，随后访问 `http://localhost:8008`（端口由 `docker-compose.yml` 映射，镜像未发布到远程仓库）：

```bash
docker compose up -d --build
```

- 更换端口：修改 `docker-compose.yml` 的 `ports`（如 `"9000:80"`）后执行 `docker compose up -d`。
- 不用 Compose：`docker build -t jiangshan-map:latest . && docker run -d -p 8008:80 --name jiangshan-map jiangshan-map:latest`。

<details>
<summary>Docker 两阶段构建结构与排除清单</summary>

`Dockerfile` 先在 `node:20-alpine` 阶段运行 `node scripts/build_seo_topics.js --html-only` 生成静态专题页，再将运行时静态文件（`index.html`、`assets/`、`css/`、`js/`、`geojson/`、`topics/` 等）复制到 `nginx:alpine` 的 `/usr/share/nginx/html`；`.dockerignore` 排除 `.git`、`.github`、`docs/`、`skills/`、`workers/`、非运行时 `data/` 与 `scripts/` 子目录、Markdown 文件、`geojson/demo.html` 及 README 演示图片（`assets/hero_demo_*.webp`、`assets/preview_*.webp`）。

</details>

---

## GeoJSON 导出（Leaflet / MapLibre / QGIS）

程序内置几何为拓扑去重的 VLQ 紧凑编码。如需在其他项目使用矢量图层，可在本地导出标准 RFC 7946 GeoJSON（EPSG:4326）至 `geojson/`（覆盖公元前 403 年至 1948 年，不含此后年份及现代省界）：

```bash
node scripts/export_geojson.js                      # 或：node scripts/export_geojson.js <输出目录>
node scripts/export_geojson.js --with-prefectures   # 附带源自 CHGIS 的郡州府图层（仅限本地学术用途，勿公开发布）
```

- `snapshots/<id>.geojson`：每个疆域阶段一个文件；要素含 `bbox` 及 `layer`（`polity` / `region`，加 `--with-prefectures` 时另含 `prefecture`）、`title`、`title_en`、`category`、`tint`、`anchor`。
- `index.json`：各朝代阶段起止年份 `from` / `to`（负数为公元前，无公元 0 年）及对应快照文件。
- `corridors.geojson`（长城、运河、道路、海路）、`settlements.geojson`、`milestones.geojson`、`neighbors.geojson`，以及 `modern/`（河流、湖泊、水系注记，`appear` / `vanish` 标明古河湖起止年份）。

使用 [`geojson/jiangshan-locate.js`](geojson/jiangshan-locate.js) 可按坐标单快照查询（无需加载全部阶段）：

```js
const atlas = JiangshanLocate.create(); // 或 create({ base: '<geojson/ 目录的 URL>' })
const hit = await atlas.locate(118.78, 32.06, 1415); // 经度, 纬度, 年份
hit.polity.properties.title;     // 明
hit.region.properties.title;     // 南直隶
hit.prefecture;                  // 默认为 null；加 --with-prefectures 导出时为 应天府
```

导出后启动本地服务（`python3 -m http.server 8000`），打开 `http://localhost:8000/geojson/demo.html`（或 `demo.html?year=1415&lon=118.78&lat=32.06`）即可查看 Leaflet 示例。授权边界见[数据来源与授权](#数据来源与授权)。

---

## 数据来源与授权

代码及本项目自行整理的数据采用 **GPL-3.0**；唯一例外是源自 CHGIS 的郡 / 州 / 府级边界，仍受 CHGIS 原始条款约束。

| 图层 | 来源 | 授权 |
| :-- | :-- | :-- |
| 代码（页面、脚本、CLI、MCP 服务） | 本项目 | GPL-3.0 |
| 政权疆域轮廓（`polity`） | 以 [aourednik/historical-basemaps](https://github.com/aourednik/historical-basemaps)（GPL-3.0）为起点，此后依据史籍手工重绘 | GPL-3.0 |
| 一级政区（`region`：刺史部 / 道 / 路 / 省等） | 依据史籍手工绘制 | GPL-3.0 |
| **郡 / 州 / 府级边界**（`prefecture`，含战国与秦的郡） | 源自 **CHGIS V6** 与 **Robert M. Hartwell China Historical GIS**，简化至 0.01° 并手工调整 | **不适用 GPL-3.0**。仅限学术、非商业用途，不得再分发 |
| 古地名、重大事件、行迹路线、人物年谱、地名沿革 | 本项目依据史籍整理 | GPL-3.0 |
| 现代省界 | DataV GeoAtlas（阿里云） | 以 DataV GeoAtlas 条款为准 |
| 河流、湖泊、周边国家 | 公有领域数据 | 公有领域 |
| 地形晕渲 | 由 `scripts/build_terrain_tiles.py` 基于 [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)（**SRTM**、**GMTED2010**、**ETOPO1**）渲染；仓库只发布最细约 500 m/像素的晕渲图片 | GPL-3.0（图片） |
| 古琴录音 | Wikimedia Commons（《流水》《平沙落雁》《阳关三叠》《醉渔唱晚》《酒狂》） | 公有领域 |

- **郡 / 州 / 府级边界（CHGIS）与参考资料**：依据 CHGIS 条款，非商业用途默认已获授权；该图层不适用 GPL-3.0，仅保留于本站作非商业科普展示。本层边界按朝代阶段自 **CHGIS V6** 与 **Robert M. Hartwell China Historical GIS** 提取几何并剥离原始属性，将坐标简化至 0.01° 精度，再对照史籍与地形手工修绘（亦参照谭其骧主编《中国历史地图集》核对，本仓库不包含该图集任何图像或数据）。请勿从本仓库转载或再分发（`scripts/export_geojson.js` 默认不导出该图层，仅在加 `--with-prefectures` 时导出）；如需郡州府边界，请至 Harvard Dataverse 的 CHGIS 官方渠道按其条款获取。引用格式：*CHGIS, Version: 6. © Fairbank Center for Chinese Studies of Harvard University and the Center for Historical Geographical Studies at Fudan University, 2016.* CHGIS 不保证覆盖所有朝代或地区的完整性；本衍生数据的质量控制及任何错漏均由江山时序项目自行负责，不代表 CHGIS。数据溯源细节见 [data/atlas/README.md](data/atlas/README.md)。
- **近似边界与转载署名**：历史疆域与政区边界为示意性近似，并非测绘成果，请勿作为精确或权威依据引用。复用 GPL-3.0 图层时，请注明「江山时序 Jiangshan Atlas」并附[仓库地址](https://github.com/DeanChensj/jiangshan-map)及上文原始来源；含郡州府图层的截图同样受 CHGIS 条款约束。
- **Fork、镜像与官方名称**：欢迎基于本项目 Fork 或自行部署——请使用 GitHub 的 **Fork** 按钮而非直接复制上传，在站点保留指向本仓库的可见链接（保留页面自带的 GitHub 链接即可，请勿删除），并写明为第三方镜像或衍生项目（如「基于江山时序」或「江山时序非官方镜像」），请勿以「江山时序」官方站点身份出现（官方站点为 [deanchen.me/jiangshan-map](https://deanchen.me/jiangshan-map/)）。
- **权利人联系与参与贡献**：如果您是某项内容的权利人且认为使用不当，请[提交 issue](https://github.com/DeanChensj/jiangshan-map/issues)。参与贡献或提交史料纠错，请参阅 [中文贡献指南 (`CONTRIBUTING_ZH.md`)](CONTRIBUTING_ZH.md)（[English Contributing Guide](CONTRIBUTING.md)）或[提交纠错 issue](https://github.com/DeanChensj/jiangshan-map/issues/new?template=data-error.yml)。
- **支持维护**：本项目永久免费、无广告、非商业开源；如对你有帮助，欢迎通过 [作者支持页](https://deanchen.me/support/) 或 [Ko-fi](https://ko-fi.com/deanchensj) 随缘请喝杯茶（纯自愿，用于分担域名与服务器开销及支持业余维护，无任何付费权益或数据回报）。

Copyright © 2026 DeanChensj。除上文注明的例外，采用 GPL-3.0（见 [LICENSE](LICENSE)）。
