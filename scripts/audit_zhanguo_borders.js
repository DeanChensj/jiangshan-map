#!/usr/bin/env node
/**
 * Warring States (战国) Border Straightness & Historical Anchor Audit
 * Zero external dependencies. Evaluates all 18 zhanguo snapshots for:
 *   1. Geometric straightness: Douglas-Peucker (0.03 deg / 0.08 deg) effective vertex density,
 *      long straight segments (>= threshold km, default 110 km), and axis-aligned latitude/
 *      longitude cuts (>= 80 km).
 *   2. Historical city & pass anchor matrix (~50 primary-source anchors across all 18 phases).
 *   3. Optional git-revision comparison (--compare-git <rev>) & diagnostic SVG export (--svg).
 *
 * Usage:
 *   node scripts/audit_zhanguo_borders.js
 *   node scripts/audit_zhanguo_borders.js --snap s_zhanguo_a
 *   node scripts/audit_zhanguo_borders.js --snap s_zhanguo_a --compare-git 279abdd~1
 *   node scripts/audit_zhanguo_borders.js --snap s_zhanguo_a --svg out.svg --compare-git 279abdd~1
 *   node scripts/audit_zhanguo_borders.js --check
 *   node scripts/audit_zhanguo_borders.js --json
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');
const { loadSources } = require('./build_atlas');

const ROOT = path.resolve(__dirname, '..');
const CORE_ROLES = new Set(['main', 'rival', 'protectorate']);
const SNAP_ORDER = [
  's_zhanguo_a', 's_zhanguo_a1', 's_zhanguo_a2', 's_zhanguo_b0', 's_zhanguo_b1',
  's_zhanguo_b', 's_zhanguo_b2a', 's_zhanguo_b2', 's_zhanguo_c', 's_zhanguo_c2',
  's_zhanguo_c3', 's_zhanguo_d', 's_zhanguo_e1', 's_zhanguo_e2',
  's_zhanguo_e3', 's_zhanguo_e4', 's_zhanguo_e5', 's_zhanguo_e6',
];
const SNAP_META = {
  s_zhanguo_a:   { short: 'a',   year: -403, span: '前403—前376' },
  s_zhanguo_a1:  { short: 'a1',  year: -375, span: '前375—前331' },
  s_zhanguo_a2:  { short: 'a2',  year: -330, span: '前330—前317' },
  s_zhanguo_b0:  { short: 'b0',  year: -316, span: '前316—前307' },
  s_zhanguo_b1:  { short: 'b1',  year: -306, span: '前306—前301' },
  s_zhanguo_b:   { short: 'b',   year: -300, span: '前300—前297' },
  s_zhanguo_b2a: { short: 'b2a', year: -296, span: '前296—前287' },
  s_zhanguo_b2:  { short: 'b2',  year: -286, span: '前286—前279' },
  s_zhanguo_c:  { short: 'c',  year: -278, span: '前278—前250' },
  s_zhanguo_c2: { short: 'c2', year: -249, span: '前249—前248' },
  s_zhanguo_c3: { short: 'c3', year: -247, span: '前247—前243' },
  s_zhanguo_d:  { short: 'd',  year: -242, span: '前242—前231' },
  s_zhanguo_e1: { short: 'e1', year: -230, span: '前230—前229' },
  s_zhanguo_e2: { short: 'e2', year: -228, span: '前228—前227' },
  s_zhanguo_e3: { short: 'e3', year: -226, span: '前226' },
  s_zhanguo_e4: { short: 'e4', year: -225, span: '前225—前224' },
  s_zhanguo_e5: { short: 'e5', year: -223, span: '前223' },
  s_zhanguo_e6: { short: 'e6', year: -222, span: '前222' },
};
const SHORTS = SNAP_ORDER.map((k) => SNAP_META[k].short);
const KM_PER_DEG = 111.32;
const NEAR_BORDER_KM = 8;

// Build phase map helper from ordered range entries: [[fromShort, toShort, expected], ...]
function phases(...ranges) {
  const idxOf = new Map(SHORTS.map((s, i) => [s, i]));
  const out = {};
  for (const [fromS, toS, val] of ranges) {
    const i0 = idxOf.get(fromS);
    const i1 = idxOf.get(toS);
    if (i0 === undefined || i1 === undefined || i0 > i1) {
      throw new Error(`Invalid phase range ${fromS}..${toS}`);
    }
    for (let i = i0; i <= i1; i++) out[SHORTS[i]] = val;
  }
  return out;
}

/**
 * Curated Warring States historical anchors (52 cities, passes, and border strongholds).
 * Coordinates for the 43 settlements match js/map_data.js; strategic passes/border towns
 * use historical site coordinates documented in《史记》《水经注》《读史方舆纪要》.
 * Array values indicate valid states across a mid-phase transfer.
 */
const ZHANGUO_ANCHORS = [
  // 秦核心与关隘
  { name: '咸阳', coord: [108.701, 34.331], kind: 'capital', expect: phases(['a', 'e6', '秦']), src: '史记·秦本纪（前350孝公迁咸阳）' },
  { name: '雍城', coord: [107.381, 34.461], kind: 'capital', expect: phases(['a', 'e6', '秦']), src: '史记·秦本纪（秦旧都）' },
  { name: '栎阳', coord: [109.25, 34.62], kind: 'capital', expect: phases(['a', 'e6', '秦']), src: '史记·秦本纪（前383献公迁栎阳）' },
  { name: '陈仓', coord: [107.14, 34.36], kind: 'pass', expect: phases(['a', 'e6', '秦']), src: '史记·秦本纪（秦西陲关中重镇）' },
  { name: '函谷关', coord: [110.92, 34.63], kind: 'pass', expect: phases(['a', 'e6', '秦']), src: '史记·秦本纪 / suite_cartography_ui.js（秦东门）' },
  { name: '武关', coord: [110.67, 33.24], kind: 'pass', expect: phases(['a', 'a1', ['秦', '楚']], ['a2', 'e6', '秦']), src: '史记·商君列传·楚世家（前340封商於，商於东门武关）' },
  { name: '阴晋', coord: [110.09, 34.56], kind: 'border', expect: phases(['a', 'a1', ['魏', '秦']], ['a2', 'e6', '秦']), src: '史记·秦本纪（前332魏纳阴晋；首屏保留函谷关属秦口径）' },
  { name: '少梁', coord: [110.44, 35.48], kind: 'border', expect: phases(['a', 'a1', '魏'], ['a2', 'e6', '秦']), src: '史记·秦本纪（前330雕阴之战后魏入河西）' },
  { name: '阳周', coord: [109.32, 37.05], kind: 'border', expect: phases(['a', 'a1', ['魏', '义渠']], ['a2', 'e6', '秦']), src: '史记·秦本纪（前328魏纳上郡十五县）' },
  { name: '义渠', coord: [107.64, 35.71], kind: 'capital', expect: phases(['a', 'b2', '义渠'], ['c', 'e6', '秦']), src: '史记·匈奴列传（前272秦灭义渠置北地郡）' },
  { name: '朐衍', coord: [107.40, 37.78], kind: 'border', expect: phases(['a', 'b2', ['义渠', '-']], ['c', 'e6', '秦']), src: '史记·匈奴列传（秦灭义渠后置北地郡）' },

  // 巴蜀汉中
  { name: '成都', coord: [104.071, 30.571], kind: 'capital', expect: phases(['a', 'a2', '蜀'], ['b0', 'e6', '秦']), src: '史记·秦本纪（前316司马错灭蜀）' },
  { name: '葭萌', coord: [105.84, 32.44], kind: 'border', expect: phases(['a', 'a2', '蜀'], ['b0', 'e6', '秦']), src: '华阳国志·蜀志（苴侯故邑）' },
  { name: '南郑', coord: [107.021, 33.071], kind: 'border', expect: phases(['a', 'a2', '蜀'], ['b0', 'e6', '秦']), src: '华阳国志 / suite_cartography_ui.js（周显王时属蜀，前312秦置汉中）' },
  { name: '江州', coord: [106.551, 29.561], kind: 'capital', expect: phases(['a', 'a2', '巴'], ['b0', 'e6', '秦']), src: '华阳国志·巴志（前316秦灭巴置巴郡）' },
  { name: '西城', coord: [109.03, 32.69], kind: 'border', expect: phases(['a', 'a2', '楚'], ['b0', 'e6', '秦']), src: '史记·楚世家（楚汉中下流，前312丹阳之战入秦）' },
  { name: '上庸', coord: [110.23, 32.22], kind: 'border', expect: phases(['a', 'a2', '楚'], ['b0', 'e6', '秦']), src: '史记·楚世家（楚汉中东境）' },

  // 魏韩周与中原腹地
  { name: '洛阳', coord: [112.451, 34.621], kind: 'capital', expect: phases(['a', 'c', '周'], ['c2', 'e6', '秦']), src: '史记·周本纪·秦本纪（前256灭西周、前249灭东周置三川郡）' },
  { name: '安邑', coord: [110.951, 35.121], kind: 'capital', expect: phases(['a', 'b2', '魏'], ['c', 'e6', '秦']), src: '史记·魏世家·秦本纪（前286秦取河东安邑）' },
  { name: '蒲坂', coord: [110.32, 34.84], kind: 'border', expect: phases(['a', 'b2', '魏'], ['c', 'e6', '秦']), src: '史记·魏世家（魏蒲坂，后入秦河东郡）' },
  { name: '大梁', coord: [114.351, 34.791], kind: 'capital', expect: phases(['a', 'e3', '魏'], ['e4', 'e6', '秦']), src: '史记·魏世家（前364迁大梁，前225王贲灭魏）' },
  { name: '濮阳', coord: [115.03, 35.76], kind: 'border', expect: phases(['a', 'c3', '魏'], ['d', 'e6', '秦']), src: '史记·秦始皇本纪（前242蒙骜拔魏二十城置东郡）' },
  { name: '野王', coord: [112.94, 35.09], kind: 'border', expect: phases(['a', 'b2', ['魏', '韩']], ['c', 'e6', '秦']), src: '史记·白起列传（前262白起拔韩野王绝上党道）' },
  { name: '邺城', coord: [114.351, 36.321], kind: 'border', expect: phases(['a', 'b2', '魏'], ['c', 'c3', '赵'], ['d', 'd', ['赵', '秦']], ['e1', 'e6', '秦']), src: '史记·赵世家·秦始皇本纪（前236秦拔赵邺九城）' },
  { name: '新郑', coord: [113.741, 34.401], kind: 'capital', expect: phases(['a', 'a', '郑'], ['a1', 'd', '韩'], ['e1', 'e6', '秦']), src: '史记·韩世家（前375灭郑迁新郑，前230韩亡）' },
  { name: '阳翟', coord: [113.471, 34.211], kind: 'capital', expect: phases(['a', 'd', '韩'], ['e1', 'e6', '秦']), src: '史记·韩世家（韩初都，后为秦颍川郡治）' },
  { name: '荥阳', coord: [113.38, 34.79], kind: 'border', expect: phases(['a', 'c', '韩'], ['c2', 'e6', '秦']), src: '史记·秦本纪（前249韩献成皋巩，秦置三川郡）' },
  { name: '宜阳', coord: [112.18, 34.52], kind: 'border', expect: phases(['a', 'a2', '韩'], ['b0', 'b0', ['韩', '秦']], ['b1', 'e6', '秦']), src: '史记·秦本纪（前307甘茂拔韩宜阳）' },
  { name: '上党', coord: [113.111, 36.191], kind: 'border', expect: phases(['a', 'b2', '韩'], ['c', 'e6', '秦']), src: '史记·白起列传（前260长平之战后秦定上党）' },
  { name: '宛', coord: [112.531, 33.001], kind: 'border', expect: phases(['a', 'b', '韩'], ['b2a', 'b2', ['韩', '秦']], ['c', 'e6', '秦']), src: '史记·秦本纪（前292/291拔宛，前272置南阳郡）' },
  { name: '穰', coord: [112.09, 32.69], kind: 'border', expect: phases(['a', 'b', '韩'], ['b2a', 'b2', ['韩', '秦']], ['c', 'e6', '秦']), src: '史记·穰侯列传（韩穰邑，魏冉封地后归秦南阳郡）' },

  // 赵与中山
  { name: '晋阳', coord: [112.551, 37.871], kind: 'capital', expect: phases(['a', 'c2', '赵'], ['c3', 'e6', '秦']), src: '史记·秦始皇本纪（前247蒙骜攻赵定太原郡）' },
  { name: '邯郸', coord: [114.491, 36.611], kind: 'capital', expect: phases(['a', 'e1', '赵'], ['e2', 'e6', '秦']), src: '史记·赵世家（前228王翦拔邯郸）' },
  { name: '代', coord: [114.551, 40.151], kind: 'border', expect: phases(['a', 'e1', '赵'], ['e2', 'e5', '代'], ['e6', 'e6', '秦']), src: '史记·赵世家（前228公子嘉奔代，前222王贲灭代）' },
  { name: '云中', coord: [111.201, 40.251], kind: 'border', expect: phases(['a', 'b1', '-'], ['b', 'e1', '赵'], ['e2', 'e5', '代'], ['e6', 'e6', '秦']), src: '史记·赵世家（前300武灵王辟云中；suite_cartography_ui.js）' },
  { name: '九原', coord: [109.84, 40.66], kind: 'border', expect: phases(['a', 'b1', '-'], ['b', 'e1', '赵'], ['e2', 'e5', ['代', '赵', '-']], ['e6', 'e6', '秦']), src: '史记·赵世家（赵置九原郡，阴山南麓）' },
  { name: '灵寿', coord: [114.381, 38.311], kind: 'capital', expect: phases(['a', 'b', '中山'], ['b2a', 'e1', '赵'], ['e2', 'e6', '秦']), src: '史记·赵世家（前296赵灭中山）' },
  { name: '井陉', coord: [114.13, 38.03], kind: 'pass', expect: phases(['a', 'e1', '赵'], ['e2', 'e6', '秦']), src: '史记·赵世家·水经注（太行井陉道为赵控中山要冲）' },

  // 宋鲁齐燕越
  { name: '商丘', coord: [115.65, 34.42], kind: 'capital', expect: phases(['a', 'b2a', '宋'], ['b2', 'e3', '魏'], ['e4', 'e6', '秦']), src: '史记·宋微子世家（前286齐灭宋，魏得商丘）' },
  { name: '定陶', coord: [115.57, 35.07], kind: 'border', expect: phases(['a', 'b2a', '宋'], ['b2', 'c3', '齐'], ['d', 'e6', '秦']), src: '史记·货殖列传（陶为宋邑，前286入齐，后入秦）' },
  { name: '彭城', coord: [117.18, 34.26], kind: 'border', expect: phases(['a', 'b2a', '宋'], ['b2', 'e4', '楚'], ['e5', 'e6', '秦']), src: '水经注·济水 / suite_cartography_ui.js（宋彭城，前286入楚）' },
  { name: '曲阜', coord: [116.99, 35.6], kind: 'capital', expect: phases(['a', 'b2', '鲁'], ['c', 'c', ['鲁', '楚']], ['c2', 'e4', '楚'], ['e5', 'e6', '秦']), src: '史记·鲁周公世家（前256迁鲁于莒，前249楚灭鲁）' },
  { name: '临淄', coord: [118.351, 36.821], kind: 'capital', expect: phases(['a', 'e6', '齐']), src: '史记·田敬仲完世家（齐都，前221乃亡）' },
  { name: '即墨', coord: [120.451, 36.391], kind: 'border', expect: phases(['a', 'e6', '齐']), src: '史记·田单列传（齐东重镇）' },
  { name: '之罘', coord: [120.76, 37.8], kind: 'border', expect: phases(['a', 'e6', '齐']), src: '史记·封禅书（齐八神祠阳主于之罘）' },
  { name: '琅琊', coord: [119.98, 35.65], kind: 'border', expect: phases(['a', 'a1', '越'], ['a2', 'e6', '齐']), src: 'suite_cartography_ui.js（越勾践北徙琅琊，前330后属齐）' },
  { name: '蓟城', coord: [116.321, 39.901], kind: 'capital', expect: phases(['a', 'e2', '燕'], ['e3', 'e6', '秦']), src: '史记·燕召公世家（前226王翦拔蓟）' },
  { name: '襄平', coord: [123.171, 41.271], kind: 'border', expect: phases(['a', 'b1', '-'], ['b', 'e5', '燕'], ['e6', 'e6', '秦']), src: '史记·匈奴列传（前300秦开置辽东郡，前222灭燕）' },
  { name: '吴', coord: [120.621, 31.301], kind: 'capital', expect: phases(['a', 'b0', '越'], ['b1', 'e4', '楚'], ['e5', 'e6', '秦']), src: '史记·越王勾践世家（前306楚灭越置吴）' },
  { name: '会稽', coord: [120.58, 30.0], kind: 'border', expect: phases(['a', 'b0', '越'], ['b1', 'e4', '楚'], ['e5', 'e6', '秦']), src: '史记·越王勾践世家（越都，前306入楚）' },
  { name: '金陵邑', coord: [118.801, 32.061], kind: 'border', expect: phases(['a', 'a1', '越'], ['a2', 'e4', '楚'], ['e5', 'e6', '秦']), src: '太平寰宇记 / 史记（前333楚威王灭越置金陵邑）' },

  // 楚腹地与南境
  { name: '郢都', coord: [112.201, 30.351], kind: 'capital', expect: phases(['a', 'b2', '楚'], ['c', 'e6', '秦']), src: '史记·白起列传（前278白起拔郢置南郡）' },
  { name: '夷陵', coord: [111.286, 30.692], kind: 'border', expect: phases(['a', 'b2', '楚'], ['c', 'e6', '秦']), src: '史记·白起列传（前278拔郢烧夷陵）' },
  { name: '襄阳', coord: [112.14, 32.04], kind: 'border', expect: phases(['a', 'b2', '楚'], ['c', 'e6', '秦']), src: '史记·白起列传（前279白起攻楚取鄢邓）' },
  { name: '方城', coord: [113.01, 33.26], kind: 'pass', expect: phases(['a', 'e4', '楚'], ['e5', 'e6', '秦']), src: '左传·战国策（楚北塞方城之险）' },
  { name: '随', coord: [113.38, 31.69], kind: 'border', expect: phases(['a', 'e4', '楚'], ['e5', 'e6', '秦']), src: '曾侯乙墓（战国早中期楚北重镇）' },
  { name: '陈郢', coord: [114.881, 33.781], kind: 'capital', expect: phases(['a', 'e4', '楚'], ['e5', 'e6', '秦']), src: '史记·楚世家（前278楚顷襄王徙都陈）' },
  { name: '寿春', coord: [116.781, 32.581], kind: 'capital', expect: phases(['a', 'e4', '楚'], ['e5', 'e6', '秦']), src: '史记·楚世家（前241迁寿春，前223秦灭楚）' },
  { name: '皖', coord: [116.57, 30.63], kind: 'border', expect: phases(['a', 'e4', '楚'], ['e5', 'e6', '秦']), src: '汉书·地理志（春秋皖国，战国属楚）' },
  { name: '长沙', coord: [112.94, 28.23], kind: 'border', expect: phases(['a', 'e4', '楚'], ['e5', 'e6', '秦']), src: '史记·楚世家（楚南重镇，前223入秦置长沙郡）' },
];

// ---------------- Geometry helpers ----------------
function segKm(a, b) {
  const cosLat = Math.cos(((a[1] + b[1]) * 0.5 * Math.PI) / 180);
  return Math.hypot((b[0] - a[0]) * cosLat, b[1] - a[1]) * KM_PER_DEG;
}

function distPtSegDeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function distPtSegKm(px, py, ax, ay, bx, by) {
  const cosLat = Math.cos((py * Math.PI) / 180);
  const dx = (bx - ax) * cosLat;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, (((px - ax) * cosLat) * dx + (py - ay) * dy) / l2)) : 0;
  return Math.hypot((px - ax) * cosLat - t * dx, py - ay - t * dy) * KM_PER_DEG;
}

function douglasPeucker(pts, eps) {
  if (pts.length <= 2) return pts.slice();
  let dmax = 0;
  let idx = 0;
  const [x1, y1] = pts[0];
  const [x2, y2] = pts[pts.length - 1];
  for (let i = 1; i < pts.length - 1; i++) {
    const d = distPtSegDeg(pts[i][0], pts[i][1], x1, y1, x2, y2);
    if (d > dmax) {
      dmax = d;
      idx = i;
    }
  }
  if (dmax > eps) {
    return douglasPeucker(pts.slice(0, idx + 1), eps)
      .slice(0, -1)
      .concat(douglasPeucker(pts.slice(idx), eps));
  }
  return [pts[0], pts[pts.length - 1]];
}

function ringsOfShape(shape) {
  if (!shape) return [];
  if (shape.type === 'Polygon') return shape.coordinates;
  if (shape.type === 'MultiPolygon') return shape.coordinates.flat();
  return [];
}

function pipRing(ring, x, y) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function pointInShape(shape, x, y) {
  if (!shape) return false;
  const polys = shape.type === 'Polygon' ? [shape.coordinates] : shape.coordinates;
  for (const poly of polys) {
    if (!poly.length || !pipRing(poly[0], x, y)) continue;
    let inHole = false;
    for (let h = 1; h < poly.length; h++) {
      if (pipRing(poly[h], x, y)) {
        inHole = true;
        break;
      }
    }
    if (!inHole) return true;
  }
  return false;
}

function borderDistKm(shape, x, y) {
  let best = Infinity;
  for (const ring of ringsOfShape(shape)) {
    for (let i = 1; i < ring.length; i++) {
      const d = distPtSegKm(x, y, ring[i - 1][0], ring[i - 1][1], ring[i][0], ring[i][1]);
      if (d < best) best = d;
    }
  }
  return best;
}

function pointNearShapeBorder(shape, x, y, maxDeg = 0.08) {
  for (const ring of ringsOfShape(shape)) {
    for (let i = 1; i < ring.length; i++) {
      if (distPtSegDeg(x, y, ring[i - 1][0], ring[i - 1][1], ring[i][0], ring[i][1]) <= maxDeg) {
        return true;
      }
    }
  }
  return false;
}

// ---------------- Snapshot Loading (Current & Git Revision) ----------------
function loadCurrentZhanguo(doc) {
  const out = {};
  for (const sk of SNAP_ORDER) {
    const snap = doc.snapshots[sk];
    const pols = (snap.polities || [])
      .map((idx) => doc.features[idx])
      .filter((f) => CORE_ROLES.has(f.role) && f.shape);
    out[sk] = { caption: snap.caption || sk, polities: pols };
  }
  return out;
}

function loadGitZhanguo(rev) {
  const fileCache = new Map();
  const readGeo = (sk) => {
    if (!fileCache.has(sk)) {
      const raw = execFileSync('git', ['show', `${rev}:data/atlas/zhanguo/${sk}.geojson`], {
        cwd: ROOT,
        maxBuffer: 20 * 1024 * 1024,
      }).toString('utf8');
      const gj = JSON.parse(raw);
      const byId = new Map();
      for (const f of gj.features || []) byId.set(f.id, f);
      fileCache.set(sk, { gj, byId });
    }
    return fileCache.get(sk);
  };
  const out = {};
  for (const sk of SNAP_ORDER) {
    const { gj } = readGeo(sk);
    const pols = [];
    for (const ref of (gj.snapshot && gj.snapshot.polities) || []) {
      const slash = ref.indexOf('/');
      const srcSnap = slash === -1 ? sk : ref.slice(0, slash);
      const fid = slash === -1 ? ref : ref.slice(slash + 1);
      const feat = readGeo(srcSnap).byId.get(fid);
      if (!feat || !feat.properties || !CORE_ROLES.has(feat.properties.role)) continue;
      pols.push({
        title: feat.properties.title,
        role: feat.properties.role,
        tint: feat.properties.tint,
        anchor: feat.properties.anchor,
        shape: feat.geometry,
      });
    }
    out[sk] = { caption: (gj.snapshot && gj.snapshot.caption) || sk, polities: pols };
  }
  return out;
}

// ---------------- Module A: Geometric Straightness Audit ----------------
function analyzeSnapshotStraightness(snapData, thresholdKm = 110) {
  const perPolity = [];
  const rawLongSegs = [];
  const axisSegs = [];

  for (const pol of snapData.polities) {
    const rings = ringsOfShape(pol.shape);
    let rawPts = 0;
    let dp3Pts = 0;
    let dp8Pts = 0;
    let perimKm = 0;
    let maxSegKm = 0;

    for (const ring of rings) {
      rawPts += ring.length;
      for (let i = 1; i < ring.length; i++) perimKm += segKm(ring[i - 1], ring[i]);

      const s3 = douglasPeucker(ring, 0.03);
      const s8 = douglasPeucker(ring, 0.08);
      dp3Pts += s3.length;
      dp8Pts += s8.length;

      for (let i = 1; i < s8.length; i++) {
        const a = s8[i - 1];
        const b = s8[i];
        const km = segKm(a, b);
        if (km > maxSegKm) maxSegKm = km;

        const dLon = Math.abs(b[0] - a[0]);
        const dLat = Math.abs(b[1] - a[1]);
        const isHoriz = km >= 80 && dLat < 0.06 && dLon > 0.5;
        const isVert = km >= 80 && dLon < 0.06 && dLat > 0.5;

        if (km >= thresholdKm || isHoriz || isVert) {
          const mid = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5];
          const partners = [];
          for (const other of snapData.polities) {
            if (other.title === pol.title) continue;
            if (pointNearShapeBorder(other.shape, mid[0], mid[1], 0.09)) {
              partners.push(other.title);
            }
          }
          const rec = {
            polity: pol.title,
            partners,
            km: Math.round(km),
            from: a,
            to: b,
            mid,
            axisKind: isHoriz ? '水平纬线' : isVert ? '垂直经线' : null,
          };
          if (km >= thresholdKm) rawLongSegs.push(rec);
          if (isHoriz || isVert) axisSegs.push(rec);
        }
      }
    }

    perPolity.push({
      title: pol.title,
      rawPts,
      dp3Pts,
      dp8Pts,
      dp3Ratio: rawPts ? +(dp3Pts / rawPts).toFixed(2) : 0,
      dp3Per1000km: perimKm ? Math.round((dp3Pts / perimKm) * 1000) : 0,
      perimKm: Math.round(perimKm),
      maxStraightKm: Math.round(maxSegKm),
    });
  }

  // Deduplicate shared borders (Polity A <-> Polity B around same midpoint or overlapping span)
  const deduped = [];
  for (const seg of rawLongSegs.sort((x, y) => y.km - x.km)) {
    const dup = deduped.find((d) => {
      const distMid = segKm(d.mid, seg.mid);
      const samePair =
        (d.polity === seg.polity && d.partner === seg.partners[0]) ||
        (d.partners.includes(seg.polity) && seg.partners.includes(d.polity));
      if (samePair && distMid < 95) return true;
      return distMid < 25 && Math.abs(d.km - seg.km) < 25;
    });
    if (!dup) {
      deduped.push({
        ...seg,
        partner: seg.partners[0] || null,
        label: seg.partners.length ? `${seg.polity}↔${seg.partners[0]}` : `${seg.polity}外界`,
      });
    }
  }

  const dedupAxis = [];
  for (const seg of axisSegs.sort((x, y) => y.km - x.km)) {
    const dup = dedupAxis.find((d) => segKm(d.mid, seg.mid) < 25 && d.axisKind === seg.axisKind);
    if (!dup) {
      dedupAxis.push({
        ...seg,
        label: seg.partners.length ? `${seg.polity}↔${seg.partners[0]}` : `${seg.polity}外界`,
      });
    }
  }

  const totalRaw = perPolity.reduce((s, r) => s + r.rawPts, 0);
  const totalDp3 = perPolity.reduce((s, r) => s + r.dp3Pts, 0);
  const worst = perPolity.reduce((m, r) => Math.max(m, r.maxStraightKm), 0);

  return {
    perPolity,
    longSegs: deduped,
    axisSegs: dedupAxis,
    summary: {
      polityCount: perPolity.length,
      rawPts: totalRaw,
      dp3Pts: totalDp3,
      dp3Ratio: totalRaw ? +(totalDp3 / totalRaw).toFixed(2) : 0,
      maxStraightKm: worst,
      longSegCount: deduped.length,
      axisSegCount: dedupAxis.length,
    },
  };
}

// ---------------- Module B: Historical Anchor Matrix Audit ----------------
function auditSnapshotAnchors(snapKey, snapData) {
  const short = SNAP_META[snapKey].short;
  const results = [];

  for (const anchor of ZHANGUO_ANCHORS) {
    const rawExpected = anchor.expect[short];
    const allowed = Array.isArray(rawExpected) ? rawExpected : [rawExpected];
    const [lon, lat] = anchor.coord;

    const hits = [];
    for (const pol of snapData.polities) {
      if (pointInShape(pol.shape, lon, lat)) hits.push(pol);
    }

    const actualTitles = hits.map((h) => h.title);
    const actualStr = actualTitles.length ? actualTitles.join('+') : '-';
    const expectedStr = allowed.join('/');

    let status;
    let distKm = null;

    if (allowed.includes('-')) {
      // Expected outside core polities (e.g., Yunzhong/Xiangping before 300 BCE)
      if (actualTitles.length === 0 || allowed.some((e) => actualTitles.includes(e))) {
        status = 'PASS';
      } else {
        status = 'WRONG_POLITY';
      }
    } else if (actualTitles.length === 0) {
      status = 'OUTSIDE_ALL';
    } else {
      const matched = hits.find((h) => allowed.includes(h.title));
      if (!matched) {
        status = 'WRONG_POLITY';
      } else {
        distKm = +borderDistKm(matched.shape, lon, lat).toFixed(1);
        status = distKm < NEAR_BORDER_KM ? 'NEAR_BORDER' : 'PASS';
      }
    }

    results.push({
      name: anchor.name,
      kind: anchor.kind,
      coord: anchor.coord,
      expected: expectedStr,
      actual: actualStr,
      status,
      borderDistKm: distKm,
      src: anchor.src,
    });
  }

  const counts = { PASS: 0, NEAR_BORDER: 0, WRONG_POLITY: 0, OUTSIDE_ALL: 0 };
  for (const r of results) counts[r.status]++;
  return { results, counts };
}

// ---------------- Module C: Diagnostic SVG Renderer ----------------
class MercatorProjector {
  constructor(width, height, bounds) {
    this.width = width;
    this.height = height;
    this.bounds = bounds;
    const RAD_TO_DEG = 180 / Math.PI;
    const DEG_TO_RAD = Math.PI / 180;
    const latToMerc = (lat) => Math.log(Math.tan(Math.PI * 0.25 + lat * DEG_TO_RAD * 0.5));
    const spanLng = bounds.east - bounds.west;
    const spanLat = (latToMerc(bounds.north) - latToMerc(bounds.south)) * RAD_TO_DEG;
    this.scale = Math.min(width / spanLng, height / spanLat);
    this.padX = (width - spanLng * this.scale) * 0.5;
    this.padY = (height - spanLat * this.scale) * 0.5;
    this.northMerc = latToMerc(bounds.north);
    this._latToMerc = latToMerc;
  }

  toScreen(lng, lat) {
    const x = (lng - this.bounds.west) * this.scale + this.padX;
    const y = (this.northMerc - this._latToMerc(lat)) * (180 / Math.PI) * this.scale + this.padY;
    return [x, y];
  }
}

function loadHydroData() {
  const sb = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js', 'china_geo_data.js'), 'utf8'), sb);
  return sb.window.HYDRO_DATA || { rivers: [], lakes: [] };
}

function isHydroVisible(item, year) {
  if (!item) return false;
  if (item.appear !== undefined && year < item.appear) return false;
  if (item.vanish !== undefined && year >= item.vanish) return false;
  return true;
}

function shapeToSvgPath(shape, proj) {
  const parts = [];
  for (const ring of ringsOfShape(shape)) {
    if (!ring.length) continue;
    let d = '';
    for (let i = 0; i < ring.length; i++) {
      const [px, py] = proj.toScreen(ring[i][0], ring[i][1]);
      d += (i === 0 ? 'M' : 'L') + px.toFixed(1) + ' ' + py.toFixed(1);
    }
    parts.push(d + 'Z');
  }
  return parts.join('');
}

function escXml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function estTextWidth(str, fontSize) {
  let w = 0;
  for (const ch of String(str)) {
    w += ch.charCodeAt(0) > 127 ? fontSize * 1.02 : fontSize * 0.58;
  }
  return w;
}

function generateDiagnosticSvg(snapKey, snapData, straightReport, anchorReport, opts = {}) {
  const proj = new MercatorProjector(1000, 700, { west: 66, east: 142, south: 14, north: 55 });
  const [vx0, vy0] = proj.toScreen(101.2, 43.2);
  const [vx1, vy1] = proj.toScreen(125.2, 23.8);
  const vx = +vx0.toFixed(1);
  const vy = +vy0.toFixed(1);
  const vw = +(vx1 - vx0).toFixed(1);
  const vh = +(vy1 - vy0).toFixed(1);

  const outWidth = 1200;
  const outHeight = Math.round((outWidth * vh) / vw);
  const year = SNAP_META[snapKey].year;

  const terrainB64 = fs.readFileSync(path.join(ROOT, 'assets', 'terrain_relief.webp')).toString('base64');
  const hydro = loadHydroData();

  const lines = [];
  lines.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${outWidth}" height="${outHeight}" viewBox="${vx} ${vy} ${vw} ${vh}">`);
  lines.push(`<defs><style>
    text { font-family: "PingFang SC", "Hiragino Sans GB", "STHeiti", "Microsoft YaHei", sans-serif; }
    .pol-label { font-size: 6.8px; font-weight: 700; fill: #1f1c18; paint-order: stroke; stroke: rgba(248,244,234,0.92); stroke-width: 1.8px; stroke-linejoin: round; }
    .pill-txt { font-size: 3.9px; font-weight: 700; fill: #991b1b; }
    .anc-txt { font-size: 3.8px; font-weight: 600; paint-order: stroke; stroke: rgba(255,252,245,0.96); stroke-width: 1.5px; stroke-linejoin: round; }
    .ui-title { font-size: 5.5px; font-weight: 700; fill: #1f1c18; }
    .ui-sub { font-size: 3.9px; fill: #4a453d; }
    .ui-leg { font-size: 3.9px; fill: #2c2a26; }
  </style></defs>`);

  // 1. Parchment + Terrain backdrop
  lines.push(`<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="#f3efe4" />`);
  lines.push(`<image href="data:image/webp;base64,${terrainB64}" x="-80" y="-40" width="1160" height="780" preserveAspectRatio="none" opacity="0.78" />`);

  // 2. Hydrography (lakes + rank 1-2 rivers active in snapshot year)
  lines.push('<g id="hydro" opacity="0.72">');
  for (const lk of hydro.lakes || []) {
    if (!isHydroVisible(lk, year)) continue;
    const d = (lk.rings || []).map((r) => {
      let s = '';
      for (let i = 0; i < r.length; i++) {
        const [px, py] = proj.toScreen(r[i][0], r[i][1]);
        s += (i === 0 ? 'M' : 'L') + px.toFixed(1) + ' ' + py.toFixed(1);
      }
      return s + 'Z';
    }).join('');
    if (d) lines.push(`<path d="${d}" fill="#90bdd4" fill-opacity="0.55" stroke="#3b7ea1" stroke-width="0.35" />`);
  }
  for (const riv of hydro.rivers || []) {
    if (riv.rank > 2 || !isHydroVisible(riv, year)) continue;
    let d = '';
    for (const line of riv.lines || []) {
      for (let i = 0; i < line.length; i++) {
        const [px, py] = proj.toScreen(line[i][0], line[i][1]);
        d += (i === 0 ? 'M' : 'L') + px.toFixed(1) + ' ' + py.toFixed(1);
      }
    }
    if (!d) continue;
    const sw = riv.rank === 1 ? '1.05' : '0.58';
    lines.push(`<path d="${d}" fill="none" stroke="#2c6f94" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" />`);
  }
  lines.push('</g>');

  // 3. Current polity fills & ink outlines
  lines.push('<g id="polities-current">');
  for (const pol of snapData.polities) {
    const d = shapeToSvgPath(pol.shape, proj);
    const fill = pol.tint || '#8a7f70';
    lines.push(`<path d="${d}" fill="${fill}" fill-opacity="0.22" fill-rule="evenodd" stroke="#2c2a26" stroke-width="0.62" stroke-linejoin="round" />`);
  }
  lines.push('</g>');

  // 4. Optional previous git revision overlay (teal dashed)
  if (opts.compareData) {
    lines.push('<g id="polities-compare">');
    for (const pol of opts.compareData.polities) {
      const d = shapeToSvgPath(pol.shape, proj);
      lines.push(`<path d="${d}" fill="none" stroke="#0f766e" stroke-width="0.92" stroke-dasharray="2.4 1.4" stroke-linejoin="round" opacity="0.92" />`);
    }
    lines.push('</g>');
  }

  // 5. Anomalous straight segments (crimson bold) & axis-aligned lines (magenta dashed)
  lines.push('<g id="straight-segments">');
  const topSegs = straightReport.longSegs.slice(0, 14);
  const segCallouts = [];
  topSegs.forEach((seg, idx) => {
    const [x1, y1] = proj.toScreen(seg.from[0], seg.from[1]);
    const [x2, y2] = proj.toScreen(seg.to[0], seg.to[1]);
    lines.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#dc2626" stroke-width="1.65" stroke-linecap="round" />`);
    if (seg.axisKind) {
      lines.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#c026d3" stroke-width="0.95" stroke-dasharray="1.8 1.4" />`);
    }
    const [mx, my] = proj.toScreen(seg.mid[0], seg.mid[1]);
    const text = `#${idx + 1} ${seg.km}km ${seg.label}`;
    segCallouts.push({
      cx: mx,
      cy: my,
      w: +(estTextWidth(text, 3.9) + 4.5).toFixed(1),
      h: 6.0,
      text,
      isAxis: Boolean(seg.axisKind),
    });
  });

  // Also highlight any axis-aligned segment < thresholdKm that wasn't already in topSegs
  for (const ax of straightReport.axisSegs) {
    if (topSegs.some((s) => segKm(s.mid, ax.mid) < 25)) continue;
    const [x1, y1] = proj.toScreen(ax.from[0], ax.from[1]);
    const [x2, y2] = proj.toScreen(ax.to[0], ax.to[1]);
    lines.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#c026d3" stroke-width="1.4" stroke-dasharray="2.0 1.2" />`);
  }
  lines.push('</g>');

  // 6. Polity labels
  lines.push('<g id="polity-labels">');
  for (const pol of snapData.polities) {
    if (!pol.anchor) continue;
    const [ax, ay] = proj.toScreen(pol.anchor[0], pol.anchor[1]);
    lines.push(`<text x="${ax.toFixed(1)}" y="${(ay + 2.2).toFixed(1)}" text-anchor="middle" class="pol-label">${escXml(pol.title)}</text>`);
  }
  lines.push('</g>');

  // 7. Anchor city/pass pins & collision-free callouts
  lines.push('<g id="anchors">');
  const anchorCallouts = [];
  for (const r of anchorReport.results) {
    const [px, py] = proj.toScreen(r.coord[0], r.coord[1]);
    if (r.status === 'PASS') {
      lines.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="1.45" fill="#15803d" stroke="#fff" stroke-width="0.45" />`);
      if (r.kind === 'capital') {
        anchorCallouts.push({ cx: px, cy: py - 5, w: +(estTextWidth(r.name, 3.8) + 2.4).toFixed(1), h: 5.4, text: r.name, color: '#14532d', pinX: px, pinY: py, isFail: false });
      }
    } else if (r.status === 'NEAR_BORDER') {
      lines.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="2.0" fill="#d97706" stroke="#fff" stroke-width="0.55" />`);
      const label = `${r.name}(近界${r.borderDistKm}km)`;
      anchorCallouts.push({ cx: px, cy: py - 6.5, w: +(estTextWidth(label, 3.8) + 3.0).toFixed(1), h: 5.5, text: label, color: '#b45309', pinX: px, pinY: py, isFail: false });
    } else {
      const col = r.status === 'WRONG_POLITY' ? '#ea580c' : '#b91c1c';
      lines.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="2.55" fill="${col}" stroke="#fff" stroke-width="0.7" />`);
      const label = r.status === 'WRONG_POLITY' ? `${r.name}(应${r.expected}/实${r.actual})` : `${r.name}(应${r.expected}/界外)`;
      anchorCallouts.push({ cx: px, cy: py - 7.5, w: +(estTextWidth(label, 3.8) + 4.0).toFixed(1), h: 5.8, text: label, color: col, pinX: px, pinY: py, isFail: true });
    }
  }

  // Place straight-line callouts first, then anchor callouts avoiding both
  const allBoxes = [];
  const titleText = opts.compareRev
    ? `${snapKey}（${SNAP_META[snapKey].span}）· #675 前后边界对比与直线诊断`
    : `${snapKey}（${SNAP_META[snapKey].span}）· 直线边界与史实城邑锚点诊断`;
  const subText = `3km有效折点=${straightReport.summary.dp3Pts} (抽稀比${straightReport.summary.dp3Ratio}) · 最长单直段=${straightReport.summary.maxStraightKm}km · 锚点: 通过${anchorReport.counts.PASS} 近界${anchorReport.counts.NEAR_BORDER} 错归/界外${anchorReport.counts.WRONG_POLITY + anchorReport.counts.OUTSIDE_ALL}`;
  const bannerW = Math.ceil(Math.max(estTextWidth(titleText, 5.5), estTextWidth(subText, 3.9)) + 8);
  const legendW = 114;
  const legendH = opts.compareData ? 32.5 : 26.5;

  const headerObstacle = { x: vx + 2, y: vy + 2, w: bannerW + 2, h: 24 };
  const legendObstacle = { x: vx + 2, y: vy + vh - legendH - 3, w: legendW + 2, h: legendH + 2 };
  const reserved = [headerObstacle, legendObstacle];

  // Also reserve polity name labels so callouts don't cover them
  for (const pol of snapData.polities) {
    if (!pol.anchor) continue;
    const [ax, ay] = proj.toScreen(pol.anchor[0], pol.anchor[1]);
    const pw = estTextWidth(pol.title, 6.8) + 2;
    reserved.push({ x: ax - pw * 0.5, y: ay - 4.5, w: pw, h: 8.5 });
  }

  const placeAgainst = (items) => {
    const overlapArea = (a, b) => {
      const ix = Math.max(0, Math.min(a.x + a.w + 1.5, b.x + b.w + 1.5) - Math.max(a.x, b.x));
      const iy = Math.max(0, Math.min(a.y + a.h + 1.2, b.y + b.h + 1.2) - Math.max(a.y, b.y));
      return ix * iy;
    };
    const tightOffsets = [
      [0, -4.8], [0, 5.8], [-7, -3], [7, -3], [-7, 4], [7, 4],
      [0, -9], [0, 9.5], [-12, 0], [12, 0], [-11, -7], [11, -7],
      [0, -13.5], [0, 14], [14, -6], [-14, -6], [14, 7], [-14, 7],
    ];
    const wideOffsets = [
      [0, 0], [0, -8], [0, 8], [12, 0], [-12, 0],
      [12, -8], [-12, -8], [12, 8], [-12, 8],
      [0, -16], [0, 16], [22, -6], [-22, -6], [22, 10], [-22, 10],
      [0, -24], [0, 24], [30, 0], [-30, 0],
    ];
    for (const item of items) {
      const offsets = item.pinX !== undefined && !item.isFail ? tightOffsets : wideOffsets;
      const baseCx = item.pinX !== undefined && !item.isFail ? item.pinX : item.cx;
      const baseCy = item.pinY !== undefined && !item.isFail ? item.pinY : item.cy;
      let best = null;
      let bestPenalty = Infinity;
      for (const [ox, oy] of offsets) {
        const box = {
          x: Math.max(vx + 2, Math.min(vx + vw - item.w - 2, baseCx - item.w * 0.5 + ox)),
          y: Math.max(vy + 2, Math.min(vy + vh - item.h - 2, baseCy - item.h * 0.5 + oy)),
          w: item.w,
          h: item.h,
        };
        let pen = 0;
        for (const p of reserved) pen += overlapArea(box, p);
        for (const p of allBoxes) pen += overlapArea(box, p);
        if (pen === 0) {
          best = box;
          break;
        }
        if (pen < bestPenalty) {
          bestPenalty = pen;
          best = box;
        }
      }
      allBoxes.push(best);
      item.box = best;
    }
  };

  placeAgainst(segCallouts);
  // Prioritize failed/near-border anchor labels over green capitals
  anchorCallouts.sort((a, b) => (b.isFail ? 1 : 0) - (a.isFail ? 1 : 0));
  placeAgainst(anchorCallouts);

  for (const sc of segCallouts) {
    const b = sc.box;
    const borderCol = sc.isAxis ? '#c026d3' : '#dc2626';
    lines.push(`<line x1="${sc.cx.toFixed(1)}" y1="${sc.cy.toFixed(1)}" x2="${(b.x + b.w * 0.5).toFixed(1)}" y2="${(b.y + b.h * 0.5).toFixed(1)}" stroke="${borderCol}" stroke-width="0.4" opacity="0.7" />`);
    lines.push(`<rect x="${b.x.toFixed(1)}" y="${b.y.toFixed(1)}" width="${b.w.toFixed(1)}" height="${b.h.toFixed(1)}" rx="1.6" fill="rgba(255,250,248,0.93)" stroke="${borderCol}" stroke-width="0.55" />`);
    lines.push(`<text x="${(b.x + b.w * 0.5).toFixed(1)}" y="${(b.y + b.h - 1.5).toFixed(1)}" text-anchor="middle" class="pill-txt">${escXml(sc.text)}</text>`);
  }

  for (const ac of anchorCallouts) {
    const b = ac.box;
    if (ac.isFail) {
      lines.push(`<line x1="${ac.pinX.toFixed(1)}" y1="${ac.pinY.toFixed(1)}" x2="${(b.x + b.w * 0.5).toFixed(1)}" y2="${(b.y + b.h * 0.5).toFixed(1)}" stroke="${ac.color}" stroke-width="0.45" opacity="0.8" />`);
      lines.push(`<rect x="${b.x.toFixed(1)}" y="${b.y.toFixed(1)}" width="${b.w.toFixed(1)}" height="${b.h.toFixed(1)}" rx="1.3" fill="rgba(255,247,240,0.94)" stroke="${ac.color}" stroke-width="0.45" />`);
    }
    lines.push(`<text x="${(b.x + b.w * 0.5).toFixed(1)}" y="${(b.y + b.h - 1.3).toFixed(1)}" text-anchor="middle" fill="${ac.color}" class="anc-txt">${escXml(ac.text)}</text>`);
  }
  lines.push('</g>');

  // 8. Title banner & Legend
  lines.push(`<rect x="${(vx + 2.5).toFixed(1)}" y="${(vy + 2.5).toFixed(1)}" width="${bannerW}" height="21" rx="2.5" fill="rgba(251,248,240,0.93)" stroke="#b8ae9c" stroke-width="0.5" />`);
  lines.push(`<text x="${(vx + 6).toFixed(1)}" y="${(vy + 10.6).toFixed(1)}" class="ui-title">${escXml(titleText)}</text>`);
  lines.push(`<text x="${(vx + 6).toFixed(1)}" y="${(vy + 18.0).toFixed(1)}" class="ui-sub">${escXml(subText)}</text>`);

  const lx = vx + 2.5;
  const ly = vy + vh - legendH - 2.5;
  lines.push(`<rect x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" width="${legendW}" height="${legendH}" rx="2.5" fill="rgba(251,248,240,0.93)" stroke="#b8ae9c" stroke-width="0.5" />`);
  let rowY = ly + 6.5;
  lines.push(`<line x1="${(lx + 4).toFixed(1)}" y1="${(rowY - 1.5).toFixed(1)}" x2="${(lx + 15).toFixed(1)}" y2="${(rowY - 1.5).toFixed(1)}" stroke="#dc2626" stroke-width="1.6" />`);
  lines.push(`<text x="${(lx + 18).toFixed(1)}" y="${rowY.toFixed(1)}" class="ui-leg">异常直段 (>=${opts.thresholdKm || 110}km, 8km抽稀)</text>`);
  rowY += 6;
  lines.push(`<line x1="${(lx + 4).toFixed(1)}" y1="${(rowY - 1.5).toFixed(1)}" x2="${(lx + 15).toFixed(1)}" y2="${(rowY - 1.5).toFixed(1)}" stroke="#c026d3" stroke-width="1.2" stroke-dasharray="1.8 1.2" />`);
  lines.push(`<text x="${(lx + 18).toFixed(1)}" y="${rowY.toFixed(1)}" class="ui-leg">纯水平/垂直纬经线切边</text>`);
  if (opts.compareData) {
    rowY += 6;
    lines.push(`<line x1="${(lx + 4).toFixed(1)}" y1="${(rowY - 1.5).toFixed(1)}" x2="${(lx + 15).toFixed(1)}" y2="${(rowY - 1.5).toFixed(1)}" stroke="#0f766e" stroke-width="1.0" stroke-dasharray="2.1 1.4" />`);
    lines.push(`<text x="${(lx + 18).toFixed(1)}" y="${rowY.toFixed(1)}" class="ui-leg">重构前边界 (${escXml(opts.compareRev)})</text>`);
  }
  rowY += 6;
  lines.push(`<circle cx="${(lx + 6.5).toFixed(1)}" cy="${(rowY - 1.4).toFixed(1)}" r="1.5" fill="#15803d" />`);
  lines.push(`<circle cx="${(lx + 13).toFixed(1)}" cy="${(rowY - 1.4).toFixed(1)}" r="1.8" fill="#d97706" />`);
  lines.push(`<circle cx="${(lx + 19.5).toFixed(1)}" cy="${(rowY - 1.4).toFixed(1)}" r="2.0" fill="#ea580c" />`);
  lines.push(`<text x="${(lx + 24).toFixed(1)}" y="${rowY.toFixed(1)}" class="ui-leg">锚点: 绿通过 / 橙近界 / 红错归或界外</text>`);

  lines.push('</svg>\n');
  return lines.join('\n');
}

// ---------------- CLI ----------------
function parseArgs(argv) {
  const opts = { thresholdKm: 110 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--check') opts.check = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--snap') opts.snap = argv[++i];
    else if (a === '--svg') opts.svg = argv[++i];
    else if (a === '--compare-git') opts.compareGit = argv[++i];
    else if (a === '--threshold') opts.thresholdKm = Number(argv[++i]) || 110;
    else throw new Error(`Unknown argument: ${a}`);
  }
  return opts;
}

function main(argv) {
  const opts = parseArgs(argv.slice(2));
  if (opts.help) {
    console.log(fs.readFileSync(__filename, 'utf8').match(/Usage:\n([\s\S]*?)\n \*\//)[1].replace(/^ \* ?/gm, ''));
    return 0;
  }

  const { doc } = loadSources(ROOT);
  const currentAll = loadCurrentZhanguo(doc);
  const compareAll = opts.compareGit ? loadGitZhanguo(opts.compareGit) : null;

  const targetKeys = opts.snap ? [opts.snap] : SNAP_ORDER;
  if (opts.snap && !currentAll[opts.snap]) {
    throw new Error(`Unknown zhanguo snapshot key: ${opts.snap}`);
  }

  const report = {};
  let totalAnchorFails = 0;
  let totalNearBorder = 0;

  for (const sk of targetKeys) {
    const straight = analyzeSnapshotStraightness(currentAll[sk], opts.thresholdKm);
    const anchors = auditSnapshotAnchors(sk, currentAll[sk]);
    const compareStraight = compareAll ? analyzeSnapshotStraightness(compareAll[sk], opts.thresholdKm) : null;
    report[sk] = {
      span: SNAP_META[sk].span,
      straight,
      compareStraight,
      anchors,
    };
    totalAnchorFails += anchors.counts.WRONG_POLITY + anchors.counts.OUTSIDE_ALL;
    totalNearBorder += anchors.counts.NEAR_BORDER;
  }

  if (opts.svg) {
    const sk = opts.snap || 's_zhanguo_a';
    const svg = generateDiagnosticSvg(
      sk,
      currentAll[sk],
      report[sk].straight,
      report[sk].anchors,
      {
        compareData: compareAll ? compareAll[sk] : null,
        compareRev: opts.compareGit,
        thresholdKm: opts.thresholdKm,
      }
    );
    fs.mkdirSync(path.dirname(path.resolve(opts.svg)), { recursive: true });
    fs.writeFileSync(opts.svg, svg, 'utf8');
    console.log(`✓ Wrote diagnostic SVG: ${opts.svg}`);
  }

  if (opts.json) {
    console.log(JSON.stringify(report, null, 2));
    return opts.check && totalAnchorFails > 0 ? 1 : 0;
  }

  if (opts.snap) {
    const entry = report[opts.snap];
    console.log(`=== ${opts.snap} (${entry.span}) ===`);
    console.log('\n[1] 政权几何复杂度与最长直段:');
    const rows = entry.straight.perPolity.map((r) => {
      const cmp = entry.compareStraight && entry.compareStraight.perPolity.find((c) => c.title === r.title);
      return {
        政权: r.title,
        原始点: r.rawPts,
        '3km折点': r.dp3Pts,
        ...(cmp ? { 前3km折点: cmp.dp3Pts, 折点变化: r.dp3Pts - cmp.dp3Pts } : {}),
        抽稀比: r.dp3Ratio,
        '每千km折点': r.dp3Per1000km,
        '最长直段(km)': r.maxStraightKm,
        ...(cmp ? { '前最长(km)': cmp.maxStraightKm } : {}),
      };
    });
    console.table(rows);

    console.log(`[2] >= ${opts.thresholdKm} km 异常直线列表 (共 ${entry.straight.longSegs.length} 段):`);
    entry.straight.longSegs.forEach((s, i) => {
      const axis = s.axisKind ? ` [${s.axisKind}]` : '';
      console.log(`  #${i + 1} ${s.km}km  ${s.label}${axis}  [${s.from[0]},${s.from[1]}] -> [${s.to[0]},${s.to[1]}]`);
    });

    console.log(`\n[3] 历史城邑/关隘锚点校验 (${ZHANGUO_ANCHORS.length} 个):`);
    const bad = entry.anchors.results.filter((r) => r.status !== 'PASS');
    if (!bad.length) {
      console.log('  全部通过');
    } else {
      for (const r of bad) {
        const extra = r.status === 'NEAR_BORDER' ? `距边界 ${r.borderDistKm}km` : `应属 ${r.expected} / 实际 ${r.actual}`;
        console.log(`  [${r.status}] ${r.name} [${r.coord}] — ${extra} (${r.src})`);
      }
    }
    console.log(`  汇总: PASS=${entry.anchors.counts.PASS}, NEAR_BORDER=${entry.anchors.counts.NEAR_BORDER}, WRONG_POLITY=${entry.anchors.counts.WRONG_POLITY}, OUTSIDE_ALL=${entry.anchors.counts.OUTSIDE_ALL}`);
  } else {
    console.log(`=== 战国 ${SNAP_ORDER.length} 期快照直线度与锚点总览 ===`);
    const summaryRows = SNAP_ORDER.map((sk) => {
      const r = report[sk];
      const cmp = r.compareStraight;
      return {
        快照: sk,
        时期: r.span,
        '3km折点': r.straight.summary.dp3Pts,
        ...(cmp ? { 前3km折点: cmp.summary.dp3Pts } : {}),
        抽稀比: r.straight.summary.dp3Ratio,
        '最长直段(km)': r.straight.summary.maxStraightKm,
        [`>=${opts.thresholdKm}km段数`]: r.straight.summary.longSegCount,
        轴向切边: r.straight.summary.axisSegCount,
        锚点通过: `${r.anchors.counts.PASS}/${ZHANGUO_ANCHORS.length}`,
        近界警告: r.anchors.counts.NEAR_BORDER,
        错归或界外: r.anchors.counts.WRONG_POLITY + r.anchors.counts.OUTSIDE_ALL,
      };
    });
    console.table(summaryRows);

    console.log('\n[跨期锚点异常汇总]:');
    const byAnchor = new Map();
    for (const sk of SNAP_ORDER) {
      for (const r of report[sk].anchors.results) {
        if (r.status === 'WRONG_POLITY' || r.status === 'OUTSIDE_ALL') {
          if (!byAnchor.has(r.name)) byAnchor.set(r.name, []);
          byAnchor.get(r.name).push(`${SNAP_META[sk].short}(应${r.expected}/实${r.actual})`);
        }
      }
    }
    if (!byAnchor.size) {
      console.log('  无错归或界外锚点。');
    } else {
      for (const [name, list] of byAnchor.entries()) {
        const meta = ZHANGUO_ANCHORS.find((a) => a.name === name);
        console.log(`  - ${name} [${meta.coord}]: ${list.join(', ')} | ${meta.src}`);
      }
    }
  }

  if (opts.check && totalAnchorFails > 0) {
    console.error(`\n✗ Anchor audit failed: ${totalAnchorFails} failure(s), ${totalNearBorder} near-border warning(s).`);
    return 1;
  }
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

module.exports = {
  SNAP_ORDER,
  SNAP_META,
  ZHANGUO_ANCHORS,
  analyzeSnapshotStraightness,
  auditSnapshotAnchors,
  generateDiagnosticSvg,
};
