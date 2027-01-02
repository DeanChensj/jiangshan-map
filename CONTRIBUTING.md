# Contributing to Chronicles of the Realm (江山时序)

<p align="left">
  <strong>English</strong> · <a href="CONTRIBUTING_ZH.md">简体中文 (Chinese)</a>
</p>

Thank you for your interest in **Chronicles of the Realm (`jiangshan-map`)**! This project aims to build a zero-dependency, historically rigorous interactive atlas of Chinese dynastic territories, administrative divisions, ancient cities, and historical journeys crafted in the aesthetic of traditional Chinese parchment cartography.

We welcome contributions of all kinds, including:
- **Historical & Geographic Corrections**: Fixing ancient place coordinates, refining prefecture/circuit evolution notes (`remark`), or adjusting dynastic phase transition years;
- **Historical Milestones & Site-Specific Events**: Adding chronological milestones, capital relocations, or site-specific landmark events (`PLACE_LANDMARK_EVENTS`);
- **Bilingual Translations & City Lore**: Improving English translations of historical proper nouns in [`js/i18n_dict.js`](js/i18n_dict.js) or expanding bilingual city epigraphs (`CITY_LORE`) in [`js/lore_detail.js`](js/lore_detail.js);
- **UI/UX, Accessibility & Performance**: Enhancing mobile touch gestures, keyboard accessibility (ARIA), and SVG rendering performance.

---

## Repository Structure

```text
├── index.html               # Main application page & semantic layout
├── llms.txt                 # Machine-readable protocol specification for LLMs & AI Agents
├── css/style.css            # Traditional parchment theme & responsive styles
├── data/atlas/              # Editable source of the polygon bundles: one GeoJSON file per snapshot, grouped by dynasty, plus index.json
├── data/sources/            # References for milestones, events, journeys and people (not loaded by the site; milestone sources are derived into js/milestone_sources.js)
├── js/
│   ├── app.js               # Core controller: Mercator projection, collision-free label layout, timeline, camera & DOM event wiring
│   ├── atlas_genealogy.js   # Place Genealogy (点地溯源), administrative evolution & polity summaries module
│   ├── atlas_person.js      # Person Chronicles (点人溯事), multi-person comparison & Historical Journeys module
│   ├── atlas_search.js      # Global Quick Search, Chinese Era & monarch parsing, event pinyin matching & ranking module
│   ├── atlas_api.js         # AI-Native Public API (resolvePlace / inspect / locate), multi-stop custom route, deep-link restore & WebMCP module
│   ├── atlas_track.js       # Anonymous button & feature click counter (deferred; batches counts to workers/stats, no cookies or personal data)
│   ├── atlas_quiz.js        # Lazy-loaded Ancient Place Pinpoint Quiz module (deck construction, clue sanitization, SVG scoring rings & action chip)
│   ├── map_data.js          # 18 historical periods metadata, phase rules, ancient settlements, milestones & transport corridors (CORRIDOR_DATA)
│   ├── lore_core.js         # First-paint & search lore: imperial eras (CHINESE_ERA_SPANS, REGIONAL_ERA_TRACKS), passes, core person/polity profiles & guqin tracks
│   ├── lore_detail.js       # Lazy-loaded lore detail: place gazetteer (PLACE_GAZETTEER), landmark events (PLACE_LANDMARK_EVENTS), biographical journeys, city lore (CITY_LORE) & polity summaries
│   ├── zh_hant.js           # Lazy-loaded Traditional Chinese (zh-Hant) runtime converter & historical polysemy dictionary
│   ├── milestone_sources.js # Generated from data/sources/ by audit_sources.js --fix: lazy milestone source lines
│   ├── atlas_boot.js        # Generated from data/atlas/: initial snapshots for instant first-paint rendering
│   ├── atlas_snapshots.js   # Generated from data/atlas/: topology-deduplicated & VLQ delta-encoded polity/prefecture polygons (lazy-loaded on demand)
│   ├── china_geo_data.js    # VLQ delta-encoded modern provincial boundaries for the `Provinces` reference layer, plus the rivers, lakes & paleo-sea masks drawn under them (HYDRO_DATA)
│   └── i18n_dict.js         # Chinese-English dictionary for historical polities, prefectures, cities, and milestones
├── workers/stats/           # Cloudflare Worker behind stats.deanchen.me: write-only endpoint storing click counts in Workers Analytics Engine
├── skills/
│   └── jiangshan-atlas/     # Agent Skill (SKILL.md) & zero-dependency CLI screenshot/inspection tool (scripts/jiangshan.py)
└── scripts/
    ├── audit_hant.js        # Zero-dependency zh-Hant table & polysemy audit (--check, --diff, --text)
    ├── audit_prefectures.js # Zero-dependency prefecture-layer overlap / outside-polity audit against data/atlas/prefecture_baseline.json (--check in CI)
    ├── audit_sources.js     # Zero-dependency reference audit for data/sources/ against data/sources/baseline.json (--check in CI)
    ├── audit_topology.js    # Zero-dependency polity border gap/overlap audit against data/atlas/topology_baseline.json (--check in CI)
    ├── build_atlas.js       # Zero-dependency builder: data/atlas/ → atlas_snapshots.js + atlas_boot.js (--check in CI)
    ├── check_sources.js     # Zero-dependency local spot-check of data/sources/ references against the cited pages (needs network; not in CI)
    ├── perf_budget.js       # Zero-dependency synchronous script gzip budget check against data/atlas/perf_baseline.json (--check in CI)
    ├── repair_topology.js   # Zero-dependency border repair: snaps core polity borders together and rewrites data/atlas/
    ├── sync_readme_hant.js  # Zero-dependency README_ZH.md → README_ZH_HANT.md generator & drift check (--write / --check)
    ├── sync_version.js      # Zero-dependency deploy-time SHA-256 cache-busting stamper for index.html (--out / --check / --check-built)
    └── validate_atlas.js    # Zero-dependency automated data integrity, topology & E2E validation suite (--fast / full)
```

---

## Local Development & Validation Workflow

1. **Clone and Serve Locally**:
   Built with vanilla ES6 and SVG with zero runtime dependencies—simply serve the repository root with any static HTTP server. No npm install is needed to serve the checked-in site:
   ```bash
   git clone https://github.com/DeanChensj/jiangshan-map.git
   cd jiangshan-map
   python3 -m http.server 8000
   ```
   Then open `http://localhost:8000` in your browser (or `http://localhost:8000/?lang=en` for English UI). Static SEO pages under `topics/` and per-asset `?v=` / `data-v-*` cache-busting hashes in `index.html` are injected at deploy time (GitHub Pages workflow and `Dockerfile`); locally, bare paths work out of the box. To preview static topic pages locally, run `node scripts/build_seo_topics.js --html-only`.

2. **Run the Automated Validation Suite**:
   During local iteration on UI, search, or data entries, use `--fast` for ~6-second feedback; before opening a Pull Request, run the full suite to also verify polygon topology, territorial exclusivity, and CLI/MCP smoke tests:
   ```bash
   node scripts/validate_atlas.js --fast   # Fast check: syntax, hashes, schemas, i18n & UI CUJs
   node scripts/validate_atlas.js          # Full suite: includes all polygon topology & subprocess checks
   ```

---

### Rebuilding Event Pinyin Search Keys

After editing milestone titles/sites in `js/map_data.js` or landmark titles/sites in `js/lore_detail.js`, regenerate the checked-in `js/event_pinyin.js`:

```bash
npm ci --prefix scripts/search-pinyin --ignore-scripts --no-audit --no-fund
npm run build --prefix scripts/search-pinyin
npm run check --prefix scripts/search-pinyin
npm test --prefix scripts/search-pinyin
```

The isolated build tool pins `pinyin-pro`; the browser loads the generated index on demand when searching. Rows follow the source event order, and CI rejects stale output after edits or reordering. Historical pronunciation overrides live in `scripts/search-pinyin/build.cjs`. Full or spaced pinyin, tone marks and `ü`/`v` are normalized only for the added event fallback (minimum four letters); Chinese/English, curated aliases and reign matching retain priority. Headline pinyin keys also span punctuation within titles. Exact pinyin keys rank ahead of partial pinyin matches. The normal atlas validation still runs without npm dependencies.

## Quick-Start Recipes: Adding Events & People

If you are not comfortable with Git or JSON, you can simply open an Issue with the **year, place, brief summary, and a verified primary source**, and maintainers can enter it for you. If you would like to open a PR directly, follow the three real examples below.

### Milestones vs. Landmark Events: Which One to Use?

| Aspect | Milestones (`milestones`) | Landmark Events (`PLACE_LANDMARK_EVENTS`) |
|---|---|---|
| File | Target dynasty's `milestones` array in `js/map_data.js` | `PLACE_LANDMARK_EVENTS` array in `js/lore_detail.js` |
| Scope & scale | Dynasty-wide or empire-wide chronological spine (a few dozen per dynasty: regime changes, capital moves, decisive battles, major territorial or institutional shifts) | City-level or regional historical-geographic landmarks (local battles, hydraulics, fortifications, pass sieges, frontier openings) |
| Where it appears | Right-hand **Key Events** chronicle, timeline stepping/playback, plus Place Genealogy, Polity Summary, Person Chronicles, and search | **Place Genealogy** (click a city/pass or double-click the map), **Polity Summary** (click a polity name), **Person Chronicles**, and search |
| English text | `milestones["<dynasty>:<year>"]` in `js/i18n_dict.js` | `en` and `siteEn` fields on the same entry |
| Reference key | `milestone:<dynasty>:<year>` in `data/sources/<dynasty>.json` | `event:<id>` in `data/sources/<dynasty>.json` |

If you are unsure which category fits best, compare against the granularity of existing `milestones` for that dynasty or open a brief Issue first.

### Recipe 1: Adding a Landmark Event (Most Common)

Using the real `nanbei:493` entry (Northern Wei moving its capital to Luoyang), edit 2 files:

1. Append one object to `PLACE_LANDMARK_EVENTS` in `js/lore_detail.js`:
   ```json
   {"id":"nanbei:493","dynastyKey":"nanbei","year":493,"coord":[112.45,34.62],"site":"洛阳","siteEn":"Luoyang","zh":"北魏孝文帝借南征之名自平城迁都洛阳，全面推行汉化改制","en":"Emperor Xiaowen of Northern Wei moves the capital from Pingcheng to Luoyang for Sinicization"}
   ```
   - `id` follows `<dynastyKey>:<year>`; append `b`, `c`, … if that dynasty+year already exists (use negative integers for BCE, e.g. `-350`);
   - `coord` is `[longitude, latitude]`;
   - optional `"persons": ["key"]` explicitly links the event to existing person keys.
2. Add the verified source in `data/sources/nanbei.json` (register the work key in `data/sources/works.json` first if it is not listed there yet):
   ```json
   "event:nanbei:493": [
     { "w": "weishu", "loc": "卷7下 高祖纪下 太和十七年九月仍定迁都之计，十月告行庙以迁都之意", "url": "https://zh.wikisource.org/wiki/魏書/卷7下" },
     { "w": "zztj", "loc": "卷138 齐纪四 永明十一年 魏主以南伐为名定迁都洛阳", "url": "https://zh.wikisource.org/wiki/資治通鑑/卷138" }
   ]
   ```

### Recipe 2: Adding a Major Milestone

Using the real `nanbei:534` entry (the Eastern/Western Wei split), edit 3 files:

1. Insert chronologically by `year` into the dynasty's `milestones` array in `js/map_data.js`:
   ```json
   {"year":534,"headline":"武川将宇文泰据长安，魏孝武帝西奔依之；高欢立孝静帝迁邺，东西魏分","site":"洛阳 · 邺 · 长安","coord":[114.351,36.301],"siteCoords":[[112.451,34.621],[114.351,36.301],[108.941,34.341]]}
   ```
   - each dynasty allows only one `milestone` per `year` (both `js/i18n_dict.js` and `data/sources/` key milestones by `<dynasty>:<year>`; if that year already has a milestone, merge into it or add to `PLACE_LANDMARK_EVENTS` instead);
   - `siteCoords` is optional and only needed when `site` joins multiple cities with `·`;
   - `eraRegime` is optional and used when the event's protagonist regime differs from the ruler of the pinned location (see §2 below).
2. Add the English headline and site in `js/i18n_dict.js` under `milestones`:
   ```json
   "nanbei:534": [
     "Wuchuan general Yuwen Tai holds Chang'an; Xiaowu flees to him as Gao Huan splits Wei at Ye",
     "Luoyang · Ye · Chang'an"
   ]
   ```
3. Add the verified source in `data/sources/nanbei.json`:
   ```json
   "milestone:nanbei:534": [
     { "w": "zztj", "loc": "卷156 梁纪十二 中大通六年二月、七月、十月", "url": "https://zh.wikisource.org/wiki/資治通鑑/卷156" }
   ]
   ```

### Recipe 3: Adding a Historical Figure

Before adding a person profile, please review the scope guidelines in §6 below (open a short Issue to confirm first, and do not pad `PLACE_LANDMARK_EVENTS` with routine personal postings just to reach a stop count). Using the real `gaohuan` (Gao Huan) entry, edit 3 files:

1. Register the search profile: place figures matching **5 or more** events (across `milestones` + `PLACE_LANDMARK_EVENTS`) in `PERSON_PROFILES` in `js/lore_core.js`; place figures matching **4 or fewer** events in `PERSON_PROFILES_LAZY` in `js/lore_detail.js`:
   ```json
   {"key":"gaohuan","zh":"高欢","en":"Gao Huan","courtesyZh":"字贺六浑 · 东魏权臣 · 北齐奠基者","courtesyEn":"Paramount General of Eastern Wei","dynastyKey":"nanbei","eraRegimes":["东魏","北魏"],"span":[496,547],"aliases":["高贺六浑","齐神武帝"],"evCount":6}
   ```
   - `eraRegimes` is optional and only used for figures under co-existing regimes in `REGIONAL_ERA_TRACKS`;
   - `evCount` must match the exact number of collected events (you can start with an estimate and let `node scripts/validate_atlas.js --fast` print the expected count).
2. Add matching tokens and bilingual biography in `js/lore_detail.js` under `PERSON_DETAILS`:
   ```json
   "gaohuan": {"tokens":["高欢"],"descZh":"字贺六浑，渤海蓨县人，世居怀朔镇，东魏权臣、北齐奠基者。起于北魏六镇军旅，信都起兵破尔朱氏后拥立孝静帝迁都邺城，与西魏宇文泰长期对峙东西；卒后子高洋建北齐，追尊神武皇帝。","descEn":"Styled Heliuhun, ancestral native of Tiao in Bohai raised at Huaishuo Garrison. Rising from the Six Garrisons revolts, he toppled the Erzhu clan, moved the Eastern Wei court to Ye, and battled Yuwen Tai, laying the foundation for Northern Qi."}
   ```
3. Add the verified source in `data/sources/persons.json`:
   ```json
   "person:gaohuan": [
     { "w": "beiqishu", "loc": "卷1–2 帝纪第一、二 神武上 神武下", "url": "https://zh.wikisource.org/wiki/北齊書/卷1" }
   ]
   ```

### 4-Step Check Before Opening a PR

```bash
node scripts/audit_sources.js --fix          # Canonicalize data/sources/ and rebuild js/milestone_sources.js
npm run build --prefix scripts/search-pinyin # Refresh js/event_pinyin.js (run the npm ci command above once first)
node scripts/audit_sources.js --check        # Confirm every new record has a reference
node scripts/validate_atlas.js               # Run the full validation suite before opening a PR (or --fast while iterating)
```

> Tip: if a new event mentions an existing core figure (or adds a `persons` tag), `validate_atlas.js` will report the exact updated `evCount` to put in `js/lore_core.js` or `js/lore_detail.js`.

## Historical & Cartographic Conventions

1. **Ancient Settlements (`settlements` in `js/map_data.js`)**:
   - Coordinates follow `[longitude, latitude]` order (`WGS-84` / `CGCS2000`);
   - Hierarchy tiers: `isCapital: true` = imperial or regional regime capital; default (`tier` omitted) = major prefecture/circuit seat or strategic garrison; `tier: 2` = secondary prefecture or frontier outpost (progressively revealed on zoom);
   - If a settlement was founded, renamed, or abandoned mid-dynasty, specify `appear` and/or `vanish` years;
   - Every pre-modern settlement must include a concise historical `remark` (and its English translation in `js/i18n_dict.js`).
2. **Imperial Eras & Reigning Monarchs (`js/lore_core.js`)**:
   - Imperial era spans (`CHINESE_ERA_SPANS`) and regional era tracks (`REGIONAL_ERA_TRACKS`) reside in `js/lore_core.js` (while landmark events, journeys, city lore, and polity profiles reside in `js/lore_detail.js`). When adding or correcting reign dates, cross-check against standard chronological tables (*Zhongguo Lishi Jinian Biao*).
   - `CHINESE_ERA_SPANS` is the single reference chronology shown on the timeline and follows the *Zizhi Tongjian* convention (Cao Wei for the Three Kingdoms, Eastern Jin for the Sixteen Kingdoms, the Southern Dynasties for the Northern & Southern Dynasties, the Central Plains Five Dynasties, and Song alongside Liao/Jin/Xia). Co-existing regimes that kept their own eras (Shu Han, Sun Wu, the Northern Dynasties, Western Liang, Chen after 581, Liao, Jin, Western Xia, and Kublai's Yuan) live in `REGIONAL_ERA_TRACKS`; events are labeled with the era of the regime ruling their location.
   - If a milestone's subject is not the regime holding its pinned location (e.g. a Song–Jin treaty pinned on the Jin side of the border), set `"eraRegime": "reference"` or a `REGIONAL_ERA_TRACKS` regime name on that milestone in `js/map_data.js`.
3. **Historical Polities & Regional Boundaries (`data/atlas/`)**:
   - Edit the GeoJSON sources in `data/atlas/`, then rebuild. `js/atlas_snapshots.js` and `js/atlas_boot.js` are generated; do not edit them by hand.
     ```bash
     node scripts/build_atlas.js           # Normalize formatting and rebuild both bundles
     node scripts/build_atlas.js --check   # CI: sources formatted and bundles up to date
     ```
   - Each snapshot is `data/atlas/<dynasty>/<snapshotKey>.geojson` (e.g. `zhanguo/s_zhanguo_b.geojson`): a FeatureCollection whose `snapshot` member holds the caption, note and the `polities` / `prefectures` / `regions` feature lists, in display order. A bare id such as `"燕"` names a feature in the same file; `"s_zhanguo_a/齐"` names a feature defined in another snapshot (ids therefore never contain `/`). Each feature is stored once, in the earliest snapshot that uses it, so editing it changes every snapshot that references it; to change a border for one phase only, copy the feature into that snapshot's file under a new id and point the list at it.
   - Coordinates are `[longitude, latitude]` with at most two decimals; the build closes rings and drops repeated points. A new snapshot must also be added to `order` in `data/atlas/index.json` (`boot` lists the snapshots bundled for first paint).
   - Historical frontiers (especially across steppe confederations, *Jimi* protectorates, Tubo, and the Western Regions) were dynamic transition zones rather than modern surveyed borders. When proposing boundary adjustments, please cite the reference atlas sheet in your PR description (e.g., Tan Qixiang's *The Historical Atlas of China* / 《中国历史地图集》 volume and plate).
   - Shared borders between adjacent polities or circuits should share vertex chains so boundaries remain gap-free and overlap-free at high zoom. CI counts, per snapshot, the vertices and edge midpoints where core polities (`main` / `rival` / `protectorate`; `neighbor` is excluded) overlap or leave a gap of under ~4 km, and fails if any count rises above `data/atlas/topology_baseline.json`. The baseline only goes down:
     ```bash
     node scripts/audit_topology.js                       # Worst snapshots
     node scripts/audit_topology.js --details s_tang_d2   # Mismatched polity pairs in one snapshot
     node scripts/audit_topology.js --update              # After fixing borders: lower the baseline and commit it
     ```
   - Prefectures (郡 / 州 / 府) of one snapshot should not overlap each other and should stay inside the snapshot's core polities. The map clips prefecture and first-level region lines to those polities, so overreach never shows, but CI still counts it on a 0.05° grid (overlapping cells, cells outside every core polity) and fails if any count rises above `data/atlas/prefecture_baseline.json`:
     ```bash
     node scripts/audit_prefectures.js                      # Worst snapshots
     node scripts/audit_prefectures.js --details s_xihan_a  # Overlapping pairs and prefectures outside the polities
     node scripts/audit_prefectures.js --update             # After fixing prefectures: lower the baseline and commit it
     ```
   - `scripts/repair_topology.js` fixes sliver gaps and shallow overlaps (under ~3 km) automatically. Polities are ranked `main` > `rival` > `protectorate`, then by area; lower-ranked borders snap onto higher-ranked ones and both sides get the same vertex chain. A change that would make any other snapshot sharing the feature worse, add spikes or pinch points to a border, or move a piece of territory wider than ~6 km, is skipped and reported. Deeper mismatches are listed for manual fixing.
     ```bash
     node scripts/repair_topology.js wudai           # Dry run for a dynasty directory (or snapshot keys)
     node scripts/repair_topology.js wudai --write   # Rewrite sources, rebuild bundles, lower the baseline
     ```
4. **References (`data/sources/`)**:
   - References live in `data/sources/`, keyed by record (`milestone:tang:630`, `event:tang:692b`, `journey:<key>:<year>`, `person:<key>`). Works are registered once in `data/sources/works.json`. The site never loads these files; `audit_sources.js --fix` derives `js/milestone_sources.js` from the milestone references, a small lazy file behind the source line in the Chinese chronicle pane. Adding references does not affect first paint. Format details are in [`data/sources/README.md`](data/sources/README.md).
   - Records that existed before the reference audit are grandfathered in `data/sources/baseline.json`. **A new milestone, landmark event, journey stop or person must come with at least one reference**, and CI fails otherwise. Settlements need no reference. Each landmark event has a permanent `id` (`<dynasty>:<year>`, plus a letter b, c, … when taken); never change an existing id.
   - **Every reference must be checked by a person against the cited work.** Do not add references generated by an AI tool without checking them: a wrong chapter is worse than no reference. Cite (work, chapter / page); do not copy passages.
     ```bash
     node scripts/audit_sources.js                # Coverage
     node scripts/audit_sources.js --by-dynasty   # Coverage per dynasty
     node scripts/audit_sources.js --fix          # Sort keys into canonical form; regenerate js/milestone_sources.js
     node scripts/audit_sources.js --update       # After adding references: shrink the baseline and commit it
     node scripts/check_sources.js --changed      # Optional, needs network: check your references against the cited pages
     ```
5. **Event Storyline Sandtables (`isStory: true`, `?event=<key>`)**:
   - When adding an Event Storyline sandtable (such as `anshi` for the An Lushan Rebellion or `jingkang` for the Jingkang Catastrophe), complete all 5 touchpoints below (enforced by `scripts/tests/suite_search_runtime.js`):
     1. **Search Profile & 2-Char Stem Alias (`js/lore_core.js`)**: Register an `"isStory": true` entry in `PERSON_PROFILES` with an explicit starting `"dynastyKey"`, `"span"`, `"evCount"`, and `"aliases"` that include the full title, a **2-character Chinese stem** (e.g., `"安史"`, `"靖康"`, `"赤壁"`, `"楚汉"`), pinyin, and English names so bare 2-character queries rank `kind: "story"` first.
     2. **Single Canonical `[始末]` Badge (`js/app.js`)**: In `_findStoryForMilestone`, map the storyline to **exactly one** canonical milestone (`<dynastyKey>:<year>`, e.g., `'tang:755'`, `'beisong:1127'`). Each storyline must expose a single `[始末]` badge across the entire chronicle—never attach duplicate badges to multiple milestones for the same event.
     3. **Two-Camp Sandtable & Cross-Dynasty Stops (`js/lore_detail.js`)**: Define `"camps"` (two contrasting faction palettes) and chronological `"stops"` in `PERSON_DETAILS` (the detail map that is merged into `PERSON_PROFILES` on load), keyed by the storyline's `PERSON_PROFILES` key. For cross-dynasty storylines, set `"dynastyKey"` on each stop and `"isMapChange": true` on territorial transitions; when a converging prong in `"prongs"` originates from an earlier stop, set `"fromStopIdx"` so it reuses that stop's numbered bead rather than spawning a duplicate origin dot.
     4. **Pinyin Index Sync**: Regenerate `js/event_pinyin.js` with `npm run build --prefix scripts/search-pinyin` (after `npm ci --prefix scripts/search-pinyin --ignore-scripts --no-audit --no-fund`), the same isolated build tool described under *Rebuilding Event Pinyin Search Keys* above.
     5. **Primary Source Reference (`data/sources/persons.json`)**: Add a verified primary-source reference for `person:<key>`.
6. **Person Profiles & Landmark Event Scope (`PERSON_PROFILES`, `PLACE_LANDMARK_EVENTS`)**:
   - **Atlas first, not a biographical encyclopedia**: `jiangshan-map` is a historical-geographic atlas, so person chronicles exist to connect major geographic events already grounded on the map rather than to catalog every notable literary or cultural figure. With the core roster now around 200 profiles, new person additions are selective.
   - **No event padding for person chronicles**: New person profiles should draw primarily from existing `milestones` and `PLACE_LANDMARK_EVENTS`. Any newly added `PLACE_LANDMARK_EVENTS` entry must stand on its own as a meaningful historical-geographic landmark for that place (territorial shifts, major battles, hydraulics/fortifications, institutional reforms, or transport/frontier milestones)—do not insert routine personal career postings, local literary gatherings, or single-work composition notes just to reach a minimum stop count.
   - **Geographic reach & non-duplication**: Prefer figures with broad multi-region movement or geopolitical footprint across the national map (generally spanning 3+ distinct provincial/circuit-level regions). Figures whose lives stayed largely within a single city or adjacent localities carry limited map-scale narrative value. Likewise, avoid roster-completion series that expand disciples, schoolmates, or peer literary circles around an already-featured anchor figure.
   - **Selective exceptions & open discussion**: These are editorial guidelines rather than a hard freeze—maintainers may relax them selectively for figures that fill a genuine regional, frontier, or thematic gap. Please open a short Issue to discuss a proposed person profile before putting time into full sourcing and tests.
   - **Better outlets for themed routes & high-impact contributions**: Themed literary or local itineraries can be shared directly via multi-stop `?place=<stop1>,<stop2>,...` deep links without expanding the core bundle. Contributions with the highest impact on the atlas right now are primary-source citations in `data/sources/` (shrinking `data/sources/baseline.json`), historical border/prefecture topology fixes in `data/atlas/`, and coordinate/date/translation corrections for existing records.
