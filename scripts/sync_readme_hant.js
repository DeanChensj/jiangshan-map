#!/usr/bin/env node
/**
 * Generate & Verify README_ZH_HANT.md from README_ZH.md using js/zh_hant.js + Taiwan doc terminology.
 * Zero external dependencies.
 *
 * Usage:
 *   node scripts/sync_readme_hant.js          # Preview / check status without writing
 *   node scripts/sync_readme_hant.js --write  # Regenerate README_ZH_HANT.md from README_ZH.md
 *   node scripts/sync_readme_hant.js --check  # Fail (exit 1) if README_ZH_HANT.md is out of date
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const SRC_PATH = path.join(ROOT, 'README_ZH.md');
const OUT_PATH = path.join(ROOT, 'README_ZH_HANT.md');
const HANT_JS_PATH = path.join(ROOT, 'js', 'zh_hant.js');

// Taiwan technical/editorial phrasing layered on top of js/zh_hant.js for README prose.
// Longest keys match first so protected phrases (e.g. 支持维护 / 镜像未发布) keep exact nuance.
const README_TW_PHRASES = {
  '支持业余维护': '支持業餘維護',
  '支持维护': '支持維護',
  '作者支持页': '作者支持頁',
  '镜像未发布到远程仓库': '映像未發布至遠端倉庫',
  '克隆后用任意静态服务器即可': '`git clone` 後用任意靜態伺服器開啟即可',
  '中文界面': '中文介面',
  '双引号': '雙引號',
  '双击恢复': '點兩下恢復',
  '双击地图': '雙擊地圖',
  '双击': '點兩下',
  '点击': '點選',
  '单击': '單擊',
  '站点导航': '網站導覽列',
  '官方站点': '官方網站',
  '在站点': '在網站',
  '网站': '網站',
  '交互舆图': '互動輿圖',
  '鼠标': '滑鼠',
  '下拉菜单': '下拉選單',
  '菜单': '選單',
  '工具栏': '工具列',
  '手柄': '把手',
  '默认': '預設',
  '图标': '圖示',
  '专题图志': '專題圖誌',
  '图志': '圖誌',
  '空格键': '空白鍵',
  '激活': '啟用',
  '滚动': '捲動',
  '起止': '起訖',
  '可视化': '視覺化',
  '零依赖': '零相依',
  '第三方依赖': '第三方相依套件',
  '本地依赖': '本機相依套件',
  '安装依赖': '安裝相依套件',
  '依赖': '相依',
  '离线响应': '離線回應',
  '响应': '回應',
  '服务': '服務',
  '服务器': '伺服器',
  '本地运行': '本機執行',
  '本地浏览': '本機瀏覽',
  '本地': '本機',
  '运行': '執行',
  '运行期': '執行期',
  '运行时': '執行期',
  '调用': '呼叫',
  '返回': '回傳',
  '只读': '唯讀',
  '信息': '資訊',
  '实时': '即時',
  '在线': '線上',
  '文件': '檔案',
  '文档': '文件',
  '脚本': '腳本',
  '代码': '程式碼',
  '程序': '程式',
  '项目': '專案',
  '构建': '建置',
  '自动生成': '自動建置',
  '生成': '產生',
  '导出': '匯出',
  '加载': '載入',
  '覆盖': '涵蓋',
  '内置': '內建',
  '端口': '連接埠',
  '映射': '對應',
  '仓库地址': '倉庫位址',
  '矢量': '向量',
  '演示图片': '展示圖片',
  '渠道': '管道',
  '质量控制': '品質控制',
  '联系': '聯絡',
  '自带': '內建',
  '身份': '身分',
  '纯自愿': '純屬自願',
  '域名': '網域',
  '通过': '透過',
  '如对你有帮助': '若對你有幫助',
  '支持': '支援',
  '示例': '範例',
  '页面': '頁面',
  '」里': '」裡',
  '课本里': '課本裡',
  '图层里': '圖層裡',
  '舆图里': '輿圖裡',
  '两年里': '兩年裡',
  '千年里': '千年裡',
  '镜像': '鏡像',
};

const TRANSLATOR_NOTE =
  '> 本文件為 [簡體中文 README](README_ZH.md) 的繁體中文（臺灣）譯本；專有名詞與用語的校訂原則見 [繁體化工作日誌](docs/zh-hant-worklog.md)。';

function loadToHant() {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(HANT_JS_PATH, 'utf8'), ctx, { filename: 'zh_hant.js' });
  return ctx.window.ZH_HANT_CONV.toHant;
}

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const twKeys = Object.keys(README_TW_PHRASES).sort((a, b) => b.length - a.length);
const twRegex = new RegExp(twKeys.map(escRe).join('|'), 'g');

function localizeTextSegment(seg, toHant) {
  if (!seg || !/[\u3400-\u9fff]/.test(seg)) return seg;
  let out = '';
  let last = 0;
  twRegex.lastIndex = 0;
  let m;
  while ((m = twRegex.exec(seg)) !== null) {
    if (m.index > last) out += toHant(seg.slice(last, m.index));
    out += README_TW_PHRASES[m[0]];
    last = m.index + m[0].length;
  }
  if (last < seg.length) out += toHant(seg.slice(last));
  return out;
}

const JS_LITERAL_PROTECTIONS = [
  ['南直隶', '__JS_RET_ZH_NANZHILI__'],
  ['应天府', '__JS_RET_ZH_YINGTIANFU__'],
];

function localizeJsComment(comment, toHant) {
  let buf = comment;
  for (const [src, token] of JS_LITERAL_PROTECTIONS) buf = buf.replaceAll(src, token);
  buf = localizeTextSegment(buf, toHant);
  for (const [src, token] of JS_LITERAL_PROTECTIONS) buf = buf.replaceAll(token, src);
  return buf;
}

function convertLine(line, toHant, fenceLang) {
  if (fenceLang !== null) {
    if (fenceLang === 'html') return localizeTextSegment(line, toHant);
    if (fenceLang === 'js') {
      const idx = line.indexOf('//');
      return idx < 0 ? line : line.slice(0, idx) + localizeJsComment(line.slice(idx), toHant);
    }
    const trimmed = line.trimStart();
    if (trimmed.startsWith('#')) return localizeTextSegment(line, toHant);
    const cIdx = line.search(/\s#\s/);
    if (cIdx >= 0) {
      const head = line.slice(0, cIdx);
      return (head.includes('--place ') ? localizeTextSegment(head, toHant) : head) + localizeTextSegment(line.slice(cIdx), toHant);
    }
    return line.includes('--place ') ? localizeTextSegment(line, toHant) : line;
  }

  // Split by inline `...` code spans so file paths, CLI commands & identifiers stay intact.
  const parts = line.split(/(`[^`]+`)/g);
  return parts
    .map((part, idx) => {
      if (idx % 2 === 1) {
        if (!/[\u3400-\u9fff]/.test(part)) return part;
        const isCodeToken = /(?:\.js|\.md|\.yml|\.json|\.html|localhost|git |node |python3 |docker )/.test(part);
        if (isCodeToken && !part.includes('place=')) return part;
        return localizeTextSegment(part, toHant);
      }
      return localizeTextSegment(part, toHant);
    })
    .join('');
}

function generateReadmeHant() {
  const toHant = loadToHant();
  let src = fs.readFileSync(SRC_PATH, 'utf8');

  src = src
    .replace(
      '<a href="README.md">English</a> · <strong>简体中文</strong> · <a href="README_ZH_HANT.md">繁體中文</a> · <a href="README_JA.md">日本語</a>',
      '__HEADER_SWITCHER__'
    )
    .replace(
      '<a href="https://deanchen.me/jiangshan-map/"><strong>立即在线把玩 → deanchen.me/jiangshan-map</strong></a>',
      '<a href="https://deanchen.me/jiangshan-map/?lang=zh-tw"><strong>立即線上把玩（繁體介面）→ deanchen.me/jiangshan-map</strong></a>'
    )
    .replace(
      '<a href="https://deanchen.me/jiangshan-map/">\n    <img src="assets/hero_demo_zh.webp"',
      '<a href="https://deanchen.me/jiangshan-map/?lang=zh-tw">\n    <img src="assets/hero_demo_zh.webp"'
    );

  const lines = src.split('\n');
  const outLines = [];
  let fenceLang = null;
  for (const line of lines) {
    const t = line.trimStart();
    if (t.startsWith('```')) {
      fenceLang = fenceLang === null ? t.slice(3).trim().toLowerCase() : null;
      outLines.push(line);
      continue;
    }
    if (line.includes('__HEADER_SWITCHER__')) {
      outLines.push(
        line.replace(
          '__HEADER_SWITCHER__',
          '<a href="README.md">English</a> · <a href="README_ZH.md">简体中文</a> · <strong>繁體中文</strong> · <a href="README_JA.md">日本語</a>'
        )
      );
      continue;
    }
    if (fenceLang === null && line.startsWith('*作者自述：')) {
      outLines.push(TRANSLATOR_NOTE, '');
    }
    outLines.push(convertLine(line, toHant, fenceLang));
  }

  return outLines.join('\n');
}

function main(argv) {
  const args = argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log(
      fs
        .readFileSync(__filename, 'utf8')
        .match(/Usage:\n([\s\S]*?)\n \*\//)[1]
        .replace(/^ \* ?/gm, '')
    );
    return 0;
  }

  const expected = generateReadmeHant();
  const actual = fs.existsSync(OUT_PATH) ? fs.readFileSync(OUT_PATH, 'utf8') : '';
  const inSync = expected === actual;

  if (args.includes('--write')) {
    if (inSync) {
      console.log('✓ README_ZH_HANT.md is already up to date');
      return 0;
    }
    fs.writeFileSync(OUT_PATH, expected, 'utf8');
    console.log('✓ Updated README_ZH_HANT.md from README_ZH.md');
    return 0;
  }

  if (args.includes('--check')) {
    if (!inSync) {
      console.error('✗ README_ZH_HANT.md is out of date (run: node scripts/sync_readme_hant.js --write)');
      return 1;
    }
    console.log('✓ README_ZH_HANT.md is up to date with README_ZH.md');
    return 0;
  }

  console.log(
    inSync
      ? '✓ README_ZH_HANT.md is in sync with README_ZH.md'
      : '⚠ README_ZH_HANT.md differs from README_ZH.md (run: node scripts/sync_readme_hant.js --write)'
  );
  return 0;
}

if (require.main === module) {
  try {
    process.exitCode = main(process.argv);
  } catch (err) {
    console.error(`✗ ${err.message}`);
    process.exitCode = 1;
  }
}
