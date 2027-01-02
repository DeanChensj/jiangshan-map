# 贡献指南 · Contributing to Chronicles of the Realm (江山时序)

<p align="left">
  <a href="CONTRIBUTING.md">English</a> · <strong>简体中文</strong>
</p>

感谢你对 **江山时序 (`jiangshan-map`)** 的关注！本项目致力于构建一个零运行时依赖、兼具东方宣纸设色美学与历史地理严谨性的中国历代疆域与政区交互舆图。

欢迎任何形式的贡献，包括但不限于：
- **史料校勘与地名订正**：修正古地名经纬度偏差、补充州郡治所沿革说明（`remark`）或调整政权阶段起止年份；
- **重大历史事件与定点掌故补充**：增补各朝代编年节点、都城迁徙或城池定点历史大事（`PLACE_LANDMARK_EVENTS`）；
- **名城题记与多语言翻译优化**：扩充 [`js/lore_detail.js`](js/lore_detail.js) 中的名城风华判词（`CITY_LORE`），或完善 [`js/i18n_dict.js`](js/i18n_dict.js) 中的历史专有名词英文译名；
- **界面交互与性能改进**：优化移动端手势体验、键盘无障碍访问（ARIA）与 SVG 渲染性能。

---

## 目录结构说明

```text
├── index.html               # 应用主页面与语义化布局结构
├── llms.txt                 # 面向 LLM 与 AI Agent 的机器可读接入协议说明
├── css/style.css            # 宣纸水墨设色主题样式与响应式布局
├── data/atlas/              # 多边形产物的可编辑源数据：每个快照一个 GeoJSON 文件，按朝代分目录，另含 index.json
├── data/sources/            # 大事、事件、行迹与人物的出处（网站不直接加载；大事出处会生成 js/milestone_sources.js）
├── js/
│   ├── app.js               # 核心控制器：墨卡托投影、碰撞避让排布、时间轴、镜头控制与事件绑定
│   ├── atlas_genealogy.js   # 点地溯源、古今政区沿革与政权小传子模块
│   ├── atlas_person.js      # 点人溯事、双/三人同屏对比与青史行迹子模块
│   ├── atlas_search.js      # 全局快搜、帝王年号解析、事件拼音匹配与排序子模块
│   ├── atlas_api.js         # AI 原生接口（resolvePlace / inspect / locate）、自定义多站路线、URL 深链恢复与 WebMCP 子模块
│   ├── atlas_track.js       # 匿名按钮与功能点击计数（延迟加载；批量上报到 workers/stats，不使用 cookie，不含个人信息）
│   ├── atlas_quiz.js        # 按需懒加载古地名寻址挑战子模块（题库分层、线索脱敏、评分环与悬浮确认签）
│   ├── map_data.js          # 18 个历史时期元数据、阶段划分、古地名点位、重大历史事件与交通走廊（CORRIDOR_DATA）
│   ├── lore_core.js         # 首屏与检索核心人文数据：历代帝王年号（CHINESE_ERA_SPANS, REGIONAL_ERA_TRACKS）、雄关、核心人物与政权索引及古琴曲目
│   ├── lore_detail.js       # 按需懒加载人文详情：名胜辞典（PLACE_GAZETTEER）、城池定点大事（PLACE_LANDMARK_EVENTS）、人物长程行迹、名城风华题记（CITY_LORE）与割据政权小传
│   ├── zh_hant.js           # 按需懒加载繁体中文（zh-Hant）运行时转换器与历史专名消歧词表
│   ├── milestone_sources.js # 由 audit_sources.js --fix 从 data/sources/ 生成：按需加载的大事出处
│   ├── atlas_boot.js        # 由 data/atlas/ 生成：首屏启动快照，保障首屏零等待渲染
│   ├── atlas_snapshots.js   # 由 data/atlas/ 生成：拓扑去重与 VLQ 无损增量编码的历史疆域/州道多边形数据（按需惰性加载与解码）
│   ├── china_geo_data.js    # VLQ 增量编码的现代省级行政区划轮廓参照层（「现代省界」图层），以及其下的水系、湖泊与古海湾掩膜（HYDRO_DATA）
│   └── i18n_dict.js         # 中英双语词典与历史专有名词对照表
├── workers/stats/           # stats.deanchen.me 背后的 Cloudflare Worker：只写入口，把点击计数存入 Workers Analytics Engine
├── skills/
│   └── jiangshan-atlas/     # Agent Skill 技能定义（SKILL.md）与零依赖 CLI 截图/查询脚本（scripts/jiangshan.py）
└── scripts/
    ├── audit_hant.js        # 零依赖繁体转换与一简对多繁高危字巡检工具（支持 --check、--diff、--text）
    ├── audit_prefectures.js # 零依赖郡县层审计（郡与郡重叠、郡出国界），与 data/atlas/prefecture_baseline.json 比对（CI 中运行 --check）
    ├── audit_sources.js     # 零依赖出处审计，与 data/sources/baseline.json 比对（CI 中运行 --check）
    ├── audit_topology.js    # 零依赖政权边界缝隙/重叠审计，与 data/atlas/topology_baseline.json 比对（CI 中运行 --check）
    ├── repair_topology.js   # 零依赖边界修复：把核心政权边界吸附对齐并改写 data/atlas/
    ├── build_atlas.js       # 零依赖构建脚本：data/atlas/ → atlas_snapshots.js + atlas_boot.js（CI 中运行 --check）
    ├── check_sources.js     # 零依赖本地自查：对照所引页面检查 data/sources/ 的出处（需联网，不进 CI）
    ├── perf_budget.js       # 零依赖首屏同步脚本 gzip 体积预算检查，与 data/atlas/perf_baseline.json 比对（CI 中运行 --check）
    ├── sync_readme_hant.js  # 零依赖简体→繁体（台湾）README 同步与漂移检查脚本（支持 --write / --check）
    ├── sync_version.js      # 零依赖部署期按文件 SHA-256 内容指纹注入脚本（支持 --out / --check / --check-built）
    └── validate_atlas.js    # 零依赖自动化数据完整性、多边形拓扑与端到端 CUJ 校验脚本（支持 --fast）
```

---

## 本地开发与验证流程

1. **克隆仓库并启动本地预览**：
   本项目采用纯原生 ES6 + SVG 构建，无需安装任何 npm 依赖即可直接运行：
   ```bash
   git clone https://github.com/DeanChensj/jiangshan-map.git
   cd jiangshan-map
   python3 -m http.server 8000
   ```
   随后在浏览器访问 `http://localhost:8000`（英文界面可访问 `http://localhost:8000/?lang=en`）。`topics/` 下的静态专题页以及 `index.html` 的 `?v=` / `data-v-*` 资源缓存指纹均在部署阶段（GitHub Pages 与 `Dockerfile`）动态生成，本地开发直接使用裸路径即可运行。如需本地预览静态专题页，可先运行 `node scripts/build_seo_topics.js --html-only`。

2. **运行自动化数据与拓扑校验**：
   日常迭代界面、检索或史料词条时可使用 `--fast` 进行秒级校验；提交 Pull Request 前请运行完整校验，覆盖全部多边形拓扑、疆域互斥采样与 CLI/MCP 冒烟测试：
   ```bash
   node scripts/validate_atlas.js --fast   # 秒级校验：语法、资源哈希、数据结构、双语与交互状态机
   node scripts/validate_atlas.js          # 完整校验：额外覆盖全量历史多边形拓扑与子进程冒烟测试
   ```

---

### 重新生成史事拼音检索词

修改 `js/map_data.js` 中的史事标题、地点，或 `js/lore_detail.js` 中名胜史事的标题、地点后，重新生成已提交的 `js/event_pinyin.js`：

```bash
npm ci --prefix scripts/search-pinyin --ignore-scripts --no-audit --no-fund
npm run build --prefix scripts/search-pinyin
npm run check --prefix scripts/search-pinyin
npm test --prefix scripts/search-pinyin
```

独立的构建工具固定 `pinyin-pro` 版本，浏览器在检索需要时按需加载生成的索引。索引行与源数据中的史事顺序一致，CI 会检查修改或重排后未更新的产物。历史专名读音修正在 `scripts/search-pinyin/build.cjs` 中维护。新增的史事拼音兜底匹配支持连写、空格、声调符号和 `ü`/`v`（至少四个字母），原有中英文、别名和年号匹配仍优先。标题的全拼也可跨标点匹配。全拼完整匹配优先于部分匹配。直接运行网站及原有地图校验均无需安装 npm 依赖。

## 快速上手：如何添加事件与人物（完整样例）

如果你不熟悉 Git 或 JSON，可以直接开一个 Issue，写清**年份 + 地点 + 史事简述 + 核对过的出处**，维护者会协助录入。想直接提 PR 的话，可以照着下面三组真实样例操作。

### 重大事件 vs 地标事件（地理事件）怎么选？

| 维度 | 重大事件（`milestones`） | 地标事件 / 地理事件（`PLACE_LANDMARK_EVENTS`） |
|---|---|---|
| 所在文件 | `js/map_data.js` 对应朝代的 `milestones` 数组 | `js/lore_detail.js` 的 `PLACE_LANDMARK_EVENTS` 数组 |
| 定位与尺度 | 全朝/全国尺度的编年主线（每朝仅保留几十条：王朝更替、迁都、改变大局的战役、疆域与制度大变） | 单座城池或区域尺度的历史地理节点（地方战役、治水筑城、关隘攻守、边疆开拓等） |
| 网站展示入口 | 右侧「重大事件」编年列表、时间轴步进/播放，以及点地溯源、政权小传、点人溯事与全局搜索 | 「点地溯源」（单击古城/名关或双击地图）、政权小传（点击政权名）、「点人溯事」与全局搜索 |
| 英文翻译位置 | `js/i18n_dict.js` 的 `milestones["<朝代>:<年份>"]` | 同条记录里的 `en` 与 `siteEn` 字段 |
| 出处键格式 | `data/sources/<朝代>.json` 中的 `milestone:<朝代>:<年份>` | `data/sources/<朝代>.json` 中的 `event:<id>` |

拿不准归哪一类时，可以先对照目标朝代已有的 `milestones` 粒度，或先开一个简短 Issue 确认。

### 样例 1：添加一条地标事件（最常见）

以 `nanbei:493`（北魏孝文帝迁都洛阳）为例，只需改 2 处：

1. 在 `js/lore_detail.js` 的 `PLACE_LANDMARK_EVENTS` 数组中添加一行：
   ```json
   {"id":"nanbei:493","dynastyKey":"nanbei","year":493,"coord":[112.45,34.62],"site":"洛阳","siteEn":"Luoyang","zh":"北魏孝文帝借南征之名自平城迁都洛阳，全面推行汉化改制","en":"Emperor Xiaowen of Northern Wei moves the capital from Pingcheng to Luoyang for Sinicization"}
   ```
   - `id` 格式为 `<dynastyKey>:<year>`；若同朝代同年已有记录，依次加字母 `b`、`c`……（公元前用负数，如 `-350`）；
   - `coord` 为 `[经度, 纬度]`；
   - 可选字段 `"persons": ["key"]` 用于显式关联已有历史人物键名。
2. 在 `data/sources/nanbei.json` 中补上核对过的出处（若书目键尚未在 `data/sources/works.json` 中登记，需先登记）：
   ```json
   "event:nanbei:493": [
     { "w": "weishu", "loc": "卷7下 高祖纪下 太和十七年九月仍定迁都之计，十月告行庙以迁都之意", "url": "https://zh.wikisource.org/wiki/魏書/卷7下" },
     { "w": "zztj", "loc": "卷138 齐纪四 永明十一年 魏主以南伐为名定迁都洛阳", "url": "https://zh.wikisource.org/wiki/資治通鑑/卷138" }
   ]
   ```

### 样例 2：添加一条重大事件

以 `nanbei:534`（东西魏分立）为例，需改 3 处：

1. 在 `js/map_data.js` 对应朝代的 `milestones` 数组中按 `year` 顺序插入：
   ```json
   {"year":534,"headline":"武川将宇文泰据长安，魏孝武帝西奔依之；高欢立孝静帝迁邺，东西魏分","site":"洛阳 · 邺 · 长安","coord":[114.351,36.301],"siteCoords":[[112.451,34.621],[114.351,36.301],[108.941,34.341]]}
   ```
   - 同一朝代同一年份只能有一条 `milestone`（`js/i18n_dict.js` 与 `data/sources/` 均按 `<朝代>:<年份>` 索引；若该年已有重大事件，可合并进原条或改放进 `PLACE_LANDMARK_EVENTS`）；
   - `siteCoords` 为可选字段，仅当 `site` 用 `·` 串联多个地点时填写，与各城一一对应；
   - `eraRegime` 为可选字段，当事件主角政权不同于定位点所在政权时填写（详见下文第 2 条）。
2. 在 `js/i18n_dict.js` 的 `milestones` 中补充英文标题与地点：
   ```json
   "nanbei:534": [
     "Wuchuan general Yuwen Tai holds Chang'an; Xiaowu flees to him as Gao Huan splits Wei at Ye",
     "Luoyang · Ye · Chang'an"
   ]
   ```
3. 在 `data/sources/nanbei.json` 中补上出处：
   ```json
   "milestone:nanbei:534": [
     { "w": "zztj", "loc": "卷156 梁纪十二 中大通六年二月、七月、十月", "url": "https://zh.wikisource.org/wiki/資治通鑑/卷156" }
   ]
   ```

### 样例 3：添加一位历史人物

新增人物前请先参阅下文第 6 条的收录标准（建议先开简短 Issue 沟通确认，且不要为凑站点数而往 `PLACE_LANDMARK_EVENTS` 里塞入纯个人仕途或雅集记录）。以 `gaohuan`（高欢）为例，需改 3 处：

1. 注册人物检索条目：若该人物在 `milestones` 与 `PLACE_LANDMARK_EVENTS` 中匹配到 **5 条及以上**事件，放在 `js/lore_core.js` 的 `PERSON_PROFILES`；若 **4 条及以下**，放在 `js/lore_detail.js` 的 `PERSON_PROFILES_LAZY`：
   ```json
   {"key":"gaohuan","zh":"高欢","en":"Gao Huan","courtesyZh":"字贺六浑 · 东魏权臣 · 北齐奠基者","courtesyEn":"Paramount General of Eastern Wei","dynastyKey":"nanbei","eraRegimes":["东魏","北魏"],"span":[496,547],"aliases":["高贺六浑","齐神武帝"],"evCount":6}
   ```
   - `eraRegimes` 为可选字段，仅用于 `REGIONAL_ERA_TRACKS` 中的并立政权人物；
   - `evCount` 必须等于实际匹配到的事件数（可先填估计值，再跑 `node scripts/validate_atlas.js --fast`，报错里会直接给出准确数值）。
2. 在 `js/lore_detail.js` 的 `PERSON_DETAILS` 中补充匹配词与中英文小传：
   ```json
   "gaohuan": {"tokens":["高欢"],"descZh":"字贺六浑，渤海蓨县人，世居怀朔镇，东魏权臣、北齐奠基者。起于北魏六镇军旅，信都起兵破尔朱氏后拥立孝静帝迁都邺城，与西魏宇文泰长期对峙东西；卒后子高洋建北齐，追尊神武皇帝。","descEn":"Styled Heliuhun, ancestral native of Tiao in Bohai raised at Huaishuo Garrison. Rising from the Six Garrisons revolts, he toppled the Erzhu clan, moved the Eastern Wei court to Ye, and battled Yuwen Tai, laying the foundation for Northern Qi."}
   ```
3. 在 `data/sources/persons.json` 中补上出处：
   ```json
   "person:gaohuan": [
     { "w": "beiqishu", "loc": "卷1–2 帝纪第一、二 神武上 神武下", "url": "https://zh.wikisource.org/wiki/北齊書/卷1" }
   ]
   ```

### 改完必跑 4 步校验

```bash
node scripts/audit_sources.js --fix          # 规范排序 data/sources/ 并重建 js/milestone_sources.js
npm run build --prefix scripts/search-pinyin # 刷新 js/event_pinyin.js（首次需先运行上文的 npm ci）
node scripts/audit_sources.js --check        # 确认新增记录均已附出处
node scripts/validate_atlas.js               # 提交 PR 前跑完整校验（本地调试可用 --fast）
```

> 提示：如果新增事件里提到了已有核心人物（或加了 `persons` 字段），`validate_atlas.js` 会提示该人物的 `evCount` 需要同步更新并直接给出期望数值，照提示修改 `js/lore_core.js` 或 `js/lore_detail.js` 即可。

## 史料与数据校勘规范

1. **古地名点位（`js/map_data.js` 中的 `settlements`）**：
   - 坐标统一采用 `[经度, 纬度]`（`WGS-84` / `CGCS2000` 近似坐标）；
   - 层级定义：`isCapital: true` = 王朝/割据政权都城，无 `tier`（默认一级）= 核心州郡治所 / 雄关重镇，`tier: 2` = 次级州郡 / 边塞据点（随地图放大渐进显隐）；
   - 若某城池在朝代中后期始建、迁都或废弃，请设置 `appear` / `vanish` 年份字段；
   - 古代城池点位均需提供简明的 `remark` 治所沿革掌故，并在 `js/i18n_dict.js` 中补充对应英文翻译。
2. **帝王年号与在位君主（`js/lore_core.js`）**：
   - 年号表（`CHINESE_ERA_SPANS`）与并立政权纪年表（`REGIONAL_ERA_TRACKS`）维护在 `js/lore_core.js` 中（城池定点大事、长程行迹、名城题记与政权小传维护在 `js/lore_detail.js` 中），新增或校订时请参考《中国历史纪年表》。
   - `CHINESE_ERA_SPANS` 是时间轴使用的唯一参考纪年，按《资治通鉴》惯例：三国用曹魏，东晋十六国用东晋，南北朝用南朝，五代用中原五代，宋辽金夏用宋。同时存在、自行纪年的政权（蜀汉、孙吴、北朝诸政权、西梁、581 年后的陈、辽、金、西夏、忽必烈的元）的年号表放在 `REGIONAL_ERA_TRACKS`；事件按事发地所属政权取年号。
   - 若某条大事的主角并非其定位点所属政权（例如宋金和议定位在金一侧边境），请在 `js/map_data.js` 中给这条大事加上 `"eraRegime": "reference"`，或填写 `REGIONAL_ERA_TRACKS` 中的政权名。
3. **历史疆域与政区多边形（`data/atlas/`）**：
   - 修改 `data/atlas/` 下的 GeoJSON 源文件后重新构建。`js/atlas_snapshots.js` 与 `js/atlas_boot.js` 是生成文件，请勿手工编辑。
     ```bash
     node scripts/build_atlas.js           # 规范化格式并重建两个产物
     node scripts/build_atlas.js --check   # CI：源文件格式规范且产物为最新
     ```
   - 每个快照对应 `data/atlas/<朝代>/<快照键>.geojson`（如 `zhanguo/s_zhanguo_b.geojson`）：这是一个 FeatureCollection，其 `snapshot` 字段保存标题、说明以及 `polities` / `prefectures` / `regions` 要素列表（按显示顺序）。裸 id（如 `"燕"`）指同一文件中的要素；`"s_zhanguo_a/齐"` 指定义在其他快照中的要素（因此 id 中不能含 `/`）。每个要素只存一份，放在最早使用它的快照里，修改它会同时影响所有引用它的快照；若只想改某一阶段的边界，请把该要素复制到对应快照文件中、换一个新 id，再让列表指向它。
   - 坐标为 `[经度, 纬度]`，最多两位小数；构建时会自动闭合 ring、去掉相邻重复点。新增快照时还需把它加入 `data/atlas/index.json` 的 `order`（`boot` 列出首屏内置的快照）。
   - 古代政权边界（尤其是草原游牧政权、羁縻都护府、吐蕃与西域等）在历史上多为依山川走势延伸的动态过渡带，提交边界调整时建议在 PR 中注明参考图集（如谭其骧主编《中国历史地图集》对应分册与图幅）。
   - 相邻政权与外围道/州级政区交界处应共用同一组自然曲线顶点链，确保放大检视时零缝隙、零重叠咬合。CI 会按快照统计核心政权（`main` / `rival` / `protectorate`，不含 `neighbor`）之间互相重叠或留有约 4 公里以内缝隙的顶点与边中点数，任一快照超过 `data/atlas/topology_baseline.json` 即失败。基线只降不升：
     ```bash
     node scripts/audit_topology.js                       # 列出问题最多的快照
     node scripts/audit_topology.js --details s_tang_d2   # 查看某个快照中有问题的政权对
     node scripts/audit_topology.js --update              # 修完边界后下调基线并一起提交
     ```
   - 同一快照内的郡 / 州 / 府彼此不应重叠，也应落在该快照的核心政权之内。地图会把郡界和一级政区界裁剪到这些政权范围内，越界部分不会显示；但 CI 仍按 0.05° 网格统计重叠格数和落在所有核心政权之外的格数，任一快照超过 `data/atlas/prefecture_baseline.json` 即失败：
     ```bash
     node scripts/audit_prefectures.js                      # 列出问题最多的快照
     node scripts/audit_prefectures.js --details s_xihan_a  # 查看重叠的郡对与出界的郡
     node scripts/audit_prefectures.js --update             # 修完后下调基线并一起提交
     ```
   - `scripts/repair_topology.js` 可自动修复约 3 公里以内的细缝与浅重叠：政权按 `main` > `rival` > `protectorate`、再按面积排序，低优先级边界吸附到高优先级边界上，双方共用同一组顶点。若某处改动会让共用该要素的其他快照变差，给边界新增尖刺、自相接触的点，或挪动宽于约 6 公里的一块领土，则跳过并报告；更深的错位会列出来留待人工修正。
     ```bash
     node scripts/repair_topology.js wudai           # 对某个朝代目录（或快照键）试运行，只输出报告
     node scripts/repair_topology.js wudai --write   # 改写源文件、重建产物并下调基线
     ```
4. **出处（`data/sources/`）**：
   - 出处写在 `data/sources/` 中，按记录键索引（`milestone:tang:630`、`event:tang:692b`、`journey:<key>:<year>`、`person:<key>`），书目在 `data/sources/works.json` 中登记一次。网站不直接加载这些文件；`audit_sources.js --fix` 会把大事出处生成为 `js/milestone_sources.js`，供中文界面在大事下方显示出处，按需加载，不影响首屏。格式见 [`data/sources/README_ZH.md`](data/sources/README_ZH.md)。
   - 审计上线前已有的记录登记在 `data/sources/baseline.json` 中，暂不要求出处；**新增的大事、地标事件、行迹站点或人物必须至少附一条出处**，否则 CI 不通过。城邑点位不需要出处。每个地标事件有固定的 `id`（`<朝代>:<年份>`，重复时加字母 b、c……），已有的 id 不要改。
   - **每条出处都须由人对照原书核实。** 不要直接提交 AI 工具生成、未经核对的出处：卷次写错比不写更糟。只注明书名与卷次 / 页码，不要摘抄原文。
     ```bash
     node scripts/audit_sources.js                # 覆盖率
     node scripts/audit_sources.js --by-dynasty   # 按朝代查看覆盖率
     node scripts/audit_sources.js --fix          # 按规范格式排序，并重新生成 js/milestone_sources.js
     node scripts/audit_sources.js --update       # 补出处后下调基线并提交
     node scripts/check_sources.js --changed      # 可选，需联网：对照所引页面检查本次新增的出处
     ```
5. **事件始末沙盘（`isStory: true`，`?event=<key>`）**：
   - 新增重大历史事件始末沙盘（如 `anshi` 安史之乱、`jingkang` 靖康之变）时，需同步完成以下 5 处配置（由 `scripts/tests/suite_search_runtime.js` 自动门禁校验）：
     1. **检索档案与双字词根别名（`js/lore_core.js`）**：在 `PERSON_PROFILES` 中添加 `"isStory": true` 条目，显式指定起始 `"dynastyKey"`、`"span"`、`"evCount"`，并在 `"aliases"` 中包含事件全称、**双字核心词根**（如 `"安史"`、`"靖康"`、`"赤壁"`、`"楚汉"`）、拼音及英文名，确保搜索框输入双字简写即可在首位命中 `kind: "story"`。
     2. **大事记唯一 `[始末]` 入口（`js/app.js`）**：在 `_findStoryForMilestone` 中，将事件绑定到大事记里**唯一一个**最具代表性的里程碑（`<dynastyKey>:<year>`，如 `'tang:755'`、`'beisong:1127'`）。每个事件始末在全图大事记中必须且只能有 `1` 个 `[始末]` 徽章入口，切勿在同事件的多条大事上重复挂载。
     3. **双阵营沙盘与跨朝代站点（`js/lore_detail.js`）**：在 `PERSON_DETAILS`（载入时合并进 `PERSON_PROFILES` 的详情表，按该事件在 `PERSON_PROFILES` 中的 key 索引）中定义 `"camps"`（两阵营朱/黛配色）与按时间排序的 `"stops"`；跨朝代事件需在各 `stop` 上标注 `"dynastyKey"`，疆域质变节点标注 `"isMapChange": true`；合围箭头 `"prongs"` 若发自前序已出现的站点，须标注 `"fromStopIdx"` 以复用前序站点圆珠。
     4. **拼音检索词更新**：用 `npm run build --prefix scripts/search-pinyin` 重新生成 `js/event_pinyin.js`（首次需先执行 `npm ci --prefix scripts/search-pinyin --ignore-scripts --no-audit --no-fund`），即上文「重建大事拼音检索键」所用的同一隔离构建工具。
     5. **出处登记（`data/sources/persons.json`）**：登记 `person:<key>` 的正史或《资治通鉴》卷次出处。
6. **人物档案与地标事件收录标准（`PERSON_PROFILES`、`PLACE_LANDMARK_EVENTS`）**：
   - **图志优先，而非人名辞典**：`jiangshan-map` 定位为历史地理时空图志，“点人溯事”的本意是把地图上原本就具备史地分量的节点串联成人物视角，而非包罗历代所有名人文人。目前核心人物与专题档案已约 200 条，新增人物采取严控精选原则。
   - **禁止为凑人物而硬垫地标事件**：新增人物应优先聚合全图既有的 `milestones` 与 `PLACE_LANDMARK_EVENTS`。若需伴随新增 `PLACE_LANDMARK_EVENTS`，每条事件都须能独立通过“城池地标检验”——即**即使不建该人物条目，这件事也足以作为该城池在历史地理上的重要节点**（如疆域变动、重大战役、治水筑城、制度变革、交通与边疆开拓等）；常规任免、地方雅集、闲居或单一诗文创作不写入全图地标库。
   - **空间跨度与避免同群扩编**：优先收录在全国尺度底图上有清晰跨区域空间脉络（原则上覆盖 3 个及以上不同省/道级区域）的代表人物；终身活动高度局限于单城或紧邻城邑的文人画家在全图尺度上缺乏空间展开。若某一文化圈或历史主线已有代表人物，原则上不再围绕其成批补全弟子、同派名家或同类群像名单。
   - **适度弹性与先议后做**：上述为编纂指导原则而非机械一刀切——对于确能填补重要时代、边疆/民族或文明维度空白的人物，维护者可酌情放宽收录。建议在整理完整出处与测试前，先开一个简短 Issue 沟通确认，避免白费心力。
   - **专题路线出口与高价值贡献方向**：文人游迹或区域专题路线可直接使用多站点深链 `?place=地点1,地点2,...` 分享，无需写入主站核心数据。当前最欢迎、对图志帮助最大的贡献方向包括：为存量记录补齐一手正史出处（`data/sources/`，压低 `baseline.json`）、修复 `data/atlas/` 历史疆域与州府边界拓扑、以及既有地名坐标/年代/英文词典勘误。
