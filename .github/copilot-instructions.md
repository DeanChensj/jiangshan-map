# Copilot Review Instructions (`jiangshan-map`)

When reviewing pull requests for **Chronicles of the Realm (`jiangshan-map`)**, evaluate changes against the project's technical, cartographic, and historical standards:

## Core Technical Constraints
- **Zero runtime dependencies**: The live site (`index.html`, `css/`, `js/`) uses vanilla ES6 and SVG only. Flag any root `package.json`, runtime npm packages, bundlers, or external runtime scripts.
- **Mainland China network & offline compatibility**: Do not introduce external CDN URLs, third-party font stylesheets (e.g., Google Fonts), or external API fetches in the frontend.
- **Restrained parchment UI**: Keep the traditional parchment aesthetic uncluttered. Do not add emoji or redundant action glyphs (such as `↗` or `⎘`) to UI strings, and avoid bloating first-paint synchronous bundles.
- **Generated bundles must stay in sync**:
  - `js/atlas_snapshots.js` and `js/atlas_boot.js` are generated from `data/atlas/` via `node scripts/build_atlas.js` — never edit those bundles manually.
  - `js/milestone_sources.js` is generated from `data/sources/` via `node scripts/audit_sources.js --fix`.
  - `js/event_pinyin.js` is generated from `js/map_data.js` and `js/lore_detail.js` via `npm run build --prefix scripts/search-pinyin`.
  - `index.html` keeps bare CSS/JS paths in git; SHA-256 asset hashes (`?v=` / `data-v-*`) are injected at deploy time via `node scripts/sync_version.js --out <path>`. Do not commit hardcoded `?v=` or `data-v-*` attributes to `index.html`.

## Historical & Cartographic Standards
- **Historical scope**: The atlas covers historical periods up to 1949; flag additions of post-1949 events or territorial snapshots.
- **Primary sources & natural borders**: Historical milestones, landmark events, and boundary edits should cite primary histories or standard reference atlases in `data/sources/` and follow historical geography (mountain ranges, rivers, passes) rather than modern provincial boundaries.
- **Multi-language parity**: User-facing labels, settlements, polities, and events should stay consistent across Simplified Chinese, Traditional Chinese (`js/zh_hant.js`), and English (`js/i18n_dict.js`).

## Review Tone & Language
- Reply in the exact single language of the pull request (English PR -> English only; Simplified Chinese PR -> Simplified Chinese only; Traditional Chinese PR -> Traditional Chinese only).
- Be concise, polite, and grounded in concrete code, build, or historical facts. Do not reference internal workflow labels or process jargon.
