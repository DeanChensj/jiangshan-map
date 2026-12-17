<div align="center">

# Chronicles of the Realm · 江山时序

<p>
  <strong>English</strong> · <a href="README_ZH.md">简体中文 (Chinese)</a> · <a href="README_ZH_HANT.md">繁體中文 (Traditional Chinese)</a> · <a href="README_JA.md">日本語 (Japanese)</a>
</p>

<p><strong>An interactive historical atlas of China (403 BCE – Present) — scrub through time, trace ancient cities, and walk in the footsteps of history.</strong></p>

<p><a href="https://deanchen.me/jiangshan-map/?lang=en"><strong>Play Live Demo (English UI) → deanchen.me/jiangshan-map</strong></a></p>

<p>
  <a href="https://www.star-history.com/DeanChensj/jiangshan-map">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/badge?repo=DeanChensj/jiangshan-map&type=trending&theme=dark" />
      <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/badge?repo=DeanChensj/jiangshan-map&type=trending" />
      <img alt="GitHub Trending · Repository of the Day #1" src="https://api.star-history.com/badge?repo=DeanChensj/jiangshan-map&type=trending" height="44" />
    </picture>
  </a>
</p>

<p>
  <a href="https://deanchen.me/jiangshan-map/?lang=en">
    <img src="assets/hero_demo_en.webp" alt="Chronicles of the Realm — 15s Interactive Overview (Warring States Unification, 2,400-Year Dynastic Scrubbing, Chang'an Place Genealogy & Su Shi's Exile Route)" width="100%" />
  </a>
</p>

</div>

---

## Why It's Fun to Explore

Have you ever wondered while reading Chinese history or classical poetry:
- *"Where on today's map are Jiankang (the Six Dynasties capital), Huangzhou (where Su Dongpo wrote the Red Cliffs Rhapsody), Languan Pass in the Qinling Mountains (where Han Yu halted in the snow), or Zhuxianzhen (Yue Fei's northern frontier)?"*
- *"How many names did Chang'an hold across two millennia, and what pivotal events unfolded on that soil?"*
- *"How did China's borders evolve step by step—from the Partition of Jin (403 BCE) that opens the Zizhi Tongjian, Qin's unification, Han's Hexi Corridor, High Tang's Anxi Protectorate, and Yuan's Xuanzhengyuan in Tibet, to the 1881 recovery of Ili and the 20th-century shift from the 'Begonia Leaf' (秋海棠) map to the 'Rooster' (雄鸡) map?"*

**Chronicles of the Realm (`jiangshan-map`)** distills **2,400+ years** across **18 historical periods** into a single interactive parchment atlas—featuring **200+ multi-stage territorial and prefecture snapshots**, **ancient cities**, **strategic mountain passes**, **poetic and battlefield landmarks**, **chronological milestones**, and **reigning monarchs & imperial eras**. No heavy print atlases needed—drag the timeline and click any city to travel through space and time.

---

## Core Features

### 1. Time-Scrubbing Atlas: Realms, Monarchs & Ghost Borders

- **Multi-Polity Confrontations**: From the Seven Warring States (Qin, Chu, Qi, Yan, Zhao, Wei, Han) alongside Zhou, Yue, Ba-Shu, Zhongshan, and Yiqu, to the Three Kingdoms warlords (Yuan Shao, Cao Cao, Liu Bei, Sun Quan, Gongsun's Liaodong), Northern & Southern Dynasties, Five Dynasties & Ten Kingdoms, and Song, Liao, Western Xia, Dali, Jin, and the Mongols—rendered side-by-side in high-contrast parchment hues. Hover over any polity in the bottom-left legend to highlight it, or click to view its profile (lifespan, capitals, short history) and zoom to its territory.
- **Dashed "Ghost Boundary Diffs"**: Click any milestone or phase dot to switch maps and reveal the previous stage's dashed vermilion **Ghost Boundary Diff**, making territorial gains and losses immediately legible—from Qin's conquest of Ba-Shu (316 BCE), Tang's Four Garrisons of Anxi (648 CE), and Yuan's Xuanzhengyuan in Tibet (1288 CE), to Ming–Qing transitions, the 1881 recovery of Ili, and the 1945 retrocession of Taiwan / 1946 shift from the **"Begonia Leaf" (秋海棠)** to the **"Rooster" (雄鸡)** map.
- **Reigning Monarchs & Primary Sources**: The bubble above the timeline displays the reigning monarch (e.g., `100 BCE · Western Han · Emp. Wu`, `630 CE · Tang · Emp. Taizong`, `1700 CE · Qing · Kangxi Emp. (Shengzu)`), while the Chinese UI also shows the regnal era year (`唐太宗·贞观四年`) and classical source citations below selected milestones (e.g., `据《后汉书》卷 88`).
- **Ancient Prefecture Hover & Modern Province Overlay**: First-level divisions (Commanderies, Circuits, Routes, Provinces) use deduplicated **Parchment Casing** borders. Zoom in and hover over any prefecture (e.g., Ming `Yingtian Fu` or Three Kingdoms `Jingzhou`) to inspect its jurisdiction and modern province equivalent. Toggle `Provinces` (on by default) and `Prov. Names` in the top-right **Layers** menu.
- **Dynamic Rivers, Lakes, Engineering Works & Coastlines**: Yellow River shifts, ancient lakes (*Yunmeng Marsh*, *Lop Nur / Puchanghai*), Warring States/Qin/Han/Ming Great Walls, Grand Canals, the Silk Road, Zheng He's maritime routes, and coastlines (Bohai Gulf, northern Jiangsu, Yangtze estuary, Pearl River Delta) update in sync with each era.
- **Zoomable, Territory-Only Timeline & Voice Narration**: Drag either end handle of the timeline inward to focus on short eras (double-click to reset); turn off **Events** in **Layers** to step only where territory changes. Toggle narration next to the play button to read out each year, event, or person stop using your browser's speech synthesis.

> [Try It Live: Ming Yongle 13 (1415 CE) · Two Capitals, Thirteen Provinces & "Yingtian Fu" Inspection →](https://deanchen.me/jiangshan-map/?year=1415&zoom=1.75&center=115.8,33.2&hover=Yingtian%20Fu&lang=en)

![Ming Dynasty 1415 CE · Yingtian Fu Hover Preview](assets/preview_1415_ming_yingtian_en.webp)

### 2. Trace Place: 2,400 Years of Any City or Pass

Click any ancient city or mountain pass (or double-click anywhere on the map) to open its **Trace Place** genealogy card:
- **Lore Banner & 18-Era Administrative Genealogy**: Read a curated poetic epigraph and historical biography at the top, then trace every name and jurisdiction shift across all 18 eras—from Warring States and Qin commanderies to Tang circuits, Song routes, Ming/Qing prefectures, and modern municipalities, marked with `Capital` badges.
- **Site-Specific Landmark Events**: Inspect major events tied directly to that spot (*Shang Yang's Reforms* at Xianyang, *Guan Yu Flooding the Seven Armies* at Fancheng, *Xuanwu Gate Incident* at Chang'an, *Yue Fei's Martyrdom* at Lin'an). Click **`Chronicles`** at the top-right of the card to filter for eras with events, and click any event to jump to that year.
- **Strategic Passes & Literary Landmarks**: Famous passes (*Hangu Pass*, *Tongguan*, *Jianmen Pass*, *Yanmen Pass*, *Yumen Pass*, *Yangguan*, *Shanhai Pass*) appear with *Hanque* gatehouse icons and terrain notes alongside battlefields and literary sites (*Red Cliffs*, *Gaixia*, *Wuzhang Plains*, *Orchid Pavilion*, *Yueyang Tower*, *Pavilion of Prince Teng*, *Languan Pass*, *Loulan*, *Lop Nur*, *Issyk-Kul*).

> [Try It Live: High Tang Kaiyuan 29 (741 CE) · Open Chang'an's 2,400-Year Genealogy Card →](https://deanchen.me/jiangshan-map/?year=741&place=Chang'an&lang=en)

![High Tang 741 CE · Chang'an Trace Place & Key Events](assets/preview_741_tang_trace_en.webp)

### 3. Person Chronicles, Multi-Person Intersections & Event Storylines

Open the top-left **Universal Search Box** (featuring two rotatable Event Storyline & Figure examples plus quick chips `Chang'an / Hangu Pass / Zhenguan / Jiankang`) to explore **Person Chronicles (`点人溯事`)** in three modes:
- **Curated Historical Journeys & National Relics**: Walk stop-by-stop through **10 curated journeys** (**Zhang Qian**, **Huo Qubing**, **Zhuge Liang**, **Liu Yu**, **Xuanzang**, **Li Bai**, **Du Fu**, **Su Shi**, **Wang Yangming**, **Xu Xiake**) and **2 national relics** (**Heirloom Seal of the Realm**, *Along the River During the Qingming Festival*)—or search any monarch, general, or poet (`Cao Cao`, `Sima Qian`, `Yue Fei`, `Zheng He`).
- **Multi-Person Chronicles**: Enter 2–3 names (e.g., `Li Bai, Du Fu, Gao Shi` or `Cao Cao, Liu Bei, Sun Quan`) to merge their journeys onto one color-coded timeline. A co-lifespan ruler marks overlapping years, same-year encounters link across the map, and the **`Shared N`** pill isolates shared stops.
- **Event Storylines (Two-Camp Sandtable)**: Follow **8 major campaigns and crises** stop-by-stop with opposing sides in contrasting colors—including *Qin's Conquest of the Six States*, *Chu–Han Contention*, *Battle of Red Cliffs*, *An Lushan Rebellion*, *Jingkang Catastrophe*, *Jingnan Campaign*, *Taiping Rebellion*, and *The Long March*—watching troop advances and dynastic borders shift at each step.

Stepping through stops (`‹ / ›`, `← / →`, or `Space` to autoplay) updates **the timeline year, reigning monarch, imperial era, and dynastic territories in sync**, highlighting the active arc alongside primary-source excerpts and site-specific poems.

> [Try It Live: Su Dongpo's Life & Exile Across Song China (1037–1101 CE) →](https://deanchen.me/jiangshan-map/?person=sushi&lang=en)

![Person Chronicle · Su Shi's Life & Exile Route](assets/preview_journey_sushi_en.webp)

### 4. Map Quizzes: Ancient Place Pinpoint & Era Guess

Test your grasp of Chinese historical geography via the **`Quiz`** dropdown in the top toolbar (or search `quiz` in the **Universal Search Box** for **`Map Pinpoint · Ancient Place Quiz`**):
- **Pinpoint (`?quiz=locate`)**: City labels vanish across a 5-round progressive deck. Read the **dynastic historical clue**, drop your pin on the blind map, click **`Confirm ↵`** to reveal concentric distance score rings, and earn an imperial court title—such as **Grand Historian · Master of the Realm**, **Director of Prefectures**, or **Prefectural Aide**—plus a shareable **Scorecard Poster**.
- **Era Guess (`?quiz=era`)**: A 5-round blind-map chronology challenge with all polity names hidden. Infer the dynasty and year from borders, rivers, and capitals alone; drag the precision timeline ruler to lock in your answer (with an optional `-5 pts` historical clue), earn Hanlin ranks (**Hanlin Academician · Master of Eras**, **Hanlin Compiler**, etc.), and export your Scorecard Poster.

> Try It Live: [Pinpoint Challenge (Western Han, 100 BCE) →](https://deanchen.me/jiangshan-map/?year=-100&quiz=locate&lang=en) · [Era Guess Challenge →](https://deanchen.me/jiangshan-map/?quiz=era&lang=en)

![Western Han 100 BCE · Map Pinpoint Challenge Preview](assets/preview_quiz_challenge_en.webp)

### 5. Further Reading: Topic Guides

Prefer reading over dragging the map? The [**Topic Guides**](https://deanchen.me/jiangshan-map/topics/) (in Chinese) turn the atlas into browsable, searchable static essays covering major event storylines, poetic routes, famous battles, 18-era territorial shifts, and biographies of figures, cities, and passes—every year, place, and person jumps straight back to the matching map view.

---

## Keyboard Shortcuts, Deep Links & Embeds

### Keyboard Shortcuts

| Key / Action | Effect |
| :--- | :--- |
| **`/`** or **`Cmd/Ctrl + K`** | Focus the **Universal Search Box**: search **historical figures** (`Qin Shi Huang`/`Zhang Qian`/`Su Shi`), **ancient & modern cities** (`Xianyang`/`Chang'an`/`Luoyang`/`Kaifeng`), **reigning monarchs** (`Emperor Wu of Han`/`Taizong of Tang`/`Liu Che`/`Li Shimin`), **imperial eras** (`Zhenguan`/`Yongle`/`Kangxi`), **landmarks & battlefields** (`Red Cliffs`/`Wuzhang Plains`/`Languan`/`Lanting`), **mountain passes** (`Hangu Pass`/`Jianmen Pass`/`Yumen Pass`), **historical events**, or the **Ancient Place Quiz** |
| **`←` / `→`** or **`‹ / ›`** | Step to the previous / next historical phase, milestone, or person stop (`Shift + ← / →` steps by `10` years) |
| **`Space`** | Auto-play / pause timeline evolution (or auto-advance stops in Person Chronicle mode) |
| **`Esc`** | Close active cards/popups, clear search highlights, or exit custom multi-stop routes |
| **`Click city` / `Double-click map`** | Open the 18-era **Trace Place & Key Events** genealogy card |
| **`Hover / Click legend swatch`** | Hover to isolate a polity's territory; click to open its profile and zoom to it |

### Shareable Deep Links

Append query parameters to share any historical moment, battle, city genealogy, or route (`place=` accepts both English and Chinese names):
- **Year or territorial shift**: [`?year=-403&lang=en`](https://deanchen.me/jiangshan-map/?year=-403&lang=en) (Partition of Jin) / [`?year=-121&lang=en`](https://deanchen.me/jiangshan-map/?year=-121&lang=en) (Hexi Corridor) / [`?year=648&lang=en`](https://deanchen.me/jiangshan-map/?year=648&lang=en) (Anxi Protectorate) / [`?year=1288&lang=en`](https://deanchen.me/jiangshan-map/?year=1288&lang=en) (Yuan Tibet) / [`?year=1881&lang=en`](https://deanchen.me/jiangshan-map/?year=1881&lang=en) (Recovery of Ili) / [`?year=1945&lang=en`](https://deanchen.me/jiangshan-map/?year=1945&lang=en) (Retrocession of Taiwan)
- **Famous battle**: [`?year=-260&place=Changping&lang=en`](https://deanchen.me/jiangshan-map/?year=-260&place=Changping&lang=en) (Changping) / [`?year=208&place=Red%20Cliffs&lang=en`](https://deanchen.me/jiangshan-map/?year=208&place=Red%20Cliffs&lang=en) (Red Cliffs) / [`?year=383&place=Fei%20River&lang=en`](https://deanchen.me/jiangshan-map/?year=383&place=Fei%20River&lang=en) (Fei River)
- **City or pass genealogy**: [`?year=741&place=Chang'an&lang=en`](https://deanchen.me/jiangshan-map/?year=741&place=Chang'an&lang=en) (Chang'an / Xi'an) / [`?year=1415&place=Yingtian%20Fu&lang=en`](https://deanchen.me/jiangshan-map/?year=1415&place=Yingtian%20Fu&lang=en) (Jiankang / Yingtian / Nanjing) / [`?year=819&place=Languan%20Pass&lang=en`](https://deanchen.me/jiangshan-map/?year=819&place=Languan%20Pass&lang=en) (Languan Pass)
- **Custom poetic / campaign route**: [`?year=763&place=剑外,巴峡,巫峡,襄阳,洛阳&lang=en`](https://deanchen.me/jiangshan-map/?year=763&place=剑外,巴峡,巫峡,襄阳,洛阳&lang=en) (Du Fu, 763 CE) / [`?year=1079,1080,1094,1097&place=湖州,黄州,惠州,儋州&lang=en`](https://deanchen.me/jiangshan-map/?year=1079,1080,1094,1097&place=湖州,黄州,惠州,儋州&lang=en) (Su Shi's exiles)
- **Person chronicle**: [`?person=zhangqian&lang=en`](https://deanchen.me/jiangshan-map/?person=zhangqian&lang=en) (Zhang Qian) / [`?person=zhugeliang&lang=en`](https://deanchen.me/jiangshan-map/?person=zhugeliang&lang=en) (Zhuge Liang) / [`?person=liuyu&lang=en`](https://deanchen.me/jiangshan-map/?person=liuyu&lang=en) (Liu Yu) / [`?person=xuanzang&lang=en`](https://deanchen.me/jiangshan-map/?person=xuanzang&lang=en) (Xuanzang) / [`?person=libai&lang=en`](https://deanchen.me/jiangshan-map/?person=libai&lang=en) (Li Bai) / [`?person=sushi&lang=en`](https://deanchen.me/jiangshan-map/?person=sushi&lang=en) (Su Shi) / [`?person=wangyangming&lang=en`](https://deanchen.me/jiangshan-map/?person=wangyangming&lang=en) (Wang Yangming)
- **Multi-person & event storylines**: [`?person=libai,dufu&lang=en`](https://deanchen.me/jiangshan-map/?person=libai,dufu&lang=en) / [`?person=caocao,liubei,sunquan&lang=en`](https://deanchen.me/jiangshan-map/?person=caocao,liubei,sunquan&lang=en) / [`?event=qintongyi&lang=en`](https://deanchen.me/jiangshan-map/?event=qintongyi&lang=en) / [`?event=chuhan&lang=en`](https://deanchen.me/jiangshan-map/?event=chuhan&lang=en) / [`?event=chibi&lang=en`](https://deanchen.me/jiangshan-map/?event=chibi&lang=en) / [`?event=anshi&lang=en`](https://deanchen.me/jiangshan-map/?event=anshi&lang=en) / [`?event=jingkang&lang=en`](https://deanchen.me/jiangshan-map/?event=jingkang&lang=en) / [`?event=changzheng&lang=en`](https://deanchen.me/jiangshan-map/?event=changzheng&lang=en)
- **Quizzes & UI language**: [`?year=-100&quiz=locate&lang=en`](https://deanchen.me/jiangshan-map/?year=-100&quiz=locate&lang=en) · [`?quiz=era&lang=en`](https://deanchen.me/jiangshan-map/?quiz=era&lang=en) · [`?lang=zh-tw`](https://deanchen.me/jiangshan-map/?lang=zh-tw) · [`/`](https://deanchen.me/jiangshan-map/)

### Embed in Your Page

Embed any atlas view into a blog post, Notion page, or course site by appending `&embed=1` to the URL:

```html
<iframe
  src="https://deanchen.me/jiangshan-map/?embed=1&year=1104&trace=101.778,36.617&from=1072&to=1126&lang=en"
  width="100%" height="480" loading="lazy" style="border:0"
  title="Chronicles of the Realm · 1104 CE, Northern Song"></iframe>
```

Embed mode hides site chrome and retains the map, a compact timeline, a title chip, an "Open in Jiangshan Atlas ↗" link, and an approximate-border note. Readers click once to pan/zoom so page scrolling never gets trapped.

| Parameter | Effect |
| :--- | :--- |
| `embed=1` | Enable embed mode (required) |
| `year`, `polity`, `place`, `person`, `event`, `stop`, `trace`, `lang` | Same behavior as share links above |
| `from=1072&to=1126` | Restrict and zoom the timeline to a specific year range |
| `lock=1` | Lock the map to `year` and hide the timeline |
| `autoplay=1` | Autoplay a `person` trajectory or the timeline |

*(WeChat Official Accounts, Zhihu, and Xiaohongshu block iframes; share the plain link there instead.)*

---

## AI Agent, MCP & LLM Integration

**Chronicles of the Realm** works out of the box as a **historical-geography visualization engine for LLMs, MCP Clients, and AI Agents**. Models **never need to guess coordinates**—extract **`year`** and **`place`** from any poem or historical passage, and the atlas resolves ancient/modern names, frames the camera, renders borders or multi-stop arcs, and opens the **Trace Place** card:

- **Machine-Readable Spec**: [`llms.txt`](llms.txt)
- **Zero-Dependency Local MCP Server (`stdio`)**: [`scripts/mcp_server.js`](scripts/mcp_server.js) (`<5ms` offline response, zero npm dependencies) — exposes `inspect_place({ year, place, lang? })`, `inspect_person({ person, stop?, lang? })`, and `search_atlas({ query, limit?, lang? })`:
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
- **Ready-to-Use Agent Skill**: [`skills/jiangshan-atlas/SKILL.md`](skills/jiangshan-atlas/SKILL.md) (with zero-dependency CLI renderer [`skills/jiangshan-atlas/scripts/jiangshan.py`](skills/jiangshan-atlas/scripts/jiangshan.py)):
  ```bash
  # Install into Claude Code / Gemini CLI global skills directory:
  mkdir -p ~/.claude/skills ~/.gemini/config/skills && cp -r skills/jiangshan-atlas ~/.claude/skills/ && cp -r skills/jiangshan-atlas ~/.gemini/config/skills/
  ```

### 1. Zero-Coordinate Dual-Parameter URL Protocol (0D / 1D / 4D)

| Mode | Example URL | Automatic Rendering Behavior |
| :--- | :--- | :--- |
| **Single-Point Pinpoint (0D)** | [`?year=819&place=蓝关&lang=en`](https://deanchen.me/jiangshan-map/?year=819&place=蓝关&lang=en)<br>*(Han Yu's 819 CE exile poem at Languan Pass)* | Jumps to Tang Yuanhe 14 (819 CE), drops a pin on Languan Pass in the Qinling Mountains, and opens its 2,400-year genealogy card |
| **Same-Year Multi-Stop Route (1D)** | [`?year=763&place=剑外,巴峡,巫峡,襄阳,洛阳&lang=en`](https://deanchen.me/jiangshan-map/?year=763&place=剑外,巴峡,巫峡,襄阳,洛阳&lang=en)<br>*(Du Fu's 763 CE homeward poem)* | Plots numbered vermilion arcs `1` → `5` across the 763 CE Tang map and auto-fits the viewport |
| **Multi-Year Space-Time Route (4D)** | [`?year=1079,1080,1094,1097&place=湖州,黄州,惠州,儋州&lang=en`](https://deanchen.me/jiangshan-map/?year=1079,1080,1094,1097&place=湖州,黄州,惠州,儋州&lang=en)<br>*(Su Shi's career across Huzhou, Huangzhou, Huizhou & Danzhou)* | Pairs `year[i]` with `place[i]` and switches the underlying dynastic map whenever you click a stop |

### 2. CLI One-Command Screenshot & JSON Lookup

```bash
# Single-point landmark screenshot
python3 skills/jiangshan-atlas/scripts/jiangshan.py --year 819 --place 蓝关 --out /tmp/languan_819.png

# Same-year multi-stop trajectory screenshot
python3 skills/jiangshan-atlas/scripts/jiangshan.py --year 763 --place 剑外,巴峡,巫峡,襄阳,洛阳 --out /tmp/dufu_763.png

# Multi-year space-time trajectory screenshot
python3 skills/jiangshan-atlas/scripts/jiangshan.py --year 1079,1080,1094,1097 --place 湖州,黄州,惠州,儋州 --out /tmp/sushi_exile.png
```

### 3. Browser JavaScript API (`window.atlasAPI`) & WebMCP (`navigator.modelContext`)

In browser automation (Playwright) or WebMCP-enabled AI browsers (`navigator.modelContext`), the page registers `jiangshan_locate`, `jiangshan_inspect`, and `jiangshan_open_person`, and exposes `window.atlasAPI`:
- `window.atlasAPI.locate({ year, place, zoom? })` — navigate to a point or multi-stop route and return structured metadata.
- `window.atlasAPI.inspect({ year, place, person?, stop? })` — read-only query returning polity, prefecture, modern province/city, leg distances, person events, and canonical URL.
- `window.atlasAPI.resolvePlace(place, year?)` — resolve ancient and modern names for cities, passes, landmarks, and battlefields.
- `window.atlasAPI.openPerson(person, stop?)` & `window.atlasAPI.search(query)` — open a person chronicle or search across the atlas.

---

## Run Locally & Docker

### Static HTTP Server

Zero build steps or runtime dependencies—clone and serve with any static server, then open `http://localhost:8000`:

```bash
git clone https://github.com/DeanChensj/jiangshan-map.git
cd jiangshan-map
python3 -m http.server 8000
```

*(Static topic guides under `topics/` are generated on deploy; run `node scripts/build_seo_topics.js --html-only` first if you want to browse `/topics/` locally.)*

### Docker

Build and start locally with Docker Compose, then open `http://localhost:8008` (mapped in `docker-compose.yml`, not published to a registry):

```bash
docker compose up -d --build
```

- Change port: edit `ports` in `docker-compose.yml` (e.g. `"9000:80"`) and re-run `docker compose up -d`.
- Without Compose: `docker build -t jiangshan-map:latest . && docker run -d -p 8008:80 --name jiangshan-map jiangshan-map:latest`.

<details>
<summary>Docker image build layout & excluded files</summary>

The `Dockerfile` uses a two-stage build: `node:20-alpine` builds static `topics/*.html` pages, and `nginx:alpine` serves only the runtime static assets (`index.html`, `assets/`, `css/`, `js/`, `geojson/`, `topics/`, and metadata files) from `/usr/share/nginx/html`. `.dockerignore` excludes `.git`, `.github`, `docs/`, `skills/`, `workers/`, non-runtime `data/` and `scripts/` subdirectories, Markdown files, `geojson/demo.html`, and README demo media (`assets/hero_demo_*.webp`, `assets/preview_*.webp`).

</details>

---

## GeoJSON Export (Leaflet / MapLibre / QGIS)

The app ships geometry as compact topology-deduplicated VLQ bundles. To generate standard RFC 7946 GeoJSON (EPSG:4326) locally under `geojson/` (403 BCE – 1948 CE; modern provinces and post-1948 years excluded):

```bash
node scripts/export_geojson.js                      # or: node scripts/export_geojson.js <outDir>
node scripts/export_geojson.js --with-prefectures   # include CHGIS-derived prefecture layer (local academic use only; do not redistribute)
```

- `snapshots/<id>.geojson` — one file per territorial phase; features include `bbox`, `layer` (`polity` / `region`, plus `prefecture` with `--with-prefectures`), `title`, `title_en`, `category`, `tint`, `anchor`.
- `index.json` — dynasty phases (`from` / `to`, negative = BCE, no year 0) and matching snapshot filenames.
- `corridors.geojson` (walls, canals, roads, sea routes), `settlements.geojson`, `milestones.geojson`, `neighbors.geojson`, and `modern/` (rivers, lakes, hydro labels with `appear` / `vanish` years).

Use [`geojson/jiangshan-locate.js`](geojson/jiangshan-locate.js) for single-snapshot point-in-polygon lookups without loading all phases:

```js
const atlas = JiangshanLocate.create(); // or create({ base: '<url of geojson/>' })
const hit = await atlas.locate(118.78, 32.06, 1415); // lon, lat, year
hit.polity.properties.title;     // 明
hit.region.properties.title;     // 南直隶
hit.prefecture;                  // null unless exported with --with-prefectures (then 应天府)
```

Serve the repo (`python3 -m http.server 8000`) and open `http://localhost:8000/geojson/demo.html` (or `demo.html?year=1415&lon=118.78&lat=32.06`) for an interactive Leaflet demo. See [Data Sources & License](#data-sources--license) for licensing boundaries.

---

## Data Sources & License

Code and project-authored data are licensed under **GPL-3.0**, with one exception: prefecture-level boundaries derived from CHGIS remain under CHGIS's own terms.

| Layer | Source | License |
| :-- | :-- | :-- |
| Code (app, scripts, CLI, MCP server) | This project | GPL-3.0 |
| Polity outlines (`polity`) | Started from [aourednik/historical-basemaps](https://github.com/aourednik/historical-basemaps) (GPL-3.0), redrawn by hand against historical texts | GPL-3.0 |
| First-level divisions (`region`: 刺史部 / 道 / 路 / 省 …) | Drawn by hand from historical texts | GPL-3.0 |
| **Prefecture-level boundaries** (`prefecture`: 郡 / 州 / 府, incl. Warring States & Qin commanderies) | Derived from **CHGIS V6** and the **Robert M. Hartwell China Historical GIS**, simplified to 0.01° and edited by hand | **Not GPL-3.0.** Academic, non-commercial use only; do not redistribute |
| Settlements, milestones, journeys, person chronicles, place lore | Compiled by this project from historical texts | GPL-3.0 |
| Modern provinces | DataV GeoAtlas (Alibaba Cloud) | Subject to DataV GeoAtlas terms |
| Rivers, lakes, neighbouring countries | Public-domain data | Public domain |
| Terrain hillshade | Rendered by `scripts/build_terrain_tiles.py` from [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (**SRTM**, **GMTED2010**, **ETOPO1**); published as shaded images no finer than ~500 m/pixel | GPL-3.0 (images) |
| Guqin audio | Wikimedia Commons (*Liu Shui*, *Pingsha Luoyan*, *Yangguan Sandie*, *Zuiyu Changwan*, *Jiu Kuang*) | Public domain |

- **Prefecture boundaries (CHGIS) & scholarly references.** Non-commercial use of CHGIS data is authorized by default under CHGIS terms; this layer is excluded from GPL-3.0 and retained here strictly for non-commercial, educational display. Boundaries were derived from **CHGIS V6** and the **Robert M. Hartwell China Historical GIS** by extracting period geometries with original attributes removed, simplifying coordinates to 0.01° precision, and hand-adjusting borders against historical texts and terrain (also cross-checked against Tan Qixiang's *The Historical Atlas of China*, 谭其骧主编《中国历史地图集》—no images or data from that atlas are included). Do not republish the prefecture layer from this repository (it is omitted by `scripts/export_geojson.js` unless `--with-prefectures` is passed); obtain official CHGIS files from Harvard Dataverse under its terms. Cite CHGIS as: *CHGIS, Version: 6. © Fairbank Center for Chinese Studies of Harvard University and the Center for Historical Geographical Studies at Fudan University, 2016.* CHGIS does not guarantee completeness for every period or region; quality control and any errors or omissions in these derived boundaries are the responsibility of Jiangshan Atlas, not CHGIS. Provenance details: [data/atlas/README.md](data/atlas/README.md).
- **Approximate borders & attribution.** Historical territories and administrative divisions are schematic approximations, not surveyed boundaries—do not cite them as authoritative. When reusing GPL-3.0 layers, credit **江山时序 Jiangshan Atlas** with a link to [github.com/DeanChensj/jiangshan-map](https://github.com/DeanChensj/jiangshan-map) and cite the upstream sources above; screenshots showing the prefecture layer carry CHGIS terms as well.
- **Forks, mirrors & official name.** You are welcome to fork or deploy your own copy: please use GitHub's **Fork** button rather than re-uploading code, keep a visible link to the upstream repository (don't remove the built-in GitHub links), and clearly state that your site is an unofficial mirror or derivative ("based on 江山时序")—do not present it as the official 江山时序 / Chronicles of the Realm site ([deanchen.me/jiangshan-map](https://deanchen.me/jiangshan-map/)).
- **Rights holders, contributing & story.** If you believe any material is used improperly, please [open an issue](https://github.com/DeanChensj/jiangshan-map/issues). To contribute or report an erratum, see [CONTRIBUTING.md](CONTRIBUTING.md) ([中文贡献指南](CONTRIBUTING_ZH.md)) or [open a data correction issue](https://github.com/DeanChensj/jiangshan-map/issues/new?template=data-error.yml). Author's story (in Chinese): [From textbook maps to 1k GitHub stars](https://deanchen.me/history/atlas/2026/10/25/jiangshan-map-story.html).
- **Support.** This project is free, ad-free, and non-commercial. If you find it useful, you can voluntarily support hosting and ongoing maintenance via [Ko-fi](https://ko-fi.com/deanchensj) or the [author's support page](https://deanchen.me/support/) (no perks, paywalls, or paid data).

Copyright © 2026 DeanChensj. Licensed under GPL-3.0 (see [LICENSE](LICENSE)), except as noted above.
