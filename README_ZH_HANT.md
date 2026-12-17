<div align="center">

# 江山時序 · Chronicles of the Realm

<p>
  <a href="README.md">English</a> · <a href="README_ZH.md">简体中文</a> · <strong>繁體中文</strong> · <a href="README_JA.md">日本語</a>
</p>

<p><strong>一幅可以拖動時間、點城讀史、追隨古人足跡的中國歷史互動輿圖（西元前 403 年三家分晉 — 今）</strong></p>

<p><a href="https://deanchen.me/jiangshan-map/?lang=zh-tw"><strong>立即線上把玩（繁體介面）→ deanchen.me/jiangshan-map</strong></a></p>

<p>
  <a href="https://www.star-history.com/DeanChensj/jiangshan-map">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/badge?repo=DeanChensj/jiangshan-map&type=trending&theme=dark" />
      <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/badge?repo=DeanChensj/jiangshan-map&type=trending" />
      <img alt="GitHub Trending 每日專案第 1 名" src="https://api.star-history.com/badge?repo=DeanChensj/jiangshan-map&type=trending" height="44" />
    </picture>
  </a>
</p>

<p>
  <a href="https://deanchen.me/jiangshan-map/?lang=zh-tw">
    <img src="assets/hero_demo_zh.webp" alt="江山時序 15 秒實機演示：秦掃六合、兩千年疆域流轉、長安十八朝沿革與蘇東坡貶謫行跡" width="100%" />
  </a>
</p>

</div>

---

## 這幅地圖好玩在哪裡？

讀史書、背古詩詞時，你是否也常有這樣的困惑：
- *「六朝古都建康、蘇東坡被貶的黃州、韓愈勒馬的秦嶺藍關、岳飛北伐的朱仙鎮，放在今天的地圖上到底在哪兒？」*
- *「長安在兩千年裡換過多少個名字？這片土地上先後發生過多少場改寫國運的大事？」*
- *「從《資治通鑑》開篇的三家分晉（前 403 年）、秦掃六合、漢通河西、盛唐安西四鎮與元代宣政院轄藏，到晚清收復伊犁，再到近現代版圖從『秋海棠』變為『雄雞』，疆域是怎麼一步步演變的？」*

**「江山時序」** 把西元前 403 年至今 **兩千四百餘年**、**18 個歷史時期**、**200+ 幅多階段疆域與州郡政區快照**、**歷代古城**、**天下名關**、**詩詞名勝與古戰場**、**編年大事**及**帝王年號紀年**裝進了一張宣紙設色古輿圖裡。不必翻檢厚重圖冊，只需拖動滑塊、點點城池，就能在時空之間自由穿梭。

> 本文件為 [簡體中文 README](README_ZH.md) 的繁體中文（臺灣）譯本；專有名詞與用語的校訂原則見 [繁體化工作日誌](docs/zh-hant-worklog.md)。

*作者自述：[從歷史課本裡的插圖，到 GitHub 1k star：「江山時序」背後的故事](https://deanchen.me/history/atlas/2026/10/25/jiangshan-map-story.html)*

---

## 核心玩法

### 1. 拉動時間軸：天下分合、在位帝王與虛線殘影

- **同屏多政權對峙**：戰國七雄與周越巴蜀、漢末三國群雄、南北朝、五代十國、宋遼夏金蒙皆以高對比宣紙設色同屏呈現。滑鼠懸停左下角圖例高亮疆域，點選即可開啟政權檔案（存續年代、都城變遷與簡介）並聚焦鏡頭。
- **「虛線殘影」對比歷代盈虧**：點選任意編年事件或階段圓點切換版圖時，上一階段的朱砂虛線殘影即刻浮現，開疆失地一目了然——從前 316 年秦滅巴蜀、648 年唐置安西四鎮與王玄策破中天竺、1288 年元設宣政院直轄西藏，到明清鼎革、1881 年收復伊犁，以及 1945 年臺灣光復與 1946 年版圖由 **『秋海棠』變為『雄雞』**。
- **當朝帝王年號與大事出處**：時間軸上方氣泡即時顯示在位君主與年號（如 `西漢武帝·天漢元年`、`唐太宗·貞觀四年`、`清康熙三十九年`）；選中編年大事時，下方同步註明所據史籍卷次（如 `據《後漢書》卷 88`，僅中文介面）。
- **歷代州府懸停 & 古今省界對照**：一級政區採用拓撲去重與宣紙襯底雙重描邊（Parchment Casing）；放大地圖懸停任意州郡（如明代「應天府」、三國「荊州」）即可查政區歸屬與今省對照。右上角 **「圖層」** 選單預設開啟「現代省界」，還可疊加「現代省名」。
- **水系古澤、千年工程與古海岸線**：黃河改道、雲夢澤與羅布泊（蒲昌海）消長、歷代長城、大運河、絲綢之路、鄭和航線，以及渤海灣、蘇北、長江口、珠三角古海岸線均隨年代同步演進。
- **時間軸縮放、只看版圖與語音講解**：拖動時間軸兩端把手可放大特定短朝代（點兩下恢復全覽）；在「圖層」裡關掉「重大事件」，步進與播放只停在疆域變化年份。開啟播放旁講解開關，可用瀏覽器語音朗讀紀年、年號與人物站點。

> [點選直達：大明永樂十三年（1415 年）· 兩京十三布政使司與「應天府」府境探查 →](https://deanchen.me/jiangshan-map/?year=1415&zoom=1.75&center=115.8,33.2&hover=%E5%BA%94%E5%A4%A9%E5%BA%9C)

![明永樂十三年（1415 年）· 應天府政區懸停預覽](assets/preview_1415_ming_yingtian.webp)

### 2. 點地溯源：讀一座城或名關的兩千四百年

在地圖上**單擊任意古城、名關**（或雙擊地圖任意位置），即可展開 **「點地溯源」** 卡片：
- **名城題記與十八時期沿革**：頂部展示該城專屬名城判詞與千年小傳，下方沿革表貫通戰國秦郡、漢刺史部、唐道、宋路、元明清行省府州直至現代省市，標註 `王朝都城` 徽章與治所掌故。
- **定點地標大事**：每個朝代行下方內嵌當年此地發生的重大事件（如咸陽「商鞅變法」、樊城「關羽水淹七軍」、長安「玄武門之變」、臨安「風波亭岳飛蒙難」）。點選右上角 **「史事紀要」** 膠囊可篩出有大事的朝代，點選任意事件直達當年版圖。
- **天下名關與詩詞名勝**：以專屬漢闕圖示標出函谷關、潼關、劍門關、雁門關、玉門關、陽關、山海關等雄關（附扼守形勢），並收錄赤壁、垓下、五丈原、蘭亭、岳陽樓、滕王閣、藍關、樓蘭、蒲昌海、熱海等地標，支援直接檢索落針。

> [點選直達：盛唐開元二十九年（741 年）· 點開長安看千年風雲 →](https://deanchen.me/jiangshan-map/?year=741&place=長安)

![盛唐 741 年 · 長安點地溯源與史事紀要](assets/preview_741_tang_trace.webp)

### 3. 點人溯事、多人同看與事件始末沙盤

點開左上角 **萬能搜尋框**（內建「事件始末 + 人物」雙條可輪換範例與 `長安 / 函谷關 / 貞觀 / 建康` 快捷檢索詞），即可用三種方式追隨時空軌跡：
- **點人溯事 · 精修行跡與國器流轉**：涵蓋**張騫**、**霍去病**、**諸葛亮**、**劉裕**、**玄奘**、**李白**、**杜甫**、**蘇軾**、**王陽明**、**徐霞客**共 **10 條精修行跡**，以及**傳國玉璽**、**《清明上河圖》** **2 條國器流轉**，亦可直接搜 `曹操`、`司馬遷`、`岳飛`、`鄭和` 等歷代人物。
- **多人同看**：在搜尋框一次輸入兩三個人物（如 `李白 杜甫 高適`、`曹操 劉備 孫權`），不同顏色軌跡合併到同一時間軸，「同世交集」標尺標出並世年份，同年同地相逢自動連線，點選 `同途 N` 僅看交集站點。
- **點事溯局（雙陣營事件沙盤）**：**8 場重大戰役與歷史轉折**可逐站推演——包括*秦滅六國*、*楚漢之爭*、*赤壁之戰*、*安史之亂*、*靖康之變*、*靖難之役*、*太平天國*與*紅軍長征*。朱黛兩色區分對陣雙方，各路攻守箭頭與王朝版圖隨站推進。

切換上一站 / 下一站（`‹ / ›`、方向鍵或空白鍵自動播放）時，**年份、君主年號與疆域版圖同步流轉**，單段朱砂飛白弧線高亮當前行程，並附原典史料與詩文原句。

> [點選直達：展閱蘇東坡宦海貶謫生平與行跡（1037 — 1101 年）→](https://deanchen.me/jiangshan-map/?person=sushi)

![點人溯事 · 蘇軾生平與宦海行跡](assets/preview_journey_sushi.webp)

### 4. 輿圖小試：古地名尋址 & 看圖斷代

點選頂部工具列 **「輿圖小試」** 下拉選單（或在搜尋框搜 `小試` / `尋址` 開啟 **「輿圖尋址 · 古地名小試」**），體驗兩套 5 題制歷史地理挑戰：
- **輿圖尋址（`?quiz=locate`）**：地圖隱去全部城池標註，5 道題梯度遞進。依據**當朝掌故與史事線索**在盲圖上落針，點 **`確認 ↵`** 揭曉同心圓距離得分，獲授 **「太史令 · 輿圖大家」「職方郎中」「州郡從事」** 等封號並產生分享戰績海報。
- **看圖斷代（`?quiz=era`）**：盲圖隱去所有政權名稱，僅憑疆域輪廓、水系與都城推斷當前所處朝代與年份。拖動精度年份尺鎖定答案（可選 `-5` 分史事錦囊），5 題結束後獲授 **「翰林學士」「翰林編修」** 等封號並匯出戰績海報。

> 點選直達：[輿圖尋址挑戰（西漢前 100 年）→](https://deanchen.me/jiangshan-map/?year=-100&quiz=locate) · [看圖斷代挑戰 →](https://deanchen.me/jiangshan-map/?quiz=era)

![西漢前 100 年 · 輿圖尋址挑戰模式預覽](assets/preview_quiz_challenge.webp)

### 5. 延伸閱讀：歷史專題圖誌

想安靜讀史而不是拖地圖？[**歷史專題圖誌**](https://deanchen.me/jiangshan-map/topics/) 將地圖內容整理為可閱讀、檢索與分享的靜態專題頁，涵蓋重大事件始末、詩詞路線與著名戰役、十八時期疆域政區變遷、人物生平與名城關隘沿革——頁面內的年份、地點與人物均可一鍵跳回輿圖對應畫面。

---

## 快捷鍵、直達連結與網頁嵌入

### 快捷鍵一覽

| 操作 / 按鍵 | 作用 |
| :--- | :--- |
| **`/`** 或 **`Cmd/Ctrl + K`** | 喚醒左上角**萬能搜尋框**：支援搜**歷史人物**（`秦始皇`/`張騫`/`蘇軾`）、**古今城池**（`咸陽`/`長安`/`洛邑`/`東京汴梁`）、**在位帝王**（`漢武帝`/`劉徹`/`李世民`/`朱元璋`）、**帝王年號**（`元狩二年`/`貞觀`/`永樂`）、**詩詞名勝與古戰場**（`赤壁`/`五丈原`/`藍關`/`蘭亭`）、**天下名關**（`函谷關`/`劍門關`/`玉門關`）、**歷史大事**（`長平之戰`/`水淹七軍`/`玄武門之變`）或**輿圖小試** |
| **`←` / `→`** 或 **`‹ / ›`** | 跳往上 / 下一關鍵歷史階段、事件節點或行跡站點（按住 `Shift + ← / →` 進退 `10` 年） |
| **`Space`（空白鍵）** | 自動播放 / 暫停歷史演進（行跡模式下自動巡禮） |
| **`Esc`** | 關閉彈窗卡片、清除搜尋高亮或退出自訂多站路線 |
| **`單擊古城` / `雙擊地圖`** | 開啟該地 18 時期「點地溯源 + 史事紀要」卡片 |
| **`懸停 / 點選圖例色塊`** | 懸停單獨高亮該政權疆域；點選開啟政權檔案並縮放聚焦 |

### 一鍵直達連結（適合分享給朋友）

在網址後追加參數，即可把任意歷史瞬間、戰役、古城沿革或行跡分享給朋友：
- **看某一年或疆域變遷**：[`?year=-403`](https://deanchen.me/jiangshan-map/?year=-403)（三家分晉） / [`?year=-121`](https://deanchen.me/jiangshan-map/?year=-121)（霍去病開河西） / [`?year=648`](https://deanchen.me/jiangshan-map/?year=648)（安西四鎮） / [`?year=1288`](https://deanchen.me/jiangshan-map/?year=1288)（元宣政院轄藏） / [`?year=1881`](https://deanchen.me/jiangshan-map/?year=1881)（收復伊犁） / [`?year=1945`](https://deanchen.me/jiangshan-map/?year=1945)（臺灣光復）
- **看某場大戰**：[`?year=-260&place=長平`](https://deanchen.me/jiangshan-map/?year=-260&place=長平)（長平之戰） / [`?year=208&place=赤壁`](https://deanchen.me/jiangshan-map/?year=208&place=赤壁)（赤壁之戰） / [`?year=383&place=淝水`](https://deanchen.me/jiangshan-map/?year=383&place=淝水)（淝水之戰）
- **查古城或名勝沿革**：[`?year=741&place=長安`](https://deanchen.me/jiangshan-map/?year=741&place=長安)（長安/西安） / [`?year=1415&place=應天府`](https://deanchen.me/jiangshan-map/?year=1415&place=應天府)（建康/應天/南京） / [`?year=819&place=藍關`](https://deanchen.me/jiangshan-map/?year=819&place=藍關)（韓愈藍關）
- **畫自訂詩詞 / 行軍路線**：[`?year=763&place=劍外,巴峽,巫峽,襄陽,洛陽`](https://deanchen.me/jiangshan-map/?year=763&place=劍外,巴峽,巫峽,襄陽,洛陽)（杜甫歸鄉路） / [`?year=1079,1080,1094,1097&place=湖州,黃州,惠州,儋州`](https://deanchen.me/jiangshan-map/?year=1079,1080,1094,1097&place=湖州,黃州,惠州,儋州)（蘇軾貶謫路）
- **展閱人物生平行跡**：[`?person=zhangqian`](https://deanchen.me/jiangshan-map/?person=zhangqian)（張騫） / [`?person=zhugeliang`](https://deanchen.me/jiangshan-map/?person=zhugeliang)（諸葛亮） / [`?person=liuyu`](https://deanchen.me/jiangshan-map/?person=liuyu)（劉裕） / [`?person=xuanzang`](https://deanchen.me/jiangshan-map/?person=xuanzang)（玄奘） / [`?person=libai`](https://deanchen.me/jiangshan-map/?person=libai)（李白） / [`?person=sushi`](https://deanchen.me/jiangshan-map/?person=sushi)（蘇軾） / [`?person=wangyangming`](https://deanchen.me/jiangshan-map/?person=wangyangming)（王陽明）
- **多人同看與事件沙盤**：[`?person=libai,dufu`](https://deanchen.me/jiangshan-map/?person=libai,dufu) / [`?person=caocao,liubei,sunquan`](https://deanchen.me/jiangshan-map/?person=caocao,liubei,sunquan) / [`?event=qintongyi`](https://deanchen.me/jiangshan-map/?event=qintongyi)（秦滅六國） / [`?event=chuhan`](https://deanchen.me/jiangshan-map/?event=chuhan)（楚漢之爭） / [`?event=chibi`](https://deanchen.me/jiangshan-map/?event=chibi)（赤壁之戰） / [`?event=anshi`](https://deanchen.me/jiangshan-map/?event=anshi)（安史之亂） / [`?event=jingkang`](https://deanchen.me/jiangshan-map/?event=jingkang)（靖康之變） / [`?event=changzheng`](https://deanchen.me/jiangshan-map/?event=changzheng)（紅軍長征）
- **開啟小試與切換語言**：[`?year=-100&quiz=locate`](https://deanchen.me/jiangshan-map/?year=-100&quiz=locate)（輿圖尋址） · [`?quiz=era`](https://deanchen.me/jiangshan-map/?quiz=era)（看圖斷代） · [`?lang=zh-tw`](https://deanchen.me/jiangshan-map/?lang=zh-tw)（繁體） · [`?lang=en`](https://deanchen.me/jiangshan-map/?lang=en)（英文）

### 嵌入到你的網頁

將任意地圖畫面加上 `&embed=1` 放進 `<iframe>`，即可嵌入網誌、Notion 或課程頁面：

```html
<iframe
  src="https://deanchen.me/jiangshan-map/?embed=1&year=1104&trace=101.778,36.617&from=1072&to=1126"
  width="100%" height="480" loading="lazy" style="border:0"
  title="江山時序 · 西元 1104 年 北宋"></iframe>
```

嵌入模式會隱藏網站導覽列與側欄，只保留地圖、精簡時間軸、標題牌、「在江山時序中開啟 ↗」及「歷史疆域為示意性近似」提示；讀者點擊後才會啟用平移縮放，避免文章捲動被地圖卡住。

| 參數 | 作用 |
| :--- | :--- |
| `embed=1` | 開啟嵌入模式（必填） |
| `year`、`polity`、`place`、`person`、`event`、`stop`、`trace`、`lang` | 與上方分享連結相同 |
| `from=1072&to=1126` | 限定時間軸起訖年份並放大至該區間 |
| `lock=1` | 固定在 `year` 指定年份並隱藏時間軸 |
| `autoplay=1` | 自動逐站播放 `person` 軌跡或時間軸 |

*（微信公眾號、知乎、小紅書不支援 iframe 嵌入，請直接分享連結。）*

---

## AI Agent、MCP 與 LLM 接入

「江山時序」原生支援作為大語言模型（LLM）、MCP 客戶端與 AI Agent 的**歷史地理視覺化引擎**。模型**無需猜測經緯度座標**，只需從詩詞或史料中提取 **`year`** 與 **`place`** 兩個語義參數，地圖即可自動解析古今地名、聚焦鏡頭、渲染疆域軌跡並展開「點地溯源」卡片：

- **機器可讀說明**：[`llms.txt`](llms.txt)
- **零相依本機 MCP Server (`stdio`)**：[`scripts/mcp_server.js`](scripts/mcp_server.js)（0 第三方相依套件，`<5ms` 離線回應），提供 `inspect_place({ year, place, lang? })`、`inspect_person({ person, stop?, lang? })` 與 `search_atlas({ query, limit?, lang? })`：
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
- **開箱即用 Agent Skill**：[`skills/jiangshan-atlas/SKILL.md`](skills/jiangshan-atlas/SKILL.md)（含零相依 CLI 渲染腳本 [`skills/jiangshan-atlas/scripts/jiangshan.py`](skills/jiangshan-atlas/scripts/jiangshan.py)）：
  ```bash
  # 安裝至 Claude Code / Gemini CLI 全域技能目錄：
  mkdir -p ~/.claude/skills ~/.gemini/config/skills && cp -r skills/jiangshan-atlas ~/.claude/skills/ && cp -r skills/jiangshan-atlas ~/.gemini/config/skills/
  ```

### 1. 零座標雙參數 URL 協議（0D / 1D / 4D）

| 模式 | URL 格式範例 | 自動渲染效果 |
| :--- | :--- | :--- |
| **單點尋址 (0D)** | [`?year=819&place=藍關`](https://deanchen.me/jiangshan-map/?year=819&place=藍關)<br>*(韓愈「雪擁藍關馬不前」)* | 跳轉至唐元和十四年（819 年），落針秦嶺藍田關並展開兩千四百年沿革卡片 |
| **同年多站路線 (1D)** | [`?year=763&place=劍外,巴峽,巫峽,襄陽,洛陽`](https://deanchen.me/jiangshan-map/?year=763&place=劍外,巴峽,巫峽,襄陽,洛陽)<br>*(杜甫《聞官軍收河南河北》)* | 在 763 年唐代版圖上繪製 `1` → `5` 朱砂弧線軌跡並自適應縮放視野 |
| **跨年多站路線 (4D)** | [`?year=1079,1080,1094,1097&place=湖州,黃州,惠州,儋州`](https://deanchen.me/jiangshan-map/?year=1079,1080,1094,1097&place=湖州,黃州,惠州,儋州)<br>*(蘇軾「黃州惠州儋州」)* | `year[i]` 與 `place[i]` 一一對應，點選任意站點同步切換對應年份版圖 |

### 2. CLI 一鍵出圖（供 Agent 工具呼叫）

```bash
# 單點詩境落針截圖
python3 skills/jiangshan-atlas/scripts/jiangshan.py --year 819 --place 藍關 --out /tmp/languan_819.png

# 同年多站軌跡截圖
python3 skills/jiangshan-atlas/scripts/jiangshan.py --year 763 --place 劍外,巴峽,巫峽,襄陽,洛陽 --out /tmp/dufu_763.png

# 跨年多站軌跡截圖
python3 skills/jiangshan-atlas/scripts/jiangshan.py --year 1079,1080,1094,1097 --place 湖州,黃州,惠州,儋州 --out /tmp/sushi_exile.png
```

### 3. 瀏覽器端 JavaScript API（`window.atlasAPI`）與 WebMCP（`navigator.modelContext`）

在瀏覽器自動化環境（Playwright）或支援 WebMCP 的 AI 瀏覽器（`navigator.modelContext`）中，頁面會自動註冊 `jiangshan_locate`、`jiangshan_inspect`、`jiangshan_open_person` 並掛載 `window.atlasAPI`：
- `window.atlasAPI.locate({ year, place, zoom? })`：跳轉並渲染單點落針或跨年軌跡，回傳結構化歷史地理資訊。
- `window.atlasAPI.inspect({ year, place, person?, stop? })`：唯讀查詢所屬政權、州郡政區、現代省市、里程與標準分享連結。
- `window.atlasAPI.resolvePlace(place, year?)`：解析歷代城池、名關、詩詞名勝與古戰場古今地名。
- `window.atlasAPI.openPerson(person, stop?)` & `window.atlasAPI.search(query)`：展開人物生平紀事或執行全域檢索。

---

## 本機執行與 Docker 部署

### 靜態伺服器執行

專案為純靜態網頁，無需安裝相依套件或建置，`git clone` 後用任意靜態伺服器開啟即可，隨後訪問 `http://localhost:8000`：

```bash
git clone https://github.com/DeanChensj/jiangshan-map.git
cd jiangshan-map
python3 -m http.server 8000
```

*（`topics/` 靜態專題圖誌在部署時自動建置；如需在本機瀏覽 `/topics/`，先執行 `node scripts/build_seo_topics.js --html-only`。）*

### Docker

無需本機相依套件，使用 Docker Compose 在本機建置並啟動，隨後訪問 `http://localhost:8008`（連接埠由 `docker-compose.yml` 對應，映像未發布至遠端倉庫）：

```bash
docker compose up -d --build
```

- 更換連接埠：修改 `docker-compose.yml` 的 `ports`（如 `"9000:80"`）後執行 `docker compose up -d`。
- 不用 Compose：`docker build -t jiangshan-map:latest . && docker run -d -p 8008:80 --name jiangshan-map jiangshan-map:latest`。

<details>
<summary>Docker 兩階段建置結構與排除清單</summary>

`Dockerfile` 先在 `node:20-alpine` 階段執行 `node scripts/build_seo_topics.js --html-only` 產生靜態專題頁，再將執行期靜態檔案（`index.html`、`assets/`、`css/`、`js/`、`geojson/`、`topics/` 等）複製到 `nginx:alpine` 的 `/usr/share/nginx/html`；`.dockerignore` 排除 `.git`、`.github`、`docs/`、`skills/`、`workers/`、非執行期 `data/` 與 `scripts/` 子目錄、Markdown 檔案、`geojson/demo.html` 及 README 展示圖片（`assets/hero_demo_*.webp`、`assets/preview_*.webp`）。

</details>

---

## GeoJSON 匯出（Leaflet / MapLibre / QGIS）

程式內建幾何為拓撲去重的 VLQ 緊湊編碼。如需在其他專案使用向量圖層，可在本機匯出標準 RFC 7946 GeoJSON（EPSG:4326）至 `geojson/`（涵蓋西元前 403 年至 1948 年，不含此後年份及現代省界）：

```bash
node scripts/export_geojson.js                      # 或：node scripts/export_geojson.js <輸出目錄>
node scripts/export_geojson.js --with-prefectures   # 附帶源自 CHGIS 的郡州府圖層（僅限本機學術用途，勿公開發布）
```

- `snapshots/<id>.geojson`：每個疆域階段一個檔案；要素含 `bbox` 及 `layer`（`polity` / `region`，加 `--with-prefectures` 時另含 `prefecture`）、`title`、`title_en`、`category`、`tint`、`anchor`。
- `index.json`：各朝代階段起訖年份 `from` / `to`（負數為西元前，無西元 0 年）及對應快照檔案。
- `corridors.geojson`（長城、運河、道路、海路）、`settlements.geojson`、`milestones.geojson`、`neighbors.geojson`，以及 `modern/`（河流、湖泊、水系註記，`appear` / `vanish` 標明古河湖起訖年份）。

使用 [`geojson/jiangshan-locate.js`](geojson/jiangshan-locate.js) 可按座標單快照查詢（無需載入全部階段）：

```js
const atlas = JiangshanLocate.create(); // 或 create({ base: '<geojson/ 目錄的 URL>' })
const hit = await atlas.locate(118.78, 32.06, 1415); // 經度, 緯度, 年份
hit.polity.properties.title;     // 明
hit.region.properties.title;     // 南直隶
hit.prefecture;                  // 預設為 null；加 --with-prefectures 匯出時為 应天府
```

匯出後啟動本機服務（`python3 -m http.server 8000`），開啟 `http://localhost:8000/geojson/demo.html`（或 `demo.html?year=1415&lon=118.78&lat=32.06`）即可查看 Leaflet 範例。授權邊界見[資料來源與授權](#資料來源與授權)。

---

## 資料來源與授權

程式碼及本專案自行整理的資料採用 **GPL-3.0**；唯一例外是源自 CHGIS 的郡 / 州 / 府級邊界，仍受 CHGIS 原始條款約束。

| 圖層 | 來源 | 授權 |
| :--- | :--- | :--- |
| 程式碼（頁面、腳本、CLI、MCP 服務） | 本專案 | GPL-3.0 |
| 政權疆域輪廓（`polity`） | 以 [aourednik/historical-basemaps](https://github.com/aourednik/historical-basemaps)（GPL-3.0）為起點，此後依據史籍手工重繪 | GPL-3.0 |
| 一級政區（`region`：刺史部 / 道 / 路 / 省等） | 依據史籍手工繪製 | GPL-3.0 |
| **郡 / 州 / 府級邊界**（`prefecture`，含戰國與秦的郡） | 源自 **CHGIS V6** 與 **Robert M. Hartwell China Historical GIS**，簡化至 0.01° 並手工調整 | **不適用 GPL-3.0**。僅限學術、非商業用途，不得再分發 |
| 古地名、重大事件、行跡路線、人物年譜、地名沿革 | 本專案依據史籍整理 | GPL-3.0 |
| 現代省界 | DataV GeoAtlas（阿里雲） | 以 DataV GeoAtlas 條款為準 |
| 河流、湖泊、周邊國家 | 公有領域資料 | 公有領域 |
| 地形暈渲 | 由 `scripts/build_terrain_tiles.py` 基於 [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)（**SRTM**、**GMTED2010**、**ETOPO1**）渲染；倉庫只發布最細約 500 m/像素的暈渲圖片 | GPL-3.0（圖片） |
| 古琴錄音 | Wikimedia Commons（《流水》《平沙落雁》《陽關三疊》《醉漁唱晚》《酒狂》） | 公有領域 |

- **郡 / 州 / 府級邊界（CHGIS）與參考資料**：依據 CHGIS 條款，非商業用途預設已獲授權；該圖層不適用 GPL-3.0，僅保留於本站作非商業科普展示。本層邊界按朝代階段自 **CHGIS V6** 與 **Robert M. Hartwell China Historical GIS** 提取幾何並剝離原始屬性，將座標簡化至 0.01° 精度，再對照史籍與地形手工修繪（亦參照譚其驤主編《中國歷史地圖集》核對，本倉庫不包含該圖集任何圖像或資料）。請勿從本倉庫轉載或再分發（`scripts/export_geojson.js` 預設不匯出該圖層，僅在加 `--with-prefectures` 時匯出）；如需郡州府邊界，請至 Harvard Dataverse 的 CHGIS 官方管道按其條款獲取。引用格式：*CHGIS, Version: 6. © Fairbank Center for Chinese Studies of Harvard University and the Center for Historical Geographical Studies at Fudan University, 2016.* CHGIS 不保證覆蓋所有朝代或地區的完整性；本衍生資料的品質控制及任何錯漏均由江山時序專案自行負責，不代表 CHGIS。資料溯源細節見 [data/atlas/README.md](data/atlas/README.md)。
- **近似邊界與轉載署名**：歷史疆域與政區邊界為示意性近似，並非測繪成果，請勿作為精確或權威依據引用。復用 GPL-3.0 圖層時，請註明「江山時序 Jiangshan Atlas」並附[倉庫位址](https://github.com/DeanChensj/jiangshan-map)及上文原始來源；含郡州府圖層的截圖同樣受 CHGIS 條款約束。
- **Fork、鏡像與官方名稱**：歡迎基於本專案 Fork 或自行部署——請使用 GitHub 的 **Fork** 按鈕而非直接複製上傳，在網站保留指向本倉庫的可見連結（保留頁面內建的 GitHub 連結即可，請勿刪除），並寫明為第三方鏡像或衍生專案（如「基於江山時序」或「江山時序非官方鏡像」），請勿以「江山時序」官方網站身分出現（官方網站為 [deanchen.me/jiangshan-map](https://deanchen.me/jiangshan-map/)）。
- **權利人聯絡與參與貢獻**：如果您是某項內容的權利人且認為使用不當，請[提交 issue](https://github.com/DeanChensj/jiangshan-map/issues)。參與貢獻或提交史料糾錯，請參閱 [中文貢獻指南 (`CONTRIBUTING_ZH.md`)](CONTRIBUTING_ZH.md)（[English Contributing Guide](CONTRIBUTING.md)）或[提交糾錯 issue](https://github.com/DeanChensj/jiangshan-map/issues/new?template=data-error.yml)。
- **支持維護**：本專案永久免費、無廣告、非商業開源；若對你有幫助，歡迎透過 [作者支持頁](https://deanchen.me/support/) 或 [Ko-fi](https://ko-fi.com/deanchensj) 隨緣請喝杯茶（純屬自願，用於分擔網域與伺服器開銷及支持業餘維護，無任何付費權益或資料回報）。

Copyright © 2026 DeanChensj。除上文註明的例外，採用 GPL-3.0（見 [LICENSE](LICENSE)）。
