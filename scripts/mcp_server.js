#!/usr/bin/env node
/**
 * Zero-Dependency Model Context Protocol (MCP) Server for Jiangshan Historical Atlas (江山时序)
 *
 * Speaks standard MCP JSON-RPC 2.0 over stdio.
 * Exposes 3 tools for Claude Desktop, Cursor, Windsurf, Gemini CLI, and MCP clients:
 *   1. `inspect_place`  — Query historical polity, prefecture, 2,400-year lore & deep-link URL for (year, place)
 *   2. `inspect_person` — Query a historical figure or monarch's spatio-temporal chronicle & deep-link URL
 *   3. `search_atlas`   — Quick search across cities, passes, landmarks, figures, eras, and events
 */
'use strict';

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const vm = require('vm');
const { CONTROLLER_SCRIPTS } = require('./sync_version');
const { loadJourneySources } = require('./journey_sources');

const ROOT = path.resolve(__dirname, '..');
const JS_DIR = path.join(ROOT, 'js');

function createMcpRuntime() {
  const sandbox = {
    window: {},
    addEventListener: () => {},
    document: {
      addEventListener: () => {},
      getElementById: () => null,
      querySelectorAll: () => [],
      documentElement: { lang: 'zh-CN' },
    },
    localStorage: { getItem: () => null, setItem: () => {} },
    history: { replaceState: () => {} },
    location: {
      origin: 'https://deanchen.me',
      pathname: '/jiangshan-map/',
      search: '',
      hash: '',
    },
    navigator: { language: 'zh-CN' },
    performance: { now: () => 0 },
    requestAnimationFrame: () => {},
    URLSearchParams,
    setTimeout,
    clearTimeout,
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  for (const file of [
    'china_geo_data.js',
    'atlas_boot.js',
    'atlas_snapshots.js',
    'map_data.js',
    'lore_core.js',
    'lore_detail.js',
    'event_pinyin.js',
    'i18n_dict.js',
    'zh_hant.js',
    ...CONTROLLER_SCRIPTS.map((rel) => path.basename(rel)),
  ]) {
    const code = fs.readFileSync(path.join(JS_DIR, file), 'utf8');
    vm.runInContext(code, sandbox, { filename: file });
  }

  const ControllerClass = sandbox.HistoricalAtlasController;
  const dynasties = sandbox.DYNASTY_DATA;
  const ctrl = Object.create(ControllerClass.prototype);
  Object.assign(ctrl, {
    dynasties,
    provinces: sandbox.PROVINCE_OUTLINES || [],
    corridors: sandbox.CORRIDOR_DATA || [],
    snapshots: sandbox.ATLAS_SNAPSHOTS || {},
    locale: 'zh',
    year: -403,
    dynastyIdx: 0,
    minYear: dynasties[0].fromYear,
    maxYear: dynasties[dynasties.length - 1].toYear,
    camera: { x: 0, y: 0, w: 1000, h: 700, zoom: 1 },
    projector: new sandbox.MercatorProjector(1000, 700, {
      west: 66,
      east: 142,
      south: 14,
      north: 55,
    }),
    _fullSnapshotsLoaded: true,
    _loreDetailLoaded: true,
    snapshotCache: {},
    searchIndex: null,
  });
  ctrl._setEnglishLocale(sandbox.EN_LOCALE || { dict: {} });
  ctrl._hydrateSnapshots();
  return { ctrl, sandbox };
}

const MCP_TOOLS = [
  {
    name: 'inspect_place',
    description:
      'Query the historical and administrative context of a Chinese city, poem landmark, strategic pass, battlefield, or multi-stop route on the Jiangshan Historical Atlas (403 BCE – 2026 CE). Returns the reigning monarch/era, controlling regime (polity), macro-region (dao/lu/province), prefecture (jun/zhou/fu), modern province/city, 2,400-year city/pass lore, and a shareable deep-link URL.',
    inputSchema: {
      type: 'object',
      properties: {
        year: {
          type: ['integer', 'string'],
          description:
            'Historical year (-403 to 2026, negative for BCE, no year 0) or comma-separated years for multi-year trajectories (e.g. "1079,1080,1094,1097").',
        },
        place: {
          type: 'string',
          description:
            'Canonical ancient/modern place name in Chinese, English, or Pinyin (e.g. "长安", "蓝关", "浔阳", "Chang\'an"), comma-separated route stops (e.g. "剑外,巴峡,巫峡,襄阳,洛阳"), or semicolon-separated converging routes (e.g. "许昌,江陵,赤壁;柴桑,樊口,赤壁").',
        },
        lang: {
          type: 'string',
          enum: ['zh', 'zh-tw', 'en'],
          description: 'Response and deep-link UI language (default: "zh").',
        },
      },
      required: ['year', 'place'],
    },
  },
  {
    name: 'inspect_person',
    description:
      'Query the spatio-temporal life & poetry chronicle (点人溯事) of 190+ Chinese historical figures or reigning monarchs (searchable by temple/era title or personal name), 8 two-camp event storylines (点事溯局: anshi, jingkang, qintongyi, chuhan, changzheng, taiping, jingnan, chibi), 2 curated relics (yuxi, qingming), or compare 2–4 figures for shared encounters & parallel lives (同途相逢 / 时空平行对照). Returns biographical summary, chronological geocoded stops, shared encounter events, and a shareable deep-link URL.',
    inputSchema: {
      type: 'object',
      properties: {
        person: {
          type: 'string',
          description:
            'Single figure/monarch (temple title or personal name, e.g. "sushi", "苏轼", "李世民", "赵匡胤"), event storyline key ("anshi", "jingkang", "qintongyi", "chuhan", "changzheng", "taiping", "jingnan", "chibi"), relic ("yuxi", "qingming"), or comma-separated 2–4 figures (e.g. "libai,dufu", "libai,dufu,gaoshi", "caocao,liubei,sunquan", "zhugeliang,simayi") in Chinese, English, or Pinyin.',
        },
        includeSources: {
          type: 'boolean',
          description: 'Include structured citations on sourced curated journey stops (default: false). In comparisons, these pertain to the displayed event text.',
        },
        stop: {
          type: 'integer',
          description: 'Optional 0-based stop index to focus on a specific life event.',
        },
        lang: {
          type: 'string',
          enum: ['zh', 'zh-tw', 'en'],
          description: 'Response and deep-link UI language (default: "zh").',
        },
      },
      required: ['person'],
    },
  },
  {
    name: 'search_atlas',
    description:
      'Search the Jiangshan Historical Atlas across 1,700+ ancient cities, 200+ poetic/battlefield gazetteer sites, 890+ landmark events, 20 strategic mountain passes, 190+ historical figures, 8 event storylines, 2 relics, 120+ regional polities, 350+ imperial eras, and 570+ chronological milestones.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description:
            'Search keyword in Chinese, English, or Pinyin (e.g. "长安", "安史之乱", "赤壁", "贞观", "苏轼").',
        },
        limit: {
          type: 'integer',
          description: 'Maximum number of results to return (default: 8, max: 20).',
        },
        lang: {
          type: 'string',
          enum: ['zh', 'zh-tw', 'en'],
          description: 'Response language (default: "zh").',
        },
      },
      required: ['query'],
    },
  },
];

function normalizeLang(lang) {
  const raw = String(lang || 'zh').toLowerCase().trim();
  if (raw === 'en') return 'en';
  if (/^(zh-tw|zh_tw|tw|hk|zh-hk|zh-hant|hant)$/.test(raw)) return 'zh-tw';
  return 'zh';
}

function executeMcpTool(runtime, name, args = {}) {
  const { ctrl } = runtime;
  ctrl.locale = normalizeLang(args.lang);

  if (name === 'inspect_place') {
    if (args.year === undefined || args.year === null || args.year === '') {
      throw new Error('Missing required parameter: year');
    }
    if (!args.place || !String(args.place).trim()) {
      throw new Error('Missing required parameter: place');
    }
    const res = ctrl.inspect({
      year: args.year,
      place: String(args.place).trim(),
    });
    if (!res.coord && (!res.route || !res.route.length)) {
      throw new Error(
        `Could not resolve place "${args.place}" in the atlas gazetteer. Try a canonical ancient or modern city/landmark name.`
      );
    }
    return res;
  }

  if (name === 'inspect_person') {
    if (!args.person || !String(args.person).trim()) {
      throw new Error('Missing required parameter: person');
    }
    const res = ctrl.inspect({
      person: String(args.person).trim(),
      journeySources: args.includeSources === true
        ? (runtime.journeySources ??= loadJourneySources())
        : undefined,
      stop:
        args.stop !== undefined && args.stop !== null && args.stop !== ''
          ? args.stop
          : undefined,
    });
    if (!res.person) {
      throw new Error(
        `Could not resolve historical figure "${args.person}". Try a canonical name or key such as "sushi", "苏轼", "李白", "诸葛亮", or a monarch title.`
      );
    }
    return res;
  }

  if (name === 'search_atlas') {
    if (!args.query || !String(args.query).trim()) {
      throw new Error('Missing required parameter: query');
    }
    const maxHits = Math.max(1, Math.min(20, Number(args.limit) || 8));
    const hits = ctrl._queryQuickSearch(String(args.query).trim()).slice(0, maxHits);
    return {
      query: String(args.query).trim(),
      locale: ctrl.locale,
      count: hits.length,
      results: hits.map((h) => ({
        kind: h.kind,
        titleZh: ctrl.locale === 'zh-tw' ? ctrl._zh(h.titleZh) : h.titleZh,
        titleEn: h.titleEn,
        subZh: ctrl.locale === 'zh-tw' ? ctrl._zh(h.subZh || '') : h.subZh || '',
        subEn: h.subEn || '',
        year: h.year !== undefined ? h.year : h.dynasty ? h.dynasty.focusYear : undefined,
        dynasty: h.dynasty ? h.dynasty.key : undefined,
        personKey: h.personKey || undefined,
        storyKey: h.storyKey || undefined,
        polityKey: h.polityKey || undefined,
        isRelic: h.personProfile && h.personProfile.isRelic ? true : undefined,
        coord: h.coord || undefined,
      })),
    };
  }

  throw new Error(`Unknown tool: ${name}`);
}

function handleJsonRpcRequest(runtime, msg) {
  if (!msg || typeof msg !== 'object') return null;
  const { id, method, params } = msg;

  // Notifications have no id and expect no response
  if (id === undefined || id === null) {
    return null;
  }

  try {
    if (method === 'initialize') {
      const clientVersion = (params && params.protocolVersion) || '2024-11-05';
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: clientVersion,
          capabilities: {
            tools: {},
          },
          serverInfo: {
            name: 'jiangshan-atlas-mcp',
            version: '1.6.0',
          },
        },
      };
    }

    if (method === 'ping') {
      return { jsonrpc: '2.0', id, result: {} };
    }

    if (method === 'tools/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          tools: MCP_TOOLS,
        },
      };
    }

    if (method === 'tools/call') {
      const toolName = params && params.name;
      const toolArgs = (params && params.arguments) || {};
      try {
        const data = executeMcpTool(runtime, toolName, toolArgs);
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify(data, null, 2),
              },
            ],
          },
        };
      } catch (toolErr) {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            isError: true,
            content: [
              {
                type: 'text',
                text: String(toolErr && toolErr.message ? toolErr.message : toolErr),
              },
            ],
          },
        };
      }
    }

    return {
      jsonrpc: '2.0',
      id,
      error: {
        code: -32601,
        message: `Method not found: ${method}`,
      },
    };
  } catch (err) {
    return {
      jsonrpc: '2.0',
      id,
      error: {
        code: -32603,
        message: String(err && err.message ? err.message : err),
      },
    };
  }
}

if (require.main === module) {
  let runtime = null;
  const ensureRuntime = () => {
    if (!runtime) runtime = createMcpRuntime();
    return runtime;
  };
  const rl = readline.createInterface({
    input: process.stdin,
    terminal: false,
  });
  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const msg = JSON.parse(trimmed);
      const resp = handleJsonRpcRequest(ensureRuntime(), msg);
      if (resp) {
        process.stdout.write(`${JSON.stringify(resp)}\n`);
      }
    } catch (_) {
      process.stdout.write(
        `${JSON.stringify({
          jsonrpc: '2.0',
          id: null,
          error: { code: -32700, message: 'Parse error' },
        })}\n`
      );
    }
  });
}

module.exports = {
  MCP_TOOLS,
  createMcpRuntime,
  executeMcpTool,
  handleJsonRpcRequest,
};
