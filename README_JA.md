<div align="center">

# Chronicles of the Realm · 江山时序

<p>
  <a href="README.md">English</a> · <a href="README_ZH.md">简体中文 (Chinese)</a> · <a href="README_ZH_HANT.md">繁體中文</a> · <strong>日本語</strong>
</p>

<p><strong>戦国時代（紀元前 403 年）から現在までの中国歴史インタラクティブ地図 — 時間をスクロールし、古都の歴史をたどり、歴史上の人物の足跡を追えます。</strong></p>

<p><a href="https://deanchen.me/jiangshan-map/?lang=en"><strong>ライブデモを試す（英語 UI）→ deanchen.me/jiangshan-map</strong></a></p>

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
    <img src="assets/hero_demo_en.webp" alt="Chronicles of the Realm — 15 秒のインタラクティブ概要（戦国の統一、2,400 年の王朝スクロール、長安の地名系譜、蘇軾の流謫ルート）" width="100%" />
  </a>
</p>

</div>

---

## 探索が楽しい理由

中国の歴史や漢詩を読みながら、こんな疑問を持ったことはありませんか。
- *「建康（六朝の都）、黄州（蘇東坡が流謫中に『赤壁賦』を詠んだ地）、秦嶺山脈の藍関（韓愈が雪の中で馬を止めた場所）、朱仙鎮（岳飛の北伐の前線）は、現在の地図ではどこにあるのだろう？」*
- *「長安は 2,000 年のあいだにいくつの名前を持ち、その土地でどんな歴史的転機が起きたのだろう？」*
- *「『資治通鑑』の冒頭を飾る三家分晋（紀元前 403 年）から、秦の統一、漢の河西回廊、盛唐の安西都護府、元の宣政院によるチベット管轄、1881 年のイリ回復、そして 20 世紀の『秋海棠』から『雄鶏』への版図変化まで、中国の領域はどのように移り変わったのだろう？」*

**Chronicles of the Realm（`jiangshan-map`）** は、**18 の歴史区分**にわたる **2,400 年以上**の歴史を 1 枚のインタラクティブな羊皮紙風地図に凝縮しました。**200 以上の多段階の領土・州郡スナップショット**、**古都**、**戦略上の峠**、**詩や古戦場の名所**、**年表の出来事**、**在位君主・元号**を収録。重い地図帳を繰ることなく、タイムラインをドラッグし都市をクリックするだけで時空を旅できます。

---

## 主な機能

### 1. タイムラインで辿る王朝興亡・在位君主・破線残影

- **複数勢力の対峙を同画面で表示**：戦国七雄（秦・楚・斉・燕・趙・魏・韓）と周・越・巴蜀・中山・義渠から、三国時代の群雄（袁紹・曹操・劉備・孫権・遼東公孫氏）、南北朝、五代十国、宋・遼・西夏・大理・金・モンゴルまで、コントラストの高い伝統的な羊皮紙色で並べて描かれます。左下の凡例にカーソルを合わせるとその領土を強調し、クリックするとプロフィール（存続期間・都の変遷・解説）を開いて領土へズームします。
- **破線の「Ghost Boundary Diff」で領土の増減を比較**：年表の出来事や時期の点をクリックして地図を切り替えると、直前の時期の境界が朱色の破線（**Ghost Boundary Diff**）として浮かび上がり、領土の得失がひと目でわかります——秦の巴蜀征服（紀元前 316 年）、唐の安西四鎮（648 年）、元の宣政院によるチベット統治（1288 年）から、明清交代、1881 年のイリ回復、1945 年の台湾返還・1946 年の **『秋海棠』から『雄鶏』** への変化まで対応。
- **在位君主と一次史料の出典**：タイムライン上部の吹き出しにその年の在位君主を表示（例：`100 BCE · Western Han · Emp. Wu`、`630 CE · Tang · Emp. Taizong`、`1700 CE · Qing · Kangxi Emp. (Shengzu)`）。中国語 UI では元号の年（`唐太宗·贞观四年`）と、選択した出来事の出典巻次（例：`据《后汉书》卷 88`）も確認できます。
- **古代行政区画のホバー確認と現代省界の重ね合わせ**：第一級行政区画（郡・道・路・省）は重複を除いた **Parchment Casing** の境界線で描画。拡大して任意の州郡（明の `Yingtian Fu` や三国時代の `Jingzhou` など）にカーソルを合わせると、管轄と対応する現代の省が表示されます。右上の **Layers** メニューから `Provinces`（初期状態でオン）や `Prov. Names` を切り替えられます。
- **動く河川・古湖・大土木事業・古代海岸線**：黄河の流路変遷、古代の湖（*雲夢沢*・*ロプノール / 蒲昌海*）、戦国・秦・漢・明の長城、大運河、シルクロード、鄭和の航路、さらには渤海湾・江蘇北部・長江河口・珠江デルタの海岸線が年代に連動して変化します。
- **ズーム可能なタイムライン・領土変化限定ステップ・音声読み上げ**：タイムライン両端のハンドルを内側にドラッグすると短い時代を拡大表示できます（ダブルクリックで全体表示に戻ります）。**Layers** で **Events** をオフにすると領土が変わる年だけに停止。再生ボタン横のナレーションをオンにすると、ブラウザーの音声合成で年・出来事・人物の足跡を読み上げます。

> [ライブで試す：明の永楽 13 年（1415 年）· 両京十三布政使司と「Yingtian Fu」の確認 →](https://deanchen.me/jiangshan-map/?year=1415&zoom=1.75&center=115.8,33.2&hover=Yingtian%20Fu&lang=en)

![明 1415 年 · Yingtian Fu のホバープレビュー](assets/preview_1415_ming_yingtian_en.webp)

### 2. Trace Place：古都や峠の 2,400 年をひもとく

地図上の**任意の古都や峠をクリック**（または地図のどこかをダブルクリック）すると、**Trace Place** の系譜カードが開きます。
- **都市の伝承バナーと 18 時代の行政系譜**：カード上部に厳選された**詩の題辞と歴史小伝**を表示し、その下に戦国・秦の郡、漢の刺史部、唐の道、宋の路、元明清の省・府州から現代の都市まで 18 時代を通じた名称と管轄の変遷を `Capital` バッジ付きで一覧できます。
- **その地で起きた重大事件**：各王朝の行の下に、その場所で起きた出来事（咸陽の*商鞅の変法*、樊城の*関羽の水攻め*、長安の*玄武門の変*、臨安の*岳飛の死*など）が埋め込まれています。カード右上の **`Chronicles`** ピルで出来事のある時代だけに絞り込め、出来事をクリックするとその年へ移動します。
- **戦略上の峠と詩・戦場の名所**：*函谷関*・*潼関*・*剣門関*・*雁門関*・*玉門関*・*陽関*・*山海関* などの名関を伝統的な *漢闕* アイコンと地形メモで表示。*赤壁*・*垓下*・*五丈原*・*蘭亭*・*岳陽楼*・*滕王閣*・*藍関*・*楼蘭*・*ロプノール*・*イシク・クル* などの戦場・文学名所も収録しています。

> [ライブで試す：盛唐の開元 29 年（741 年）· 長安の 2,400 年系譜カードを開く →](https://deanchen.me/jiangshan-map/?year=741&place=Chang'an&lang=en)

![盛唐 741 年 · 長安の Trace Place と Key Events](assets/preview_741_tang_trace_en.webp)

### 3. Person Chronicles・複数人物比較・事件ストーリーライン

左上の **Universal Search Box**（事件ストーリーラインと歴史人物の**2 本の入れ替え可能なサンプル**と、`Chang'an / Hangu Pass / Zhenguan / Jiankang` のクイックチップ付き）を開くと、3 つのモードで時空の軌跡をたどれます。
- **精選旅程と国宝ルート（Person Chronicles / `点人溯事`）**：**張騫**・**霍去病**・**諸葛亮**・**劉裕**・**玄奘**・**李白**・**杜甫**・**蘇軾**・**王陽明**・**徐霞客**の **10 本の精選旅程**と、**伝国璽**・**『清明上河図』**の **2 本の国宝ルート**を一駅ずつたどれるほか、任意の君主・武将・詩人（`Cao Cao`、`Sima Qian`、`Yue Fei`、`Zheng He` など）を検索できます。
- **複数人物の同時比較**：2〜3 人の名前を入力すると（例：`Li Bai, Du Fu, Gao Shi` や `Cao Cao, Liu Bei, Sun Quan`）、それぞれの足跡が色分けされて 1 本のタイムラインに統合されます。同時代を生きた期間を示す定規が表示され、同年同地での出会いは線で結ばれ、**`Shared N`** ピルで交差地点だけを絞り込めます。
- **歴史事件のストーリーライン（2 陣営サンドボックス）**：**8 つの大戦と歴史的転換点**（*秦の六国統一*・*楚漢戦争*・*赤壁の戦い*・*安史の乱*・*靖康の変*・*靖難の変*・*太平天国の乱*・*紅軍長征*）を、対立する両陣営を 2 色で描き分けながら地点ごとに追体験できます。

`‹ / ›`・`← / →`・`Space`（自動再生）でステップを進めると、**タイムラインの年・在位君主・元号・王朝の領土が連動して切り替わり**、該当区間の弧線と一次史料・その地で詠まれた詩が表示されます。

> [ライブで試す：蘇東坡の生涯と流謫の足跡（1037–1101 年）→](https://deanchen.me/jiangshan-map/?person=sushi&lang=en)

![Person Chronicle · 蘇軾の生涯と流謫ルート](assets/preview_journey_sushi_en.webp)

### 4. マップクイズ：古地名ピン留め（Pinpoint）& 時代当て（Era Guess）

上部ツールバーの **`Quiz`** ドロップダウン（または **Universal Search Box** で `quiz` を検索して **`Map Pinpoint · Ancient Place Quiz`** を選択）から、5 問構成の 2 つの歴史地理クイズに挑戦できます。
- **Pinpoint（`?quiz=locate`）**：都市名を隠した白地図で、段階的に難度が上がる 5 問に出題される**王朝の歴史の手がかり**をもとにピンを置き、**`Confirm ↵`** で確定すると同心円の距離スコアが表示されます。**Grand Historian · Master of the Realm**、**Director of Prefectures**、**Prefectural Aide** などの朝廷称号と共有用 **Scorecard Poster** を獲得できます。
- **Era Guess（`?quiz=era`）**：すべての勢力名を隠した白地図から、境界線・河川・都の手がかりだけで王朝と年代を推測する 5 問チャレンジ。精密年表定規をドラッグして解答し（`-5 pts` の歴史ヒントあり）、**Hanlin Academician · Master of Eras** や **Hanlin Compiler** などの称号と Scorecard Poster を取得できます。

> ライブで試す：[Pinpoint クイズ（前漢 紀元前 100 年）→](https://deanchen.me/jiangshan-map/?year=-100&quiz=locate&lang=en) · [Era Guess クイズ →](https://deanchen.me/jiangshan-map/?quiz=era&lang=en)

![前漢 紀元前 100 年 · Map Pinpoint Challenge のプレビュー](assets/preview_quiz_challenge_en.webp)

### 5. さらに読む：テーマ別ガイド

地図をドラッグするより読み物として味わいたい場合は、[**テーマ別ガイド**](https://deanchen.me/jiangshan-map/topics/)（中国語）をご覧ください。主要事件のストーリーライン、詩の旅路と名戦役、18 時代の領土・行政変遷、人物・都市・関所の年代記を静的ページにまとめており、記事内の年・地名・人物から地図の該当画面へ直接ジャンプできます。

---

## キーボードショートカット・ディープリンク・埋め込み

### キーボードショートカット

| キー / 操作 | 効果 |
| :--- | :--- |
| **`/`** または **`Cmd/Ctrl + K`** | **Universal Search Box** にフォーカス：**歴史人物**（`Qin Shi Huang`/`Zhang Qian`/`Su Shi`）、**古今の都市**（`Xianyang`/`Chang'an`/`Luoyang`/`Kaifeng`）、**在位君主**（`Emperor Wu of Han`/`Taizong of Tang`/`Liu Che`/`Li Shimin`）、**元号**（`Zhenguan`/`Yongle`/`Kangxi`）、**名所・古戦場**（`Red Cliffs`/`Wuzhang Plains`/`Languan`/`Lanting`）、**峠**（`Hangu Pass`/`Jianmen Pass`/`Yumen Pass`）、**歴史事件**、**Ancient Place Quiz** を横断検索 |
| **`←` / `→`** または **`‹ / ›`** | 前 / 次の歴史段階・マイルストーン・人物地点へ移動（`Shift + ← / →` で `10` 年ずつ移動） |
| **`Space`** | タイムラインの自動再生 / 一時停止（Person Chronicle モードでは地点を自動送り） |
| **`Esc`** | 開いているカードやポップアップを閉じる、検索強調を解除、独自ルートを終了 |
| **`都市をクリック` / `地図をダブルクリック`** | 18 時代にわたる **Trace Place & Key Events** 系譜カードを開く |
| **`凡例の色ブロックにホバー / クリック`** | ホバーでその勢力の領土だけを強調、クリックでプロフィールを開き領土へズーム |

### 共有できるディープリンク

URL にクエリパラメーターを付けると、特定の時代・戦い・都市系譜・移動ルートをそのまま共有できます（`place=` は英語名・中国語名の両方に対応）。
- **特定の年や領土変化**：[`?year=-403&lang=en`](https://deanchen.me/jiangshan-map/?year=-403&lang=en)（三家分晋） / [`?year=-121&lang=en`](https://deanchen.me/jiangshan-map/?year=-121&lang=en)（河西回廊） / [`?year=648&lang=en`](https://deanchen.me/jiangshan-map/?year=648&lang=en)（安西都護府） / [`?year=1288&lang=en`](https://deanchen.me/jiangshan-map/?year=1288&lang=en)（元のチベット管轄） / [`?year=1881&lang=en`](https://deanchen.me/jiangshan-map/?year=1881&lang=en)（イリ回復） / [`?year=1945&lang=en`](https://deanchen.me/jiangshan-map/?year=1945&lang=en)（台湾返還）
- **有名な戦い**：[`?year=-260&place=Changping&lang=en`](https://deanchen.me/jiangshan-map/?year=-260&place=Changping&lang=en)（長平の戦い） / [`?year=208&place=Red%20Cliffs&lang=en`](https://deanchen.me/jiangshan-map/?year=208&place=Red%20Cliffs&lang=en)（赤壁の戦い） / [`?year=383&place=Fei%20River&lang=en`](https://deanchen.me/jiangshan-map/?year=383&place=Fei%20River&lang=en)（淝水の戦い）
- **都市や峠の系譜**：[`?year=741&place=Chang'an&lang=en`](https://deanchen.me/jiangshan-map/?year=741&place=Chang'an&lang=en)（長安 / 西安） / [`?year=1415&place=Yingtian%20Fu&lang=en`](https://deanchen.me/jiangshan-map/?year=1415&place=Yingtian%20Fu&lang=en)（建康 / 応天 / 南京） / [`?year=819&place=Languan%20Pass&lang=en`](https://deanchen.me/jiangshan-map/?year=819&place=Languan%20Pass&lang=en)（藍関）
- **独自の詩・遠征ルート**：[`?year=763&place=剑外,巴峡,巫峡,襄阳,洛阳&lang=en`](https://deanchen.me/jiangshan-map/?year=763&place=剑外,巴峡,巫峡,襄阳,洛阳&lang=en)（杜甫、763 年） / [`?year=1079,1080,1094,1097&place=湖州,黄州,惠州,儋州&lang=en`](https://deanchen.me/jiangshan-map/?year=1079,1080,1094,1097&place=湖州,黄州,惠州,儋州&lang=en)（蘇軾の流謫）
- **人物の年代記**：[`?person=zhangqian&lang=en`](https://deanchen.me/jiangshan-map/?person=zhangqian&lang=en)（張騫） / [`?person=zhugeliang&lang=en`](https://deanchen.me/jiangshan-map/?person=zhugeliang&lang=en)（諸葛亮） / [`?person=liuyu&lang=en`](https://deanchen.me/jiangshan-map/?person=liuyu&lang=en)（劉裕） / [`?person=xuanzang&lang=en`](https://deanchen.me/jiangshan-map/?person=xuanzang&lang=en)（玄奘） / [`?person=libai&lang=en`](https://deanchen.me/jiangshan-map/?person=libai&lang=en)（李白） / [`?person=sushi&lang=en`](https://deanchen.me/jiangshan-map/?person=sushi&lang=en)（蘇軾） / [`?person=wangyangming&lang=en`](https://deanchen.me/jiangshan-map/?person=wangyangming&lang=en)（王陽明）
- **複数人物の比較・事件ストーリーライン**：[`?person=libai,dufu&lang=en`](https://deanchen.me/jiangshan-map/?person=libai,dufu&lang=en) / [`?person=caocao,liubei,sunquan&lang=en`](https://deanchen.me/jiangshan-map/?person=caocao,liubei,sunquan&lang=en) / [`?event=qintongyi&lang=en`](https://deanchen.me/jiangshan-map/?event=qintongyi&lang=en) / [`?event=chuhan&lang=en`](https://deanchen.me/jiangshan-map/?event=chuhan&lang=en) / [`?event=chibi&lang=en`](https://deanchen.me/jiangshan-map/?event=chibi&lang=en) / [`?event=anshi&lang=en`](https://deanchen.me/jiangshan-map/?event=anshi&lang=en) / [`?event=jingkang&lang=en`](https://deanchen.me/jiangshan-map/?event=jingkang&lang=en) / [`?event=changzheng&lang=en`](https://deanchen.me/jiangshan-map/?event=changzheng&lang=en)
- **クイズと言語切替**：[`?year=-100&quiz=locate&lang=en`](https://deanchen.me/jiangshan-map/?year=-100&quiz=locate&lang=en) · [`?quiz=era&lang=en`](https://deanchen.me/jiangshan-map/?quiz=era&lang=en) · [`?lang=zh-tw`](https://deanchen.me/jiangshan-map/?lang=zh-tw) · [`/`](https://deanchen.me/jiangshan-map/)

### 自分のページに埋め込む

URL に `&embed=1` を付けて `<iframe>` に貼ると、ブログ記事・Notion・講座ページに任意の地図画面を埋め込めます。

```html
<iframe
  src="https://deanchen.me/jiangshan-map/?embed=1&year=1104&trace=101.778,36.617&from=1072&to=1126&lang=en"
  width="100%" height="480" loading="lazy" style="border:0"
  title="Chronicles of the Realm · 1104 CE, Northern Song"></iframe>
```

埋め込みモードではサイト周囲の UI を隠し、地図・コンパクトなタイムライン・タイトルチップ・「Open in Jiangshan Atlas ↗」リンク・概略境界の注記のみを表示します。読者が 1 回クリックするまでパンやズームは無効のため、記事のスクロールが邪魔されません。

| パラメーター | 効果 |
| :--- | :--- |
| `embed=1` | 埋め込みモードを有効化（必須） |
| `year`、`polity`、`place`、`person`、`event`、`stop`、`trace`、`lang` | 上記の共有リンクと同じ挙動 |
| `from=1072&to=1126` | タイムラインを指定範囲に制限してズーム表示 |
| `lock=1` | `year` で年を固定しタイムラインを非表示にする |
| `autoplay=1` | `person` の軌跡またはタイムラインを自動再生 |

*(WeChat 公式アカウント、Zhihu、Xiaohongshu では iframe が利用できないため、通常リンクを共有してください。)*

---

## AI エージェント、MCP、LLM との連携

**Chronicles of the Realm** は、そのまま **LLM・MCP クライアント・AI エージェント向けの歴史地理可視化エンジン** として動作します。モデルは**緯度経度を推測する必要がなく**、詩や歴史記述から **`year`** と **`place`** の 2 つの意味パラメーターを抽出するだけで、古今地名の解決、カメラ位置合わせ、境界・軌跡描画、**Trace Place** カード展開を自動で行います。

- **機械可読仕様**：[`llms.txt`](llms.txt)
- **依存ゼロのローカル MCP サーバー (`stdio`)**：[`scripts/mcp_server.js`](scripts/mcp_server.js)（オフライン応答 `<5ms`、npm 依存なし）— `inspect_place({ year, place, lang? })`、`inspect_person({ person, stop?, lang? })`、`search_atlas({ query, limit?, lang? })` を公開：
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
- **すぐ使える Agent Skill**：[`skills/jiangshan-atlas/SKILL.md`](skills/jiangshan-atlas/SKILL.md)（依存ゼロの CLI レンダラー [`skills/jiangshan-atlas/scripts/jiangshan.py`](skills/jiangshan-atlas/scripts/jiangshan.py) 同梱）：
  ```bash
  # Claude Code / Gemini CLI のグローバルスキルディレクトリへインストール：
  mkdir -p ~/.claude/skills ~/.gemini/config/skills && cp -r skills/jiangshan-atlas ~/.claude/skills/ && cp -r skills/jiangshan-atlas ~/.gemini/config/skills/
  ```

### 1. 座標不要の 2 パラメーター URL プロトコル（0D / 1D / 4D）

| モード | URL の例 | 自動描画の動作 |
| :--- | :--- | :--- |
| **単一地点（0D）** | [`?year=819&place=蓝关&lang=en`](https://deanchen.me/jiangshan-map/?year=819&place=蓝关&lang=en)<br>*(819 年・藍関での韓愈の詩)* | 唐の元和 14 年（819 年）へ移動し、秦嶺の藍関にピンを立てて 2,400 年の行政系譜カードを開きます |
| **同年複数地点ルート（1D）** | [`?year=763&place=剑外,巴峡,巫峡,襄阳,洛阳&lang=en`](https://deanchen.me/jiangshan-map/?year=763&place=剑外,巴峡,巫峡,襄阳,洛阳&lang=en)<br>*(763 年・杜甫の帰郷の詩)* | 763 年の唐の地図上に `1` → `5` の朱色弧線を描き、視野を自動調整します |
| **複数年時空ルート（4D）** | [`?year=1079,1080,1094,1097&place=湖州,黄州,惠州,儋州&lang=en`](https://deanchen.me/jiangshan-map/?year=1079,1080,1094,1097&place=湖州,黄州,惠州,儋州&lang=en)<br>*(湖州・黄州・恵州・儋州をめぐる蘇軾の経歴)* | `year[i]` と `place[i]` を対応付け、各地点をクリックするたびにその年の王朝地図へ切り替えます |

### 2. CLI ワンコマンドでのスクリーンショット & JSON 検索

```bash
# 単一地点の名所スクリーンショット
python3 skills/jiangshan-atlas/scripts/jiangshan.py --year 819 --place 蓝关 --out /tmp/languan_819.png

# 同年複数地点ルートのスクリーンショット
python3 skills/jiangshan-atlas/scripts/jiangshan.py --year 763 --place 剑外,巴峡,巫峡,襄阳,洛阳 --out /tmp/dufu_763.png

# 複数年時空ルートのスクリーンショット
python3 skills/jiangshan-atlas/scripts/jiangshan.py --year 1079,1080,1094,1097 --place 湖州,黄州,惠州,儋州 --out /tmp/sushi_exile.png
```

### 3. ブラウザー JavaScript API（`window.atlasAPI`）& WebMCP（`navigator.modelContext`）

Playwright などの自動ブラウザーや WebMCP 対応 AI ブラウザー（`navigator.modelContext`）では、`jiangshan_locate`・`jiangshan_inspect`・`jiangshan_open_person` が自動登録され、`window.atlasAPI` が公開されます。
- `window.atlasAPI.locate({ year, place, zoom? })` — 単一地点や複数地点ルートへ移動し構造化メタデータを返す。
- `window.atlasAPI.inspect({ year, place, person?, stop? })` — 支配勢力、古代行政区画、現代省市、区間距離、人物の出来事、正規共有 URL を取得する読み取り専用クエリ。
- `window.atlasAPI.resolvePlace(place, year?)` — 都市・峠・詩的名所・戦場の古今地名を解決。
- `window.atlasAPI.openPerson(person, stop?)` & `window.atlasAPI.search(query)` — 人物年代記を開く、または全図を検索。

---

## ローカル実行と Docker デプロイ

### 静的 HTTP サーバー

ビルド手順もランタイム依存も不要です。クローンして任意の静的サーバーで配信し、`http://localhost:8000` を開いてください。

```bash
git clone https://github.com/DeanChensj/jiangshan-map.git
cd jiangshan-map
python3 -m http.server 8000
```

*(配下の `topics/` 静的ガイドはデプロイ時に生成されます。ローカルで `/topics/` を閲覧する場合は先に `node scripts/build_seo_topics.js --html-only` を実行してください。)*

### Docker

Docker Compose でローカルビルドして起動し、`http://localhost:8008` を開きます（`docker-compose.yml` で設定、レジストリへの公開なし）。

```bash
docker compose up -d --build
```

- ポート変更：`docker-compose.yml` の `ports`（例：`"9000:80"`）を編集して `docker compose up -d` を再実行。
- Compose を使わない場合：`docker build -t jiangshan-map:latest . && docker run -d -p 8008:80 --name jiangshan-map jiangshan-map:latest`。

<details>
<summary>Docker イメージの 2 段階ビルド構成と除外ファイル</summary>

`Dockerfile` は `node:20-alpine` ステージで静的 `topics/*.html` ページを生成し、`nginx:alpine` イメージが実行時静的ファイル（`index.html`、`assets/`、`css/`、`js/`、`geojson/`、`topics/` およびメタデータ）のみを `/usr/share/nginx/html` から配信します。`.dockerignore` は `.git`、`.github`、`docs/`、`skills/`、`workers/`、非実行時 `data/`・`scripts/` サブディレクトリ、Markdown ファイル、`geojson/demo.html`、README 用デモ画像（`assets/hero_demo_*.webp`、`assets/preview_*.webp`）を除外します。

</details>

---

## GeoJSON のエクスポート（Leaflet / MapLibre / QGIS）

本アプリはトポロジー重複を除いたコンパクトな VLQ バンドルとして幾何データを同梱しています。他プロジェクト用に標準 RFC 7946 GeoJSON（EPSG:4326）をローカルの `geojson/` に生成できます（対象は紀元前 403 年〜1948 年で、以降の年と現代省界は含みません）。

```bash
node scripts/export_geojson.js                      # または: node scripts/export_geojson.js <outDir>
node scripts/export_geojson.js --with-prefectures   # CHGIS 由来の郡州府レイヤーを含める（ローカル学術利用のみ・再配布禁止）
```

- `snapshots/<id>.geojson` — 領土段階ごとのファイル。`bbox`、`layer`（`polity` / `region`、`--with-prefectures` 指定時は `prefecture` も含む）、`title`、`title_en`、`category`、`tint`、`anchor` を保持。
- `index.json` — 各王朝の段階（`from` / `to`、負数 = 紀元前、0 年なし）と対応するスナップショットファイル名。
- `corridors.geojson`（長城・運河・道路・航路）、`settlements.geojson`、`milestones.geojson`、`neighbors.geojson`、および `modern/`（河川・湖・水系ラベル、`appear` / `vanish` で表示年を指定）。

[`geojson/jiangshan-locate.js`](geojson/jiangshan-locate.js) を使うと、全段階を読み込まずに該当年のスナップショットだけで座標判定を行えます。

```js
const atlas = JiangshanLocate.create(); // または create({ base: '<url of geojson/>' })
const hit = await atlas.locate(118.78, 32.06, 1415); // lon, lat, year
hit.polity.properties.title;     // 明
hit.region.properties.title;     // 南直隶
hit.prefecture;                  // --with-prefectures なしで null（指定時は 应天府）
```

リポジトリを配信し（`python3 -m http.server 8000`）、`http://localhost:8000/geojson/demo.html`（または `demo.html?year=1415&lon=118.78&lat=32.06`）を開くと Leaflet のインタラクティブデモを確認できます。ライセンス上の境界については[データの出典とライセンス](#データの出典とライセンス)をご参照ください。

---

## データの出典とライセンス

コードおよび本プロジェクトが作成したデータは **GPL-3.0** で公開しています。例外は 1 点のみで、CHGIS 由来の郡 / 州 / 府レベルの境界は CHGIS 自身の利用条件に従います。

| レイヤー | 出典 | ライセンス |
| :-- | :-- | :-- |
| コード（アプリ、スクリプト、CLI、MCP サーバー） | このプロジェクト | GPL-3.0 |
| 政権の領域（`polity`） | [aourednik/historical-basemaps](https://github.com/aourednik/historical-basemaps)（GPL-3.0）をもとに、史書に照らして手作業で再描画 | GPL-3.0 |
| 第一級行政区画（`region`：刺史部 / 道 / 路 / 省 など） | 史書にもとづき手作業で描画 | GPL-3.0 |
| **郡 / 州 / 府レベルの境界**（`prefecture`：戦国・秦の郡を含む） | **CHGIS V6** と **Robert M. Hartwell China Historical GIS** に由来し、0.01° に簡略化して手作業で修正 | **GPL-3.0 対象外**。学術・非商用利用のみ、再配布禁止 |
| 古地名・出来事・旅程・人物年譜・地名沿革 | 史書にもとづき本プロジェクトが整理 | GPL-3.0 |
| 現代の省界 | DataV GeoAtlas（Alibaba Cloud） | DataV GeoAtlas の条件に従う |
| 河川・湖・周辺国 | パブリックドメインのデータ | パブリックドメイン |
| 地形の陰影 | `scripts/build_terrain_tiles.py` が [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)（**SRTM**・**GMTED2010**・**ETOPO1**）から描画；解像度約 500 m/ピクセル以下の陰影画像として公開 | GPL-3.0（画像） |
| 古琴の音声 | Wikimedia Commons（*流水*・*平沙落雁*・*陽関三畳*・*酔漁唱晩*・*酒狂*） | パブリックドメイン |

- **郡 / 州 / 府レベルの境界（CHGIS）と参考文献**：CHGIS の規約により非商用利用は既定で許可されています。このレイヤーは GPL-3.0 の対象外であり、本サイトでの非商用・教育目的の表示にのみ保持しています。本レイヤーは **CHGIS V6** および **Robert M. Hartwell China Historical GIS** から時期ごとのジオメトリを抽出して元の属性情報を除き、座標を 0.01° 精度に簡略化したうえで、史書と地形に照らして手作業で調整して作成しました（譚其驤主編『中国歴史地図集』も参照して確認していますが、同地図集の画像やデータは一切含みません）。このリポジトリから郡州府レイヤーを再公開しないでください（`scripts/export_geojson.js` は `--with-prefectures` を付けない限り出力しません）。公式データは Harvard Dataverse の CHGIS 配布元からその条件に従って入手してください。引用形式：*CHGIS, Version: 6. © Fairbank Center for Chinese Studies of Harvard University and the Center for Historical Geographical Studies at Fudan University, 2016.* CHGIS はすべての時代・地域の網羅性を保証するものではありません。派生データの品質管理および誤り・遺漏の責任はすべて江山时序（Jiangshan Atlas）にあり、CHGIS には帰属しません。出典の詳細は [data/atlas/README.md](data/atlas/README.md) をご覧ください。
- **概略境界とクレジット表記**：歴史上の領域と行政境界は概略的な近似であり、測量された境界ではありません。権威ある正確な境界として引用しないでください。GPL-3.0 レイヤーを再利用する際は、[github.com/DeanChensj/jiangshan-map](https://github.com/DeanChensj/jiangshan-map) へのリンクとともに **江山时序 Jiangshan Atlas** を明記し、上記の出典を引用してください。郡州府レイヤーを含むスクリーンショットにも CHGIS の条件が適用されます。
- **フォーク・ミラー・公式名称**：フォークや独自デプロイを歓迎します。コードのコピー再アップロードではなく GitHub の **Fork** ボタンを使い、サイト上に上流リポジトリへの見えるリンクを残し（ページ組み込みの GitHub リンクを削除しないでください）、非公式ミラーまたは派生プロジェクト（例：「江山时序をもとにした」）であることを明記してください。公式サイトは [deanchen.me/jiangshan-map](https://deanchen.me/jiangshan-map/) であり、公式サイトであるかのように表示しないでください。
- **権利者の方へ・コントリビュート・誕生秘話**：不適切な利用とお考えの権利者の方は [issue](https://github.com/DeanChensj/jiangshan-map/issues) でお知らせください。コントリビュートやデータ誤りの報告は [CONTRIBUTING.md](CONTRIBUTING.md)（[中文贡献指南](CONTRIBUTING_ZH.md)）または[データ修正 issue](https://github.com/DeanChensj/jiangshan-map/issues/new?template=data-error.yml) をご利用ください。開発の経緯（中国語）：[教科書の地図から GitHub 1k スターまで](https://deanchen.me/history/atlas/2026/10/25/jiangshan-map-story.html)。
- **開発の支援**：本プロジェクトは無料・広告なし・非商用で公開しています。お役に立ちましたら、[Ko-fi](https://ko-fi.com/deanchensj) または [作者のサポートページ](https://deanchen.me/support/) から任意でご支援いただけます（サーバー維持費と個人開発の応援目的であり、有料機能や特典はありません）。

Copyright © 2026 DeanChensj. 上記の例外を除き、GPL-3.0 で公開しています（[LICENSE](LICENSE) をご覧ください）。
